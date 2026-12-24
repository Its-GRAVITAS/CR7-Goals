/* =====================================================================
   Schema.js: what every part of the site data looks like. The admin
   page builds its forms from these lists, and the Worker uses the same
   lists to check the data before saving it. Shared by both.
   ===================================================================== */

/* ===== Field kinds =====
   text      one line            i18n      one line in English and Arabic
   long      paragraph (en+ar)   url       https:// or /path
   image     image path or upload  video   YouTube link or id
   number    number              bool      on / off
   color     colour              select    one of opts
   date      YYYY-MM-DD          years     list of years
   lines     list of texts, one per line
   list      list of items with their own fields (drag to reorder)       */

const f = (k, t, label, more = {}) => ({ k, t, label, ...more });

const HEAD = [
  f("nav", "i18n", "اسم الرابط في القائمة العلوية", { max: 24, help: "اتركه فاضي إذا ما تبي القسم يظهر في القائمة" }),
  f("eyebrow", "i18n", "العنوان الصغير فوق العنوان", { max: 32 }),
  f("title", "i18n", "العنوان", { req: true, max: 60, help: "تقدر تكتب {total} {left} {por} {nas} {clubs} {pct} {asof} {titles}، و{left~goal} لكلمة هدف/أهداف، و{left~goalCount} للعدد مع كلمته" }),
  f("lead", "long", "الوصف تحت العنوان", { max: 180 }),
];

