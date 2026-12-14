// Serves the static site and a tiny visitor counter at /api/visits.
// GET returns {today,total}; POST counts one visit first. Days follow Riyadh time (UTC+3).
import { DurableObject } from "cloudflare:workers";

export class Counter extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS hits (k TEXT PRIMARY KEY, n INTEGER NOT NULL)");
  }
  visit(day, add) {
    const sql = this.ctx.storage.sql;
    if (add) {
      for (const k of [day, "total"]) {
        sql.exec("INSERT INTO hits (k, n) VALUES (?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1", k);
      }
    }
    const get = (k) => sql.exec("SELECT n FROM hits WHERE k = ?", k).toArray()[0]?.n ?? 0;
    return { today: get(day), total: get("total") };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/visits") {
      if (request.method !== "GET" && request.method !== "POST") {
        return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, POST" } });
      }
      const day = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
      const stub = env.COUNTER.get(env.COUNTER.idFromName("site"));
      const data = await stub.visit(day, request.method === "POST");
      return Response.json(data, { headers: { "Cache-Control": "no-store" } });
    }
    // Only cr7-goals.com is the real site: www redirects there, and every other host
    // (v2.cr7-goals.com, *.workers.dev) asks search engines not to index it.
    if (url.hostname === "www.cr7-goals.com") {
      url.hostname = "cr7-goals.com";
      return Response.redirect(url.toString(), 301);
    }
    const live = url.hostname === "cr7-goals.com";
    if (url.pathname === "/robots.txt") {
      const body = live
        ? "User-agent: *\nAllow: /\n\nSitemap: https://cr7-goals.com/sitemap.xml\n"
        : "User-agent: *\nDisallow: /\n";
      return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
    }
    const res = await env.ASSETS.fetch(request);
    if (live) return res;
    const out = new Response(res.body, res);
    out.headers.set("X-Robots-Tag", "noindex, nofollow");
    return out;
  },
};
