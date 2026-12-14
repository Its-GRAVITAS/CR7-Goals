# CR7 Goals

No player in history has ever scored 1,000 official goals, and Cristiano Ronaldo is now only a handful away. This fan page follows that chase goal by goal: a big live count of every official goal he has scored, where each one came from, the legendary moments you can watch again, and the matches where the next goals could come. Open it before every Al Nassr game and watch the road to 1,000 get shorter.

**Live site:** https://its-gravitas.github.io/CR7-Goals/

## Features
- **Goal counter:** an animated count of his official career goals and how far he is from 1,000.
- **Key numbers:** goals for Portugal, goals for clubs and goals left to 1,000.
- **Ten iconic goals:** the most famous goals of his career, each one playable on YouTube with one tap.
- **Trophy cabinet:** his major titles and Ballon d'Ors, with the years he won them.
- **Goals by team:** how his goals split across Sporting, Manchester United, Real Madrid, Juventus, Al Nassr and Portugal.
- **Road to 1000:** a progress meter plus Al Nassr's upcoming matches.
- **Latest goal:** his most recent matches, results and goals.
- **English / Arabic:** a full English page and a full Arabic page.
- **Visitor counter:** visits today and in total.

## Project structure
```
index.html                          English page
ar.html                             Arabic page
Assets/
  CSS/Main.css                      styles (shared by both pages)
  JS/AppEnglish.js                  content and interactions for the English page
  JS/AppArabic.js                   content and interactions for the Arabic page
  JS/VisitorCounter.js              visitor counter
  Images/Ronaldo.webp               hero photo
  Images/Trophies/                  trophy photos
worker.js                           Cloudflare Worker: serves the site and the visitor counter API
wrangler.jsonc                      Cloudflare Worker settings
```
A static site with no build step: edit the files directly. Goal numbers, matches and results live in the two App files.

Made by **GRAVITAS**
