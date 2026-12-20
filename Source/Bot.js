// =====================================================================
// Bot.js: the Telegram bot (@CR7roadto1000Bot). Message texts and the
// commands are the same as main. Nothing reaches Telegram unless
// MODE is "production" and the bot token is set (see botOn).
// =====================================================================
import { fmt, arNoun, enNoun, fillTpl, botOn, sha, siteOrigin } from "./Util.js";

export const HOOK_VERSION = "1";
export const BATCH = 25; // Telegram messages per alarm run (limit is ~30/s)
export const PRE_MATCH = 2 * 3600e3; // reminder this long before kick-off

// Default goal message; the admin page can change it. {placeholders} are filled in per goal.
export const DEFAULT_TPL = {
  ar: "⚽️ الدون سجّـل!\n\nالهدف رقم {total} في مسيرته{match}\n\n🔥 باقي {left} {goals_word} على الألفية\n\n{link}",
  en: "⚽️ Ronaldo scores!\n\nCareer goal #{total}{match}\n\n🔥 {left} to go to 1,000\n\n{link}",
  car: "❌ الهدف انلغى\n\nالـ VAR ألغى هدف الدون{match}\n\nالعدد رجع {total}، وباقي {left} {goals_word} على الألفية\n\n{link}",
  cen: "❌ Goal ruled out\n\nRonaldo's goal was disallowed{match}\n\nBack to {total}, {left} to go to 1,000\n\n{link}",
};
export const TPL_KEYS = ["ar", "en", "car", "cen"];

const AR_LG = { "ksa.1": "دوري روشن السعودي", "afc.champions": "دوري أبطال آسيا للنخبة", "afc.cl": "دوري أبطال آسيا للنخبة", "ksa.kings.cup": "كأس خادم الحرمين الشريفين", "ksa.super_cup": "كأس السوبر السعودي", "uefa.nations": "دوري الأمم الأوروبية", "fifa.worldq.uefa": "تصفيات كأس العالم", "fifa.world": "كأس العالم", "uefa.euroq": "تصفيات كأس أمم أوروبا", "uefa.euro": "كأس أمم أوروبا", "fifa.friendly": "مباراة دولية ودية", "club.friendly": "مباراة ودية" };
export const LG_EN = { "ksa.1": "Saudi Pro League", "afc.champions": "AFC Champions League Elite", "ksa.kings.cup": "Saudi King's Cup", "ksa.super_cup": "Saudi Super Cup", "uefa.nations": "UEFA Nations League", "fifa.worldq.uefa": "World Cup qualifiers", "fifa.world": "FIFA World Cup", "uefa.euro": "UEFA Euro", "fifa.friendly": "International friendly", "club.friendly": "Club friendly" };

const link = (env, ar) => siteOrigin(env) + (ar ? "/ar" : "");

/** The goal message, in Arabic or English. Goal 1000 has its own fixed text. */
export function alertText(env, g, ar, tpl) {
  const left = 1000 - g.total;
  const site = link(env, ar);
  const line = g.score ? `\n🆚 ${g.score}${g.minute ? " · " + g.minute : ""}` : "";
  if (g.total === 1000) {
    return ar
      ? `🐐 الألفية!\n\nكريستيانو رونالدو سجّل الهدف رقم 1000 في مسيرته${line}\nأول لاعب في التاريخ يوصل للألف 👑\n\n${site}`
      : `🐐 1,000!\n\nCristiano Ronaldo has scored goal number 1,000${line}\nThe first player in history to get there 👑\n\n${site}`;
  }
  if (left > 0) {
    const t = (tpl && tpl[ar ? "ar" : "en"]) || DEFAULT_TPL[ar ? "ar" : "en"];
    return fillTpl(t, { total: fmt(g.total), left: String(left), goals_word: ar ? arNoun(left) : enNoun(left), match: line, score: g.score || "", minute: g.minute || "", link: site });
  }
  const tail = ar ? "👑 ما زال يكتب التاريخ بعد الألف" : "👑 Still counting after 1,000";
  return ar
    ? `⚽️ الدون سجّـل!\n\nالهدف رقم ${fmt(g.total)} في مسيرته${line}\n\n${tail}\n\n${site}`
    : `⚽️ Ronaldo scores!\n\nCareer goal #${fmt(g.total)}${line}\n\n${tail}\n\n${site}`;
}

