import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

// SVG with modern ChessMed Academy Knight & Crown emblem
const svgStandard = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#090d16" />
      <stop offset="50%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#022c22" />
    </linearGradient>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4ade80" />
      <stop offset="50%" stop-color="#22c55e" />
      <stop offset="100%" stop-color="#16a34a" />
    </linearGradient>
    <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fbbf24" />
      <stop offset="100%" stop-color="#f59e0b" />
    </linearGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="12" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>

  <!-- Background container -->
  <rect width="512" height="512" rx="110" fill="url(#bgGrad)" stroke="#1e293b" stroke-width="6" />

  <!-- Outer glowing ring -->
  <circle cx="256" cy="256" r="195" fill="none" stroke="#22c55e" stroke-width="4" stroke-opacity="0.3" stroke-dasharray="8 6" />

  <!-- Chess Crown / Knight Crest Emblem -->
  <g transform="translate(106, 96)">
    <!-- Crown at top -->
    <path d="M 50,60 L 90,110 L 150,50 L 210,110 L 250,60 L 235,145 L 65,145 Z" fill="url(#accentGrad)" filter="url(#glow)" />
    <circle cx="50" cy="55" r="9" fill="#fef08a" />
    <circle cx="150" cy="45" r="11" fill="#fef08a" />
    <circle cx="250" cy="55" r="9" fill="#fef08a" />

    <!-- Knight Head Piece -->
    <path d="M 90,155 C 100,120 180,120 200,155 C 220,185 240,195 240,240 C 240,265 210,270 210,285 C 210,300 240,320 250,340 L 50,340 C 50,290 70,260 85,240 C 95,225 90,205 90,185 Z" 
          fill="url(#goldGrad)" />
    
    <!-- Knight Eye -->
    <circle cx="180" cy="195" r="8" fill="#090d16" />
    <circle cx="182" cy="193" r="3" fill="#ffffff" />
    
    <!-- Knight Mane Cuts -->
    <path d="M 120,170 Q 140,180 130,200" stroke="#090d16" stroke-width="4" stroke-linecap="round" fill="none" />
    <path d="M 105,210 Q 130,220 120,245" stroke="#090d16" stroke-width="4" stroke-linecap="round" fill="none" />

    <!-- Sturdy Base Pedestal -->
    <rect x="35" y="340" width="230" height="24" rx="8" fill="url(#accentGrad)" />
    <rect x="20" y="364" width="260" height="18" rx="6" fill="#1e293b" stroke="#22c55e" stroke-width="2" />
  </g>

  <!-- Title Monogram Text -->
  <text x="256" y="470" font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" 
        font-size="34" font-weight="900" fill="#ffffff" letter-spacing="4" text-anchor="middle">
    CHESS<tspan fill="#22c55e">MED</tspan>
  </text>
</svg>
`;

// Maskable version with 15% safe-zone margin (Android requirement)
const svgMaskable = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bgGradFull" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#090d16" />
      <stop offset="50%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#022c22" />
    </linearGradient>
    <linearGradient id="goldGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4ade80" />
      <stop offset="50%" stop-color="#22c55e" />
      <stop offset="100%" stop-color="#16a34a" />
    </linearGradient>
    <linearGradient id="accentGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fbbf24" />
      <stop offset="100%" stop-color="#f59e0b" />
    </linearGradient>
  </defs>

  <!-- Full bleed background for maskable circle/squircle clipping -->
  <rect width="512" height="512" fill="url(#bgGradFull)" />

  <!-- Inner safe zone (scaled 0.72 inside center) -->
  <g transform="translate(72, 72) scale(0.72)">
    <!-- Crown at top -->
    <path d="M 156,80 L 196,130 L 256,70 L 316,130 L 356,80 L 341,165 L 171,165 Z" fill="url(#accentGrad2)" />
    <circle cx="156" cy="75" r="9" fill="#fef08a" />
    <circle cx="256" cy="65" r="11" fill="#fef08a" />
    <circle cx="356" cy="75" r="9" fill="#fef08a" />

    <!-- Knight Head Piece -->
    <path d="M 196,175 C 206,140 286,140 306,175 C 326,205 346,215 346,260 C 346,285 316,290 316,305 C 316,320 346,340 356,360 L 156,360 C 156,310 176,280 191,260 C 201,245 196,225 196,205 Z" 
          fill="url(#goldGrad2)" />
    
    <circle cx="286" cy="215" r="8" fill="#090d16" />
    <circle cx="288" cy="213" r="3" fill="#ffffff" />
    
    <!-- Sturdy Base Pedestal -->
    <rect x="141" y="360" width="230" height="24" rx="8" fill="url(#accentGrad2)" />
    <rect x="126" y="384" width="260" height="18" rx="6" fill="#1e293b" stroke="#22c55e" stroke-width="2" />

    <!-- Monogram Text -->
    <text x="256" y="450" font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" 
          font-size="38" font-weight="900" fill="#ffffff" letter-spacing="4" text-anchor="middle">
      CHESS<tspan fill="#22c55e">MED</tspan>
    </text>
  </g>
</svg>
`;

async function main() {
  const publicDir = path.join(process.cwd(), 'public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  // 1. Write icon.svg
  fs.writeFileSync(path.join(publicDir, 'icon.svg'), svgStandard.trim());
  console.log('✓ Created public/icon.svg');

  // 2. Generate pwa-192x192.png
  await sharp(Buffer.from(svgStandard))
    .resize(192, 192)
    .png()
    .toFile(path.join(publicDir, 'pwa-192x192.png'));
  console.log('✓ Created public/pwa-192x192.png');

  // 3. Generate pwa-512x512.png
  await sharp(Buffer.from(svgStandard))
    .resize(512, 512)
    .png()
    .toFile(path.join(publicDir, 'pwa-512x512.png'));
  console.log('✓ Created public/pwa-512x512.png');

  // 4. Generate pwa-maskable-512x512.png (padded safe zone)
  await sharp(Buffer.from(svgMaskable))
    .resize(512, 512)
    .png()
    .toFile(path.join(publicDir, 'pwa-maskable-512x512.png'));
  console.log('✓ Created public/pwa-maskable-512x512.png');

  // 5. Generate apple-touch-icon.png (180x180)
  await sharp(Buffer.from(svgStandard))
    .resize(180, 180)
    .png()
    .toFile(path.join(publicDir, 'apple-touch-icon.png'));
  console.log('✓ Created public/apple-touch-icon.png');
}

main().catch(err => {
  console.error('Error generating icons:', err);
  process.exit(1);
});
