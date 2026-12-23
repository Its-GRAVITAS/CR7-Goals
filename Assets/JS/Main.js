/* =====================================================================
   Main.js: everything the visitor can do on the page. The page arrives
   complete from the Worker; this file adds the interactions, keeps the
   numbers live and, if the page ever arrives empty, builds it here.
   Event handlers are delegated from the document, so sections that are
   rebuilt with new data keep working without binding again.
   ===================================================================== */
import { context, renderBody, renderSection, renderNotFound, plain, pick, phrase } from "./Render.js";
import { startLive, fetchLive } from "./Live.js";

const root = document.documentElement;
const LANG = root.lang === "ar" ? "ar" : "en";
const PATHS = { en: "/", ar: "/ar" };
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const desktop = matchMedia("(min-width: 900px) and (min-height: 560px)");
let state = null; // { site, live, ctx }

/* ===== Toast ===== */

/** Shows a short message at the bottom of the page. */
function toast(text, ms = 6000) {
  const el = document.querySelector(".toast");
  if (!el || !text) return;
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.hidden = true; }, ms);
}

/* ===== Hero: equal-width lines and the count-up ===== */

/** Sizes each hero line so all three are exactly as wide as the text column. */
function fitHero() {
  const copy = document.querySelector(".hero__copy");
  if (!copy) return;
  const fitLines = () => {
    const width = copy.clientWidth;
    for (const line of copy.querySelectorAll("[data-fit]")) {
      const num = line.querySelector("[data-k]");
      const shown = num && num.dataset.final ? num.textContent : null;
      if (shown != null) num.textContent = num.dataset.final; // measure the final number, not the animated one
      line.style.fontSize = "";
      const size = parseFloat(getComputedStyle(line).fontSize);
      const w = line.scrollWidth;
      if (w > 0 && width > 0) line.style.fontSize = `${(size * width) / w}px`;
      if (shown != null) num.textContent = shown;
    }
  };
  const box = copy.parentElement;
  box.style.removeProperty("--hero-fit");
  fitLines();
  if (!desktop.matches) return;
  // On full-screen sections the text must also fit the height: the big lines
  // grow with the width, so narrow the column until everything fits.
  const count = copy.querySelector(".hero__count");
  for (let i = 0; i < 3 && count; i++) {
    const room = parseFloat(getComputedStyle(box).gridTemplateRows) || box.clientHeight; // the first row
    const over = copy.scrollHeight - room;
    if (over <= 1) break;
    const lines = count.offsetHeight;
    const width = copy.clientWidth * Math.max(0.3, (lines - over) / lines);
    box.style.setProperty("--hero-fit", `${Math.floor(width)}px`);
    fitLines();
  }
}

/** Runs the hero number up through its last nine goals once, unless the visitor prefers less motion. */
function countUp() {
  const el = document.querySelector("[data-count] [data-k]");
  if (!el || reduced.matches) return;
  const to = parseInt(el.textContent, 10), from = to - 9;
  if (!(from > 0)) return;
  el.dataset.final = String(to);
  const dur = parseFloat(getComputedStyle(root).getPropertyValue("--duration-count")) || 700;
  const t0 = performance.now();
  const line = el.closest("[data-fit]");
  const step = (t) => {
    const p = Math.max(0, Math.min(1, (t - t0) / dur)); // (a frame can carry a time just before t0)
    el.textContent = String(Math.round(from + (+el.dataset.final - from) * (1 - (1 - p) ** 4)));
    // some digits are wider than the final ones: shrink for a moment rather than spill over the photo
    if (line) {
      line.style.scale = "";
      const over = line.scrollWidth / (line.parentElement.clientWidth || 1);
      if (over > 1 && p < 1) line.style.scale = String(1 / over);
    }
    if (p < 1) requestAnimationFrame(step); else delete el.dataset.final;
  };
  requestAnimationFrame(step);
}

/* ===== Carousels ===== */

/** Turns prev/next buttons on and off from the scroll position of their list. */
function carouselState(box) {
  const track = box?.querySelector(".carousel__track");
  if (!track) return;
  const id = box.dataset.carousel;
  const max = track.scrollWidth - track.clientWidth;
  const x = Math.abs(track.scrollLeft);
  const prev = document.querySelector(`[data-carousel-prev="${id}"]`);
  const next = document.querySelector(`[data-carousel-next="${id}"]`);
  if (prev) prev.disabled = x < 4;
  if (next) next.disabled = x > max - 4;
}

/** Scrolls a carousel by one card in reading direction. */
function carouselMove(id, dir) {
  const track = document.querySelector(`[data-carousel="${id}"] .carousel__track`);
  const card = track?.firstElementChild;
  if (!card) return;
  const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
  const sign = getComputedStyle(track).direction === "rtl" ? -1 : 1;
  track.scrollBy({ left: dir * sign * (card.getBoundingClientRect().width + gap), behavior: reduced.matches ? "auto" : "smooth" });
}

const allCarousels = () => document.querySelectorAll("[data-carousel]").forEach(carouselState);

