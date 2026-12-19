// Serves the static site, a visitor counter at /api/visits, the live goal count at /api/goals,
// and the Telegram goal-alert bot (@CR7roadto1000Bot) at /api/telegram.
// A cron runs every minute: during Ronaldo's matches it reads ESPN's scoreboard, and when one of
// his goals has stood for 3 minutes (VAR) it raises the count and messages every subscriber.
import { DurableObject } from "cloudflare:workers";
import { ADMIN_PAGE } from "./AdminPage.js";

const RONALDO = "22774"; // ESPN athlete id
const TEAMS = { "817": "nas", "482": "por" }; // ESPN team ids: Al Nassr, Portugal
const START = { total: 989, por: 146, nas: 142, asof: "2026-12-12" }; // figures when the bot went live
const ESPN = "https://site.api.espn.com/apis/site/v2/sports/soccer";
const VAR_WAIT = 180e3; // a goal must stand this long before it counts
const BATCH = 25; // Telegram messages per alarm run (limit is ~30/s)
const HOOK_VERSION = "1";

export class Counter extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS hits (k TEXT PRIMARY KEY, n INTEGER NOT NULL)");
    // One row per visitor per day: a hash of day + IP + browser, so the raw IP is never stored.
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS seen (h TEXT PRIMARY KEY, day TEXT NOT NULL)");
    // Daily totals for the admin page: one row per day + kind (os, browser, country...) + value.
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS stats (day TEXT NOT NULL, dim TEXT NOT NULL, val TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, dim, val))");
  }
  bump(day, dim, val) {
    this.ctx.storage.sql.exec("INSERT INTO stats (day, dim, val, n) VALUES (?, ?, ?, 1) ON CONFLICT(day, dim, val) DO UPDATE SET n = n + 1", day, dim, String(val || "?").slice(0, 80));
  }
  // visitor: hash for this day, or null when the request should not count (bot, other site).
  // info: { page, dims: [[kind, value]...] } for a counted page view; skipped: reason a request was left out.
  visit(day, visitor, info, skipped) {
    const sql = this.ctx.storage.sql;
    let add = false;
    if (visitor) {
      sql.exec("DELETE FROM seen WHERE day < ?", day);
      add = sql.exec("INSERT INTO seen (h, day) VALUES (?, ?) ON CONFLICT(h) DO NOTHING RETURNING h", visitor, day).toArray().length > 0;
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

// ---------- text helpers ----------
const fmt = (n) => Number(n).toLocaleString("en");
const arNoun = (n) => { const r = n % 100; return n === 2 ? "هدفان" : r >= 3 && r <= 10 ? "أهداف" : r <= 2 ? "هدف" : "هدفاً"; };
const enNoun = (n) => (n === 1 ? "goal" : "goals");
const AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const dayText = (iso, ar) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${(ar ? AR_MONTHS : EN_MONTHS)[m - 1]} ${y}`; };
const riyadhDay = (t = Date.now()) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10);

// Default goal message; the admin page can change it. {placeholders} are filled in per goal.
const DEFAULT_TPL = {
  ar: "⚽️ الدون سجّـل!\n\nالهدف رقم {total} في مسيرته{match}\n\n🔥 باقي {left} {goals_word} على الألفية\n\n{link}",
  en: "⚽️ Ronaldo scores!\n\nCareer goal #{total}{match}\n\n🔥 {left} to go to 1,000\n\n{link}",
  car: "❌ الهدف انلغى\n\nالـ VAR ألغى هدف الدون{match}\n\nالعدد رجع {total}، وباقي {left} {goals_word} على الألفية\n\n{link}",
  cen: "❌ Goal ruled out\n\nRonaldo's goal was disallowed{match}\n\nBack to {total}, {left} to go to 1,000\n\n{link}",
};
const TPL_KEYS = ["ar", "en", "car", "cen"];
// The message sent when a goal that was already counted is taken back (VAR, or ESPN removes it).
function cancelText(g, ar, tpl) {
  const left = Math.max(0, 1000 - g.total);
  const k = ar ? "car" : "cen";
  return fillTpl((tpl && tpl[k]) || DEFAULT_TPL[k], {
    total: fmt(g.total), left: String(left), goals_word: ar ? arNoun(left) : enNoun(left),
    match: g.score ? `\n🆚 ${g.score}${g.minute ? " · " + g.minute : ""}` : "",
    score: g.score || "", minute: g.minute || "", link: ar ? "https://cr7-goals.com/ar" : "https://cr7-goals.com",
  });
}
// ---------- pre-match reminder (2 hours before each Al Nassr / Portugal match) ----------
const PRE_MATCH = 2 * 3600e3;
// Arabic team and competition names (same lists as Assets/JS/AppArabic.js).
const AR_TN = {hilal:'الهلال',nassr:'النصر',ittihad:'الاتحاد',ahli:'الأهلي',shabab:'الشباب',ettifaq:'الاتفاق',taawoun:'التعاون',taawon:'التعاون',fateh:'الفتح',fayha:'الفيحاء',khaleej:'الخليج',riyadh:'الرياض',okhdood:'الأخدود',akhdoud:'الأخدود',qadsiah:'القادسية',qadisiyah:'القادسية',kholood:'الخلود',hazem:'الحزم',hazm:'الحزم',damac:'ضمك',najma:'النجمة',neom:'نيوم',orobah:'العروبة',wehda:'الوحدة',raed:'الرائد',abha:'أبها',tai:'الطائي',wasl:'الوصل',gharafa:'الغرافة',sadd:'السد',duhail:'الدحيل',rayyan:'الريان',ain:'العين',sharjah:'الشارقة',shababalahli:'شباب الأهلي',wahda:'الوحدة',esteghlal:'استقلال طهران',persepolis:'بيرسبوليس',tractor:'تراكتور',sepahan:'سباهان',pakhtakor:'باختاكور',goa:'غوا',istiklol:'استقلول',portugal:'البرتغال',spain:'إسبانيا',france:'فرنسا',germany:'ألمانيا',italy:'إيطاليا',england:'إنجلترا',netherlands:'هولندا',belgium:'بلجيكا',croatia:'كرواتيا',denmark:'الدنمارك',poland:'بولندا',scotland:'اسكتلندا',ireland:'أيرلندا',republicofireland:'أيرلندا',hungary:'المجر',armenia:'أرمينيا',slovakia:'سلوفاكيا',slovenia:'سلوفينيا',sweden:'السويد',norway:'النرويج',switzerland:'سويسرا',austria:'النمسا',czechia:'التشيك',czechrepublic:'التشيك',turkey:'تركيا',turkiye:'تركيا',greece:'اليونان',serbia:'صربيا',georgia:'جورجيا',luxembourg:'لوكسمبورغ',iceland:'آيسلندا',finland:'فنلندا',wales:'ويلز',ukraine:'أوكرانيا',romania:'رومانيا',bosniaandherzegovina:'البوسنة والهرسك',liechtenstein:'ليختنشتاين',brazil:'البرازيل',argentina:'الأرجنتين',mexico:'المكسيك',usa:'أمريكا',unitedstates:'أمريكا',uruguay:'الأوروغواي',colombia:'كولومبيا',morocco:'المغرب',saudiarabia:'السعودية',japan:'اليابان',southkorea:'كوريا الجنوبية',ghana:'غانا',nigeria:'نيجيريا'};
const AR_LG = {'ksa.1':'دوري روشن السعودي','afc.champions':'دوري أبطال آسيا للنخبة','afc.cl':'دوري أبطال آسيا للنخبة','ksa.kings.cup':'كأس خادم الحرمين الشريفين','ksa.super_cup':'كأس السوبر السعودي','uefa.nations':'دوري الأمم الأوروبية','fifa.worldq.uefa':'تصفيات كأس العالم','fifa.world':'كأس العالم','uefa.euroq':'تصفيات كأس أمم أوروبا','uefa.euro':'كأس أمم أوروبا','fifa.friendly':'مباراة دولية ودية','club.friendly':'مباراة ودية'};
const LG_EN = { "ksa.1": "Saudi Pro League", "afc.champions": "AFC Champions League Elite", "ksa.kings.cup": "Saudi King's Cup", "ksa.super_cup": "Saudi Super Cup", "uefa.nations": "UEFA Nations League", "fifa.worldq.uefa": "World Cup qualifiers", "fifa.world": "FIFA World Cup", "uefa.euro": "UEFA Euro", "fifa.friendly": "International friendly", "club.friendly": "Club friendly" };
const arTeam = (o) => { const k = String(o || "").toLowerCase().normalize("NFD").replace(/[^a-z]/g, ""); return AR_TN[k] || AR_TN[k.replace(/^al/, "")] || o; };
function preMatchText(m, ar) {
  const me = m.team === "por" ? (ar ? "البرتغال" : "Portugal") : (ar ? "النصر" : "Al Nassr");
  const opp = ar ? arTeam(m.opp) : m.opp;
  const [h, a] = m.home === 0 ? [opp, me] : [me, opp];
  const t = new Date(Date.parse(m.date) + 3 * 3600e3);
  const hh = t.getUTCHours(), mm = String(t.getUTCMinutes()).padStart(2, "0"), h12 = hh % 12 || 12;
  const comp = ar ? (AR_LG[m.league] || m.leagueName || "") : (m.leagueName || "");
  return ar
    ? `⏰ باقي ساعتين على مباراة الدون!\n\n🆚 ${h} ضد ${a}${comp ? `\n🏆 ${comp}` : ""}\n🕗 الساعة ${h12}:${mm} ${hh < 12 ? "ص" : "م"} بتوقيت السعودية\n\nتابع العداد مباشر 👇\nhttps://cr7-goals.com/ar`
    : `⏰ Ronaldo plays in 2 hours!\n\n🆚 ${h} vs ${a}${comp ? `\n🏆 ${comp}` : ""}\n🕗 Kick-off ${h12}:${mm} ${hh < 12 ? "AM" : "PM"} (Saudi time)\n\nFollow the live count 👇\nhttps://cr7-goals.com`;
}
const fillTpl = (t, v) => t.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));

