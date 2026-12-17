/**
 * Makes the ChessMed HINDI voice clips with ElevenLabs: 82 guide lines + 112 Arena reactions.
 *
 * Run it from the project folder (chessmed-source) in PowerShell:
 *   $env:ELEVENLABS_API_KEY = "<your key>"
 *   node scripts/generate-hindi-voices.mjs --test     (3 test clips per animal: listen first)
 *   node scripts/generate-hindi-voices.mjs            (everything else)
 *
 * - Guide clips:  public/audio/hi/guide/<id>.mp3
 * - Arena clips:  public/audio/hi/bots/<animal>/<event>-<index>.mp3
 * - Lines come from src/shared/voice/hindiVoices.ts; voices and settings from BOT_VOICES
 *   (src/shared/voice/animalVoices.ts), with the new male Eagle voice.
 * - 32 kbps MP3, 22.05 kHz. Files that already exist are skipped, so the full run does not redo the test clips
 *   (delete a test clip first if you want it made again).
 * - Stops at the first bad key, missing voice or used-up credits.
 * - The API key is read from the ELEVENLABS_API_KEY environment variable only. It is never printed or saved.
 */
import { mkdir, writeFile, access, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const EAGLE_VOICE_ID = 'bajNon13EdhNMndG3z05';
const TEST = process.argv.includes('--test');

const { BOT_VOICES } = await import(pathToFileURL(path.join(root, 'src', 'shared', 'voice', 'animalVoices.ts')).href);
const { GUIDE_LINES } = await import(pathToFileURL(path.join(root, 'src', 'shared', 'voice', 'guideVoices.ts')).href);
const { HINDI_GUIDE_LINES, HINDI_BOT_LINES } = await import(pathToFileURL(path.join(root, 'src', 'shared', 'voice', 'hindiVoices.ts')).href);
const VOICES = { ...BOT_VOICES, eagle: { ...BOT_VOICES.eagle, elevenLabsVoiceId: EAGLE_VOICE_ID } };

const KEY = process.env.ELEVENLABS_API_KEY;
if (!KEY) {
  console.error('ELEVENLABS_API_KEY is not set. In PowerShell:  $env:ELEVENLABS_API_KEY = "<your key>"  then run again.');
  process.exit(1);
}

const MODEL = 'eleven_multilingual_v2';
const FORMAT = 'mp3_22050_32';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const exists = (f) => access(f).then(() => true, () => false);

const hiDir = path.join(root, 'public', 'audio', 'hi');
const guideDir = path.join(hiDir, 'guide');

// ---- What to make ----
let jobs = [];
for (const l of GUIDE_LINES) {
  const text = HINDI_GUIDE_LINES[l.id];
  if (!text) { console.warn(`  (no Hindi line for ${l.id}, skipped)`); continue; }
  jobs.push({ label: `hi/guide/${l.id}.mp3`, file: path.join(guideDir, `${l.id}.mp3`), animal: l.animal, text });
}
for (const [animal, events] of Object.entries(HINDI_BOT_LINES)) {
  for (const [event, lines] of Object.entries(events)) {
    lines.forEach((text, i) => jobs.push({ label: `hi/bots/${animal}/${event}-${i}.mp3`, file: path.join(hiDir, 'bots', animal, `${event}-${i}.mp3`), animal, text }));
  }
}
if (TEST) {
  // 2 guide lines + 1 Arena line per animal: enough to hear the accent and the English words in Hindi.
  const picked = [];
  for (const animal of Object.keys(VOICES)) {
    const mine = jobs.filter((j) => j.animal === animal);
    picked.push(...mine.filter((j) => j.label.includes('/guide/')).slice(0, 2), ...mine.filter((j) => j.label.includes('/bots/')).slice(0, 1));
  }
  jobs = picked;
}

const todo = [];
for (const j of jobs) if (!(await exists(j.file))) todo.push(j);
const totalChars = todo.reduce((n, j) => n + j.text.length, 0);
console.log(`${TEST ? 'TEST RUN: ' : ''}${todo.length} Hindi clips to make (${jobs.length - todo.length} already there). About ${totalChars} characters of ElevenLabs credit.\n`);

let made = 0, failed = 0, chars = 0, stopped = false;
const failedList = [];
for (let k = 0; k < todo.length; k++) {
  const j = todo[k];
  const voice = VOICES[j.animal];
  await mkdir(path.dirname(j.file), { recursive: true });
  if (k > 0) await sleep(300);
  let res;
  for (let attempt = 0; attempt < 3; attempt++) {
    res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice.elevenLabsVoiceId}?output_format=${FORMAT}`, {
      method: 'POST',
      headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text: j.text, model_id: MODEL, voice_settings: voice.settings }),
    }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
    if (res.ok) break;
    const body = await res.text();
    const quota = /quota|credits|insufficient/i.test(body);
    const badKey = /authentication_error|invalid_api_key/i.test(body);
    const noVoice = res.status === 404 || /voice_not_found/i.test(body);
    if (res.status === 401 || badKey || quota || noVoice) {
      console.error(`\nStopped at ${j.label}: ${res.status} ${quota ? '(credits used up)' : noVoice ? `(voice not found: add the ${j.animal} voice to "My Voices" in ElevenLabs)` : '(API key not accepted)'}`);
      console.error(body.slice(0, 300));
      stopped = true;
      break;
    }
    if (res.status === 429 && attempt < 2) { await sleep(3000); continue; }
    console.error(`  x ${j.label}: ${res.status} ${body.slice(0, 200)}`);
    res = null;
    break;
  }
  if (stopped) break;
  if (!res || !res.ok) { failed++; failedList.push(j.label); continue; }
  const audio = Buffer.from(await res.arrayBuffer());
  await writeFile(j.file, audio);
  made++; chars += j.text.length;
  console.log(`  ok ${j.label}  (${Math.round(audio.length / 1024)} KB, ${j.animal})  "${j.text}"`);
}

// List of Hindi clips that exist, for the app to play (no network check needed).
const list = [];
for (const f of (await readdir(guideDir).catch(() => [])).sort()) if (f.endsWith('.mp3')) list.push(`guide/${f.slice(0, -4)}`);
for (const animal of Object.keys(HINDI_BOT_LINES)) {
  for (const f of (await readdir(path.join(hiDir, 'bots', animal)).catch(() => [])).sort()) if (f.endsWith('.mp3')) list.push(`bots/${animal}/${f.slice(0, -4)}`);
}
await writeFile(path.join(root, 'src', 'shared', 'voice', 'hindiClips.json'), JSON.stringify(list) + '\n');
console.log(`\nWrote hindiClips.json (${list.length} of 194 Hindi clips exist).`);
console.log(`Done: ${made} made, ${failed} failed. Characters used: ${chars}.`);
if (TEST && made) console.log(`\nListen to the test clips in public\\audio\\hi\\ . If they sound right, run the same command without --test.`);
if (failedList.length) console.log(`Failed:\n  ${failedList.join('\n  ')}\nRun the same command again to retry just these.`);
if (failed || stopped) process.exitCode = 1;
