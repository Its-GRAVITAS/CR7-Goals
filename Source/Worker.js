// =====================================================================
// Worker.js: the entry of the Worker. It routes each request:
//   /  and /ar ........ pages built from the data (Pages.js), and /privacy
//   /api/* ............ live count, matches, visits, site data, Telegram
//   /admin ............ the admin page and its API (Admin.js)
//   /theme.css, /robots.txt, /sitemap.xml, /site.webmanifest, /Media/*
// and runs the minute cron that watches the matches (Goals.js).
// Durable Objects: Counter (visits), Goals (count, matches, bot) and
// Content (site data). Their names and tables hold live data: never rename them.
// =====================================================================
import { Counter, visitsApi } from "./Visits.js";
import { Goals } from "./Goals.js";
import { Content } from "./Content.js";
import { admin, isAdmin, goalsOpts } from "./Admin.js";
import { page, privacy, notFound, theme, robots, sitemap, manifest, modified, noindex, isLive, hsts } from "./Pages.js";
import { hookSecret } from "./Bot.js";
import { botOn, siteOrigin, riyadhDay } from "./Util.js";
import SITE from "../Assets/Data/Site.json";

export { Counter, Goals, Content };

let liveNow = { at: 0, data: null }; // the last /api/live answer
let backedUp = ""; // the day already backed up, remembered so the storage isn't asked every minute

const goals = (env) => env.GOALS.get(env.GOALS.idFromName("site"));
const content = (env) => env.CONTENT.get(env.CONTENT.idFromName("site"));
const CORS = { "Access-Control-Allow-Origin": "*" };

/** The published site data, or Site.json if the Content object can't answer. */
async function siteData(env, draft) {
  try { return { ...(await content(env).page(draft)), ok: true }; } catch { return { site: SITE, stamp: 0, ok: false }; }
}

/** The live numbers and lists, or the last numbers in the data if the Goals object can't answer. */
async function liveData(env, site) {
  try { return await goals(env).pageData(); } catch { return { facts: site.facts, matches: null, stale: true }; }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    return hsts(await this.route(request, env, ctx, url), url);
  },

  async route(request, env, ctx, url) {
    const p = url.pathname;

    // Only cr7-goals.com is the real site: www and http redirect there.
    if (url.hostname === "www.cr7-goals.com" || (url.protocol === "http:" && url.hostname.endsWith("cr7-goals.com"))) {
      url.hostname = url.hostname.replace(/^www\./, "");
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }
    if (p === "/index.html" || p === "/ar.html") { url.pathname = p === "/ar.html" ? "/ar" : "/"; return Response.redirect(url.toString(), 301); }

    if (p === "/ar/" || p === "/privacy/" || p === "/ar/privacy/") { url.pathname = p.slice(0, -1); return Response.redirect(url.toString(), 301); }
    if (p === "/404" || p === "/404.html") return notFound(env, url, (await siteData(env, false)).site);

    if (p === "/admin" || p.startsWith("/admin/")) return admin(request, env, url);

    if (p === "/api/visits") return visitsApi(request, env, url, await isAdmin(request, env));
    const down = () => Response.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "60", ...CORS } });
    if (p === "/api/goals") {
      const st = await goals(env).status().catch(() => null);
      return st ? Response.json(st, { headers: { "Cache-Control": "no-store", ...CORS } }) : down();
    }
    if (p === "/api/matches") {
      const md = await goals(env).matchesData().catch(() => null);
      if (!md) return down();
      return Response.json(md, { headers: { "Cache-Control": md?.live?.length ? "no-store" : "public, max-age=60", ...CORS } });
    }
    if (p === "/api/live") {
      // many open pages ask at once during a match: the same answer serves them for 10 seconds
      if (Date.now() - liveNow.at > 10e3) {
        const { site } = await siteData(env, false);
        const data = await liveData(env, site);
        liveNow = { at: data.stale ? 0 : Date.now(), data };
      }
      return Response.json(liveNow.data, { headers: { "Cache-Control": "no-store", ...CORS } });
    }
    if (p === "/api/site") {
      const { site } = await siteData(env, false);
      return Response.json(site, { headers: { "Cache-Control": "no-cache", ...CORS } });
    }
    if (p === "/api/telegram") {
      // The bot only answers in production (MODE); a preview copy never registers the webhook.
      if (request.method !== "POST" || !botOn(env)) return new Response("Not found", { status: 404 });
      if (request.headers.get("x-telegram-bot-api-secret-token") !== await hookSecret(env)) return new Response("Forbidden", { status: 403 });
      const update = await request.json().catch(() => null);
      if (update) ctx.waitUntil(goals(env).onUpdate(update));
      return new Response("ok");
    }
    if (p.startsWith("/Media/")) {
      const m = await content(env).getMedia(p.slice(7));
      return m ? new Response(m.data, { headers: { "content-type": m.type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } }) : new Response("Not found", { status: 404 });
    }

    // the IndexNow key file (its name is the key)
    if (/^\/[0-9a-f]{32}\.txt$/.test(p) && (await goals(env).indexKey().catch(() => "")) === p.slice(1, -4)) return new Response(p.slice(1, -4), { headers: { "content-type": "text/plain; charset=utf-8" } });

    const live = isLive(url);
    if (p === "/robots.txt") return robots(url);

    if (p === "/" || p === "/ar" || p === "/privacy" || p === "/ar/privacy" || p === "/theme.css" || p === "/sitemap.xml" || p === "/site.webmanifest") {
      const preview = url.searchParams.has("preview") && (await isAdmin(request, env));
      const { site, stamp } = await siteData(env, preview);
      if (p === "/site.webmanifest") return manifest(site);
      const now = await liveData(env, site);
      now.modified = modified(now, stamp);
      if (p === "/theme.css") return theme(site, now, url);
      if (p === "/sitemap.xml") return sitemap(site, now, url);
      if (p.endsWith("/privacy")) return privacy(env, url, { site, live: now, lang: p === "/privacy" ? "en" : "ar", preview });
      return page(env, request, url, { site, live: now, lang: p === "/ar" ? "ar" : "en", preview });
    }

    const res = await env.ASSETS.fetch(request);
    if (res.status === 404 && request.method === "GET") return notFound(env, url, (await siteData(env, false)).site);
    return noindex(res, live);
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => {
      const { site } = await siteData(env, false);
      await goals(env).tick(siteOrigin(env), goalsOpts(site));
      // once a day, just after midnight in Riyadh: a copy of everything the admin can lose
      if (backedUp !== riyadhDay()) {
        if (await content(env).backupDue()) await content(env).saveBackup(await goals(env).backupData());
        backedUp = riyadhDay();
      }
    })());
  },
};
