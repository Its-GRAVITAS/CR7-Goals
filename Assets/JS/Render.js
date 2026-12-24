/* =====================================================================
   Render.js: builds the whole page from the site data and the live
   numbers. The same code runs in the Cloudflare Worker (the page arrives
   complete) and in the browser (live updates and admin preview).
   Pure functions only: no DOM, no network.
   ===================================================================== */

/* ===== Text helpers ===== */

/** Escapes text for HTML content and attribute values. */
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Picks the text for one language from {en, ar}, falling back to English. */
export const pick = (v, lang) => {
  if (v == null) return "";
  if (typeof v === "object" && !Array.isArray(v)) return String(v[lang] ?? v.en ?? "");
  return String(v);
};

/** Chooses the right word form for a number: English [one, many], Arabic [one, two, few, many]. */
function plural(forms, n, lang) {
  if (!Array.isArray(forms) || !forms.length) return "";
  n = Math.abs(Math.trunc(Number(n) || 0));
  if (lang !== "ar") return forms[n === 1 ? 0 : 1] ?? forms[0];
  const r = n % 100;
  if (n === 2) return forms[1] ?? forms[0];
  if (r >= 3 && r <= 10) return forms[2] ?? forms[0];
  if (r <= 2) return forms[0];
  return forms[3] ?? forms[0];
}

/** The word form for a number, with the number itself where the form has {n} ("هدفان يفصلانه", "9 أهداف تفصله"). */
export const phrase = (forms, n, lang) => plural(forms, n, lang).replace("{n}", String(n));

/** Keeps only links that are safe to put in an href (https, mailto-free, same-site paths and anchors). */
const safeUrl = (u) => {
  const s = String(u ?? "").trim();
  return /^(https:\/\/|\/(?!\/)|#)/i.test(s) ? s : "";
};

/**
 * Replaces {key} and {key~noun} with values from ctx.vals.
 * mark=true wraps live values in <span data-k> so the browser can update them in place.
 * The input must already be escaped when mark is true.
 */
function fillTokens(str, ctx, mark) {
  return String(str ?? "").replace(/\{(\w+)(?:~(\w+))?\}/g, (m, key, noun) => {
    if (!(key in ctx.vals)) return m;
    const val = noun ? phrase(ctx.nouns[noun], ctx.vals[key], ctx.lang) : String(ctx.vals[key]);
    const out = mark ? esc(val) : val;
    return mark && ctx.liveKeys.has(key) ? `<span data-k="${key}${noun ? "~" + noun : ""}">${out}</span>` : out;
  });
}

/** Plain text with values filled in (for titles, attributes, meta tags). Not escaped. */
export const plain = (v, ctx, extra) => fillTokens(pick(v, ctx.lang), extra ? { ...ctx, vals: { ...ctx.vals, ...extra } } : ctx, false);

/** Rich text: escaped, values filled in, **bold** and [link](https://...) allowed. */
function rich(v, ctx, extra) {
  const c = extra ? { ...ctx, vals: { ...ctx.vals, ...extra } } : ctx;
  return fillTokens(esc(pick(v, ctx.lang)), c, true)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, url) => {
      const href = safeUrl(url.replace(/&amp;/g, "&"));
      if (!href) return text;
      const ext = /^https:/i.test(href);
      return `<a class="link" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${text}</a>`;
    });
}

/** Text of one interface string (site.ui), with optional values. */
const ui = (ctx, key, extra) => plain(ctx.site.ui?.[key], ctx, extra);

/* ===== Dates (always Saudi time, UTC+3) ===== */

const RIYADH = 3 * 3600e3;
const riyadh = (iso) => new Date(Date.parse(iso) + RIYADH);
const validDate = (iso) => !!iso && !Number.isNaN(Date.parse(iso));

/** "16 December 2026" / "16 ديسمبر 2026" from YYYY-MM-DD. */
function dateLong(iso, ctx) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso || "")) return "";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${ctx.site.dict.months[ctx.lang][m - 1]} ${y}`;
}

/** Day number, "Dec · Wed", kick-off time and short date of a match. */
function matchDate(iso, ctx) {
  const d = riyadh(iso), dict = ctx.site.dict, L = ctx.lang;
  const h = d.getUTCHours(), mm = String(d.getUTCMinutes()).padStart(2, "0"), h12 = h % 12 || 12;
  const am = L === "ar" ? (h < 12 ? "ص" : "م") : (h < 12 ? "AM" : "PM");
  return {
    day: String(d.getUTCDate()),
    month: `${dict.monthsShort[L][d.getUTCMonth()]} · ${dict.weekdays[L][d.getUTCDay()]}`,
    time: `${h12}:${mm} ${am}`,
    short: `${d.getUTCDate()} ${dict.monthsShort[L][d.getUTCMonth()]}`,
    long: `${d.getUTCDate()} ${dict.months[L][d.getUTCMonth()]} ${d.getUTCFullYear()}`,
  };
}

/* ===== Live context ===== */

const LIVE_KEYS = ["total", "left", "por", "nas", "clubs", "pct", "asof", "checked"];

/** Everything a template needs: data, language and the live numbers. */
export function context(site, live, lang) {
  const f = { ...(site.facts || {}), ...((live && live.facts) || {}) };
  const total = Math.max(0, Math.trunc(+f.total || 0));
  const por = Math.max(0, Math.trunc(+f.por || 0));
  const nas = Math.max(0, Math.trunc(+f.nas || 0));
  const ctx = {
    site, lang, live: live || {}, dir: lang === "ar" ? "rtl" : "ltr",
    nouns: Object.fromEntries(Object.entries(site.dict?.nouns || {}).map(([k, v]) => [k, v[lang] || v.en || []])),
    liveKeys: new Set(LIVE_KEYS),
    vals: {},
  };
  ctx.vals = {
    total, por, nas, clubs: Math.max(0, total - por),
    left: Math.max(0, 1000 - total), titles: Math.max(0, Math.trunc(+f.titles || 0)),
    pct: (Math.min(1000, total) / 10).toFixed(1),
  };
  ctx.vals.asof = dateLong(f.asof, ctx);
  ctx.vals.checked = dateLong(f.checked || f.asof, ctx);
  return ctx;
}

/** Arabic name of a team from ESPN's English name, or the name itself. */
function teamName(name, ctx) {
  if (ctx.lang !== "ar") return String(name || "");
  const k = String(name || "").toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
  const t = ctx.site.dict.teams || {};
  return t[k] || t[k.replace(/^al/, "")] || String(name || "");
}

/** Opponent of a match: the Arabic name typed with a hand-added match, else from the names list. */
const oppOf = (m, ctx) => (ctx.lang === "ar" && m.oppAr ? String(m.oppAr) : teamName(m.opp, ctx));

/** Competition name, with "Riyadh derby" added when it applies. */
function competition(m, ctx) {
  const leagues = ctx.site.dict.leagues || {};
  const lg = leagues[m.league] || leagues[String(m.league || "").toLowerCase()];
  const base = lg ? pick(lg, ctx.lang) : (ctx.lang === "ar" && m.leagueNameAr) || m.leagueName || "";
  const dz = ctx.site.dict.derby;
  const opp = String(m.opp || "").toLowerCase().replace(/[^a-z]/g, "").replace(/^al/, "");
  const derby = m.team === "nas" && dz && (dz.teams || []).some((t) => opp.endsWith(t));
  return { name: base, derby: derby ? pick(dz.label, ctx.lang) : "" };
}

const ourName = (team, ctx) => ui(ctx, team === "por" ? "por" : "nas");

/* ===== Icons: one 24px grid, one stroke ===== */

const ICONS = {
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.6 2H4.4z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
  prev: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  play: '<path d="M8 5.5v13l11-6.5z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  telegram: '<path class="icon__fill" d="M21.4 4.1 2.9 11.2c-1.2.5-1.2 1.2-.2 1.5l4.7 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.4l2.2-2.1 4.6 3.4c.8.5 1.4.2 1.6-.8l3-14.3c.3-1.3-.5-1.8-1.3-1.5zM9 13.9l8.6-5.4c.4-.3.8-.1.5.2l-7.1 6.4-.3 3.1z"/>',
  x: '<path class="icon__fill" d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.8 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.3 4.7H5.5z"/>',
  whatsapp: '<path class="icon__fill" d="M12 2a9.9 9.9 0 0 0-8.5 15l-1.4 5 5.2-1.4A9.9 9.9 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3.1.8.8-3-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .2-1.2c-.1-.2-.3-.2-.6-.3z"/>',
};

/** One icon from the set; size is sm, md or lg. */
export const icon = (name, size = "md") =>
  ICONS[name] ? `<svg class="icon icon--${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]}</svg>` : "";

