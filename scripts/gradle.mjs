// Cross-platform Gradle runner (Windows needs gradlew.bat). Usage: node scripts/gradle.mjs assembleDebug
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

if (!existsSync('android')) {
  console.error('android/ not found. Run `npm run android:add` first.');
  process.exit(1);
}
const win = process.platform === 'win32';
const env = { ...process.env };

// No JAVA_HOME? Use the Java that ships with Android Studio, if it's installed in the usual place.
if (!env.JAVA_HOME && win) {
  const candidates = [
    'C:/Program Files/Android/Android Studio/jbr',
    env.LOCALAPPDATA && resolve(env.LOCALAPPDATA, 'Programs', 'Android Studio', 'jbr'),
  ].filter(Boolean);
  const jbr = candidates.find((d) => existsSync(resolve(d, 'bin', 'java.exe')));
  if (jbr) { env.JAVA_HOME = jbr; console.log(`Using Android Studio's Java: ${jbr}`); }
}

// Use the full path: some Windows setups (NoDefaultCurrentDirectoryInExePath) won't run a bare "gradlew.bat" from the cwd.
const wrapper = resolve('android', win ? 'gradlew.bat' : 'gradlew');
const result = spawnSync(win ? `"${wrapper}"` : wrapper, process.argv.slice(2), { cwd: 'android', stdio: 'inherit', shell: win, env });
process.exit(result.status ?? 1);