export const SECTION_TYPES = {
  hero: {
    label: "الواجهة (العداد والصورة)",
    fields: [
      f("nav", "i18n", "اسم الرابط في القائمة العلوية", { max: 24 }),
      f("kicker", "i18n", "السطر الأول", { req: true, max: 28, help: "النص بين ** ** يطلع باهت" }),
      f("word", "i18n", "السطر الأخير", { req: true, max: 16 }),
      f("progressLabel", "i18n", "نص شريط الطريق للألف", { req: true, max: 28 }),
      f("image.src", "image", "صورة الواجهة", { req: true }),
      f("image.small", "image", "نسخة أصغر للجوال (عرض 640)", { help: "تنعمل لحالها لما ترفع صورة الواجهة. إذا غيّرت الصورة بطريقة ثانية تنمسح عشان ما تطلع صورة قديمة بالجوال" }),
      f("image.width", "number", "عرض الصورة الأصلي (px)", { min: 1, max: 6000 }),
      f("image.height", "number", "طول الصورة الأصلي (px)", { min: 1, max: 6000 }),
      f("image.alt", "i18n", "وصف الصورة لقارئ الشاشة ومحركات البحث", { req: true }),
      f("cta.show", "bool", "إظهار زر التنبيهات"),
      f("cta.href", "url", "رابط زر التنبيهات (بوت تيليجرام)"),
      f("cta.title", "i18n", "عنوان الزر", { max: 40 }),
      f("cta.text", "i18n", "السطر الصغير في الزر", { max: 60 }),
    ],
  },
  road: {
    label: "الطريق إلى الألف",
    fields: [...HEAD, f("pin", "i18n", "النص تحت الرقم فوق الشريط", { max: 24 }), f("meterLabel", "i18n", "وصف الشريط لقارئ الشاشة")],
    items: { label: "المربعات", fields: [f("value", "text", "الرقم", { req: true, max: 16, help: "{por} {clubs} {left} {nas} {total}" }), f("label", "i18n", "الوصف", { req: true, max: 36 })] },
  },
  fixtures: {
    label: "المباريات القادمة",
    fields: [...HEAD, f("note", "i18n", "ملاحظة تحت القائمة", { max: 100 }), f("empty", "long", "النص إذا ما فيه مباريات", { max: 140 })],
    auto: "المباريات تجي تلقائي من ESPN. المباريات اليدوية تنضاف من تبويب «الأهداف والمباريات».",
  },
  carousel: {
    label: "شريط بطاقات",
    fields: [...HEAD, f("badge", "i18n", "الشارة على البطاقة", { max: 16 }), f("impactLabel", "i18n", "عنوان النص في البطاقة", { max: 16 }), f("count", "number", "عدد البطاقات (آخر الأهداف)", { min: 1, max: 30 })],
    kinds: {
      iconic: { label: "الأهداف الأسطورية", fields: [
        f("video", "video", "فيديو يوتيوب", { req: true }), f("start", "number", "الثانية اللي يبدأ منها الهدف", { min: 0, max: 36000 }),
        f("outside", "bool", "يفتح في يوتيوب مباشرة", { help: "فعّله إذا صاحب الفيديو يمنع تشغيله داخل المواقع" }),
        f("year", "text", "السنة", { req: true, max: 9 }), f("title", "i18n", "اسم الهدف", { req: true, max: 40 }), f("match", "i18n", "المباراة والنتيجة", { max: 40 }),
        f("meta", "i18n", "البطولة والتاريخ والمكان", { max: 70 }), f("impact", "long", "أثر الهدف", { max: 160 }),
      ] },
      latest: { label: "آخر الأهداف", fields: [
        f("n", "number", "رقم الهدف", { req: true, min: 1, max: 3000 }), f("date", "date", "التاريخ", { req: true }),
        f("team", "select", "الفريق", { opts: [["nas", "النصر"], ["por", "البرتغال"]] }), f("opp", "i18n", "الخصم", { req: true, max: 30 }),
        f("home", "select", "الملعب", { opts: [[1, "على أرضه"], [0, "خارج أرضه"], [2, "محايد"]] }),
        f("us", "number", "أهداف فريقه", { min: 0, max: 30 }), f("them", "number", "أهداف الخصم", { min: 0, max: 30 }),
        f("minute", "number", "الدقيقة", { min: 1, max: 130 }), f("how", "select", "طريقة الهدف", { opts: [["rf", "القدم اليمنى"], ["lf", "القدم اليسرى"], ["hd", "رأسية"], ["pen", "ركلة جزاء"], ["fk", "ركلة حرة"], ["", "غير محدد"]] }),
        f("league", "text", "رمز البطولة (مثل ksa.1)"), f("assist", "i18n", "صانع الهدف", { max: 30 }),
        f("video", "video", "فيديو الهدف"), f("start", "number", "الثانية اللي يبدأ منها الهدف", { min: 0, max: 36000 }),
        f("outside", "bool", "يفتح في يوتيوب مباشرة", { help: "فعّله إذا صاحب الفيديو يمنع تشغيله داخل المواقع" }),
      ] },
      trophies: { label: "البطولات", fields: [
        f("id", "id", "المعرّف (إنجليزي بدون مسافات)", { req: true }), f("name", "i18n", "اسم البطولة", { req: true, max: 32 }),
        f("count", "number", "عدد الألقاب", { req: true, min: 0, max: 99 }), f("noun", "select", "الكلمة بعد العدد", { opts: [["", "لقب"], ["award", "جائزة"]] }), f("years", "years", "السنوات"),
        f("blurb", "long", "الوصف", { max: 160 }), f("image.src", "image", "صورة (اختياري)"), f("image.credit", "text", "حقوق الصورة"),
        f("image.creditUrl", "url", "رابط حقوق الصورة"), f("emblem", "select", "الشعار إذا ما فيه صورة", { opts: [["cup", "كأس"], ["ball", "كرة"]] }),
        f("color1", "color", "لون الخلفية ١"), f("color2", "color", "لون الخلفية ٢"),
      ] },
    },
  },
  teams: {
    label: "الأهداف حسب الفريق",
    fields: [...HEAD],
    items: { label: "الفرق", fields: [
      f("id", "id", "المعرّف (إنجليزي بدون مسافات)", { req: true }), f("name", "i18n", "اسم الفريق", { req: true, max: 28 }), f("years", "i18n", "السنوات", { max: 36 }),
      f("goals", "number", "الأهداف", { min: 0, max: 2000, help: "يدوي، إلا إذا اخترت تحديث تلقائي" }),
      f("auto", "select", "تحديث تلقائي", { opts: [["", "لا (رقم ثابت)"], ["por", "أهداف البرتغال"], ["nas", "أهداف النصر"]] }),
      f("color1", "color", "اللون ١"), f("color2", "color", "اللون ٢"), f("ink", "color", "لون النص"), f("stripes", "bool", "خطوط عمودية"),
    ] },
  },
  results: {
    label: "آخر هدف والنتائج",
    fields: [...HEAD, f("note", "i18n", "ملاحظة تحت القائمة", { max: 100 }), f("empty", "long", "النص إذا ما فيه نتائج", { max: 140 }), f("count", "number", "عدد النتائج", { min: 1, max: 10 }),
      f("auto.titleVs", "i18n", "العنوان التلقائي (أمام فريق)", { help: "{goals} {came} {opp}" }), f("auto.titleDerby", "i18n", "العنوان التلقائي (ديربي)", { help: "{goals} {came} {derby}" }),
      f("auto.win", "i18n", "الوصف عند الفوز", { help: "{me} {opp} {score} {league} {date}" }), f("auto.loss", "i18n", "الوصف عند الخسارة"), f("auto.draw", "i18n", "الوصف عند التعادل"),
      f("auto.scoredOne", "i18n", "نهاية الوصف (هدف واحد)"), f("auto.scoredTwo", "i18n", "نهاية الوصف (هدفين)"), f("auto.scoredMany", "i18n", "نهاية الوصف (أكثر)", { help: "{n}" })],
  },
  faq: {
    label: "الأسئلة الشائعة",
    fields: [...HEAD],
    items: { label: "الأسئلة", fields: [f("q", "i18n", "السؤال", { req: true, max: 90 }), f("a", "long", "الجواب", { req: true, max: 420, help: "**كلمة** للخط العريض، و[نص](https://...) للروابط" })] },
  },
};