/** Trophy emblems used when a trophy has no photo. Colours come from CSS. */
const EMBLEMS = {
  cup: (id) => `<svg class="emblem" viewBox="0 0 64 80" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}" x1="0" x2="1"><stop class="emblem__stop1" offset="0"/><stop class="emblem__stop2" offset=".5"/><stop class="emblem__stop3" offset="1"/></linearGradient></defs><path fill="url(#${id})" d="M16 4h32v6h10c0 12-6 20-15 22-2 6-6 10-9 11v10h8l3 9H19l3-9h8V43c-3-1-7-5-9-11C12 30 6 22 6 10h10zm-5 11c1 6 4 10 8 12-1-4-2-8-3-12zm42 0h-5c-1 4-2 8-3 12 4-2 7-6 8-12zM14 66h36v10H14z"/></svg>`,
  ball: (id) => `<svg class="emblem" viewBox="0 0 64 80" aria-hidden="true" focusable="false"><defs><radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop class="emblem__gold1" offset="0"/><stop class="emblem__gold2" offset=".45"/><stop class="emblem__gold3" offset="1"/></radialGradient></defs><circle cx="32" cy="30" r="24" fill="url(#${id})"/><path class="emblem__base" d="M22 56h20l4 10H18zM14 68h36v10H14z"/></svg>`,
};

/* ===== Shared building blocks ===== */

const attrId = (s) => String(s || "").replace(/[^\w-]/g, "");
const newTab = (ctx) => `<span class="visually-hidden"> ${esc(ui(ctx, "newWindow"))}</span>`;

/** The heading block every section starts with: eyebrow, title, lead and optional actions. */
function sectionHead(sec, ctx, actions = "", over = {}) {
  const id = attrId(sec.id);
  const eyebrow = pick(sec.eyebrow, ctx.lang);
  const lead = over.lead ?? (pick(sec.lead, ctx.lang) ? rich(sec.lead, ctx) : "");
  return `<div class="section__head"><div class="section__titles">${eyebrow ? `<p class="eyebrow">${rich(sec.eyebrow, ctx)}</p>` : ""}<h2 class="section__title" id="${id}-title">${over.title ?? rich(sec.title, ctx)}</h2>${lead ? `<p class="section__lead">${lead}</p>` : ""}</div>${actions}</div>`;
}

/** Opening and closing of a section, the same for every type. */
const sectionWrap = (sec, inner) =>
  `<section class="section section--${attrId(sec.type)}${sec.kind ? " section--" + attrId(sec.kind) : ""}" id="${attrId(sec.id)}" data-section="${attrId(sec.id)}" aria-labelledby="${attrId(sec.id)}-title"><div class="section__inner container">${inner}</div></section>`;

/** An empty state shown when a section has nothing to list. */
const empty = (v, ctx) => `<p class="empty">${rich(v, ctx)}</p>`;

/** Previous / next buttons of a carousel. */
const carouselButtons = (ctx, id) =>
  `<div class="section__actions"><button class="button button--icon" type="button" data-carousel-prev="${id}" aria-label="${esc(ui(ctx, "prev"))}">${icon("prev")}</button><button class="button button--icon" type="button" data-carousel-next="${id}" aria-label="${esc(ui(ctx, "next"))}">${icon("next")}</button></div>`;

/** An image with width, height and a tidy fallback when it fails to load. */
function image(src, alt, ctx, { w, h, cls = "", eager = false, small, sizes } = {}) {
  const url = safeUrl(src);
  if (!url) return `<span class="media__fallback" role="img" aria-label="${esc(alt || ui(ctx, "imageMissing"))}"></span>`;
  const set = srcset(url, small, w);
  return `<img class="${cls}" src="${esc(url)}"${set ? ` srcset="${esc(set)}" sizes="${esc(sizes)}"` : ""} alt="${esc(alt)}"${w ? ` width="${+w}"` : ""}${h ? ` height="${+h}"` : ""} ${eager ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"'}>`;
}

