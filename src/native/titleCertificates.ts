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

/** Draws the certificate and returns a PNG data URL. */
export function drawTitleCertificate(c: TitleCertificate): string {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const cx = W / 2;
  const gold = '#B8862B';
  const navy = '#0F1B33';

  // Paper
  const paper = ctx.createRadialGradient(cx, H / 2, 100, cx, H / 2, 1000);
  paper.addColorStop(0, '#FFFDF6'); paper.addColorStop(1, '#F3E9D2');
  ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);

  // Borders: navy band, then thin gold lines
  ctx.strokeStyle = navy; ctx.lineWidth = 28; ctx.strokeRect(14, 14, W - 28, H - 28);
  ctx.strokeStyle = gold; ctx.lineWidth = 4; ctx.strokeRect(52, 52, W - 104, H - 104);
  ctx.lineWidth = 1.5; ctx.strokeRect(66, 66, W - 132, H - 132);

  // Corner knights
  ctx.fillStyle = gold; ctx.font = `64px ${SERIF}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  for (const [x, y] of [[118, 118], [W - 118, 118], [118, H - 118], [W - 118, H - 118]]) ctx.fillText('♞', x, y);

  ctx.textBaseline = 'alphabetic';

  // Brand
  ctx.fillStyle = navy; ctx.font = `700 40px ${SANS}`;
  ctx.fillText('♞  CHESSMED ACADEMY', cx, 170);

  // Heading
  ctx.fillStyle = navy; ctx.font = `700 84px ${SERIF}`;
  ctx.fillText('Certificate of Achievement', cx, 285);
  ctx.strokeStyle = gold; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx - 300, 322); ctx.lineTo(cx + 300, 322); ctx.stroke();

  ctx.fillStyle = '#475569'; ctx.font = `italic 38px ${SERIF}`;
  ctx.fillText('This certifies that', cx, 400);

  // Name
  ctx.fillStyle = navy;
  fitFont(ctx, c.name, '700', SERIF, 96, W - 360);
  ctx.fillText(c.name, cx, 510);
  ctx.strokeStyle = '#CBB78A'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 420, 545); ctx.lineTo(cx + 420, 545); ctx.stroke();

  ctx.fillStyle = '#475569'; ctx.font = `italic 38px ${SERIF}`;
  ctx.fillText('has earned the ChessMed title of', cx, 615);

  // Red badge + title name
  ctx.font = `700 54px ${SANS}`;
  const badgeW = ctx.measureText(c.title.short).width + 40;
  const gap = 26;
  const nameSize = fitFont(ctx, c.title.name, '700', SERIF, 72, W - 400 - badgeW - gap);
  const nameW = ctx.measureText(c.title.name).width;
  const x0 = cx - (badgeW + gap + nameW) / 2;
  const baseY = 720;
  ctx.fillStyle = '#B71C1C'; roundRect(ctx, x0, baseY - 62, badgeW, 80, 10); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.font = `700 54px ${SANS}`; ctx.fillText(c.title.short, x0 + badgeW / 2, baseY - 3);
  ctx.textAlign = 'left'; ctx.fillStyle = '#7A1414'; ctx.font = `700 ${nameSize}px ${SERIF}`;
  ctx.fillText(c.title.name, x0 + badgeW + gap, baseY);
  ctx.textAlign = 'center';

  ctx.fillStyle = '#475569'; ctx.font = `30px ${SERIF}`;
  ctx.fillText(`by collecting ${c.title.xp.toLocaleString('en-IN')} XP through playing and learning chess on ChessMed.`, cx, 805);

  // Seal (centre bottom)
  const sy = 935;
  ctx.fillStyle = gold; ctx.beginPath();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = i % 2 ? 74 : 84;
    ctx.lineTo(cx + Math.cos(a) * r, sy + Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#D9A83F'; ctx.beginPath(); ctx.arc(cx, sy, 64, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#FFF4D6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, sy, 56, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#FFFFFF'; ctx.font = `64px ${SERIF}`; ctx.textBaseline = 'middle';
  ctx.fillText('♞', cx, sy + 2);
  ctx.textBaseline = 'alphabetic';

  // Date (left) and signature (right)
  const colY = 950;
  ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(220, colY); ctx.lineTo(560, colY); ctx.moveTo(W - 560, colY); ctx.lineTo(W - 220, colY); ctx.stroke();
  ctx.fillStyle = navy; ctx.font = `600 32px ${SERIF}`;
  ctx.fillText(c.earned ? formatCertDate(c.earned) : 'ChessMed Play Arena', 390, colY - 18);
  ctx.fillText('ChessMed Academy', W - 390, colY - 18);
  ctx.fillStyle = '#64748B'; ctx.font = `24px ${SANS}`;
  ctx.fillText(c.earned ? 'Date earned' : 'Earned in', 390, colY + 38);
  ctx.fillText('Awarded by', W - 390, colY + 38);

  // Footer
  ctx.fillStyle = '#94A3B8'; ctx.font = `22px ${SANS}`;
  ctx.fillText(`Certificate ID ${titleCertId(c.uid, c.title.id)}  ·  chessmed.com  ·  A ChessMed XP title, not an official FIDE title`, cx, H - 92);

  return canvas.toDataURL('image/png');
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
