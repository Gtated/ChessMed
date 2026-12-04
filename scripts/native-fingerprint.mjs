// What a live update can NOT change: everything native. Used by
//  - scripts/record-native-build.mjs (after each release AAB: saves app-updates/native-build.json)
//  - scripts/publish-live-update.mjs (refuses to publish when anything here changed since that AAB)
// "Native" = every file under android/ (tracked or new, not git-ignored; Android Studio's .idea/ skipped),
// capacitor.config.ts, and the installed Capacitor plugins (name + exact version).
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const isPlugin = (name) => /^@capacitor(-[a-z]+)?\//.test(name) || /^@capgo\//.test(name) || /capacitor-plugin/.test(name);

export function nativePlugins() {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const out = {};
  for (const name of Object.keys(deps).filter(isPlugin).sort()) {
    const installed = `node_modules/${name}/package.json`;
    out[name] = existsSync(installed) ? JSON.parse(readFileSync(installed, 'utf8')).version : deps[name];
  }
  return out;
}

export function nativeFiles() {
  const list = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '--', 'android', 'capacitor.config.ts'], { encoding: 'utf8' })
    .split('\n').map((s) => s.trim()).filter(Boolean)
    .filter((p) => !p.startsWith('android/.idea/') && existsSync(p))
    .sort();
  const out = {};
  for (const p of list) {
    // Line endings are normalised so a Windows checkout (CRLF) doesn't count as a change.
    const buf = readFileSync(p);
    const text = buf.includes(0) ? buf : Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
    out[p] = createHash('sha256').update(text).digest('hex').slice(0, 16);
  }
  return out;
}

export function nativeFingerprint() {
  return { plugins: nativePlugins(), files: nativeFiles() };
}

/** Human-readable list of what changed between a saved fingerprint and now. */
export function nativeChanges(saved, now = nativeFingerprint()) {
  const changes = [];
  const diff = (a = {}, b = {}, label) => {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!(k in a)) changes.push(`${label}added: ${k}`);
      else if (!(k in b)) changes.push(`${label}removed: ${k}`);
      else if (a[k] !== b[k]) changes.push(`${label}changed: ${k}${label ? ` (${a[k]} -> ${b[k]})` : ''}`);
    }
  };
  diff(saved.plugins, now.plugins, 'plugin ');
  diff(saved.files, now.files, '');
  return changes;
}

export function gitCommit() {
  try {
    const head = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
    const dirty = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim() !== '';
    return dirty ? `${head}+uncommitted` : head;
  } catch { return 'unknown'; }
}

export function gradleVersion() {
  const g = readFileSync('android/app/build.gradle', 'utf8');
  return {
    versionCode: Number(g.match(/versionCode\s+(\d+)/)?.[1]),
    versionName: g.match(/versionName\s+"([^"]*)"/)?.[1],
  };
}
