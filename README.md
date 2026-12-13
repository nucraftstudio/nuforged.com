# nuforged.com
## How the site is built

- Edit the site in `src/app.html` (all pages, texts and styles) and the page titles, descriptions and structured data in `tools/seo.js`.
- Then run `node tools/build.js` (needs Playwright with Chromium). It writes one crawlable `index.html` per page (Hungarian at the root, English under `/en/`), plus `404.html`, `sitemap.xml`, `robots.txt`, `llms.txt` and `og.png`.
- Commit everything and push to `main`; GitHub Pages publishes it.

## Scheduled blog posts

Give a post a `pub:'YYYY-MM-DD'` field in `ALL_POSTS` (src/app.html). It stays hidden until that day
(Budapest time). The GitHub Action `.github/workflows/publish-scheduled-posts.yml` runs every night at
00:10 Budapest time, rebuilds the site and commits only when something changed. Preview a future date
locally with `NF_TODAY=2027-01-10 node tools/build.js` (then rebuild without it before committing).