/** The message sent when a goal that was already counted is taken back (VAR, or ESPN removes it). */
export function cancelText(env, g, ar, tpl) {
  const left = Math.max(0, 1000 - g.total);
  const k = ar ? "car" : "cen";
  return fillTpl((tpl && tpl[k]) || DEFAULT_TPL[k], {
    total: fmt(g.total), left: String(left), goals_word: ar ? arNoun(left) : enNoun(left),
    match: g.score ? `\n🆚 ${g.score}${g.minute ? " · " + g.minute : ""}` : "",
    score: g.score || "", minute: g.minute || "", link: link(env, ar),
  });
}

/** Reminder two hours before a match. teamAr names the opponent in Arabic. */
export function preMatchText(env, m, ar, teamAr) {
  const me = m.team === "por" ? (ar ? "البرتغال" : "Portugal") : (ar ? "النصر" : "Al Nassr");
  const opp = ar ? m.oppAr || teamAr(m.opp) : m.opp;
  const [h, a] = m.home === 0 ? [opp, me] : [me, opp];
  const t = new Date(Date.parse(m.date) + 3 * 3600e3);
  const hh = t.getUTCHours(), mm = String(t.getUTCMinutes()).padStart(2, "0"), h12 = hh % 12 || 12;
  const lg = String(m.league || "").toLowerCase();
  const comp = ar ? (AR_LG[lg] || m.leagueNameAr || m.leagueName || "") : (m.leagueName || LG_EN[lg] || "");
  return ar
    ? `⏰ باقي ساعتين على مباراة الدون!\n\n🆚 ${h} ضد ${a}${comp ? `\n🏆 ${comp}` : ""}\n🕗 الساعة ${h12}:${mm} ${hh < 12 ? "ص" : "م"} بتوقيت السعودية\n\nتابع العداد مباشر 👇\n${link(env, true)}`
    : `⏰ Ronaldo plays in 2 hours!\n\n🆚 ${h} vs ${a}${comp ? `\n🏆 ${comp}` : ""}\n🕗 Kick-off ${h12}:${mm} ${hh < 12 ? "AM" : "PM"} (Saudi time)\n\nFollow the live count 👇\n${link(env, false)}`;
}

