/**
 * Android app icon + splash: a green chess knight on the website's navy (#0F172A / #22C55E).
 * Run: node scripts/generate-app-icons.js   (then `npm run android:sync`)
 * Writes only into android/app/src/main/res (app-only; the website is not touched).
 */
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const NAVY = '#0F172A';
const GREEN = '#22C55E';
const GREEN_LIGHT = '#4ADE80';
const GREEN_DARK = '#16A34A';

// Knight drawn in a 100x100 box, facing left.
const KNIGHT = `
  <path d="M30 76 C30 63 36 56 43 51 C38 51 33 53 28 57 C24 60 19 59 17 55 C15 51 16 48 19 45
           L27 33 C30 28 34 25 39 23 L41 14 L47 21 C59 22 68 32 70 46 C72 58 71 67 70 76 Z"
        fill="url(#kg)"/>
  <path d="M47 21 C55 24 61 31 63 40" stroke="${NAVY}" stroke-opacity=".35" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <circle cx="38" cy="34" r="3" fill="${NAVY}"/>
  <path d="M19 49 L23 49" stroke="${NAVY}" stroke-width="2.2" stroke-linecap="round"/>
  <rect x="25" y="76" width="50" height="7" rx="2.5" fill="url(#kg)"/>
  <rect x="20" y="84" width="60" height="7" rx="3" fill="${GREEN_DARK}"/>`;

const GRAD = `<linearGradient id="kg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${GREEN_LIGHT}"/><stop offset="1" stop-color="${GREEN}"/></linearGradient>`;

/** Knight centred, taking `scale` of the square (0..1). */
const knightAt = (size, scale) => {
  const s = (size * scale) / 100;
  const off = (size - size * scale) / 2;
  return `<g transform="translate(${off} ${off}) scale(${s})">${KNIGHT}</g>`;
};

// Adaptive-icon foreground: transparent, knight inside the 66/108 safe zone.
const foreground = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
  <defs>${GRAD}</defs>${knightAt(size, 0.56)}</svg>`;

// Legacy (pre-Android 8) icons: navy tile/circle with the knight.
const legacy = (size, round) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
  <defs>${GRAD}</defs>
  ${round ? `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="${NAVY}"/>`
          : `<rect width="${size}" height="${size}" rx="${size * 0.22}" fill="${NAVY}"/>`}
  ${knightAt(size, 0.74)}</svg>`;

// Splash: navy screen, knight + CHESSMED wordmark in the middle.
const splash = (w, h) => {
  const k = Math.min(w, h) * 0.28;
  const font = Math.round(k * 0.26);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <defs>${GRAD}</defs>
  <rect width="${w}" height="${h}" fill="${NAVY}"/>
  <g transform="translate(${(w - k) / 2} ${h / 2 - k * 0.7}) scale(${k / 100})">${KNIGHT}</g>
  <text x="${w / 2}" y="${h / 2 + k * 0.55}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif"
        font-size="${font}" font-weight="900" font-style="italic" letter-spacing="${font * 0.04}" fill="#FFFFFF">CHESS<tspan fill="${GREEN}">MED</tspan></text></svg>`;
};

const RES = path.resolve('android/app/src/main/res');
const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const png = (svg, file) => sharp(Buffer.from(svg)).png().toFile(file);

async function main() {
  if (process.argv[2] === '--preview') {
    const out = process.argv[3];
    await png(legacy(512, false), path.join(out, 'icon-preview.png'));
    await png(splash(540, 960), path.join(out, 'splash-preview.png'));
    console.log('previews written to', out);
    return;
  }
  for (const [d, m] of Object.entries(DENS)) {
    const dir = path.join(RES, `mipmap-${d}`);
    await png(foreground(108 * m), path.join(dir, 'ic_launcher_foreground.png'));
    await png(legacy(48 * m, false), path.join(dir, 'ic_launcher.png'));
    await png(legacy(48 * m, true), path.join(dir, 'ic_launcher_round.png'));
  }
  // Splash images: keep each existing file's size.
  for (const dir of fs.readdirSync(RES).filter((n) => n === 'drawable' || n.startsWith('drawable-port') || n.startsWith('drawable-land'))) {
    const file = path.join(RES, dir, 'splash.png');
    if (!fs.existsSync(file)) continue;
    const { width, height } = await sharp(file).metadata();
    const buf = await sharp(Buffer.from(splash(width, height))).png().toBuffer();
    fs.writeFileSync(file, buf);
  }
  fs.writeFileSync(path.join(RES, 'values/ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${NAVY}</color>\n</resources>\n`);
  console.log('Android icons + splash updated');
}

main().catch((e) => { console.error(e); process.exit(1); });
