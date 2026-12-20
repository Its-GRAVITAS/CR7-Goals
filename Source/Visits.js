// =====================================================================
// Visits.js: the visitor counter. Same storage as main (Durable Object
// "Counter"), so the numbers carry over when v2 replaces main. Each
// person counts once a day; bots, crawlers and link previews are left out.
// The raw IP is never stored, only a hash of day + IP + browser.
// =====================================================================
import { DurableObject } from "cloudflare:workers";
import { riyadhDay } from "./Util.js";

export class Counter extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS hits (k TEXT PRIMARY KEY, n INTEGER NOT NULL)");
    // One row per visitor per day: a hash of day + IP + browser, so the raw IP is never stored.
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS seen (h TEXT PRIMARY KEY, day TEXT NOT NULL)");
    // Daily totals for the admin page: one row per day + kind (os, browser, country...) + value.
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS stats (day TEXT NOT NULL, dim TEXT NOT NULL, val TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, dim, val))");
    // New visitors per network (hash of day + IP) per day, so one script changing its browser name can't pile up visits.
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS nets (h TEXT PRIMARY KEY, day TEXT NOT NULL, n INTEGER NOT NULL)");
  }
  bump(day, dim, val) {
    this.ctx.storage.sql.exec("INSERT INTO stats (day, dim, val, n) VALUES (?, ?, ?, 1) ON CONFLICT(day, dim, val) DO UPDATE SET n = n + 1", day, dim, String(val || "?").slice(0, 80));
  }
  // visitor: hash for this day, or null when the request should not count (bot, other site).
  // info: { page, dims: [[kind, value]...] } for a counted page view; skipped: reason a request was left out.
  visit(day, visitor, info, skipped, net) {
    const sql = this.ctx.storage.sql;
    let add = false;
    if (visitor && net) {
      // a home or office shares one IP, so allow a few people per network a day, but not hundreds
      sql.exec("DELETE FROM nets WHERE day < ?", day);
      const used = sql.exec("SELECT n FROM nets WHERE h = ?", net).toArray()[0]?.n ?? 0;
      const fresh = !sql.exec("SELECT 1 FROM seen WHERE h = ?", visitor).toArray().length;
      if (fresh && used >= NET_MAX) { visitor = null; info = null; skipped = "too many from one network"; }
    }
    if (visitor) {
      sql.exec("DELETE FROM seen WHERE day < ?", day);
      add = sql.exec("INSERT INTO seen (h, day) VALUES (?, ?) ON CONFLICT(h) DO NOTHING RETURNING h", visitor, day).toArray().length > 0;
      if (add && net) sql.exec("INSERT INTO nets (h, day, n) VALUES (?, ?, 1) ON CONFLICT(h) DO UPDATE SET n = n + 1", net, day);
      if (info) {
        this.bump(day, "views", "all");
        this.bump(day, "viewpage", info.page);
      }
    }
    if (skipped) this.bump(day, "skipped", skipped);
    if (add) {
      for (const k of [day, "total"]) {
        sql.exec("INSERT INTO hits (k, n) VALUES (?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1", k);
      }
      if (info) for (const [dim, val] of info.dims) this.bump(day, dim, val);
    }
    const get = (k) => sql.exec("SELECT n FROM hits WHERE k = ?", k).toArray()[0]?.n ?? 0;
    return { today: get(day), total: get("total") };
  }
  // Everything the admin page shows, for the last `days` days (0 = since the stats began).
  report(today, days) {
    const sql = this.ctx.storage.sql;
    const from = days > 0 ? new Date(Date.parse(today + "T00:00:00Z") - (days - 1) * 86400e3).toISOString().slice(0, 10) : "0000";
    const daily = sql.exec("SELECT k AS day, n FROM hits WHERE k != 'total' AND k >= ? ORDER BY k", from).toArray();
    const views = Object.fromEntries(sql.exec("SELECT day, n FROM stats WHERE dim = 'views' AND day >= ?", from).toArray().map((r) => [r.day, r.n]));
    const dims = {};
    for (const r of sql.exec("SELECT dim, val, SUM(n) AS n FROM stats WHERE day >= ? AND dim != 'views' GROUP BY dim, val ORDER BY n DESC", from).toArray()) {
      (dims[r.dim] ||= []).push([r.val, r.n]);
    }
    const get = (k) => sql.exec("SELECT n FROM hits WHERE k = ?", k).toArray()[0]?.n ?? 0;
    const since = sql.exec("SELECT MIN(day) AS d FROM stats").toArray()[0]?.d || null;
    return {
      today, from: days > 0 ? from : (daily[0]?.day || today), statsSince: since,
      total: get("total"), todayVisitors: get(today), todayViews: views[today] || 0,
      days: daily.map((r) => ({ day: r.day, visitors: r.n, views: views[r.day] || 0 })),
      dims,
    };
  }
}