/** The width each phone or desktop screen shows the hero photo at (keep in step with Layout.css). */
const HERO_SIZES = "(min-width: 900px) and (min-height: 560px) min(calc((100vh - 180px) * 0.83), 832px), min(44vh, 100vw)";
export const SMALL_W = 640;

/** "small 640w, big 858w" when there is a smaller copy of a photo wider than it, otherwise "". */
function srcset(url, small, w) {
  const s = safeUrl(small);
  return s && url && +w > SMALL_W ? `${s} ${SMALL_W}w, ${url} ${+w}w` : "";
}

/** YouTube thumbnail for a video id (the 16:9 one, with a larger one for sharp screens). */
const ytThumb = (id) => {
  const v = attrId(id);
  return `<img class="card__img" src="https://i.ytimg.com/vi/${v}/mqdefault.jpg" srcset="https://i.ytimg.com/vi/${v}/mqdefault.jpg 320w, https://i.ytimg.com/vi/${v}/hqdefault.jpg 480w" sizes="(min-width: 900px) 30vw, 80vw" alt="" width="320" height="180" loading="lazy" decoding="async">`;
};

/* ===== Section types: one template each ===== */

/** Hero: the live count, the road to 1000 bar, the photo and the Telegram button. */
function hero(sec, ctx) {
  const L = ctx.lang, img = sec.image || {}, cta = sec.cta || {};
  const ctaHtml = cta.show && safeUrl(cta.href)
    ? `<a class="button cta hero__cta" href="${esc(safeUrl(cta.href))}" target="_blank" rel="noopener"><svg class="cta__ring" aria-hidden="true" focusable="false"><rect pathLength="100"/></svg><span class="cta__icon">${icon("bell")}</span><span class="cta__text"><b>${rich(cta.title, ctx)}</b><small>${rich(cta.text, ctx)}</small></span><span class="cta__end">${icon("telegram")}</span>${newTab(ctx)}</a>`
    : "";
  const label = plain(sec.progressLabel, ctx);
  const inner = `<div class="hero__copy">
<h1 class="eyebrow hero__eyebrow" id="hero-title">${rich(ctx.site.seo?.h1, ctx)}</h1>
<p class="hero__count"><span class="hero__line hero__kicker" data-fit>${rich(sec.kicker, ctx)}</span><span class="hero__line hero__number" data-fit data-count><span data-k="total">${ctx.vals.total}</span></span><span class="hero__line hero__word" data-fit>${rich(sec.word, ctx)}</span></p>
<div class="progress"><div class="progress__bar" role="progressbar" aria-valuemin="0" aria-valuemax="1000" aria-valuenow="${ctx.vals.total}" aria-label="${esc(label)}"><span class="progress__fill"></span></div><div class="progress__labels"><span>${esc(label)}</span><span><b data-k="total">${ctx.vals.total}</b> / 1000</span></div></div>
</div>
${ctaHtml}
<figure class="hero__media">${image(img.src, pick(img.alt, L), ctx, { w: img.width, h: img.height, cls: "hero__img", eager: true, small: img.small, sizes: HERO_SIZES })}</figure>`;
  return `<section class="section section--hero" id="${attrId(sec.id)}" data-section="${attrId(sec.id)}" aria-labelledby="hero-title"><div class="section__inner container hero">${inner}</div></section>`;
}

/** Road to 1000: the meter with its pin and ticks, then the number tiles. */
function road(sec, ctx) {
  const stats = (sec.items || []).map((it) => `<li class="card card--stat"><b class="stat__value">${rich(it.value, ctx)}</b><span class="stat__label">${rich(it.label, ctx)}</span></li>`).join("");
  const meter = `<div class="meter"><div class="meter__pin"><b class="meter__total" data-k="total">${ctx.vals.total}</b><span class="meter__left">${rich(sec.pin, ctx)}</span></div><div class="meter__track" role="img" aria-label="${esc(plain(sec.meterLabel, ctx))}"><span class="meter__fill"></span></div><div class="meter__ticks" aria-hidden="true"><span>0</span><span>500</span><span>1000</span></div></div>`;
  return sectionWrap(sec, `${sectionHead(sec, ctx)}<div class="section__body road">${meter}${stats ? `<ul class="stats" role="list">${stats}</ul>` : ""}</div>`);
}

/** One upcoming match. */
function fixtureCard(m, ctx) {
  const d = matchDate(m.date, ctx), c = competition(m, ctx);
  const ha = m.home === 2 ? "neutral" : m.home ? "home" : "away";
  return `<li class="card card--match"><div class="match__date"><b class="match__day">${esc(d.day)}</b><span class="match__month">${esc(d.month)}</span><span class="match__time">${esc(d.time)}</span></div><div class="match__info"><span class="match__vs">${esc(ui(ctx, "vs", { opp: oppOf(m, ctx) }))}</span><small class="match__comp">${esc(c.name)}${c.derby ? ` · ${esc(c.derby)}` : ""}</small></div><span class="chip chip--${ha}">${esc(ui(ctx, ha))}</span></li>`;
}