/* ===== Video player ===== */

let lastFocus = null;

/** Opens the player at the second the goal happens. */
function openVideo(btn) {
  const dlg = document.getElementById("lightbox");
  if (!dlg) return;
  const id = btn.dataset.video, start = +btn.dataset.start || 0;
  lastFocus = btn;
  const frame = dlg.querySelector("[data-frame]");
  const f = document.createElement("iframe");
  f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&playsinline=1&start=${start}`;
  f.title = btn.dataset.title || "";
  f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  f.allowFullscreen = true;
  frame.replaceChildren(f);
  dlg.querySelector("[data-title]").textContent = btn.dataset.title || "";
  dlg.querySelector("[data-meta]").textContent = btn.dataset.meta || "";
  dlg.querySelector("[data-yt]").href = `https://www.youtube.com/watch?v=${encodeURIComponent(id)}${start ? `&t=${start}s` : ""}`;
  dlg.showModal();
  dlg.querySelector("[data-close]")?.focus();
}

/** Stops the video and gives focus back to the card that opened it. */
function closedVideo() {
  document.querySelector("#lightbox [data-frame]")?.replaceChildren();
  lastFocus?.focus();
}

/* ===== Navigation ===== */

/** Opens or closes the phone menu. */
function toggleNav(open) {
  const btn = document.querySelector(".nav-toggle"), nav = document.getElementById("site-nav");
  if (!btn || !nav) return;
  const on = open ?? btn.getAttribute("aria-expanded") !== "true";
  btn.setAttribute("aria-expanded", String(on));
  nav.classList.toggle("is-open", on);
}

/** Marks the link of the section on screen. Runs again after sections are rebuilt, so it follows the new ones. */
let sectionWatch = null;
function watchSections() {
  sectionWatch?.disconnect();
  const links = new Map([...document.querySelectorAll(".nav__link")].map((a) => [a.hash.slice(1), a]));
  if (!links.size || !("IntersectionObserver" in window)) return;
  const io = sectionWatch = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const a = links.get(e.target.id);
      if (a && e.isIntersecting) { links.forEach((x) => x.removeAttribute("aria-current")); a.setAttribute("aria-current", "true"); }
    }
  }, { rootMargin: "-45% 0px -50% 0px" });
  document.querySelectorAll(".section[id]").forEach((s) => io.observe(s));
}

/* ===== Images ===== */

/** Replaces an image that failed to load with a tidy placeholder. */
function brokenImage(img) {
  if (!(img instanceof HTMLImageElement) || img.dataset.broken) return;
  img.dataset.broken = "1";
  const ph = document.createElement("span");
  ph.className = "media__fallback";
  ph.setAttribute("role", "img");
  ph.setAttribute("aria-label", img.alt || plain(state?.site?.ui?.imageMissing, state?.ctx || { lang: LANG, vals: {} }) || "");
  img.replaceWith(ph);
}

/* ===== Visitor counter ===== */

/** Counts this visit once a day and shows today's and all-time visitors. */
async function visits() {
  const el = document.getElementById("visits"); // missing when the admin hides the counter: the visit still counts
  const post = !navigator.webdriver; // test browsers only read the numbers
  if (!el && !post) return;
  try {
    const r = await fetch("/api/visits", post ? { method: "POST", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ p: LANG, r: document.referrer || "" }) } : { cache: "no-store" });
    const j = r.ok ? await r.json() : null;
    if (!el || !j || j.total == null) return;
    const nouns = state.ctx.nouns;
    const fmt = (n) => Number(n).toLocaleString("en");
    el.textContent = String(el.dataset.format || "").replace(/\{(\w+)(?:~(\w+))?\}/g, (m, k, noun) => {
      const v = k === "today" ? j.today : k === "all" ? j.total : null;
      if (v == null) return m;
      return noun ? phrase(nouns[noun], v, LANG) : fmt(v);
    });
  } catch { /* the counter just stays empty */ }
}

/* ===== Live updates ===== */

const matchesKey = (live) => JSON.stringify(live?.matches || null);

/** Puts new live numbers and match lists into the page without reloading it. */
function applyLive(live) {
  const before = state.live;
  state.live = live;
  state.ctx = context(state.site, live, LANG);
  const ctx = state.ctx;
  for (const el of document.querySelectorAll("[data-k]")) {
    if (el.dataset.final) { el.dataset.final = String(ctx.vals.total); continue; }
    const [k, noun] = el.dataset.k.split("~");
    if (!(k in ctx.vals)) continue;
    el.textContent = noun ? phrase(ctx.nouns[noun], ctx.vals[k], LANG) : String(ctx.vals[k]);
  }
  root.style.setProperty("--progress", `${ctx.vals.pct}%`);
  for (const el of document.querySelectorAll("[data-share]")) {
    const card = el.closest("[data-team]"), goals = parseInt(card?.querySelector("b")?.textContent || "0", 10);
    const share = ctx.vals.total ? ((goals / ctx.vals.total) * 100).toFixed(1) : "0.0";
    el.textContent = share;
    card?.style.setProperty("--share", `${share}%`);
  }
  document.querySelector(".progress__bar")?.setAttribute("aria-valuenow", String(ctx.vals.total));
  document.title = plain(state.site.seo?.title, ctx);
  if (matchesKey(before) !== matchesKey(live)) {
    for (const sec of state.site.sections || []) {
      if (!(sec.type === "fixtures" || sec.type === "results" || sec.kind === "latest")) continue;
      const el = document.getElementById(sec.id);
      if (!el) continue;
      const html = renderSection(sec, ctx);
      if (html) el.outerHTML = html;
    }
    allCarousels();
    watchSections();
  }
}

