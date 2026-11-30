#!/usr/bin/env node
/**
 * MeAlpha Pro brand asset pipeline.
 * mealpha-brand.svg is the single source of truth for the approved symbol.
 * All Windows, Android, favicon and PWA assets are generated from it.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const BRAND_FILE = path.join(PUBLIC, 'mealpha-brand.svg');
const BRAND_SVG = await fs.readFile(BRAND_FILE, 'utf8');
const ROOT_SVG_TAG = BRAND_SVG.match(/<svg\\b[^>]*>/);
const ROOT_SVG_CLOSE = BRAND_SVG.lastIndexOf('</svg>');
if (!ROOT_SVG_TAG || ROOT_SVG_CLOSE <= ROOT_SVG_TAG.index + ROOT_SVG_TAG[0].length) {
  throw new Error('The canonical MeAlpha brand SVG is invalid.');
}
const BRAND_INNER = BRAND_SVG.slice(ROOT_SVG_TAG.index + ROOT_SVG_TAG[0].length, ROOT_SVG_CLOSE);
if (!BRAND_INNER.trim()) throw new Error('The canonical MeAlpha brand SVG has no artwork.');

const iconPrefix = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" role="img" aria-labelledby="title desc">',
  '  <title id="title">MeAlpha Pro app icon</title>',
  '  <desc id="desc">The metallic-gold MA monogram enclosed by a refined circular ring on a deep navy background.</desc>',
  '  <defs>',
  '    <linearGradient id="iconBackground" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#10213B"/><stop offset=".52" stop-color="#071426"/><stop offset="1" stop-color="#030914"/></linearGradient>',
  '    <radialGradient id="iconBlueGlow" cx=".2" cy=".2" r=".75"><stop stop-color="#1B5CA8" stop-opacity=".34"/><stop offset="1" stop-color="#1B5CA8" stop-opacity="0"/></radialGradient>',
  '    <radialGradient id="iconGoldGlow" cx=".78" cy=".72" r=".52"><stop stop-color="#C98A2F" stop-opacity=".2"/><stop offset="1" stop-color="#C98A2F" stop-opacity="0"/></radialGradient>',
  '    <linearGradient id="iconRim" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#FFE8A0" stop-opacity=".9"/><stop offset=".52" stop-color="#D59A3E" stop-opacity=".24"/><stop offset="1" stop-color="#8F571B" stop-opacity=".76"/></linearGradient>',
  '  </defs>',
  '  <rect width="1024" height="1024" fill="url(#iconBackground)"/>',
  '  <rect width="1024" height="1024" fill="url(#iconBlueGlow)"/>',
  '  <rect width="1024" height="1024" fill="url(#iconGoldGlow)"/>',
  '  <path d="M-80 790 C210 610 435 665 650 810 S1040 1000 1160 770" fill="none" stroke="#C18A3E" stroke-opacity=".12" stroke-width="3"/>',
  '  <path d="M-100 225 C180 35 405 45 625 175 S980 370 1130 180" fill="none" stroke="#8CB6ED" stroke-opacity=".12" stroke-width="3"/>'
];
const iconGroup = ['  <svg x="72" y="72" width="880" height="880" viewBox="0 0 768 768" preserveAspectRatio="xMidYMid meet">', BRAND_INNER, '  </svg>'];
const iconSuffix = [
  '  <rect x="20" y="20" width="984" height="984" rx="218" fill="none" stroke="url(#iconRim)" stroke-width="5"/>',
  '  <rect x="34" y="34" width="956" height="956" rx="204" fill="none" stroke="#ffffff" stroke-opacity=".07" stroke-width="3"/>',
  '</svg>'
];
const ICON_SVG = [...iconPrefix, ...iconGroup, ...iconSuffix].join('\n');
const BACKGROUND_SVG = [...iconPrefix, ...iconSuffix].join('\n');

async function renderIcon(size) {
  return sharp(Buffer.from(ICON_SVG)).resize(size, size, { fit: 'fill' })
    .png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
}

async function renderForeground(size, safeFraction = 0.66) {
  const inset = Math.round(size * (1 - safeFraction) / 2);
  const innerSize = size - inset * 2;
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">',
    '  <svg x="' + inset + '" y="' + inset + '" width="' + innerSize + '" height="' + innerSize + '" viewBox="0 0 768 768" preserveAspectRatio="xMidYMid meet">',
    BRAND_INNER,
    '  </svg>',
    '</svg>'
  ].join('\n');
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
}

async function renderMaskable(size) {
  const background = await sharp(Buffer.from(BACKGROUND_SVG)).resize(size, size, { fit: 'fill' }).png().toBuffer();
  const foreground = await renderForeground(size, 0.66);
  return sharp(background).composite([{ input: foreground }])
    .png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
}

async function writePng(file, bytes) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, bytes);
}

async function createIco(file) {
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const images = await Promise.all(sizes.map(async size => ({ size, bytes: await renderIcon(size) })));
  const headerSize = 6 + images.length * 16;
  let offset = headerSize;
  const directory = Buffer.alloc(headerSize);
  directory.writeUInt16LE(0, 0);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(images.length, 4);
  images.forEach(({ size, bytes }, index) => {
    const at = 6 + index * 16;
    directory.writeUInt8(size === 256 ? 0 : size, at);
    directory.writeUInt8(size === 256 ? 0 : size, at + 1);
    directory.writeUInt8(0, at + 2);
    directory.writeUInt8(0, at + 3);
    directory.writeUInt16LE(1, at + 4);
    directory.writeUInt16LE(32, at + 6);
    directory.writeUInt32LE(bytes.length, at + 8);
    directory.writeUInt32LE(offset, at + 12);
    offset += bytes.length;
  });
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, Buffer.concat([directory, ...images.map(image => image.bytes)]));
  return sizes.length;
}

async function generateWeb() {
  await fs.writeFile(path.join(PUBLIC, 'mealpha-icon.svg'), ICON_SVG);
  await fs.writeFile(path.join(PUBLIC, 'mealpha.svg'), ICON_SVG);
  await fs.writeFile(path.resolve(ROOT, '../../docs/favicon.svg'), ICON_SVG);
  await createIco(path.join(PUBLIC, 'favicon.ico'));
  await writePng(path.join(PUBLIC, 'favicon-32.png'), await renderIcon(32));
  await writePng(path.join(PUBLIC, 'apple-touch-icon.png'), await renderIcon(180));
  await writePng(path.join(PUBLIC, 'pwa-192.png'), await renderIcon(192));
  await writePng(path.join(PUBLIC, 'pwa-512.png'), await renderIcon(512));
  await writePng(path.join(PUBLIC, 'pwa-maskable-512.png'), await renderMaskable(512));
  console.log('Generated web favicon, Apple touch icon and PWA icons.');
}

async function generateWindows() {
  const count = await createIco(path.join(ROOT, 'build', 'mealpha.ico'));
  console.log('Generated Windows ICO with ' + count + ' resolutions from the canonical brand source.');
}

async function generateAndroid() {
  const resources = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
  const legacySizes = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  const foregroundSizes = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };

  for (const [density, size] of Object.entries(legacySizes)) {
    const folder = path.join(resources, 'mipmap-' + density);
    await writePng(path.join(folder, 'ic_launcher.png'), await renderIcon(size));
    await writePng(path.join(folder, 'ic_launcher_round.png'), await renderIcon(size));
    await writePng(path.join(folder, 'ic_launcher_foreground.png'), await renderForeground(foregroundSizes[density], 0.66));
  }

  const values = path.join(resources, 'values');
  await fs.mkdir(values, { recursive: true });
  await fs.writeFile(
    path.join(values, 'ic_launcher_background.xml'),
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#07182D</color>\n</resources>\n'
  );

  const adaptive = path.join(resources, 'mipmap-anydpi-v26');
  await fs.mkdir(adaptive, { recursive: true });
  const adaptiveXml = '<?xml version="1.0" encoding="utf-8"?>\n' +
    '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n' +
    '    <background android:drawable="@color/ic_launcher_background" />\n' +
    '    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n' +
    '</adaptive-icon>\n';
  await fs.writeFile(path.join(adaptive, 'ic_launcher.xml'), adaptiveXml);
  await fs.writeFile(path.join(adaptive, 'ic_launcher_round.xml'), adaptiveXml);
  await fs.rm(path.join(resources, 'drawable', 'ic_launcher_background.xml'), { force: true });
  console.log('Generated Android legacy, round and adaptive icons at every density with a solid navy background.');
}

async function verify(targets) {
  const checkPng = async (file, size) => {
    const metadata = await sharp(file).metadata();
    if (metadata.format !== 'png' || metadata.width !== size || metadata.height !== size) {
      throw new Error('Invalid generated icon: ' + file + ' (' + JSON.stringify(metadata) + ')');
    }
  };
  if (targets.includes('--web')) {
    await checkPng(path.join(PUBLIC, 'favicon-32.png'), 32);
    await checkPng(path.join(PUBLIC, 'apple-touch-icon.png'), 180);
    await checkPng(path.join(PUBLIC, 'pwa-192.png'), 192);
    await checkPng(path.join(PUBLIC, 'pwa-512.png'), 512);
    await checkPng(path.join(PUBLIC, 'pwa-maskable-512.png'), 512);
    const favicon = await fs.readFile(path.join(PUBLIC, 'favicon.ico'));
    if (favicon.readUInt16LE(2) !== 1 || favicon.readUInt16LE(4) !== 7) throw new Error('favicon.ico is missing its seven-resolution directory.');
  }
  if (targets.includes('--windows')) {
    const ico = await fs.readFile(path.join(ROOT, 'build', 'mealpha.ico'));
    if (ico.readUInt16LE(2) !== 1 || ico.readUInt16LE(4) !== 7) throw new Error('Windows ICO is missing its seven-resolution directory.');
  }
  if (targets.includes('--android')) {
    const resources = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
    const legacySizes = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
    const foregroundSizes = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };
    for (const [density, size] of Object.entries(legacySizes)) {
      await checkPng(path.join(resources, 'mipmap-' + density, 'ic_launcher.png'), size);
      await checkPng(path.join(resources, 'mipmap-' + density, 'ic_launcher_round.png'), size);
      await checkPng(path.join(resources, 'mipmap-' + density, 'ic_launcher_foreground.png'), foregroundSizes[density]);
    }
    const adaptive = await fs.readFile(path.join(resources, 'mipmap-anydpi-v26', 'ic_launcher.xml'), 'utf8');
    const colors = await fs.readFile(path.join(resources, 'values', 'ic_launcher_background.xml'), 'utf8');
    if (!adaptive.includes('@color/ic_launcher_background') || !adaptive.includes('@mipmap/ic_launcher_foreground') || !colors.includes('#07182D')) {
      throw new Error('Android adaptive icon must use the solid navy background and safe-zone foreground.');
    }
  }
  console.log('Brand asset verification passed for: ' + targets.join(', '));
}

const args = new Set(process.argv.slice(2));
const targets = ['--web', '--windows', '--android'].filter(target => args.has(target));
const runTargets = targets.length ? targets : (args.has('--verify') ? [] : ['--web', '--windows', '--android']);
if (runTargets.includes('--web')) await generateWeb();
if (runTargets.includes('--windows')) await generateWindows();
if (runTargets.includes('--android')) await generateAndroid();
if (args.has('--verify')) {
  const verifyTargets = targets.length ? targets : ['--web', '--windows', '--android'];
  await verify(verifyTargets);
}
if (args.size && ![...args].every(arg => ['--web', '--windows', '--android', '--verify'].includes(arg))) {
  throw new Error('Supported targets: --web, --windows, --android, --verify.');
}
