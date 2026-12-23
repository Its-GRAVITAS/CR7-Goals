/* =====================================================================
   Admin.js: the v2 admin page (/admin). Everything the site shows can be
   edited here: the forms are built from Schema.js, so a field added there
   shows up here and is checked the same way on the server.
   - Edits stay in this page until "حفظ المسودة". A draft can be previewed
     (?preview=1) and then published; leaving with unsaved edits warns.
   - Goals, matches, automation and the bot talk to the Goals object.
   - No password or secret is ever in this file: the session is an
     HttpOnly cookie set by the Worker.
   ===================================================================== */
import { SECTION_TYPES, PARTS, itemSchema, getPath, setPath, validateSite, ytId, checkField, ALERT_KINDS } from "./Schema.js";
import { context, plain, pick, SMALL_W } from "./Render.js";

/* ===== Small helpers ===== */

const $ = (s, el = document) => el.querySelector(s);

/** Builds an element. Text is always set as text, so nothing from the data can become HTML. */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k === "value") el.value = v;
    else if (k === "checked" || k === "disabled" || k === "hidden" || k === "open" || k === "selected") el[k] = !!v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "vars") for (const [n, x] of Object.entries(v)) el.style.setProperty(n, x);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false && c !== "") el.append(c instanceof Node ? c : String(c));
  return el;
}

const SVG = {
  grip: '<circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/>',
  up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
};
/** An icon from the small set above (fixed strings, never data). */
function ico(name) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "icon"); s.setAttribute("aria-hidden", "true");
  s.innerHTML = SVG[name] || "";
  return s;
}

const btn = (label, onclick, cls = "button button--ghost button--sm", more = {}) => h("button", { type: "button", class: cls, onclick, ...more }, label);
const iconBtn = (name, label, onclick) => h("button", { type: "button", class: "button button--ghost button--sm button--icon", "aria-label": label, title: label, onclick }, ico(name));
const box = (title, ...kids) => h("section", { class: "box" }, title ? h("div", { class: "box__head" }, h("h2", { class: "box__title", text: title })) : null, ...kids);
/** Wrapper of a wide table: scrolls sideways, also from the keyboard. */
const TABLE = (label) => ({ class: "table-wrap", tabindex: "0", role: "region", "aria-label": label });
const p = (text, cls = "box__text") => h("p", { class: cls, text });

const DT = new Intl.DateTimeFormat("ar-u-nu-latn-ca-gregory", { timeZone: "Asia/Riyadh", dateStyle: "medium", timeStyle: "short" });
const when = (t) => (t ? DT.format(new Date(t)) : "—");
const num = (n) => (n == null ? "—" : new Intl.NumberFormat("en").format(n));
const kb = (n) => `${Math.round(n / 1024)} KB`;

/* ===== State ===== */

const S = {
  content: null, goals: null, mode: "preview", bot: false,
  doc: null, saved: "", tab: "overview", sel: 0, errors: [], open: new Set(),
  tokens: null, media: null, days: 30, after: null, frame: null,
};
const dirty = () => JSON.stringify(S.doc) !== S.saved;
const hasDraft = () => !!S.content?.draft;

/* ===== Server ===== */

/** Calls the admin API. A lost session sends the page back to the login. */
async function api(path, method = "GET", body, raw) {
  const opt = { method, credentials: "same-origin", headers: {} };
  if (raw) { opt.body = raw.body; opt.headers["content-type"] = raw.type; opt.headers["x-name"] = encodeURIComponent(raw.name || ""); }
  else if (body !== undefined) { opt.body = JSON.stringify(body); opt.headers["content-type"] = "application/json"; }
  let r;
  try { r = await fetch("/admin/api/" + path, opt); } catch { return { ok: false, msg: "ما قدرت أوصل للسيرفر. تأكد من الإنترنت وجرّب مرة ثانية" }; }
  if (r.status === 401) { location.reload(); return { ok: false, msg: "انتهت الجلسة" }; }
  const j = await r.json().catch(() => ({}));
  if (!r.ok && !j.msg) j.msg = `صار خطأ (${r.status})`;
  return j;
}

/** Loads everything; the working copy is the draft if there is one. */
async function load(keepDoc = false) {
  const st = await api("state");
  if (!st.content) throw new Error(st.msg || "state");
  S.content = st.content; S.goals = st.goals; S.mode = st.mode; S.bot = st.bot;
  if (!keepDoc) { S.doc = structuredClone(st.content.draft || st.content.live); S.saved = JSON.stringify(S.doc); }
}

/** Reloads only the goals side (after an action there), keeping unsaved edits. */
async function refreshGoals() { await load(true); render(); }

/** Runs a goals action, shows its note and refreshes. */
async function action(a, button) {
  if (button) button.setAttribute("aria-busy", "true");
  const r = await api("goals", "POST", a);
  if (button) button.removeAttribute("aria-busy");
  toast(r.msg || (r.ok ? "تم" : "ما تم"), !r.ok);
  if (r.ok !== false) await refreshGoals();
  return r;
}

/* ===== Toast and dialog ===== */

const toastEl = h("div", { class: "toast", role: "status", "aria-live": "polite", hidden: true });
let toastTimer = 0;
function toast(text, bad = false) {
  toastEl.textContent = text;
  toastEl.classList.toggle("toast--bad", bad);
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 5000);
}

const modal = h("dialog", { class: "modal", "aria-labelledby": "modal-title" });
modal.addEventListener("close", () => { modal.replaceChildren(); S.frame = null; });

/** Opens the dialog with a title, content and buttons. */
function openModal(title, kids, foot = [], wide = false) {
  modal.className = wide ? "modal modal--wide" : "modal";
  modal.replaceChildren(h("div", { class: "modal__inner" }, h("h2", { class: "modal__title", id: "modal-title", text: title }), ...kids,
    h("div", { class: "modal__foot" }, ...foot, btn("إغلاق", () => modal.close()))));
  if (!modal.open) modal.showModal();
}

/** Asks before something that can't easily be undone. */
function confirmBox(title, text, okLabel, danger = false) {
  return new Promise((res) => {
    let ok = false;
    const once = () => { modal.removeEventListener("close", once); res(ok); };
    openModal(title, [p(text)], [btn(okLabel, () => { ok = true; modal.close(); }, danger ? "button button--danger button--sm" : "button button--primary button--sm")]);
    modal.addEventListener("close", once);
  });
}

/* ===== Saving, preview, publishing ===== */

/** Path of a problem → readable Arabic place. */
function placeOf(path) {
  const m = path.match(/^sections\[(\d+)\]\.?(.*)$/);
  if (m) {
    const sec = S.doc.sections[+m[1]] || {};
    const rest = m[2].replace(/^items\[(\d+)\]\.?/, (_, j) => `البطاقة ${+j + 1} · `);
    return `قسم «${secName(sec)}»${rest ? " · " + fieldLabel(sec, rest) : ""}`;
  }
  const part = path.split(".")[0];
  if (PARTS[part]) return `${PARTS[part].label} · ${(PARTS[part].fields.find((f) => path.startsWith(`${part}.${f.k}`)) || {}).label || path}`;
  if (part === "dict") return `الأسماء · ${path.slice(5)}`;
  if (part === "theme") return `التصميم · ${path.slice(6)}`;
  return path;
}
function fieldLabel(sec, rest) {
  const key = rest.replace(/^البطاقة \d+ · /, "");
  const all = [...(SECTION_TYPES[sec.type]?.fields || []), ...(itemSchema(sec)?.fields || [])];
  const f = all.find((x) => x.k === key);
  return rest.replace(key, f ? f.label : key);
}

/** Which tab and section a problem belongs to. */
function goTo(path) {
  const m = path.match(/^sections\[(\d+)\]/);
  if (m) { S.sel = +m[1]; location.hash = "content"; }
  else if (path.startsWith("seo")) location.hash = "seo";
  else if (path.startsWith("theme")) location.hash = "design";
  else if (path.startsWith("dict")) location.hash = "names";
  else location.hash = "parts";
  modal.close();
  S.tab = tabFromHash();
  render();
  // bring the first marked field into view and put the cursor in it
  const el = $("#panel").querySelector(`[data-path="${CSS.escape(path)}"]`) || $("#panel .is-invalid");
  el?.scrollIntoView({ block: "center" });
  el?.querySelector("input, textarea, select")?.focus({ preventScroll: true });
}

function showErrors(errs) {
  S.errors = errs;
  render();
  openModal("لازم تصلّح هذي قبل الحفظ", [h("ul", { class: "alerts" }, errs.slice(0, 40).map((e) =>
    h("li", { class: "alert" }, h("span", { class: "alert__text" }, h("b", { text: placeOf(e.path) }), " : ", e.msg), btn("روح لها", () => goTo(e.path)))))]);
}

/** Saves the working copy as the draft (after the same checks as the server). */
async function saveDraft(button) {
  const errs = validateSite(S.doc);
  if (errs.length) { showErrors(errs); return false; }
  button?.setAttribute("aria-busy", "true");
  const r = await api("draft", "PUT", { doc: S.doc });
  button?.removeAttribute("aria-busy");
  if (!r.ok) { if (r.errors) showErrors(r.errors); else toast(r.msg || "ما انحفظت", true); return false; }
  S.errors = [];
  S.saved = JSON.stringify(S.doc);
  S.content.draft = structuredClone(S.doc);
  S.content.draftAt = r.draftAt;
  updateBar();
  toast("انحفظت المسودة. الموقع ما تغيّر لين تنشر");
  return true;
}

/** Saves if needed, then shows the draft inside the page (desktop or phone width). */
async function preview() {
  if (dirty() && !(await saveDraft())) return;
  let lang = "ar", phone = false;
  const frame = h("iframe", { class: "frame", title: "معاينة المسودة" });
  const load = () => { frame.className = phone ? "frame frame--phone" : "frame"; frame.src = `${lang === "ar" ? "/ar" : "/"}?preview=1`; };
  const seg = (a, b, get, set) => h("div", { class: "actions" }, [a, b].map(([v, label]) =>
    btn(label, (e) => { set(v); load(); e.currentTarget.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === e.currentTarget))); }, "button button--ghost button--sm", { "aria-pressed": String(get() === v) })));
  load();
  openModal("معاينة المسودة", [
    h("div", { class: "actions" }, seg(["ar", "عربي"], ["en", "English"], () => lang, (v) => { lang = v; }), seg([false, "كمبيوتر"], [true, "جوال"], () => phone, (v) => { phone = v; }),
      h("a", { class: "link small", href: "/ar?preview=1", target: "_blank", rel: "noopener", text: "افتحها في تبويب جديد" })),
    frame,
  ], [btn("انشر الحين", () => { modal.close(); publish(); }, "button button--primary button--sm")], true);
}

async function publish() {
  if (dirty() && !(await saveDraft())) return;
  if (!hasDraft()) { toast("ما فيه تعديلات للنشر"); return; }
  const note = h("input", { class: "input", maxlength: 120, placeholder: "مثال: تعديل نص الواجهة" });
  let go = false;
  await new Promise((res) => {
    openModal("نشر التعديلات", [p("بعد النشر يشوف الزوار التعديلات على الموقع مباشرة. النسخة الحالية تنحفظ في سجل النسخ وتقدر ترجع لها."), h("label", { class: "field" }, h("span", { class: "field__label", text: "وصف قصير للنسخة (اختياري)" }), note)],
      [btn("انشر", () => { go = true; modal.close(); }, "button button--primary button--sm")]);
    const once = () => { modal.removeEventListener("close", once); res(); };
    modal.addEventListener("close", once);
  });
  if (!go) return;
  const r = await api("publish", "POST", { note: note.value });
  if (!r.ok) { if (r.errors) showErrors(r.errors); else toast(r.msg || "ما انشرت", true); return; }
  await load();
  render();
  toast("انشرت التعديلات ✓");
}

