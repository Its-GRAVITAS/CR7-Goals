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
| Road to 1000 | A progress meter and Al Nassr's upcoming matches |
| Latest goal | His most recent matches, results and goals |

Figures come from match reports, ESPN and Sports Mole, and each page shows the date they were last checked.

## Features
- **Live goal count:** the total, the numbers and the progress meter update by themselves after each of his goals.
- **Goal counter:** an animated count of his official career goals and how far he is from 1,000.
- **Iconic goals:** tap any card to watch the goal on YouTube.
- **Trophy cabinet:** each title with the years he won it.
- **Goals by team:** each team's goals and its share of his total.
- **Road to 1000:** a progress meter plus the next matches where the goals can come.
- **Arabic / English:** a full English page and a full Arabic page, one tap apart.
- **Telegram goal alerts:** the @CR7roadto1000Bot bot messages every subscriber when he scores.
- **Visitor counter:** visits today and in total.
- **Search and sharing:** titles and descriptions in both languages, hreflang, structured data, a sitemap and share cards for WhatsApp and X.
- **No sign-up:** just open it, and the site works well on phones.

## Project structure
```
index.html                       English page (https://cr7-goals.com/)
ar.html                          Arabic page (https://cr7-goals.com/ar)
404.html                         page shown for a missing address
sitemap.xml                      list of both pages for search engines
site.webmanifest, favicon.ico    app name and icons
Assets/
  CSS/Main.css                   styles (shared by both pages)
  Icons/                         favicon and home screen icons
  Images/RonaldoClubs.webp       hero photo (Ronaldo in five shirts)
  Images/Ronaldo.webp            earlier hero photo, not used now
  Images/Share.jpg               picture shown when the link is shared
  Images/Trophies/               trophy photos
  JS/AppEnglish.js               content and interactions for the English page
  JS/AppArabic.js                content and interactions for the Arabic page
  JS/VisitorCounter.js           visitor counter (visits to this site only)
worker.js                        Cloudflare Worker: serves the site, robots.txt, the live goal count, the Telegram bot and the visitor counter
wrangler.jsonc                   Cloudflare Worker settings
```
A static site hosted on Cloudflare Workers, with no build step: every file is edited directly. Matches, results and the goals by team live in the two App files; the live goal count is kept by `worker.js`.

Made by **GRAVITAS**