// ---------- who counts as a visitor ----------
// Bots, crawlers, link previews, scripts and headless browsers. In-app browsers (Telegram, WhatsApp,
// Instagram, Snapchat...) still count because they are people.
const BOT_UA = /bot|crawl|spider|slurp|scrape|facebookexternalhit|embedly|lighthouse|pagespeed|headless|phantom|selenium|puppeteer|playwright|python|curl|wget|httpclient|okhttp|axios|node-fetch|go-http|java\/|libwww|uptime|pingdom|statuscake|gtmetrix|semrush|ahrefs|mj12|petal|bytespider|ccbot|chatgpt-user|claude-user|perplexity-user|google-|bingpreview/i;

// New visitors a day from one network (IP) at most.
const NET_MAX = 20;

// Counts only a real browser on this site's own page: a browser user agent, the page's own origin
// (browsers always send it with the page's POST, scripts usually don't),
// and not flagged as a bot by Cloudflare (where the plan provides that signal).
function isHuman(request, url) {
  const ua = request.headers.get("user-agent") || "";
  if (!/Mozilla\//.test(ua) || BOT_UA.test(ua)) return false;
  const origin = request.headers.get("origin");
  if (origin !== url.origin) return false;
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const bm = request.cf?.botManagement;
  if (bm && (bm.verifiedBot || (typeof bm.score === "number" && bm.score < 30))) return false;
  if (request.cf?.verifiedBotCategory) return false;
  return true;
}

// Same person, same day: one hash. Different day: a new hash, so visitors can't be followed across days.
async function visitorKey(request, day) {
  const ip = request.headers.get("cf-connecting-ip") || "";
  const ua = request.headers.get("user-agent") || "";
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${day}|${ip}|${ua}`));
  return [...new Uint8Array(b)].slice(0, 16).map((x) => x.toString(16).padStart(2, "0")).join("");
}

// One network (IP) on one day, hashed the same way: the raw IP is never stored.
async function netKey(request, day) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`net|${day}|${request.headers.get("cf-connecting-ip") || ""}`));
  return [...new Uint8Array(b)].slice(0, 16).map((x) => x.toString(16).padStart(2, "0")).join("");
}

// Why a request to /api/visits was not counted (shown on the admin page).
function skipReason(request, url) {
  const ua = request.headers.get("user-agent") || "";
  if (!ua) return "no browser";
  if (!/Mozilla\//.test(ua)) return "script / app";
  const m = ua.match(BOT_UA);
  if (m) return m[0].toLowerCase();
  if (request.cf?.verifiedBotCategory || request.cf?.botManagement?.verifiedBot) return "cloudflare bot";
  if (!request.headers.get("origin")) return "no origin (script)";
  return "other site";
}

// Simple, readable names from the user agent.
function uaInfo(ua) {
  const os = /iPhone|iPod/.test(ua) ? "iOS" : /iPad/.test(ua) ? "iPadOS" : /Android/.test(ua) ? "Android"
    : /Windows NT/.test(ua) ? "Windows" : /CrOS/.test(ua) ? "ChromeOS" : /Mac OS X|Macintosh/.test(ua) ? "macOS"
    : /Linux/.test(ua) ? "Linux" : "Other";
  const browser = /Instagram/.test(ua) ? "Instagram app" : /FBAN|FBAV|FB_IAB/.test(ua) ? "Facebook app"
    : /Snapchat/.test(ua) ? "Snapchat app" : /musical_ly|TikTok|BytedanceWebview/.test(ua) ? "TikTok app"
    : /Telegram/.test(ua) ? "Telegram app" : /WhatsApp/.test(ua) ? "WhatsApp app" : /Twitter/.test(ua) ? "X app"
    : /Edg(e|A|iOS)?\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /OPR\/|Opera/.test(ua) ? "Opera"
    : /YaBrowser/.test(ua) ? "Yandex" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome"
    : /Safari/.test(ua) ? "Safari" : "Other";
  const device = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? "Tablet"
    : /Mobi|iPhone|Android/.test(ua) ? "Mobile" : "Desktop";
  return { os, browser, device };
}

// Where the visitor came from: the other site's name, or "Direct".
function refName(ref, own) {
  try {
    const h = new URL(ref).hostname.replace(/^(www|m|l|lm|mobile)\./, "");
    if (!h || h === own || h.endsWith("." + own)) return null;
    const known = { "t.co": "X (Twitter)", "x.com": "X (Twitter)", "twitter.com": "X (Twitter)", "instagram.com": "Instagram",
      "facebook.com": "Facebook", "snapchat.com": "Snapchat", "tiktok.com": "TikTok", "youtube.com": "YouTube",
      "web.telegram.org": "Telegram", "t.me": "Telegram", "wa.me": "WhatsApp", "web.whatsapp.com": "WhatsApp" };
    if (known[h]) return known[h];
    if (/(^|\.)google\./.test(h)) return "Google";
    if (/(^|\.)bing\.com$/.test(h)) return "Bing";
    return h;
  } catch { return null; }
}

// What one counted page view tells us, without anything that identifies the person.
function visitInfo(request, body, url) {
  const ua = request.headers.get("user-agent") || "";
  const { os, browser, device } = uaInfo(ua);
  const cf = request.cf || {};
  const page = body?.p === "ar" ? "Arabic" : "English";
  const lang = (request.headers.get("accept-language") || "").split(",")[0].split("-")[0].toLowerCase() || "?";
  const hour = String(new Date(Date.now() + 3 * 3600e3).getUTCHours()).padStart(2, "0");
  const ref = refName(String(body?.r || ""), url.hostname.replace(/^www\./, "")) || "Direct";
  return {
    page,
    dims: [["page", page], ["os", os], ["browser", browser], ["device", device], ["country", cf.country || "?"],
      ["city", cf.city ? `${cf.city}${cf.country ? ", " + cf.country : ""}` : "?"], ["ref", ref], ["lang", lang], ["hour", hour]],
  };
}

/** Handles /api/visits: GET reads the numbers, POST from a real browser also counts the visit. */
export async function visitsApi(request, env, url, isAdmin) {
  if (request.method !== "GET" && request.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, POST" } });
  }
  const day = riyadhDay();
  const stub = env.COUNTER.get(env.COUNTER.idFromName("site"));
  let visitor = null, info = null, skipped = null, net = null;
  if (request.method === "POST" && !isAdmin) {
    if (isHuman(request, url)) {
      visitor = await visitorKey(request, day);
      net = await netKey(request, day);
      const body = await request.json().catch(() => ({}));
      info = visitInfo(request, body, url);
    } else skipped = skipReason(request, url);
  }
  const data = await stub.visit(day, visitor, info, skipped, net);
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}

/** Visitor statistics for the admin page, for the last `days` days (0 = all). */
export const visitsReport = (env, days) => env.COUNTER.get(env.COUNTER.idFromName("site")).report(riyadhDay(), days);
