// =====================================================================
// Admin.js: the /admin page of v2 and its API. New and separate from
// main's admin: its own cookie, its own sessions and data (Content DO).
// - The password is the Worker secret ADMIN_PASSWORD, checked here only.
//   Without it the admin stays locked.
// - A login gives a random session token in an HttpOnly, Secure,
//   SameSite=Strict cookie. 3 wrong passwords lock the IP for 15 minutes.
// - Every change must come from this site's own pages (Origin check).
// =====================================================================
import { ADMIN_PAGE } from "./AdminPage.js";
import { sha, json, botOn } from "./Util.js";
import { LOGIN_TRIES, LOCK_MIN } from "./Content.js";
import { fixedClubs } from "../Assets/JS/Schema.js";
import { visitsReport } from "./Visits.js";
import { TPL_KEYS } from "./Bot.js";

export const COOKIE = "__Host-cr7v2admin";
const HTML = { "content-type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data: blob: https://i.ytimg.com; frame-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" };

const content = (env) => env.CONTENT.get(env.CONTENT.idFromName("site"));
const goals = (env) => env.GOALS.get(env.GOALS.idFromName("site"));
const cookieOf = (request) => (request.headers.get("cookie") || "").split(/;\s*/).find((x) => x.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1) || "";
const ipKey = (request) => sha("ip:" + (request.headers.get("cf-connecting-ip") || "?"));

/** True when a login or logout form was sent by another site. (These pages send no referrer, so browsers may say "null" for the origin.) */
const foreign = (request, url) => {
  const o = request.headers.get("origin"), from = request.headers.get("sec-fetch-site");
  return (!!o && o !== "null" && o !== url.origin) || (!!from && from !== "same-origin" && from !== "none");
};

/** True when the request carries a valid admin session. */
export async function isAdmin(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const t = cookieOf(request);
  return !!t && (await content(env).checkSession(t));
}

/** Every link and video of the site, for the daily link check. */
export function linksOf(site) {
  const out = [];
  for (const sec of site.sections || []) {
    for (const it of sec.items || []) {
      if (it.video) out.push({ video: it.video, outside: !!it.outside, where: `${sec.id}: ${it.title?.ar || it.title?.en || it.n || ""}` });
      if (it.image?.creditUrl) out.push({ url: it.image.creditUrl, where: `${sec.id}: حقوق صورة` });
    }
    if (sec.cta?.href) out.push({ url: sec.cta.href, where: `${sec.id}: زر التنبيهات` });
  }
  for (const s of site.footer?.sources || []) out.push({ url: s.href, where: `الفوتر: ${s.label?.ar || ""}` });
  for (const s of site.footer?.links || []) out.push({ url: s.href, where: `الفوتر: ${s.label?.ar || ""}` });
  return out.filter((x) => x.video || /^https:/.test(x.url || ""));
}

/** What the cron and the admin pass to the Goals object from the site data. */
export const goalsOpts = (site) => ({ fixedClubs: fixedClubs(site), teamsAr: site.dict?.teams || {}, leagues: site.dict?.leagues || {}, links: linksOf(site) });

/** "production" on cr7-goals.com, "preview" anywhere else (v2). */
const modeOf = (env) => (env.MODE === "production" ? "production" : "preview");

/** The page shown when the login is locked. */
function lockedPage(until, env) {
  const min = Math.max(1, Math.ceil((until - Date.now()) / 60000));
  const html = ADMIN_PAGE.replace("data-state=\"__STATE__\"", `data-state="locked" data-minutes="${min}" data-tries="${LOGIN_TRIES}"`).replace("__MODE__", modeOf(env));
  return new Response(html, { status: 429, headers: { ...HTML, "Retry-After": String(min * 60) } });
}

