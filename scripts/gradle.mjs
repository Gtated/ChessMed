// Cross-platform Gradle runner (Windows needs gradlew.bat). Usage: node scripts/gradle.mjs assembleDebug
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

if (!existsSync('android')) {
  console.error('android/ not found. Run `npm run android:add` first.');
  process.exit(1);
}
const win = process.platform === 'win32';
const result = spawnSync(win ? 'gradlew.bat' : './gradlew', process.argv.slice(2), { cwd: 'android', stdio: 'inherit', shell: win });
process.exit(result.status ?? 1);
