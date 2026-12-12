# nuforged.com
## How the site is built

- Edit the site in `src/app.html` (all pages, texts and styles) and the page titles, descriptions and structured data in `tools/seo.js`.
- Then run `node tools/build.js` (needs Playwright with Chromium). It writes one crawlable `index.html` per page (Hungarian at the root, English under `/en/`), plus `404.html`, `sitemap.xml`, `robots.txt`, `llms.txt` and `og.png`.
- Commit everything and push to `main`; GitHub Pages publishes it.