/** Calls the Telegram API. In preview mode it never leaves the Worker. */
export async function tg(env, method, body) {
  if (!botOn(env)) return { ok: false, description: env.MODE === "production" ? "no token" : "preview mode: bot is off" };
  const r = await fetch(`${env.TG_BASE || "https://api.telegram.org"}/bot${env.Telegram_Bot_Token}/${method}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  });
  return r.json().catch(() => ({ ok: false, status: r.status }));
}

/** The secret Telegram sends with every update, so only Telegram can call /api/telegram. */
export const hookSecret = (env) => sha("tg:" + env.Telegram_Bot_Token);

/** Telegram ids of the admins (Worker secret ADMIN_IDS, comma separated). */
export const adminIds = (env) => String(env.ADMIN_IDS || "").split(",").map((x) => x.trim()).filter(Boolean);

/** Handles one message sent to the bot: /start, /stop, /status, /english, /arabic, and admin commands. */
export async function onUpdate(g, u) {
  const env = g.env;
  const m = u.message;
  if (!m || !m.chat || m.chat.type !== "private" || typeof m.text !== "string") return;
  const chat = m.chat.id;
  const [cmd0, ...args] = m.text.trim().split(/\s+/);
  const cmd = cmd0.toLowerCase().replace(/@.*$/, "");
  const sub = g.sql.exec("SELECT lang FROM subs WHERE chat = ?", chat).toArray()[0];
  const ar = sub ? sub.lang === "ar" : !/^en/i.test(m.from?.language_code || "");
  const s = g.status();
  const reply = (text) => g.reply(chat, text);
  const now = ar
    ? `حالياً: ${fmt(s.total)} ${arNoun(s.total)}${s.left ? `، باقي ${s.left} ${arNoun(s.left)} على الألفية` : ""}.`
    : `Right now: ${fmt(s.total)} goals${s.left ? `, ${s.left} to go to 1,000` : ""}.`;

  if (cmd === "/start") {
    g.sql.exec("INSERT INTO subs (chat, lang, since) VALUES (?, ?, ?) ON CONFLICT(chat) DO NOTHING", chat, ar ? "ar" : "en", Date.now());
    return reply(ar
      ? `أهلاً 👋 تم تفعيل التنبيهات ✅\nكل ما سجّل الدون بيوصلك تنبيه هنا.\n\n${now}\n\nللإيقاف أرسل /stop\nFor English send /english`
      : `Hi 👋 Alerts are on ✅\nYou'll get a message here every time Ronaldo scores.\n\n${now}\n\nTo stop, send /stop\nللعربية أرسل /arabic`);
  }
  if (cmd === "/english" || cmd === "/arabic") {
    const lang = cmd === "/arabic" ? "ar" : "en";
    g.sql.exec("INSERT INTO subs (chat, lang, since) VALUES (?, ?, ?) ON CONFLICT(chat) DO UPDATE SET lang = excluded.lang", chat, lang, Date.now());
    return reply(lang === "ar" ? "تمام، التنبيهات بالعربي ✅" : "Done, alerts will be in English ✅");
  }
  if (cmd === "/stop") {
    g.sql.exec("DELETE FROM subs WHERE chat = ?", chat);
    return reply(ar ? "تم إيقاف التنبيهات. ترجّع متى ما بغيت بـ /start" : "Alerts are off. Send /start any time to turn them back on.");
  }
  if (cmd === "/status") return reply(now);
  if (cmd === "/id") return reply(String(chat));

  if (adminIds(env).includes(String(chat))) {
    if (cmd === "/stats") {
      const n = g.sql.exec("SELECT COUNT(*) AS n FROM subs").one().n;
      const q = g.sql.exec("SELECT COUNT(*) AS n FROM outbox").one().n;
      const live = g.sql.exec("SELECT event, league, kickoff, counted FROM matches WHERE done = 0 ORDER BY kickoff LIMIT 3").toArray()
        .map((x) => `${x.league} ${x.event} ${new Date(x.kickoff).toISOString().slice(0, 16)}Z counted=${x.counted}`).join("\n");
      const logs = g.sql.exec("SELECT t, msg FROM log ORDER BY t DESC LIMIT 5").toArray()
        .map((x) => new Date(x.t).toISOString().slice(5, 16) + " " + x.msg).join("\n");
      return reply(`Subscribers: ${n}\nQueued: ${q}\nTotal: ${s.total} (por ${s.por}, nas ${s.nas})\n\nNext:\n${live || "-"}\n\nLog:\n${logs || "-"}`);
    }
    if (cmd === "/test") return reply(alertText(env, { total: s.total + 1, score: "Al Nassr 1–0 Test FC", minute: "58'" }, ar, g.settings().tpl));
    if (cmd === "/delay" && /^\d+(\.\d+)?$/.test(args[0] || "")) {
      const st = g.saveSettings({ delaySec: +args[0] * 60 });
      return reply(`⏱ ${st.delaySec / 60} min wait before a goal is sent`);
    }
    if (cmd === "/goal") {
      const team = ["por", "nas"].includes(args[0]) ? args.shift() : "nas";
      g.addGoal({ team, score: args.join(" "), minute: "" }, false, "admin");
      return reply(`✅ ${g.state().total} — sending to subscribers`);
    }
    if (cmd === "/undo") return reply(`↩️ ${g.undoGoal(args[0], "admin").total} (no message sent)`);
    if (cmd === "/asof" && /^\d{4}-\d{2}-\d{2}$/.test(args[0] || "")) {
      const st = g.state(); st.asof = args[0]; g.setState(st, "admin");
      const last = g.kv("last");
      if (last && last.total > st.total) g.del("last");
      return reply(`✔️ figures as of ${st.asof} (no message sent)`);
    }
    if (cmd === "/set" && /^\d+$/.test(args[0] || "")) {
      const st = g.state(); const d = +args[0] - st.total;
      st.total = +args[0]; st.nas = Math.max(0, st.nas + d); g.setState(st, "admin");
      return reply(`✔️ total ${st.total}, Al Nassr ${st.nas}, Portugal ${st.por} (no message sent)`);
    }
  }
  return reply(ar ? `${now}\n\n/start تفعيل · /stop إيقاف` : `${now}\n\n/start on · /stop off`);
}
