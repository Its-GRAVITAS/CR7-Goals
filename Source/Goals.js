// =====================================================================
// Goals.js: the Durable Object "Goals" that holds the live count, the
// match watch list, the bot subscribers and the automation state.
// The class name and its tables are the same as main's, so after the
// move to cr7-goals.com it reads the existing data (subscribers, count,
// settings) as it is. New data only adds keys and one table (alerts).
// =====================================================================
import { DurableObject } from "cloudflare:workers";
import SITE from "../Assets/Data/Site.json";
import { riyadhDay, botOn, sha, randomId, FETCH_WAIT } from "./Util.js";
import { BATCH, HOOK_VERSION, COMMANDS, CMDS_VERSION, DEFAULT_TPL, TPL_KEYS, alertText, cancelText, tg, hookSecret, adminIds, onUpdate } from "./Bot.js";
import { Watch } from "./Watch.js";
import { Highlightly } from "./Highlightly.js";
import { Automation, SCOPES } from "./Automation.js";

// Figures used only the very first time (an empty Durable Object): the ones in Site.json.
const START = { total: SITE.facts.total, por: SITE.facts.por, nas: SITE.facts.nas, asof: SITE.facts.asof };
const RETRY = [5, 15, 60, 300, 300]; // seconds before each new try of a message
const VAR_WAIT = 180e3; // a goal must stand this long before it counts