async function discard() {
  if (!(await confirmBox("تجاهل التعديلات", "التعديلات اللي ما انشرت تنمسح، والموقع يبقى زي ما هو.", "تجاهلها", true))) return;
  if (hasDraft()) { const r = await api("discard", "POST", {}); if (!r.ok) return toast(r.msg || "ما تم", true); }
  await load();
  render();
  toast("رجعت للنسخة المنشورة");
}

/* ===== Top bar and tabs ===== */

const TABS = [
  ["overview", "نظرة عامة"], ["content", "الأقسام"], ["parts", "أجزاء الصفحة"], ["names", "الأسماء"], ["design", "التصميم"], ["seo", "محركات البحث"],
  ["auto", "الأتمتة والتحقق"], ["goals", "الأهداف والمباريات"], ["bot", "بوت تيليجرام"], ["visits", "الزوار"], ["backup", "النسخ والصور"],
];
const bar = {};

function shell() {
  $("#gate").hidden = true;
  const app = $("#admin");
  app.hidden = false;
  bar.status = h("span", { class: "bar__status", "aria-live": "polite" });
  bar.save = btn("حفظ المسودة", (e) => saveDraft(e.currentTarget), "button button--ghost button--sm");
  bar.preview = btn("معاينة", preview, "button button--ghost button--sm");
  bar.publish = btn("نشر", publish, "button button--primary button--sm");
  bar.discard = btn("تجاهل", discard, "button button--ghost button--sm");
  const logout = h("form", { method: "post", action: "/admin/logout" }, h("button", { class: "button button--ghost button--sm", type: "submit", text: "خروج" }));
  bar.tabs = TABS.map(([id, label]) => h("button", { type: "button", class: "tabs__btn", onclick: () => { location.hash = id; } }, h("span", { text: label })));
  app.replaceChildren(
    h("header", { class: "bar" }, h("a", { class: "logo", href: "/ar", target: "_blank", rel: "noopener", "aria-label": "CR7 فتح الموقع" }, "CR", h("b", { text: "7" })),
      h("span", { class: "bar__title", text: "لوحة التحكم" }), h("span", { class: "chip chip--neutral", text: S.mode === "production" ? "الموقع الأساسي" : "نسخة v2 (معاينة)" }), bar.status,
      h("div", { class: "bar__actions" }, bar.save, bar.preview, bar.publish, bar.discard, logout)),
    h("nav", { class: "tabs", "aria-label": "أقسام لوحة التحكم" }, bar.tabs),
    h("main", { class: "panel", id: "panel", tabindex: "-1" }),
  );
  document.body.append(modal, toastEl);
  addEventListener("hashchange", () => { S.tab = tabFromHash(); render(); $("#panel").focus({ preventScroll: true }); scrollTo(0, 0); });
  addEventListener("beforeunload", (e) => { if (dirty()) { e.preventDefault(); e.returnValue = ""; } });
}

const tabFromHash = () => (TABS.some(([id]) => id === location.hash.slice(1)) ? location.hash.slice(1) : "overview");

function updateBar() {
  const d = dirty();
  bar.status.textContent = d ? "● فيه تعديلات ما انحفظت" : hasDraft() ? `مسودة محفوظة وما انشرت (${when(S.content.draftAt)})` : S.content.publishedAt ? `كل شي منشور (${when(S.content.publishedAt)})` : "المحتوى الأصلي من Site.json، بدون تعديلات";
  bar.status.classList.toggle("is-dirty", d || hasDraft());
  bar.save.disabled = !d;
  bar.publish.disabled = !d && !hasDraft();
  bar.discard.disabled = !d && !hasDraft();
  const open = (S.goals?.alerts || []).filter((a) => a.open).length;
  bar.tabs.forEach((b, i) => {
    b.toggleAttribute("aria-current", TABS[i][0] === S.tab);
    if (TABS[i][0] === S.tab) b.setAttribute("aria-current", "page");
    const c = b.querySelector(".tabs__count");
    if (TABS[i][0] === "auto" && open) { if (c) c.textContent = open; else b.append(h("span", { class: "tabs__count", text: open })); }
    else c?.remove();
  });
}

/** Any edit of the working copy. */
function changed() { updateBar(); S.after?.(); }

/** Re-draws the open tab. */
function render() {
  const panel = $("#panel");
  S.after = null;
  const scroll = scrollY;
  panel.replaceChildren(...[].concat(VIEWS[S.tab]() || []).filter(Boolean));
  markErrors(panel);
  updateBar();
  scrollTo(0, scroll);
}

function head(title, lead) {
  return h("div", { class: "panel__head" }, h("h1", { class: "panel__title", text: title }), lead ? h("p", { class: "panel__lead", text: lead }) : null);
}

/* ===== Form fields from the schema ===== */

/** A blank item for a list (both languages ready). */
function blank(fields) {
  const o = {};
  for (const f of fields) if (f.t === "i18n" || f.t === "long") setPath(o, f.k, { ar: "", en: "" }); else if (f.t === "list") setPath(o, f.k, []);
  return o;
}

/** Marks the fields that failed the last check. */
function markErrors(root) {
  for (const e of S.errors) {
    const el = root.querySelector(`[data-path="${CSS.escape(e.path)}"]`);
    if (!el) continue;
    el.classList.add("is-invalid");
    const msg = el.querySelector(":scope > .field__error");
    if (msg) msg.textContent = e.msg;
    for (let d = el.closest("details, .row"); d; d = d.parentElement?.closest("details, .row")) {
      if (d.tagName === "DETAILS") d.open = true;
      else { const b = d.querySelector(":scope > .row__body"); if (b) { b.hidden = false; d.querySelector(".row__open")?.setAttribute("aria-expanded", "true"); } }
      d.classList.add("is-invalid");
    }
  }
}

