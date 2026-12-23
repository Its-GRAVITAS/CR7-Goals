// =====================================================================
// Watch.js: watching Ronaldo's matches on ESPN. Same behaviour as main:
// a goal counts once it has stood for the VAR wait (3 minutes by
// default), a counted goal that disappears is taken back after a wait,
// the lists of upcoming and recent matches refresh every 3 hours and
// right after a match. Mixed into the Goals Durable Object.
// =====================================================================
import { TEAMS, espn, eventInfo, parseLive, parseMatch } from "./Espn.js";
import { PRE_MATCH, preMatchText, movedText } from "./Bot.js";
import { botOn, siteOrigin, riyadhDay } from "./Util.js";

const THREE_HOURS = 3 * 3600e3;
const MOVED = 6 * 3600e3; // a kick-off moved by more than this is a match played another day
const LATE_FROM = 5 * 3600e3, LATE_TO = 7 * 86400e3; // a match never seen ending is still read this long after kick-off
const LATE_EVERY = 10 * 60e3;
const MANUAL_DONE = 2 * 3600e3; // a match added by hand moves to the results this long after kick-off

export const Watch = {
  /** ESPN's upcoming list plus the matches added by hand (those stay until 3 hours after kick-off). */
  withManual(next) {
    const now = Date.now(), hidden = this.kv("hidden", []).map((x) => x.id), man = this.kv("manual", []).filter((m) => Date.parse(m.date) > now - MANUAL_DONE && !this.hlNear(m.date, m.team));
    return [...(next || []), ...man, ...this.hlNext(now)].filter((m) => !hidden.includes(String(m.id))).sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).slice(0, 6);
  },

  /** Matches added by hand that ended (2 hours after kick-off), for the results list. Goals are the minutes the admin typed. */
  manualPast() {
    const now = Date.now();
    return this.kv("manual", []).filter((m) => Date.parse(m.date) <= now - MANUAL_DONE && !this.hlNear(m.date, m.team))
      .map((m) => ({ ...m, goals: m.us == null ? null : Array.isArray(m.goals) ? m.goals : [] }));
  },

  /** Once per match: tells the admins on Telegram that a match added by hand ended and needs its result. */
  async askManualResults(origin) {
    const asked = this.kv("manualAsked", []);
    for (const m of this.manualPast().filter((x) => x.us == null && !asked.includes(x.id))) {
      asked.push(m.id);
      this.setKv("manualAsked", asked.slice(-30));
      const me = m.team === "por" ? "البرتغال" : "النصر";
      await this.notifyAdmins(`📝 مباراة ${me} ضد ${m.oppAr || m.opp} انتقلت للنتائج، ونتيجتها ناقصة.

ادخل النتيجة ودقائق أهداف الدون من لوحة التحكم ← الأهداف والمباريات ← مباراة يدوي:
${origin}/admin

(لو سجّل، أضف أهدافه للعدد من «أضف هدف» بنفس الصفحة)`);
      this.log(`manual match ${m.id} ended: admins asked for the result`);
    }
  },

  /**
   * Sends one reminder to all subscribers when a match is 2 hours (or less) away, and one note if
   * its time changes after that. Skipped while alerts are paused.
   */
  preMatch(now) {
    const list = this.withManual(this.kv("schedule")?.next);
    if (!list.length) return;
    const sent = this.kv("preSent", []);
    for (const m of list) {
      const ko = Date.parse(m.date);
      if (!ko || ko <= now) continue;
      const i = sent.findIndex((x) => (x.id || x) === m.id); // (older entries are the id alone)
      const moved = i >= 0 && !!sent[i].ko && Math.abs(sent[i].ko - ko) > 15 * 60e3;
      if (i >= 0 ? !moved : ko - now > PRE_MATCH) continue;
      if (i >= 0) sent.splice(i, 1);
      if (ko - now <= PRE_MATCH) sent.push({ id: m.id, ko }); // moved further away: it is reminded of again on time
      this.setKv("preSent", sent.slice(-30));
      if (this.kv("settings", {}).paused) { this.log(`pre-match ${m.opp} skipped (paused)`); continue; }
      if (!botOn(this.env)) { this.log(`pre-match ${m.opp}: bot is off in preview mode`); continue; }
      const text = moved ? movedText : preMatchText;
      const names = { team: (o) => this.teamAr(o), leagues: this.kv("leagues", {}), tpl: this.settings().tpl };
      const n = this.queue(text(this.env, m, true, names), text(this.env, m, false, names), ko);
      this.log(`pre-match ${m.opp}${moved ? " (new time)" : ""} sent to ${n}`);
    }
  },

  /** Arabic name of an opponent, from the names list the Worker passes in (site data). */
  teamAr(o) {
    const k = String(o || "").toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
    const t = this.kv("teamsAr", {});
    return t[k] || t[k.replace(/^al/, "")] || o;
  },

  /**
   * Adds a match to the watch list, or updates its time. A match that was postponed and is now set
   * for another day is watched afresh, unless goals were already counted in it.
   */
  trackMatch(event, league, ko) {
    const old = this.sql.exec("SELECT kickoff, counted, done FROM matches WHERE event = ?", event).toArray()[0];
    this.sql.exec("INSERT INTO matches (event, league, kickoff) VALUES (?, ?, ?) ON CONFLICT(event) DO UPDATE SET league = excluded.league, kickoff = excluded.kickoff", event, league, ko);
    if (!old || Math.abs(old.kickoff - ko) <= MOVED) return;
    if (old.counted) { this.alert("goals", `المباراة ${event} تغيّر موعدها بعد ما انحسب فيها ${old.counted}. راجع العدد بعد ما تنلعب`); return; }
    this.sql.exec("UPDATE matches SET done = 0, pending_n = NULL, pending_since = NULL WHERE event = ?", event);
    for (const k of ["end:", "seen:", "live:", "late:"]) this.del(k + event);
    this.log(`match ${event} moved to ${new Date(ko).toISOString().slice(0, 16)}`);
  },

  /** Tells the admins about opponents without an Arabic name: the Arabic page and messages show the English one. */
  missingNames(list) {
    if (!Object.keys(this.kv("teamsAr", {})).length) return;
    const msgs = [...new Set(list.filter((m) => !m.oppAr && this.teamAr(m.opp) === m.opp).map((m) => m.opp))]
      .map((o) => `«${o}» ما له اسم عربي، ويطلع بالإنجليزي. ضيفه من لوحة التحكم ← الأسماء`);
    this.resolveAlerts("names", msgs);
    for (const x of msgs) this.alert("names", x);
  },

  /** Puts Ronaldo's upcoming matches in the watch list. */
  async refreshFixtures() {
    const seen = new Set();
    for (const team of Object.keys(TEAMS)) {
      const r = await espn(this.env, `/all/teams/${team}/schedule?fixture=true`);
      if (!r.ok) { this.log(`fixtures ${team} HTTP ${r.status}`); continue; }
      for (const e of r.data.events || []) {
        const league = e.league?.slug || e.competitions?.[0]?.league?.slug || e.season?.slug;
        const kickoff = Date.parse(e.date);
        if (!league || !kickoff || seen.has(e.id)) continue;
        seen.add(e.id);
        this.trackMatch(e.id, league, kickoff);
      }
    }
    this.sql.exec("DELETE FROM matches WHERE kickoff < ?", Date.now() - 30 * 86400e3);
    this.setKv("fixturesAt", Date.now());
  },

  /** Reads the "upcoming" and "recent" lists from ESPN. dry=true returns them without saving (for the resume preview). */
  async refreshSchedule(dry = false) {
    const now = Date.now(), up = [], done = [];
    for (const team of Object.keys(TEAMS)) {
      for (const q of ["?fixture=true", ""]) {
        const r = await espn(this.env, `/all/teams/${team}/schedule${q}`);
        if (!r.ok) { this.log(`schedule ${team}${q} HTTP ${r.status}`); continue; }
        for (const e of r.data.events || []) {
          const m = eventInfo(e, team);
          if (!m || !m.date || !m.opp) continue;
          if (m.state === "post" && m.us != null && m.them != null) done.push(m);
          else if (m.state === "pre" && Date.parse(m.date) > now - THREE_HOURS) up.push(m);
        }
      }
    }
    if (!up.length && !done.length) { this.alert("matches", "ESPN ما رجّع مباريات، وباقي آخر قوائم سليمة"); return null; }
    const uniq = (a) => [...new Map(a.map((m) => [m.id, m])).values()];
    const next = uniq(up).sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).slice(0, 5);
    const past = uniq(done).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 5);
    for (const m of past) {
      // Ronaldo's goals in that match (minutes), read once from its scoreboard and then kept
      let g = this.kv("goals:" + m.id);
      if (!Array.isArray(g)) {
        const info = await this.readMatch({ event: m.id, league: m.league, kickoff: Date.parse(m.date) }).catch(() => null);
        if (info && info.over) { g = info.goals.map((x) => x.minute); if (!dry) this.setKv("goals:" + m.id, g); }
      }
      m.goals = Array.isArray(g) ? g : null;
      delete m.state;
    }
    for (const m of next) { delete m.state; delete m.us; delete m.them; }
    const sc = { at: now, next, past };
    if (dry) return sc;
    const keep = new Set(past.map((m) => "goals:" + m.id));
    for (const { k } of this.sql.exec("SELECT k FROM kv WHERE k LIKE 'goals:%'").toArray()) if (!keep.has(k)) this.del(k);
    this.setKv("schedule", sc);
    this.setKv("okAt", now);
    this.missingNames([...next, ...past]);
    this.resolveAlerts("matches");
    this.touch("matches", "ESPN team schedules (Al Nassr 817, Portugal 482)");
    return sc;
  },

  /** The lists with goal numbers counted back from the total shown on the site. */
  matchesData() {
    const sc = this.kv("schedule") || { at: 0, next: [], past: [] }; // (hand-added and Highlightly matches show even before ESPN ever answered)
    const now = Date.now();
    const next = this.withManual(sc.next).filter((m) => Date.parse(m.date) > now - 2 * 3600e3);
    // ESPN's results plus the hand-added matches that ended, newest first
    const past = [...sc.past.map((m) => ({ ...m })), ...this.manualPast(), ...this.hlPast()].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    // goals already counted in matches newer than the latest result (a match being played now)
    const newest = past[0] ? Date.parse(past[0].date) : 0;
    const ids = past.map((m) => m.id), kept = this.goalNumbers(), hidden = this.kv("hidden", []).map((x) => x.id);
    let n = this.facts().total - this.sql.exec("SELECT event, counted FROM matches WHERE kickoff > ?", newest + 60e3).toArray()
      .filter((r) => !ids.includes(r.event)).reduce((a, r) => a + r.counted, 0);
    for (const m of past) {
      // numbers already known (the goal record, or the goals written in Site.json) win over counting back,
      // so one match without its result doesn't lose the numbers of the older ones
      const known = kept(m);
      if (m.goals && known.length && known.length === m.goals.length) n = known[known.length - 1];
      if (!m.goals || n == null) { m.nums = null; n = null; continue; }
      m.nums = m.goals.map((_, i) => n - m.goals.length + 1 + i);
      m.mins = m.goals;
      n -= m.goals.length;
      delete m.goals;
    }
    // matches being played now (read from ESPN every minute by the cron)
    const live = this.paused("live") ? [] : this.sql.exec("SELECT v FROM kv WHERE k LIKE 'live:%'").toArray().map((r) => JSON.parse(r.v))
      .filter((l) => now - l.at < 4 * 60e3).sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    // a match that has ended leaves the live card at once (it goes to the results, never back to the upcoming list)
    const liveIds = new Set(live.map((l) => l.id));
    const playing = live.filter((l) => l.state !== "post");
    const playingIds = new Set(playing.map((l) => l.id));
    return { at: sc.at, live: playing, goals: this.recorded(), next: next.filter((m) => !liveIds.has(m.id)), past: past.filter((m) => !playingIds.has(m.id) && !hidden.includes(String(m.id))) };
  },

  /** Reads one match from the league scoreboard: Ronaldo's goals so far and whether it is over. */
  async readMatch(m) {
    if (String(m.event).startsWith("hl:")) return this.hlRead(m);
    const day = new Date(m.kickoff - 5 * 3600e3).toISOString().slice(0, 10).replaceAll("-", "");
    const r = await espn(this.env, `/${m.league}/scoreboard?dates=${day}`);
    if (!r.ok) { this.log(`scoreboard ${m.league} HTTP ${r.status}`); return this.hlJoin(m, null); }
    const info = parseMatch(r.data, m.event);
    if (info) { info.live = parseLive(r.data, m.event, m.league); this.setKv("okAt", Date.now()); }
    return this.hlJoin(m, info);
  },

  /** After a match he scored in: asks the admins for what no source gives (how, assist, video), with a link to fill it in. */
  async askGoalDetails(event) {
    const list = this.recorded().filter((g) => g.event === String(event)).map((g) => g.n).sort((a, b) => a - b);
    if (!list.length) return;
    await this.notifyAdmins(`📝 ${list.length === 1 ? `الهدف ${list[0]} ينقصه` : `الأهداف ${list.join("، ")} تنقصها`} تفاصيل: طريقة التسجيل وصانع الهدف والفيديو.\nأكملها من هنا (زر «أكمل بياناته»):\n${siteOrigin(this.env)}/admin#goals`);
  },

  /** Every minute: refresh lists when due, send reminders, and watch the matches being played. */
  async watch(now) {
    const goalsOn = !this.paused("goals");
    if (goalsOn && now - this.kv("fixturesAt", 0) > THREE_HOURS) await this.refreshFixtures().catch((e) => this.log("fixtures " + e));
    if (!this.paused("matches") && (now - this.kv("schedAt", 0) > THREE_HOURS || this.kv("schedV") !== 2)) {
      this.setKv("schedV", 2);
      this.setKv("schedAt", now);
      await this.refreshSchedule().catch((e) => this.log("schedule " + e));
    }
    if (!this.paused("matches")) await this.hlFind(now).catch((e) => this.log("highlightly " + e));
    this.preMatch(now);
    await this.askManualResults(siteOrigin(this.env)).catch((e) => this.log("manual ask " + e));
    const live = this.sql.exec("SELECT * FROM matches WHERE done = 0 AND kickoff <= ? AND (kickoff >= ? OR (league = 'hl' AND kickoff >= ?))", now + 5 * 60e3, now - 5 * 3600e3, now - 28 * 3600e3).toArray();
    for (const m of live) {
      const info = await this.readMatch(m).catch((e) => { this.log("read " + e); return null; });
      if (!info) continue;
      if (info.live && !this.paused("live")) { this.setKv("live:" + m.event, { ...info.live, at: now }); this.touch("live", "ESPN league scoreboard"); }
      if (!goalsOn) continue;
      if (info.off) continue; // postponed or stopped: nothing to count, and not over
      const n = info.goals.length;
      if (n > m.counted + 5) { this.alert("goals", `المصدر يقول الدون سجّل ${n} في المباراة ${m.event}، وما انحسبت لأن العدد غريب`); continue; }
      if (n < m.counted) {
        // a goal we already counted is gone from ESPN (VAR): wait so a glitch doesn't undo it, then take it back
        const since = this.kv("drop:" + m.event);
        if (!since) { this.setKv("drop:" + m.event, now); this.log(`counted goal missing in ${m.event}, waiting`); }
        else if (now - since >= Math.max(this.varWait(), 120e3)) this.takeBack(m, info);
        continue;
      }
      if (this.kv("drop:" + m.event)) { this.del("drop:" + m.event); this.log(`goal back in ${m.event}, nothing undone`); }
      const waiting = this.newGoals(m, info, now), ready = waiting.filter((g) => now - g.at >= this.varWait());
      if (!waiting.length && m.pending_since != null) this.log(`goal dropped before counting in ${m.event} (VAR?)`);
      if (ready.length) { this.countGoals(m, info, ready); m.counted += ready.length; }
      const left = waiting.filter((g) => !ready.includes(g));
      if (left.length) this.setKv("seen:" + m.event, left.map((g) => ({ m: g.minute, at: g.at }))); else this.del("seen:" + m.event);
      m.pending_since = left.length ? Math.min(...left.map((g) => g.at)) : null;
      this.sql.exec("UPDATE matches SET pending_n = ?, pending_since = ? WHERE event = ?", left.length ? n : null, m.pending_since, m.event);
      // stop watching 20 minutes after full time, once nothing is pending
      if (info.over && m.pending_since == null && n <= m.counted) {
        const endSeen = this.kv("end:" + m.event);
        if (!endSeen) { if (info.live) this.recordScore(info.live); this.setKv("end:" + m.event, now); this.setKv("schedAt", 0); } // put the result in the recent matches right away
        else if (now - endSeen > 20 * 60e3) {
          this.sql.exec("UPDATE matches SET done = 1 WHERE event = ?", m.event);
          this.del("live:" + m.event);
          this.setKv("schedAt", 0); // refresh the match lists on the next tick
          await this.askGoalDetails(m.event);
          this.del("end:" + m.event);
          this.del("cg:" + m.event);
          this.del("hlAhead:" + m.event);
          this.del("seen:" + m.event);
        }
      }
    }
    if (goalsOn && !live.some((m) => m.kickoff <= now)) await this.lateMatches(now).catch((e) => this.log("late " + e));
    if (goalsOn) this.touch("goals", null);
  },

  /**
   * The goals of a match that aren't counted yet, each with the time it was first seen, so every goal
   * has its own VAR wait. The sources may write a minute differently, so a minute is only a hint:
   * how many are left to count always comes from the number of goals.
   */
  newGoals(m, info, now) {
    const due = info.goals.length - m.counted;
    if (due <= 0) return [];
    const min = (x) => parseInt(x, 10) || 0;
    const known = this.kv("cg:" + m.event, []).map((g) => g?.m).filter(Boolean).map(min);
    let fresh = info.goals.filter((g) => { const i = known.indexOf(min(g.minute)); if (i < 0) return true; known.splice(i, 1); return false; });
    if (fresh.length !== due) fresh = info.goals.slice(m.counted);
    const seen = this.kv("seen:" + m.event, []);
    if (!seen.length && m.pending_since != null) seen.push({ m: fresh[0].minute, at: m.pending_since });
    return fresh.map((g) => {
      const i = seen.findIndex((x) => Math.abs(min(x.m) - min(g.minute)) <= 1);
      return { ...g, at: i < 0 ? now : seen.splice(i, 1)[0].at };
    });
  },

  /** Counts these goals of a match and remembers their team and minute, in case one is taken back. */
  countGoals(m, info, goals, silent, day) {
    const cg = this.kv("cg:" + m.event, []);
    for (const g of goals) {
      const team = TEAMS[g.team] || info.team || null;
      this.addGoal({ team, score: info.score, minute: g.minute, day, how: g.how, match: info.live || null, event: m.event }, silent, info.src || "espn");
      cg.push({ t: team, m: g.minute });
    }
    this.setKv("cg:" + m.event, cg);
    this.sql.exec("UPDATE matches SET counted = counted + ? WHERE event = ?", goals.length, m.event);
  },

  /** Takes back the counted goals the sources no longer show: the ones whose minute is gone, or else the latest. */
  takeBack(m, info) {
    const cg = this.kv("cg:" + m.event, []).map((g) => (g && typeof g === "object" ? g : { t: g, m: "" })); // (older entries are the team alone)
    const min = (x) => parseInt(x, 10) || 0, shown = info.goals.map((g) => min(g.minute));
    for (let i = info.goals.length; i < m.counted; i++) {
      const left = [...shown];
      let k = cg.findIndex((g) => { if (!g.m) return false; const j = left.indexOf(min(g.m)); if (j < 0) return true; left.splice(j, 1); return false; });
      if (k < 0) k = cg.length - 1;
      const g = k >= 0 ? cg.splice(k, 1)[0] : {};
      this.cancelGoal({ team: g.t || info.team || null, minute: g.m || undefined, score: info.score });
    }
    this.setKv("cg:" + m.event, cg);
    this.sql.exec("UPDATE matches SET counted = ?, pending_n = NULL, pending_since = NULL WHERE event = ?", info.goals.length, m.event);
    this.del("drop:" + m.event);
    this.del("seen:" + m.event);
  },

  /**
   * Matches whose end was never seen (ESPN was down for hours, or the match was read too early):
   * read again for a week, and Ronaldo's missed goals counted once two reads agree. If the count was
   * changed by hand since that kick-off, the goals may be in it already: the admins are told instead.
   */
  async lateMatches(now) {
    if (!this.kv("lateFrom")) this.setKv("lateFrom", now); // matches from before this existed are left alone
    if (now - this.kv("lateAt", 0) < LATE_EVERY) return;
    this.setKv("lateAt", now);
    const rows = this.sql.exec("SELECT * FROM matches WHERE done = 0 AND league != 'hl' AND kickoff < ? AND kickoff > ? AND kickoff >= ?", now - LATE_FROM, now - LATE_TO, this.kv("lateFrom") - LATE_FROM).toArray();
    for (const m of rows) {
      const info = await this.readMatch(m).catch(() => null);
      if (!info?.over) continue;
      const n = info.goals.length, key = "late:" + m.event;
      if (this.kv(key) !== n) { this.setKv(key, n); continue; }
      this.del(key);
      const missed = n - m.counted, by = this.kv("handAt", 0) > m.kickoff;
      if (missed > 0 && missed <= 5 && !by) {
        this.countGoals(m, info, info.goals.slice(m.counted), now - m.kickoff > 12 * 3600e3 ? true : undefined, riyadhDay(m.kickoff));
        await this.notifyAdmins(`✅ انحسب ${missed === 1 ? "هدف فايت" : `أهداف فايتة (${missed})`} من مباراة ${info.score}. العدد الحين ${this.state().total}.`);
      } else if (missed) {
        this.alert("goals", `مباراة ${info.score}: المصدر يقول الدون سجّل ${n}، والمحسوب منها ${m.counted}`, true);
        await this.notifyAdmins(`⚠️ راجع مباراة ${info.score}: المصدر يقول الدون سجّل ${n}، والمحسوب تلقائياً منها ${m.counted}${by ? "، والعدد تغيّر يدوي بعد بدايتها" : ""}. العدد الحين ${this.state().total}، وما غيّرته.`);
      }
      this.sql.exec("UPDATE matches SET done = 1, pending_n = NULL, pending_since = NULL WHERE event = ?", m.event);
      for (const k of ["live:", "end:", "cg:", "seen:", "drop:", "hlAhead:"]) this.del(k + m.event);
      this.setKv("schedAt", 0);
      this.log(`late match ${m.event} closed, ${missed} missed`);
    }
  },
};
