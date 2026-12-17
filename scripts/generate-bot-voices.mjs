/**
 * Makes the Arena animals' voice clips with ElevenLabs (app only: the clips ship in the Android app).
 *
 *   node scripts/generate-bot-voices.mjs
 *
 * - Reads every line in BOT_LINES (src/shared/voice/animalVoices.ts) and saves
 *   public/audio/bots/<animal>/<event>-<index>.mp3
 * - Voice, model eleven_multilingual_v2 and voice_settings come from BOT_VOICES.
 * - Files that already exist are skipped, so running it again only fills the gaps.
 * - Waits 300 ms between requests. Stops at the first 401 (bad key) or quota error.
 * - The API key is read from the ELEVENLABS_API_KEY environment variable only. It is never printed or saved.
 */
import { mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { BOT_LINES, BOT_VOICES } = await import(new URL('../src/shared/voice/animalVoices.ts', import.meta.url).href);

const KEY = process.env.ELEVENLABS_API_KEY;
if (!KEY) {
  console.error('ELEVENLABS_API_KEY is not set. In PowerShell:  $env:ELEVENLABS_API_KEY = "<your key>"  then run again.');
  process.exit(1);
}

const MODEL = 'eleven_multilingual_v2';
const FORMAT = 'mp3_22050_32';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const exists = (f) => access(f).then(() => true, () => false);

let made = 0, skipped = 0, failed = 0;
let chars = 0; // characters sent to ElevenLabs (what credits are charged on)
const failedList = [];
let first = true;

outer:
for (const [animal, events] of Object.entries(BOT_LINES)) {
  const voice = BOT_VOICES[animal];
  const dir = path.join(root, 'public', 'audio', 'bots', animal);
  await mkdir(dir, { recursive: true });
  for (const [event, lines] of Object.entries(events)) {
    for (let i = 0; i < lines.length; i++) {
      const file = path.join(dir, `${event}-${i}.mp3`);
      const label = `${animal}/${event}-${i}.mp3`;
      if (await exists(file)) { skipped++; continue; }
      if (!first) await sleep(300);
      first = false;
      chars += lines[i].length;

      let res;
      for (let attempt = 0; attempt < 3; attempt++) {
        res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice.elevenLabsVoiceId}?output_format=${FORMAT}`, {
          method: 'POST',
          headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
          body: JSON.stringify({ text: lines[i], model_id: MODEL, voice_settings: voice.settings }),
        }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
        if (res.ok) break;
        const body = await res.text();
        const quota = /quota|credits|insufficient/i.test(body);
        const badKey = /authentication_error|invalid_api_key/i.test(body); // ElevenLabs sometimes sends this as a 400
        if (res.status === 401 || badKey || quota) {
          console.error(`\nStopped at ${label}: ${res.status} ${quota ? '(quota / credits used up)' : '(API key not accepted)'}`);
          console.error(body.slice(0, 300));
          break outer;
        }
        if (res.status === 429 && attempt < 2) { await sleep(3000); continue; } // busy: wait and try again
        console.error(`  ✗ ${label}: ${res.status} ${body.slice(0, 200)}`);
        res = null;
        break;
      }
      if (!res || !res.ok) { failed++; failedList.push(label); continue; }
      const audio = Buffer.from(await res.arrayBuffer());
      await writeFile(file, audio);
      made++;
      console.log(`  ✓ ${label}  (${Math.round(audio.length / 1024)} KB)  "${lines[i]}"`);
    }
  }
}

// List of clips that exist, for the app (src/shared/voice/botVoice.ts plays only these, no network check).
const { readdir } = await import('node:fs/promises');
const list = [];
for (const animal of Object.keys(BOT_LINES)) {
  const files = await readdir(path.join(root, 'public', 'audio', 'bots', animal)).catch(() => []);
  for (const f of files.sort()) if (f.endsWith('.mp3')) list.push(`${animal}/${f.slice(0, -4)}`);
}
await writeFile(path.join(root, 'src', 'shared', 'voice', 'botClips.json'), JSON.stringify(list, null, 0) + '\n');
console.log(`Wrote src/shared/voice/botClips.json (${list.length} clips).`);

console.log(`\nDone: ${made} created, ${skipped} skipped (already there), ${failed} failed. Characters sent: ${chars}.`);
if (failedList.length) console.log(`Failed clips:\n  ${failedList.join('\n  ')}`);
if (failed) process.exitCode = 1;
