import sharp from "sharp";
import { mkdirSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const iconsDir = join(root, "public", "icons");
const splashDir = join(root, "public", "splash");
const shotsDir = join(root, "public", "screenshots");
const srcSvg = join(iconsDir, "icon.svg");
const src512 = join(iconsDir, "icon-512x512.png");

mkdirSync(splashDir, { recursive: true });
mkdirSync(shotsDir, { recursive: true });

const ORANGE = { r: 249, g: 115, b: 22, alpha: 1 };
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };

async function logoOnOrange(size) {
  const { data, info } = await sharp(src512).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] < 28 && data[i + 1] < 28 && data[i + 2] < 28) {
      data[i] = 249;
      data[i + 1] = 115;
      data[i + 2] = 22;
      data[i + 3] = 255;
    }
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .resize(size, size, { fit: "contain", background: ORANGE })
    .png()
    .toBuffer();
}

async function maskable(size, out) {
  const inner = await sharp(srcSvg)
    .resize(Math.round(size * 0.72), Math.round(size * 0.72))
    .png()
    .toBuffer();
  await sharp({
    create: { width: size, height: size, channels: 4, background: ORANGE },
  })
    .composite([{ input: inner, gravity: "centre" }])
    .png()
    .toFile(out);
}

async function appleTouch(size, out) {
  await sharp(srcSvg).resize(size, size).png().toFile(out);
}

async function splash(w, h, out) {
  const logoSize = Math.round(Math.min(w, h) * 0.14);
  const logo = await sharp(src512)
    .resize(logoSize, logoSize, { fit: "contain", background: ORANGE })
    .png()
    .toBuffer();
  await sharp({
    create: { width: w, height: h, channels: 4, background: ORANGE },
  })
    .composite([{ input: logo, gravity: "centre" }])
    .png()
    .toFile(out);
}

function screenshotSvg({ w, h, title, subtitle, phone }) {
  const headerH = phone ? Math.round(h * 0.08) : 88;
  const cardY = headerH + (phone ? 80 : 60);
  const cardW = phone ? w - 80 : 920;
  const cardX = phone ? 40 : 80;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <rect width="100%" height="100%" fill="#f8fafc"/>
    <rect width="100%" height="${headerH}" fill="#f97316"/>
    <text x="40" y="${Math.round(headerH * 0.62)}" fill="white" font-size="${phone ? 36 : 32}" font-family="Arial, Helvetica, sans-serif" font-weight="700">BuildSpark</text>
    <text x="${cardX}" y="${cardY}" fill="#0f172a" font-size="${phone ? 42 : 36}" font-family="Arial, Helvetica, sans-serif" font-weight="700">${title}</text>
    <text x="${cardX}" y="${cardY + 48}" fill="#64748b" font-size="${phone ? 24 : 22}" font-family="Arial, Helvetica, sans-serif">${subtitle}</text>
    <rect x="${cardX}" y="${cardY + 80}" width="${cardW}" height="${phone ? 180 : 140}" rx="24" fill="white" stroke="#e2e8f0"/>
    <rect x="${cardX + 28}" y="${cardY + 112}" width="56" height="56" rx="14" fill="#f97316"/>
    <text x="${cardX + 104}" y="${cardY + 138}" fill="#0f172a" font-size="22" font-family="Arial, Helvetica, sans-serif" font-weight="600">Projects, finances, inventory</text>
    <text x="${cardX + 104}" y="${cardY + 168}" fill="#64748b" font-size="18" font-family="Arial, Helvetica, sans-serif">Works on phone, tablet, and desktop</text>
    <rect x="${cardX}" y="${cardY + (phone ? 290 : 250)}" width="${Math.min(cardW, 420)}" height="${phone ? 160 : 120}" rx="24" fill="#fff7ed" stroke="#fed7aa"/>
    <text x="${cardX + 28}" y="${cardY + (phone ? 360 : 320)}" fill="#c2410c" font-size="20" font-family="Arial, Helvetica, sans-serif" font-weight="600">Install from the browser for a full-screen app</text>
  </svg>`);
}

async function screenshot(w, h, title, subtitle, phone, out) {
  const svg = screenshotSvg({ w, h, title, subtitle, phone });
  await sharp(svg).png().toFile(out);
}

if (!existsSync(srcSvg)) {
  console.error("Missing", srcSvg);
  process.exit(1);
}

await sharp(srcSvg).png().toFile(src512);
await sharp(srcSvg).resize(384, 384).png().toFile(join(iconsDir, "icon-384x384.png"));
await sharp(srcSvg).resize(192, 192).png().toFile(join(iconsDir, "icon-192x192.png"));
await sharp(srcSvg).resize(152, 152).png().toFile(join(iconsDir, "icon-152x152.png"));
await sharp(srcSvg).resize(144, 144).png().toFile(join(iconsDir, "icon-144x144.png"));
await sharp(srcSvg).resize(128, 128).png().toFile(join(iconsDir, "icon-128x128.png"));
await sharp(srcSvg).resize(96, 96).png().toFile(join(iconsDir, "icon-96x96.png"));
await sharp(srcSvg).resize(72, 72).png().toFile(join(iconsDir, "icon-72x72.png"));

await maskable(192, join(iconsDir, "maskable-192x192.png"));
await maskable(512, join(iconsDir, "maskable-512x512.png"));
await appleTouch(180, join(iconsDir, "apple-touch-icon.png"));
await appleTouch(167, join(iconsDir, "apple-touch-icon-167.png"));
await appleTouch(152, join(iconsDir, "apple-touch-icon-152.png"));
await appleTouch(120, join(iconsDir, "apple-touch-icon-120.png"));
await sharp(src512).resize(32, 32).png().toFile(join(root, "public", "favicon-32x32.png"));
await sharp(src512).resize(48, 48).png().toFile(join(root, "public", "favicon-48x48.png"));
await sharp(src512).resize(192, 192).png().toFile(join(root, "app", "icon.png"));
await sharp(src512).resize(180, 180).png().toFile(join(root, "app", "apple-icon.png"));

const splashes = [
  [1290, 2796, "iphone-15-pro-max.png"],
  [1179, 2556, "iphone-15-pro.png"],
  [1170, 2532, "iphone-14.png"],
  [1125, 2436, "iphone-x.png"],
  [828, 1792, "iphone-11.png"],
  [750, 1334, "iphone-8.png"],
  [2048, 2732, "ipad-pro-12.png"],
  [1668, 2388, "ipad-pro-11.png"],
  [1536, 2048, "ipad.png"],
];
for (const [w, h, name] of splashes) {
  await splash(w, h, join(splashDir, name));
}

await screenshot(1920, 1080, "Construction site management", "Projects, money, stock, and reports in one app", false, join(shotsDir, "desktop.png"));
await screenshot(1080, 1920, "Work from the site", "Install BuildSpark on your phone", true, join(shotsDir, "mobile.png"));

console.log("PWA assets generated");