function alertText(g, ar, tpl) {
  const left = 1000 - g.total;
  const site = ar ? "https://cr7-goals.com/ar" : "https://cr7-goals.com";
  const line = g.score ? `\n🆚 ${g.score}${g.minute ? " · " + g.minute : ""}` : "";
  if (g.total === 1000) {
    return ar
      ? `🐐 الألفية!\n\nكريستيانو رونالدو سجّل الهدف رقم 1000 في مسيرته${line}\nأول لاعب في التاريخ يوصل للألف 👑\n\n${site}`
      : `🐐 1,000!\n\nCristiano Ronaldo has scored goal number 1,000${line}\nThe first player in history to get there 👑\n\n${site}`;
  }
  if (left > 0) {
    const t = (tpl && tpl[ar ? "ar" : "en"]) || DEFAULT_TPL[ar ? "ar" : "en"];
    return fillTpl(t, {
      total: fmt(g.total), left: String(left), goals_word: ar ? arNoun(left) : enNoun(left), match: line,
      score: g.score || "", minute: g.minute || "", link: site,
    });
  }
  const tail = left > 0
    ? (ar ? `🔥 باقي ${left} ${arNoun(left)} على الألفية` : `🔥 ${left} to go to 1,000`)
    : (ar ? "👑 ما زال يكتب التاريخ بعد الألف" : "👑 Still counting after 1,000");
  return ar
    ? `⚽️ الدون سجّـل!\n\nالهدف رقم ${fmt(g.total)} في مسيرته${line}\n\n${tail}\n\n${site}`
    : `⚽️ Ronaldo scores!\n\nCareer goal #${fmt(g.total)}${line}\n\n${tail}\n\n${site}`;
}

async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 48);
}

