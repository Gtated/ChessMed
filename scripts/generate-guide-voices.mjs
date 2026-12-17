/**
 * Makes the ChessMed guide voice clips with ElevenLabs (82 walkthrough / game-intro lines),
 * and re-records the Eagle's Arena reactions with the new male Eagle voice.
 *
 * Run it from the project folder (chessmed-source) in PowerShell:
 *   $env:ELEVENLABS_API_KEY = "<your key>"
 *   node scripts/generate-guide-voices.mjs
 *
 * - Guide clips go to public/audio/guide/<id>.mp3 (lines from src/shared/voice/guideVoices.ts).
 * - Eagle Arena clips (public/audio/bots/eagle/*.mp3) are re-made once with EAGLE_VOICE_ID below.
 *   A small marker file (public/audio/bots/eagle/voice-id.txt) remembers that, so it is not done twice.
 * - Voices, model and settings come from BOT_VOICES in src/shared/voice/animalVoices.ts (Eagle's id is replaced here).
 * - 32 kbps MP3, 22.05 kHz (small; the app build shrinks older 64 kbps clips the same way). Files that already exist are skipped, so running it
 *   again only fills the gaps (and costs no credits for clips already made).
 * - Stops at the first bad key, missing voice or used-up credits.
 * - The API key is read from the ELEVENLABS_API_KEY environment variable only. It is never printed or saved.
 */
import { mkdir, writeFile, access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const EAGLE_VOICE_ID = 'bajNon13EdhNMndG3z05'; // same as BOT_VOICES.eagle now

const { BOT_LINES, BOT_VOICES } = await import(pathToFileURL(path.join(root, 'src', 'shared', 'voice', 'animalVoices.ts')).href);
const { GUIDE_LINES } = await import(pathToFileURL(path.join(root, 'src', 'shared', 'voice', 'guideVoices.ts')).href);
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

// ---- What to make ----
const jobs = [];
const guideDir = path.join(root, 'public', 'audio', 'guide');
for (const l of GUIDE_LINES) {
  jobs.push({ label: `guide/${l.id}.mp3`, file: path.join(guideDir, `${l.id}.mp3`), animal: l.animal, text: l.text, overwrite: false });
}
const eagleDir = path.join(root, 'public', 'audio', 'bots', 'eagle');
const marker = path.join(eagleDir, 'voice-id.txt');
const eagleDone = (await readFile(marker, 'utf8').catch(() => '')).trim() === EAGLE_VOICE_ID;
if (!eagleDone) {
  for (const [event, lines] of Object.entries(BOT_LINES.eagle)) {
    lines.forEach((text, i) => jobs.push({ label: `bots/eagle/${event}-${i}.mp3`, file: path.join(eagleDir, `${event}-${i}.mp3`), animal: 'eagle', text, overwrite: true, eagleBot: true }));
  }
}

const todo = [];
for (const j of jobs) if (j.overwrite || !(await exists(j.file))) todo.push(j);
const totalChars = todo.reduce((n, j) => n + j.text.length, 0);
console.log(`${todo.length} clips to make (${jobs.length - todo.length} already there). About ${totalChars} characters of ElevenLabs credit.\n`);

await mkdir(guideDir, { recursive: true });
await mkdir(eagleDir, { recursive: true });

let made = 0, failed = 0, chars = 0, stopped = false, eagleFailed = 0;
const failedList = [];
for (let k = 0; k < todo.length; k++) {
  const j = todo[k];
  const voice = VOICES[j.animal];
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
  if (!res || !res.ok) { failed++; failedList.push(j.label); if (j.eagleBot) eagleFailed++; continue; }
  const audio = Buffer.from(await res.arrayBuffer());
  await writeFile(j.file, audio);
  made++; chars += j.text.length;
  console.log(`  ok ${j.label}  (${Math.round(audio.length / 1024)} KB, ${j.animal})  "${j.text}"`);
}

// Remember that the Eagle's Arena clips now use the male voice (only when all of them were re-made).
if (!eagleDone && !stopped && eagleFailed === 0) await writeFile(marker, EAGLE_VOICE_ID + '\n');

// List of guide clips that exist, for the app to play (no network check needed).
const files = (await readdir(guideDir).catch(() => [])).filter((f) => f.endsWith('.mp3')).sort();
await writeFile(path.join(root, 'src', 'shared', 'voice', 'guideClips.json'), JSON.stringify(files.map((f) => f.slice(0, -4))) + '\n');
console.log(`\nWrote guideClips.json (${files.length} of ${GUIDE_LINES.length} guide clips exist).`);
console.log(`Done: ${made} made, ${failed} failed. Characters used: ${chars}.`);
if (failedList.length) console.log(`Failed:\n  ${failedList.join('\n  ')}\nRun the same command again to retry just these.`);
if (failed || stopped) process.exitCode = 1;