/** A match being played: score, clock and the last events. */
function liveCard(m, ctx) {
  const me = ourName(m.team, ctx), opp = oppOf(m, ctx), c = competition(m, ctx);
  const ft = m.state === "post", ht = /HT|Half/i.test(m.clock || "");
  const clock = ft ? ui(ctx, "fullTime") : ht ? ui(ctx, "halfTime") : m.state === "pre" ? ui(ctx, "soon") : String(m.clock || "").replace(/'.*$/, "'");
  const [a, b, sa, sb] = m.home === 0 ? [opp, me, m.them, m.us] : [me, opp, m.us, m.them];
  const KIND = { goal: "⚽", pen: "⚽", og: "⚽", yellow: "🟨", red: "🟥" };
  const ev = (m.events || []).slice(-3).reverse().map((e) => {
    const who = e.cr7 ? ui(ctx, "ronaldo") : e.who || ui(ctx, e.kind === "yellow" ? "yellow" : e.kind === "red" ? "red" : "goal");
    const extra = e.kind === "pen" ? " " + ui(ctx, "pen") : e.kind === "og" ? " " + ui(ctx, "og") : "";
    return `<li class="event${e.cr7 ? " event--cr7" : ""}"><span class="event__icon" aria-hidden="true">${KIND[e.kind] || ""}</span><span class="event__who">${esc(who + extra)}</span><b class="event__min">${esc(e.min)}</b></li>`;
  }).join("");
  return `<li class="card card--match card--live"><div class="live__head"><span class="chip chip--live">${esc(ui(ctx, ft ? "final" : "live"))}</span><span class="live__clock">${esc(clock)}</span></div><div class="live__score"><span class="live__team">${esc(a)}</span><b class="live__goals">${+sa || 0}–${+sb || 0}</b><span class="live__team">${esc(b)}</span></div><ul class="live__events" role="list">${ev || `<li class="event event--none">${esc(ui(ctx, "noGoals"))}</li>`}</ul><small class="match__comp">${esc(c.name)}${c.derby ? ` · ${esc(c.derby)}` : ""}</small></li>`;
}

/** Upcoming matches, with live cards first. Lists come from ESPN through the Worker. */
function fixtures(sec, ctx) {
  const M = ctx.live.matches || {};
  const live = (M.live || []).filter((m) => validDate(m.date));
  const next = (M.next || []).filter((m) => validDate(m.date)).slice(0, Math.max(0, 6 - live.length));
  const list = [...live.map((m) => liveCard(m, ctx)), ...next.map((m) => fixtureCard(m, ctx))].join("");
  const note = pick(sec.note, ctx.lang);
  return sectionWrap(sec, `${sectionHead(sec, ctx)}<div class="section__body">${list ? `<ul class="matches" role="list">${list}</ul>` : empty(sec.empty, ctx)}${note ? `<p class="section__note">${rich(sec.note, ctx)}</p>` : ""}</div>`);
}

/** Card for a goal with a video: iconic goals and the latest goals use the same card. */
function videoCard(it, ctx, i) {
  const head = `<span class="card__badge">${esc(it.badge)}</span><span class="card__rank">${String(i + 1).padStart(2, "0")}</span><span class="card__play">${icon("play", "lg")}</span><span class="card__tag">${esc(it.tag)}</span>`;
  const thumb = it.video ? ytThumb(it.video) : "";
  // a video its owner doesn't let other sites play opens on YouTube instead
  const media = it.video && it.outside
    ? `<a class="card__media" href="https://www.youtube.com/watch?v=${attrId(it.video)}${+it.start ? `&amp;t=${+it.start}s` : ""}" target="_blank" rel="noopener"><span class="visually-hidden">${esc(ui(ctx, "watch", { title: it.prefix ? `${it.prefix}: ${it.title}` : it.title }))}</span>${newTab(ctx)}${thumb}${head}</a>`
    : it.video
    ? `<button class="card__media" type="button" data-video="${attrId(it.video)}" data-start="${+it.start || 0}" data-title="${esc(it.title)}" data-meta="${esc(it.match + " · " + it.meta)}"><span class="visually-hidden">${esc(ui(ctx, "watch", { title: it.prefix ? `${it.prefix}: ${it.title}` : it.title }))}</span>${thumb}${head}</button>`
    : `<a class="card__media" href="${esc(it.href)}" target="_blank" rel="noopener"><span class="visually-hidden">${esc(it.aria)}</span>${head}</a>`;
  return `<li class="card card--video">${media}<div class="card__body"><h3 class="card__title">${it.prefix ? `<span class="visually-hidden">${esc(it.prefix)}: </span>` : ""}${esc(it.title)}</h3><p class="card__strong">${esc(it.match)}</p><p class="card__meta">${esc(it.meta)}</p>${it.text ? `<p class="card__text"><span class="card__label">${esc(it.label)}</span>${esc(it.text)}</p>` : ""}</div></li>`;
}

/** The latest goals: the ones written in the data, then the Worker's record of counted goals, then goals only seen in the results. */
export function latestGoals(sec, ctx) {
  const items = (sec.items || []).filter((g) => Number.isFinite(+g.n));
  const known = new Set(items.map((g) => +g.n));
  const top = items.reduce((a, g) => Math.max(a, +g.n), 0);
  const add = [];
  const auto = (n, m, minute, how) => { known.add(n); add.push({ n, date: riyadh(m.date).toISOString().slice(0, 10), team: m.team, opp: { en: m.opp, ar: oppOf(m, { ...ctx, lang: "ar" }) }, home: m.home, us: m.us, them: m.them, minute: parseInt(minute, 10) || null, how: how || "", league: m.league, leagueName: competition(m, ctx).name, assist: null, video: "", start: null, auto: true }); };
  for (const g of ctx.live.matches?.goals || []) if (!known.has(g.n) && validDate(g.date)) auto(g.n, g, g.minute, g.how);
  for (const m of ctx.live.matches?.past || []) {
    (m.nums || []).forEach((n, k) => {
      if (known.has(n) || n <= top) return;
      auto(n, m, (m.mins || [])[k]);
    });
  }
  // A goal can only be in the list if it is not above the live total.
  return [...add, ...items].filter((g) => +g.n <= ctx.vals.total || !ctx.vals.total).sort((a, b) => b.n - a.n).slice(0, Math.max(1, +sec.count || 10));
}

/** Turns one latest-goal entry into the fields of a video card. */
function latestFields(g, ctx, i, sec) {
  const L = ctx.lang, me = ourName(g.team, ctx), opp = pick(g.opp, L) || teamName(g.opp?.en, ctx);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(g.date || "") ? matchDate(g.date + "T09:00:00Z", ctx) : null;
  const lg = ctx.site.dict.leagues?.[g.league];
  const how = { rf: "rf", lf: "lf", hd: "hd", pen: "penalty", fk: "fk" }[g.how];
  const score = g.home === 0 ? `${opp} ${+g.them}–${+g.us} ${me}` : `${me} ${+g.us}–${+g.them} ${opp}`;
  const assist = pick(g.assist, L);
  const res = +g.us > +g.them ? "win" : +g.us < +g.them ? "loss" : "draw";
  const [label, text] = g.assist == null ? [ui(ctx, "result"), `${ui(ctx, res)} ${+g.us}–${+g.them}`]
    : g.how === "pen" ? [ui(ctx, "assist"), ui(ctx, "fromSpot")]
    : [ui(ctx, "assist"), assist || ui(ctx, "unassisted")];
  const q = ui(ctx, "search", { me, opp: L === "ar" ? opp : pick(g.opp, "en") || opp, date: d ? d.long : "" });
  return {
    video: g.video, start: g.start, outside: g.outside, badge: i ? (d ? d.short : "") : plain(sec.badge, ctx), tag: String(g.n),
    prefix: how ? ui(ctx, "goalN", { n: g.n }) : "", title: how ? ui(ctx, how) : ui(ctx, "goalN", { n: g.n }), match: score,
    meta: [lg ? pick(lg, L) : g.leagueName || g.league, d ? d.long : "", g.minute ? ui(ctx, "minute", { m: g.minute }) : ""].filter(Boolean).join(" · "),
    label, text, href: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`, aria: ui(ctx, "find", { n: g.n }),
  };
}

/** One trophy: photo (or emblem), title count, years and a short story. */
function trophyCard(t, ctx) {
  const L = ctx.lang, img = t.image || {}, name = pick(t.name, L);
  const pic = safeUrl(img.src)
    ? `${image(img.src, "", ctx, { cls: "card__img", w: img.width, h: img.height })}${img.credit ? `<a class="card__credit" href="${esc(safeUrl(img.creditUrl) || "#")}" target="_blank" rel="noopener">${esc(img.credit)}${newTab(ctx)}</a>` : ""}`
    : (EMBLEMS[t.emblem] || EMBLEMS.cup)(`emblem-${attrId(t.id)}`);
  const n = Math.max(0, +t.count || 0);
  const years = (t.years || []).map((y) => `<li class="chip">${esc(y)}</li>`).join("");
  return `<li class="card card--trophy" data-trophy="${attrId(t.id)}"><div class="card__media">${pic}<p class="trophy__count"><b>${n}</b><span>${esc(phrase(ctx.nouns[t.noun] || ctx.nouns.title, n, L))}</span></p></div><div class="card__body"><h3 class="card__title">${esc(name)}</h3>${years ? `<ul class="chips" role="list">${years}</ul>` : ""}<p class="card__text">${rich(t.blurb, ctx)}</p></div></li>`;
}

/** Horizontal list of cards. The kind decides the card: iconic, latest or trophies. */
function carousel(sec, ctx) {
  const L = ctx.lang, id = attrId(sec.id);
  let cards = "";
  if (sec.kind === "trophies") cards = (sec.items || []).map((t) => trophyCard(t, ctx)).join("");
  else if (sec.kind === "latest") cards = latestGoals(sec, ctx).map((g, i) => videoCard(latestFields(g, ctx, i, sec), ctx, i)).join("");
  else cards = (sec.items || []).map((g, i) => videoCard({
    video: g.video, start: g.start, outside: g.outside, badge: plain(sec.badge, ctx), tag: g.year, title: pick(g.title, L),
    match: pick(g.match, L), meta: pick(g.meta, L), label: plain(sec.impactLabel, ctx), text: pick(g.impact, L),
    href: g.video ? `https://www.youtube.com/watch?v=${attrId(g.video)}` : "", aria: pick(g.title, L),
  }, ctx, i)).join("");
  return sectionWrap(sec, `${sectionHead(sec, ctx, cards ? carouselButtons(ctx, id) : "")}<div class="section__body"><div class="carousel" data-carousel="${id}">${cards ? `<ul class="carousel__track" role="list">${cards}</ul>` : empty(sec.empty || ctx.site.ui?.noGoals, ctx)}</div></div>`);
}