/** Names of the alerts the automation raises (admin page and Telegram). */
export const ALERT_KINDS = {
  conflict: "اختلاف المصادر", check: "فحص الأرقام", verify: "المصدر الثاني", links: "رابط أو فيديو خربان", goals: "عدّ الأهداف",
  matches: "قوائم المباريات (ESPN)", source2: "مصدر Highlightly", pins: "رقم مثبّت يدوي", names: "اسم عربي ناقص",
};

/** Fields of a section's items, by its type (and kind for carousels). */
export function itemSchema(sec) {
  const T = SECTION_TYPES[sec?.type];
  if (!T) return null;
  if (sec.type === "carousel") return T.kinds[sec.kind] || null;
  return T.items || null;
}

/** The global parts of the page, each with its fields. */
export const PARTS = {
  header: { label: "الهيدر", fields: [f("langLabel", "i18n", "زر اللغة", { req: true }), f("menu", "i18n", "زر القائمة (الجوال)", { req: true }), f("skip", "i18n", "رابط التخطي لقارئ الشاشة", { req: true })] },
  banner: { label: "الإعلان أعلى الموقع", fields: [f("on", "bool", "ظاهر"), f("text", "long", "النص", { help: "يقبل **عريض** و[رابط](https://...)" })] },
  footer: {
    label: "الفوتر",
    fields: [
      f("disclaimer", "long", "السطر الأول", { req: true }), f("showVisits", "bool", "إظهار عداد الزوار"),
      f("visits", "i18n", "صيغة عداد الزوار", { help: "{today} {all} {all~visitor}" }), f("sourcesTitle", "i18n", "عنوان المصادر"),
      f("creditLabel", "i18n", "«صُنع بواسطة»"), f("creditName", "text", "الاسم"),
      f("sources", "list", "المصادر", { fields: [f("label", "i18n", "النص", { req: true }), f("href", "url", "الرابط", { req: true })] }),
      f("links", "list", "روابط التواصل", { fields: [f("label", "i18n", "النص", { req: true }), f("href", "url", "الرابط", { req: true }), f("icon", "select", "الأيقونة", { opts: [["x", "X"], ["telegram", "تيليجرام"], ["whatsapp", "واتساب"], ["globe", "موقع"]] })] }),
    ],
  },
  privacy: {
    label: "صفحة الخصوصية",
    help: "الصفحة على /privacy و/ar/privacy ورابطها في الفوتر.",
    fields: [
      f("link", "i18n", "نص الرابط في الفوتر", { req: true, max: 24 }), f("title", "i18n", "العنوان", { req: true, max: 60 }), f("description", "long", "الوصف في جوجل", { max: 200 }), f("updated", "date", "تاريخ آخر تعديل"),
      f("items", "list", "الفقرات", { fields: [f("title", "i18n", "العنوان", { req: true, max: 60 }), f("text", "long", "النص", { req: true, max: 900 })] }),
    ],
  },
  notFound: { label: "صفحة 404", fields: [f("title", "i18n", "عنوان التبويب", { req: true }), f("code", "text", "الرقم الكبير"), f("text", "i18n", "النص", { req: true }), f("home", "i18n", "زر الرجوع", { req: true })] },
  site: {
    label: "معلومات الموقع",
    fields: [
      f("name", "i18n", "اسم الموقع", { req: true }), f("origin", "url", "عنوان الموقع الأساسي", { req: true, help: "تأشر عليه روابط canonical وhreflang" }),
      f("logo.text", "text", "الشعار (الجزء الأبيض)"), f("logo.accent", "text", "الشعار (الجزء الأحمر)"), f("themeColor", "color", "لون شريط المتصفح في الجوال"),
      f("icons.favicon", "image", "أيقونة المتصفح (ico)"), f("icons.svg", "image", "أيقونة المتصفح (svg)"), f("icons.apple", "image", "أيقونة آيفون"),
      f("icons.icon192", "image", "أيقونة التطبيق 192"), f("icons.icon512", "image", "أيقونة التطبيق 512"),
    ],
  },
  seo: {
    label: "محركات البحث والمشاركة",
    fields: [
      f("title", "i18n", "عنوان الصفحة في جوجل", { req: true, max: 120, help: "{total} يتحدث تلقائي. الأفضل أقل من 60 حرف" }),
      f("description", "long", "الوصف في جوجل", { req: true, max: 320, help: "الأفضل بين 120 و160 حرف" }),
      f("h1", "i18n", "العنوان الرئيسي (h1) فوق العداد", { req: true }),
      f("shareImage", "image", "صورة المشاركة (1200×630)", { req: true, help: "الصورة الأصلية فيها عدد الأهداف وتتغير لحالها مع كل هدف. إذا رفعت صورة ثانية تطلع صورتك ثابتة" }), f("shareImageAlt", "i18n", "وصف صورة المشاركة"),
      f("alternateNames", "lines", "أسماء ثانية للموقع (اسم في كل سطر)"), f("person.alternateNames", "lines", "أسماء رونالدو (اسم في كل سطر)"), f("person.sameAs", "lines", "صفحات رونالدو الرسمية والموسوعية (رابط في كل سطر)", { urls: true }),
      f("twitter", "text", "حساب تويتر (@...)"), f("verify.google", "text", "كود تأكيد Google Search Console"), f("verify.bing", "text", "كود تأكيد Bing Webmaster"),
    ],
  },
  facts: {
    label: "الأرقام الافتراضية",
    fields: [f("total", "number", "المجموع", { min: 0, max: 3000 }), f("por", "number", "البرتغال", { min: 0, max: 3000 }), f("nas", "number", "النصر", { min: 0, max: 3000 }), f("asof", "date", "حتى تاريخ"), f("titles", "number", "عدد البطولات ({titles} في النصوص)", { min: 0, max: 200 }), f("source", "text", "المصدر")],
    help: "الأهداف هنا تُستخدم فقط إذا ما وصلت الأرقام الحية، والحية تتعدل من تبويب «الأتمتة». عدد البطولات يظهر على الموقع من هنا على طول.",
  },
};

