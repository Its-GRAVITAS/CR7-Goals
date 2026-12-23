// =====================================================================
// Espn.js: reading ESPN's free (unofficial) soccer API. Same rules as
// main: Ronaldo's ESPN id, Al Nassr and Portugal, own goals and shoot-out
// kicks left out.
// =====================================================================

import { FETCH_WAIT } from "./Util.js";

export const RONALDO = "22774"; // ESPN athlete id
export const TEAMS = { "817": "nas", "482": "por" }; // ESPN team ids: Al Nassr, Portugal
export const ESPN = "https://site.api.espn.com/apis/site/v2/sports/soccer";

/** GET one ESPN address as JSON, or null. */
export async function espn(env, path) {
  const r = await fetch(`${env.ESPN_BASE || ESPN}${path}`, { headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(FETCH_WAIT) }).catch(() => null);
  if (!r || !r.ok) return { ok: false, status: r?.status ?? 0 };
  const j = await r.json().catch(() => null);
  return j ? { ok: true, data: j } : { ok: false, status: r.status };
}

/** A match that was called off or stopped: ESPN closes it with a 0-0, which is not a result. */
const isOff = (st) => /POSTPONED|CANCELED|CANCELLED|ABANDONED|SUSPENDED/i.test(String(st?.name || ""));

const scoreOf = (t) => {
  const v = t.score && typeof t.score === "object" ? (t.score.displayValue ?? t.score.value) : t.score;
  return v == null || v === "" || isNaN(+v) ? null : +v;
};

/** One event of an ESPN team schedule, seen from Ronaldo's side (Al Nassr or Portugal). */
export function eventInfo(e, teamId) {
  const c = e.competitions?.[0] || {};
  const teams = c.competitors || [];
  const us = teams.find((t) => String(t.team?.id ?? t.id) === String(teamId));
  const them = teams.find((t) => t !== us);
  if (!us || !them) return null;
  const st = c.status?.type || e.status?.type || {};
  return {
    id: String(e.id), date: e.date || c.date, team: TEAMS[String(teamId)],
    league: e.league?.slug || c.league?.slug || e.season?.slug || "",
    leagueName: e.league?.name || c.league?.name || "",
    opp: (them.team?.shortDisplayName || them.team?.displayName || them.team?.name || "").replace(/^Al-/, "Al "),
    home: c.neutralSite ? 2 : us.homeAway === "home" ? 1 : 0,
    state: isOff(st) ? "off" : st.state || (st.completed ? "post" : ""), us: scoreOf(us), them: scoreOf(them),
    venue: String(c.venue?.fullName || "").slice(0, 80), country: String(c.venue?.address?.country || "").slice(0, 60),
  };
}

/** A match being played: score, clock and the main events (goals and cards), seen from Ronaldo's side. */
export function parseLive(board, eventId, league) {
  const e = (board.events || []).find((x) => x.id === eventId);
  if (!e) return null;
  const c = e.competitions?.[0] || {};
  const teams = c.competitors || [];
  const us = teams.find((t) => TEAMS[String(t.team?.id ?? t.id)]);
  const them = teams.find((t) => t !== us);
  if (!us || !them) return null;
  const usId = String(us.team?.id ?? us.id);
  const st = c.status?.type || e.status?.type || {};
  if (isOff(st)) return null;
  const events = (c.details || []).filter((d) => !d.shootout).map((d) => {
    const a = (d.athletesInvolved || [])[0] || {};
    return {
      min: d.clock?.displayValue || "",
      kind: d.scoringPlay ? (d.ownGoal ? "og" : d.penaltyKick ? "pen" : "goal") : d.redCard ? "red" : d.yellowCard ? "yellow" : "",
      side: String(d.team?.id) === usId ? "us" : "them",
      who: a.shortName || a.displayName || "",
      cr7: a.id === RONALDO,
    };
  }).filter((x) => x.kind);
  return {
    id: String(e.id), date: e.date || c.date, team: TEAMS[usId], league: league || "",
    leagueName: board.leagues?.[0]?.name || "",
    opp: (them.team?.shortDisplayName || them.team?.displayName || "").replace(/^Al-/, "Al "),
    home: c.neutralSite ? 2 : us.homeAway === "home" ? 1 : 0,
    us: scoreOf(us) ?? 0, them: scoreOf(them) ?? 0,
    state: st.state || "", clock: st.shortDetail || c.status?.displayClock || "", events,
  };
}

/** Ronaldo's goals in one event of an ESPN scoreboard (own goals and shoot-out kicks are left out). */
export function parseMatch(board, eventId) {
  const e = (board.events || []).find((x) => x.id === eventId);
  if (!e) return null;
  const c = e.competitions?.[0] || {};
  const teams = c.competitors || [];
  const home = teams.find((t) => t.homeAway === "home") || teams[0];
  const away = teams.find((t) => t.homeAway === "away") || teams[1];
  const name = (t) => t?.team?.shortDisplayName || t?.team?.displayName || "";
  const goals = (c.details || [])
    .filter((d) => d.scoringPlay && !d.ownGoal && !d.shootout && (d.athletesInvolved || [])[0]?.id === RONALDO)
    .map((d) => ({ how: d.penaltyKick ? "pen" : "", minute: d.clock?.displayValue || "", team: d.team?.id || teams.find((t) => TEAMS[t.team?.id])?.team?.id || "" }));
  const st = e.status?.type || c.status?.type || {}, off = isOff(st);
  return {
    goals, off,
    team: TEAMS[teams.find((t) => TEAMS[String(t.team?.id ?? t.id)])?.team?.id] || null,
    over: !off && st.state === "post",
    score: home && away ? `${name(home)} ${home.score ?? ""}–${away.score ?? ""} ${name(away)}` : "",
  };
}
