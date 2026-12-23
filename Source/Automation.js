// =====================================================================
// Automation.js: what the site shows and how sure we are of it.
// - The count from ESPN only reaches the site after it passes the checks:
//   Portugal + Al Nassr + the other clubs = total, no drop without a
//   reason, no impossible jump, and (when VERIFY_URL is set) the same
//   number as a second source. Otherwise the last confirmed value stays
//   and an alert shows in the admin page.
// - Every automatic value keeps its source and the time of its last update.
// - Admin can pin a value (it wins over automation) and pause automation,
//   for the whole site or one part, and resume it in two ways.
// - YouTube videos and outside links are checked once a day.
// Mixed into the Goals Durable Object.
// =====================================================================
import { FETCH_WAIT, siteOrigin, riyadhDay } from "./Util.js";
import { TEAMS } from "./Espn.js";
import { ALERT_KINDS } from "../Assets/JS/Schema.js";

export const SCOPES = ["goals", "matches", "live", "links"];
const TELL_AGAIN = 12 * 3600e3;     // the same alert is sent on Telegram at most this often
const MAX_JUMP = 5;                 // more new goals than this between two checks is not believed
const CONFLICT_AFTER = 15 * 60e3;   // a disagreement shorter than this is just one source being faster
const VERIFY_EVERY = 5 * 60e3;      // second-source check on a quiet day
const LINKS_EVERY = 24 * 3600e3;    // link check
const UNREACHABLE_AFTER = 3600e3;   // second source silent this long: alert