/** Handles everything under /admin. */
export async function admin(request, env, url) {
  const p = url.pathname, method = request.method;

  if (p === "/admin/login" && method === "POST") {
    if (foreign(request, url)) return json({ error: "origin" }, { status: 403 });
    if (!env.ADMIN_PASSWORD) return Response.redirect(url.origin + "/admin", 303);
    const ip = await ipKey(request);
    const c = content(env);
    const { until, tries } = await c.loginTry(ip);
    if (until) return lockedPage(until, env);
    const form = await request.formData().catch(() => null);
    const pw = String(form?.get("password") || "");
    if ((await sha("admin:" + pw)) === (await sha("admin:" + env.ADMIN_PASSWORD))) {
      await c.loginOk(ip);
      const s = await c.newSession();
      return new Response(null, { status: 303, headers: { Location: "/admin", "Set-Cookie": `${COOKIE}=${s.token}; Path=/; Max-Age=${s.maxAge}; HttpOnly; Secure; SameSite=Strict` } });
    }
    await new Promise((r) => setTimeout(r, 800)); // slows down guessing
    const fail = await c.loginFail(ip, tries);
    if (fail.until) {
      if (fail.tell) await goals(env).notifyAdmins(`🔒 لوحة الأدمن: ${LOGIN_TRIES} محاولات دخول بكلمة سر غلط، انقفل الدخول من هذا الجهاز ${LOCK_MIN} دقيقة.`);
      return lockedPage(fail.until, env);
    }
    return new Response(null, { status: 303, headers: { Location: `/admin?wrong=${fail.tries}` } });
  }

  if (p === "/admin/logout" && method === "POST") {
    if (foreign(request, url)) return json({ error: "origin" }, { status: 403 });
    await content(env).endSession(cookieOf(request));
    return new Response(null, { status: 303, headers: { Location: "/admin", "Set-Cookie": `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict` } });
  }

  if (p === "/admin" || p === "/admin/") {
    const state = !env.ADMIN_PASSWORD ? "nopass" : (await isAdmin(request, env)) ? "in" : "out";
    if (state === "out") { const until = await content(env).locked(await ipKey(request)); if (until) return lockedPage(until, env); }
    return new Response(ADMIN_PAGE.replace("__STATE__", state).replace("__MODE__", modeOf(env)), { headers: HTML });
  }

  if (!p.startsWith("/admin/api/")) return new Response("Not found", { status: 404 });
  if (!(await isAdmin(request, env))) return json({ error: "login" }, { status: 401 });
  if (method !== "GET" && request.headers.get("origin") !== url.origin) return json({ error: "origin" }, { status: 403 });
  return api(request, env, url, p.slice("/admin/api/".length), method);
}

