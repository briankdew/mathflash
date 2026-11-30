// Builds the web app into dist/ and makes it installable ("Add to Home
// Screen"): copies the icons, writes the web manifest and adds the head tags.
//   node scripts/build-web.mjs                 -> live site, /mathflash
//   MF_BASE_URL=/mathflash/preview node ...    -> preview site
// Installing matters for the beta: Safari can erase a website's saved data
// after 7 days without a visit, but not for a site added to the Home Screen.

import { execSync } from 'node:child_process';
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const base = (process.env.MF_BASE_URL ?? '/mathflash').replace(/\/$/, '');
const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'dist');
const pwa = join(root, 'assets', 'pwa');
const BG = '#F4F2E7';

execSync('npx expo export --platform web', {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, MF_BASE_URL: base },
});

for (const file of readdirSync(pwa)) {
  copyFileSync(join(pwa, file), join(dist, file));
}

const manifest = {
  name: 'mathflash',
  short_name: 'mathflash',
  description: 'Math facts, fast: practice fact families until recall is automatic.',
  start_url: `${base}/`,
  scope: `${base}/`,
  display: 'standalone',
  orientation: 'portrait',
  background_color: BG,
  theme_color: BG,
  icons: [
    { src: `${base}/icon-192.png`, sizes: '192x192', type: 'image/png' },
    { src: `${base}/icon-512.png`, sizes: '512x512', type: 'image/png' },
    { src: `${base}/icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
writeFileSync(join(dist, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));

const tags = [
  `<link rel="manifest" href="${base}/manifest.webmanifest" />`,
  `<link rel="apple-touch-icon" href="${base}/apple-touch-icon.png" />`,
  `<meta name="theme-color" content="${BG}" />`,
  '<meta name="apple-mobile-web-app-capable" content="yes" />',
  '<meta name="mobile-web-app-capable" content="yes" />',
  '<meta name="apple-mobile-web-app-title" content="mathflash" />',
  '<meta name="apple-mobile-web-app-status-bar-style" content="default" />',
].join('\n    ');
const indexPath = join(dist, 'index.html');
const html = readFileSync(indexPath, 'utf8');
if (!html.includes('rel="manifest"')) {
  writeFileSync(indexPath, html.replace('</head>', `    ${tags}\n  </head>`));
}
console.log(`Built ${dist} for ${base}/ (installable)`);