/** Goals by team: one coloured card per team with its share of the total. */
function teams(sec, ctx) {
  const L = ctx.lang;
  const cards = (sec.items || []).map((t) => {
    const goals = t.auto && ctx.vals[t.auto] != null ? ctx.vals[t.auto] : Math.max(0, +t.goals || 0);
    const share = ctx.vals.total ? ((goals / ctx.vals.total) * 100).toFixed(1) : "0.0";
    const val = t.auto ? `<span data-k="${attrId(t.auto)}">${goals}</span>` : String(goals);
    return `<li class="card card--team${t.stripes ? " card--stripes" : ""}" data-team="${attrId(t.id)}"><p class="team__name">${esc(pick(t.name, L))}<small>${esc(pick(t.years, L))}</small></p><p class="team__goals"><b>${val}</b><span>${esc(phrase(ctx.nouns.goal, goals, L))} · <span data-share="${attrId(t.id)}">${share}</span>%</span></p><span class="team__track"><span class="team__fill"></span></span></li>`;
  }).join("");
  return sectionWrap(sec, `${sectionHead(sec, ctx)}<div class="section__body">${cards ? `<ul class="teams" role="list">${cards}</ul>` : empty(sec.empty, ctx)}</div>`);
}

/** Goal number label of a result: "Goal 991", "Goals 990–991". */
function goalTag(nums, ctx) {
  if (!nums || !nums.length) return "";
  if (nums.length === 1) return ui(ctx, "goalN", { n: nums[0] });
  return ui(ctx, nums.length === 2 ? "goalsTwo" : "goalsNM", { a: nums[0], b: nums[nums.length - 1] });
}

/** The heading and lead of the results section, written from the newest match with a goal. */
function resultsTitle(sec, ctx) {
  const A = sec.auto || {};
  const m = (ctx.live.matches?.past || []).find((x) => x.nums && x.nums.length);
  if (!m) return null;
  const k = m.nums.length, c = competition(m, ctx), d = matchDate(m.date, ctx);
  const vals = { goals: goalTag(m.nums, ctx), came: ui(ctx, k === 1 ? "came" : k === 2 ? "cameTwo" : "cameMany"), derby: c.derby, opp: oppOf(m, ctx), me: ourName(m.team, ctx), score: `${+m.us}–${+m.them}`, league: c.name, date: d.long, n: k };
  const res = +m.us > +m.them ? "win" : +m.us < +m.them ? "loss" : "draw";
  const tail = k > 2 ? A.scoredMany : k === 2 ? A.scoredTwo : A.scoredOne;
  return { title: rich(c.derby ? A.titleDerby : A.titleVs, ctx, vals), lead: rich(A[res], ctx, vals) + rich(tail, ctx, vals) };
}

