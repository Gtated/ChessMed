/**
 * App-only: saving and sharing certificates on the phone (Android's share sheet: Photos, Drive, WhatsApp...;
 * "Download" into Documents > ChessMed). The certificates themselves are drawn by src/shared/progress/certificateArt.ts,
 * re-exported here so the app screens keep one import.
 */
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { haptics } from '../lib/haptics';
import {
  drawLevelCertificate, drawTitleCertificate, drawTournamentCertificate,
  type LevelCertificate, type TitleCertificate, type TournamentCertificate,
} from '../shared/progress/certificateArt';

export * from '../shared/progress/certificateArt';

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
