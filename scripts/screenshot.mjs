#!/usr/bin/env node
/**
 * Regenerates .github/screenshot.png from the live homepage.
 *
 * Needs Node 20+ (Playwright's requirement) — the rest of the project
 * targets Node 18.20.8, so switch just for this one command:
 *
 *   nvm use 20 && npm run screenshot
 *
 * Reuses a dev server if one's already running on :4321; otherwise
 * starts one temporarily and shuts it down when done.
 */
import { execSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(import.meta.url), '../..');
const PORT = 4321;
const BASE = `http://localhost:${PORT}`;
const OUT_PATH = path.join(ROOT, '.github', 'screenshot.png');
const LIB_CACHE = path.join(ROOT, '.cache', 'chromium-libs');

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

const nodeMajor = parseInt(process.versions.node.split('.')[0], 10);
if (nodeMajor < 20) {
  fail(
    `This script needs Node 20+ (Playwright's requirement) — currently running ${process.version}.\n` +
      `  The site itself still targets Node 18.20.8; just switch for this one command:\n\n` +
      `    nvm use 20 && npm run screenshot\n`
  );
}

const { chromium } = await import('playwright');

console.log('› Checking Playwright\'s Chromium install...');
execSync('npx playwright install chromium', { cwd: ROOT, stdio: 'inherit' });

// Some minimal Linux boxes are missing a few shared libs Chromium needs
// (libnspr4, libnss3, libasound2) that normally come from
// `playwright install-deps` (which needs sudo). Work around it by
// downloading + extracting just those .debs locally — no root needed.
// On a normal dev machine this whole block is a no-op (nothing missing).
function ensureChromiumLibs() {
  const execPath = chromium.executablePath();
  let missing = [];
  try {
    const lddOut = execSync(`ldd "${execPath}"`, { encoding: 'utf8' });
    missing = lddOut
      .split('\n')
      .filter((line) => line.includes('not found'))
      .map((line) => line.trim().split(' ')[0]);
  } catch {
    // ldd missing entirely (e.g. macOS) — nothing we can/need to do here.
    return null;
  }
  if (missing.length === 0) return null;

  console.log(`› Chromium is missing shared libs: ${missing.join(', ')}`);
  const extracted = path.join(LIB_CACHE, 'extracted');
  const marker = path.join(LIB_CACHE, '.done');
  if (!existsSync(marker)) {
    console.log('› Downloading + extracting locally (no sudo needed)...');
    mkdirSync(LIB_CACHE, { recursive: true });
    try {
      execSync('apt-get download libnspr4 libnss3 libasound2t64', {
        cwd: LIB_CACHE,
        stdio: 'inherit',
      });
    } catch {
      fail(
        'Could not download the missing libs via apt-get. If this is not a ' +
          'Debian/Ubuntu box, install Chromium\'s dependencies manually — see ' +
          'https://playwright.dev/docs/browsers#install-system-dependencies'
      );
    }
    mkdirSync(extracted, { recursive: true });
    const debs = readdirSync(LIB_CACHE).filter((f) => f.endsWith('.deb'));
    for (const deb of debs) {
      execSync(`dpkg -x "${deb}" "${extracted}"`, { cwd: LIB_CACHE, stdio: 'inherit' });
    }
    writeFileSync(marker, new Date().toISOString());
  }
  return path.join(extracted, 'usr', 'lib', 'x86_64-linux-gnu');
}

const libDir = ensureChromiumLibs();
if (libDir) {
  process.env.LD_LIBRARY_PATH = [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
}

async function isServerUp() {
  try {
    const res = await fetch(BASE);
    return res.ok;
  } catch {
    return false;
  }
}

let startedServer = null;
if (await isServerUp()) {
  console.log(`› Reusing dev server already running on :${PORT}`);
} else {
  console.log('› Starting dev server...');
  startedServer = spawn('npm', ['run', 'dev', '--', '--port', String(PORT)], {
    cwd: ROOT,
    stdio: 'ignore',
    detached: true,
  });
  const deadline = Date.now() + 30_000;
  while (!(await isServerUp())) {
    if (Date.now() > deadline) fail('Dev server did not come up within 30s.');
    await new Promise((r) => setTimeout(r, 500));
  }
}

console.log('› Capturing screenshot...');
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1450 } });
await page.emulateMedia({ reducedMotion: 'reduce' }); // freezes the scroll-reveal animation in its settled state
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForSelector('h1');

// Native lazy-loading can leave below-the-fold images undecoded at capture
// time, showing up as blank tiles — force them all to load first.
await page.evaluate(async () => {
  const imgs = Array.from(document.querySelectorAll('img'));
  imgs.forEach((img) => {
    img.loading = 'eager';
  });
  await Promise.all(imgs.map((img) => img.decode().catch(() => {})));
});
await page.waitForTimeout(150);

// Clipped ~55px short of the full viewport height: this sandbox renders a
// stray viewport-pinned overlay right at the bottom edge (not part of the
// site — some notification/IME artifact from the headless capture
// environment itself). Harmless to trim; on a clean machine this just
// crops a sliver of empty page background.
mkdirSync(path.dirname(OUT_PATH), { recursive: true });
await page.screenshot({
  path: OUT_PATH,
  clip: { x: 0, y: 0, width: 1440, height: 1395 },
});
await browser.close();

if (startedServer) {
  try {
    process.kill(-startedServer.pid);
  } catch {
    // already exited — fine
  }
}

console.log(`✓ Saved ${path.relative(ROOT, OUT_PATH)}`);
