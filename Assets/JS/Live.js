/* =====================================================================
   Live.js: keeps the live numbers and match lists fresh. It asks the
   Worker (/api/live) every minute, every 30 seconds around matches, and
   not at all while the tab is hidden.
   ===================================================================== */

const NORMAL = 60e3;       // between checks on a quiet day
const MATCH = 30e3;        // between checks around and during a match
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
  let last = current, timer = 0;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(tick, busy(last) ? MATCH : NORMAL); };
  async function tick() {
    if (document.hidden) return schedule();
    const live = await fetchLive();
    if (live) { last = live; onData(live); } else onFail();
    schedule();
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
  schedule();
}