export class Goals extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS subs (chat INTEGER PRIMARY KEY, lang TEXT NOT NULL, since INTEGER NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS outbox (id INTEGER PRIMARY KEY AUTOINCREMENT, chat INTEGER NOT NULL, text TEXT NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS matches (event TEXT PRIMARY KEY, league TEXT NOT NULL, kickoff INTEGER NOT NULL, counted INTEGER NOT NULL DEFAULT 0, pending_n INTEGER, pending_since INTEGER, done INTEGER NOT NULL DEFAULT 0)");
    sql.exec("CREATE TABLE IF NOT EXISTS log (t INTEGER NOT NULL, msg TEXT NOT NULL)");
  }
  get sql() { return this.ctx.storage.sql; }
  kv(k, fallback = null) { const r = this.sql.exec("SELECT v FROM kv WHERE k = ?", k).toArray()[0]; return r ? JSON.parse(r.v) : fallback; }
  setKv(k, v) { this.sql.exec("INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", k, JSON.stringify(v)); }
  log(msg) {
    this.sql.exec("INSERT INTO log (t, msg) VALUES (?, ?)", Date.now(), String(msg).slice(0, 500));
    this.sql.exec("DELETE FROM log WHERE t < ?", Date.now() - 30 * 86400e3);
  }

  state() { return this.kv("state", START); }
  status() {
    const s = this.state();
    return { ...s, left: Math.max(0, 1000 - s.total), last: this.kv("last") };
  }

  // ---------- Telegram ----------
  async tg(method, body) {
    const token = this.env.Telegram_Bot_Token;
    if (!token) return { ok: false, description: "no token" };
    const r = await fetch(`${this.env.TG_BASE || "https://api.telegram.org"}/bot${token}/${method}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    });
    return r.json().catch(() => ({ ok: false, status: r.status }));
  }
  reply(chat, text) { return this.tg("sendMessage", { chat_id: chat, text, disable_web_page_preview: true }); }

  async ensureWebhook(origin) {
    if (!this.env.Telegram_Bot_Token || this.kv("hook") === HOOK_VERSION + origin) return;
    const res = await this.tg("setWebhook", {
      url: origin + "/api/telegram", secret_token: await sha("tg:" + this.env.Telegram_Bot_Token),
      allowed_updates: ["message"], drop_pending_updates: false,
    });
    if (res.ok) {
      this.setKv("hook", HOOK_VERSION + origin);
      await this.tg("setMyCommands", { commands: [
        { command: "start", description: "تفعيل تنبيهات الأهداف · Turn on goal alerts" },
        { command: "status", description: "كم سجّل الدون؟ · Current count" },
        { command: "stop", description: "إيقاف التنبيهات · Stop alerts" },
      ] });
    }
    this.log("setWebhook " + JSON.stringify(res));
  }

  // Goal message templates and the wait before a goal counts, set from the admin page.
  settings() {
    const st = this.kv("settings", {});
    return {
      delaySec: Number.isFinite(st.delaySec) ? st.delaySec : VAR_WAIT / 1000,
      tpl: Object.fromEntries(TPL_KEYS.map((k) => [k, st.tpl?.[k] || null])),
      paused: !!st.paused,
    };
  }
  saveSettings(next) {
    const cur = this.kv("settings", {});
    const out = { ...cur };
    if (next.delaySec != null) out.delaySec = Math.max(0, Math.min(900, Math.round(+next.delaySec)));
    if (next.tpl) {
      out.tpl = { ...(cur.tpl || {}) };
      for (const l of TPL_KEYS) if (l in next.tpl) {
        const t = String(next.tpl[l] || "").replace(/\r/g, "").slice(0, 1500);
        out.tpl[l] = t.trim() && t !== DEFAULT_TPL[l] ? t : null;
      }
    }
    this.setKv("settings", out);
    this.log(`settings: wait ${out.delaySec ?? VAR_WAIT / 1000}s, custom goal ar ${!!out.tpl?.ar} en ${!!out.tpl?.en}, cancel ar ${!!out.tpl?.car} en ${!!out.tpl?.cen}`);
    return this.settings();
  }
  varWait() { return +this.env.VAR_WAIT_MS || this.settings().delaySec * 1000; }
  // A sample goal message to each admin, with the given (unsaved) templates.
  async sendTestAlert(tpl, kind) {
    const s = this.state();
    const cancel = kind === "cancel";
    const sample = cancel ? { total: s.total, score: "Al Nassr 1–1 Test FC", minute: "67'" } : { total: s.total + 1, score: "Al Nassr 2–1 Test FC", minute: "67'" };
    const saved = this.settings().tpl;
    const t = Object.fromEntries(TPL_KEYS.map((k) => [k, tpl?.[k] || saved[k]]));
    const make = cancel ? cancelText : alertText;
    const ids = String(this.env.ADMIN_IDS || "").split(",").map((x) => x.trim()).filter(Boolean);
    for (const id of ids) {
      await this.reply(id, "🧪 تجربة (توصل لك أنت بس)\n\n" + make(sample, true, t)).catch(() => null);
      await this.reply(id, "🧪 Test (only you get this)\n\n" + make(sample, false, t)).catch(() => null);
    }
    return { sent: ids.length };
  }

  adminInfo() {
    const subs = this.sql.exec("SELECT lang, COUNT(*) AS n FROM subs GROUP BY lang").toArray();
    return {
      goals: this.status(),
      subscribers: subs.reduce((a, r) => a + r.n, 0),
      subsByLang: Object.fromEntries(subs.map((r) => [r.lang, r.n])),
      queued: this.sql.exec("SELECT COUNT(*) AS n FROM outbox").one().n,
      next: this.sql.exec("SELECT event, league, kickoff, counted FROM matches WHERE done = 0 ORDER BY kickoff LIMIT 5").toArray(),
      settings: { ...this.settings(), defaults: DEFAULT_TPL, defaultDelaySec: VAR_WAIT / 1000 },
      scheduleAt: this.kv("schedule")?.at || null,
      banner: this.kv("banner", { on: false, ar: "", en: "" }),
      showVisits: this.kv("showVisits", true) !== false,
      clips: this.kv("clips", {}),
      manual: this.kv("manual", []),
      log: this.sql.exec("SELECT t, msg FROM log ORDER BY t DESC LIMIT 30").toArray(),
      matches: this.matchesData(),
    };
  }

  // Admin login lock: 3 wrong passwords from one IP lock it out for LOCK_MIN minutes.
  loginLocked(ip) {
    const r = this.kv("lock:" + ip);
    return r && r.until > Date.now() ? r.until : 0;
  }
  async loginFail(ip) {
    const r = this.kv("lock:" + ip) || { n: 0, until: 0 };
    if (r.until && r.until <= Date.now()) { r.n = 0; r.until = 0; }
    r.n += 1;
    if (r.n >= LOGIN_TRIES) {
      r.until = Date.now() + LOCK_MIN * 60000;
      this.log(`admin login locked for ${LOCK_MIN} min after ${r.n} wrong passwords`);
      const ids = String(this.env.ADMIN_IDS || "").split(",").map((x) => x.trim()).filter(Boolean);
      for (const id of ids) await this.reply(id, `🔒 لوحة الأدمن: ${r.n} محاولات دخول بكلمة سر غلط، انقفل الدخول من هذا الجهاز ${LOCK_MIN} دقيقة.`).catch(() => null);
    }
    this.setKv("lock:" + ip, r);
    return r.until > Date.now() ? r.until : 0;
  }
  loginOk(ip) { this.sql.exec("DELETE FROM kv WHERE k = ?", "lock:" + ip); }
  isAdmin(chat) {
    return String(this.env.ADMIN_IDS || "").split(",").map((s) => s.trim()).filter(Boolean).includes(String(chat));
  }

  async onUpdate(u) {
    const m = u.message;
    if (!m || !m.chat || m.chat.type !== "private" || typeof m.text !== "string") return;
    const chat = m.chat.id;
    const [cmd0, ...args] = m.text.trim().split(/\s+/);
    const cmd = cmd0.toLowerCase().replace(/@.*$/, "");
    const sub = this.sql.exec("SELECT lang FROM subs WHERE chat = ?", chat).toArray()[0];
    const ar = sub ? sub.lang === "ar" : !/^en/i.test(m.from?.language_code || "");
    const s = this.status();
    const now = ar
      ? `حالياً: ${fmt(s.total)} هدف${s.left ? `، باقي ${s.left} ${arNoun(s.left)} على الألفية` : ""}.`
      : `Right now: ${fmt(s.total)} goals${s.left ? `, ${s.left} to go to 1,000` : ""}.`;

    if (cmd === "/start") {
      const lang = ar ? "ar" : "en";
      this.sql.exec("INSERT INTO subs (chat, lang, since) VALUES (?, ?, ?) ON CONFLICT(chat) DO NOTHING", chat, lang, Date.now());
      return this.reply(chat, ar
        ? `أهلاً 👋 تم تفعيل التنبيهات ✅\nكل ما سجّل الدون بيوصلك تنبيه هنا.\n\n${now}\n\nللإيقاف أرسل /stop\nFor English send /english`
        : `Hi 👋 Alerts are on ✅\nYou'll get a message here every time Ronaldo scores.\n\n${now}\n\nTo stop, send /stop\nللعربية أرسل /arabic`);
    }
    if (cmd === "/english" || cmd === "/arabic") {
      const lang = cmd === "/arabic" ? "ar" : "en";
      this.sql.exec("INSERT INTO subs (chat, lang, since) VALUES (?, ?, ?) ON CONFLICT(chat) DO UPDATE SET lang = excluded.lang", chat, lang, Date.now());
      return this.reply(chat, lang === "ar" ? "تمام، التنبيهات بالعربي ✅" : "Done, alerts will be in English ✅");
    }
    if (cmd === "/stop") {
      this.sql.exec("DELETE FROM subs WHERE chat = ?", chat);
      return this.reply(chat, ar ? "تم إيقاف التنبيهات. ترجّع متى ما بغيت بـ /start" : "Alerts are off. Send /start any time to turn them back on.");
    }
    if (cmd === "/status") return this.reply(chat, now);
    if (cmd === "/id") return this.reply(chat, String(chat));

    if (this.isAdmin(chat)) {
      if (cmd === "/stats") {
        const n = this.sql.exec("SELECT COUNT(*) AS n FROM subs").one().n;
        const q = this.sql.exec("SELECT COUNT(*) AS n FROM outbox").one().n;
        const live = this.sql.exec("SELECT event, league, kickoff, counted FROM matches WHERE done = 0 ORDER BY kickoff LIMIT 3").toArray()
          .map((x) => `${x.league} ${x.event} ${new Date(x.kickoff).toISOString().slice(0, 16)}Z counted=${x.counted}`).join("\n");
        const logs = this.sql.exec("SELECT t, msg FROM log ORDER BY t DESC LIMIT 5").toArray()
          .map((x) => new Date(x.t).toISOString().slice(5, 16) + " " + x.msg).join("\n");
        return this.reply(chat, `Subscribers: ${n}\nQueued: ${q}\nTotal: ${s.total} (por ${s.por}, nas ${s.nas})\n\nNext:\n${live || "-"}\n\nLog:\n${logs || "-"}`);
      }
      if (cmd === "/test") return this.reply(chat, alertText({ total: s.total + 1, score: "Al Nassr 1–0 Test FC", minute: "58'" }, ar, this.settings().tpl));
      if (cmd === "/delay" && /^\d+(\.\d+)?$/.test(args[0] || "")) {
        const st = this.saveSettings({ delaySec: +args[0] * 60 });
        return this.reply(chat, `⏱ ${st.delaySec / 60} min wait before a goal is sent`);
      }
      if (cmd === "/goal") {
        const team = ["por", "nas"].includes(args[0]) ? args.shift() : "nas";
        this.addGoal({ team, score: args.join(" "), minute: "" }, false);
        return this.reply(chat, `✅ ${this.state().total} — sending to subscribers`);
      }
      if (cmd === "/undo") return this.reply(chat, `↩️ ${this.undoGoal(args[0]).total} (no message sent)`);
      if (cmd === "/asof" && /^\d{4}-\d{2}-\d{2}$/.test(args[0] || "")) {
        const st = this.state(); st.asof = args[0]; this.setKv("state", st);
        const last = this.kv("last");
        if (last && last.total > st.total) this.sql.exec("DELETE FROM kv WHERE k = 'last'");
        return this.reply(chat, `✔️ figures as of ${st.asof} (no message sent)`);
      }
      if (cmd === "/set" && /^\d+$/.test(args[0] || "")) {
        const st = this.state(); const d = +args[0] - st.total;
        st.total = +args[0]; st.nas = Math.max(0, st.nas + d); this.setKv("state", st);
        return this.reply(chat, `✔️ total ${st.total}, Al Nassr ${st.nas}, Portugal ${st.por} (no message sent)`);
      }
    }
    return this.reply(chat, ar ? `${now}\n\n/start تفعيل · /stop إيقاف` : `${now}\n\n/start on · /stop off`);
  }

  // Puts back the count, the "as of" date and the latest goal as they were before the last goal.
  undoGoal(teamArg) {
    const prev = this.kv("prev");
    if (prev && prev.state && prev.state.total === this.state().total - 1) {
      this.setKv("state", prev.state);
      if (prev.last) this.setKv("last", prev.last); else this.sql.exec("DELETE FROM kv WHERE k = 'last'");
      this.sql.exec("DELETE FROM kv WHERE k = 'prev'");
      this.log(`undo -> ${prev.state.total}`);
      return prev.state;
    }
    const st = this.state(); const team = ["por", "nas"].includes(teamArg) ? teamArg : "nas";
    st.total -= 1; if (st[team] > 0) st[team] -= 1; this.setKv("state", st);
    this.log(`undo -> ${st.total}`);
    return st;
  }

  // Everything the admin page's control panel can do. Returns a short Arabic note for the page.
  async adminAction(a) {
    const t = a?.type;
    if (t === "set") {
      const st = this.state();
      for (const k of ["total", "por", "nas"]) if (a[k] != null && /^\d{1,5}$/.test(String(a[k]))) st[k] = +a[k];
      if (/^\d{4}-\d{2}-\d{2}$/.test(a.asof || "")) st.asof = a.asof;
      if (st.por + st.nas > st.total) return { ok: false, msg: "أهداف البرتغال + النصر أكثر من المجموع" };
      this.setKv("state", st);
      const last = this.kv("last");
      if (last && last.total > st.total) this.sql.exec("DELETE FROM kv WHERE k = 'last'");
      this.log(`admin set total ${st.total} por ${st.por} nas ${st.nas} asof ${st.asof}`);
      return { ok: true, msg: "انحفظت الأرقام، والموقع يعرضها الحين (بدون أي رسالة)" };
    }
    if (t === "goal") {
      const team = a.team === "por" ? "por" : "nas";
      this.addGoal({ team, score: String(a.score || "").slice(0, 80), minute: String(a.minute || "").slice(0, 10) }, !a.send);
      return { ok: true, msg: a.send ? `انضاف الهدف ${this.state().total} وتنرسل الرسالة للمشتركين` : `انضاف الهدف ${this.state().total} بدون رسالة` };
    }
    if (t === "undo") {
      if (a.send) return { ok: true, msg: `رجع العدد ${this.cancelGoal({ team: a.team }, false).total} وتنرسل رسالة الإلغاء للمشتركين` };
      return { ok: true, msg: `رجع العدد ${this.undoGoal(a.team).total} (بدون رسالة)` };
    }
    if (t === "pause") {
      const st = this.kv("settings", {}); st.paused = !!a.on; this.setKv("settings", st);
      this.log(`alerts ${a.on ? "paused" : "on"}`);
      return { ok: true, msg: a.on ? "التنبيهات التلقائية موقفة. الأهداف تنحسب بس ما تنرسل رسائل" : "التنبيهات التلقائية رجعت تشتغل" };
    }
    if (t === "broadcast") {
      const text = String(a.text || "").trim().slice(0, 3500);
      if (!text) return { ok: false, msg: "الرسالة فاضية" };
      const lang = ["ar", "en"].includes(a.lang) ? a.lang : null;
      const n = lang ? this.sql.exec("INSERT INTO outbox (chat, text) SELECT chat, ? FROM subs WHERE lang = ?", text, lang).rowsWritten
        : this.sql.exec("INSERT INTO outbox (chat, text) SELECT chat, ? FROM subs", text).rowsWritten;
      this.ctx.storage.setAlarm(Date.now() + 50);
      this.log(`broadcast to ${n} (${lang || "all"})`);
      return { ok: true, msg: `تنرسل الحين لـ ${n} مشترك` };
    }
    if (t === "clearQueue") {
      const n = this.sql.exec("SELECT COUNT(*) AS n FROM outbox").one().n;
      this.sql.exec("DELETE FROM outbox");
      return { ok: true, msg: `انمسحت ${n} رسالة معلّقة` };
    }
    if (t === "banner") {
      const clean = (x) => String(x || "").replace(/\s+/g, " ").trim().slice(0, 200);
      const b = { on: !!a.on, ar: clean(a.ar), en: clean(a.en) };
      if (b.on && !b.ar && !b.en) return { ok: false, msg: "اكتب نص الإعلان أول" };
      this.setKv("banner", b);
      this.log(`banner ${b.on ? "on" : "off"}`);
      return { ok: true, msg: b.on ? "الإعلان ظاهر الحين في أعلى الموقع" : "الإعلان مخفي من الموقع" };
    }
    if (t === "match") {
      // A match ESPN doesn't list (e.g. the Saudi Super Cup), added by hand from the admin page.
      let list = this.kv("manual", []);
      if (a.op === "del") {
        list = list.filter((m) => m.id !== a.id);
        this.setKv("manual", list);
        this.log(`manual match ${a.id} removed`);
        return { ok: true, msg: "انشالت المباراة" };
      }
      const opp = String(a.opp || "").replace(/\s+/g, " ").trim().slice(0, 60);
      const ko = Date.parse(String(a.date || ""));
      if (!opp) return { ok: false, msg: "اكتب اسم الخصم" };
      if (!ko) return { ok: false, msg: "اختر التاريخ والوقت" };
      const league = String(a.league || "").slice(0, 40), team = a.team === "por" ? "por" : "nas";
      const m = { id: "m" + Date.now().toString(36), date: new Date(ko).toISOString().slice(0, 16) + "Z", team, league,
        leagueName: String(a.leagueName || LG_EN[league] || league).slice(0, 60), opp, home: [0, 1, 2].includes(+a.home) ? +a.home : 1, manual: true };
      list.push(m);
      this.setKv("manual", list.filter((x) => Date.parse(x.date) > Date.now() - 30 * 86400e3).sort((x, y) => Date.parse(x.date) - Date.parse(y.date)));
      this.log(`manual match ${team} vs ${opp} ${m.date}`);
      return { ok: true, msg: "انضافت المباراة للموقع" };
    }
    if (t === "clip") {
      // A goal's video: YouTube link + the second the goal happens. Empty link clears it.
      const n = Math.floor(+a.n);
      if (!(n >= 1 && n <= 2000)) return { ok: false, msg: "رقم الهدف غلط" };
      const clips = this.kv("clips", {});
      const raw = String(a.url || "").trim();
      if (!raw) {
        delete clips[n];
        this.setKv("clips", clips);
        this.log(`clip ${n} cleared`);
        return { ok: true, msg: `انمسح فيديو الهدف ${n}` };
      }
      const id = ytId(raw);
      if (!id) return { ok: false, msg: "ما عرفت الرابط. حط رابط يوتيوب (youtube.com أو youtu.be)" };
      let sec = parseSec(a.sec);
      if (sec == null) sec = parseSec(ytT(raw));
      if (sec == null) sec = 0;
      clips[n] = [id, sec];
      this.setKv("clips", clips);
      this.log(`clip ${n} = ${id} @${sec}s`);
      return { ok: true, msg: `انحفظ: الهدف ${n} من الثانية ${sec}`, clip: clips[n] };
    }
    if (t === "visits") {
      const on = !!a.on;
      this.setKv("showVisits", on);
      this.log(`visitor counter ${on ? "shown" : "hidden"}`);
      return { ok: true, msg: on ? "عداد الزوار ظاهر الحين تحت بالموقع" : "عداد الزوار مخفي من الموقع (الزيارات تنحسب عادي)" };
    }
    if (t === "refresh") {
      this.setKv("schedAt", Date.now());
      await this.refreshFixtures().catch((e) => this.log("fixtures " + e));
      await this.refreshSchedule().catch((e) => this.log("schedule " + e));
      return { ok: true, msg: "تحدّثت المباريات والنتائج من ESPN" };
    }
    return { ok: false, msg: "أمر غير معروف" };
  }

  // Count one goal and queue a message to every subscriber (unless silent or alerts are paused).
  addGoal(g, silent) {
    this.setKv("prev", { state: this.state(), last: this.kv("last") });
    const st = this.state();
    st.total += 1;
    if (g.team && st[g.team] != null) st[g.team] += 1;
    st.asof = riyadhDay();
    this.setKv("state", st);
    const last = { total: st.total, score: g.score || "", minute: g.minute || "", at: Date.now() };
    this.setKv("last", last);
    this.log(`goal ${st.total} ${g.score || ""} ${g.minute || ""}`);
    if (silent || (silent == null && this.kv("settings", {}).paused)) return;
    this.sql.exec("INSERT INTO outbox (chat, text) SELECT chat, CASE lang WHEN 'ar' THEN ? ELSE ? END FROM subs",
      alertText(last, true, this.settings().tpl), alertText(last, false, this.settings().tpl));
    this.ctx.storage.setAlarm(Date.now() + 50);
  }

  // Takes back the latest goal and tells subscribers it was ruled out (unless silent or alerts are paused).
  cancelGoal(g, silent) {
    const before = this.state().total, last = this.kv("last");
    const st = this.undoGoal(g.team);
    const info = { total: st.total, score: g.score ?? last?.score ?? "", minute: last && last.total === before ? last.minute : "" };
    this.log(`goal cancelled -> ${st.total} ${info.score} ${info.minute}`);
    if (silent || (silent == null && this.kv("settings", {}).paused)) return st;
    const tpl = this.settings().tpl;
    this.sql.exec("INSERT INTO outbox (chat, text) SELECT chat, CASE lang WHEN 'ar' THEN ? ELSE ? END FROM subs",
      cancelText(info, true, tpl), cancelText(info, false, tpl));
    this.ctx.storage.setAlarm(Date.now() + 50);
    return st;
  }

  async alarm() {
    const rows = this.sql.exec("SELECT id, chat, text FROM outbox ORDER BY id LIMIT ?", BATCH).toArray();
    let wait = 1100;
    await Promise.all(rows.map(async (r) => {
      const res = await this.tg("sendMessage", { chat_id: r.chat, text: r.text, disable_web_page_preview: true }).catch(() => null);
      if (res && res.ok) return this.sql.exec("DELETE FROM outbox WHERE id = ?", r.id);
      const code = res?.error_code;
      if (code === 429) { wait = Math.max(wait, (res.parameters?.retry_after || 3) * 1000); return; }
      if (code === 403 || code === 400) this.sql.exec("DELETE FROM subs WHERE chat = ?", r.chat); // blocked the bot / chat gone
      this.sql.exec("DELETE FROM outbox WHERE id = ?", r.id);
    }));
    if (this.sql.exec("SELECT COUNT(*) AS n FROM outbox").one().n > 0) this.ctx.storage.setAlarm(Date.now() + wait);
  }

  // ESPN's upcoming list plus the matches added by hand in admin (those stay until 3 hours after kick-off).
  withManual(next) {
    const now = Date.now(), man = this.kv("manual", []).filter((m) => Date.parse(m.date) > now - 3 * 3600e3);
    return [...(next || []), ...man].sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).slice(0, 6);
  }

  // Sends one reminder to all subscribers when a match is 2 hours (or less) away. Skipped while alerts are paused.
  preMatch(now) {
    const sc = this.kv("schedule");
    const list = this.withManual(sc?.next);
    if (!list.length) return;
    const sent = this.kv("preSent", []);
    for (const m of list) {
      const ko = Date.parse(m.date);
      if (!ko || ko <= now || ko - now > PRE_MATCH || sent.includes(m.id)) continue;
      sent.push(m.id);
      this.setKv("preSent", sent.slice(-30));
      if (this.kv("settings", {}).paused) { this.log(`pre-match ${m.opp} skipped (paused)`); continue; }
      const n = this.sql.exec("INSERT INTO outbox (chat, text) SELECT chat, CASE lang WHEN 'ar' THEN ? ELSE ? END FROM subs",
        preMatchText(m, true), preMatchText(m, false)).rowsWritten;
      this.log(`pre-match ${m.opp} sent to ${n}`);
      this.ctx.storage.setAlarm(Date.now() + 50);
    }
  }

  // ---------- match watching ----------
  async refreshFixtures() {
    const seen = new Set();
    for (const team of Object.keys(TEAMS)) {
      const r = await fetch(`${this.env.ESPN_BASE || ESPN}/all/teams/${team}/schedule?fixture=true`, { headers: { "user-agent": "Mozilla/5.0" } });
      if (!r.ok) { this.log(`fixtures ${team} HTTP ${r.status}`); continue; }
      const j = await r.json();
      for (const e of j.events || []) {
        const league = e.league?.slug || e.competitions?.[0]?.league?.slug || e.season?.slug;
        const kickoff = Date.parse(e.date);
        if (!league || !kickoff || seen.has(e.id)) continue;
        seen.add(e.id);
        this.sql.exec("INSERT INTO matches (event, league, kickoff) VALUES (?, ?, ?) ON CONFLICT(event) DO UPDATE SET league = excluded.league, kickoff = excluded.kickoff", e.id, league, kickoff);
      }
    }
    this.sql.exec("DELETE FROM matches WHERE kickoff < ?", Date.now() - 30 * 86400e3);
    this.setKv("fixturesAt", Date.now());
  }

  // Builds the "upcoming" and "recent" lists for the site from ESPN's team schedules.
  async refreshSchedule() {
    const now = Date.now(), up = [], done = [];
    for (const team of Object.keys(TEAMS)) {
      for (const q of ["?fixture=true", ""]) {
        const r = await fetch(`${this.env.ESPN_BASE || ESPN}/all/teams/${team}/schedule${q}`, { headers: { "user-agent": "Mozilla/5.0" } }).catch(() => null);
        if (!r || !r.ok) { this.log(`schedule ${team}${q} HTTP ${r?.status}`); continue; }
        const j = await r.json().catch(() => ({}));
        for (const e of j.events || []) {
          const m = eventInfo(e, team);
          if (!m || !m.date || !m.opp) continue;
          if (m.state === "post" && m.us != null && m.them != null) done.push(m);
          else if (m.state === "pre" && Date.parse(m.date) > now - 3 * 3600e3) up.push(m);
        }
      }
    }
    if (!up.length && !done.length) return; // keep the last good copy
    const uniq = (a) => [...new Map(a.map((m) => [m.id, m])).values()];
    const next = uniq(up).sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).slice(0, 5);
    const past = uniq(done).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 5);
    for (const m of past) {
      // Ronaldo's goals in that match (minutes), read once from its scoreboard and then kept
      let g = this.kv("goals:" + m.id);
      if (!Array.isArray(g)) {
        const info = await this.readMatch({ event: m.id, league: m.league, kickoff: Date.parse(m.date) }).catch(() => null);
        if (info && info.over) { g = info.goals.map((x) => x.minute); this.setKv("goals:" + m.id, g); }
      }
      m.goals = Array.isArray(g) ? g : null;
      delete m.state;
    }
    for (const m of next) { delete m.state; delete m.us; delete m.them; }
    const keep = new Set(past.map((m) => "goals:" + m.id));
    for (const { k } of this.sql.exec("SELECT k FROM kv WHERE k LIKE 'goals:%'").toArray()) if (!keep.has(k)) this.sql.exec("DELETE FROM kv WHERE k = ?", k);
    this.setKv("schedule", { at: now, next, past });
  }

  // The lists with goal numbers counted back from the live total.
  matchesData() {
    const sc = this.kv("schedule");
    if (!sc) return null;
    const now = Date.now();
    const next = this.withManual(sc.next).filter((m) => Date.parse(m.date) > now - 2 * 3600e3);
    const past = sc.past.map((m) => ({ ...m }));
    // goals already counted in matches newer than the latest result (a match being played now)
    const newest = past[0] ? Date.parse(past[0].date) : 0;
    const ids = past.map((m) => m.id);
    let n = this.state().total - this.sql.exec("SELECT event, counted FROM matches WHERE kickoff > ?", newest + 60e3).toArray()
      .filter((r) => !ids.includes(r.event)).reduce((a, r) => a + r.counted, 0);
    for (const m of past) {
      if (!m.goals || n == null) { m.nums = null; n = null; continue; }
      m.nums = m.goals.map((_, i) => n - m.goals.length + 1 + i);
      n -= m.goals.length;
      delete m.goals;
    }
    // matches being played now (read from ESPN every minute by the cron)
    const live = this.sql.exec("SELECT v FROM kv WHERE k LIKE 'live:%'").toArray().map((r) => JSON.parse(r.v))
      .filter((l) => now - l.at < 4 * 60e3).sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    // a match that has ended leaves the live card at once (it goes to the results, never back to the upcoming list)
    const liveIds = new Set(live.map((l) => l.id));
    const playing = live.filter((l) => l.state !== "post");
    const playingIds = new Set(playing.map((l) => l.id));
    return { at: sc.at, live: playing, next: next.filter((m) => !liveIds.has(m.id)), past: past.filter((m) => !playingIds.has(m.id)), clips: this.kv("clips", {}) };
  }

  pageData() { const b = this.kv("banner"); return { s: this.status(), m: this.matchesData(), b: b?.on ? b : null, v: this.kv("showVisits", true) !== false }; }

  // Reads one match from the league scoreboard: Ronaldo's goals so far and whether it is over.
  async readMatch(m) {
    const day = new Date(m.kickoff - 5 * 3600e3).toISOString().slice(0, 10).replaceAll("-", "");
    const r = await fetch(`${this.env.ESPN_BASE || ESPN}/${m.league}/scoreboard?dates=${day}`, { headers: { "user-agent": "Mozilla/5.0" } });
    if (!r.ok) { this.log(`scoreboard ${m.league} HTTP ${r.status}`); return null; }
    const j = await r.json();
    const info = parseMatch(j, m.event);
    if (info) info.live = parseLive(j, m.event, m.league);
    return info;
  }

  async tick(origin) {
    await this.ensureWebhook(origin).catch((e) => this.log("hook " + e));
    const now = Date.now();
    if (now - (this.kv("fixturesAt", 0)) > 3 * 3600e3) await this.refreshFixtures().catch((e) => this.log("fixtures " + e));
    if (now - (this.kv("schedAt", 0)) > 3 * 3600e3 || this.kv("schedV") !== 2) {
      this.setKv("schedV", 2);
      this.setKv("schedAt", now);
      await this.refreshSchedule().catch((e) => this.log("schedule " + e));
    }
    this.preMatch(now);
    const live = this.sql.exec("SELECT * FROM matches WHERE done = 0 AND kickoff <= ? AND kickoff >= ?", now + 5 * 60e3, now - 5 * 3600e3).toArray();
    for (const m of live) {
      const info = await this.readMatch(m).catch((e) => { this.log("read " + e); return null; });
      if (!info) continue;
      if (info.live) this.setKv("live:" + m.event, { ...info.live, at: now });
      const n = info.goals.length;
      if (n < m.counted) {
        // a goal we already counted is gone from ESPN (VAR): wait so a glitch doesn't undo it, then take it back
        const since = this.kv("drop:" + m.event);
        if (!since) { this.setKv("drop:" + m.event, now); this.log(`counted goal missing in ${m.event}, waiting`); }
        else if (now - since >= Math.max(this.varWait(), 120e3)) {
          const teams = this.kv("cg:" + m.event, []);
          for (let i = n; i < m.counted; i++) this.cancelGoal({ team: teams.pop() || null, score: info.score });
          this.setKv("cg:" + m.event, teams);
          this.sql.exec("UPDATE matches SET counted = ?, pending_n = NULL, pending_since = NULL WHERE event = ?", n, m.event);
          this.sql.exec("DELETE FROM kv WHERE k = ?", "drop:" + m.event);
        }
        continue;
      }
      if (this.kv("drop:" + m.event)) { this.sql.exec("DELETE FROM kv WHERE k = ?", "drop:" + m.event); this.log(`goal back in ${m.event}, nothing undone`); }
      if (n > m.counted) {
        if (m.pending_since == null || n !== m.pending_n) {
          // new goal seen: start (or restart) the VAR wait, but never restart the clock on an earlier goal
          const since = m.pending_since != null && n > m.pending_n ? m.pending_since : now;
          this.sql.exec("UPDATE matches SET pending_n = ?, pending_since = ? WHERE event = ?", n, since, m.event);
        } else if (now - m.pending_since >= this.varWait()) {
          const teams = this.kv("cg:" + m.event, []);
          for (let i = m.counted; i < n; i++) {
            const g = info.goals[i];
            this.addGoal({ team: TEAMS[g.team] || null, score: info.score, minute: g.minute });
            teams.push(TEAMS[g.team] || null);
          }
          this.setKv("cg:" + m.event, teams);
          this.sql.exec("UPDATE matches SET counted = ?, pending_n = NULL, pending_since = NULL WHERE event = ?", n, m.event);
        }
      } else if (m.pending_since != null) {
        this.log(`goal dropped before counting in ${m.event} (VAR?)`);
        this.sql.exec("UPDATE matches SET pending_n = NULL, pending_since = NULL WHERE event = ?", m.event);
      }
      // stop watching 20 minutes after full time, once nothing is pending
      if (info.over && m.pending_since == null && n <= m.counted) {
        const endSeen = this.kv("end:" + m.event);
        if (!endSeen) { this.setKv("end:" + m.event, now); this.setKv("schedAt", 0); } // put the result in the site's recent matches right away
        else if (now - endSeen > 20 * 60e3) {
          this.sql.exec("UPDATE matches SET done = 1 WHERE event = ?", m.event);
          this.sql.exec("DELETE FROM kv WHERE k = ?", "live:" + m.event);
          this.setKv("schedAt", 0); // refresh the site's match lists on the next tick
          this.sql.exec("DELETE FROM kv WHERE k = ?", "end:" + m.event);
          this.sql.exec("DELETE FROM kv WHERE k = ?", "cg:" + m.event);
        }
      }
    }
  }
}