/** One input for one schema field, bound to obj at path `${base}.${fd.k}`. */
function field(fd, obj, base) {
  const path = `${base}.${fd.k}`;
  const v = getPath(obj, fd.k);
  const err = h("p", { class: "field__error", "aria-live": "polite" });
  const set = (val) => {
    setPath(obj, fd.k, val);
    const msg = checkField(fd, getPath(obj, fd.k));
    err.textContent = msg;
    wrap.classList.toggle("is-invalid", !!msg);
    S.errors = S.errors.filter((e) => e.path !== path);
    changed();
  };
  const text = (val, extra = {}) => h("input", { class: "input", value: val ?? "", oninput: (e) => set(e.target.value), ...extra });
  let control;
  switch (fd.t) {
    case "i18n": case "long": {
      const o = v && typeof v === "object" ? v : {};
      const one = (lang, tag) => h("label", { class: "field__lang" }, h("span", { class: "field__tag", text: tag }),
        h(fd.t === "long" ? "textarea" : "input", { class: "input", dir: lang === "ar" ? "rtl" : "ltr", lang, value: o[lang] || "", rows: fd.t === "long" ? 3 : null, maxlength: fd.max || null,
          oninput: (e) => set({ ...(getPath(obj, fd.k) || {}), [lang]: e.target.value }) }));
      control = h("div", { class: "field__pair" }, one("ar", "عربي"), one("en", "English"));
      break;
    }
    case "number":
      control = h("input", { class: "input input--num", type: "number", inputmode: "numeric", value: v ?? "", min: fd.min ?? null, max: fd.max ?? null,
        oninput: (e) => set(e.target.value === "" ? undefined : +e.target.value) });
      break;
    case "bool":
      control = h("label", { class: "check" }, h("input", { class: "switch", type: "checkbox", checked: !!v, onchange: (e) => set(e.target.checked) }), h("span", { text: fd.label }));
      break;
    case "select":
      control = h("select", { class: "select", onchange: (e) => { const o = fd.opts.find(([x]) => String(x) === e.target.value); set(o ? o[0] : e.target.value); } },
        fd.opts.map(([val, label]) => h("option", { value: String(val), text: label, selected: String(val) === String(v ?? fd.opts[0][0]) })));
      break;
    case "color": {
      const hex = /^#[0-9a-f]{6}$/i.test(v || "") ? v : "#000000";
      const pick = h("input", { class: "input", type: "color", value: hex, "aria-label": fd.label, oninput: (e) => { t.value = e.target.value; set(e.target.value); } });
      const t = text(v, { dir: "ltr", placeholder: "#e01e2b", oninput: (e) => { if (/^#[0-9a-f]{6}$/i.test(e.target.value)) pick.value = e.target.value; set(e.target.value); } });
      control = h("div", { class: "field__row" }, pick, t);
      break;
    }
    case "date": control = h("input", { class: "input input--date", type: "date", value: v || "", oninput: (e) => set(e.target.value || undefined) }); break;
    case "years":
      control = text((v || []).join("، "), { dir: "ltr", placeholder: "2008, 2014", oninput: (e) => set((e.target.value.match(/\d{4}/g) || []).map(Number)) });
      break;
    case "lines":
      control = h("textarea", { class: "input", rows: 4, dir: "auto", value: (v || []).join("\n"), oninput: (e) => set(e.target.value.split("\n").map((x) => x.trim()).filter(Boolean)) });
      break;
    case "video": {
      const th = h("img", { class: "thumb", alt: "", hidden: !ytId(v) });
      if (ytId(v)) th.src = `https://i.ytimg.com/vi/${ytId(v)}/mqdefault.jpg`;
      control = h("div", { class: "field__row" }, th, text(v, { dir: "ltr", placeholder: "https://youtu.be/...", oninput: (e) => {
        const id = ytId(e.target.value);
        th.hidden = !id; if (id) th.src = `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
        set(id || e.target.value);
      } }));
      break;
    }
    case "image": control = imageControl(fd, obj, v, set); break;
    case "list": {
      if (!Array.isArray(v)) setPath(obj, fd.k, []);
      control = listEditor(getPath(obj, fd.k), fd.fields, path, (it) => pick(it.label, "ar") || it.href || "عنصر");
      break;
    }
    default: control = text(v, { dir: ["url", "id"].includes(fd.t) ? "ltr" : "auto", maxlength: fd.max || 300 });
  }
  const label = h("span", { class: "field__label" }, fd.label, fd.req ? h("span", { class: "field__req", "aria-hidden": "true", text: " *" }) : null);
  const tag = fd.t === "i18n" || fd.t === "long" || fd.t === "list" || fd.t === "color" || fd.t === "image" || fd.t === "video" ? "fieldset" : fd.t === "bool" ? "div" : "label";
  const wrap = h(tag, { class: "field", "data-path": path }, tag === "fieldset" ? h("legend", { class: "field__label" }, label.childNodes[0].cloneNode(), fd.req ? h("span", { class: "field__req", "aria-hidden": "true", text: " *" }) : null) : fd.t === "bool" ? null : label,
    control, fd.help ? h("p", { class: "field__help", text: fd.help }) : null, err);
  return wrap;
}

/** Fields of one object as a block. */
const fieldsOf = (fields, obj, base) => h("div", { class: "fields" }, fields.map((f) => field(f, obj, base)));

/** Image path with a thumbnail, an upload button and the media library. */
function imageControl(fd, obj, v, set) {
  const th = h("img", { class: "thumb", alt: "", hidden: !v });
  if (v) th.src = v;
  // a typed path or a library photo: its size is read from the picture, so the page keeps its place while it loads
  th.addEventListener("load", () => {
    const at = fd.k.replace(/\.src$/, ""), im = at !== fd.k && getPath(obj, at);
    if (!im || !im.src || !th.naturalWidth || (im.width === th.naturalWidth && im.height === th.naturalHeight) || im.src === v) return;
    im.width = th.naturalWidth; im.height = th.naturalHeight;
    changed();
  });
  // the hero photo keeps its width, height and phone copy in step with it
  const baseKey = fd.k.replace(/\.src$/, "");
  const twin = baseKey !== fd.k ? getPath(obj, baseKey) || {} : {};
  const hasSmall = "small" in twin;
  const dropSmall = () => { if (hasSmall && twin.small) { setPath(obj, baseKey + ".small", ""); render(); } };
  const inp = h("input", { class: "input", dir: "ltr", value: v || "", placeholder: "/Assets/Images/... أو /Media/...", oninput: (e) => { th.hidden = !e.target.value; th.src = e.target.value; set(e.target.value); }, onchange: dropSmall });
  const use = (res) => {
    inp.value = res.url; th.hidden = false; th.src = res.url;
    set(res.url);
    if (hasSmall) setPath(obj, baseKey + ".small", res.small || "");
    const sized = res.w && baseKey !== fd.k;
    if (sized) { setPath(obj, baseKey + ".width", res.w); setPath(obj, baseKey + ".height", res.h); }
    if (hasSmall || sized) render();
  };
  return h("div", { class: "field__row" }, th, inp, uploadButton(use, hasSmall), btn("المكتبة", () => mediaLibrary(use)));
}

/* ===== Lists you can reorder (drag the handle, or use the arrows) ===== */

/** Drag to reorder with mouse, touch or pen. arr is changed in place. */
function dragSort(list, arr, after) {
  list.addEventListener("pointerdown", (e) => {
    const hd = e.target.closest(".row__handle");
    const row = hd?.closest(".row");
    if (!row || row.parentElement !== list) return;
    e.preventDefault();
    const rows = () => [...list.children];
    const from = rows().indexOf(row);
    let over = -1;
    row.classList.add("is-dragging");
    hd.setPointerCapture(e.pointerId);
    const clear = () => list.querySelectorAll(":scope > .is-over").forEach((x) => x.classList.remove("is-over"));
    const move = (ev) => {
      clear();
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(".row");
      over = el && el.parentElement === list ? rows().indexOf(el) : -1;
      if (over >= 0 && over !== from) el.classList.add("is-over");
    };
    const up = () => {
      hd.removeEventListener("pointermove", move); hd.removeEventListener("pointerup", up); hd.removeEventListener("pointercancel", up);
      row.classList.remove("is-dragging"); clear();
      if (over >= 0 && over !== from) { arr.splice(over, 0, arr.splice(from, 1)[0]); after(from, over); }
    };
    hd.addEventListener("pointermove", move); hd.addEventListener("pointerup", up); hd.addEventListener("pointercancel", up);
  });
}

const handle = () => h("span", { class: "row__handle", title: "اسحب لتغيير الترتيب", onclick: (e) => e.preventDefault() }, ico("grip"));

/** Editor for a list of items: each one opens to its fields. */
function listEditor(arr, fields, base, titleOf) {
  const wrap = h("div", { class: "list" });
  const list = h("div", { class: "list" });
  const draw = () => {
    list.replaceChildren(...arr.map((it, i) => {
      const key = `${base}[${i}]`;
      const tool = (name, label, fn) => iconBtn(name, label, (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
      const move = (to) => { if (to < 0 || to >= arr.length) return; arr.splice(to, 0, arr.splice(i, 1)[0]); changed(); draw(); };
      const body = h("div", { class: "row__body", hidden: !S.open.has(key) }, fieldsOf(fields, it, key));
      const title = h("button", { type: "button", class: "row__title row__open", "aria-expanded": String(!body.hidden), text: titleOf(it, i) || `عنصر ${i + 1}`, onclick: () => {
        body.hidden = !body.hidden;
        title.setAttribute("aria-expanded", String(!body.hidden));
        if (body.hidden) S.open.delete(key); else S.open.add(key);
      } });
      return h("div", { class: "row" },
        h("div", { class: "row__head" }, handle(), title,
          h("span", { class: "row__tools" }, tool("up", "طلّعه فوق", () => move(i - 1)), tool("down", "نزّله تحت", () => move(i + 1)),
            tool("copy", "نسخة منه", () => { arr.splice(i + 1, 0, structuredClone(it)); changed(); draw(); }),
            tool("trash", "احذفه", async () => { if (await confirmBox("حذف", `ينحذف «${titleOf(it, i) || "العنصر"}». تقدر ترجعه بتجاهل التعديلات قبل النشر.`, "احذف", true)) { arr.splice(i, 1); changed(); draw(); } }))),
        body);
    }));
    markErrors(list);
  };
  dragSort(list, arr, () => { changed(); draw(); });
  draw();
  wrap.append(list, h("div", { class: "actions" }, btn("+ إضافة", () => { arr.push(blank(fields)); S.open.add(`${base}[${arr.length - 1}]`); changed(); draw(); })));
  return wrap;
}

/* ===== Images: upload (made WebP in the browser) and the library ===== */

const MAX_SIDE = 2400;

/** Turns a photo into a WebP no wider than MAX_SIDE. ICO files go as they are. */
async function prepareImage(file, width) {
  if (/svg/i.test(file.type)) throw new Error("ملفات SVG ممنوعة لأنها ممكن تحمل كود. استخدم PNG أو WebP");
  if (/icon|ico$/i.test(file.type) || /\.ico$/i.test(file.name)) return { blob: file, type: "image/x-icon" };
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new Error("ما قدرت أقرأ الصورة");
  const k = Math.min(1, width ? width / bmp.width : MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = h("canvas", { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, "image/webp", 0.84));
  if (blob && blob.type === "image/webp") return { blob, type: "image/webp", w: c.width, h: c.height };
  return { blob: file, type: file.type, w: bmp.width, h: bmp.height };
}

/** Uploads a photo; with small, also a copy SMALL_W wide for phones when the photo is wider than that. */
async function upload(file, small) {
  try {
    const img = await prepareImage(file);
    const r = await api("media", "POST", undefined, { body: img.blob, type: img.type, name: file.name });
    if (!r.ok) throw new Error(r.msg || "ما انرفعت");
    S.media = null;
    const out = { url: r.url, w: img.w, h: img.h };
    if (small && img.type === "image/webp" && img.w > SMALL_W) {
      const sm = await prepareImage(file, SMALL_W);
      const r2 = await api("media", "POST", undefined, { body: sm.blob, type: sm.type, name: file.name.replace(/(\.\w+)?$/, "-small$1") });
      if (r2.ok) out.small = r2.url;
    }
    return out;
  } catch (e) { toast(e.message, true); return null; }
}

function uploadButton(use, small) {
  const f = h("input", { type: "file", accept: "image/png,image/jpeg,image/webp,image/avif,.ico", hidden: true, onchange: async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    b.setAttribute("aria-busy", "true");
    const r = await upload(file, small);
    b.removeAttribute("aria-busy");
    f.value = "";
    if (r) { use(r); toast("انرفعت الصورة"); }
  } });
  const b = btn("رفع", () => f.click());
  return h("span", {}, b, f);
}

/** The uploaded images. With `use`, a click picks one. */
async function mediaLibrary(use) {
  S.media ||= await api("media");
  const items = Array.isArray(S.media) ? S.media : [];
  openModal("مكتبة الصور", [
    items.length ? h("div", { class: "media-grid" }, items.map((m) => h("div", { class: "media-card" },
      h("img", { src: `/Media/${m.id}`, alt: m.name, loading: "lazy" }), h("span", { class: "media-card__name", text: m.name, title: m.name }), h("span", { class: "muted", text: `${kb(m.size)} · ${when(m.t)}` }),
      h("div", { class: "actions" }, use ? btn("اختيار", () => { modal.close(); use({ url: `/Media/${m.id}` }); }, "button button--primary button--sm") : null,
        btn("نسخ المسار", () => navigator.clipboard?.writeText(`/Media/${m.id}`).then(() => toast("انتسخ المسار"))),
        iconBtn("trash", "حذف", async () => { if (!(await api(`media?id=${encodeURIComponent(m.id)}`, "DELETE")).ok) return toast("ما انحذفت", true); S.media = null; toast("انحذفت. إذا كانت مستخدمة بيطلع مكانها شكل بديل"); mediaLibrary(use); })))))
      : p("ما فيه صور مرفوعة. الصور تنضغط وتتحول WebP تلقائي قبل الرفع (أقصى حجم 1.8 ميجا)."),
  ], [uploadButton((r) => { if (use) { modal.close(); use(r); } else mediaLibrary(); })], true);
}

/* ===== Views ===== */

/** A team's key in the names list, made from its English name the same way the site does. */
const teamKey = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
const secName = (sec) => pick(sec.nav, "ar") || pick(sec.title, "ar") || SECTION_TYPES[sec.type]?.label.replace(/ *\(.*\)/, "") || sec.id;
const typeLabel = (sec) => (sec.type === "carousel" ? SECTION_TYPES.carousel.kinds[sec.kind]?.label || "بطاقات" : SECTION_TYPES[sec.type]?.label || sec.type);

const VIEWS = {
  /* ----- Overview ----- */
  overview() {
    const g = S.goals, f = g.facts, open = g.alerts.filter((a) => a.open);
    const autoOff = Object.entries(g.auto).filter(([, v]) => v.paused).map(([k]) => SCOPE_LABEL[k] || k);
    return [
      head("نظرة عامة", "حالة الموقع في مكان واحد. الأرقام تتحدث تلقائي من ESPN بعد ما تعدّي الفحوصات."),
      h("div", { class: "cols" },
        box(null, h("div", { class: "stat" }, h("span", { class: "stat__label", text: "عدد الأهداف على الموقع" }), h("span", { class: "stat__value", text: num(f.total) }), h("span", { class: "stat__label", text: `البرتغال ${f.por} · النصر ${f.nas} · باقي ${f.left} · حتى ${f.asof}` }))),
        box(null, h("div", { class: "stat" }, h("span", { class: "stat__label", text: "التنبيهات المفتوحة" }), h("span", { class: "stat__value", text: open.length }), h("span", { class: "stat__label", text: open.length ? "شوفها تحت أو في «الأتمتة والتحقق»" : "كل شي سليم" }))),
        box(null, h("div", { class: "stat" }, h("span", { class: "stat__label", text: "المحتوى" }), h("span", { class: "stat__value", text: dirty() || hasDraft() ? "مسودة" : "منشور" }), h("span", { class: "stat__label", text: `آخر نشر: ${when(S.content.publishedAt)}` }))),
        box(null, h("div", { class: "stat" }, h("span", { class: "stat__label", text: "الأتمتة" }), h("span", { class: "stat__value", text: autoOff.length ? "موقفة جزئياً" : "تشتغل" }), h("span", { class: "stat__label", text: autoOff.length ? `موقفة: ${autoOff.join("، ")}` : "الأرقام والمباريات والروابط" })))),
      open.length ? box("التنبيهات", alertList(open)) : null,
      box("روابط سريعة", h("div", { class: "actions" },
        h("a", { class: "button button--ghost button--sm", href: "/ar", target: "_blank", rel: "noopener", text: "الموقع بالعربي" }),
        h("a", { class: "button button--ghost button--sm", href: "/", target: "_blank", rel: "noopener", text: "الموقع بالإنجليزي" }),
        btn("معاينة المسودة", preview), btn("أضف هدف", () => { location.hash = "goals"; }), btn("عدّل الأقسام", () => { location.hash = "content"; }))),
      S.mode !== "production" ? h("p", { class: "notice", text: "هذي نسخة v2: بوت تيليجرام مطفي فيها ولا يرسل أي رسالة. يشتغل بس بعد النقل للموقع الأساسي (MODE=production)." }) : null,
    ];
  },

  /* ----- Sections: order, visibility, every field and item ----- */
  content() {
    const secs = S.doc.sections;
    S.sel = Math.min(S.sel, secs.length - 1);
    const list = h("div", { class: "list" });
    const drawList = () => {
      list.replaceChildren(...secs.map((sec, i) => h("div", { class: `row${i === S.sel ? " is-selected" : ""}${sec.visible === false ? " is-hidden-item" : ""}` },
        h("div", { class: "row__head", onclick: (e) => { if (e.target.closest("button, input, .row__handle")) return; S.sel = i; render(); } },
          handle(), h("button", { type: "button", class: "row__title row__open", "aria-pressed": String(i === S.sel), onclick: () => { S.sel = i; render(); } }, h("span", { text: secName(sec) }), h("span", { class: "row__sub", text: typeLabel(sec) })),
          h("input", { class: "switch", type: "checkbox", checked: sec.visible !== false, "aria-label": `إظهار ${secName(sec)}`, title: "ظاهر في الموقع", onchange: (e) => { sec.visible = e.target.checked; changed(); drawList(); } }),
          h("span", { class: "row__tools" }, iconBtn("up", "طلّعه فوق", () => moveSec(i, i - 1)), iconBtn("down", "نزّله تحت", () => moveSec(i, i + 1)))))));
    };
    const moveSec = (a, b) => { if (b < 0 || b >= secs.length) return; secs.splice(b, 0, secs.splice(a, 1)[0]); if (S.sel === a) S.sel = b; changed(); render(); };
    dragSort(list, secs, (a, b) => { if (S.sel === a) S.sel = b; changed(); render(); });
    drawList();

    const kinds = [...Object.entries(SECTION_TYPES).filter(([t]) => t !== "carousel" && !(t === "hero" && secs.some((s) => s.type === "hero"))).map(([t, T]) => [t, T.label]),
      ...Object.entries(SECTION_TYPES.carousel.kinds).map(([k, K]) => [`carousel:${k}`, `بطاقات: ${K.label}`])];
    const pickType = h("select", { class: "select", "aria-label": "نوع القسم الجديد" }, kinds.map(([v, l]) => h("option", { value: v, text: l })));
    const add = () => {
      const [type, kind] = pickType.value.split(":");
      const sec = { id: `${kind || type}-${Math.random().toString(36).slice(2, 6)}`, type, ...(kind ? { kind } : {}), visible: true, ...blank(SECTION_TYPES[type].fields) };
      if (itemSchema(sec)) sec.items = [];
      secs.push(sec);
      S.sel = secs.length - 1;
      changed(); render();
    };

    const sec = secs[S.sel];
    const T = SECTION_TYPES[sec.type], items = itemSchema(sec);
    const editor = h("div", { class: "fields" },
      box(null, h("div", { class: "box__head" }, h("h2", { class: "box__title", text: `${secName(sec)}` }),
        h("div", { class: "actions" }, h("label", { class: "check" }, h("input", { class: "switch", type: "checkbox", checked: sec.visible !== false, onchange: (e) => { sec.visible = e.target.checked; changed(); render(); } }), "ظاهر"),
          btn("حذف القسم", async () => {
            if (!(await confirmBox("حذف قسم", `ينحذف قسم «${secName(sec)}» بكل محتواه. تقدر ترجعه بتجاهل التعديلات قبل النشر، أو من سجل النسخ بعده.`, "احذف القسم", true))) return;
            secs.splice(S.sel, 1); S.sel = Math.max(0, S.sel - 1); changed(); render();
          }, "button button--danger button--sm"))),
        h("p", { class: "box__text" }, `النوع: ${typeLabel(sec)} · المعرّف: `, h("code", { class: "ltr", text: `#${sec.id}` })),
        T.auto ? h("p", { class: "notice", text: T.auto }) : null,
        fieldsOf(T.fields, sec, `sections[${S.sel}]`)),
      items ? box(`${items.label || "البطاقات"} (${(sec.items ||= []).length})`, p("اسحب من المقبض أو استخدم الأسهم لتغيير الترتيب. اضغط على العنصر لتعديله."),
        listEditor(sec.items, items.fields, `sections[${S.sel}].items`, (it) => pick(it.title, "ar") || pick(it.name, "ar") || pick(it.q, "ar") || pick(it.label, "ar") || (it.n ? `الهدف ${it.n}` : "") || it.year || it.id)) : null);

    return [head("الأقسام", "رتّب الأقسام بالسحب، وأظهرها أو أخفها، واضغط على أي قسم لتعديل نصوصه وصوره وبطاقاته باللغتين."),
      h("div", { class: "split" }, box("ترتيب الأقسام", list, h("div", { class: "field__row" }, pickType, btn("+ قسم", add))), editor)];
  },

  /* ----- Header, banner, footer, 404, site info, default numbers ----- */
  parts() {
    const order = ["banner", "header", "footer", "privacy", "notFound", "site", "facts"];
    return [head("أجزاء الصفحة", "الهيدر والإعلان والفوتر وصفحتا الخصوصية و404 ومعلومات الموقع، باللغتين."),
      ...order.map((k) => { S.doc[k] ||= {}; return box(PARTS[k].label, PARTS[k].help ? p(PARTS[k].help) : null, fieldsOf(PARTS[k].fields, S.doc[k], k)); }),
      box("نصوص الواجهة العامة", p("رسائل التحميل والأخطاء والأزرار الصغيرة في كل الصفحات."), uiEditor())];
  },

  /* ----- Names: teams, competitions, months ----- */
  names() {
    const D = (S.doc.dict ||= {});
    D.teams ||= {}; D.leagues ||= {};
    const teams = h("div", { class: "cols" }), leagues = h("div", { class: "fields" });
    const cell = (label, value, on, ltr) => h("label", { class: "field" }, h("span", { class: `field__label${ltr ? " ltr" : ""}`, text: label }), h("input", { class: "input", value, maxlength: 60, oninput: (e) => { on(e.target.value); changed(); } }));
    const drawTeams = () => teams.replaceChildren(...Object.keys(D.teams).sort().map((k) => cell(k, D.teams[k], (x) => { D.teams[k] = x; }, true)));
    const drawLeagues = () => leagues.replaceChildren(...Object.keys(D.leagues).map((k) => h("div", { class: "cols" },
      cell(`${k} · عربي`, D.leagues[k].ar || "", (x) => { D.leagues[k].ar = x; }), cell(`${k} · English`, D.leagues[k].en || "", (x) => { D.leagues[k].en = x; }))));
    drawTeams(); drawLeagues();
    const missing = (S.goals.alerts || []).filter((a) => a.open && a.kind === "names").map((a) => (a.msg.match(/«(.+?)»/) || [])[1]).filter(Boolean);
    const en = h("input", { class: "input", dir: "ltr", placeholder: "Al Wasl", value: missing[0] || "" }), ar = h("input", { class: "input", placeholder: "الوصل" });
    const code = h("input", { class: "input", dir: "ltr", placeholder: "ksa.super_cup" });
    const L = (label, el) => h("label", { class: "field" }, h("span", { class: "field__label", text: label }), el);
    return [head("الأسماء", "أسماء الفرق والبطولات والأشهر في الموقع وفي رسائل البوت. احفظ وانشر بعد التعديل."),
      missing.length ? h("p", { class: "notice", text: `ناقصها اسم عربي: ${missing.join("، ")}` }) : null,
      box("أضف فريق", p("اكتب اسم الفريق بالإنجليزي زي ما يطلع في المصدر، واسمه بالعربي."), h("div", { class: "cols" }, L("بالإنجليزي", en), L("بالعربي", ar)),
        h("div", { class: "actions" }, btn("أضف", () => {
          const k = teamKey(en.value).replace(/^al(?=.{3})/, "");
          if (!k || !ar.value.trim()) return toast("اكتب الاسمين", true);
          D.teams[k] = ar.value.trim(); en.value = ar.value = ""; changed(); drawTeams(); toast("انضاف الفريق. احفظ وانشر عشان يظهر");
        }, "button button--primary button--sm"))),
      box("البطولات", leagues, h("div", { class: "field__row" }, code, btn("+ بطولة", () => {
        const k = code.value.trim().toLowerCase();
        if (!/^[a-z0-9._-]{2,40}$/.test(k)) return toast("اكتب رمز البطولة بالإنجليزي", true);
        D.leagues[k] ||= { en: "", ar: "" }; code.value = ""; changed(); drawLeagues();
      }))),
      box("الفرق بالعربي", teams),
      box("الأشهر والأيام", h("div", { class: "cols" }, [["months", "ar", "الأشهر"], ["months", "en", "Months"], ["monthsShort", "en", "Months (short)"], ["weekdays", "ar", "الأيام (من الأحد)"], ["weekdays", "en", "Weekdays (from Sunday)"]].map(([k, l, label]) =>
        field({ k: `${k}.${l}`, t: "lines", label }, D, "dict"))))];
  },

  /* ----- Design tokens with a live preview ----- */
  design() {
    S.doc.theme ||= {}; S.doc.theme.tokens ||= {}; S.doc.theme.fonts ||= {};
    const frame = h("iframe", { class: "frame frame--desk", title: "معاينة التصميم", src: "/ar?preview=1" });
    const fwrap = h("div", { class: "frame-wrap" }, frame);
    // desktop view: the page is laid out 1440px wide and scaled down to fit
    const fit = () => fwrap.style.setProperty("--s", String(Math.min(1, fwrap.clientWidth / (parseFloat(getComputedStyle(fwrap).getPropertyValue("--frame-desk")) || 1440))));
    new ResizeObserver(fit).observe(fwrap);
    S.frame = frame;
    const apply = () => {
      const docEl = frame.contentDocument?.documentElement;
      if (!docEl) return;
      for (const g of S.tokens || []) for (const t of g.items) {
        const v = S.doc.theme.tokens[t.name];
        if (v) docEl.style.setProperty(t.name, v); else docEl.style.removeProperty(t.name);
      }
    };
    frame.addEventListener("load", apply);
    const wrap = h("div", { class: "fields" }, p("جاري تحميل القائمة…", "muted"));
    tokenGroups().then((groups) => {
      wrap.replaceChildren(
        box("الخطوط", p("الخطوط الأربعة الحالية محفوظة في الموقع نفسه (أسرع وبدون طلبات لقوقل). لو كتبت اسم خط ثاني من Google Fonts بالضبط (مثل Cairo) ينحمّل من قوقل لهاللغة. خطين بالكثير لكل لغة: واحد للعناوين وواحد للنص. التغيير يبان بعد الحفظ والمعاينة."),
          fieldsOf([["display", "خط العناوين (إنجليزي)"], ["body", "خط النص (إنجليزي)"], ["displayAr", "خط العناوين (عربي)"], ["bodyAr", "خط النص (عربي)"]].map(([k, label]) => ({ k, t: "text", label })), S.doc.theme.fonts, "theme.fonts")),
        ...groups.map((g) => h("details", { class: "row", open: g.open },
          h("summary", { class: "row__head" }, h("span", { class: "row__title", text: g.label }), h("span", { class: "muted small", text: `${g.items.length}` })),
          h("div", { class: "row__body tokens" }, g.items.map((t) => tokenRow(t, apply))))));
    });
    return [head("التصميم", "كل الألوان والمقاسات والمسافات والحواف تجي من نظام واحد (Tokens.css). غيّر أي قيمة وشوفها مباشرة في المعاينة، وبعدين احفظ وانشر."),
      h("div", { class: "design" }, wrap, box("معاينة مباشرة", h("div", { class: "actions" },
        btn("عربي", () => { frame.src = "/ar?preview=1"; }), btn("English", () => { frame.src = "/?preview=1"; }),
        btn("كمبيوتر", () => { frame.className = "frame frame--desk"; fit(); }), btn("جوال", () => { frame.className = "frame frame--phone"; })), fwrap))];
  },

  /* ----- SEO with Google and share previews ----- */
  seo() {
    S.doc.seo ||= {};
    const previews = h("div", { class: "fields" });
    const draw = () => {
      const live = { facts: S.goals.facts };
      previews.replaceChildren(...["ar", "en"].map((lang) => {
        const ctx = context(S.doc, live, lang);
        const title = plain(S.doc.seo.title, ctx), desc = plain(S.doc.seo.description, ctx);
        const url = `${(S.doc.site?.origin || "https://cr7-goals.com").replace(/\/$/, "")}${lang === "ar" ? "/ar" : "/"}`;
        const count = (s, good, max) => h("span", { class: `small ${s.length > max ? "count--bad" : s.length > good ? "count--warn" : "muted"}`, text: `${s.length} حرف` });
        return h("div", { class: "cols" },
          box(lang === "ar" ? "في جوجل (عربي)" : "In Google (English)", h("div", { class: "serp", dir: lang === "ar" ? "rtl" : "ltr", lang },
            h("span", { class: "serp__url", text: url }), h("span", { class: "serp__title", text: title }), h("span", { class: "serp__desc", text: desc })),
            h("div", { class: "actions" }, "العنوان:", count(title, 60, 70), " · الوصف:", count(desc, 160, 200))),
          box(lang === "ar" ? "عند المشاركة (عربي)" : "When shared (English)", h("div", { class: "share", dir: lang === "ar" ? "rtl" : "ltr", lang },
            h("img", { class: "share__img", src: S.doc.seo.shareImage || "", alt: pick(S.doc.seo.shareImageAlt, lang) }),
            h("div", { class: "share__body" }, h("span", { class: "share__host", text: new URL(url).host }), h("b", { text: title }), h("span", { class: "muted", text: desc })))));
      }));
    };
    S.after = draw;
    draw();
    return [head("محركات البحث والمشاركة", "العنوان والوصف لكل لغة، والعنوان الرئيسي h1، وصورة المشاركة، وأكواد التأكيد. {total} يتحدث تلقائي مع كل هدف."),
      box("الإعدادات", fieldsOf(PARTS.seo.fields, S.doc.seo, "seo")), previews,
      h("p", { class: "notice", text: S.mode === "production" ? "cr7-goals.com مفتوح لمحركات البحث، وأي دومين ثاني (v2 وworkers.dev) مخفي عنها. روابط canonical وhreflang تأشر على cr7-goals.com." : "v2 مخفي عن محركات البحث (robots.txt وX-Robots-Tag) لين ينتقل للموقع الأساسي. روابط canonical وhreflang تأشر على cr7-goals.com." })];
  },

  /* ----- Automation: sources, checks, pins, pause and resume ----- */
  auto() {
    const g = S.goals;
    const rows = [["total", "المجموع"], ["por", "البرتغال"], ["nas", "النصر"], ["asof", "حتى تاريخ"]];
    const pinIn = Object.fromEntries(rows.map(([k]) => [k, h("input", { class: k === "asof" ? "input input--date" : "input input--num", type: k === "asof" ? "date" : "number", value: g.pins[k] ?? "", placeholder: String(g.facts[k] ?? "") })]));
    const scopes = ["global", "goals", "matches", "live", "links"];
    return [head("الأتمتة والتحقق", "كل رقم يتحدث تلقائي، ويوصل للموقع بس بعد ما يعدّي الفحوصات: البرتغال + النصر + باقي الأندية = المجموع، وما فيه نزول بدون سبب أو قفزة غريبة. إذا ما عدّى الفحص يبقى آخر رقم مؤكد، ويوصلك تنبيه هنا وفي تيليجرام."),
      box("الأرقام ومصادرها", h("div", TABLE("الأرقام ومصادرها"), h("table", { class: "table" },
        h("thead", {}, h("tr", {}, ["القيمة", "على الموقع", "آخر رقم مؤكد", "ESPN (العدّ)", "المصدر الثاني", "مثبّت يدوي"].map((x) => h("th", { scope: "col", text: x })))),
        h("tbody", {}, rows.map(([k, label]) => h("tr", {}, h("th", { scope: "row", text: label }),
          [g.facts[k], g.confirmed?.[k], g.state?.[k], g.verify?.[k], g.pins[k]].map((x) => h("td", { class: "num", text: x ?? "—" }))))))),
        h("dl", { class: "kv" },
          h("dt", { text: "المصدر الأول" }), h("dd", { text: "ESPN (مجاني بدون مفتاح): المباريات كل 3 ساعات، والأهداف كل دقيقة وقت المباراة، والهدف ينحسب بعد 3 دقايق (VAR)" }),
          h("dt", { text: "المصدر الثاني" }), h("dd", { text: g.hl?.on ? "Highlightly: يكمّل المباريات اللي ما عند ESPN، والهدف ينحسب من أول مصدر يعرضه" : "Highlightly: المفتاح مو مضاف" }),
          h("dt", { text: "طلبات Highlightly الباقية اليوم" }), h("dd", { text: g.hl?.on ? `${g.hl.left} من 100` : "—" }),
          h("dt", { text: "آخر إشعار لمحركات البحث (IndexNow)" }), h("dd", { text: g.indexNow ? `${when(g.indexNow.at)} · ${[200, 202].includes(g.indexNow.status) ? "وصل" : `ما وصل (${g.indexNow.status || "بدون رد"})`}` : "أول إشعار مع أول هدف أو نشر" }),
          h("dt", { text: "آخر رد من Highlightly" }), h("dd", { text: when(g.hl?.okAt) }),
          h("dt", { text: "آخر تأكيد" }), h("dd", { text: `${when(g.meta?.confirmed?.at)} · ${g.meta?.confirmed?.source || ""}` }),
          h("dt", { text: "باقي الأندية (ثابت)" }), h("dd", { text: g.fixedClubs ?? "—" }),
          h("dt", { text: "آخر تحديث للمباريات" }), h("dd", { text: when(g.scheduleAt) })),
        h("div", { class: "actions" }, btn("افحص الحين", (e) => action({ type: "verifyNow" }, e.currentTarget)))),
      box("تثبيت قيمة يدوي", p("القيمة المثبّتة تغلب التحديث التلقائي لين تشيلها. لازم الأرقام تتطابق (البرتغال + النصر + باقي الأندية = المجموع)."),
        h("div", { class: "cols" }, rows.map(([k, label]) => h("label", { class: "field" }, h("span", { class: "field__label", text: label }), pinIn[k]))),
        h("div", { class: "actions" }, btn("ثبّت", (e) => action({ type: "pin", pins: Object.fromEntries(rows.map(([k]) => [k, pinIn[k].value === "" ? null : pinIn[k].value])) }, e.currentTarget), "button button--primary button--sm"),
          btn("شيل كل التثبيت", (e) => action({ type: "pin", pins: { total: null, por: null, nas: null, asof: null } }, e.currentTarget)))),
      box("إيقاف وتشغيل الأتمتة", p("الإيقاف ما يغيّر أي قيمة. عند التشغيل تختار: جلب كامل لكل اللي فات (تشوف التغييرات قبل) أو تكمل من الحين. القيم المثبّتة تبقى."),
        h("div", { class: "list" }, scopes.map((s) => {
          const st = g.auto[s] || {};
          const coveredByGlobal = s !== "global" && g.auto.global?.paused;
          return h("div", { class: "row" }, h("div", { class: "row__head" },
            h("span", { class: `dot${st.paused || coveredByGlobal ? " dot--warn" : ""}` }),
            h("span", { class: "row__title", text: SCOPE_LABEL[s] }),
            h("span", { class: "muted small", text: st.paused ? `موقف من ${when(st.since)}` : coveredByGlobal ? "موقف مع الكل" : "يشتغل" }),
            st.paused ? btn("شغّل", () => resumeDialog(s), "button button--primary button--sm") : btn("أوقف", (e) => action({ type: "pause", scope: s }, e.currentTarget))));
        }))),
      box("الروابط والفيديوهات", p("كل فيديو يوتيوب ورابط خارجي ينفحص مرة في اليوم. اللي يطلع خربان يجيك عنه تنبيه."),
        linksTable(g.links), h("div", { class: "actions" }, h("span", { class: "muted small", text: `آخر فحص: ${when(g.links?.at)}` }), btn("افحص الروابط الحين", (e) => action({ type: "linksNow" }, e.currentTarget)))),
      box("التنبيهات", g.alerts.length ? alertList(g.alerts) : p("ما فيه تنبيهات.")),
    ];
  },

  /* ----- Goals and matches by hand ----- */
  goals() {
    const g = S.goals, f = g.facts;
    const n = (v, k) => h("input", { class: "input input--num", type: "number", value: v, "aria-label": k });
    const setIn = { total: n(g.state.total, "المجموع"), por: n(g.state.por, "البرتغال"), nas: n(g.state.nas, "النصر") };
    const asof = h("input", { class: "input input--date", type: "date", value: g.state.asof || "" });
    const team = () => h("select", { class: "select" }, h("option", { value: "nas", text: "النصر" }), h("option", { value: "por", text: "البرتغال" }));
    const goalTeam = team(), undoTeam = team(), mTeam = team();
    const score = h("input", { class: "input", placeholder: "مثال: النصر 2–1 الهلال" }), minute = h("input", { class: "input input--num", placeholder: "67'" });
    const send = h("input", { class: "switch", type: "checkbox", disabled: !S.bot });
    const undoSend = h("input", { class: "switch", type: "checkbox", disabled: !S.bot });
    const mOpp = h("input", { class: "input", dir: "ltr", placeholder: "Al Kholood" }), mOppAr = h("input", { class: "input", placeholder: "الخلود" }), mDate = h("input", { class: "input", type: "datetime-local" });
    // the competition comes from the names list of the site (both languages), or is typed in both languages
    const LGS = S.content?.live?.dict?.leagues || {};
    const mLeague = h("select", { class: "select" }, [...Object.entries(LGS).map(([k, v]) => h("option", { value: k, text: v.ar || v.en || k })), h("option", { value: "", text: "بطولة ثانية (اكتب اسمها)" })]);
    const mName = h("input", { class: "input", dir: "ltr", placeholder: "Saudi Super Cup" }), mNameAr = h("input", { class: "input", placeholder: "كأس السوبر السعودي" });
    const mOther = h("div", { class: "cols", hidden: true }, h("label", { class: "field" }, h("span", { class: "field__label", text: "اسم البطولة بالإنجليزي" }), mName), h("label", { class: "field" }, h("span", { class: "field__label", text: "اسم البطولة بالعربي" }), mNameAr));
    mLeague.addEventListener("change", () => { mOther.hidden = mLeague.value !== ""; });
    const leagueOf = () => { const v = LGS[mLeague.value]; return v ? { league: mLeague.value, leagueName: v.en || "", leagueNameAr: v.ar || "" } : { league: "", leagueName: mName.value, leagueNameAr: mNameAr.value }; };
    // a hand-added match that ended (2 hours after kick-off) waits for its score and Ronaldo's goal minutes
    const ended = (m) => Date.parse(m.date) <= Date.now() - 2 * 3600e3;
    const resultCell = (m) => {
      if (!ended(m)) return h("td", { class: "muted small", text: "لسا ما خلصت" });
      const us = h("input", { class: "input input--num", type: "number", min: 0, value: m.us ?? "", "aria-label": m.team === "por" ? "أهداف البرتغال" : "أهداف النصر" });
      const them = h("input", { class: "input input--num", type: "number", min: 0, value: m.them ?? "", "aria-label": "أهداف الخصم" });
      const mins = h("input", { class: "input", dir: "ltr", value: (m.goals || []).join(", "), placeholder: "23', 67'", "aria-label": "دقائق أهداف الدون" });
      return h("td", {}, h("div", { class: "actions" }, us, h("span", { text: "–" }), them, mins,
        btn(m.us == null ? "احفظ النتيجة" : "عدّل النتيجة", (e) => action({ type: "match", op: "result", id: m.id, us: us.value, them: them.value, mins: mins.value }, e.currentTarget), "button button--primary button--sm")),
        m.us == null ? h("span", { class: "muted small", text: "النتيجة ناقصة: المباراة تطلع في آخر النتائج بدون نتيجة لين تدخلها" }) : null);
    };
    const mHome = h("select", { class: "select" }, [[1, "على أرضه"], [0, "خارج أرضه"], [2, "محايد"]].map(([v, l]) => h("option", { value: v, text: l })));
    const L = (label, el) => h("label", { class: "field" }, h("span", { class: "field__label", text: label }), el);
    const matchRow = (m) => h("tr", {}, h("td", { text: when(Date.parse(m.date)) }), h("td", { text: m.team === "por" ? "البرتغال" : "النصر" }), h("td", { text: m.opp }), h("td", { text: m.leagueName || m.league || "" }),
      h("td", { class: "num", text: m.score || (m.nums ? m.nums.join("، ") : "") }),
      h("td", {}, m.manual ? null : btn("أخفها", async (e) => { const b = e.currentTarget; if (await confirmBox("إخفاء مباراة", `تختفي مباراة ${m.opp} من الموقع ومن تذكير البوت. أهدافها تبقى محسوبة، وتقدر ترجعها من نفس الصفحة.`, "أخفها")) action({ type: "hide", id: m.id, opp: m.opp, date: m.date, on: true }, b); })));
    // goals the automation counted that have no card written yet: one click opens a card with what is known
    const latest = S.doc.sections.find((x) => x.kind === "latest"), written = new Set((latest?.items || []).map((x) => +x.n));
    const bare = latest ? (g.recorded || []).filter((x) => !written.has(x.n)) : [];
    const complete = (x) => {
      const L2 = S.doc.dict?.teams || {}, k = teamKey(x.opp), min = parseInt(x.minute, 10);
      latest.items.unshift({ n: x.n, date: new Date(Date.parse(x.date) + 3 * 3600e3).toISOString().slice(0, 10), team: x.team, opp: { en: x.opp, ar: x.oppAr || L2[k] || L2[k.replace(/^al/, "")] || x.opp }, home: x.home, us: x.us, them: x.them,
        ...(min ? { minute: min } : {}), how: x.how || "", league: x.league, assist: null, video: "", start: null });
      latest.items.sort((a, b) => b.n - a.n);
      const i = S.doc.sections.indexOf(latest);
      S.sel = i; S.open.add(`sections[${i}].items[${latest.items.findIndex((y) => y.n === x.n)}]`);
      changed(); location.hash = "content";
      toast("كمّل طريقة الهدف والصانع والفيديو، وبعدها احفظ وانشر");
    };
    return [head("الأهداف والمباريات", "للحالات اللي ESPN ما يغطيها: تعديل الأرقام، إضافة هدف أو إلغاؤه، وإضافة مباراة يدوي."),
      h("div", { class: "cols" },
        box("الأرقام الحالية", h("div", { class: "stat" }, h("span", { class: "stat__value", text: num(f.total) }), h("span", { class: "stat__label", text: `البرتغال ${f.por} · النصر ${f.nas} · باقي ${f.left}` }))),
        box("آخر هدف", g.last ? h("dl", { class: "kv" }, h("dt", { text: "الرقم" }), h("dd", { text: g.last.total }), h("dt", { text: "المباراة" }), h("dd", { text: g.last.score || "—" }), h("dt", { text: "الدقيقة" }), h("dd", { text: g.last.minute || "—" }), h("dt", { text: "الوقت" }), h("dd", { text: when(g.last.at) })) : p("ما فيه هدف مسجّل للحين."))),
      bare.length ? box("أهداف تنقصها تفاصيل", p("تظهر في «آخر عشرة أهداف» تلقائي. أضف لها طريقة التسجيل وصانع الهدف والفيديو."), h("div", { class: "list" }, bare.map((x) => h("div", { class: "row" }, h("div", { class: "row__head" },
        h("span", { class: "row__title", text: `الهدف ${x.n} · ${x.opp} · ${x.minute || ""}` }), btn("أكمل بياناته", () => complete(x), "button button--primary button--sm")))))) : null,
      box("تعديل الأرقام (بدون رسالة)", p("لازم البرتغال + النصر + باقي الأندية يساوي المجموع."),
        h("div", { class: "cols" }, L("المجموع", setIn.total), L("البرتغال", setIn.por), L("النصر", setIn.nas), L("حتى تاريخ", asof)),
        h("div", { class: "actions" }, btn("احفظ الأرقام", (e) => action({ type: "set", total: setIn.total.value, por: setIn.por.value, nas: setIn.nas.value, asof: asof.value }, e.currentTarget), "button button--primary button--sm"))),
      h("div", { class: "cols" },
        box("أضف هدف", h("div", { class: "fields" }, L("الفريق", goalTeam), L("المباراة والنتيجة (اختياري)", score), L("الدقيقة (اختياري)", minute),
          h("label", { class: "check" }, send, S.bot ? "أرسل رسالة للمشتركين" : "إرسال رسالة (البوت مطفي في نسخة المعاينة)"),
          h("div", { class: "actions" }, btn("أضف الهدف", (e) => action({ type: "goal", team: goalTeam.value, score: score.value, minute: minute.value, send: send.checked }, e.currentTarget), "button button--primary button--sm")))),
        box("تراجع عن آخر هدف", h("div", { class: "fields" }, L("الفريق", undoTeam),
          h("label", { class: "check" }, undoSend, S.bot ? "أرسل رسالة إلغاء للمشتركين" : "رسالة الإلغاء (البوت مطفي في نسخة المعاينة)"),
          h("div", { class: "actions" }, btn("تراجع", async (e) => { const b = e.currentTarget; if (await confirmBox("تراجع عن هدف", "ينقص هدف واحد من المجموع ومن الفريق المختار.", "تراجع", true)) action({ type: "undo", team: undoTeam.value, send: undoSend.checked }, b); }, "button button--danger button--sm"))))),
      box("مباراة يدوي", p("للمباريات اللي ESPN ما يعرضها (مثل كأس السوبر السعودي). تطلع في «المباريات القادمة»، وبعد ساعتين من موعدها تنتقل لـ«آخر النتائج» ويوصلك تنبيه في البوت تدخل نتيجتها هنا. أهداف الدون فيها تنضاف للعدد من «أضف هدف» فوق. الوقت بتوقيت السعودية."),
        h("div", { class: "cols" }, L("الفريق", mTeam), L("الخصم بالإنجليزي", mOpp), L("الخصم بالعربي", mOppAr), L("الموعد", mDate), L("الملعب", mHome), L("البطولة", mLeague)),
        mOther,
        h("div", { class: "actions" }, btn("أضف المباراة", (e) => action({ type: "match", team: mTeam.value, opp: mOpp.value, oppAr: mOppAr.value, date: mDate.value ? `${mDate.value}:00+03:00` : "", home: mHome.value, ...leagueOf() }, e.currentTarget), "button button--primary button--sm")),
        g.manual.length ? h("div", TABLE("المباريات اليدوية"), h("table", { class: "table" }, h("tbody", {}, g.manual.map((m) => h("tr", {}, h("td", { text: when(Date.parse(m.date)) }), h("td", { text: m.team === "por" ? "البرتغال" : "النصر" }), h("td", { text: m.oppAr ? `${m.oppAr} · ${m.opp}` : m.opp }), h("td", { text: [m.leagueNameAr, m.leagueName].filter(Boolean).join(" · ") }),
          resultCell(m),
          h("td", {}, btn("شيلها", (e) => action({ type: "match", op: "del", id: m.id }, e.currentTarget)))))))) : null),
      g.hidden.length ? box("مباريات مخفية", h("div", { class: "list" }, g.hidden.map((m) => h("div", { class: "row" }, h("div", { class: "row__head" }, h("span", { class: "row__title", text: `${m.opp} · ${when(Date.parse(m.date))}` }),
        btn("رجّعها", (e) => action({ type: "hide", id: m.id, on: false }, e.currentTarget))))))) : null,
      box("المباريات من ESPN", h("div", { class: "actions" }, h("span", { class: "muted small", text: `آخر تحديث: ${when(g.scheduleAt)}` }), btn("حدّث من ESPN الحين", (e) => action({ type: "refresh" }, e.currentTarget))),
        h("h3", { class: "field__label", text: "القادمة" }), h("div", TABLE("المباريات القادمة"), h("table", { class: "table" }, h("tbody", {}, (g.matches?.next || []).map(matchRow)))),
        h("h3", { class: "field__label", text: "آخر النتائج" }), h("div", TABLE("آخر النتائج"), h("table", { class: "table" }, h("tbody", {}, (g.matches?.past || []).map(matchRow))))),
      h("details", { class: "row" }, h("summary", { class: "row__head" }, h("span", { class: "row__title", text: "السجل (آخر 40 عملية)" })),
        h("div", { class: "row__body table-wrap", tabindex: "0", role: "region", "aria-label": "جدول" }, h("table", { class: "table" }, h("tbody", {}, g.log.map((l) => h("tr", {}, h("td", { text: when(l.t) }), h("td", { class: "ltr", text: l.msg }))))))),
    ];
  },

  /* ----- Telegram bot ----- */
  bot() {
    const b = S.goals.bot, st = b.settings;
    const KEYS = [["ar", "رسالة الهدف (عربي)"], ["en", "رسالة الهدف (إنجليزي)"], ["car", "رسالة الإلغاء (عربي)"], ["cen", "رسالة الإلغاء (إنجليزي)"], ["par", "تذكير المباراة (عربي)"], ["pen", "تذكير المباراة (إنجليزي)"], ["sar", "الترحيب عند الاشتراك (عربي)"], ["sen", "الترحيب عند الاشتراك (إنجليزي)"]];
    const tpl = Object.fromEntries(KEYS.map(([k]) => [k, h("textarea", { class: "input", rows: 6, dir: k.endsWith("n") ? "ltr" : "rtl", value: st.tpl[k] || st.defaults[k] })]));
    const delay = h("input", { class: "input input--num", type: "number", min: 0, max: 900, value: st.delaySec });
    const bText = h("textarea", { class: "input", rows: 4, disabled: !b.on });
    const bLang = h("select", { class: "select", disabled: !b.on }, h("option", { value: "", text: "الكل" }), h("option", { value: "ar", text: "العربي" }), h("option", { value: "en", text: "الإنجليزي" }));
    const off = !b.on;
    return [head("بوت تيليجرام", "@CR7roadto1000Bot يرسل رسالة خاصة لكل مشترك وقت الهدف."),
      off ? h("p", { class: "notice" }, "البوت مطفي في v2: ما يرسل أي رسالة ولا يغيّر الـ webhook. كل الإعدادات هنا تنحفظ وتنتقل معك، والإرسال يشتغل بعد النقل للموقع الأساسي لما يكون ", h("code", { text: "MODE=production" }), " ويكون التوكن مضاف كـ Secret هناك.") : null,
      h("div", { class: "cols" },
        box(null, h("div", { class: "stat" }, h("span", { class: "stat__label", text: "الحالة" }), h("span", { class: "state" }, h("span", { class: `dot${off ? " dot--off" : ""}` }), off ? "مطفي" : st.paused ? "شغال والتنبيهات التلقائية موقفة" : "شغال")),
          h("div", { class: "actions" }, btn(st.paused ? "شغّل التنبيهات التلقائية" : "أوقف التنبيهات التلقائية", (e) => action({ type: "alerts", on: !st.paused }, e.currentTarget)))),
        box(null, h("div", { class: "stat" }, h("span", { class: "stat__label", text: "المشتركين" }), h("span", { class: "stat__value", text: num(b.subscribers) }), h("span", { class: "stat__label", text: `عربي ${b.subsByLang.ar || 0} · إنجليزي ${b.subsByLang.en || 0}` }))),
        box(null, h("div", { class: "stat" }, h("span", { class: "stat__label", text: "رسائل تنتظر الإرسال" }), h("span", { class: "stat__value", text: num(b.queued) })),
          h("div", { class: "actions" }, btn("امسح المعلّقة", async (e) => { const x = e.currentTarget; if (await confirmBox("مسح الرسائل المعلّقة", "الرسائل اللي ما انرسلت للحين تنمسح وما تنرسل.", "امسحها", true)) action({ type: "clearQueue" }, x); })))),
      box("نص الرسائل", p("تقدر تكتب: {total} رقم الهدف، {left} الباقي، {goals_word} كلمة هدف/أهداف، {match} سطر المباراة، {score} النتيجة، {minute} الدقيقة، {link} رابط الموقع. الهدف رقم 1000 له نص ثابت خاص."),
        p("في التذكير: {in} الوقت الباقي، {match} الفريقين، {competition} سطر البطولة، {time} الساعة. وفي الترحيب: {now} سطر العدد الحالي."),
        h("div", { class: "cols" }, KEYS.map(([k, label]) => h("label", { class: "field" }, h("span", { class: "field__label", text: label }), tpl[k],
          h("button", { type: "button", class: "link small", onclick: () => { tpl[k].value = st.defaults[k]; }, text: "رجّع النص الافتراضي" })))),
        h("label", { class: "field" }, h("span", { class: "field__label", text: "التأخير قبل الإرسال (ثانية، 0 إلى 900)" }), delay, h("p", { class: "field__help", text: "الهدف ينحسب ويوصل بعد هالمدة عشان لو ألغاه الـ VAR ما تطلع رسالة غلط." })),
        h("div", { class: "actions" },
          btn("احفظ الإعدادات", async (e) => { const x = e.currentTarget; x.setAttribute("aria-busy", "true"); const r = await api("bot/settings", "POST", { delaySec: +delay.value, tpl: Object.fromEntries(KEYS.map(([k]) => [k, tpl[k].value])) }); x.removeAttribute("aria-busy"); if (r.delaySec == null) return toast(r.msg || "ما انحفظت", true); toast("انحفظت إعدادات البوت"); refreshGoals(); }, "button button--primary button--sm"),
          btn("جرّب رسالة هدف (توصلك أنت بس)", async () => { const r = await api("bot/test", "POST", { tpl: Object.fromEntries(KEYS.map(([k]) => [k, tpl[k].value])), kind: "goal" }); toast(r.off ? "البوت مطفي في نسخة المعاينة" : r.sent ? `انرسلت لـ ${r.sent} أدمن` : r.msg || "ما انرسلت", !r.sent); }, undefined, { disabled: off }),
          btn("جرّب رسالة إلغاء", async () => { const r = await api("bot/test", "POST", { tpl: Object.fromEntries(KEYS.map(([k]) => [k, tpl[k].value])), kind: "cancel" }); toast(r.off ? "البوت مطفي في نسخة المعاينة" : r.sent ? `انرسلت لـ ${r.sent} أدمن` : r.msg || "ما انرسلت", !r.sent); }, undefined, { disabled: off }))),
      box("رسالة لكل المشتركين", off ? p("تشتغل بعد النقل للموقع الأساسي.") : p("تنرسل مرة وحدة للمشتركين اللي تختارهم."),
        h("label", { class: "field" }, h("span", { class: "field__label", text: "النص" }), bText), h("label", { class: "field" }, h("span", { class: "field__label", text: "لمين" }), bLang),
        h("div", { class: "actions" }, btn("أرسل", async (e) => { const x = e.currentTarget; if (await confirmBox("إرسال للمشتركين", "الرسالة تنرسل الحين وما تقدر ترجعها.", "أرسل")) action({ type: "broadcast", text: bText.value, lang: bLang.value }, x); }, "button button--primary button--sm", { disabled: off }))),
    ];
  },

  /* ----- Visitors ----- */
  visits() {
    const wrap = h("div", { class: "fields" }, p("جاري التحميل…", "muted"));
    const periods = [[1, "اليوم"], [7, "7 أيام"], [30, "30 يوم"], [90, "90 يوم"], [0, "من البداية"]];
    api(`visits?days=${S.days}`).then((r) => { if (r.days) wrap.replaceChildren(...visitsView(r).filter(Boolean)); else wrap.replaceChildren(p(r.msg || "ما وصلت البيانات", "muted")); });
    const shown = S.content.live?.footer?.showVisits !== false;
    const note = p(shown ? "ظاهر الحين في أسفل الموقع." : "مخفي الحين. الزيارات تنحسب عادي وتشوفها هنا.", "muted small");
    const toggle = h("input", { class: "switch", type: "checkbox", checked: shown, "aria-label": "إظهار عداد الزوار في الموقع", onchange: async (e) => {
      const on = e.target.checked;
      e.target.disabled = true;
      const r = await api("visits/show", "POST", { on });
      e.target.disabled = false;
      if (!r.ok) { e.target.checked = !on; toast(r.msg || "ما تغيّر", true); return; }
      // keep the editor's copy in step, so a later publish doesn't undo it
      const put = (d) => { d.footer ||= {}; d.footer.showVisits = on; };
      put(S.content.live); put(S.doc);
      const saved = JSON.parse(S.saved); put(saved); S.saved = JSON.stringify(saved);
      note.textContent = on ? "ظاهر الحين في أسفل الموقع." : "مخفي الحين. الزيارات تنحسب عادي وتشوفها هنا.";
      toast(on ? "عداد الزوار صار ظاهر في الموقع" : "انخفى عداد الزوار من الموقع");
    } });
    return [head("الزوار", "زائر = شخص واحد في اليوم (بتوقيت السعودية). البوتات وأدوات الفحص ودخولك أنت كأدمن ما تنحسب."),
      box("عداد الزوار في الموقع", h("label", { class: "check" }, toggle, h("span", { text: "إظهار عداد الزوار في أسفل الموقع" })), note,
        p("يتطبق على طول بدون نشر.", "muted small")),
      h("div", { class: "actions", role: "group", "aria-label": "المدة" }, periods.map(([d, l]) => btn(l, () => { S.days = d; render(); }, `button button--sm ${S.days === d ? "button--primary" : "button--ghost"}`, { "aria-pressed": String(S.days === d) }))),
      wrap];
  },

  /* ----- Versions, export/import, images, sessions ----- */
  backup() {
    const c = S.content;
    const file = h("input", { type: "file", accept: "application/json,.json", hidden: true, onchange: async (e) => {
      const f = e.target.files[0]; if (!f) return;
      let data; try { data = JSON.parse(await f.text()); } catch { toast("الملف مو JSON صحيح", true); return; }
      const r = await api("import", "POST", data);
      toast(r.msg || (r.ok ? "تم" : "ما تم"), !r.ok);
      if (r.ok) { await load(); render(); } else if (r.errors) showErrors(r.errors);
    } });
    return [head("النسخ والصور", "كل نشر يحفظ النسخة اللي قبله (آخر 30 نسخة). تقدر ترجع لأي نسخة كمسودة وتعاينها قبل ما تنشرها."),
      box("سجل النسخ", c.versions.length ? h("div", TABLE("سجل النسخ"), h("table", { class: "table" }, h("tbody", {}, c.versions.map((v) => h("tr", {}, h("td", { text: when(v.t) }), h("td", { text: v.note || "" }),
        h("td", {}, btn("رجّعها كمسودة", async (e) => {
          if (dirty() && !(await confirmBox("ترجيع نسخة", "عندك تعديلات ما انحفظت وبتروح.", "كمّل", true))) return;
          const r = await api("restore", "POST", { id: v.id }); toast(r.ok ? "انحملت النسخة كمسودة. عاينها وانشرها" : r.msg || "ما تم", !r.ok); if (r.ok) { await load(); render(); }
        }))))))) : p("ما فيه نسخ قديمة للحين. أول نشر بيحفظ النسخة الحالية هنا.")),
      box("النسخ اليومية", p("نسخة تلقائية كل ليلة لآخر 14 يوم: المحتوى والعدد وسجل الأهداف والمباريات اليدوية والإعدادات. بدون الصور وبدون بيانات المشتركين. لو احتجتها، نزّلها واستوردها من تحت: يرجع المحتوى كمسودة، والعدد ما يتغير تلقائي."),
        c.backups?.length ? h("div", TABLE("النسخ اليومية"), h("table", { class: "table" }, h("tbody", {}, c.backups.map((b) => h("tr", {}, h("td", { text: when(b.t) }), h("td", { text: kb(b.size) }), h("td", {}, h("a", { class: "link", href: `/admin/api/backup?day=${b.day}`, download: "", text: "تنزيل" }))))))) : p("أول نسخة تنحفظ خلال نص ساعة.", "muted small")),
      h("div", { class: "cols" },
        box("نسخة احتياطية", p("ملف واحد فيه كل المحتوى والإعدادات (والمسودة لو فيه)، والصور المرفوعة، وإعدادات البوت والمباريات اليدوية. الملف ما فيه أي كلمة سر. الاستيراد يدخل كمسودة تعاينها وتنشرها، وما يغيّر رسائل البوت لو كانت محفوظة هنا، والمباريات اليدوية تنضاف بدون ما تنمسح اللي موجودة."),
          h("div", { class: "actions" }, h("a", { class: "button button--primary button--sm", href: "/admin/api/export", download: "", text: "تنزيل نسخة" }), btn("استيراد ملف", () => file.click()), file)),
        box("الرجوع للمحتوى الأصلي", p("يرجع الموقع لمحتوى Site.json اللي في المستودع. النسخة الحالية تنحفظ في السجل قبل."),
          h("div", { class: "actions" }, btn("رجّع الأصلي", async () => { if (!(await confirmBox("الرجوع للمحتوى الأصلي", "الموقع يرجع لمحتوى Site.json مباشرة. النسخة الحالية تبقى في السجل وتقدر ترجعها.", "رجّع الأصلي", true))) return; const r = await api("reset", "POST", {}); if (!r.ok) return toast(r.msg || "ما تم", true); await load(); render(); toast("رجع المحتوى الأصلي"); }, "button button--danger button--sm")))),
      box("الصور المرفوعة", p("الصور تنضغط وتتحول WebP في المتصفح قبل الرفع، وتنحفظ في Cloudflare مع الموقع."), h("div", { class: "actions" }, btn("افتح المكتبة", () => mediaLibrary()))),
      (() => {
        const out = h("pre", { class: "box__text srcout" });
        return box("المصدر الثاني (Highlightly)", p("يجرب مفتاح Highlightly ويعرض وش عنده عن النصر وبطولات السعودية ومباراة السوبر. ما يغيّر شي بالموقع، ويستهلك 4 طلبات تقريباً من الـ 100 اليومية."),
          h("div", { class: "actions" }, btn("جرّب المصدر", async () => { out.textContent = "لحظة…"; try { const r = await api("source/test"); out.textContent = r.text; } catch { out.textContent = "ما مشى، جرّب مرة ثانية"; } })), out);
      })(),
      box("الجلسات", p("تسجيل خروج من كل الأجهزة (مفيد لو دخلت من جهاز مو لك)."), h("div", { class: "actions" }, btn("اطلع من كل الأجهزة", async () => { if (await confirmBox("خروج من كل الأجهزة", "كل الجلسات تنقفل، وأنت كمان بتحتاج تدخل من جديد.", "اطلع من الكل", true)) { const r = await api("sessions/end", "POST", {}); if (!r.ok) return toast(r.msg || "ما تم", true); location.reload(); } }, "button button--danger button--sm"))),
    ];
  },
};

const SCOPE_LABEL = { global: "الكل", goals: "عدّ الأهداف", matches: "المباريات والنتائج", live: "بطاقة المباراة المباشرة", links: "فحص الروابط" };

/* ===== Pieces used by the views ===== */

function alertList(list) {
  return h("ul", { class: "alerts" }, list.map((a) => h("li", { class: `alert${a.open ? "" : " alert--closed"}` },
    h("span", { class: "alert__text" }, h("b", { text: ALERT_KINDS[a.kind] || a.kind }), ` · ${when(a.t)}`, h("br"), a.msg),
    a.open ? btn("قفل", (e) => action({ type: "alertClose", id: a.id }, e.currentTarget)) : null)));
}

function linksTable(links) {
  const res = Object.entries(links?.results || {}).sort((a, b) => b[1].broken - a[1].broken);
  if (!res.length) return p("ما انفحصت الروابط للحين.", "muted small");
  return h("div", TABLE("الروابط والفيديوهات"), h("table", { class: "table" }, h("tbody", {}, res.map(([k, r]) => h("tr", {},
    h("td", {}, h("span", { class: `dot${r.broken ? " dot--bad" : ""}`, title: r.broken ? "خربان" : "سليم" })), h("td", { text: r.where }), h("td", { class: "ltr small", text: k }), h("td", { class: "num", text: r.status || "—" }))))));
}

/** Resume a paused part: preview what a full fetch would change, then choose. */
async function resumeDialog(scope) {
  openModal(`تشغيل: ${SCOPE_LABEL[scope]}`, [p("أشوف وش اللي فات خلال الإيقاف…", "muted")]);
  const r = await api("goals", "POST", { type: "resumePreview", scope });
  const pv = r.preview || {};
  const lines = [];
  if (pv.goals) {
    lines.push(h("p", { class: "box__text", text: pv.goals.changes.length ? `أهداف فاتت: العدد يصير ${pv.goals.after} بدل ${pv.goals.before}` : "ما فاتت أي أهداف خلال الإيقاف." }));
    if (!pv.goals.ok) lines.push(h("p", { class: "notice", text: "التغييرات ما تعدّي الفحوصات (قفزة كبيرة أو نزول). الجلب الكامل بيتجاهل الغريب منها." }));
    for (const c of pv.goals.changes) lines.push(h("p", { class: "small muted", text: c.error ? `مباراة ${c.event}: ESPN ما رد` : `مباراة ${c.event}: ${c.score} · محسوب ${c.counted} · ESPN ${c.espn} ${c.minutes?.length ? "(" + c.minutes.join("، ") + ")" : ""}` }));
  }
  if (pv.matches) lines.push(h("p", { class: "box__text", text: pv.matches.ok ? `المباريات: ${pv.matches.next} قادمة و${pv.matches.past} نتيجة، منها ${pv.matches.added} جديدة.` : "المباريات: ESPN ما رد الحين، والقوائم تبقى زي ما هي." }));
  if (!pv.goals && !pv.matches) lines.push(p("هذا الجزء ما يحتاج جلب، يرجع يشتغل مباشرة."));
  const go = (mode) => async (e) => { e.currentTarget.setAttribute("aria-busy", "true"); const x = await api("goals", "POST", { type: "resume", scope, mode }); modal.close(); toast(x.msg || "تم", !x.ok); refreshGoals(); };
  openModal(`تشغيل: ${SCOPE_LABEL[scope]}`, lines, [btn("كمّل من الحين", go("now")), btn("جلب كامل", go("full"), "button button--primary button--sm")]);
}

/** One design token: its default, the new value, a colour picker when it is a colour. */
function tokenRow(t, apply) {
  const tokens = S.doc.theme.tokens;
  const cur = tokens[t.name] || "";
  const row = h("div", { class: `token${cur ? " is-changed" : ""}` });
  const isHex = /^#[0-9a-f]{6}$/i.test(t.def);
  const set = (v) => {
    if (v && v !== t.def) tokens[t.name] = v; else delete tokens[t.name];
    row.classList.toggle("is-changed", !!tokens[t.name]);
    changed(); apply();
  };
  const txt = h("input", { class: "input", dir: "ltr", value: cur, placeholder: t.def, "aria-label": t.name, oninput: (e) => { if (isHex && /^#[0-9a-f]{6}$/i.test(e.target.value)) col.value = e.target.value; set(e.target.value.trim()); } });
  const col = isHex ? h("input", { class: "input", type: "color", value: /^#[0-9a-f]{6}$/i.test(cur) ? cur : t.def, "aria-label": `${t.name} لون`, oninput: (e) => { txt.value = e.target.value; set(e.target.value); } }) : null;
  row.append(h("span", { class: "token__name" }, t.note || t.name, h("code", { text: t.name })),
    h("div", { class: "field__row" }, col, txt, iconBtn("reset", "رجّع الأصلي", () => { txt.value = ""; if (col) col.value = t.def; set(""); })));
  return row;
}

const GROUP_AR = { Colours: "الألوان", Fonts: "أوزان الخطوط وارتفاع الأسطر", "Type scale": "أحجام النص", Spacing: "المسافات", Sizes: "المقاسات", Shape: "الحواف والحدود والظلال", Motion: "الحركة", Layers: "الطبقات", States: "الحالات" };

/** Reads the token list (with its comments) from Tokens.css itself, so it never goes out of date. */
async function tokenGroups() {
  if (S.tokens) return S.tokens;
  const css = await fetch("/Assets/CSS/Tokens.css").then((r) => r.text()).catch(() => "");
  const start = css.indexOf(":root {");
  const block = css.slice(start, css.indexOf("\n}", start));
  const groups = [];
  let g = null;
  for (const line of block.split("\n")) {
    const gm = line.match(/\/\*\s*=====\s*(.+?)\s*=====\s*\*\//);
    if (gm) { const key = gm[1].split(":")[0].trim(); g = GROUP_AR[key] ? { label: GROUP_AR[key], items: [], open: key === "Colours" } : null; if (g) groups.push(g); continue; }
    const m = line.match(/^\s*(--[\w-]+):\s*(.+?);\s*(?:\/\*\s*(.*?)\s*\*\/)?\s*$/);
    if (m && g && !/^--font-(display|body)/.test(m[1])) g.items.push({ name: m[1], def: m[2], note: m[3] || "" });
  }
  return (S.tokens = groups);
}

/** All the small interface texts (ui in Site.json), each in both languages. */
const UI_LABELS = {
  prev: "زر السابق", next: "زر التالي", close: "زر الإغلاق", watch: "زر مشاهدة هدف (لقارئ الشاشة)", watchOn: "رابط المشاهدة في يوتيوب", find: "البحث عن هدف في يوتيوب", search: "نص البحث في يوتيوب", videoTitle: "عنوان نافذة الفيديو",
  live: "شارة مباشر", final: "شارة النتيجة النهائية", fullTime: "انتهت المباراة", halfTime: "الاستراحة", soon: "تبدأ قريباً", noGoals: "ما فيه أهداف في المباراة", ronaldo: "اسم رونالدو في الأحداث", yellow: "بطاقة صفراء", red: "بطاقة حمراء", goal: "هدف في الأحداث", pen: "علامة ركلة الجزاء", og: "علامة الهدف العكسي",
  vs: "ضد الخصم", home: "على أرضه", away: "خارج أرضه", neutral: "أرض محايدة", win: "فوز", loss: "خسارة", draw: "تعادل", goalN: "رقم هدف واحد", goalsNM: "أرقام ثلاثة أهداف وأكثر", goalsTwo: "أرقام هدفين", came: "فعل العنوان لهدف واحد", cameTwo: "فعل العنوان لهدفين", cameMany: "فعل العنوان لأكثر",
  assist: "عنوان الصناعة", unassisted: "هدف بدون صناعة", fromSpot: "من نقطة الجزاء", result: "عنوان النتيجة", resultSoon: "النتيجة ما وصلت", minute: "الدقيقة", titleCount: "عدد الألقاب", rf: "بالقدم اليمنى", lf: "بالقدم اليسرى", hd: "ضربة رأس", penalty: "ركلة جزاء", fk: "ركلة حرة",
  nas: "اسم النصر", por: "اسم البرتغال", loading: "رسالة التحميل", stale: "رسالة تعذر التحديث", dataError: "رسالة تعذر تحميل المحتوى", imageMissing: "الصورة غير متاحة", updated: "تاريخ آخر تعديل لصفحة الخصوصية", newWindow: "يفتح في تبويب جديد (لقارئ الشاشة)",
};
function uiEditor() {
  S.doc.ui ||= {};
  return h("div", { class: "fields" }, Object.keys(S.doc.ui).map((k) => field({ k, t: "i18n", label: UI_LABELS[k] || k }, S.doc.ui, "ui")));
}

/** Visitors: totals, a bar per day, and the top values of each breakdown. */
function visitsView(r) {
  const days = r.days || [];
  const max = Math.max(1, ...days.map((d) => d.visitors));
  const sum = days.reduce((a, d) => a + d.visitors, 0), views = days.reduce((a, d) => a + d.views, 0);
  const tip = h("span", { class: "chart__tip", hidden: true });
  const plot = h("div", { class: "chart__plot", role: "img", "aria-label": `زوار كل يوم من ${r.from} إلى ${r.today}` },
    days.map((d) => {
      const bar = h("span", { class: "chart__bar", tabindex: "0", "aria-label": `${d.day}: ${d.visitors} زائر و${d.views} مشاهدة`, vars: { "--v": `${(d.visitors / max) * 100}%` } });
      const show = () => { tip.hidden = false; tip.textContent = `${d.day} · ${d.visitors} زائر · ${d.views} مشاهدة`; tip.style.setProperty("--x", `${bar.offsetLeft + bar.offsetWidth / 2}px`); };
      bar.addEventListener("pointerenter", show); bar.addEventListener("focus", show);
      bar.addEventListener("pointerleave", () => { tip.hidden = true; }); bar.addEventListener("blur", () => { tip.hidden = true; });
      return bar;
    }), tip);
  const DIM = { page: "الصفحة", ref: "جاي من", country: "الدولة", city: "المدينة", device: "الجهاز", os: "النظام", browser: "المتصفح", lang: "لغة الجهاز", hour: "الساعة (السعودية)", skipped: "ما انحسب (السبب)" };
  const dims = Object.entries(r.dims || {}).filter(([k]) => DIM[k]).sort((a, b) => Object.keys(DIM).indexOf(a[0]) - Object.keys(DIM).indexOf(b[0]));
  return [
    h("div", { class: "cols" },
      box(null, h("div", { class: "stat" }, h("span", { class: "stat__label", text: "زوار اليوم" }), h("span", { class: "stat__value", text: num(r.todayVisitors) }), h("span", { class: "stat__label", text: `${num(r.todayViews)} مشاهدة` }))),
      box(null, h("div", { class: "stat" }, h("span", { class: "stat__label", text: "زوار المدة" }), h("span", { class: "stat__value", text: num(sum) }), h("span", { class: "stat__label", text: `${num(views)} مشاهدة` }))),
      box(null, h("div", { class: "stat" }, h("span", { class: "stat__label", text: "كل الزوار" }), h("span", { class: "stat__value", text: num(r.total) }), h("span", { class: "stat__label", text: `التفاصيل من ${r.statsSince || "—"}` })))),
    days.length > 1 ? box("الزوار كل يوم", h("div", { class: "chart" }, plot, h("div", { class: "chart__axis" }, h("span", { text: days[0].day }), h("span", { text: days[days.length - 1].day })))) : null,
    h("div", { class: "cols" }, dims.map(([k, rows]) => {
      const top = rows.slice(0, 8), all = rows.reduce((a, x) => a + x[1], 0) || 1;
      return box(DIM[k], h("div", { class: "meters" }, top.map(([val, n]) => h("div", { class: "meter-row" }, h("span", { class: "ltr", text: val }), h("b", { text: `${n} · ${Math.round((n / all) * 100)}%` }),
        h("span", { class: "meter-row__bar", "aria-hidden": "true" }, h("span", { vars: { "--v": `${(n / top[0][1]) * 100}%` } }))))));
    })),
    days.length ? h("details", { class: "row" }, h("summary", { class: "row__head" }, h("span", { class: "row__title", text: "الأرقام كجدول" })),
      h("div", { class: "row__body table-wrap", tabindex: "0", role: "region", "aria-label": "جدول" }, h("table", { class: "table" }, h("thead", {}, h("tr", {}, h("th", { text: "اليوم" }), h("th", { class: "num", text: "زوار" }), h("th", { class: "num", text: "مشاهدات" }))),
        h("tbody", {}, [...days].reverse().map((d) => h("tr", {}, h("td", { class: "ltr", text: d.day }), h("td", { class: "num", text: d.visitors }), h("td", { class: "num", text: d.views }))))))) : null,
  ];
}

/* ===== Start ===== */

/** Login page: the wrong-password note and the lock countdown. */
function gate() {
  const b = document.body;
  const wrong = new URLSearchParams(location.search).get("wrong");
  const w = $("[data-wrong]");
  if (wrong && w) { w.hidden = false; w.textContent = `كلمة السر غلط (${wrong} من 3). بعد 3 مرات ينقفل الدخول 15 دقيقة.`; }
  const t = $("[data-tries]"), m = $("[data-minutes]");
  if (t) t.textContent = b.dataset.tries || "3";
  if (m) m.textContent = b.dataset.minutes || "15";
}

async function start() {
  try { await load(); } catch (e) {
    document.body.append(h("p", { class: "notice", text: "ما قدرت أحمّل بيانات لوحة التحكم. حدّث الصفحة، ولو تكررت شيّك على الـ Worker في Cloudflare." }));
    return;
  }
  shell();
  S.tab = tabFromHash();
  render();
}

if (document.body.dataset.state === "in") start(); else gate();
