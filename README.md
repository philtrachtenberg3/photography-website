# Photography Website

A photo-first portfolio, mostly cityscapes and architecture with the
occasional bit of nature. Built with [Astro](https://astro.build) — no
server, no database, just files.

![Homepage screenshot](.github/screenshot.png)

## Running it locally

```bash
npm install
npm run dev
```

Then open the URL it prints (usually `http://localhost:4321`).

To build the static site (output goes to `dist/`):

```bash
npm run build
npm run preview   # serve the built version locally to double check it
```

## Adding a new photo

Two things, every time:

1. **Drop the image file** into `src/assets/photos/`.
   Use the original resolution you export from Lightroom/etc — Astro
   resizes and converts it (to webp/avif) automatically at build time, so
   there's no need to pre-resize.

2. **Create a markdown file** in `src/content/photos/`, one per photo.
   Name it however you like — the filename becomes the photo's URL, e.g.
   `2025-03-new-york-flatiron.md` → `/photos/2025-03-new-york-flatiron`.
   Dating the filename isn't required, just makes the folder easier to
   scan.

   ```markdown
   ---
   title: "Flatiron, late afternoon"
   date: 2025-03-14
   city: "New York"
   country: "USA"
   tags: ["architecture"]
   image: "../../assets/photos/your-file.jpg"
   alt: "Short factual description of what's in the photo, for screen readers"
   ---

   Anything you type here is optional — it shows up as the story on the
   photo's own page, never in the grid. Leave it blank (or delete
   everything after the `---`) for photos that should just speak for
   themselves.
   ```

   Field notes:
   - `date` is when the photo was taken, not when you're adding it.
   - `tags` accepts `architecture`, `nature`, `art`, `street`, or any
     combination — it drives the category filter on the homepage, so pick
     what's actually in frame. To add a new category, add it to the enum
     in `src/content.config.ts` and add a matching button in
     `src/components/FilterBar.astro`.
   - `city` populates the city filter automatically. New cities just
     show up — nothing else to configure.
   - `alt` should describe the photo itself (for accessibility/screen
     readers), separate from the optional story text.

That's it — restart `npm run dev` (or it'll hot-reload) and the new photo
appears on the homepage, sorted newest-first, filterable by its city and
tags.

## Project structure

```
src/
  content/photos/     one markdown file per photo (the data)
  assets/photos/      the actual image files
  components/         Header, Footer, FilterBar, PhotoCard
  layouts/             BaseLayout (the shared <head> + Header/Footer shell)
  pages/
    index.astro        homepage — hero, filter bar, grid
    about.astro
    photos/[slug].astro   generated per-photo detail page
  styles/global.css    design tokens (colors, type, spacing) — light + dark
public/
  fonts/               self-hosted Bricolage Grotesque + Space Grotesk
```

`.github/screenshot.png` is just the README image above — regenerate it
any time the homepage changes noticeably:

```bash
nvm use 20   # Playwright needs Node 20+; the site itself still targets 18.20.8
npm run screenshot
```

Reuses your `npm run dev` server if one's already running, otherwise
starts and stops one itself. First run downloads Chromium (via
Playwright) automatically.

## Deploying

It's a static site — `npm run build` produces plain HTML/CSS/JS in
`dist/`. Any static host works; the easiest are:

- **Netlify** or **Vercel** — connect the repo, build command
  `npm run build`, output directory `dist`. Auto-deploys on every push.
- **Cloudflare Pages** — same idea, typically the cheapest for a
  personal site with modest traffic.

None of these need a paid tier for a personal portfolio's traffic level.

## Node version note

This project is pinned to **Astro 5.18** because the current environment
runs **Node 18.20.8**. Astro 6/7 require Node 20.19+/22+. If you upgrade
Node later, bump `astro` in `package.json` to the latest version and run
`npm install` — the upgrade should be low-friction since content
collections and the project structure here haven't changed across those
majors.