// One event of an ESPN team schedule, seen from Ronaldo's side (Al Nassr or Portugal).
export function eventInfo(e, teamId) {
  const c = e.competitions?.[0] || {};
  const teams = c.competitors || [];
  const us = teams.find((t) => String(t.team?.id ?? t.id) === String(teamId));
  const them = teams.find((t) => t !== us);
  if (!us || !them) return null;
  const score = (t) => {
    const v = t.score && typeof t.score === "object" ? (t.score.displayValue ?? t.score.value) : t.score;
    return v == null || v === "" || isNaN(+v) ? null : +v;
  };
  const st = c.status?.type || e.status?.type || {};
  return {
    id: String(e.id), date: e.date || c.date, team: TEAMS[String(teamId)],
    league: e.league?.slug || c.league?.slug || e.season?.slug || "",
    leagueName: e.league?.name || c.league?.name || "",
    opp: (them.team?.shortDisplayName || them.team?.displayName || them.team?.name || "").replace(/^Al-/, "Al "),
    home: c.neutralSite ? 2 : us.homeAway === "home" ? 1 : 0,
    state: st.state || (st.completed ? "post" : ""), us: score(us), them: score(them),
  };
}

// A match being played: score, clock and the main events (goals and cards), seen from Ronaldo's side.
export function parseLive(board, eventId, league) {
  const e = (board.events || []).find((x) => x.id === eventId);
  if (!e) return null;
  const c = e.competitions?.[0] || {};
  const teams = c.competitors || [];
  const us = teams.find((t) => TEAMS[String(t.team?.id ?? t.id)]);
  const them = teams.find((t) => t !== us);
  if (!us || !them) return null;
  const usId = String(us.team?.id ?? us.id);
  const st = c.status?.type || e.status?.type || {};
  const score = (t) => { const v = t.score && typeof t.score === "object" ? (t.score.displayValue ?? t.score.value) : t.score; return v == null || v === "" || isNaN(+v) ? 0 : +v; };
  const events = (c.details || []).filter((d) => !d.shootout).map((d) => {
    const a = (d.athletesInvolved || [])[0] || {};
    return {
      min: d.clock?.displayValue || "",
      kind: d.scoringPlay ? (d.ownGoal ? "og" : d.penaltyKick ? "pen" : "goal") : d.redCard ? "red" : d.yellowCard ? "yellow" : "",
      side: String(d.team?.id) === usId ? "us" : "them",
      who: a.shortName || a.displayName || "",
      cr7: a.id === RONALDO,
    };
  }).filter((x) => x.kind);
  return {
    id: String(e.id), date: e.date || c.date, team: TEAMS[usId], league: league || "",
    leagueName: board.leagues?.[0]?.name || "",
    opp: (them.team?.shortDisplayName || them.team?.displayName || "").replace(/^Al-/, "Al "),
    home: c.neutralSite ? 2 : us.homeAway === "home" ? 1 : 0,
    us: score(us), them: score(them),
    state: st.state || "", clock: st.shortDetail || c.status?.displayClock || "", events,
  };
}