export class Goals extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS subs (chat INTEGER PRIMARY KEY, lang TEXT NOT NULL, since INTEGER NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS outbox (id INTEGER PRIMARY KEY AUTOINCREMENT, chat INTEGER NOT NULL, text TEXT NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS matches (event TEXT PRIMARY KEY, league TEXT NOT NULL, kickoff INTEGER NOT NULL, counted INTEGER NOT NULL DEFAULT 0, pending_n INTEGER, pending_since INTEGER, done INTEGER NOT NULL DEFAULT 0)");
    sql.exec("CREATE TABLE IF NOT EXISTS log (t INTEGER NOT NULL, msg TEXT NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS alerts (id INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER NOT NULL, kind TEXT NOT NULL, msg TEXT NOT NULL, open INTEGER NOT NULL DEFAULT 1)");
    // Retries: how many times a message was tried, when to try it next, and when it is too old to send
    try { sql.exec("SELECT tries, next_at, exp FROM outbox LIMIT 1").toArray(); } catch {
      for (const c of ["tries", "next_at", "exp"]) sql.exec(`ALTER TABLE outbox ADD COLUMN ${c} INTEGER NOT NULL DEFAULT 0`);
    }
    // Every goal counted from here on, with its match: the last goals and their numbers don't depend on ESPN's short results list
    sql.exec("CREATE TABLE IF NOT EXISTS goals (n INTEGER PRIMARY KEY, event TEXT NOT NULL, v TEXT NOT NULL)");
    if (!this.kv("bootAt")) this.setKv("bootAt", Date.now());
  }

  /* ===== Storage ===== */
  get sql() { return this.ctx.storage.sql; }
  kv(k, fallback = null) { const r = this.sql.exec("SELECT v FROM kv WHERE k = ?", k).toArray()[0]; return r ? JSON.parse(r.v) : fallback; }
  setKv(k, v) { this.sql.exec("INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", k, JSON.stringify(v)); }
  del(k) { this.sql.exec("DELETE FROM kv WHERE k = ?", k); }
  log(msg) {
    this.sql.exec("INSERT INTO log (t, msg) VALUES (?, ?)", Date.now(), String(msg).slice(0, 500));
    this.sql.exec("DELETE FROM log WHERE t < ?", Date.now() - 30 * 86400e3);
  }

  /* ===== The count ===== */

  /** The counted state (what ESPN and the admin actions built). */
  state() { return this.kv("state") || { ...START }; }

  /** Saves the counted state and remembers why it changed (the checks use the reason). */
  setState(st, kind) {
    this.setKv("inDue", Date.now());
    this.setKv("state", st);
    this.setKv("lastChange", { kind, at: Date.now() });
    if (kind === "admin" || kind === "undo") { this.setKv("handAt", Date.now()); this.verify(Date.now(), true); }
  }

  /** What the public APIs return: the shown figures and the latest goal. */
  status() {
    const f = this.facts();
    const last = this.kv("last");
    return { ...f, last: last && last.total <= f.total ? last : null };
  }

  /* ===== Telegram (off in preview mode) ===== */
  reply(chat, text) { return tg(this.env, "sendMessage", { chat_id: chat, text, disable_web_page_preview: true }); }

  /** Registers the bot's webhook once per address. Never runs in preview mode. */
  async ensureWebhook(origin) {
    if (!botOn(this.env)) return;
    if (this.kv("cmds") !== CMDS_VERSION && (await tg(this.env, "setMyCommands", { commands: COMMANDS })).ok) this.setKv("cmds", CMDS_VERSION);
    if (this.kv("hook") === HOOK_VERSION + origin) return;
    const res = await tg(this.env, "setWebhook", { url: origin + "/api/telegram", secret_token: await hookSecret(this.env), allowed_updates: ["message"], drop_pending_updates: false });
    if (res.ok) this.setKv("hook", HOOK_VERSION + origin);
    this.log("setWebhook " + JSON.stringify(res));
  }

  onUpdate(u) { return onUpdate(this, u); }

  /** Goal message templates and the wait before a goal counts, set from the admin page. */
  settings() {
    const st = this.kv("settings", {});
    return {
      delaySec: Number.isFinite(st.delaySec) ? st.delaySec : VAR_WAIT / 1000,
      tpl: Object.fromEntries(TPL_KEYS.map((k) => [k, st.tpl?.[k] || null])),
      paused: !!st.paused,
    };
  }
  saveSettings(next) {
    const cur = this.kv("settings", {});
    const out = { ...cur };
    if (next.delaySec != null && Number.isFinite(+next.delaySec)) out.delaySec = Math.max(0, Math.min(900, Math.round(+next.delaySec)));
    if (next.tpl) {
      out.tpl = { ...(cur.tpl || {}) };
      for (const l of TPL_KEYS) if (l in next.tpl) {
        const t = String(next.tpl[l] || "").replace(/\r/g, "").slice(0, 1500);
        out.tpl[l] = t.trim() && t !== DEFAULT_TPL[l] ? t : null;
      }
    }
    this.setKv("settings", out);
    this.log(`settings: wait ${out.delaySec ?? VAR_WAIT / 1000}s`);
    return this.settings();
  }
  varWait() { return +this.env.VAR_WAIT_MS || this.settings().delaySec * 1000; }

  /** A sample goal message to each admin, with the given (unsaved) templates. */
  async sendTestAlert(tpl, kind) {
    if (!botOn(this.env)) return { sent: 0, off: true };
    const s = this.state(), cancel = kind === "cancel";
    const sample = cancel ? { total: s.total, score: "Al Nassr 1–1 Test FC", minute: "67'" } : { total: s.total + 1, score: "Al Nassr 2–1 Test FC", minute: "67'" };
    const saved = this.settings().tpl;
    const t = Object.fromEntries(TPL_KEYS.map((k) => [k, tpl?.[k] || saved[k]]));
    const make = cancel ? cancelText : alertText;
    const ids = adminIds(this.env);
    for (const id of ids) {
      await this.reply(id, "🧪 تجربة (توصل لك أنت بس)\n\n" + make(this.env, sample, true, t)).catch(() => null);
      await this.reply(id, "🧪 Test (only you get this)\n\n" + make(this.env, sample, false, t)).catch(() => null);
    }
    return { sent: ids.length };
  }

  /** Tells the admins on Telegram (production only), e.g. when the admin login gets locked. Tried again for a day if Telegram is down. */
  async notifyAdmins(text) {
    if (!botOn(this.env)) return;
    for (const id of adminIds(this.env)) this.sql.exec("INSERT INTO outbox (chat, text, exp) VALUES (?, ?, ?)", id, text, Date.now() + 86400e3);
    this.ctx.storage.setAlarm(Date.now() + 50);
  }

  /* ===== Counting goals ===== */

  /** Queues one message per subscriber (only in production). until = when it is too old to send (2 hours by default). */
  queue(ar, en, until = Date.now() + 2 * 3600e3) {
    if (!botOn(this.env)) { this.log("message not sent: bot is off in preview mode"); return 0; }
    const n = this.sql.exec("INSERT INTO outbox (chat, text, exp) SELECT chat, CASE lang WHEN 'ar' THEN ? ELSE ? END, ? FROM subs", ar, en, until).rowsWritten;
    this.ctx.storage.setAlarm(Date.now() + 50);
    return n;
  }

  /** Count one goal and message every subscriber (unless silent or alerts are paused). */
  addGoal(g, silent, kind = "espn") {
    this.setKv("prev", { state: this.state(), last: this.kv("last") });
    const st = this.state();
    st.total += 1;
    if (g.team && st[g.team] != null) st[g.team] += 1;
    st.asof = g.day && g.day > st.asof ? g.day : g.day ? st.asof : riyadhDay(); // g.day: a goal counted days after its match
    this.setState(st, kind);
    const last = { total: st.total, score: g.score || "", minute: g.minute || "", at: Date.now() };
    this.setKv("last", last);
    this.record(st.total, g);
    this.log(`goal ${st.total} ${g.score || ""} ${g.minute || ""}`);
    if (silent || (silent == null && this.kv("settings", {}).paused)) return;
    this.queue(alertText(this.env, last, true, this.settings().tpl), alertText(this.env, last, false, this.settings().tpl));
  }

  /** Keeps a counted goal with its match. One added by hand takes the match of its team played in the last day and a half, if there is one. */
  record(n, g) {
    let m = g.match;
    if (!m) {
      const md = this.matchesData(), now = Date.now();
      m = [...(md.live || []), ...(md.past || [])].find((x) => x.team === g.team && now - Date.parse(x.date) < 36 * 3600e3 && Date.parse(x.date) <= now);
    }
    if (!m) return;
    const { date, team, opp, oppAr, home, us, them, league, leagueName, leagueNameAr } = m;
    this.sql.exec("INSERT OR REPLACE INTO goals (n, event, v) VALUES (?, ?, ?)", n, String(g.event || m.id || ""),
      JSON.stringify({ date, team, opp, oppAr, home, us, them, league, leagueName, leagueNameAr, minute: g.minute || "", how: g.how || "" }));
  }
  /** Drops a goal that was taken back (the one of this minute, or the latest); later goals move one number down. */
  unrecord(total, minute) {
    const rows = this.sql.exec("SELECT n, v FROM goals ORDER BY n DESC LIMIT 12").toArray();
    const hit = minute ? rows.find((r) => JSON.parse(r.v).minute === minute) : null;
    const n = hit ? hit.n : total;
    this.sql.exec("DELETE FROM goals WHERE n = ?", n);
    for (const r of rows.filter((x) => x.n > n).reverse()) this.sql.exec("UPDATE goals SET n = ? WHERE n = ?", r.n - 1, r.n);
  }
  /** The final score of a match, on its goals. */
  recordScore(l) {
    for (const r of this.sql.exec("SELECT n, v FROM goals WHERE event = ?", String(l.id)).toArray()) this.sql.exec("UPDATE goals SET v = ? WHERE n = ?", JSON.stringify({ ...JSON.parse(r.v), us: l.us, them: l.them }), r.n);
  }
  /** The latest recorded goals, newest first. */
  recorded(limit = 15) {
    return this.sql.exec("SELECT n, event, v FROM goals WHERE n <= ? ORDER BY n DESC LIMIT ?", this.facts().total, limit).toArray().map((r) => ({ n: r.n, event: r.event, ...JSON.parse(r.v) }));
  }
  /** Returns match -> its goal numbers, ascending, as far as they are known. */
  goalNumbers() {
    const rec = this.recorded(40), hand = SITE.sections.find((s) => s.kind === "latest")?.items || [];
    return (m) => {
      const own = rec.filter((g) => g.event === String(m.id));
      const day = riyadhDay(Date.parse(m.date));
      return (own.length ? own : hand.filter((g) => g.date === day && g.team === m.team)).map((g) => g.n).sort((a, b) => a - b);
    };
  }

  /** Puts back the count, the "as of" date and the latest goal as they were before the last goal. */
  undoGoal(teamArg, kind = "undo", minute = null) {
    this.unrecord(this.state().total, minute);
    const prev = this.kv("prev");
    if (prev && prev.state && prev.state.total === this.state().total - 1) {
      this.setState(prev.state, kind);
      if (prev.last) this.setKv("last", prev.last); else this.del("last");
      this.del("prev");
      this.log(`undo -> ${prev.state.total}`);
      return prev.state;
    }
    const st = this.state(); const team = ["por", "nas"].includes(teamArg) ? teamArg : "nas";
    st.total -= 1; if (st[team] > 0) st[team] -= 1;
    this.setState(st, kind);
    this.log(`undo -> ${st.total}`);
    return st;
  }

  /** Takes back the latest goal and tells subscribers it was ruled out (unless silent or alerts are paused). */
  cancelGoal(g, silent) {
    const before = this.state().total, last = this.kv("last");
    const st = this.undoGoal(g.team, "cancel", g.minute);
    const info = { total: st.total, score: g.score ?? last?.score ?? "", minute: g.minute ?? (last && last.total === before ? last.minute : "") };
    // an earlier goal of the match was taken back: the latest goal stays the latest, one number lower
    if (g.minute && last && last.total === before && last.minute !== g.minute) this.setKv("last", { ...last, total: st.total });
    this.log(`goal cancelled -> ${st.total} ${info.score} ${info.minute}`);
    if (silent || (silent == null && this.kv("settings", {}).paused)) return st;
    const tpl = this.settings().tpl;
    this.queue(cancelText(this.env, info, true, tpl), cancelText(this.env, info, false, tpl));
    return st;
  }

  /**
   * Sends queued messages in batches, respecting Telegram's limits. A message Telegram couldn't take
   * (no answer, or an error on its side) is tried again later, up to 6 times, unless it got too old.
   */
  async alarm() {
    if (!botOn(this.env)) { this.sql.exec("DELETE FROM outbox"); return; }
    const now = Date.now();
    const old = this.sql.exec("DELETE FROM outbox WHERE exp > 0 AND exp < ?", now).rowsWritten;
    if (old) this.log(`${old} message(s) not sent: too old`);
    const rows = this.sql.exec("SELECT id, chat, text, tries FROM outbox WHERE next_at <= ? ORDER BY id LIMIT ?", now, BATCH).toArray();
    await Promise.all(rows.map(async (r) => {
      const res = await tg(this.env, "sendMessage", { chat_id: r.chat, text: r.text, disable_web_page_preview: true }).catch(() => null);
      if (res && res.ok) return this.sql.exec("DELETE FROM outbox WHERE id = ?", r.id);
      const code = res?.error_code || res?.status || 0, why = String(res?.description || "");
      const later = (sec, tries) => this.sql.exec("UPDATE outbox SET next_at = ?, tries = ? WHERE id = ?", Date.now() + sec * 1000, tries, r.id);
      if (code === 429) return later(res.parameters?.retry_after || 3, r.tries);
      if ((!code || code >= 500) && r.tries + 1 < 6) return later(RETRY[r.tries], r.tries + 1);
      // Only a chat that blocked the bot or no longer exists leaves the list. Any other error
      // (e.g. a bad message text) must never remove subscribers: it is only logged.
      if (code === 403 || (code === 400 && /chat not found|user is deactivated|PEER_ID_INVALID|bot was blocked/i.test(why))) this.sql.exec("DELETE FROM subs WHERE chat = ?", r.chat);
      else this.log(`send to ${r.chat} failed: ${code || "no answer"} ${why}`.slice(0, 200));
      this.sql.exec("DELETE FROM outbox WHERE id = ?", r.id);
    }));
    const next = this.sql.exec("SELECT MIN(next_at) AS t FROM outbox").one().t;
    if (next != null) this.ctx.storage.setAlarm(Math.max(Date.now() + 1100, next));
  }

  /* ===== The minute cron ===== */

  /**
   * Runs every minute. opts come from the site data: the other clubs' fixed total
   * (for the sum check), Arabic team names (bot reminders) and the links to check.
   */
  async tick(origin, opts = {}) {
    const now = Date.now();
    if (Number.isInteger(opts.fixedClubs)) this.setKv("fixedClubs", opts.fixedClubs);
    if (opts.teamsAr) this.setKv("teamsAr", opts.teamsAr);
    if (opts.leagues) this.setKv("leagues", opts.leagues);
    if (opts.published) this.setKv("inDue", now);
    if (now - (this.ticking || 0) < 55e3) return; // the last run is still waiting for a slow source
    this.ticking = now;
    try { await this.run(now, origin, opts); } finally { this.ticking = 0; }
  }
  async run(now, origin, opts) {
    if (this.sql.exec("SELECT COUNT(*) AS n FROM outbox").one().n > 0 && (await this.ctx.storage.getAlarm()) == null) this.ctx.storage.setAlarm(now + 50);
    await this.ensureWebhook(origin).catch((e) => this.log("hook " + e));
    if (!this.autoState().global?.paused) {
      await this.watch(now);
      await this.fetchVerify(now).catch((e) => this.log("verify " + e));
      this.verify(now);
      await this.checkLinks(now, opts.links).catch((e) => this.log("links " + e));
    }
    await this.indexNow(now, origin);
  }

  /** The IndexNow key: a random name for a public file, which proves to the search engines that the site sent the notice. */
  indexKey() {
    let k = this.kv("inKey");
    if (!k) { k = randomId(16); this.setKv("inKey", k); }
    return k;
  }

  /** Tells Bing and the others in IndexNow that the two pages changed (a goal or a publish), at most every 10 minutes. */
  async indexNow(now, origin) {
    if (!this.kv("inDue") || this.env.MODE !== "production" || now - (this.kv("indexNow")?.at || 0) < 600e3) return;
    this.del("inDue");
    const key = this.indexKey();
    const r = await fetch(`${this.env.INDEXNOW_BASE || "https://api.indexnow.org"}/IndexNow`, {
      method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, signal: AbortSignal.timeout(FETCH_WAIT),
      body: JSON.stringify({ host: new URL(origin).host, key, keyLocation: `${origin}/${key}.txt`, urlList: [`${origin}/`, `${origin}/ar`] }),
    }).catch(() => null);
    this.setKv("indexNow", { at: now, status: r?.status || 0 });
    if (!r || r.status >= 500) this.setKv("inDue", now); // tried again in 10 minutes
  }

  /* ===== Data for pages and the admin ===== */

  /** Live numbers and lists for a page. */
  pageData() { return { facts: this.facts(), matches: this.matchesData() }; }

  /** Everything the admin page shows about goals, matches, bot and automation. */
  adminInfo() {
    const subs = this.sql.exec("SELECT lang, COUNT(*) AS n FROM subs GROUP BY lang").toArray();
    const a = this.autoState(), meta = this.kv("factsMeta", {});
    return {
      state: this.state(), confirmed: this.confirmed(), pins: this.pins(), facts: this.facts(), last: this.kv("last"),
      verify: this.kv("verify"), verifyUrl: this.env.VERIFY_URL || "", fixedClubs: this.kv("fixedClubs"),
      auto: { global: a.global || { paused: false }, ...Object.fromEntries(SCOPES.map((s) => [s, a[s] || { paused: false }])) },
      meta, links: this.kv("links"), alerts: this.alerts(),
      bot: {
        on: botOn(this.env), mode: this.env.MODE || "preview",
        subscribers: subs.reduce((x, r) => x + r.n, 0), subsByLang: Object.fromEntries(subs.map((r) => [r.lang, r.n])),
        queued: this.sql.exec("SELECT COUNT(*) AS n FROM outbox").one().n,
        settings: { ...this.settings(), defaults: DEFAULT_TPL, defaultDelaySec: VAR_WAIT / 1000 },
      },
      watching: this.sql.exec("SELECT event, league, kickoff, counted, pending_n FROM matches WHERE done = 0 ORDER BY kickoff LIMIT 6").toArray(),
      manual: this.kv("manual", []), hidden: this.kv("hidden", []), recorded: this.recorded(),
      indexNow: this.kv("indexNow"), hl: { on: this.hlOn(), left: this.hlLeft(100), okAt: this.kv("hlOkAt") }, scheduleAt: this.kv("schedule")?.at || null, matches: this.matchesData(),
      log: this.sql.exec("SELECT t, msg FROM log ORDER BY t DESC LIMIT 40").toArray(),
    };
  }

  /** What a backup file holds of the goals side. Of the subscribers only their number: their ids are private. */
  backupData() {
    return {
      settings: this.kv("settings", {}), manual: this.kv("manual", []), pins: this.pins(), auto: this.autoState(), hidden: this.kv("hidden", []),
      state: this.state(), last: this.kv("last"), subscribers: this.sql.exec("SELECT COUNT(*) AS n FROM subs").one().n,
      goals: this.sql.exec("SELECT n, event, v FROM goals ORDER BY n").toArray().map((r) => ({ n: r.n, event: r.event, ...JSON.parse(r.v) })),
    };
  }

  /** The admin page's control panel. Returns a short Arabic note for the page. */
  async adminAction(a) {
    const t = a?.type;
    if (t === "set") {
      const st = this.state();
      for (const k of ["total", "por", "nas"]) if (a[k] != null && /^\d{1,5}$/.test(String(a[k]))) st[k] = +a[k];
      if (/^\d{4}-\d{2}-\d{2}$/.test(a.asof || "")) st.asof = a.asof;
      const fixed = this.kv("fixedClubs", null);
      if (st.por + st.nas > st.total) return { ok: false, msg: "أهداف البرتغال + النصر أكثر من المجموع" };
      if (fixed != null && st.por + st.nas + fixed !== st.total) return { ok: false, msg: `الأرقام ما تتطابق: البرتغال ${st.por} + النصر ${st.nas} + باقي الأندية ${fixed} = ${st.por + st.nas + fixed}، مو ${st.total}` };
      this.setState(st, "admin");
      this.sql.exec("DELETE FROM goals WHERE n > ?", st.total);
      const last = this.kv("last");
      if (last && last.total > st.total) this.del("last");
      this.log(`admin set total ${st.total} por ${st.por} nas ${st.nas} asof ${st.asof}`);
      return { ok: true, msg: "انحفظت الأرقام، والموقع يعرضها الحين (بدون أي رسالة)" };
    }
    if (t === "goal") {
      const team = a.team === "por" ? "por" : "nas";
      this.addGoal({ team, score: String(a.score || "").slice(0, 80), minute: String(a.minute || "").slice(0, 10) }, !a.send, "admin");
      this.verify(Date.now(), true);
      const note = a.send && !botOn(this.env) ? " (الرسالة ما تنرسل لأن البوت مطفي في v2)" : "";
      return { ok: true, msg: (a.send ? `انضاف الهدف ${this.state().total} وتنرسل الرسالة للمشتركين` : `انضاف الهدف ${this.state().total} بدون رسالة`) + note };
    }
    if (t === "undo") {
      if (a.send) { const st = this.cancelGoal({ team: a.team }, false); this.setKv("lastChange", { kind: "admin", at: Date.now() }); this.verify(Date.now(), true); return { ok: true, msg: `رجع العدد ${st.total} وتنرسل رسالة الإلغاء للمشتركين` }; }
      return { ok: true, msg: `رجع العدد ${this.undoGoal(a.team, "undo").total} (بدون رسالة)` };
    }
    if (t === "alerts") {
      const st = this.kv("settings", {}); st.paused = !!a.on; this.setKv("settings", st);
      this.log(`alerts ${a.on ? "paused" : "on"}`);
      return { ok: true, msg: a.on ? "التنبيهات التلقائية موقفة. الأهداف تنحسب بس ما تنرسل رسائل" : "التنبيهات التلقائية رجعت تشتغل" };
    }
    if (t === "broadcast") {
      const text = String(a.text || "").trim().slice(0, 3500);
      if (!text) return { ok: false, msg: "الرسالة فاضية" };
      if (!botOn(this.env)) return { ok: false, msg: "البوت مطفي في v2، والرسائل الجماعية تشتغل بعد النقل للموقع الأساسي" };
      const lang = ["ar", "en"].includes(a.lang) ? a.lang : null;
      const n = lang ? this.sql.exec("INSERT INTO outbox (chat, text) SELECT chat, ? FROM subs WHERE lang = ?", text, lang).rowsWritten
        : this.sql.exec("INSERT INTO outbox (chat, text) SELECT chat, ? FROM subs", text).rowsWritten;
      this.ctx.storage.setAlarm(Date.now() + 50);
      this.log(`broadcast to ${n} (${lang || "all"})`);
      return { ok: true, msg: `تنرسل الحين لـ ${n} مشترك` };
    }
    if (t === "clearQueue") {
      const n = this.sql.exec("SELECT COUNT(*) AS n FROM outbox").one().n;
      this.sql.exec("DELETE FROM outbox");
      return { ok: true, msg: `انمسحت ${n} رسالة معلّقة` };
    }
    if (t === "match") {
      // A match ESPN doesn't list (e.g. the Saudi Super Cup), added by hand from the admin page.
      let list = this.kv("manual", []);
      if (a.op === "del") {
        list = list.filter((m) => m.id !== a.id);
        this.setKv("manual", list);
        this.log(`manual match ${a.id} removed`);
        return { ok: true, msg: "انشالت المباراة" };
      }
      if (a.op === "result") {
        // the score and Ronaldo's goal minutes of a hand-added match, typed after it ended
        const m = list.find((x) => x.id === a.id);
        if (!m) return { ok: false, msg: "المباراة غير موجودة" };
        const us = String(a.us ?? "").trim(), them = String(a.them ?? "").trim();
        if (!/^\d{1,2}$/.test(us) || !/^\d{1,2}$/.test(them)) return { ok: false, msg: "اكتب أهداف الفريقين أرقام" };
        const goals = String(a.mins || "").split(/[,،\s]+/).map((x) => x.replace(/[^\d+']/g, "")).filter(Boolean).slice(0, 10).map((x) => (x.endsWith("'") ? x : x + "'"));
        if (goals.length > +us) return { ok: false, msg: "دقائق أهداف الدون أكثر من أهداف فريقه" };
        Object.assign(m, { us: +us, them: +them, goals });
        this.setKv("manual", list);
        this.log(`manual match ${a.id} result ${us}-${them}, Ronaldo ${goals.join(" ") || "none"}`);
        return { ok: true, msg: "انحفظت النتيجة وتطلع في آخر النتائج" };
      }
      const opp = String(a.opp || "").replace(/\s+/g, " ").trim().slice(0, 60);
      const oppAr = String(a.oppAr || "").replace(/\s+/g, " ").trim().slice(0, 60);
      const ko = Date.parse(String(a.date || ""));
      if (!opp || !oppAr) return { ok: false, msg: "اكتب اسم الخصم بالإنجليزي والعربي" };
      if (!ko) return { ok: false, msg: "اختر التاريخ والوقت" };
      const league = String(a.league || "").toLowerCase().slice(0, 40), team = a.team === "por" ? "por" : "nas";
      const leagueName = String(a.leagueName || this.kv("leagues", {})[league]?.en || "").trim().slice(0, 60), leagueNameAr = String(a.leagueNameAr || "").trim().slice(0, 60);
      if (!leagueName || !leagueNameAr) return { ok: false, msg: "اختر البطولة من القائمة، أو اكتب اسمها بالإنجليزي والعربي" };
      const m = { id: "m" + Date.now().toString(36), date: new Date(ko).toISOString().slice(0, 16) + "Z", team, league,
        leagueName, leagueNameAr, opp, oppAr, home: [0, 1, 2].includes(+a.home) ? +a.home : 1, manual: true };
      list.push(m);
      this.setKv("manual", list.filter((x) => Date.parse(x.date) > Date.now() - 30 * 86400e3).sort((x, y) => Date.parse(x.date) - Date.parse(y.date)));
      this.log(`manual match ${team} vs ${opp} ${m.date}`);
      return { ok: true, msg: "انضافت المباراة للموقع" };
    }
    if (t === "hide") {
      // a match ESPN lists by mistake: out of the lists and the reminders, its goals still count
      const list = this.kv("hidden", []).filter((x) => x.id !== String(a.id));
      if (a.on) list.push({ id: String(a.id), opp: String(a.opp || "").slice(0, 60), date: String(a.date || "").slice(0, 20) });
      this.setKv("hidden", list.slice(-30));
      this.log(`match ${a.id} ${a.on ? "hidden" : "shown"}`);
      return { ok: true, msg: a.on ? "انخفت المباراة من الموقع والتذكير" : "رجعت المباراة للموقع" };
    }
    if (t === "refresh") {
      this.setKv("schedAt", Date.now());
      await this.refreshFixtures().catch((e) => this.log("fixtures " + e));
      const sc = await this.refreshSchedule().catch((e) => { this.log("schedule " + e); return null; });
      return sc ? { ok: true, msg: "تحدّثت المباريات والنتائج من ESPN" } : { ok: false, msg: "ESPN ما رجّع بيانات، وباقي آخر نسخة سليمة" };
    }
    if (t === "pause") {
      if (!["global", ...SCOPES].includes(a.scope)) return { ok: false, msg: "جزء غير معروف" };
      this.setPaused(a.scope, true);
      return { ok: true, msg: "انوقفت الأتمتة، والقيم باقية زي ما هي وتقدر تعدلها يدوي" };
    }
    if (t === "resumePreview") return { ok: true, preview: await this.resumePreview(a.scope) };
    if (t === "resume") {
      if (!["global", ...SCOPES].includes(a.scope) || !["full", "now"].includes(a.mode)) return { ok: false, msg: "اختيار غير معروف" };
      const notes = await this.resume(a.scope, a.mode);
      return { ok: true, msg: "رجعت الأتمتة تشتغل", notes };
    }
    if (t === "pin") return this.setPins(a.pins || {});
    if (t === "verifyNow") {
      this.setKv("verify", { ...(this.kv("verify", {}) || {}), at: 0 });
      await this.fetchVerify(Date.now());
      const ok = this.verify(Date.now());
      return { ok: true, msg: ok ? "الفحص سليم والأرقام مؤكدة" : "فيه اختلاف أو مشكلة، شوف التنبيهات" };
    }
    if (t === "linksNow") { await this.checkLinks(Date.now(), a.links, true); return { ok: true, msg: "انفحصت الروابط" }; }
    if (t === "alertClose") { this.sql.exec("UPDATE alerts SET open = 0 WHERE id = ?", +a.id || 0); return { ok: true, msg: "انقفل التنبيه" }; }
    if (t === "exportData") return { ok: true, data: this.backupData() };
    if (t === "importData") {
      // What this site already has wins: the bot settings come from the file only when this site has none,
      // and hand-added matches are added, never replaced. So importing a v2 file on cr7-goals.com never
      // changes the live bot's messages or removes a match added there.
      const d = a.data || {};
      if (d.settings && typeof d.settings === "object" && !this.kv("settings")) this.saveSettings({ delaySec: d.settings.delaySec, tpl: d.settings.tpl || {} });
      if (Array.isArray(d.manual)) {
        const cur = this.kv("manual", []), key = (m) => `${m.date}|${String(m.opp).toLowerCase()}`;
        const have = new Set([...cur.map((m) => m.id), ...cur.map(key)]);
        const add = d.manual.filter((m) => m && m.id && m.date && m.opp && Date.parse(m.date) > Date.now() && !have.has(m.id) && !have.has(key(m)));
        if (add.length) this.setKv("manual", [...cur, ...add].sort((x, y) => Date.parse(x.date) - Date.parse(y.date)).slice(-30));
      }
      return { ok: true };
    }
    return { ok: false, msg: "أمر غير معروف" };
  }
}

Object.assign(Goals.prototype, Watch, Automation, Highlightly);
