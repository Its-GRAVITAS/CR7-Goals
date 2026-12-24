// =====================================================================
// Pages.js: builds the pages before they reach the visitor, so people
// and search engines get the full content without waiting for scripts.
// Also /theme.css, /robots.txt, /sitemap.xml, /site.webmanifest and 404.
// =====================================================================
import { context, renderBody, renderHead, renderNotFound, renderPrivacy, PRIVACY, fontsUrl, fontLinks, themeCss, hash, pick, esc } from "../Assets/JS/Render.js";

export const PATHS = { en: "/", ar: "/ar" };
// Google Ads measurement (Assets/JS/GoogleTag.js): hosts from Google's CSP guide for the Google tag with
// Google Ads conversions and remarketing. Country Google domains must be listed one by one: the ad countries.
const G_SCRIPT = "https://www.googletagmanager.com https://www.googleadservices.com https://www.google.com";
const G_HOSTS = "https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://pagead2.googlesyndication.com https://www.google.com https://www.google.com.sa https://www.google.com.kw https://www.google.com.qa https://www.google.ae";
const SECURITY = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy": "default-src 'self'; " +
    `script-src 'self' https://static.cloudflareinsights.com ${G_SCRIPT}; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; ` +
    `img-src 'self' data: blob: https://i.ytimg.com ${G_HOSTS}; frame-src https://www.youtube-nocookie.com https://www.googletagmanager.com https://td.doubleclick.net; ` +
    `connect-src 'self' https://cloudflareinsights.com ${G_HOSTS} https://ad.doubleclick.net; frame-ancestors 'self'; base-uri 'self'; form-action 'self'`,
};

/** Only cr7-goals.com is the real site; every other address is hidden from search engines. */
export const isLive = (url) => url.hostname === "cr7-goals.com";

/** Tells browsers to use only https on the real address (no subdomains, no preload). */
export function hsts(res, url) {
  if (!isLive(url)) return res;
  const out = new Response(res.body, res);
  out.headers.set("Strict-Transport-Security", "max-age=31536000");
  return out;
}

/** Adds "don't index" to a response when the site is not on its real address. */
export function noindex(res, live) {
  if (live) return res;
  const out = new Response(res.body, res);
  out.headers.set("X-Robots-Tag", "noindex, nofollow");
  return out;
}

/** Cache key of /theme.css: made from the file itself, so any change in it (data, numbers or code) gets a new address. */
const themeVersion = (site, live) => hash(themeCss(site, live));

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
  const data = JSON.stringify({ site: { ...site, privacy: { link: site.privacy?.link } }, live }).replace(/</g, "\\u003c");
  // (functions, not strings: a "$&" typed in the admin would otherwise be read as a replace pattern)
  html = html
    .replace(/<title>[^<]*<\/title>\n?/, "")
    .replace("<!--HEAD-->", () => head)
    .replace("<!--BODY-->", () => `${renderBody(ctx, PATHS)}<script type="application/json" id="page-data">${data}</script>`);
  const h = new Headers({ "content-type": "text/html; charset=utf-8", "Cache-Control": preview ? "no-store" : "no-cache", ...SECURITY });
  if (!isLive(url) || preview) h.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(html, { status: 200, headers: h });
}

/** The privacy page in one language. It uses the same template as the main page, without the live data. */
export async function privacy(env, url, { site, live, lang, preview }) {
  const tpl = await env.ASSETS.fetch(new URL(lang === "ar" ? "/ar.html" : "/index.html", url.origin));
  const ctx = context(site, live, lang), hidden = !isLive(url) || preview;
  const head = renderHead(ctx, {
    paths: PRIVACY, noindex: hidden, themeHref: `/theme.css?v=${themeVersion(site, live)}`,
    title: `${pick(site.privacy?.title, lang)} | ${pick(site.site?.name, lang)}`, description: pick(site.privacy?.description, lang),
  });
  const html = (await tpl.text())
    .replace(/<title>[^<]*<\/title>\n?/, "")
    .replace("<!--HEAD-->", () => head)
    .replace("<!--BODY-->", () => renderPrivacy(ctx, PATHS));
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "Cache-Control": preview ? "no-store" : "no-cache", ...(hidden ? { "X-Robots-Tag": "noindex, nofollow" } : {}), ...SECURITY } });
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

/** sitemap.xml: the main page and the privacy page, each with both languages. */
export function sitemap(site, live, url) {
  const origin = site.site?.origin || "https://cr7-goals.com";
  const alt = (at) => `<xhtml:link rel="alternate" hreflang="en" href="${origin}${at.en}"/><xhtml:link rel="alternate" hreflang="ar" href="${origin}${at.ar}"/><xhtml:link rel="alternate" hreflang="x-default" href="${origin}${at.en}"/>`;
  const one = (at, l, day, pr) => `<url><loc>${origin}${at[l]}</loc>${day ? `<lastmod>${day}</lastmod>` : ""}<priority>${pr}</priority>${alt(at)}</url>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${one(PATHS, "en", live.modified, "1.0")}${one(PATHS, "ar", live.modified, "0.9")}${one(PRIVACY, "en", site.privacy?.updated, "0.1")}${one(PRIVACY, "ar", site.privacy?.updated, "0.1")}</urlset>\n`;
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
    // "maskable": Android may cut the icon into its own shape, so the 7 stays well inside the square
    icons: [[ic.icon192, "192x192"], [ic.icon512, "512x512"]].filter(([src]) => src).flatMap(([src, sizes]) => ["any", "maskable"].map((purpose) => ({ src, sizes, type: "image/png", purpose }))),
  };
  return new Response(JSON.stringify(body, null, 1), { headers: { "content-type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } });
}
