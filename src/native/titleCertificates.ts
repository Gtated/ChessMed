/**
 * App-only: a personal certificate for every XP title the player owns (CM, FM, IM, GM, Super GM).
 * Drawn on a canvas in the app from the profile (name + ownedTitles), so nothing extra is stored on the server.
 * Shown in Profile > My certificates; "Share or save" opens Android's share sheet (Photos, Drive, WhatsApp...).
 */
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { getUserActivities } from '../lib/chessFirebase';
import { haptics } from '../lib/haptics';
import { TITLES, TitleDef, TitleId } from './titles';

const W = 1600;
const H = 1130;
const SERIF = 'Georgia, "Noto Serif", serif';
const SANS = 'system-ui, sans-serif';

/** Stable id printed on the certificate, e.g. CMT-GM-4F9A2C. */
export function titleCertId(uid: string, id: TitleId) {
  return `CMT-${id.toUpperCase()}-${uid.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()}`;
}

// ---- Date the title was earned ----
// Saved on this phone when the title is earned in the app. For titles earned elsewhere we look for the
// server's activity log entry; if nothing is found the certificate simply has no date line.

const dateKey = (uid: string, id: TitleId) => `cm_title_earned_${uid}_${id}`;

export function rememberTitleEarned(uid: string, id: TitleId, when = new Date()) {
  try { localStorage.setItem(dateKey(uid, id), when.toISOString()); } catch { /* storage blocked: no date */ }
}

function savedDate(uid: string, id: TitleId): Date | null {
  try {
    const v = localStorage.getItem(dateKey(uid, id));
    const d = v ? new Date(v) : null;
    return d && !isNaN(d.getTime()) ? d : null;
  } catch { return null; }
}

/** Earned dates for the given titles (missing ones are left out). */
export async function titleEarnedDates(uid: string, ids: TitleId[]): Promise<Partial<Record<TitleId, Date>>> {
  const out: Partial<Record<TitleId, Date>> = {};
  const missing: TitleId[] = [];
  for (const id of ids) { const d = savedDate(uid, id); if (d) out[id] = d; else missing.push(id); }
  if (!missing.length) return out;
  try {
    const acts = await getUserActivities(uid, 100);
    for (const id of missing) {
      const t = TITLES.find((x) => x.id === id)!;
      const hit = acts.find((a) => {
        const text = `${a.type} ${a.title} ${a.description}`.toLowerCase();
        return /title/.test(text) && text.includes(t.name.toLowerCase());
      });
      const d = hit?.timestamp?.toDate?.();
      if (d instanceof Date && !isNaN(d.getTime())) { out[id] = d; rememberTitleEarned(uid, id, d); }
    }
  } catch { /* offline: no date */ }
  return out;
}

export const formatCertDate = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

// ---- Drawing ----

export interface TitleCertificate {
  uid: string;
  name: string;
  title: TitleDef;
  earned?: Date | null;
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: string, family: string, start: number, maxWidth: number, min = 36) {
  let size = start;
  ctx.font = `${weight} ${size}px ${family}`;
  while (ctx.measureText(text).width > maxWidth && size > min) { size -= 4; ctx.font = `${weight} ${size}px ${family}`; }
  return size;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if ((ctx as any).roundRect) (ctx as any).roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
}

const GOLD = "#B8862B";
const NAVY = "#0F1B33";