/* ===== Building the page when it arrived empty ===== */

/** Fetches the content and live data, builds the page and says so if only defaults could load. */
async function buildHere() {
  const app = document.getElementById("app");
  let site = null, live = null, fallback = false;
  try {
    const r = await fetch("/api/site", { cache: "no-store" });
    if (r.ok) site = await r.json();
  } catch { /* try the default file next */ }
  if (!site || !Array.isArray(site.sections)) {
    fallback = true;
    try { site = await (await fetch("/Assets/Data/Site.json")).json(); } catch { site = null; }
  }
  if (!site) {
    app.textContent = LANG === "ar" ? "تعذّر تحميل الموقع. حدّث الصفحة بعد قليل." : "The site couldn't load. Please refresh in a moment.";
    return null;
  }
  live = (await fetchLive()) || { facts: site.facts, matches: null };
  const ctx = context(site, live, LANG);
  if (app.dataset.page === "404") {
    app.innerHTML = renderNotFound(site, LANG, PATHS);
    document.title = pick(site.notFound?.title, LANG);
    return null;
  }
  app.innerHTML = renderBody(ctx, PATHS);
  document.title = plain(site.seo?.title, ctx);
  if (fallback) setTimeout(() => toast(plain(site.ui?.dataError, ctx)), 400);
  return { site, live, ctx };
}

/* ===== Start ===== */

/** Reads the data the Worker put in the page, or builds the page here. */
async function boot() {
  if (document.querySelector(".text-page")) return; // a page of text only: the phone menu is all it needs
  const tag = document.getElementById("page-data");
  if (tag) {
    try {
      const d = JSON.parse(tag.textContent);
      state = { site: d.site, live: d.live, ctx: context(d.site, d.live, LANG) };
    } catch { state = null; }
  }
  if (!state) state = await buildHere();
  if (!state) return;

  document.querySelectorAll("img").forEach((img) => { if (img.complete && img.naturalWidth === 0) brokenImage(img); });
  countUp();
  fitHero();
  document.fonts?.ready.then(fitHero);
  if ("ResizeObserver" in window) {
    const copy = document.querySelector(".hero__copy");
    if (copy) new ResizeObserver(fitHero).observe(copy.parentElement);
  }
  allCarousels();
  watchSections();
  visits();
  if (state.live?.stale) toast(plain(state.site.ui?.stale, state.ctx));
  let warned = false;
  startLive(state.live, (live) => { warned = false; applyLive(live); }, () => {
    if (!warned) toast(plain(state.site.ui?.stale, state.ctx));
    warned = true;
  });
}

/* ===== Delegated events ===== */

document.addEventListener("click", (e) => {
  const t = e.target instanceof Element ? e.target : null;
  if (!t) return;
  const video = t.closest("[data-video]");
  if (video) { e.preventDefault(); openVideo(video); return; }
  const prev = t.closest("[data-carousel-prev]"), next = t.closest("[data-carousel-next]");
  if (prev) return carouselMove(prev.dataset.carouselPrev, -1);
  if (next) return carouselMove(next.dataset.carouselNext, 1);
  if (t.closest(".nav-toggle")) return toggleNav();
  if (t.closest(".nav__link")) return toggleNav(false);
  if (t.closest("#lightbox [data-close]") || t.id === "lightbox") return document.getElementById("lightbox")?.close();
  // On desktop one answer is always open: clicking the open question keeps it open.
  const q = t.closest(".faq__q");
  if (q && desktop.matches && q.parentElement.open) e.preventDefault();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") toggleNav(false);
});

// Scroll events don't bubble, so listen while they go down the tree.
document.addEventListener("scroll", (e) => {
  const box = e.target instanceof Element ? e.target.closest("[data-carousel]") : null;
  if (box) carouselState(box);
}, { capture: true, passive: true });

// <details name> keeps one answer open in new browsers; this does it in older ones.
document.addEventListener("toggle", (e) => {
  const d = e.target;
  if (!(d instanceof HTMLDetailsElement) || !d.open) return;
  d.closest(".faq")?.querySelectorAll("details[open]").forEach((x) => { if (x !== d) x.open = false; });
}, true);

document.addEventListener("close", (e) => { if (e.target.id === "lightbox") closedVideo(); }, true);
document.addEventListener("error", (e) => brokenImage(e.target), true);
addEventListener("resize", allCarousels, { passive: true });

boot();
