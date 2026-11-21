import { Browser } from '@capacitor/browser';
import type { E_Certificate } from '../lib/certificateService';
import { PUBLIC_ORIGIN } from './runtime';

/** A certificate as shown in the app, from either source the website uses. */
export interface AppCert {
  code: string;
  title: string;
  date: string;
  name: string;
  standing: string;
  score: number;
  /** Where the PDF can be downloaded. Android's in-app WebView cannot save files, so the PDF opens in the browser. */
  pdfPath: string;
}

export function fromIssued(c: E_Certificate): AppCert {
  return {
    code: c.certificateId,
    title: c.tournamentTitle,
    date: c.tournamentDate,
    name: c.recipientName,
    standing: c.position,
    score: c.score || 0,
    pdfPath: `/play-zone/verify?id=${encodeURIComponent(c.certificateId)}`,
  };
}

/** Same mapping as the website's CertificatesPortal (October tournament registrations). */
export function fromRegistration(reg: any, email: string): AppCert {
  const code = reg.certificateCode || `CM-OCT25-${String(reg.id || '').replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()}`;
  return {
    code,
    title: reg.tournamentName || 'ChessMed Sunday Grand Rapid Championship',
    date: reg.tournamentDate || 'Sunday, October 25, 2026',
    name: reg.name || reg.studentName || 'ChessMed Competitor',
    standing: reg.position || 'Confirmed Grand Contender',
    score: reg.score || 0,
    pdfPath: `/certificates?q=${encodeURIComponent(email)}`,
  };
}

export function verifyLink(code: string) {
  return `${PUBLIC_ORIGIN}/play-zone/verify?id=${encodeURIComponent(code)}`;
}

export function openPdf(cert: AppCert) {
  return Browser.open({ url: PUBLIC_ORIGIN + cert.pdfPath }).catch(() => {});
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
