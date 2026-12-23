// =====================================================================
// Highlightly.js: the second data source for Ronaldo's matches, next to
// ESPN. How the two work together (Moka's rules, 20 Dec):
//   - a goal counts (after the usual VAR wait) as soon as EITHER source
//     shows it: the first one to report it wins, site and messages alike
//   - a counted goal is taken back only when EVERY source that reported
//     it no longer shows it
//   - a match only Highlightly has (the Saudi Super Cup, which ESPN
//     lacks) is watched from Highlightly alone, and shows in the lists
// Free plan: 100 requests a day, so it is used sparingly:
//   - every hour: today's matches (1 request; every 4 hours on a day that
//     has a match only Highlightly has), and once a day the days from
//     yesterday to 3 days ahead (plus Portugal's on its match days);
//     skipped from 6 hours before a match until it ends
//   - only while a match is being played: its events every 2 minutes
//     (about 60 requests for a whole match), plus its score/clock every
//     20 minutes (6 from the 100th minute, and after each goal) when
//     ESPN doesn't have the match. Slower at half time, and from the 105th
//     minute the requests left are spread to last through extra time and
//     penalties
//   - a match whose end was never seen (requests ran out, or the source was
//     down) is not closed on an old score: it is read again later, up to
//     28 hours after kick-off
// About 75 to 85 requests on a match day, about 25 on other days.
// A hard daily cap keeps some requests free for the admin's test button.
// Mixed into the Goals Durable Object. Key: the HIGHLIGHTLY_KEY secret.
// =====================================================================
import { riyadhDay, FETCH_WAIT } from "./Util.js";

const HL = "https://soccer.highlightly.net";
const ESPN_ID = { nas: "817", por: "482" }; // goals carry ESPN's team id, so the watch code maps them like ESPN's
const DAY_CAP = 92; // of the 100 free requests a day (the rest is for the admin's test button)
const LATE_CAP = 98; // a match still going after its 105th minute may use some of those too
const FIND_EVERY = 3600e3;
const FIND_MATCH_DAY = 4 * 3600e3;
const EVENTS_EVERY = 2 * 60e3;
const STATE_EVERY = 20 * 60e3;
const STATE_LATE = 6 * 60e3; // from the 100th minute, to see the end sooner
const MIN = 60e3;
const LATE = 105 * MIN; // after kick-off: a match still going is near its end, or heads into extra time
const LONGEST = 175 * MIN; // extra time and penalties are over by then
const FINAL_EVERY = 30 * MIN; // between tries to read the end of a match that was never seen ending
const GIVE_UP = 28 * 3600e3;
const SAME_MATCH = 3 * 3600e3; // Ronaldo plays one match at a time: two matches this close are the same match
const LEAGUES = { "Pro League": "ksa.1", "King's Cup": "ksa.kings.cup", "Super Cup": "ksa.super_cup" };
const GOAL = new Set(["Goal", "Penalty"]);
const CANCEL = new Set(["VAR Goal Cancelled", "VAR Goal Cancelled - Offside"]);

const teamOf = (t) => { const n = String(t?.name || ""); return /nass?r/i.test(n) ? "nas" : /^portugal$/i.test(n.trim()) ? "por" : null; };
// "Al-Nassr" -> "Al Nassr"; Highlightly adds " Saudi" to tell Al Ahli from other Al Ahlis ("Al Ahli Saudi" -> "Al Ahli", so the Arabic name is found)
const cleanName = (s) => String(s || "").replace(/^Al-/, "Al ").replace(/\s+Saudi$/i, "").trim();
const near = (a, b) => Math.abs(a - b) < SAME_MATCH;
const isCr7 = (e) => e.mine && /ronaldo/i.test(e.who);
/** One Highlightly event, kept short; mine = by Ronaldo's team in this match. */
const normEvent = (e, team) => ({ t: String(e.time || ""), type: String(e.type || ""), who: String(e.player || ""), mine: teamOf(e.team) === team });
/** Ronaldo's goals and penalties, minus the ones VAR took back. */
const cr7Goals = (events, team) => {
  const goals = events.filter((e) => isCr7(e) && GOAL.has(e.type)).map((e) => ({ how: e.type === "Penalty" ? "pen" : "", minute: e.t ? e.t + "'" : "", team: ESPN_ID[team] }));
  const cancelled = events.filter((e) => isCr7(e) && CANCEL.has(e.type)).length;
  if (cancelled) goals.splice(goals.length - Math.min(cancelled, goals.length));
  return goals;
};
/** "H - A" as [Ronaldo's team, the other team]. hlHome = his team is Highlightly's home side (on neutral ground too). */
const myScore = (m, score) => {
  const [h, a] = String(score || "").split("-").map((s) => parseInt(s, 10));
  const home = m.hlHome ?? m.home !== 0;
  return [(home ? h : a) || 0, (home ? a : h) || 0];
};
const stateOf = (d) => {
  const s = String(d || "");
  if (!s || /not started|postponed|cancel|suspend|delay|tbd|to be/i.test(s)) return "pre";
  if (/finished|after|awarded|abandon/i.test(s)) return "post";
  return "in";
};