// Ronaldo's goals in one event of an ESPN scoreboard (own goals and shoot-out kicks are left out).
export function parseMatch(board, eventId) {
  const e = (board.events || []).find((x) => x.id === eventId);
  if (!e) return null;
  const c = e.competitions?.[0] || {};
  const teams = c.competitors || [];
  const home = teams.find((t) => t.homeAway === "home") || teams[0];
  const away = teams.find((t) => t.homeAway === "away") || teams[1];
  const name = (t) => t?.team?.shortDisplayName || t?.team?.displayName || "";
  const goals = (c.details || [])
    .filter((d) => d.scoringPlay && !d.ownGoal && !d.shootout && (d.athletesInvolved || [])[0]?.id === RONALDO)
    .map((d) => ({ minute: d.clock?.displayValue || "", team: d.team?.id || teams.find((t) => TEAMS[t.team?.id])?.team?.id || "" }));
  return {
    goals,
    over: e.status?.type?.state === "post",
    score: home && away ? `${name(home)} ${home.score ?? ""}–${away.score ?? ""} ${name(away)}` : "",
  };
}

// Puts the live figures into the HTML so the page never shows a stale number.
// YouTube video id from a watch, youtu.be, shorts, embed or live link (or a bare id).
function ytId(u) {
  if (/^[\w-]{11}$/.test(u)) return u;
  const m = u.match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live|v)\/)([\w-]{11})/);
  return m ? m[1] : null;
}
// The t= / start= value of a YouTube link (e.g. 83, 83s, 1m23s).
function ytT(u) { const m = u.match(/[?&#](?:t|start)=([\dhms]+)/); return m ? m[1] : null; }
// Seconds from 83, "1:23", "1:02:03" or "1m23s".
function parseSec(x) {
  const v = String(x ?? "").trim();
  if (!v) return null;
  if (/^\d+$/.test(v)) return +v;
  if (/^\d+(:\d{1,2}){1,2}$/.test(v)) return v.split(":").reduce((a, b) => a * 60 + +b, 0);
  const m = v.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (m && (m[1] || m[2] || m[3])) return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
  return null;
}

function livePage(res, s, ar, m, b, v = true) {
  const left = Math.max(0, 1000 - s.total), pct = (Math.min(1000, s.total) / 10).toFixed(1);
  const text = {
    total: String(s.total), left: String(left), pct, por: String(s.por), clubs: String(s.total - s.por),
    nas: String(s.nas),
    "ar-n": arNoun(left), "en-n": enNoun(left), asof: dayText(s.asof, ar),
    "ar-left": left === 2 ? "هدفان متبقيان" : (left % 100 >= 3 && left % 100 <= 10) ? "أهداف متبقية" : left % 100 <= 2 ? "هدف متبقٍ" : "هدفاً متبقياً",
  };
  const set = (k) => ({ element(el) { if (k in text) el.setInnerContent(text[k]); } });
  let rw = new HTMLRewriter()
    .on("head", { element(el) { el.append(`<script>window.CR7G=${JSON.stringify({ total: s.total, por: s.por, nas: s.nas })}${m ? `;window.CR7M=${JSON.stringify(m).replace(/</g, "\\u003c")}` : ""}</script>`, { html: true }); } })
    .on("#count", { element(el) { el.setAttribute("data-to", String(s.total)); el.setAttribute("data-t", String(s.total)); el.setInnerContent(String(s.total)); } })
    .on("#pin", { element(el) { el.setAttribute("style", `--p:${pct}%`); } })
    // The live total leads the search title, so results show the current number.
    .on("title", { element(el) { el.setInnerContent(ar ? `أهداف رونالدو: ${s.total} هدف الآن | كم هدف سجل كريستيانو؟ الطريق إلى 1000` : `Ronaldo Goals: ${s.total} | How Many Goals Has Ronaldo Scored? Live Counter to 1000`); } })
    .on(".meter", { element(el) { el.setAttribute("aria-label", ar ? `${s.total} من 1000` : `${s.total} of 1000`); } });
  for (const k of Object.keys(text)) rw = rw.on(`[data-k="${k}"]`, set(k));
  // Visitor counter switched off in admin: hide the footer line but keep counting visits.
  if (!v) rw = rw.on("#visits", { element(el) { el.setAttribute("hidden", ""); el.setAttribute("style", "display:none"); } });
  const note = b && (ar ? b.ar || b.en : b.en || b.ar);
  if (note) {
    const safe = note.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    rw = rw.on("body", { element(el) { el.prepend(`<div class="sitenote" id="sitenote" role="status" style="position:relative;z-index:6;background:#e01e2b;color:#fff;text-align:center;font-weight:700;font-size:14px;line-height:1.5;padding:9px 16px">${safe}</div>`, { html: true }); } });
  }

  const out = rw.transform(res);
  const h = new Headers(out.headers);
  h.set("Cache-Control", "no-cache");
  return new Response(out.body, { status: out.status, headers: h });
}

function noindex(res, live) {
  if (live) return res;
  const out = new Response(res.body, res);
  out.headers.set("X-Robots-Tag", "noindex, nofollow");
  return out;
}

// ---------- visitor counter ----------
// Bots, crawlers, link previews, scripts and headless browsers. In-app browsers (Telegram, WhatsApp,
// Instagram, Snapchat...) still count because they are people.
const BOT_UA = /bot|crawl|spider|slurp|scrape|facebookexternalhit|embedly|lighthouse|pagespeed|headless|phantom|selenium|puppeteer|playwright|python|curl|wget|httpclient|okhttp|axios|node-fetch|go-http|java\/|libwww|uptime|pingdom|statuscake|gtmetrix|semrush|ahrefs|mj12|petal|bytespider|ccbot|chatgpt-user|claude-user|perplexity-user|google-|bingpreview/i;

// Counts only a real browser on this site's own page: a browser user agent, the page's own origin,
// and not flagged as a bot by Cloudflare (where the plan provides that signal).
function isHuman(request, url) {
  const ua = request.headers.get("user-agent") || "";
  if (!/Mozilla\//.test(ua) || BOT_UA.test(ua)) return false;
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return false;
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

// Why a request to /api/visits was not counted (shown on the admin page).
function skipReason(request, url) {
  const ua = request.headers.get("user-agent") || "";
  if (!ua) return "no browser";
  if (!/Mozilla\//.test(ua)) return "script / app";
  const m = ua.match(BOT_UA);
  if (m) return m[0].toLowerCase();
  if (request.cf?.verifiedBotCategory || request.cf?.botManagement?.verifiedBot) return "cloudflare bot";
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

// ---------- admin ----------
const COOKIE = "cr7a";
const adminToken = (env) => sha("admin:" + env.ADMIN_PASSWORD);
async function isAdminReq(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const c = (request.headers.get("cookie") || "").split(/;\s*/).find((x) => x.startsWith(COOKIE + "="));
  return !!c && c.slice(COOKIE.length + 1) === await adminToken(env);
}
const adminHeaders = { "content-type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer" };

const LOGIN_TRIES = 3, LOCK_MIN = 15;
function lockedPage(until) {
  const min = Math.max(1, Math.ceil((until - Date.now()) / 60000));
  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>لوحة الأدمن مقفلة</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0b0d;color:#f2f2f2;font-family:"Noto Sans Arabic",system-ui,sans-serif;text-align:center}div{max-width:360px;padding:28px;border:1px solid #2a2a2e;border-radius:16px;background:#141417}h1{color:#e11d2e;font-size:22px;margin:0 0 10px}p{color:#bbb;line-height:1.8;margin:0}</style></head><body><div><h1>🔒 الدخول مقفل</h1><p>كلمة السر انكتبت غلط ${LOGIN_TRIES} مرات. جرّب مرة ثانية بعد ${min} دقيقة.</p></div></body></html>`;
  return new Response(html, { status: 429, headers: { ...adminHeaders, "Retry-After": String(min * 60) } });
}

async function admin(request, env, url) {
  if (url.pathname === "/admin/login" && request.method === "POST") {
    const ip = await sha("ip:" + (request.headers.get("cf-connecting-ip") || "?"));
    const g = goalsStub(env);
    let until = await g.loginLocked(ip);
    if (until) return lockedPage(until);
    const form = await request.formData().catch(() => null);
    const pw = String(form?.get("password") || "");
    if (env.ADMIN_PASSWORD && await sha("admin:" + pw) === await adminToken(env)) {
      await g.loginOk(ip);
      return new Response(null, { status: 303, headers: { Location: "/admin", "Set-Cookie": `${COOKIE}=${await adminToken(env)}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Strict` } });
    }
    await new Promise((r) => setTimeout(r, 800)); // slows down guessing
    until = await g.loginFail(ip);
    if (until) return lockedPage(until);
    return new Response(null, { status: 303, headers: { Location: "/admin?wrong=1" } });
  }
  if (url.pathname === "/admin/logout") {
    return new Response(null, { status: 303, headers: { Location: "/admin", "Set-Cookie": `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict` } });
  }
  if (url.pathname === "/admin/data") {
    if (!await isAdminReq(request, env)) return Response.json({ error: "login" }, { status: 401, headers: { "Cache-Control": "no-store" } });
    const days = Math.max(0, Math.min(3650, parseInt(url.searchParams.get("days") || "30", 10) || 0));
    const today = riyadhDay();
    const [visits, bot] = await Promise.all([
      env.COUNTER.get(env.COUNTER.idFromName("site")).report(today, days),
      goalsStub(env).adminInfo(),
    ]);
    return Response.json({ visits, bot }, { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  }
  if (url.pathname === "/admin/action" && request.method === "POST") {
    if (!await isAdminReq(request, env)) return Response.json({ error: "login" }, { status: 401 });
    if (request.headers.get("origin") !== url.origin) return Response.json({ error: "origin" }, { status: 403 });
    const body = await request.json().catch(() => ({}));
    return Response.json(await goalsStub(env).adminAction(body), { headers: { "Cache-Control": "no-store" } });
  }
  if ((url.pathname === "/admin/settings" || url.pathname === "/admin/test") && request.method === "POST") {
    if (!await isAdminReq(request, env)) return Response.json({ error: "login" }, { status: 401 });
    if (request.headers.get("origin") !== url.origin) return Response.json({ error: "origin" }, { status: 403 });
    const body = await request.json().catch(() => ({}));
    const tpl = body.tpl && typeof body.tpl === "object"
      ? Object.fromEntries(TPL_KEYS.filter((k) => body.tpl[k] != null).map((k) => [k, String(body.tpl[k])])) : undefined;
    const out = url.pathname === "/admin/settings"
      ? await goalsStub(env).saveSettings({ delaySec: body.delaySec, tpl })
      : await goalsStub(env).sendTestAlert(tpl, body.kind);
    return Response.json(out, { headers: { "Cache-Control": "no-store" } });
  }
  if (url.pathname === "/admin" || url.pathname === "/admin/") {
    const state = !env.ADMIN_PASSWORD ? "nopass" : await isAdminReq(request, env) ? "in" : "out";
    return new Response(ADMIN_PAGE.replace("__STATE__", state), { headers: adminHeaders });
  }
  return new Response("Not found", { status: 404 });
}

const goalsStub = (env) => env.GOALS.get(env.GOALS.idFromName("site"));

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/visits") {
      if (request.method !== "GET" && request.method !== "POST") {
        return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, POST" } });
      }
      const day = riyadhDay();
      const stub = env.COUNTER.get(env.COUNTER.idFromName("site"));
      let visitor = null, info = null, skipped = null;
      if (request.method === "POST" && !(await isAdminReq(request, env))) {
        if (isHuman(request, url)) {
          visitor = await visitorKey(request, day);
          const body = await request.json().catch(() => ({}));
          info = visitInfo(request, body, url);
        } else skipped = skipReason(request, url);
      }
      const data = await stub.visit(day, visitor, info, skipped);
      return Response.json(data, { headers: { "Cache-Control": "no-store" } });
    }
    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return admin(request, env, url);
    if (url.pathname === "/api/goals") {
      return Response.json(await goalsStub(env).status(), { headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" } });
    }
    if (url.pathname === "/api/matches") {
      const md = await goalsStub(env).matchesData();
      return Response.json(md, { headers: { "Cache-Control": md?.live?.length ? "no-store" : "public, max-age=60", "Access-Control-Allow-Origin": "*" } });
    }
    if (url.pathname === "/api/telegram") {
      if (request.method !== "POST" || !env.Telegram_Bot_Token) return new Response("Not found", { status: 404 });
      if (request.headers.get("x-telegram-bot-api-secret-token") !== await sha("tg:" + env.Telegram_Bot_Token)) {
        return new Response("Forbidden", { status: 403 });
      }
      const update = await request.json().catch(() => null);
      if (update) ctx.waitUntil(goalsStub(env).onUpdate(update));
      return new Response("ok");
    }
    // Only cr7-goals.com is the real site: www redirects there, and every other host
    // (v2.cr7-goals.com, *.workers.dev) asks search engines not to index it.
    if (url.hostname === "www.cr7-goals.com" || (url.protocol === "http:" && url.hostname.endsWith("cr7-goals.com"))) {
      url.hostname = url.hostname.replace(/^www\./, "");
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === "/index.html" || url.pathname === "/ar.html") {
      url.pathname = url.pathname === "/ar.html" ? "/ar" : "/";
      return Response.redirect(url.toString(), 301);
    }
    const live = url.hostname === "cr7-goals.com";
    if (url.pathname === "/robots.txt") {
      const body = live
        ? "User-agent: *\nAllow: /\n\nSitemap: https://cr7-goals.com/sitemap.xml\n"
        : "User-agent: *\nDisallow: /\n";
      return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
    }
    // The sitemap's lastmod follows the date of the latest goal, so crawlers know the page changed.
    if (url.pathname === "/sitemap.xml" && live) {
      const [sm, d] = await Promise.all([env.ASSETS.fetch(request), goalsStub(env).pageData().catch(() => null)]);
      const day = d?.s?.asof;
      if (sm.status !== 200 || !/^\d{4}-\d{2}-\d{2}$/.test(day || "")) return sm;
      const xml = (await sm.text()).replace(/<lastmod>[^<]*<\/lastmod>/g, `<lastmod>${day}</lastmod>`);
      return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
    }
    const res = noindex(await env.ASSETS.fetch(request), live);
    if (request.method === "GET" && (res.headers.get("content-type") || "").includes("text/html") && res.status === 200) {
      const d = await goalsStub(env).pageData().catch(() => null);
      if (d) return livePage(res, d.s, /\/ar(\.html)?$/.test(url.pathname), d.m, d.b, d.v);
    }
    return res;
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(goalsStub(env).tick(env.SITE_ORIGIN || "https://cr7-goals.com"));
  },
};