/** Latest goal and recent results. */
function results(sec, ctx) {
  const auto = resultsTitle(sec, ctx);
  const past = (ctx.live.matches?.past || []).filter((m) => validDate(m.date)).slice(0, Math.max(1, +sec.count || 5));
  const rows = past.map((m, i) => {
    const d = matchDate(m.date, ctx), c = competition(m, ctx);
    // a match added by hand has no score until the admin types it in
    const pending = m.us == null || m.them == null;
    const res = pending ? "" : +m.us > +m.them ? "win" : +m.us < +m.them ? "loss" : "draw";
    const ha = m.home === 2 ? "neutral" : m.home ? "home" : "away";
    // home team first, and the score in the same order, like the goal cards
    const me = ourName(m.team, ctx), opp = oppOf(m, ctx);
    const [a, b, sa, sb] = m.home === 0 ? [opp, me, m.them, m.us] : [me, opp, m.us, m.them];
    const tag = pending ? ui(ctx, "resultSoon") : goalTag(m.nums, ctx);
    return `<li class="card card--match card--result${i === 0 ? " card--highlight" : ""}"><div class="match__date"><b class="match__day">${esc(d.day)}</b><span class="match__month">${esc(d.month)}</span></div><div class="match__info"><span class="match__vs">${esc(a)} – ${esc(b)}</span><small class="match__comp">${esc([c.name, c.derby, ui(ctx, ha), res && ui(ctx, res)].filter(Boolean).join(" · "))}</small></div><div class="match__score"><b>${pending ? "–" : `${+sa}–${+sb}`}</b>${tag ? `<span class="chip chip--goal">${esc(tag)}</span>` : ""}</div></li>`;
  }).join("");
  const head = sectionHead(sec, ctx, "", auto || {});
  const note = pick(sec.note, ctx.lang);
  return sectionWrap(sec, `${head}<div class="section__body">${rows ? `<ul class="matches matches--results" role="list">${rows}</ul>` : empty(sec.empty, ctx)}${note && rows ? `<p class="section__note">${rich(sec.note, ctx)}</p>` : ""}</div>`);
}

/** Questions and answers: only one open at a time. */
function faq(sec, ctx) {
  const items = (sec.items || []).filter((q) => pick(q.q, ctx.lang)).map((q, i) =>
    `<details class="faq__item" name="faq-${attrId(sec.id)}"${i === 0 ? " open" : ""}><summary class="faq__q">${rich(q.q, ctx)}</summary><div class="faq__a"><p>${rich(q.a, ctx)}</p></div></details>`).join("");
  return sectionWrap(sec, `${sectionHead(sec, ctx)}<div class="section__body">${items ? `<div class="faq">${items}</div>` : empty(sec.empty, ctx)}</div>`);
}

const TYPES = { hero, road, fixtures, carousel, teams, results, faq };

/** One section of any type. Unknown types render nothing. */
export const renderSection = (sec, ctx) => (TYPES[sec.type] && sec.visible !== false ? TYPES[sec.type](sec, ctx) : "");

/* ===== Page parts ===== */

/** Notice bar at the very top, set in the admin page. */
function renderBanner(ctx) {
  const b = ctx.site.banner || {};
  return b.on && pick(b.text, ctx.lang) ? `<div class="banner" role="status">${rich(b.text, ctx)}</div>` : "";
}