/** Paper, borders, corner knights, brand, heading and the name line (same for every certificate). */
function paintFrame(name: string) {
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const cx = W / 2;

  // Paper
  const paper = ctx.createRadialGradient(cx, H / 2, 100, cx, H / 2, 1000);
  paper.addColorStop(0, "#FFFDF6"); paper.addColorStop(1, "#F3E9D2");
  ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);

  // Borders: navy band, then thin gold lines
  ctx.strokeStyle = NAVY; ctx.lineWidth = 28; ctx.strokeRect(14, 14, W - 28, H - 28);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.strokeRect(52, 52, W - 104, H - 104);
  ctx.lineWidth = 1.5; ctx.strokeRect(66, 66, W - 132, H - 132);

  // Corner knights
  ctx.fillStyle = GOLD; ctx.font = `64px ${SERIF}`; ctx.textBaseline = "middle"; ctx.textAlign = "center";
  for (const [x, y] of [[118, 118], [W - 118, 118], [118, H - 118], [W - 118, H - 118]]) ctx.fillText("♞", x, y);

  ctx.textBaseline = "alphabetic";

  // Brand
  ctx.fillStyle = NAVY; ctx.font = `700 40px ${SANS}`;
  ctx.fillText("♞  CHESSMED ACADEMY", cx, 170);

  // Heading
  ctx.fillStyle = NAVY; ctx.font = `700 84px ${SERIF}`;
  ctx.fillText("Certificate of Achievement", cx, 285);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx - 300, 322); ctx.lineTo(cx + 300, 322); ctx.stroke();

  ctx.fillStyle = "#475569"; ctx.font = `italic 38px ${SERIF}`;
  ctx.fillText("This certifies that", cx, 400);

  // Name
  ctx.fillStyle = NAVY;
  fitFont(ctx, name, "700", SERIF, 96, W - 360);
  ctx.fillText(name, cx, 510);
  ctx.strokeStyle = "#CBB78A"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 420, 545); ctx.lineTo(cx + 420, 545); ctx.stroke();
  return { canvas, ctx, cx };
}

