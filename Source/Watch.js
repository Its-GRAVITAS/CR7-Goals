// =====================================================================
// Watch.js: watching Ronaldo's matches on ESPN. Same behaviour as main:
// a goal counts once it has stood for the VAR wait (3 minutes by
// default), a counted goal that disappears is taken back after a wait,
// the lists of upcoming and recent matches refresh every 3 hours and
// right after a match. Mixed into the Goals Durable Object.
// =====================================================================
import { TEAMS, espn, eventInfo, parseLive, parseMatch } from "./Espn.js";
import { PRE_MATCH, preMatchText } from "./Bot.js";
import { botOn, siteOrigin } from "./Util.js";

const THREE_HOURS = 3 * 3600e3;
const MANUAL_DONE = 2 * 3600e3; // a match added by hand moves to the results this long after kick-off

export const Watch = {
  /** ESPN's upcoming list plus the matches added by hand (those stay until 3 hours after kick-off). */
  withManual(next) {
    const now = Date.now(), man = this.kv("manual", []).filter((m) => Date.parse(m.date) > now - MANUAL_DONE && !this.hlNear(m.date, m.team));
    return [...(next || []), ...man, ...this.hlNext(now)].sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).slice(0, 6);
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

  /** Sends one reminder to all subscribers when a match is 2 hours (or less) away. Skipped while alerts are paused. */
  preMatch(now) {
    const list = this.withManual(this.kv("schedule")?.next);
    if (!list.length) return;
    const sent = this.kv("preSent", []);
    for (const m of list) {
      const ko = Date.parse(m.date);
      if (!ko || ko <= now || ko - now > PRE_MATCH || sent.includes(m.id)) continue;
      sent.push(m.id);
      this.setKv("preSent", sent.slice(-30));
      if (this.kv("settings", {}).paused) { this.log(`pre-match ${m.opp} skipped (paused)`); continue; }
      if (!botOn(this.env)) { this.log(`pre-match ${m.opp}: bot is off in preview mode`); continue; }
      const n = this.sql.exec("INSERT INTO outbox (chat, text) SELECT chat, CASE lang WHEN 'ar' THEN ? ELSE ? END FROM subs",
        preMatchText(this.env, m, true, (o) => this.teamAr(o)), preMatchText(this.env, m, false)).rowsWritten;
      this.log(`pre-match ${m.opp} sent to ${n}`);
      this.ctx.storage.setAlarm(Date.now() + 50);
    }
  },

  /** Arabic name of an opponent, from the names list the Worker passes in (site data). */
  teamAr(o) {
    const k = String(o || "").toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
    const t = this.kv("teamsAr", {});
    return t[k] || t[k.replace(/^al/, "")] || o;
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
        this.sql.exec("INSERT INTO matches (event, league, kickoff) VALUES (?, ?, ?) ON CONFLICT(event) DO UPDATE SET league = excluded.league, kickoff = excluded.kickoff", e.id, league, kickoff);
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
    if (!up.length && !done.length) { this.alert("matches", "ESPN returned no matches: the last good lists are kept"); return null; }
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
    this.resolveAlerts("matches");
    this.touch("matches", "ESPN team schedules (Al Nassr 817, Portugal 482)");
    return sc;
  },

  /** The lists with goal numbers counted back from the total shown on the site. */
  matchesData() {
    const sc = this.kv("schedule");
    if (!sc) return null;
    const now = Date.now();
    const next = this.withManual(sc.next).filter((m) => Date.parse(m.date) > now - 2 * 3600e3);
    // ESPN's results plus the hand-added matches that ended, newest first
    const past = [...sc.past.map((m) => ({ ...m })), ...this.manualPast(), ...this.hlPast()].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    // goals already counted in matches newer than the latest result (a match being played now)
    const newest = past[0] ? Date.parse(past[0].date) : 0;
    const ids = past.map((m) => m.id);
    let n = this.facts().total - this.sql.exec("SELECT event, counted FROM matches WHERE kickoff > ?", newest + 60e3).toArray()
      .filter((r) => !ids.includes(r.event)).reduce((a, r) => a + r.counted, 0);
    for (const m of past) {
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
    return { at: sc.at, live: playing, next: next.filter((m) => !liveIds.has(m.id)), past: past.filter((m) => !playingIds.has(m.id)) };
  },

  /** Reads one match from the league scoreboard: Ronaldo's goals so far and whether it is over. */
  async readMatch(m) {
    if (String(m.event).startsWith("hl:")) return this.hlRead(m);
    const day = new Date(m.kickoff - 5 * 3600e3).toISOString().slice(0, 10).replaceAll("-", "");
    const r = await espn(this.env, `/${m.league}/scoreboard?dates=${day}`);
    if (!r.ok) { this.log(`scoreboard ${m.league} HTTP ${r.status}`); return this.hlJoin(m, null); }
    const info = parseMatch(r.data, m.event);
    if (info) info.live = parseLive(r.data, m.event, m.league);
    return this.hlJoin(m, info);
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
      const n = info.goals.length;
      if (n > m.counted + 5) { this.alert("goals", `ESPN shows ${n} goals by Ronaldo in match ${m.event}: not counted (too many to be real)`); continue; }
      if (n < m.counted) {
        // a goal we already counted is gone from ESPN (VAR): wait so a glitch doesn't undo it, then take it back
        const since = this.kv("drop:" + m.event);
        if (!since) { this.setKv("drop:" + m.event, now); this.log(`counted goal missing in ${m.event}, waiting`); }
        else if (now - since >= Math.max(this.varWait(), 120e3)) {
          const teams = this.kv("cg:" + m.event, []);
          for (let i = n; i < m.counted; i++) this.cancelGoal({ team: teams.pop() || null, score: info.score });
          this.setKv("cg:" + m.event, teams);
          this.sql.exec("UPDATE matches SET counted = ?, pending_n = NULL, pending_since = NULL WHERE event = ?", n, m.event);
          this.del("drop:" + m.event);
        }
        continue;
      }
      if (this.kv("drop:" + m.event)) { this.del("drop:" + m.event); this.log(`goal back in ${m.event}, nothing undone`); }
      if (n > m.counted) {
        if (m.pending_since == null || n !== m.pending_n) {
          // new goal seen: start (or restart) the VAR wait, but never restart the clock on an earlier goal
          const since = m.pending_since != null && n > m.pending_n ? m.pending_since : now;
          this.sql.exec("UPDATE matches SET pending_n = ?, pending_since = ? WHERE event = ?", n, since, m.event);
        } else if (now - m.pending_since >= this.varWait()) {
          const teams = this.kv("cg:" + m.event, []);
          for (let i = m.counted; i < n; i++) {
            const g = info.goals[i];
            this.addGoal({ team: TEAMS[g.team] || null, score: info.score, minute: g.minute }, undefined, info.src || "espn");
            teams.push(TEAMS[g.team] || null);
          }
          this.setKv("cg:" + m.event, teams);
          this.sql.exec("UPDATE matches SET counted = ?, pending_n = NULL, pending_since = NULL WHERE event = ?", n, m.event);
        }
      } else if (m.pending_since != null) {
        this.log(`goal dropped before counting in ${m.event} (VAR?)`);
        this.sql.exec("UPDATE matches SET pending_n = NULL, pending_since = NULL WHERE event = ?", m.event);
      }
      // stop watching 20 minutes after full time, once nothing is pending
      if (info.over && m.pending_since == null && n <= m.counted) {
        const endSeen = this.kv("end:" + m.event);
        if (!endSeen) { this.setKv("end:" + m.event, now); this.setKv("schedAt", 0); } // put the result in the recent matches right away
        else if (now - endSeen > 20 * 60e3) {
          this.sql.exec("UPDATE matches SET done = 1 WHERE event = ?", m.event);
          this.del("live:" + m.event);
          this.setKv("schedAt", 0); // refresh the match lists on the next tick
          this.del("end:" + m.event);
          this.del("cg:" + m.event);
          this.del("hlAhead:" + m.event);
        }
      }
    }
    if (goalsOn) this.touch("goals", null);
  },
};