/** Fixed header: logo, links to the visible sections and the language switch. home: the main page's path, on other pages. */
function renderHeader(ctx, paths, home = "") {
  const s = ctx.site, L = ctx.lang, h = s.header || {};
  const links = (s.sections || []).filter((x) => x.visible !== false && TYPES[x.type] && pick(x.nav, L))
    .map((x) => `<li><a class="nav__link" href="${home}#${attrId(x.id)}">${esc(pick(x.nav, L))}</a></li>`).join("");
  const other = L === "ar" ? "en" : "ar";
  return `<a class="skip-link" href="#main">${esc(pick(h.skip, L))}</a>
<header class="site-header"><div class="site-header__inner container">
<a class="logo" href="${home || "#hero"}" aria-label="${esc(pick(s.site?.name, L))}">${esc(s.site?.logo?.text)}<b>${esc(s.site?.logo?.accent)}</b></a>
${links ? `<button class="button button--icon nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="${esc(pick(h.menu, L))}">${icon("menu")}</button><nav class="nav" id="site-nav" aria-label="${esc(pick(h.menu, L))}"><ul class="nav__list" role="list">${links}</ul></nav>` : ""}
<a class="button button--ghost lang-switch" href="${esc(paths[other])}" hreflang="${other}" lang="${other}">${icon("globe", "sm")}<span>${esc(pick(h.langLabel, L))}</span></a>
</div></header>`;
}

/** Footer: disclaimer, visitor counter, sources and credits. home: the main page's path, on other pages. */
function renderFooter(ctx, home = "") {
  const f = ctx.site.footer || {}, L = ctx.lang, s = ctx.site;
  const sources = (f.sources || []).filter((x) => safeUrl(x.href) && pick(x.label, L))
    .map((x) => `<li><a class="link" href="${esc(safeUrl(x.href))}" target="_blank" rel="noopener"><bdi>${esc(pick(x.label, L))}</bdi>${newTab(ctx)}</a></li>`).join("");
  const links = (f.links || []).filter((x) => safeUrl(x.href))
    .map((x) => `<li><a class="footer__social" href="${esc(safeUrl(x.href))}" target="_blank" rel="noopener">${icon(x.icon, "sm")}<span>${esc(pick(x.label, L))}</span>${newTab(ctx)}</a></li>`).join("");
  const priv = pick(s.privacy?.link, L) && !home ? `<p><a class="link" href="${PRIVACY[L]}">${esc(pick(s.privacy.link, L))}</a></p>` : "";
  return `<footer class="site-footer"><div class="site-footer__inner container">
<div class="footer__brand"><a class="logo" href="${home || "#hero"}">${esc(s.site?.logo?.text)}<b>${esc(s.site?.logo?.accent)}</b></a><p>${rich(f.disclaimer, ctx)}</p>${priv}${f.showVisits !== false && !home ? `<p class="footer__visits" id="visits" data-format="${esc(pick(f.visits, L))}" aria-live="polite"></p>` : ""}</div>
${sources ? `<div class="footer__sources"><h2 class="footer__title">${esc(pick(f.sourcesTitle, L))}</h2><ul role="list">${sources}</ul></div>` : ""}
</div><div class="site-footer__credit container"><p>${esc(pick(f.creditLabel, L))} <b>${esc(f.creditName)}</b></p>${links ? `<ul class="footer__links" role="list">${links}</ul>` : ""}</div></footer>`;
}

/** The video player dialog. */
const renderLightbox = (ctx) =>
  `<dialog class="lightbox" id="lightbox" aria-labelledby="lightbox-title"><div class="lightbox__inner"><div class="lightbox__frame" data-frame></div><div class="lightbox__bar"><p class="lightbox__caption"><b id="lightbox-title" data-title></b> <span data-meta></span></p><a class="link" data-yt href="#" target="_blank" rel="noopener">${esc(ui(ctx, "watchOn"))}${icon("external", "sm")}${newTab(ctx)}</a><button class="button button--icon" type="button" data-close aria-label="${esc(ui(ctx, "close"))}">${icon("close")}</button></div></div></dialog>`;

/** Header, sections, footer and the dialogs: everything inside <body>. */
export function renderBody(ctx, paths) {
  const sections = (ctx.site.sections || []).map((s) => renderSection(s, ctx)).join("\n");
  return `${renderBanner(ctx)}${renderHeader(ctx, paths)}
<main id="main" class="site-main" tabindex="-1">${sections}</main>
${renderFooter(ctx)}${renderLightbox(ctx)}<div class="toast" role="status" aria-live="polite" hidden></div>`;
}

/** Addresses of the privacy page. */
export const PRIVACY = { en: "/privacy", ar: "/ar/privacy" };

/** The privacy page: everything inside <body>. home: the main page's paths. */
export function renderPrivacy(ctx, home) {
  const p = ctx.site.privacy || {}, L = ctx.lang;
  const items = (p.items || []).map((x) => `<section class="text-page__item"><h2 class="card__title">${esc(pick(x.title, L))}</h2><p>${rich(x.text, ctx)}</p></section>`).join("");
  return `${renderHeader(ctx, PRIVACY, home[L])}
<main id="main" class="site-main text-page container" tabindex="-1"><h1 class="section__title">${esc(pick(p.title, L))}</h1>${items}${p.updated ? `<p class="section__note">${esc(ui(ctx, "updated", { date: dateLong(p.updated, ctx) }))}</p>` : ""}</main>
${renderFooter(ctx, home[L])}`;
}

/** The "page not found" content. */
export function renderNotFound(site, lang, paths) {
  const nf = site.notFound || {};
  return `<main class="not-found container" id="main"><p class="not-found__code">${esc(nf.code)}</p><h1 class="not-found__text">${esc(pick(nf.text, lang))}</h1><a class="button button--primary" href="${esc(paths[lang])}">${esc(pick(nf.home, lang))}</a></main>`;
}

/* ===== Head: SEO, sharing and structured data ===== */

/** The four fonts that come with the site (Assets/Fonts, described in Fonts.css). */
const LOCAL_FONTS = ["Big Shoulders Display", "Inter", "Noto Kufi Arabic", "Noto Sans Arabic"];
const LOCAL_FONTS_CSS = "/Assets/CSS/Fonts.css";

/** The stylesheet with a language's two fonts: this site's own file, or Google Fonts for a font the admin picked. */
export function fontsUrl(site, lang) {
  const f = site.theme?.fonts || {};
  const fam = lang === "ar" ? [[f.displayAr, "600;800;900"], [f.bodyAr, "400;500;600"]] : [[f.display, "500;800;900"], [f.body, "400;500;600"]];
  const named = fam.filter(([n]) => n && /^[\w \-]+$/.test(n));
  if (named.every(([n]) => LOCAL_FONTS.includes(n))) return LOCAL_FONTS_CSS;
  const q = named.map(([n, w]) => `family=${encodeURIComponent(n).replace(/%20/g, "+")}:wght@${w}`).join("&");
  return `https://fonts.googleapis.com/css2?${q}&display=swap`;
}

/** The English title font (35 KB) is fetched early so the big hero number is drawn once, in its own font.
    The Arabic one (124 KB) is not: on a slow phone it held back the first paint more than it helped. */
const TITLE_FONT = { en: "/Assets/Fonts/BigShouldersDisplayLatin.woff2" };

/** The <link> tags that load the fonts. */
export function fontLinks(href, lang) {
  if (!href) return "";
  if (!/^https:/.test(href)) return `${TITLE_FONT[lang] ? `<link rel="preload" as="font" type="font/woff2" href="${TITLE_FONT[lang]}" crossorigin>\n` : ""}<link rel="stylesheet" href="${esc(href)}">\n`;
  return `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="${esc(href)}">
<link rel="stylesheet" href="${esc(href)}">\n`;
}

