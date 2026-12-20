# CR7 Goals

No player in history has ever scored 1,000 official goals, and Cristiano Ronaldo is now only a handful away. This fan page follows that chase goal by goal: a live count of every official goal, where each one came from, the legendary moments you can watch again, and the matches where the next goals could come.

- **Live site:** https://cr7-goals.com (this branch, `main`; Worker `cr7-goals`, `MODE=production`)
- **Test copy:** branch `v2` at https://v2.cr7-goals.com (Worker `cr7-goals-v2`, `MODE=preview`, bot off, hidden from search engines)
- **Backup of the site before this version:** branch `main-backup`

## What's on the page
One page in English (`/`) and one in Arabic (`/ar`). Every section is one screen tall on a computer.

| Section | What you see |
|---|---|
| Hero | The live total, the road to 1,000 bar, the photo and the Telegram alerts button |
| Road to 1000 | A meter from 0 to 1,000 and the key numbers (Portugal, clubs, goals left) |
| Upcoming matches | Al Nassr and Portugal's next matches in Saudi time; a card turns live during a match |
| Iconic goals | Ten legendary goals; tap a card to watch it |
| Last ten goals | The newest goals first, added after every match |
| Trophy cabinet | Each title, how many times, and the years |
| Goals by team | Each team's goals and its share of the total |
| Results | His latest matches, with the goal numbers he scored in them |
| Questions | Short answers with live numbers |

## How it works
- **Data first.** Every text, link, image and section lives in `Assets/Data/Site.json`, in English and Arabic. The admin page saves edits in a Durable Object (`Content`); the site uses that copy and falls back to the file.
- **One renderer.** `Assets/JS/Render.js` builds every section from the data, one template per section type. The Worker runs it to send finished HTML (with the live numbers already in it), and the browser runs the same code for live updates.
- **Live numbers.** A cron runs every minute and reads ESPN (free, no key). A goal counts after it has stood for 3 minutes (VAR). The upcoming matches and results refresh every 3 hours and after each match.
- **Checks before a number is shown.** Portugal + Al Nassr + the other clubs must equal the total, the count never drops without a reason, a jump of more than 5 is refused, and, when `VERIFY_URL` is set (only on the v2 test copy), the total must match a second source. When a check fails, the site keeps the last confirmed number and the admin page shows an alert. Every number keeps its source and the time it was last confirmed.
- **Human control.** In the admin, a number can be pinned (it wins over automation), and automation can be paused and resumed for the whole site or one part (goals, matches, live card, links).
- **Links are checked daily** (YouTube videos and outside links).
- **Telegram bot** [@CR7roadto1000Bot](https://t.me/CR7roadto1000Bot) sends goal alerts. It runs here (`MODE` is `production` and the bot token is set): /start, /stop, /status, /english, /arabic for everyone, admin commands for the ids in `ADMIN_IDS`, goal and cancel messages, and a reminder 2 hours before each match. On the v2 test copy it is off: it sends nothing and never touches the webhook.

## Admin page
`/admin`, in Arabic, behind the `ADMIN_PASSWORD` Worker secret (checked on the server; 3 wrong tries lock that address for 15 minutes; the session cookie is HttpOnly and Secure). Without the secret the page stays locked.

Tabs: overview, sections (order by drag and drop, show or hide, edit every text and card in both languages), page parts (banner, header, footer, 404, labels), design (every token with a live preview), SEO (titles, descriptions, share image, verification codes, with Google and share previews), automation (sources, alerts, pins, pause and resume, link checks), goals and matches, Telegram bot, visitors, and versions and backups (restore, export, import, images). Edits are saved as a draft, previewed, then published; the last 30 published versions are kept.

## Design system
`Assets/CSS/Tokens.css` holds every colour, size, space, radius, shadow and timing as a custom property; the other files only use those tokens. Two fonts per language, served from this site (`Assets/Fonts`, SIL Open Font License): Big Shoulders Display and Inter for English, Noto Kufi Arabic and Noto Sans Arabic for Arabic.

## Project structure
```
index.html, ar.html, 404.html  page templates (the Worker fills them)
favicon.ico
Assets/
  CSS/Tokens.css               design tokens (all values)
  CSS/Base.css                 reset and base elements
  CSS/Layout.css               page, header, sections, hero layout
  CSS/Components.css           buttons, cards, matches, carousels, FAQ...
  CSS/Main.css                 loads the four files above
  CSS/Fonts.css                the site's fonts
  CSS/Admin.css                admin page
  Data/Site.json               all content, both languages
  Fonts/                       font files and their licence
  Icons/                       favicon and app icons
  Images/                      hero photo (and its phone size), share image, trophies
  JS/Render.js                 builds the sections (Worker and browser)
  JS/Schema.js                 what each section and field is, and the checks
  JS/Main.js                   page behaviour (hero fit, carousels, video, live)
  JS/Live.js                   live updates from /api/live
  JS/Admin.js                  admin page
Source/
  Worker.js                    routes and the minute cron
  Pages.js                     pages, theme.css, robots.txt, sitemap.xml, manifest, 404
  Goals.js                     Durable Object: count, matches, bot subscribers
  Watch.js                     ESPN watching (live goals, schedules)
  Espn.js                      ESPN requests and parsing
  Automation.js                checks, sources, pins, pause/resume, link checks
  Content.js                   Durable Object: site data, versions, images, admin sessions
  Admin.js, AdminPage.js       admin API and page
  Bot.js                       Telegram bot (production only)
  Visits.js                    Durable Object: visitor counter
  Util.js                      small shared helpers
wrangler.jsonc                 Worker settings
.dev.vars.example              names of the secrets (no values)
MIGRATION.md                   how v2 replaced the old site (20 Dec 2026)
```

## Endpoints
`/api/goals` (count), `/api/matches` (fixtures and results), `/api/live` (everything the page needs), `/api/site` (site data), `/api/visits`, `/api/telegram` (bot webhook, production only), `/sitemap.xml`, `/robots.txt`, `/site.webmanifest`, `/theme.css`.

## Settings and secrets
- `wrangler.jsonc` vars: `MODE` (`production` here, `preview` on v2), `SITE_ORIGIN` (`https://cr7-goals.com` here). v2 also sets `VERIFY_URL`.
- Worker secrets (never in the repository): `ADMIN_PASSWORD`, `Telegram_Bot_Token` and `ADMIN_IDS` on `cr7-goals`; only `ADMIN_PASSWORD` on `cr7-goals-v2` (never add the bot token there).
- Local runs: copy `.dev.vars.example` to `.dev.vars`, fill it in, then `npx wrangler dev`. `.dev.vars` is ignored by git.

## Deploy
Every push to `main` deploys to cr7-goals.com, and every push to `v2` deploys to v2.cr7-goals.com, through Cloudflare Workers Builds. No build step: edit the files and push. Try changes on `v2` first when they touch the Worker. Never change the live numbers in the HTML; they come from the Worker.

The Durable Objects keep their names (`Counter`, `Goals`, and the newer `Content`): renaming or deleting one would lose the visitors, the count or the bot subscribers. To go back to the old site, restore the files from `main-backup` in a normal commit; the data stays in the Worker.

Made by **GRAVITAS**
