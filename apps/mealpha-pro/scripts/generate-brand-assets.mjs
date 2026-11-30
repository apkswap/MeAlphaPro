#!/usr/bin/env node
/**
 * MeAlpha Pro brand asset pipeline.
 * mealpha-logo.webp is the canonical approved circular MA emblem.
 * Its transparent exterior is preserved for web and Windows; native
 * launcher backgrounds use the matching deep-navy brand color.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const BRAND_FILE = path.join(PUBLIC, 'mealpha-logo.webp');
const BRAND_IMAGE = await fs.readFile(BRAND_FILE);
const BRAND_META = await sharp(BRAND_IMAGE).metadata();
if (BRAND_META.format !== 'webp' || BRAND_META.width !== BRAND_META.height ||
    BRAND_META.width < 160 || !BRAND_META.hasAlpha) {
  throw new Error('The canonical MeAlpha logo must be a square transparent WebP of at least 160px.');
}

const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };
const NAVY = { r: 7, g: 24, b: 45, alpha: 1 };
const PNG_OPTIONS = { compressionLevel: 9, adaptiveFiltering: true };

async function renderTransparent(size) {
  return sharp(BRAND_IMAGE)
    .resize(size, size, { fit: 'contain', background: TRANSPARENT })
    .png(PNG_OPTIONS)
    .toBuffer();
}

async function renderForeground(size, safeFraction = 0.66) {
  const innerSize = Math.max(1, Math.round(size * safeFraction));
  const inset = Math.floor((size - innerSize) / 2);
  const trailing = size - innerSize - inset;
  return sharp(BRAND_IMAGE)
    .resize(innerSize, innerSize, { fit: 'contain', background: TRANSPARENT })
    .extend({
      top: inset,
      bottom: trailing,
      left: inset,
      right: trailing,
      background: TRANSPARENT
    })
    .png(PNG_OPTIONS)
    .toBuffer();
}

async function renderSquareIcon(size, safeFraction = 1) {
  const foreground = await renderForeground(size, safeFraction);
  return sharp({
    create: { width: size, height: size, channels: 4, background: NAVY }
  })
    .composite([{ input: foreground }])
    .png(PNG_OPTIONS)
    .toBuffer();
}

async function writePng(file, bytes) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, bytes);
}

async function createIco(file) {
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const images = await Promise.all(sizes.map(async size => ({ size, bytes: await renderTransparent(size) })));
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
  await createIco(path.join(PUBLIC, 'favicon.ico'));
  await writePng(path.join(PUBLIC, 'favicon-32.png'), await renderTransparent(32));
  await writePng(path.join(PUBLIC, 'apple-touch-icon.png'), await renderSquareIcon(180));
  await writePng(path.join(PUBLIC, 'pwa-192.png'), await renderSquareIcon(192));
  await writePng(path.join(PUBLIC, 'pwa-512.png'), await renderSquareIcon(512));
  await writePng(path.join(PUBLIC, 'pwa-maskable-512.png'), await renderSquareIcon(512, 0.66));
  await writePng(path.resolve(ROOT, '../../docs/favicon.png'), await renderTransparent(64));
  console.log('Generated transparent web favicon, navy-backed touch/PWA icons and Docs favicon from the approved MA image.');
}

async function generateWindows() {
  const count = await createIco(path.join(ROOT, 'build', 'mealpha.ico'));
  console.log('Generated Windows ICO with ' + count + ' resolutions from the approved MA image.');
}

async function generateAndroid() {
  const resources = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
  const legacySizes = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  const foregroundSizes = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };

  for (const [density, size] of Object.entries(legacySizes)) {
    const folder = path.join(resources, 'mipmap-' + density);
    await writePng(path.join(folder, 'ic_launcher.png'), await renderSquareIcon(size));
    await writePng(path.join(folder, 'ic_launcher_round.png'), await renderSquareIcon(size));
    await writePng(path.join(folder, 'ic_launcher_foreground.png'), await renderForeground(foregroundSizes[density]));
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
  console.log('Generated Android legacy, round and adaptive icons from the approved circular MA image.');
}

async function verify(targets) {
  const checkPng = async (file, size) => {
    const metadata = await sharp(file).metadata();
    if (metadata.format !== 'png' || metadata.width !== size || metadata.height !== size) {
      throw new Error('Invalid generated icon: ' + file + ' (' + JSON.stringify(metadata) + ')');
    }
    if (!metadata.hasAlpha) throw new Error('Generated icon lost its alpha channel: ' + file);
  };

  if (targets.includes('--web')) {
    await checkPng(path.join(PUBLIC, 'favicon-32.png'), 32);
    await checkPng(path.join(PUBLIC, 'apple-touch-icon.png'), 180);
    await checkPng(path.join(PUBLIC, 'pwa-192.png'), 192);
    await checkPng(path.join(PUBLIC, 'pwa-512.png'), 512);
    await checkPng(path.join(PUBLIC, 'pwa-maskable-512.png'), 512);
    await checkPng(path.resolve(ROOT, '../../docs/favicon.png'), 64);
    const favicon = await fs.readFile(path.join(PUBLIC, 'favicon.ico'));
    if (favicon.readUInt16LE(2) !== 1 || favicon.readUInt16LE(4) !== 7) {
      throw new Error('favicon.ico is missing its seven-resolution directory.');
    }
  }

  if (targets.includes('--windows')) {
    const ico = await fs.readFile(path.join(ROOT, 'build', 'mealpha.ico'));
    if (ico.readUInt16LE(2) !== 1 || ico.readUInt16LE(4) !== 7) {
      throw new Error('Windows ICO is missing its seven-resolution directory.');
    }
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
    if (!adaptive.includes('@color/ic_launcher_background') ||
        !adaptive.includes('@mipmap/ic_launcher_foreground') ||
        !colors.includes('#07182D')) {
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
