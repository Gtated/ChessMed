/**
 * App-only re-exports kept for older imports: certificate drawing (src/shared/progress/certificateArt.ts) and
 * saving / sharing (src/shared/progress/certificateShare.ts, phone part in src/native/appPlatform.ts).
 */
export * from '../shared/progress/certificateShare';

/** Folder (inside the phone's public Documents folder) where "Download" saves certificates. */
export const CERT_FOLDER = 'ChessMed';
