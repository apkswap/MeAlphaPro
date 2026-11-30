import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(scriptDir, '..');
const packageJson = JSON.parse(readFileSync(resolve(appDir, 'package.json'), 'utf8'));
const version = String(packageJson.version ?? '');
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  throw new Error('Expected a stable x.y.z app version, received: ' + version);
}
const parts = version.split('.').map(Number);
const versionCode = parts[0] * 10000 + parts[1] * 100 + parts[2];
if (!Number.isSafeInteger(versionCode) || versionCode < 1 || versionCode > 2100000000) {
  throw new Error('Android versionCode is outside the supported range: ' + versionCode);
}

const gradlePath = resolve(appDir, 'android/app/build.gradle');
let gradle = readFileSync(gradlePath, 'utf8');
if (!/^\s*defaultConfig\s*\{/m.test(gradle)) {
  throw new Error('Could not locate defaultConfig in ' + gradlePath);
}
gradle = gradle
  .replace(/^\s*versionCode\s+\d+\s*\r?\n/gm, '')
  .replace(/^\s*versionName\s+['"][^'"]+['"]\s*\r?\n/gm, '');
const match = gradle.match(/^(\s*defaultConfig\s*\{)/m);
if (!match || match.index === undefined) throw new Error('Could not locate Android defaultConfig block.');
const insertion = '\n        versionCode ' + versionCode + '\n        versionName "' + version + '"';
const offset = match.index + match[0].length;
gradle = gradle.slice(0, offset) + insertion + gradle.slice(offset);
const codeCount = (gradle.match(/^\s*versionCode\s+\d+\s*$/gm) ?? []).length;
const nameCount = (gradle.match(/^\s*versionName\s+['"][^'"]+['"]\s*$/gm) ?? []).length;
if (codeCount !== 1 || nameCount !== 1) throw new Error('Android metadata did not resolve to exactly one versionCode and versionName.');
writeFileSync(gradlePath, gradle);
console.log('Configured Android versionName=' + version + ', versionCode=' + versionCode);
