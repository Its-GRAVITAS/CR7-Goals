// =====================================================================
// Content.js: the Durable Object "Content" (new in v2, migration v3).
// It keeps the admin's copy of the site data (published and draft), the
// last 30 published versions, uploaded images, admin sessions and the
// login lock. Site.json is the default when nothing is saved.
// =====================================================================
import { DurableObject } from "cloudflare:workers";
import SITE from "../Assets/Data/Site.json";
import BASE from "./SiteBase.json"; // Site.json as it was at the 22 Dec 2026 publish, the last one saved without its own base
import { mergeSite, mergeOver, validateSite } from "../Assets/JS/Schema.js";
import { randomId, sha, riyadhDay } from "./Util.js";

const KEEP_VERSIONS = 30;
const KEEP_BACKUPS = 14;
const SESSION_DAYS = 7;
/** Bytes to base64 and back, for images inside the backup file. */
const toB64 = (buf) => {
  const u = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

export const LOGIN_TRIES = 3, LOCK_MIN = 15;
const FAILS_HOUR = 100; // wrong passwords an hour from all addresses together, then the login rests until the hour ends
const MEDIA_MAX = 1.8 * 1024 * 1024; // one SQLite value holds up to 2 MB
const MEDIA_TYPES = ["image/webp", "image/avif", "image/jpeg", "image/png", "image/x-icon", "image/vnd.microsoft.icon"];

/** What an image file starts with, so a file only named as an image is refused. */
function looksLike(type, bytes) {
  const b = new Uint8Array(bytes), s = String.fromCharCode(...b.subarray(0, 12));
  if (type === "image/png") return s.startsWith("\x89PNG");
  if (type === "image/jpeg") return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (type === "image/webp") return s.startsWith("RIFF") && s.slice(8, 12) === "WEBP";
  if (type === "image/avif") return s.slice(4, 8) === "ftyp";
  return b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0; // ico
}

export class Content extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS versions (id INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER NOT NULL, note TEXT NOT NULL, doc TEXT NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, type TEXT NOT NULL, name TEXT NOT NULL, size INTEGER NOT NULL, t INTEGER NOT NULL, data BLOB NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, exp INTEGER NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS locks (ip TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS backups (day TEXT PRIMARY KEY, t INTEGER NOT NULL, data TEXT NOT NULL)");
    // One-time repair: the old visitor switch saved a whole copy of the site as "live"
    // without publishing, which froze every text at that day's Site.json. Such a copy
    // (sections inside, never published) is kept in the history and cut down to the switch.
    const live = this.kv("live");
    if (live?.sections && !this.kv("publishedAt", 0)) {
      this.keepVersion("قبل تصحيح نسخة زر عداد الزوار");
      this.setKv("live", { footer: { showVisits: live.footer?.showVisits ?? SITE.footer?.showVisits } });
    }
  }
  get sql() { return this.ctx.storage.sql; }
  kv(k, fb = null) { const r = this.sql.exec("SELECT v FROM kv WHERE k = ?", k).toArray()[0]; return r ? JSON.parse(r.v) : fb; }
  setKv(k, v) { this.sql.exec("INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", k, JSON.stringify(v)); }
  del(k) { this.sql.exec("DELETE FROM kv WHERE k = ?", k); }

  /* ===== Site data ===== */

  /** The site as visitors see it (draft=true: the admin's unpublished copy). */
  site(draft = false) {
    const d = draft ? this.kv("draft") : null;
    return d ? this.draftSite(d) : mergeOver(this.kv("liveBase") || BASE, this.kv("live"), SITE);
  }
  draftSite(d) { return mergeOver(this.kv("draftBase") || BASE, d, SITE); }

  /** The site and when its published data last changed. */
  page(draft = false) { return { site: this.site(draft), stamp: this.kv("publishedAt", 0) }; }

  /** Everything the admin editor needs. */
  editorState() {
    const draft = this.kv("draft");
    return {
      defaults: SITE, live: this.site(false), draft: draft ? this.draftSite(draft) : null,
      publishedAt: this.kv("publishedAt", 0), draftAt: draft ? this.kv("draftAt", 0) : 0,
      versions: this.sql.exec("SELECT id, t, note FROM versions ORDER BY id DESC LIMIT ?", KEEP_VERSIONS).toArray(),
      backups: this.listBackups(),
    };
  }

  /** Saves the admin's working copy after checking it. */
  saveDraft(doc) {
    const errs = validateSite(doc);
    if (errs.length) return { ok: false, errors: errs };
    this.setKv("draft", doc);
    this.setKv("draftBase", SITE); // what this copy was made from (see mergeOver)
    this.setKv("draftAt", Date.now());
    return { ok: true, draftAt: this.kv("draftAt") };
  }

  /** Publishes the draft. The copy it replaces goes to the version history. */
  publish(note = "") {
    const draft = this.kv("draft");
    if (!draft) return { ok: false, msg: "ما فيه تعديلات للنشر" };
    const errs = validateSite(draft);
    if (errs.length) return { ok: false, errors: errs };
    this.keepVersion(note || "قبل النشر");
    this.setKv("live", draft);
    this.setKv("liveBase", this.kv("draftBase") || BASE);
    this.setKv("publishedAt", Date.now());
    this.del("draft");
    this.del("draftBase");
    this.del("draftAt");
    return { ok: true, publishedAt: this.kv("publishedAt") };
  }

  /** Stores the current published copy in the history and trims it to the last 30. */
  keepVersion(note) {
    this.sql.exec("INSERT INTO versions (t, note, doc) VALUES (?, ?, ?)", Date.now(), String(note).slice(0, 120), JSON.stringify(this.site(false)));
    this.sql.exec("DELETE FROM versions WHERE id NOT IN (SELECT id FROM versions ORDER BY id DESC LIMIT ?)", KEEP_VERSIONS);
  }

  discardDraft() { this.del("draft"); this.del("draftBase"); this.del("draftAt"); return { ok: true }; }

  /** Shows or hides the footer visitor counter at once, in the published copy and the draft,
      without publishing anything else. Visits are counted either way. */
  setShowVisits(on) {
    on = !!on;
    // Only this one setting is stored: saving the whole merged site here froze every
    // other text at the Site.json of that day, so later Site.json fixes never showed.
    const live = this.kv("live") || {};
    live.footer = { ...(live.footer || {}), showVisits: on };
    this.setKv("live", live);
    const draft = this.kv("draft");
    if (draft) { draft.footer = { ...(draft.footer || {}), showVisits: on }; this.setKv("draft", draft); }
    return { ok: true, on };
  }

  /** Loads an old version (or an imported file) as the draft, so it can be previewed before publishing. */
  restore(id) {
    const r = this.sql.exec("SELECT doc FROM versions WHERE id = ?", +id).toArray()[0];
    if (!r) return { ok: false, msg: "النسخة غير موجودة" };
    return this.saveDraft(JSON.parse(r.doc));
  }
  importDoc(doc) { return this.saveDraft(mergeSite(SITE, doc)); }

  /** Back to Site.json (the current copy is kept in the history first). */
  resetToDefaults() {
    this.keepVersion("قبل الرجوع للافتراضي");
    this.del("live");
    this.del("liveBase");
    this.del("draft");
    this.del("draftBase");
    this.setKv("publishedAt", Date.now());
    return { ok: true };
  }

  /* ===== Nightly backups (the last 14 days) ===== */

  /** True when today (Riyadh) has no backup yet. */
  backupDue() { return !this.sql.exec("SELECT day FROM backups WHERE day = ?", riyadhDay()).toArray().length; }

  /** Stores today's copy: the content (published and draft) and the goals side. Images aren't repeated in it. */
  saveBackup(goals) {
    const data = { kind: "cr7-goals-v2-export", version: 1, exportedAt: new Date().toISOString(), site: this.site(false), draft: this.kv("draft"), goals };
    this.sql.exec("INSERT OR REPLACE INTO backups (day, t, data) VALUES (?, ?, ?)", riyadhDay(), Date.now(), JSON.stringify(data));
    this.sql.exec("DELETE FROM backups WHERE day NOT IN (SELECT day FROM backups ORDER BY day DESC LIMIT ?)", KEEP_BACKUPS);
  }
  listBackups() { return this.sql.exec("SELECT day, t, LENGTH(data) AS size FROM backups ORDER BY day DESC").toArray(); }
  getBackup(day) { return this.sql.exec("SELECT data FROM backups WHERE day = ?", String(day)).toArray()[0]?.data || null; }

  /* ===== Uploaded images ===== */

  /** Stores one image. Only raster formats: an SVG could carry a script. */
  putMedia(type, name, bytes) {
    if (!MEDIA_TYPES.includes(type)) return { ok: false, msg: "نوع الملف غير مسموح (WebP أو AVIF أو JPG أو PNG أو ICO)" };
    if (!bytes || bytes.byteLength > MEDIA_MAX) return { ok: false, msg: "الصورة أكبر من 1.8 ميجا" };
    if (!looksLike(type, bytes)) return { ok: false, msg: "الملف مو صورة فعلية من هذا النوع" };
    const ext = { "image/webp": "webp", "image/avif": "avif", "image/jpeg": "jpg", "image/png": "png" }[type] || "ico";
    const id = `${randomId(8)}.${ext}`;
    this.sql.exec("INSERT INTO media (id, type, name, size, t, data) VALUES (?, ?, ?, ?, ?, ?)", id, type, String(name || id).slice(0, 120), bytes.byteLength, Date.now(), bytes);
    return { ok: true, url: `/Media/${id}` };
  }
  getMedia(id) {
    const r = this.sql.exec("SELECT type, data FROM media WHERE id = ?", id).toArray()[0];
    return r ? { type: r.type, data: r.data } : null;
  }
  listMedia() { return this.sql.exec("SELECT id, type, name, size, t FROM media ORDER BY t DESC").toArray(); }
  deleteMedia(id) { this.sql.exec("DELETE FROM media WHERE id = ?", id); return { ok: true }; }

  /** Every uploaded image as base64, for the backup file (so /Media/ links still work after an import elsewhere). */
  exportMedia() {
    return this.sql.exec("SELECT id, type, name, data FROM media ORDER BY t").toArray().map((r) => ({ id: r.id, type: r.type, name: r.name, data: toB64(r.data) }));
  }

  /** Puts back images from a backup file under the same names. Returns how many were added. */
  importMedia(list) {
    let n = 0;
    for (const m of Array.isArray(list) ? list.slice(0, 500) : []) {
      if (!m || !/^[a-z0-9]{6,32}\.(webp|avif|jpg|png|ico)$/i.test(m.id) || !MEDIA_TYPES.includes(m.type) || typeof m.data !== "string") continue;
      let bytes;
      try { bytes = fromB64(m.data); } catch { continue; }
      if (!bytes.byteLength || bytes.byteLength > MEDIA_MAX || !looksLike(m.type, bytes)) continue;
      this.sql.exec("INSERT OR REPLACE INTO media (id, type, name, size, t, data) VALUES (?, ?, ?, ?, ?, ?)", m.id, m.type, String(m.name || m.id).slice(0, 120), bytes.byteLength, Date.now(), bytes);
      n++;
    }
    return n;
  }

  /* ===== Admin sessions and login lock ===== */

  /** A new random session (the cookie holds only this token, never the password; only its hash is stored). */
  async newSession() {
    const token = randomId(32), exp = Date.now() + SESSION_DAYS * 86400e3;
    this.sql.exec("DELETE FROM sessions WHERE exp < ?", Date.now());
    this.sql.exec("INSERT INTO sessions (token, exp) VALUES (?, ?)", await sha("session:" + token), exp);
    return { token, maxAge: SESSION_DAYS * 86400 };
  }
  async checkSession(token) {
    if (!token) return false;
    // (sessions from before the hash was stored stay valid until they end: at most 7 days)
    const r = this.sql.exec("SELECT exp FROM sessions WHERE token IN (?, ?)", await sha("session:" + token), token).toArray()[0];
    return !!r && r.exp > Date.now();
  }
  async endSession(token) { this.sql.exec("DELETE FROM sessions WHERE token IN (?, ?)", await sha("session:" + token), token || ""); }
  endAllSessions() { this.sql.exec("DELETE FROM sessions"); }

  /** Until when an IP is locked out (0 = not locked). */
  locked(ip) {
    const r = this.sql.exec("SELECT until FROM locks WHERE ip = ?", ip).toArray()[0];
    return r && r.until > Date.now() ? r.until : 0;
  }
  /**
   * Counts a try BEFORE its password is checked, in one step, so tries sent at the same moment
   * can't pass the limit. Returns until = the lock's end when this try is not allowed, or 0.
   */
  loginTry(ip) {
    const now = Date.now(), until = this.locked(ip);
    if (until) return { until };
    const fails = this.kv("loginFails", { at: 0, n: 0 });
    if (now - fails.at < 3600e3 && fails.n >= FAILS_HOUR) return { until: fails.at + 3600e3 };
    const r = this.sql.exec("SELECT n, until FROM locks WHERE ip = ?", ip).toArray()[0] || { n: 0, until: 0 };
    const n = r.until ? 1 : r.n + 1; // (a lock that ended starts over)
    if (n > LOGIN_TRIES) return this.lockLogin(ip, n);
    this.sql.exec("INSERT INTO locks (ip, n, until) VALUES (?, ?, 0) ON CONFLICT(ip) DO UPDATE SET n = excluded.n, until = 0", ip, n);
    return { until: 0, tries: n };
  }
  lockLogin(ip, n) {
    const until = Date.now() + LOCK_MIN * 60e3;
    this.sql.exec("INSERT INTO locks (ip, n, until) VALUES (?, ?, ?) ON CONFLICT(ip) DO UPDATE SET n = excluded.n, until = excluded.until", ip, n, until);
    return { until };
  }
  /** The password of a counted try was wrong: the third one locks the IP for 15 minutes. tell = the admins should hear (at most once an hour). */
  loginFail(ip, tries) {
    const now = Date.now(), fails = this.kv("loginFails", { at: 0, n: 0 });
    this.setKv("loginFails", now - fails.at < 3600e3 ? { ...fails, n: fails.n + 1 } : { at: now, n: 1 });
    if (tries < LOGIN_TRIES) return { until: 0, tries };
    const tell = now - this.kv("lockTold", 0) > 3600e3;
    if (tell) this.setKv("lockTold", now);
    return { ...this.lockLogin(ip, tries), tries, tell };
  }
  loginOk(ip) { this.sql.exec("DELETE FROM locks WHERE ip = ?", ip); }
}