export const Highlightly = {
  hlOn() { return !!this.env.HIGHLIGHTLY_KEY; },

  /** GET one Highlightly address as JSON, counting it against the daily cap. */
  async hl(path, cap = DAY_CAP) {
    const day = riyadhDay(), use = this.kv("hlUse", { d: day, n: 0 });
    if (use.d !== day) { use.d = day; use.n = 0; }
    if (use.n >= cap) { this.alert("source2", `خلصت طلبات Highlightly اليوم (${cap})، ويرجع يقرأ بكرة`, true); return null; }
    use.n += 1;
    this.setKv("hlUse", use);
    const r = await fetch((this.env.HL_BASE || HL) + path, { headers: { "x-rapidapi-key": this.env.HIGHLIGHTLY_KEY }, signal: AbortSignal.timeout(FETCH_WAIT) }).catch(() => null);
    const j = r?.ok ? await r.json().catch(() => null) : null;
    if (!j) {
      this.log(`highlightly ${path} HTTP ${r?.status ?? 0}`);
      const bad = this.kv("hlBad", 0) + 1;
      this.setKv("hlBad", bad);
      if (bad >= 5) this.alert("source2", `Highlightly ما يرد (آخر رد: ${r?.status || "انقطاع"}). مباريات السوبر السعودي ما تنقرأ لين يرجع`);
      return null;
    }
    if (this.kv("hlBad", 0)) this.setKv("hlBad", 0);
    this.setKv("hlOkAt", Date.now());
    this.resolveAlerts("source2");
    return j;
  },

  /** Requests still free today, up to this cap. */
  hlLeft(cap) {
    const use = this.kv("hlUse", { d: "", n: 0 });
    return cap - (use.d === riyadhDay() ? use.n : 0);
  },

  /** ESPN's id for the same match (an ESPN match of the same team, or any watched ESPN match, within 3 hours). */
  hlEspnId(m) {
    const ko = Date.parse(m.date), sc = this.kv("schedule", {});
    const s = [...(sc.next || []), ...(sc.past || [])].find((x) => x.team === m.team && near(Date.parse(x.date), ko));
    if (s) return String(s.id);
    const r = this.sql.exec("SELECT event FROM matches WHERE event NOT LIKE 'hl:%' AND kickoff > ? AND kickoff < ?", ko - SAME_MATCH, ko + SAME_MATCH).toArray();
    return r.length === 1 ? String(r[0].event) : null;
  },

  /**
   * Links a Highlightly match to ESPN's copy of it. If it was being watched on its own
   * until now, the goals already counted move to ESPN's match, so none is counted twice.
   */
  hlPair(m) {
    if (m.espn) return true;
    const id = this.hlEspnId(m);
    if (!id) return false;
    m.espn = id;
    const own = this.sql.exec("SELECT counted FROM matches WHERE event = ?", m.id).toArray()[0];
    if (own) {
      this.sql.exec("UPDATE matches SET counted = MAX(counted, ?) WHERE event = ?", own.counted, id);
      const cg = this.kv("cg:" + m.id, []);
      if (cg.length && !this.kv("cg:" + id, []).length) this.setKv("cg:" + id, cg);
      this.sql.exec("DELETE FROM matches WHERE event = ?", m.id);
      for (const k of ["cg:", "live:", "drop:", "end:"]) this.del(k + m.id);
    }
    this.log(`highlightly: ${m.opp} ${m.date} is ESPN match ${id}`);
    return true;
  },

  /**
   * Every hour: today's Al Nassr (and Portugal) matches; once a day the days around it too. Linked to
   * ESPN's where it has them. Not while a match is being played (its requests go to the match).
   */
  async hlFind(now) {
    if (!this.hlOn()) return;
    const own = this.hlOwn().some((m) => !m.over && riyadhDay(Date.parse(m.date)) === riyadhDay(now));
    if (now - this.kv("hlFindAt", 0) < (own && this.kv("hlWeek") === riyadhDay(now) ? FIND_MATCH_DAY : FIND_EVERY)) return;
    if (this.sql.exec("SELECT COUNT(*) AS n FROM matches WHERE done = 0 AND kickoff <= ? AND kickoff >= ?", now + 6 * 3600e3, now - 4 * 3600e3).one().n > 0) return;
    this.setKv("hlFindAt", now);
    const list = this.kv("hlMatches", []).filter((m) => Date.parse(m.date) > now - 30 * 86400e3);
    const sc = this.kv("schedule", {});
    const today = riyadhDay(now), daily = this.kv("hlWeek") !== today;
    if (daily) this.setKv("hlWeek", today);
    // once a day: a week back up to a week ahead (15 requests). On a day with a match today or
    // tomorrow only yesterday..+3 days (5 requests), so the match itself keeps enough of the 100 a day.
    const tomorrow = riyadhDay(now + 86400e3);
    const busy = [...(sc.next || []), ...list].some((m) => { const d = riyadhDay(Date.parse(m.date)); return d === today || d === tomorrow; });
    const span = busy ? [-1, 3] : [-7, 7];
    const days = daily ? Array.from({ length: span[1] - span[0] + 1 }, (_, i) => riyadhDay(now + (span[0] + i) * 86400e3)) : [today];
    const ended = [];
    for (const day of days) {
      const asks = [`/matches?date=${day}&countryCode=SA&timezone=Asia/Riyadh&limit=100`];
      // Portugal is asked for once a day, only on the days ESPN says it plays (saves requests)
      if (daily && (sc.next || []).some((m) => m.team === "por" && riyadhDay(Date.parse(m.date)) === day)) {
        asks.push(`/matches?date=${day}&homeTeamName=Portugal&timezone=Asia/Riyadh&limit=10`, `/matches?date=${day}&awayTeamName=Portugal&timezone=Asia/Riyadh&limit=10`);
      }
      for (const q of asks) {
        const j = await this.hl(q);
        for (const x of j?.data || []) {
          const th = teamOf(x.homeTeam), ta = teamOf(x.awayTeam), team = th || ta, ko = Date.parse(x.date);
          if (!team || !ko) continue;
          const lname = String(x.league?.name || ""), league = team === "nas" ? LEAGUES[lname] || "" : "";
          const m = {
            id: "hl:" + x.id, hid: x.id, date: new Date(ko).toISOString().slice(0, 16) + "Z", team, league, leagueName: lname,
            opp: cleanName((th ? x.awayTeam : x.homeTeam)?.name), home: league === "ksa.super_cup" ? 2 : th ? 1 : 0, hlHome: !!th,
          };
          let old = list.find((o) => o.id === m.id);
          if (old) Object.assign(old, { date: m.date, league, leagueName: lname, opp: m.opp, home: m.home, hlHome: m.hlHome });
          else { list.push((old = m)); this.log(`highlightly: found ${m.opp} ${m.date} (${lname})`); }
          // (a match still in the watch list is left to the watch code, which counts its goals)
          const watched = this.sql.exec("SELECT COUNT(*) AS n FROM matches WHERE event = ? AND done = 0 AND kickoff >= ?", m.id, now - GIVE_UP).one().n > 0;
          if (!watched && !old.over && stateOf(x.state?.description) === "post" && ko < now - 2 * 3600e3) ended.push([old, String(x.state?.score?.current || "")]);
        }
      }
    }
    // a match that already ended before it was watched (e.g. found the day after): its result and Ronaldo's goals, read once
    for (const [m, score] of ended) {
      if (this.hlPair(m)) continue;
      const ev = await this.hl(`/events/${m.hid}`);
      if (!Array.isArray(ev)) continue;
      const [us, them] = myScore(m, score);
      Object.assign(m, { over: true, us, them, goals: cr7Goals(ev.map((e) => normEvent(e, m.team)), m.team).map((g) => g.minute) });
      this.log(`highlightly: ${m.opp} ${m.date} had already ended ${us}-${them}`);
      // its goals were never counted: the admins add them by hand if they want them in the total
      if (m.goals.length) await this.notifyAdmins(`📝 لقيت مباراة خلصت قبل ما تنتابع: ${m.team === "por" ? "البرتغال" : "النصر"} ضد ${m.opp} (${us}-${them}).\nالدون سجّل فيها ${m.goals.length} (${m.goals.join("، ")}) وما انحسبت. لو تبيها بالعدد أضفها من لوحة التحكم ← «أضف هدف».`).catch(() => {});
    }
    for (const m of list) {
      if (this.hlPair(m) || m.over) continue;
      // a match ESPN doesn't have: watched from Highlightly alone
      this.trackMatch(m.id, "hl", Date.parse(m.date));
    }
    this.setKv("hlMatches", list.sort((a, b) => Date.parse(a.date) - Date.parse(b.date)));
    const keep = new Set(list.map((m) => "hlc:" + m.id));
    for (const { k } of this.sql.exec("SELECT k FROM kv WHERE k LIKE 'hlc:%'").toArray()) if (!keep.has(k)) this.del(k);
  },

  /** Highlightly's matches that ESPN doesn't have. */
  hlOwn() { return this.kv("hlMatches", []).filter((m) => !m.espn); },

  /** True when Highlightly has a match of this team close to this time (a hand-added match then gives way to it). */
  hlNear(d, team) {
    const t = Date.parse(d);
    return this.kv("hlMatches", []).some((m) => m.team === team && near(Date.parse(m.date), t));
  },

  /** Upcoming matches only Highlightly has (for the lists and the 2-hour reminder). */
  hlNext(now = Date.now()) {
    return this.hlOwn().filter((m) => !m.over && Date.parse(m.date) > now - 2 * 3600e3)
      .map(({ hid, espn, over, us, them, goals, ...m }) => m);
  },

  /** Finished matches only Highlightly has, with Ronaldo's goal minutes (for the results list). */
  hlPast() {
    return this.hlOwn().filter((m) => m.over)
      .map(({ hid, espn, over, ...m }) => ({ ...m, goals: Array.isArray(m.goals) ? m.goals : null }));
  },

  /**
   * One match as Highlightly sees it: Ronaldo's goals (minus the ones VAR took back), whether
   * it is over, the score and a live card. Asks Highlightly only while the match can be on, and
   * not more often than every 2 minutes (in between, the last answer is used).
   * own = ESPN doesn't have this match (then the score/clock is asked too). stop = no more asking.
   * Returns null while Highlightly has never answered for this match.
   */
  async hlInfo(m, own, stop) {
    const now = Date.now(), ko = Date.parse(m.date);
    const c = this.kv("hlc:" + m.id, { ok: false, at: 0, sAt: 0, events: [], state: "pre", clock: null, score: "" });
    const played = now - ko, tooLong = played > 4 * 3600e3;
    // a match only Highlightly has, never seen ending: keep trying to read its end, less often
    const late = tooLong && own && c.state !== "post" && played < GIVE_UP;
    const cap = played > LATE && !tooLong ? LATE_CAP : DAY_CAP;
    const every = late ? FINAL_EVERY : this.hlPace(played, own, c, cap);
    if (!stop && (!tooLong || late) && c.state !== "post" && played >= -2 * MIN && now - Math.max(c.at, late ? c.tryAt || 0 : 0) >= every) {
      c.tryAt = now;
      const ev = await this.hl(`/events/${m.hid}`, cap);
      if (Array.isArray(ev)) {
        const goalsIn = (l) => l.filter((e) => /goal|penalty/i.test(e.type) && e.type !== "Missed Penalty").length;
        const changed = goalsIn(ev.map((e) => ({ type: String(e.type || "") }))) !== goalsIn(c.events);
        c.events = ev.map((e) => normEvent(e, m.team));
        c.ok = true;
        c.at = now;
        if (own && (changed || late || this.hlStateDue(played, now - c.sAt, every, c))) {
          const j = await this.hl(`/matches/${m.hid}`, cap);
          const x = Array.isArray(j) ? j[0] : j?.data?.[0] || j;
          if (x?.state) { c.state = stateOf(x.state.description); c.clock = x.state.clock ?? null; c.score = String(x.state.score?.current || ""); c.desc = String(x.state.description || ""); }
          c.sAt = now;
        }
      }
      this.setKv("hlc:" + m.id, c);
    }
    // the requests ran out while the match is on: the admins hear about it once
    if (!stop && !tooLong && c.state !== "post" && played > 0 && this.hlLeft(cap) <= 0 && this.kv("hlOut") !== m.id) {
      this.setKv("hlOut", m.id);
      await this.notifyAdmins(`⚠️ خلصت طلبات Highlightly اليوم والمباراة ضد ${m.opp} ما خلصت. ${own ? "الموقع يكمل قراءة النتيجة والأهداف بعد ما تتجدد الطلبات. لو سجّل الدون الحين أضف الهدف من لوحة التحكم، ووقتها راجع العدد بعد التجديد." : "المتابعة مستمرة من ESPN."}`).catch(() => {});
    }
    if (!c.ok) return null;
    const goals = cr7Goals(c.events, m.team);
    const [us, them] = myScore(m, c.score);
    const myHome = m.hlHome ?? m.home !== 0, me = m.team === "por" ? "Portugal" : "Al Nassr";
    const over = c.state === "post";
    const score = c.score ? (myHome ? `${me} ${us}–${them} ${m.opp}` : `${m.opp} ${them}–${us} ${me}`) : "";
    const kind = (e) => (GOAL.has(e.type) ? (e.type === "Penalty" ? "pen" : "goal") : e.type === "Own Goal" ? "og" : e.type === "Yellow Card" ? "yellow" : e.type === "Red Card" ? "red" : "");
    const live = (c.state === "pre" && !c.events.length) || (!over && (tooLong || now - c.at > 20 * MIN)) ? null : { // (nothing new for 20 minutes: no live card rather than an old score)
      id: m.espn || m.id, date: m.date, team: m.team, league: m.league, leagueName: m.leagueName, opp: m.opp, home: m.home, us, them,
      state: over ? "post" : c.state, clock: /half time/i.test(c.desc || "") ? "HT" : c.clock != null ? `${c.clock}'` : "",
      events: c.events.filter((e) => kind(e)).map((e) => ({ min: e.t ? e.t + "'" : "", kind: kind(e), side: e.mine ? "us" : "them", who: e.who, cr7: isCr7(e) })),
    };
    return { goals, over, score, live, team: m.team, src: "highlightly" };
  },

  /** Time between two reads of a match's events, by how long ago it kicked off. */
  hlPace(played, own, c, cap) {
    if (own && /half time/i.test(c.desc || "") && played < 62 * MIN) return 6 * MIN;
    if (played < LATE) return EVENTS_EVERY;
    // extra time: spread what is left; a match only Highlightly has also needs its state, every second read
    const each = (Math.max(LONGEST - played, 10 * MIN) * (own ? 1.5 : 1)) / Math.max(this.hlLeft(cap), 1);
    return Math.min(Math.max(EVENTS_EVERY, Math.ceil(each / MIN) * MIN), 10 * MIN);
  },

  /** Whether the score/clock is to be read again too (since = time since the last read). */
  hlStateDue(played, since, every, c) {
    if (/half time/i.test(c.desc || "")) return played >= 62 * MIN;
    if (played >= 48 * MIN && played < 62 * MIN) return since >= 10 * MIN; // is it half time yet?
    return since >= (played > 100 * MIN ? Math.max(STATE_LATE, 2 * every) : STATE_EVERY);
  },

  /** The watch code's view of a match only Highlightly has. */
  async hlRead(row) {
    const list = this.kv("hlMatches", []), m = list.find((x) => x.id === row.event);
    if (!m || !this.hlOn()) return null;
    if (this.hlPair(m)) { this.setKv("hlMatches", list); return null; } // ESPN has it now: watched there, with both sources
    const info = await this.hlInfo(m, true, false);
    if (info?.over && !m.over) {
      const [us, them] = info.live ? [info.live.us, info.live.them] : [0, 0];
      Object.assign(m, { over: true, us, them, goals: info.goals.map((g) => g.minute) });
      this.setKv("hlMatches", list);
      this.log(`highlightly: ${m.opp} ended ${us}-${them}`);
    }
    return info;
  },

  /**
   * ESPN's view of a match (e, or null when ESPN didn't answer) joined with Highlightly's:
   * the goals come from whichever source shows MORE of them, so the first to report a goal
   * wins and a goal goes back only when neither shows it any more. ESPN decides when the
   * match is over and gives the score and live card; Highlightly fills in when ESPN can't.
   */
  async hlJoin(row, e) {
    if (!this.hlOn()) return e;
    const list = this.kv("hlMatches", []);
    const m = list.find((x) => x.espn === String(row.event));
    if (!m) return e;
    const h = await this.hlInfo(m, !e, !!e?.over).catch((err) => { this.log("highlightly " + err); return null; });
    if (!h) return e;
    if (!e) return h;
    const first = h.goals.length > e.goals.length;
    if (first && this.kv("hlAhead:" + row.event) !== h.goals.length) {
      this.setKv("hlAhead:" + row.event, h.goals.length);
      this.log(`highlightly shows ${h.goals.length} Ronaldo goal(s) in ${row.event}, ESPN ${e.goals.length}: using Highlightly`);
    }
    return { ...e, goals: first ? h.goals : e.goals, src: first ? "highlightly" : "espn", live: e.live || h.live };
  },
};
