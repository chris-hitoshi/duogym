// Renders the app icons from the design's SVG ("Ícone DuoGym (prévia)" artifact) with headless Edge.
// Run: node scripts/make-icons.mjs  (Windows, needs Microsoft Edge)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const OUT = resolve('assets/images');
const NAVY = '#15213B';

const flame = 'M512 170C590 330 770 400 770 620A258 258 0 0 1 254 620C254 520 300 470 344 428C346 530 384 570 430 586C414 440 452 300 512 170Z';
const face = `<circle cx="430" cy="640" r="26"/><circle cx="594" cy="640" r="26"/><path d="M452 710Q512 760 572 710" fill="none" stroke-width="26" stroke-linecap="round"/>`;
const mark = `<circle cx="512" cy="540" r="300" fill="#9BE15D"/>
<path d="${flame}" fill="#FF7A59" stroke="${NAVY}" stroke-width="28" stroke-linejoin="round"/>
<path d="M512 470C540 540 630 580 630 680A118 118 0 0 1 394 680C394 620 430 596 452 572C456 610 470 626 488 634C480 560 496 510 512 470Z" fill="#FFC93C"/>
<g fill="${NAVY}" stroke="${NAVY}">${face}</g>`;
// Adaptive-icon foreground must sit in the 66% safe zone.
const safe = (s) => `<g transform="translate(512 512) scale(0.66) translate(-512 -512)">${s}</g>`;

const icons = {
  'icon.png': [1024, `<rect width="1024" height="1024" fill="${NAVY}"/>${mark}`],
  'android-icon-foreground.png': [1024, safe(mark)],
  // Monochrome (themed icons) uses alpha only: flame silhouette with the face cut out.
  'android-icon-monochrome.png': [1024, `<mask id="m"><rect width="1024" height="1024" fill="#fff"/><g fill="#000" stroke="#000">${face}</g></mask>
${safe(`<path d="${flame}" fill="#fff" stroke="#fff" stroke-width="28" stroke-linejoin="round" mask="url(#m)"/>`)}`],
  'splash-icon.png': [1024, mark],
  'favicon.png': [48, `<rect width="1024" height="1024" rx="230" fill="${NAVY}"/>${mark}`],
};

const tmp = mkdtempSync(join(tmpdir(), 'icons-'));
for (const [name, [size, body]] of Object.entries(icons)) {
  const svg = join(tmp, name + '.svg');
  writeFileSync(svg, `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${body}</svg>`);
  execFileSync(EDGE, ['--headless', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
    `--window-size=${size},${size}`, `--screenshot=${join(OUT, name)}`, pathToFileURL(svg).href], { stdio: 'ignore' });
  console.log('wrote', name);
}
