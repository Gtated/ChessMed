/**
 * App-only: "Share your achievement". Draws a branded square card (dark navy + green) on a canvas,
 * saves it to the app cache and opens Android's share sheet (WhatsApp, Instagram, ...).
 * If the image step fails, it still shares the text + link.
 */
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { PUBLIC_ORIGIN } from './runtime';
import { haptics } from '../lib/haptics';

export interface Achievement {
  /** Big line in the middle of the card, e.g. "#1" or "12 days". */
  big: string;
  /** Line under it, e.g. "on today's leaderboard". */
  label: string;
  /** Small emoji above the big line. */
  emoji?: string;
  /** Player name shown on the card. */
  name: string;
  /** Short title label drawn as a red badge before the name, e.g. "GM" (optional). */
  title?: string;
  /** Message text sent with the image. The link is added automatically. */
  message: string;
}

/** Link shared with every achievement. Referral codes can be added here later. */
export const shareLink = () => PUBLIC_ORIGIN;

const SIZE = 1080;

function wrapCenter(ctx: CanvasRenderingContext2D, text: string, y: number, maxWidth: number, lineHeight: number) {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, SIZE / 2, y + i * lineHeight));
}

function fit(ctx: CanvasRenderingContext2D, text: string, weight: string, start: number, maxWidth: number) {
  let size = start;
  do { ctx.font = `${weight} ${size}px system-ui, sans-serif`; size -= 8; } while (ctx.measureText(text).width > maxWidth && size > 40);
}

/** The player name at y=860, with a red title badge (same style as the app's TitleBadge) before it. */
function drawName(ctx: CanvasRenderingContext2D, name: string, title?: string) {
  const y = 860;
  if (!title) {
    ctx.fillStyle = '#22C55E'; fit(ctx, name, '700', 56, SIZE - 200);
    ctx.fillText(name, SIZE / 2, y);
    return;
  }
  ctx.font = '700 40px system-ui, sans-serif';
  const badgeW = ctx.measureText(title).width + 28;
  const gap = 18;
  ctx.fillStyle = '#22C55E'; fit(ctx, name, '700', 56, SIZE - 200 - badgeW - gap);
  const nameFont = ctx.font;
  const nameW = ctx.measureText(name).width;
  const x0 = SIZE / 2 - (badgeW + gap + nameW) / 2;
  ctx.fillStyle = '#B71C1C';
  ctx.beginPath();
  if ((ctx as any).roundRect) (ctx as any).roundRect(x0, y - 48, badgeW, 60, 8); else ctx.rect(x0, y - 48, badgeW, 60);
  ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = '700 40px system-ui, sans-serif';
  ctx.fillText(title, x0 + badgeW / 2, y - 4);
  ctx.textAlign = 'left'; ctx.fillStyle = '#22C55E'; ctx.font = nameFont;
  ctx.fillText(name, x0 + badgeW + gap, y);
  ctx.textAlign = 'center';
}

/** Returns the card as base64 PNG (without the data: prefix). */
function drawCard(a: Achievement): string {
  const c = document.createElement('canvas');
  c.width = SIZE; c.height = SIZE;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, SIZE, SIZE);
  bg.addColorStop(0, '#111827'); bg.addColorStop(1, '#0F172A');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, SIZE, SIZE);

  // Soft green glow behind the number
  const glow = ctx.createRadialGradient(SIZE / 2, SIZE * 0.47, 40, SIZE / 2, SIZE * 0.47, 460);
  glow.addColorStop(0, 'rgba(34,197,94,0.28)'); glow.addColorStop(1, 'rgba(34,197,94,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, SIZE, SIZE);

  // Border
  ctx.strokeStyle = 'rgba(34,197,94,0.55)'; ctx.lineWidth = 8;
  ctx.strokeRect(36, 36, SIZE - 72, SIZE - 72);

  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';

  // Brand
  ctx.fillStyle = '#22C55E'; ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('♞ ChessMed', SIZE / 2, 170);

  if (a.emoji) { ctx.font = '120px system-ui, sans-serif'; ctx.fillText(a.emoji, SIZE / 2, 380); }

  ctx.fillStyle = '#ffffff'; fit(ctx, a.big, '900', 220, SIZE - 160);
  ctx.fillText(a.big, SIZE / 2, a.emoji ? 600 : 560);

  ctx.fillStyle = '#e2e8f0'; ctx.font = '600 54px system-ui, sans-serif';
  wrapCenter(ctx, a.label, a.emoji ? 690 : 660, SIZE - 200, 66);

  drawName(ctx, a.name, a.title);

  ctx.fillStyle = '#94a3b8'; ctx.font = '500 40px system-ui, sans-serif';
  ctx.fillText('Play chess · Earn XP · Earn titles', SIZE / 2, 940);
  ctx.fillStyle = '#cbd5e1'; ctx.font = '700 40px system-ui, sans-serif';
  ctx.fillText(shareLink().replace(/^https?:\/\//, ''), SIZE / 2, 995);

  return c.toDataURL('image/png').split(',')[1];
}

/** Opens the share sheet. Returns false only if nothing could be shared. */
export async function shareAchievement(a: Achievement): Promise<boolean> {
  haptics.light();
  const text = `${a.message} ${shareLink()}`;
  let files: string[] | undefined;
  try {
    const { uri } = await Filesystem.writeFile({ path: `chessmed-share-${Date.now()}.png`, data: drawCard(a), directory: Directory.Cache });
    files = [uri];
  } catch (e) {
    console.warn('Share image failed, sharing text only:', e);
  }
  try {
    await Share.share({ title: 'ChessMed', text, files, dialogTitle: 'Share your achievement' });
    return true;
  } catch (e: any) {
    // Closing the sheet without picking an app also lands here - that is fine.
    if (/cancel/i.test(String(e?.message || e))) return true;
    console.warn('Share failed:', e);
    return false;
  }
}