export const Automation = {
  /* ===== Pause and resume ===== */

  /** The pause state of every part: { global: {paused, since}, goals: {...}, ... }. */
  autoState() { return this.kv("auto", {}); },

  /** True when a part (or the whole site) is paused. */
  paused(scope) {
    const a = this.autoState();
    return !!(a.global?.paused || a[scope]?.paused);
  },

  /** Pauses or unpauses a part without fetching anything (used by pause, and by resume after it ran). */
  setPaused(scope, on) {
    const a = this.autoState();
    a[scope] = on ? { paused: true, since: Date.now() } : { paused: false, since: null };
    if (scope === "global" && !on) for (const s of SCOPES) if (a[s]?.paused) a[s] = { paused: false, since: null };
    this.setKv("auto", a);
    this.log(`automation ${scope} ${on ? "paused" : "resumed"}`);
  },

  /** When the pause that covers a part began (the earlier of its own and the global one). */
  pausedSince(scope) {
    const a = this.autoState();
    return Math.min(...[a.global, a[scope]].filter((x) => x?.paused).map((x) => x.since || Date.now()), Date.now());
  },

  /**
   * What resuming with "full" would change: missed goals in matches played during the
   * pause, and the new match lists. Nothing is saved.
   */
  async resumePreview(scope) {
    const scopes = scope === "global" ? SCOPES : [scope];
    const out = { goals: null, matches: null };
    if (scopes.includes("goals")) {
      const since = this.pausedSince("goals");
      const rows = this.sql.exec("SELECT * FROM matches WHERE kickoff >= ? AND kickoff <= ?", since - 3 * 3600e3, Date.now()).toArray();
      const changes = [];
      for (const m of rows) {
        const info = await this.readMatch(m).catch(() => null);
        if (!info) { changes.push({ event: m.event, error: "ESPN did not answer" }); continue; }
        const n = info.goals.length;
        if (n !== m.counted) changes.push({ event: m.event, score: info.score, counted: m.counted, espn: n, minutes: info.goals.slice(m.counted).map((g) => g.minute) });
      }
      const add = changes.filter((c) => c.espn != null).reduce((a, c) => a + Math.max(0, c.espn - c.counted), 0);
      const before = this.facts();
      out.goals = { since, changes, before: before.total, after: before.total + add, ok: add <= MAX_JUMP && changes.every((c) => c.espn == null || c.espn >= c.counted) };
    }
    if (scopes.includes("matches")) {
      const next = await this.refreshSchedule(true).catch(() => null);
      const cur = this.kv("schedule");
      const ids = (l) => (l || []).map((m) => m.id);
      out.matches = next
        ? { ok: true, added: [...ids(next.next), ...ids(next.past)].filter((id) => ![...ids(cur?.next), ...ids(cur?.past)].includes(id)).length, next: next.next.length, past: next.past.length }
        : { ok: false };
    }
    return out;
  },

  /**
   * Resumes a part. mode "full": take what was missed (after the same checks);
   * mode "now": keep today's values and only follow what happens from now on.
   * Pinned values stay pinned either way.
   */
  async resume(scope, mode) {
    const scopes = scope === "global" ? SCOPES : [scope];
    const notes = [];
    if (scopes.includes("goals")) {
      const since = this.pausedSince("goals");
      const rows = this.sql.exec("SELECT * FROM matches WHERE kickoff >= ? AND kickoff <= ?", since - 3 * 3600e3, Date.now()).toArray();
      let added = 0;
      for (const m of rows) {
        const info = await this.readMatch(m).catch(() => null);
        if (!info) continue;
        const n = info.goals.length;
        if (mode === "full" && n > m.counted && n - m.counted <= MAX_JUMP) {
          for (let i = m.counted; i < n; i++) { const g = info.goals[i]; this.addGoal({ team: TEAMS[g.team] || null, score: info.score, minute: g.minute }, true, "resume"); added++; }
        }
        // "now": what happened during the pause is skipped for good; "full": everything is now counted
        this.sql.exec("UPDATE matches SET counted = ?, pending_n = NULL, pending_since = NULL WHERE event = ?", n, m.event);
      }
      notes.push(mode === "full" ? `goals: ${added} missed goals added` : "goals: following from now on");
    }
    if (scopes.includes("matches")) {
      if (mode === "full") { this.setKv("schedAt", Date.now()); await this.refreshSchedule().catch(() => null); notes.push("matches: lists refreshed"); }
      else { this.setKv("schedAt", Date.now()); notes.push("matches: next refresh in 3 hours"); }
    }
    if (scopes.includes("links")) this.setKv("linksAt", mode === "full" ? 0 : Date.now());
    for (const s of scopes) this.setPaused(s, false);
    if (scope === "global") this.setPaused("global", false);
    this.verify(Date.now(), true);
    this.log(`resume ${scope} (${mode}): ${notes.join("; ")}`);
    return notes;
  },

  /* ===== Pins: a value set by hand that wins over automation ===== */

  pins() { return this.kv("pins", {}); },

  /** Pins (or, with null, unpins) total / por / nas / asof. The result must still add up. */
  setPins(next) {
    const pins = { ...this.pins() };
    for (const k of ["total", "por", "nas"]) {
      if (!(k in next)) continue;
      if (next[k] === null || next[k] === "") delete pins[k];
      else if (/^\d{1,5}$/.test(String(next[k]))) pins[k] = +next[k];
      else return { ok: false, msg: `القيمة ${k} لازم تكون رقم` };
    }
    if ("asof" in next) {
      if (!next.asof) delete pins.asof;
      else if (/^\d{4}-\d{2}-\d{2}$/.test(next.asof)) pins.asof = next.asof;
      else return { ok: false, msg: "التاريخ لازم يكون بصيغة YYYY-MM-DD" };
    }
    const f = { ...this.confirmed(), ...pins };
    const fixed = this.kv("fixedClubs", null);
    if (fixed != null && f.por + f.nas + fixed !== f.total) {
      return { ok: false, msg: `الأرقام ما تتطابق: البرتغال ${f.por} + النصر ${f.nas} + باقي الأندية ${fixed} = ${f.por + f.nas + fixed}، والمجموع ${f.total}` };
    }
    this.setKv("pins", pins);
    this.log(`pins ${JSON.stringify(pins)}`);
    return { ok: true, msg: Object.keys(pins).length ? "انثبّتت القيم، وتغلب التحديث التلقائي لين تشيلها" : "انشالت القيم المثبّتة ورجعت التلقائية" };
  },

  /* ===== Confirmed values and the checks ===== */

  /** The last value that passed every check. */
  confirmed() { return this.kv("confirmed", null) || { ...this.state(), at: 0 }; },

  /** What the site shows: pins first, then the confirmed values. */
  facts() {
    const f = { ...this.confirmed(), ...this.pins() };
    delete f.at;
    return { total: f.total, por: f.por, nas: f.nas, asof: f.asof, left: Math.max(0, 1000 - f.total), checked: riyadhDay(this.kv("okAt", 0) || Date.now()) };
  },

  /** Saves the time and source of an automatic update. */
  touch(scope, source) {
    const meta = this.kv("factsMeta", {});
    meta[scope] = { at: Date.now(), source: source || meta[scope]?.source || "" };
    this.setKv("factsMeta", meta);
  },

  /** Runs the checks on the counted state and moves "confirmed" forward when they pass. */
  verify(now, force = false) {
    const s = this.state(), prev = this.confirmed();
    const change = this.kv("lastChange", { kind: "", at: 0 });
    const byHand = ["admin", "undo", "resume"].includes(change.kind) && change.at > (prev.at || 0);
    const problems = [];
    if (![s.total, s.por, s.nas].every((x) => Number.isInteger(x) && x >= 0)) problems.push("الأرقام فيها قيمة غير صحيحة");
    const fixed = this.kv("fixedClubs", null);
    if (fixed != null && s.por + s.nas + fixed !== s.total) problems.push(`البرتغال (${s.por}) + النصر (${s.nas}) + باقي الأندية (${fixed}) ما يساوي المجموع (${s.total})`);
    if (s.total < prev.total && !byHand && change.kind !== "cancel") problems.push(`العدد نزل من ${prev.total} إلى ${s.total} بدون سبب`);
    if (s.total - prev.total > MAX_JUMP && !byHand) problems.push(`العدد زاد ${s.total - prev.total} أهداف مرة وحدة`);
    // second source
    const v = this.kv("verify", null);
    let agree = true;
    if (this.env.VERIFY_URL && !byHand) {
      if (!v || v.total == null) agree = false;
      else if (v.total !== s.total) {
        agree = false;
        const since = this.kv("diffSince", now);
        if (!this.kv("diffSince")) this.setKv("diffSince", now);
        if (now - since > CONFLICT_AFTER) this.alert("conflict", `المصادر مختلفة: ESPN يقول ${s.total} والمصدر الثاني (${new URL(this.env.VERIFY_URL).host}) يقول ${v.total}. الموقع باقي على ${prev.total}`);
      }
      if (v && now - (v.okAt || 0) > UNREACHABLE_AFTER && now - (this.kv("bootAt") || now) > UNREACHABLE_AFTER) this.alert("verify", "المصدر الثاني ما يرد من أكثر من ساعة");
    }
    if (agree) { this.del("diffSince"); this.resolveAlerts("conflict"); }
    const pin = this.pins().total;
    if (pin != null && s.total > pin) this.alert("pins", `العدد المحسوب ${s.total}، والموقع يعرض ${pin} لأن الرقم مثبّت يدوي. لو المحسوب صحيح شيل التثبيت`);
    else this.resolveAlerts("pins");
    if (problems.length) { for (const p of problems) this.alert("check", p + ". الموقع باقي على آخر رقم مؤكد"); return false; }
    this.resolveAlerts("check");
    if (!agree && !force) return false;
    if (s.total !== prev.total || s.por !== prev.por || s.nas !== prev.nas || s.asof !== prev.asof) {
      this.setKv("confirmed", { total: s.total, por: s.por, nas: s.nas, asof: s.asof, at: now });
      this.touch("confirmed", this.env.VERIFY_URL ? `ESPN + ${new URL(this.env.VERIFY_URL).host}` : "ESPN");
    }
    return true;
  },

  /** Reads the second source (VERIFY_URL; only set on a preview copy, where it is cr7-goals.com/api/goals). */
  async fetchVerify(now) {
    if (!this.env.VERIFY_URL) return;
    const v = this.kv("verify", {}) || {};
    const pending = v.total != null && v.total !== this.state().total;
    if (!pending && now - (v.at || 0) < VERIFY_EVERY) return;
    const r = await fetch(this.env.VERIFY_URL, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(FETCH_WAIT) }).catch(() => null);
    const j = r && r.ok ? await r.json().catch(() => null) : null;
    if (j && Number.isInteger(j.total)) {
      this.setKv("verify", { at: now, okAt: now, total: j.total, por: j.por, nas: j.nas });
      this.resolveAlerts("verify");
    } else this.setKv("verify", { ...v, at: now });
  },

  /* ===== Link checks ===== */

  /** Checks every YouTube video and outside link of the site once a day. */
  async checkLinks(now, list, force = false) {
    if (!force && (this.paused("links") || now - this.kv("linksAt", 0) < LINKS_EVERY)) return;
    // No list (e.g. the run right after publishing): skip without marking today's check as done.
    if (!force && !(list || []).length) return;
    this.setKv("linksAt", now);
    const results = {};
    for (const item of (list || []).slice(0, 80)) {
      const url = item.video ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=" + item.video)}` : item.url;
      let status = 0;
      try {
        const r = await fetch(url, { method: item.video ? "GET" : "HEAD", redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (link check)" }, signal: AbortSignal.timeout(FETCH_WAIT) });
        status = r.status;
      } catch { status = 0; }
      // 404/410 means gone. 401/403 from YouTube means embedding is off or the video is private.
      // (a card that opens on YouTube itself only needs the video to exist: embedding may be off)
      const broken = item.video ? status === 404 || status === 400 || (!item.outside && (status === 401 || status === 403)) : status === 404 || status === 410;
      results[item.video || item.url] = { status, broken, where: item.where, at: now };
    }
    this.setKv("links", { at: now, results });
    const bad = Object.entries(results).filter(([, r]) => r.broken);
    const msgs = bad.map(([k, r]) => `رابط خربان (${r.status}) في ${r.where}: ${k}`);
    this.resolveAlerts("links", msgs);
    for (const m of msgs) this.alert("links", m);
    this.touch("links", "YouTube oEmbed + HEAD requests");
  },

  /* ===== Alerts shown in the admin page ===== */

  /**
   * Adds an alert, or refreshes the time of the same open alert. A new one is also sent to the admins
   * on Telegram, the same text at most once every 12 hours (quiet: only shown in the admin page).
   */
  alert(kind, msg, quiet = false) {
    const open = this.sql.exec("SELECT id FROM alerts WHERE kind = ? AND msg = ? AND open = 1", kind, msg).toArray()[0];
    if (open) this.sql.exec("UPDATE alerts SET t = ? WHERE id = ?", Date.now(), open.id);
    else { this.sql.exec("INSERT INTO alerts (t, kind, msg, open) VALUES (?, ?, ?, 1)", Date.now(), kind, String(msg).slice(0, 400)); this.log(`alert ${kind}: ${msg}`); if (!quiet) this.tellAlert(kind, msg); }
    this.sql.exec("DELETE FROM alerts WHERE t < ?", Date.now() - 60 * 86400e3);
  },

  tellAlert(kind, msg) {
    const now = Date.now(), told = Object.fromEntries(Object.entries(this.kv("alertTold", {})).filter(([, t]) => now - t < TELL_AGAIN));
    const key = `${kind}: ${msg}`.slice(0, 200);
    if (told[key]) return;
    told[key] = now;
    this.setKv("alertTold", told);
    this.setKv("alertOpen", { ...this.kv("alertOpen", {}), [kind]: now });
    this.notifyAdmins(`⚠️ ${ALERT_KINDS[kind] || kind}\n${msg}\n\nالتفاصيل: ${siteOrigin(this.env)}/admin#auto`);
  },

  /** Closes the open alerts of one kind (the problem went away), except the ones still true. The admins who heard about it hear it is over. */
  resolveAlerts(kind, still = []) {
    const gone = this.sql.exec("SELECT id, msg FROM alerts WHERE kind = ? AND open = 1", kind).toArray().filter((a) => !still.includes(a.msg));
    if (!gone.length) return;
    for (const a of gone) this.sql.exec("UPDATE alerts SET open = 0 WHERE id = ?", a.id);
    const open = this.kv("alertOpen", {});
    if (!open[kind] || still.length) return;
    delete open[kind];
    this.setKv("alertOpen", open);
    this.notifyAdmins(`✅ رجع تمام: ${ALERT_KINDS[kind] || kind}`);
  },

  alerts() { return this.sql.exec("SELECT id, t, kind, msg, open FROM alerts ORDER BY open DESC, t DESC LIMIT 60").toArray(); },
};