/** Gold seal, the date / "Awarded by" columns and the footer line (same for every certificate). */
function paintBottom(ctx: CanvasRenderingContext2D, cx: number, left: string, leftLabel: string, footer: string) {
  const sy = 935;
  ctx.fillStyle = GOLD; ctx.beginPath();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = i % 2 ? 74 : 84;
    ctx.lineTo(cx + Math.cos(a) * r, sy + Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#D9A83F"; ctx.beginPath(); ctx.arc(cx, sy, 64, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#FFF4D6"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, sy, 56, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#FFFFFF"; ctx.font = `64px ${SERIF}`; ctx.textBaseline = "middle";
  ctx.fillText("♞", cx, sy + 2);
  ctx.textBaseline = "alphabetic";

  // Date (left) and signature (right)
  const colY = 950;
  ctx.strokeStyle = "#94A3B8"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(220, colY); ctx.lineTo(560, colY); ctx.moveTo(W - 560, colY); ctx.lineTo(W - 220, colY); ctx.stroke();
  ctx.fillStyle = NAVY;
  fitFont(ctx, left, "600", SERIF, 32, 360, 20);
  ctx.fillText(left, 390, colY - 18);
  ctx.font = `600 32px ${SERIF}`;
  ctx.fillText("ChessMed Academy", W - 390, colY - 18);
  ctx.fillStyle = "#64748B"; ctx.font = `24px ${SANS}`;
  ctx.fillText(leftLabel, 390, colY + 38);
  ctx.fillText("Awarded by", W - 390, colY + 38);

  // Footer
  ctx.fillStyle = "#94A3B8"; ctx.font = `22px ${SANS}`;
  ctx.fillText(footer, cx, H - 92);
}

/** Draws the certificate and returns a PNG data URL. */
export function drawTitleCertificate(c: TitleCertificate): string {
  const { canvas, ctx, cx } = paintFrame(c.name);

  ctx.fillStyle = "#475569"; ctx.font = `italic 38px ${SERIF}`;
  ctx.fillText("has earned the ChessMed title of", cx, 615);

  // Red badge + title name
  ctx.font = `700 54px ${SANS}`;
  const badgeW = ctx.measureText(c.title.short).width + 40;
  const gap = 26;
  const nameSize = fitFont(ctx, c.title.name, "700", SERIF, 72, W - 400 - badgeW - gap);
  const nameW = ctx.measureText(c.title.name).width;
  const x0 = cx - (badgeW + gap + nameW) / 2;
  const baseY = 720;
  ctx.fillStyle = "#B71C1C"; roundRect(ctx, x0, baseY - 62, badgeW, 80, 10); ctx.fill();
  ctx.fillStyle = "#FFFFFF"; ctx.font = `700 54px ${SANS}`; ctx.fillText(c.title.short, x0 + badgeW / 2, baseY - 3);
  ctx.textAlign = "left"; ctx.fillStyle = "#7A1414"; ctx.font = `700 ${nameSize}px ${SERIF}`;
  ctx.fillText(c.title.name, x0 + badgeW + gap, baseY);
  ctx.textAlign = "center";

  ctx.fillStyle = "#475569"; ctx.font = `30px ${SERIF}`;
  ctx.fillText(`by collecting ${c.title.xp.toLocaleString("en-IN")} XP through playing and learning chess on ChessMed.`, cx, 805);

  paintBottom(ctx, cx,
    c.earned ? formatCertDate(c.earned) : "ChessMed Play Arena", c.earned ? "Date earned" : "Earned in",
    `Certificate ID ${titleCertId(c.uid, c.title.id)}  ·  chessmed.com  ·  A ChessMed XP title, not an official FIDE title`);

  return canvas.toDataURL("image/png");
}

/** A ChessMed tournament certificate (from My certificates), drawn in the app instead of opening the website. */
export interface TournamentCertificate {
  code: string;
  name: string;
  title: string;
  date: string;
  standing: string;
}

export function drawTournamentCertificate(c: TournamentCertificate): string {
  const { canvas, ctx, cx } = paintFrame(c.name);

  ctx.fillStyle = "#475569"; ctx.font = `italic 38px ${SERIF}`;
  ctx.fillText("took part in", cx, 615);

  ctx.fillStyle = "#7A1414";
  fitFont(ctx, c.title, "700", SERIF, 64, W - 360, 30);
  ctx.fillText(c.title, cx, 705);

  ctx.fillStyle = NAVY; ctx.font = `600 40px ${SERIF}`;
  fitFont(ctx, c.standing, "600", SERIF, 40, W - 400, 24);
  ctx.fillText(c.standing, cx, 790);

  paintBottom(ctx, cx, c.date || "ChessMed tournament", "Tournament date",
    `Certificate ID ${c.code}  ·  Check it in the ChessMed app or at chessmed.com`);

  return canvas.toDataURL("image/png");
}

/** Folder (inside the phone's public Documents folder) where "Download" saves certificates. */
export const CERT_FOLDER = 'ChessMed';

/**
 * "Download": saves the certificate image straight into the phone's storage, Documents › ChessMed, where the Files app
 * (and file managers) can find it. Works on Android 11+ without asking for any permission. Older Android needs a
 * storage permission the app doesn't have, so this returns false there and the screen falls back to the share sheet.
 */
export async function saveCertificateToPhone(dataUrl: string, name: string): Promise<boolean> {
  haptics.light();
  const safe = name.replace(/[^a-zA-Z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'certificate';
  try {
    await Filesystem.writeFile({
      path: `${CERT_FOLDER}/ChessMed-${safe}-${Date.now()}.png`,
      data: dataUrl.split(',')[1],
      directory: Directory.Documents,
      recursive: true,
    });
    return true;
  } catch (e) {
    console.warn('Certificate download failed:', e);
    return false;
  }
}

/** Share sheet with a tournament certificate image (save to Photos / Files, or send it). */
export async function shareTournamentCertificate(c: TournamentCertificate, dataUrl?: string): Promise<boolean> {
  haptics.light();
  try {
    const data = (dataUrl || drawTournamentCertificate(c)).split(",")[1];
    const { uri } = await Filesystem.writeFile({
      path: `chessmed-certificate-${c.code.replace(/[^a-zA-Z0-9-]/g, "")}-${Date.now()}.png`, data, directory: Directory.Cache,
    });
    await Share.share({
      title: "ChessMed certificate",
      // Text for the people it is shared with; nothing in the app opens this link.
      text: `My ChessMed certificate for ${c.title}. Check it: https://chessmed.com/play-zone/verify?id=${encodeURIComponent(c.code)}`,
      files: [uri],
      dialogTitle: "Share or save your certificate",
    });
    return true;
  } catch (e: any) {
    if (/cancel/i.test(String(e?.message || e))) return true;
    console.warn("Certificate share failed:", e);
    return false;
  }
}

/** Opens the share sheet with the certificate image. Returns false only if nothing could be shared. */
export async function shareTitleCertificate(c: TitleCertificate, dataUrl?: string): Promise<boolean> {
  haptics.light();
  try {
    const data = (dataUrl || drawTitleCertificate(c)).split(',')[1];
    const { uri } = await Filesystem.writeFile({
      path: `chessmed-${c.title.id}-certificate-${Date.now()}.png`, data, directory: Directory.Cache,
    });
    await Share.share({
      title: `${c.title.name} certificate`,
      text: `I earned the ${c.title.name} (${c.title.short}) title on ChessMed! https://chessmed.com`,
      files: [uri],
      dialogTitle: 'Share or save your certificate',
    });
    return true;
  } catch (e: any) {
    if (/cancel/i.test(String(e?.message || e))) return true;
    console.warn('Certificate share failed:', e);
    return false;
  }
}

// ---- Learn course: level certificates (e.g. Level 1) ----

export interface LevelCertificate {
  uid: string;
  name: string;
  /** e.g. "level-1" */
  levelId: string;
  /** e.g. "Level 1" */
  levelTitle: string;
  lessons: string[];
  earned: Date;
}

/** Stable id printed on the certificate, e.g. CML-L1-4F9A2C. */
export function levelCertId(uid: string, levelId: string) {
  const lv = levelId.replace(/^level-/, 'L').toUpperCase();
  return `CML-${lv}-${(uid.replace(/[^a-zA-Z0-9]/g, '').slice(-6) || 'PLAYER').toUpperCase()}`;
}

export function drawLevelCertificate(c: LevelCertificate): string {
  const { canvas, ctx, cx } = paintFrame(c.name);

  ctx.fillStyle = "#475569"; ctx.font = `italic 38px ${SERIF}`;
  ctx.fillText("has completed", cx, 615);

  const heading = `${c.levelTitle} of the ChessMed Chess Course`;
  ctx.fillStyle = "#7A1414";
  fitFont(ctx, heading, "700", SERIF, 64, W - 360, 30);
  ctx.fillText(heading, cx, 705);

  ctx.fillStyle = "#475569";
  const list = c.lessons.join("  ·  ");
  fitFont(ctx, list, "400", SERIF, 30, W - 360, 20);
  ctx.fillText(list, cx, 790);

  paintBottom(ctx, cx, formatCertDate(c.earned), "Date completed",
    `Certificate ID ${levelCertId(c.uid, c.levelId)}  ·  chessmed.com  ·  ChessMed Learn course`);

  return canvas.toDataURL("image/png");
}

export async function shareLevelCertificate(c: LevelCertificate, dataUrl?: string): Promise<boolean> {
  haptics.light();
  try {
    const data = (dataUrl || drawLevelCertificate(c)).split(",")[1];
    const { uri } = await Filesystem.writeFile({
      path: `chessmed-${c.levelId}-certificate-${Date.now()}.png`, data, directory: Directory.Cache,
    });
    await Share.share({
      title: `ChessMed ${c.levelTitle} certificate`,
      text: `I completed ${c.levelTitle} of the ChessMed chess course! https://chessmed.com`,
      files: [uri],
      dialogTitle: "Share or save your certificate",
    });
    return true;
  } catch (e: any) {
    if (/cancel/i.test(String(e?.message || e))) return true;
    console.warn("Certificate share failed:", e);
    return false;
  }
}
