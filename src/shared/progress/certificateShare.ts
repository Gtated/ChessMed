/**
 * Saving and sharing certificates (app and website). The phone-specific part (Android's share sheet, saving into
 * Documents > ChessMed) and the browser's version sit behind platform() (src/shared/platform.ts).
 */
import { haptics } from '../../lib/haptics';
import { platform } from '../platform';
import {
  drawLevelCertificate, drawTitleCertificate, drawTournamentCertificate,
  type LevelCertificate, type TitleCertificate, type TournamentCertificate,
} from './certificateArt';

export * from './certificateArt';

/**
 * "Download": app - saves the certificate image straight into the phone's storage, Documents > ChessMed, where the
 * Files app can find it (Android 11+, no permission; older Android returns false and the screen falls back to the
 * share sheet). Website - downloads the picture.
 */
export async function saveCertificateToPhone(dataUrl: string, name: string): Promise<boolean> {
  haptics.light();
  const safe = name.replace(/[^a-zA-Z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'certificate';
  return platform().saveImage(dataUrl, `ChessMed-${safe}-${Date.now()}.png`);
}

const shareCert = async (dataUrl: string, fileName: string, title: string, text: string): Promise<boolean> => {
  try {
    return await platform().shareImage({ base64: dataUrl.split(',')[1], fileName, title, text, dialogTitle: 'Share or save your certificate' });
  } catch (e) {
    console.warn('Certificate share failed:', e);
    return false;
  }
};

/** Share sheet with a tournament certificate image (save to Photos / Files, or send it). */
export async function shareTournamentCertificate(c: TournamentCertificate, dataUrl?: string): Promise<boolean> {
  haptics.light();
  let url: string;
  try { url = dataUrl || drawTournamentCertificate(c); } catch (e) { console.warn('Certificate share failed:', e); return false; }
  return shareCert(url, `chessmed-certificate-${c.code.replace(/[^a-zA-Z0-9-]/g, '')}-${Date.now()}.png`, 'ChessMed certificate',
    // Text for the people it is shared with; nothing in the app opens this link.
    `My ChessMed certificate for ${c.title}. Check it: https://chessmed.com/play-zone/verify?id=${encodeURIComponent(c.code)}`);
}

/** Opens the share sheet with the certificate image. Returns false only if nothing could be shared. */
export async function shareTitleCertificate(c: TitleCertificate, dataUrl?: string): Promise<boolean> {
  haptics.light();
  let url: string;
  try { url = dataUrl || drawTitleCertificate(c); } catch (e) { console.warn('Certificate share failed:', e); return false; }
  return shareCert(url, `chessmed-${c.title.id}-certificate-${Date.now()}.png`, `${c.title.name} certificate`,
    `I earned the ${c.title.name} (${c.title.short}) title on ChessMed! https://chessmed.com`);
}

export async function shareLevelCertificate(c: LevelCertificate, dataUrl?: string): Promise<boolean> {
  haptics.light();
  let url: string;
  try { url = dataUrl || drawLevelCertificate(c); } catch (e) { console.warn('Certificate share failed:', e); return false; }
  return shareCert(url, `chessmed-${c.levelId}-certificate-${Date.now()}.png`, `ChessMed ${c.levelTitle} certificate`,
    `I completed ${c.levelTitle} of the ChessMed chess course! https://chessmed.com`);
}