/** JSON-LD graph: website, page, Ronaldo and the FAQ. Matches what the page shows. */
function structuredData(ctx, url) {
  const s = ctx.site, seo = s.seo || {}, origin = s.site?.origin || "", L = ctx.lang;
  const graph = [
    { "@type": "WebSite", "@id": `${origin}/#site`, url: `${origin}/`, name: pick(s.site?.name, "en"), alternateName: seo.alternateNames || [], inLanguage: ["en", "ar"] },
    { "@type": "WebPage", "@id": `${url}#page`, url, name: plain(seo.title, ctx), description: plain(seo.description, ctx), inLanguage: L, isPartOf: { "@id": `${origin}/#site` }, primaryImageOfPage: origin + shareImage(ctx), about: { "@id": `${origin}/#cr7` }, dateModified: ctx.live.modified || ctx.live.facts?.asof || s.facts?.asof },
    { "@type": "Person", "@id": `${origin}/#cr7`, name: seo.person?.name, alternateName: seo.person?.alternateNames || [], sameAs: seo.person?.sameAs || [] },
  ];
  const faqSec = (s.sections || []).find((x) => x.type === "faq" && x.visible !== false);
  if (faqSec && (faqSec.items || []).length) {
    graph.push({ "@type": "FAQPage", "@id": `${url}#faq`, mainEntity: faqSec.items.map((q) => ({ "@type": "Question", name: plain(q.q, ctx), acceptedAnswer: { "@type": "Answer", text: plain(q.a, ctx).replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") } })) });
  }
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
}

/** Preload for the hero photo, with the same choice of size the img makes. */
function preloadImage(img) {
  const url = safeUrl(img?.src);
  if (!url) return "";
  const set = srcset(url, img.small, img.width);
  return `<link rel="preload" as="image" href="${esc(url)}"${set ? ` imagesrcset="${esc(set)}" imagesizes="${esc(HERO_SIZES)}"` : ""} fetchpriority="high">\n`;
}

/* The default link picture has a ready version for each goal count and language (Assets/Images/Share/Ar992.jpg).
   Another count, or a picture chosen in the admin, shows seo.shareImage itself. */
const SHARE = { file: "/Assets/Images/Share.jpg", dir: "/Assets/Images/Share/", from: 990, to: 999 };

/** Path of the picture shown when the page's link is shared. */
export function shareImage(ctx) {
  const img = ctx.site.seo?.shareImage || "", n = ctx.vals.total;
  return img === SHARE.file && n >= SHARE.from && n <= SHARE.to ? `${SHARE.dir}${ctx.lang === "ar" ? "Ar" : "En"}${n}.jpg` : img;
}

/** Everything inside <head> that depends on the data. A page other than the main one passes its own title and description. */
export function renderHead(ctx, opts) {
  const s = ctx.site, seo = s.seo || {}, L = ctx.lang, origin = s.site?.origin || "";
  const url = origin + opts.paths[L];
  const title = opts.title || plain(seo.title, ctx), desc = opts.description || plain(seo.description, ctx);
  const share = shareImage(ctx), img = /^https:/.test(share) ? share : origin + share;
  const fonts = fontsUrl(s, L), ic = s.site?.icons || {};
  const v = seo.verify || {};
  return `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${opts.noindex ? '<meta name="robots" content="noindex, nofollow">\n' : ""}<link rel="canonical" href="${esc(url)}">
<link rel="alternate" hreflang="en" href="${esc(origin + opts.paths.en)}">
<link rel="alternate" hreflang="ar" href="${esc(origin + opts.paths.ar)}">
<link rel="alternate" hreflang="x-default" href="${esc(origin + opts.paths.en)}">
<meta name="theme-color" content="${esc(s.site?.themeColor || "")}">
<link rel="icon" href="${esc(ic.favicon)}" sizes="48x48">
<link rel="icon" href="${esc(ic.svg)}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${esc(ic.apple)}">
<link rel="manifest" href="/site.webmanifest">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(pick(s.site?.name, L))}">
<meta property="og:locale" content="${L === "ar" ? "ar_SA" : "en_US"}">
<meta property="og:locale:alternate" content="${L === "ar" ? "en_US" : "ar_SA"}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(pick(seo.shareImageAlt, L))}">
<meta name="twitter:card" content="summary_large_image">
${seo.twitter ? `<meta name="twitter:site" content="${esc(seo.twitter)}">\n` : ""}<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(img)}">
${v.google ? `<meta name="google-site-verification" content="${esc(v.google)}">\n` : ""}${v.bing ? `<meta name="msvalidate.01" content="${esc(v.bing)}">\n` : ""}${fontLinks(fonts, L)}<link rel="stylesheet" href="${esc(opts.themeHref || "/theme.css")}">
${preloadImage(opts.preloadImage)}${opts.title ? "" : `<script type="application/ld+json">${structuredData(ctx, url)}</script>`}`;
}

/* ===== Theme: admin colours and fonts, and the live widths ===== */

const CSS_VALUE = /^[^;{}<>\\]{1,200}$/;
const COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\))$/i;
const cssColor = (c, fb) => (COLOR.test(String(c || "").trim()) ? String(c).trim() : fb);
const fontStack = (name, fb) => (name && /^[\w \-]+$/.test(name) ? `"${name}", ${fb}` : null);

/** The stylesheet served at /theme.css: token overrides, team and trophy colours, live percentages. */
export function themeCss(site, live) {
  const ctx = context(site, live, "en");
  const out = [];
  const tokens = Object.entries(site.theme?.tokens || {}).filter(([k, v]) => /^--[\w-]+$/.test(k) && CSS_VALUE.test(String(v)));
  const f = site.theme?.fonts || {};
  const fonts = [
    ["--font-display", fontStack(f.display, "Impact, sans-serif")],
    ["--font-body", fontStack(f.body, "system-ui, sans-serif")],
    ["--font-display-ar", fontStack(f.displayAr, "Tahoma, sans-serif")],
    ["--font-body-ar", fontStack(f.bodyAr, "Tahoma, sans-serif")],
  ].filter(([, v]) => v);
  out.push(`:root{${[...fonts, ...tokens].map(([k, v]) => `${k}:${v}`).join(";")};--progress:${ctx.vals.pct}%}`);
  out.push(`:root:lang(ar){--font-display:var(--font-display-ar);--font-body:var(--font-body-ar)}`);
  const teamsSec = (site.sections || []).filter((x) => x.type === "teams");
  for (const sec of teamsSec) for (const t of sec.items || []) {
    const goals = t.auto && ctx.vals[t.auto] != null ? ctx.vals[t.auto] : +t.goals || 0;
    const share = ctx.vals.total ? Math.min(100, (goals / ctx.vals.total) * 100).toFixed(1) : 0;
    out.push(`[data-team="${attrId(t.id)}"]{--team-1:${cssColor(t.color1, "#222")};--team-2:${cssColor(t.color2, "#111")};--team-ink:${cssColor(t.ink, "#fff")};--share:${share}%}`);
  }
  for (const sec of (site.sections || []).filter((x) => x.kind === "trophies")) for (const t of sec.items || []) {
    out.push(`[data-trophy="${attrId(t.id)}"]{--trophy-1:${cssColor(t.color1, "#222")};--trophy-2:${cssColor(t.color2, "#111")}}`);
  }
  return out.join("\n") + "\n";
}

/** Short version string for cache keys (changes when the data or the numbers change). */
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}