/** The admin API (the session and origin are already checked). */
async function api(request, env, url, route, method) {
  const c = content(env), g = goals(env);
  const body = method === "GET" || route === "media" ? null : await request.json().catch(() => ({}));

  switch (`${method} ${route}`) {
    case "GET state": {
      const [ed, gi] = await Promise.all([c.editorState(), g.adminInfo()]);
      return json({ content: ed, goals: gi, mode: env.MODE === "production" ? "production" : "preview", bot: botOn(env) });
    }
    case "GET visits": {
      const days = Math.max(0, Math.min(3650, parseInt(url.searchParams.get("days") || "30", 10) || 0));
      return json(await visitsReport(env, days));
    }
    case "PUT draft": return json(await c.saveDraft(body.doc));
    case "POST visits/show": return json(await c.setShowVisits(body.on === true));
    case "POST publish": {
      const r = await c.publish(String(body.note || ""));
      if (r.ok) await g.tick(env.SITE_ORIGIN || "https://cr7-goals.com", { ...goalsOpts(await c.site()), links: [], published: true }).catch(() => null);
      return json(r);
    }
    case "POST discard": return json(await c.discardDraft());
    case "POST restore": return json(await c.restore(body.id));
    case "POST reset": return json(await c.resetToDefaults());
    case "GET export": {
      const [ed, gd, media] = await Promise.all([c.editorState(), g.adminAction({ type: "exportData" }), c.exportMedia()]);
      const file = { kind: "cr7-goals-v2-export", version: 1, exportedAt: new Date().toISOString(), site: ed.live, draft: ed.draft, goals: gd.data, media };
      return new Response(JSON.stringify(file, null, 1), { headers: { "content-type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="cr7-goals-export-${file.exportedAt.slice(0, 10)}.json"`, "Cache-Control": "no-store" } });
    }
    case "GET backup": {
      const day = String(url.searchParams.get("day") || ""), data = await c.getBackup(day);
      if (!data) return json({ ok: false, msg: "النسخة غير موجودة" }, { status: 404 });
      return new Response(data, { headers: { "content-type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="cr7-goals-backup-${day}.json"`, "Cache-Control": "no-store" } });
    }
    case "POST import": {
      if (body.kind !== "cr7-goals-v2-export" || !body.site) return json({ ok: false, msg: "الملف مو ملف تصدير من هذا الأدمن" });
      const r = await c.importDoc(body.site);
      if (!r.ok) return json(r);
      if (body.goals) await g.adminAction({ type: "importData", data: body.goals });
      const imgs = await c.importMedia(body.media);
      return json({ ok: true, msg: `انستورد الملف كمسودة${imgs ? ` مع الصور (${imgs})` : ""}. عاينها وانشرها` });
    }
    case "GET media": return json(await c.listMedia());
    case "POST media": {
      const type = (request.headers.get("content-type") || "").split(";")[0].trim();
      const bytes = await request.arrayBuffer();
      return json(await c.putMedia(type, decodeURIComponent(request.headers.get("x-name") || ""), bytes));
    }
    case "DELETE media": return json(await c.deleteMedia(String(url.searchParams.get("id") || "")));
    case "POST goals": {
      const a = body || {};
      if (a.type === "linksNow") a.links = goalsOpts(await c.site()).links;
      return json(await g.adminAction(a));
    }
    case "POST bot/settings": {
      const tpl = body.tpl && typeof body.tpl === "object" ? Object.fromEntries(TPL_KEYS.filter((k) => body.tpl[k] != null).map((k) => [k, String(body.tpl[k])])) : undefined;
      return json(await g.saveSettings({ delaySec: body.delaySec, tpl }));
    }
    case "POST bot/test": return json(await g.sendTestAlert(body.tpl, body.kind));
    case "GET source/test": return json({ text: await highlightlyTest(env, ((await g.matchesData()).past.find((m) => m.team === "nas" && !m.manual)?.date || new Date().toISOString()).slice(0, 10)) });
    case "POST sessions/end": { await c.endAllSessions(); return json({ ok: true }); }
  }
  return json({ error: "not found" }, { status: 404 });
}

/** Admin-only check of the second data source (Highlightly): what it knows about Al Nassr, the Saudi leagues
 *  and Al Nassr's last match (date). Read-only; uses about 4 of the 100 free daily requests. */
async function highlightlyTest(env, date) {
  if (!env.HIGHLIGHTLY_KEY) return "❌ المفتاح HIGHLIGHTLY_KEY مو موجود في Cloudflare.";
  const out = [];
  let left = "";
  const get = async (q) => {
    const r = await fetch("https://soccer.highlightly.net" + q, { headers: { "x-rapidapi-key": env.HIGHLIGHTLY_KEY } });
    left = r.headers.get("x-ratelimit-requests-remaining") || left;
    const t = await r.text();
    let j = null; try { j = JSON.parse(t); } catch {}
    if (!r.ok) out.push(`⚠️ ${q} → HTTP ${r.status} ${t.slice(0, 200)}`);
    return j;
  };
  const teams = await get("/teams?name=" + encodeURIComponent("Al Nassr"));
  out.push("الفرق باسم Al Nassr: " + ((teams?.data || []).map((t) => `${t.name} (${t.id})`).join("، ") || "ولا شي"));
  if (teams?.plan) out.push("الباقة: " + JSON.stringify(teams.plan));
  const lg = await get("/leagues?countryCode=SA&limit=100");
  out.push("\nبطولات السعودية: " + ((lg?.data || []).map((l) => `${l.name} (${l.id}) [${(l.seasons || []).map((s) => s.season).slice(-2).join(",")}]`).join("، ") || "ولا شي"));
  const day = await get(`/matches?date=${date}&countryCode=SA&timezone=Asia/Riyadh&limit=100`);
  const ms = day?.data || [];
  out.push(`\nمباريات السعودية يوم ${date} (${ms.length}):`);
  for (const m of ms) out.push(`• ${m.league?.name} ${m.league?.season || ""}: ${m.homeTeam?.name} - ${m.awayTeam?.name} | ${m.state?.description} ${m.state?.score?.current || ""} | ${m.date} | id ${m.id}`);
  const nas = ms.find((m) => /nassr/i.test(`${m.homeTeam?.name} ${m.awayTeam?.name}`));
  if (nas) {
    const ev = await get(`/events/${nas.id}`);
    out.push(`\nأحداث مباراة النصر (${Array.isArray(ev) ? ev.length : 0}):`);
    for (const e of Array.isArray(ev) ? ev : []) out.push(`• ${e.time}' ${e.type} - ${e.player || ""} (${e.team?.name || ""})`);
  } else out.push("\nما لقيت مباراة للنصر في ذاك اليوم.");
  out.push(`\nالطلبات الباقية اليوم: ${left || "ما انعرف"}`);
  return out.join("\n");
}
