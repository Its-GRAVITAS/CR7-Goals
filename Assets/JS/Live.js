/* =====================================================================
   Live.js: keeps the live numbers and match lists fresh. It asks the
   Worker (/api/live) every 5 minutes, every minute around matches, and
   not at all while the tab is hidden or left untouched for an hour.
   ===================================================================== */

const NORMAL = 5 * 60e3;   // between checks on a quiet day
const MATCH = 60e3;        // between checks around and during a match
const IDLE = 3600e3;       // a page nobody touched for this long stops asking until it is used again
const NEAR = 15 * 60e3;    // "around a match" starts this long before kick-off
const AFTER = 3 * 3600e3;  // and ends this long after it

/** True when a match is being played or starts soon. */
function busy(live) {
  const M = live?.matches;
  if (!M) return false;
  if ((M.live || []).some((m) => m.state !== "post")) return true;
  const now = Date.now();
  return (M.next || []).some((m) => { const t = Date.parse(m.date) - now; return t < NEAR && t > -AFTER; });
}

/** Fetches the live data once. Resolves to null when the Worker can't be reached. */
export async function fetchLive() {
  try {
    const r = await fetch("/api/live", { cache: "no-store", headers: { accept: "application/json" } });
    if (!r.ok) return null;
    const j = await r.json();
    return j && j.facts && Number.isFinite(+j.facts.total) ? j : null;
  } catch {
    return null;
  }
}

/**
 * Starts polling. onData(live) runs with every good answer, onFail() when a
 * check fails (the page then keeps showing the last known numbers).
 */
export function startLive(current, onData, onFail) {
  let last = current, timer = 0, asking = false, askedAt = Date.now(), usedAt = Date.now();
  const wait = () => (busy(last) ? MATCH : NORMAL);
  const resting = () => document.hidden || Date.now() - usedAt > IDLE;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(tick, wait()); };
  async function tick() {
    if (asking) return;
    if (resting()) return schedule();
    asking = true;
    askedAt = Date.now();
    const live = await fetchLive();
    asking = false;
    if (live) { last = live; onData(live); } else onFail();
    schedule();
  }
  // back to the page, or touching it again after a long pause: ask at once if the numbers are old
  const back = () => {
    const rested = Date.now() - usedAt > IDLE;
    usedAt = Date.now();
    if (!document.hidden && (rested || Date.now() - askedAt > MATCH)) tick();
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) back(); });
  for (const e of ["pointerdown", "keydown", "scroll"]) addEventListener(e, () => { if (Date.now() - usedAt > IDLE) back(); else usedAt = Date.now(); }, { passive: true, capture: true });
  schedule();
}