/* ===== Reading and writing nested values ("image.src") ===== */

export const getPath = (o, p) => p.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
export function setPath(o, p, v) {
  const ks = p.split(".");
  let cur = o;
  ks.slice(0, -1).forEach((k) => { if (cur[k] == null || typeof cur[k] !== "object") cur[k] = {}; cur = cur[k]; });
  cur[ks[ks.length - 1]] = v;
}

/* ===== Merge: stored edits over the defaults ===== */

const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

/** Deep merge where the edited value wins. Arrays are replaced whole. */
function merge(base, over) {
  if (!isObj(base) || !isObj(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = merge(base[k], v);
  return out;
}

/**
 * The site as shown: the admin's saved copy over Site.json. Sections keep the
 * saved order; a section that exists only in Site.json (added later) is appended.
 */
export function mergeSite(defaults, stored) {
  if (!isObj(stored)) return structuredClone(defaults);
  const out = merge(defaults, stored);
  const byId = new Map((defaults.sections || []).map((s) => [s.id, s]));
  const saved = Array.isArray(stored.sections) ? stored.sections : [];
  out.sections = [...saved.map((s) => (byId.has(s.id) ? merge(byId.get(s.id), s) : s)), ...(defaults.sections || []).filter((s) => !saved.some((x) => x.id === s.id))];
  return out;
}

/* ===== Site.json updates under a published copy =====
   A published copy holds every text, not only the ones the admin changed. So it is
   compared with the Site.json it was made from (base): what is still the same follows
   today's Site.json, and what the admin changed stays as published.                 */

const same = (a, b) => {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (!isObj(a) || !isObj(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => k in b && same(a[k], b[k]));
};
/** What tells list items apart: id, goal number, or their English title, question or label. */
const keyOf = (it) => (isObj(it) ? it.id ?? it.n ?? it.title?.en ?? it.q?.en ?? it.label?.en ?? it.href : undefined);
/** Items by key, or null when the list can't be matched item by item (plain values, or two alike). */
const byKey = (list) => {
  const m = new Map(list.map((it) => [keyOf(it), it]));
  return m.size === list.length && !m.has(undefined) ? m : null;
};

function mergeList(base, stored, now) {
  const b = byKey(base), s = byKey(stored), n = byKey(now);
  if (!b || !s || !n) return stored;
  const keys = [...s.keys()].filter((k) => n.has(k) || !b.has(k) || !same(b.get(k), s.get(k))); // gone from Site.json and never edited: gone here too
  const order = (m) => [...m.keys()].filter((k) => b.has(k) && s.has(k));
  const moved = !same(order(b), order(s));
  // new in Site.json: placed after the item it follows there (an item the admin deleted stays deleted)
  const list = [...n.keys()];
  list.forEach((k, i) => {
    if (keys.includes(k) || b.has(k)) return;
    const prev = list.slice(0, i).reverse().find((x) => keys.includes(x));
    keys.splice(prev === undefined ? 0 : keys.indexOf(prev) + 1, 0, k);
  });
  if (!moved) { // the admin didn't reorder: Site.json's order, with the admin's own items where they were
    const inFile = list.filter((k) => keys.includes(k));
    let i = 0;
    keys.forEach((k, j) => { if (n.has(k)) keys[j] = inFile[i++]; });
  }
  return keys.map((k) => (n.has(k) && s.has(k) ? merge3(b.get(k), s.get(k), n.get(k)) : s.has(k) ? s.get(k) : n.get(k)));
}

function merge3(base, stored, now) {
  if (stored === undefined || same(base, stored)) return now;
  if (isObj(stored) && isObj(now)) {
    const out = { ...now };
    for (const k of Object.keys(stored)) out[k] = k in now || !isObj(base) || !same(base[k], stored[k]) ? merge3(isObj(base) ? base[k] : undefined, stored[k], now[k]) : undefined;
    for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
    return out;
  }
  if (Array.isArray(base) && Array.isArray(stored) && Array.isArray(now)) return mergeList(base, stored, now);
  return stored;
}

/** Today's Site.json (now) under a published copy (stored) that was made from an older one (base). */
export function mergeOver(base, stored, now) {
  if (!isObj(stored)) return structuredClone(now);
  const { sections, ...rest } = stored;
  const { sections: bs, ...b } = base, { sections: ns, ...n } = now;
  const out = merge3(b, rest, n);
  out.sections = Array.isArray(sections) ? mergeList(bs || [], sections, ns || []) : ns;
  return structuredClone(out);
}

/* ===== Checks before saving ===== */

const RX = {
  url: /^(https:\/\/[^\s<>"]+|\/(?!\/)[^\s<>"]*|#[\w-]*)$/i,
  image: /^(https:\/\/[^\s<>"]+|\/(?!\/)[^\s<>"]*)$/i,
  color: /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\))$/i,
  date: /^\d{4}-\d{2}-\d{2}$/,
  id: /^[a-z0-9][a-z0-9-]{0,40}$/,
  video: /^[\w-]{11}$/,
};

/** YouTube id from a watch, youtu.be, shorts or embed link, or a bare id. */
export function ytId(u) {
  const s = String(u || "").trim();
  if (RX.video.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live|v)\/)([\w-]{11})/);
  return m ? m[1] : "";
}

