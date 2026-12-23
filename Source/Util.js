// =====================================================================
// Util.js: small helpers shared by the Worker modules.
// =====================================================================

/** SHA-256 of a string as hex, cut to 48 characters (same as main). */
export async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 48);
}

/** A random token for admin sessions and media names. */
export function randomId(bytes = 24) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return [...a].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/** A source that doesn't answer in this time is treated as down, so one slow site can't hold up the minute cron. */
export const FETCH_WAIT = 10e3;

/** Today's date in Riyadh (UTC+3) as YYYY-MM-DD. */
export const riyadhDay = (t = Date.now()) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10);

/** Number with thousands separators. */
export const fmt = (n) => Number(n).toLocaleString("en");

/** Arabic and English word for "goal" after a number (same rules as main). */
export const arNoun = (n) => { const r = n % 100; return n === 2 ? "هدفان" : r >= 3 && r <= 10 ? "أهداف" : r <= 2 ? "هدف" : "هدفاً"; };
/** "هدف واحد", "هدفين", "9 أهداف": a number with its word, for the middle of a sentence. */
export const arCount = (n) => (n === 1 ? "هدف واحد" : n === 2 ? "هدفين" : `${n} ${arNoun(n)}`);
export const enNoun = (n) => (n === 1 ? "goal" : "goals");

/** Fills {placeholders} in a message template. */
export const fillTpl = (t, v) => String(t).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));

/** JSON response with no caching unless told otherwise. */
export const json = (data, init = {}) => Response.json(data, { ...init, headers: { "Cache-Control": "no-store", ...(init.headers || {}) } });

/** True when the Telegram bot may talk to Telegram: production mode and a token. */
export const botOn = (env) => env.MODE === "production" && !!env.Telegram_Bot_Token;

/** The site's public address (where links in bot messages point). */
export const siteOrigin = (env) => env.SITE_ORIGIN || "https://cr7-goals.com";
