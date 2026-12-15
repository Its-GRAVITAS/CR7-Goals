# CR7 Goals

No player in history has ever scored 1,000 official goals, and Cristiano Ronaldo is now only a handful away. This fan page follows that chase goal by goal: a live count of every official goal he has scored, where each one came from, the legendary moments you can watch again, and the matches where the next goals could come. Open it before every Al Nassr game and watch the road to 1,000 get shorter.

**Live site:** https://cr7-goals.com

## What's covered
Every official goal of his career, from Sporting CP to Al Nassr and Portugal:

| Section | What you see |
|---|---|
| Goal counter | His total official goals, updated automatically when he scores |
| Numbers | Goals for Portugal, goals for clubs and goals left to 1,000 |
| Iconic goals | 10 legendary goals, from the Moscow header (2008) to goal 900 (2024) |
| Trophy cabinet | 5 Champions Leagues, 5 Ballon d'Ors, Euro 2016, 2 Nations Leagues, league titles in England, Spain, Italy and Saudi Arabia, and more |
| Goals by team | Sporting CP · Manchester United · Real Madrid · Juventus · Al Nassr · Portugal |
| Road to 1000 | A progress meter and the upcoming matches for Al Nassr and Portugal |
| Latest goal | His most recent matches, results and goal numbers, updated automatically |

The goal count, matches and results update automatically from ESPN. Club totals, iconic goals and trophies come from match reports, ESPN and Sports Mole.

## Features
- **Live goal count:** the total, the numbers and the progress meter update by themselves after each of his goals.
- **Goal counter:** an animated count of his official career goals and how far he is from 1,000.
- **Iconic goals:** tap any card to watch the goal on YouTube.
- **Trophy cabinet:** each title with the years he won it.
- **Goals by team:** each team's goals and its share of his total.
- **Road to 1000:** a progress meter plus the next matches where the goals can come.
- **Arabic / English:** a full English page and a full Arabic page, one tap apart.
- **Visitor counter:** people today and in total. Each visitor counts once a day, and bots, crawlers and link previews are left out.
- **No sign-up:** just open it, and the site works well on phones.

## How it works
- **Cloudflare Worker** (`Source/Worker.js`) serves the pages and keeps the live data in Durable Objects.
- **ESPN** (free, unofficial API): a cron every minute watches Al Nassr's and Portugal's matches. When one of Ronaldo's goals has stood for 3 minutes (VAR), the count goes up and the Telegram bot messages every subscriber. Every 3 hours, and right after each match, it also refreshes the upcoming matches, recent results and the latest goal on the site.
- **Telegram bot** [@CR7roadto1000Bot](https://t.me/CR7roadto1000Bot): goal alerts in private messages, in Arabic or English.
- **APIs:** `/api/goals` (live count), `/api/matches` (fixtures and results), `/api/visits` (visitor counter), `/api/telegram` (bot webhook).
- **Admin page:** `/admin`, behind the `ADMIN_PASSWORD` Worker secret: visitors and page views per day, page, country, city, OS, browser, device, referrer, language, hour, filtered bots and the Telegram bot.
- **Deploys** happen automatically on every push: `main` goes to cr7-goals.com, `v2` goes to v2.cr7-goals.com (a test copy, hidden from search engines).

## Project structure
```
index.html                     English page
ar.html                        Arabic page
404.html                       "page not found" page (both languages)
favicon.ico                    browser icon
site.webmanifest               app info for phones
sitemap.xml                    page list for search engines
Assets/
  CSS/Main.css                 styles (shared by both pages)
  JS/AppEnglish.js             content and interactions, English page
  JS/AppArabic.js              content and interactions, Arabic page
  JS/VisitorCounter.js         visitor counter
  Icons/                       favicon and app icons (red 7)
  Images/RonaldoClubs.webp     hero photo
  Images/Share.jpg             preview image for links shared on WhatsApp, X, etc.
  Images/Trophies/             trophy photos
Source/
  Worker.js                    Cloudflare Worker: pages, live count, ESPN, Telegram bot, APIs
  AdminPage.js                 the /admin page (visitor stats)
wrangler.jsonc                 Cloudflare Worker settings
```
No build step: edit the files directly and push. The goal count is live, so never change the numbers in the HTML by hand; use the bot's admin commands instead.

Made by **GRAVITAS**
