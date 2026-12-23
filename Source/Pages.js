// =====================================================================
// Pages.js: builds the pages before they reach the visitor, so people
// and search engines get the full content without waiting for scripts.
// Also /theme.css, /robots.txt, /sitemap.xml, /site.webmanifest and 404.
// =====================================================================
import { context, renderBody, renderHead, renderNotFound, fontsUrl, fontLinks, themeCss, hash, pick, esc } from "../Assets/JS/Render.js";

export const PATHS = { en: "/", ar: "/ar" };
const SECURITY = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy": "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://i.ytimg.com; frame-src https://www.youtube-nocookie.com; connect-src 'self' https://cloudflareinsights.com; frame-ancestors 'self'; base-uri 'self'; form-action 'self'",
};

/** Only cr7-goals.com is the real site; every other address is hidden from search engines. */
export const isLive = (url) => url.hostname === "cr7-goals.com";

/** Tells browsers to use only https on the real address (no subdomains, no preload). */
export function hsts(res, url) {
  if (!isLive(url)) return res;
  const out = new Response(res.body, res);
  out.headers.set("Strict-Transport-Security", "max-age=86400");
  return out;
}

/** Adds "don't index" to a response when the site is not on its real address. */
export function noindex(res, live) {
  if (live) return res;
  const out = new Response(res.body, res);
  out.headers.set("X-Robots-Tag", "noindex, nofollow");
  return out;
}

/** Cache key of /theme.css: changes when the data or the live numbers change. */
const themeVersion = (site, live) => hash(JSON.stringify([site.theme, (site.sections || []).filter((s) => s.type === "teams" || s.kind === "trophies"), live?.facts?.total, live?.facts?.por, live?.facts?.nas]));

/** The English or Arabic page, complete, from the template file. */
export async function page(env, request, url, { site, live, lang, preview }) {
  const tpl = await env.ASSETS.fetch(new URL(lang === "ar" ? "/ar.html" : "/index.html", url.origin));
  let html = await tpl.text();
  const ctx = context(site, live, lang);
  const hero = (site.sections || []).find((s) => s.type === "hero" && s.visible !== false);
  const head = renderHead(ctx, {
    paths: PATHS, noindex: !isLive(url) || preview, themeHref: preview ? `/theme.css?preview=1&t=${Date.now()}` : `/theme.css?v=${themeVersion(site, live)}`,
    preloadImage: hero?.image,
  });
  const data = JSON.stringify({ site, live }).replace(/</g, "\\u003c");
  // (functions, not strings: a "$&" typed in the admin would otherwise be read as a replace pattern)
  html = html
    .replace(/<title>[^<]*<\/title>\n?/, "")
    .replace("<!--HEAD-->", () => head)
    .replace("<!--BODY-->", () => `${renderBody(ctx, PATHS)}<script type="application/json" id="page-data">${data}</script>`);
  const h = new Headers({ "content-type": "text/html; charset=utf-8", "Cache-Control": preview ? "no-store" : "no-cache", ...SECURITY });
  if (!isLive(url) || preview) h.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(html, { status: 200, headers: h });
}

/** The "page not found" page in the visitor's language (Arabic first, like main). */
export async function notFound(env, url, site) {
  const tpl = await env.ASSETS.fetch(new URL("/404.html", url.origin));
  const nf = site.notFound || {};
  const lang = url.pathname.startsWith("/ar") ? "ar" : "en";
  const fonts = fontsUrl(site, lang);
  let html = await tpl.text();
  html = html
    .replace(/<html lang="\w+" dir="\w+">/, `<html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}">`)
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(pick(nf.title, lang))}</title>`)
    .replace("<!--HEAD-->", () => `<meta name="robots" content="noindex"><link rel="icon" href="${esc(site.site?.icons?.favicon || "/favicon.ico")}">${fontLinks(fonts, lang)}<link rel="stylesheet" href="/theme.css?v=${themeVersion(site, null)}">`)
    .replace("<!--BODY-->", () => renderNotFound(site, lang, PATHS));
  return new Response(html, { status: 404, headers: { "content-type": "text/html; charset=utf-8", "Cache-Control": "no-cache", "X-Robots-Tag": "noindex", ...SECURITY } });
}

/** /theme.css: the admin's colours, fonts and sizes, plus the live percentages. */
export function theme(site, live, url) {
  const versioned = url.searchParams.has("v") && !url.searchParams.has("preview");
  return new Response(themeCss(site, live), { headers: { "content-type": "text/css; charset=utf-8", "Cache-Control": versioned ? "public, max-age=31536000, immutable" : "no-cache" } });
}

/** robots.txt: open everywhere. The other addresses and /admin carry a "noindex" header, which a crawler only sees if it may fetch them. */
export function robots(url) {
  const body = isLive(url)
    ? `User-agent: *\nAllow: /\n\nSitemap: https://cr7-goals.com/sitemap.xml\n`
    : "User-agent: *\nAllow: /\n";
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}

/** The day the page last changed: a goal, a published edit or a new result (for the sitemap and the structured data). */
export function modified(live, stamp) {
  const day = (t) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10);
  const past = Date.parse((live?.matches?.past || [])[0]?.date || "");
  return [live?.facts?.asof, stamp ? day(stamp) : "", past ? day(past) : ""].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "")).sort().pop() || day(Date.now());
}

/** sitemap.xml with both languages. */
export function sitemap(site, live, url) {
  const origin = site.site?.origin || "https://cr7-goals.com";
  const lastmod = live.modified;
  const alt = `<xhtml:link rel="alternate" hreflang="en" href="${origin}/"/><xhtml:link rel="alternate" hreflang="ar" href="${origin}/ar"/><xhtml:link rel="alternate" hreflang="x-default" href="${origin}/"/>`;
  const one = (p, pr) => `<url><loc>${origin}${p}</loc><lastmod>${lastmod}</lastmod><changefreq>daily</changefreq><priority>${pr}</priority>${alt}</url>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${one("/", "1.0")}${one("/ar", "0.9")}</urlset>\n`;
  const h = { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" };
  if (!isLive(url)) h["X-Robots-Tag"] = "noindex";
  return new Response(xml, { headers: h });
}

/** site.webmanifest from the site data (name, colours and icons). */
export function manifest(site) {
  const ic = site.site?.icons || {};
  const body = {
    name: pick(site.site?.name, "en"), short_name: site.site?.logo ? `${site.site.logo.text}${site.site.logo.accent}` : "CR7",
    start_url: "/", display: "standalone", background_color: site.site?.themeColor, theme_color: site.site?.themeColor,
    icons: [{ src: ic.icon192, sizes: "192x192", type: "image/png" }, { src: ic.icon512, sizes: "512x512", type: "image/png" }].filter((i) => i.src),
  };
  return new Response(JSON.stringify(body, null, 1), { headers: { "content-type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } });
}