/** Checks one field. Returns an Arabic message, or "" when the value is fine. */
export function checkField(field, v) {
  const empty = v == null || v === "" || (Array.isArray(v) && !v.length);
  if (field.t === "i18n" || field.t === "long") {
    const o = isObj(v) ? v : {};
    if (field.req && (!String(o.en || "").trim() || !String(o.ar || "").trim())) return "مطلوب باللغتين";
    if (field.max && (String(o.en || "").length > field.max || String(o.ar || "").length > field.max)) return `أطول من ${field.max} حرف`;
    return "";
  }
  if (empty) return field.req ? "مطلوب" : "";
  if (field.t === "number") {
    if (!Number.isFinite(+v)) return "لازم رقم";
    if (field.min != null && +v < field.min) return `أقل قيمة ${field.min}`;
    if (field.max != null && +v > field.max) return `أكبر قيمة ${field.max}`;
  }
  if (field.t === "url" && !RX.url.test(v)) return "رابط غير صحيح (لازم يبدأ بـ https:// أو /)";
  if (field.t === "image" && !RX.image.test(v)) return "مسار صورة غير صحيح";
  if (field.t === "color" && !RX.color.test(v)) return "لون غير صحيح (مثل #e01e2b)";
  if (field.t === "date" && !RX.date.test(v)) return "التاريخ بصيغة YYYY-MM-DD";
  if (field.t === "id" && !RX.id.test(v)) return "حروف إنجليزية صغيرة وأرقام وشرطة فقط";
  if (field.t === "video" && !ytId(v)) return "رابط يوتيوب غير صحيح";
  if (field.t === "years" && (!Array.isArray(v) || v.some((y) => !/^\d{4}$/.test(String(y))))) return "سنوات من 4 أرقام";
  if (field.t === "lines" && (!Array.isArray(v) || v.length > 40 || v.some((x) => typeof x !== "string" || x.length > 200 || (field.urls && !/^https:\/\//.test(x))))) return field.urls ? "رابط يبدأ بـ https:// في كل سطر" : "سطور قصيرة فقط";
  if (field.t === "select" && field.opts && !field.opts.some(([o]) => String(o) === String(v))) return "اختيار غير موجود";
  if (field.t === "text" && String(v).length > (field.max || 300)) return "النص طويل جداً";
  return "";
}

/** Checks a list of fields on one object. Pushes {path, msg} into errs. */
function checkFields(fields, obj, base, errs) {
  for (const fd of fields) {
    const v = getPath(obj, fd.k);
    if (fd.t === "list") {
      (Array.isArray(v) ? v : []).forEach((it, i) => checkFields(fd.fields, it, `${base}.${fd.k}[${i}]`, errs));
      continue;
    }
    const msg = checkField(fd, v);
    if (msg) errs.push({ path: `${base}.${fd.k}`, msg });
  }
}

/** Checks the whole site. Returns a list of problems (empty when it can be saved). */
export function validateSite(doc) {
  const errs = [];
  if (!isObj(doc)) return [{ path: "", msg: "البيانات مو بصيغة صحيحة" }];
  for (const [k, part] of Object.entries(PARTS)) checkFields(part.fields, doc[k] || {}, k, errs);
  const ids = new Set();
  (doc.sections || []).forEach((sec, i) => {
    const base = `sections[${i}]`;
    if (!SECTION_TYPES[sec.type]) { errs.push({ path: base, msg: "نوع قسم غير معروف" }); return; }
    if (!RX.id.test(sec.id || "")) errs.push({ path: `${base}.id`, msg: "معرّف القسم غير صحيح" });
    if (ids.has(sec.id)) errs.push({ path: `${base}.id`, msg: "معرّف مكرر" });
    ids.add(sec.id);
    checkFields(SECTION_TYPES[sec.type].fields, sec, base, errs);
    const items = itemSchema(sec);
    if (items) {
      const itemIds = new Set();
      (sec.items || []).forEach((it, j) => {
        checkFields(items.fields, it, `${base}.items[${j}]`, errs);
        if (it.id != null) { if (itemIds.has(it.id)) errs.push({ path: `${base}.items[${j}].id`, msg: "معرّف مكرر" }); itemIds.add(it.id); }
      });
    }
  });
  if (!(doc.sections || []).some((s) => s.visible !== false)) errs.push({ path: "sections", msg: "لازم يكون فيه قسم واحد ظاهر على الأقل" });
  // the names lists: every value is a short text, and the months and weekdays are complete
  for (const [k, v] of Object.entries(doc.dict?.teams || {})) if (typeof v !== "string" || v.length > 60) errs.push({ path: `dict.teams.${k}`, msg: "اسم غير صالح" });
  for (const [k, v] of Object.entries(doc.dict?.leagues || {})) if (!String(v?.en || "").trim() || !String(v?.ar || "").trim()) errs.push({ path: `dict.leagues.${k}`, msg: `اسم البطولة ${k} مطلوب باللغتين` });
  for (const [k, n] of [["months", 12], ["monthsShort", 12], ["weekdays", 7]]) for (const l of ["en", "ar"]) if (doc.dict?.[k] && doc.dict[k][l]?.length !== n) errs.push({ path: `dict.${k}.${l}`, msg: `لازم ${n} سطور` });
  const t = doc.theme?.tokens || {};
  for (const [k, v] of Object.entries(t)) if (!/^--[\w-]+$/.test(k) || !/^[^;{}<>\\]{1,200}$/.test(String(v))) errs.push({ path: `theme.tokens.${k}`, msg: "قيمة غير صالحة" });
  for (const [k, v] of Object.entries(doc.theme?.fonts || {})) if (v && !/^[\w \-]{1,60}$/.test(v)) errs.push({ path: `theme.fonts.${k}`, msg: "اسم خط غير صالح" });
  return errs;
}

/** Sum of the clubs whose goals don't update by themselves (for the "everything adds up" check). */
export function fixedClubs(doc) {
  const sec = (doc.sections || []).find((s) => s.type === "teams");
  if (!sec) return null;
  const auto = (sec.items || []).map((t) => t.auto).filter(Boolean);
  if (!auto.includes("por") || !auto.includes("nas")) return null;
  return (sec.items || []).filter((t) => !t.auto).reduce((a, t) => a + (Math.trunc(+t.goals) || 0), 0);
}
