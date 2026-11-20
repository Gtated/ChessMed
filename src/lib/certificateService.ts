import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  query, 
  where, 
  orderBy, 
  serverTimestamp,
  writeBatch,
  Timestamp 
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { isOfflineError } from './chessFirebase';
import { jsPDF } from 'jspdf';

export interface CertificateConfig {
  header: string;
  subtitle: string;
  body1: string;
  body2: string;
  signatureName: string;
  signatureTitle: string;
  enabled: boolean;
}

export interface E_Certificate {
  certificateId: string;
  userId: string;
  tournamentId: string;
  tournamentTitle: string;
  tournamentDate: string;
  recipientName: string;
  position: string;
  score: number;
  issuedAt: any; // Timestamp
}

const DEFAULT_CONFIG: CertificateConfig = {
  header: 'CHESSMED GRAND ARENA',
  subtitle: 'CERTIFICATE OF ACHIEVEMENT & CHAMPIONSHIP STANDING',
  body1: 'This credential is officially conferred to certify that ChessMed Arena competitor',
  body2: 'has successfully completed and participated with high competitive standing in the tournament event',
  signatureName: 'Nilesh',
  signatureTitle: 'CEO & Founder, ChessMed Academy',
  enabled: true,
};

// 1. Get or initialized configuration
export async function getCertificateConfig(): Promise<CertificateConfig> {
  try {
    const docRef = doc(db, 'play_certificates', 'settings_template');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data() as CertificateConfig;
    }
    // Return default offline fallback rather than trying to perform a client-side write (which requires Admin permissions)
    return DEFAULT_CONFIG;
  } catch (error: any) {
    const isOffline = error?.message?.includes('offline') || !navigator.onLine;
    if (isOffline) {
      console.warn("[Offline] Using default local certificate settings template:", error?.message || error);
    } else {
      console.warn("Unable to load certificate settings template, using local default:", error?.message || error);
    }
    return DEFAULT_CONFIG;
  }
}

// 2. Save configuration
export async function saveCertificateConfig(config: CertificateConfig): Promise<void> {
  try {
    const docRef = doc(db, 'play_certificates', 'settings_template');
    await setDoc(docRef, config);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'play_certificates/settings_template');
    throw error;
  }
}

// 3. Auto Generate certificates for a completed tournament
export async function generateCertificatesForTournament(
  tournamentId: string,
  tournamentTitle: string,
  tournamentDateString: string,
  playersMap: { [uid: string]: any }
): Promise<void> {
  try {
    const config = await getCertificateConfig();
    if (!config.enabled) {
      console.log(`[Certificates] Generation disabled by Admin settings.`);
      return;
    }

    const playersList = Object.values(playersMap || {});
    if (playersList.length === 0) {
      console.log(`[Certificates] No participants found to issue credentials for.`);
      return;
    }

    // Sort players to rank them
    const sortedPlayers = [...playersList].sort((a, b) => b.points - a.points || b.wins - a.wins);

    const batch = writeBatch(db);
    const issuanceTimestamp = serverTimestamp();

    for (let index = 0; index < sortedPlayers.length; index++) {
      const p = sortedPlayers[index];
      const rank = index + 1;
      
      // Determine elegant position text: 1st Place, 2nd Place, 3rd Place or Competitor
      let position = 'Honorable Contender';
      if (rank === 1) position = 'Tournament Champion (1st Place)';
      else if (rank === 2) position = 'Runner-Up (2nd Place)';
      else if (rank === 3) position = 'Bronze Medalist (3rd Place)';
      else if (rank <= 10) position = `Top 10 Finisher (Rank #${rank})`;

      // Generate a Certificate ID in style CM-YEAR-XXXXX
      const year = new Date().getFullYear();
      const randomDigits = Math.floor(10000 + Math.random() * 90000); // 5 digits
      const certificateId = `CM-${year}-${randomDigits}`;

      const certRef = doc(db, 'play_certificates', certificateId);
      
      const newCert: E_Certificate = {
        certificateId,
        userId: p.uid,
        tournamentId,
        tournamentTitle,
        tournamentDate: tournamentDateString || new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
        recipientName: p.username || 'Challenger', // Fallback to username if fullName is missing
        position,
        score: p.points || 0,
        issuedAt: issuanceTimestamp,
      };

      batch.set(certRef, newCert);
    }

    await batch.commit();
    console.log(`[Certificates] Successfully generated ${sortedPlayers.length} credentials for tournament: ${tournamentId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `play_certificates_bulk`);
    throw error;
  }
}

// 4. Regenerate / Force Issue single tournament certificates
export async function regenerateCertificates(
  tournamentId: string,
  tournamentTitle: string,
  tournamentDate: string,
  playersMap: { [uid: string]: any }
): Promise<void> {
  // Same logic as auto issuance but deletes old certificates first
  try {
    const q = query(collection(db, 'play_certificates'), where('tournamentId', '==', tournamentId));
    const snaps = await getDocs(q);
    const deleteBatch = writeBatch(db);
    snaps.forEach(docSnap => {
      deleteBatch.delete(docSnap.ref);
    });
    await deleteBatch.commit();

    await generateCertificatesForTournament(tournamentId, tournamentTitle, tournamentDate, playersMap);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `play_certificates_regenerate`);
    throw error;
  }
}

// 5. Fetch all certificates for a single user (with offline / quota caching)
export async function getUserCertificates(userId: string): Promise<E_Certificate[]> {
  const cacheKey = `cached_user_certs_${userId}`;
  try {
    const q = query(
      collection(db, 'play_certificates'), 
      where('userId', '==', userId)
    );
    const snaps = await getDocs(q);
    const certs: E_Certificate[] = [];
    snaps.forEach(d => {
      certs.push(d.data() as E_Certificate);
    });
    try {
      localStorage.setItem(cacheKey, JSON.stringify(certs));
    } catch (e) {}
    return certs;
  } catch (error: any) {
    if (isOfflineError(error)) {
      console.warn("[Quota/Offline Notice] Unable to load certificates from Firestore. Using cached or empty state:", error?.message || error);
      try {
        const local = localStorage.getItem(cacheKey);
        if (local) {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (e) {}
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, 'play_certificates');
    return [];
  }
}

// 6. Verify certificate by ID (Public Authenticator)
export async function verifyCertificate(certificateId: string): Promise<E_Certificate | null> {
  try {
    const cleanId = certificateId.trim().toUpperCase();
    const docRef = doc(db, 'play_certificates', cleanId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data() as E_Certificate;
    }
  } catch (error: any) {
    console.warn("Firestore verify notice:", error?.message || error);
  }

  // Fallback: Check server-side store for tournament registrations
  try {
    const cleanId = certificateId.trim();
    const res = await fetch(`/api/certificates/search?q=${encodeURIComponent(cleanId)}`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.certificates) && data.certificates.length > 0) {
        const item = data.certificates[0];
        return {
          certificateId: item.certificateCode || cleanId,
          userId: item.id || 'participant',
          tournamentId: item.id || 'tmt_oct_25',
          tournamentTitle: item.tournamentName || 'ChessMed Sunday Grand Rapid Championship',
          tournamentDate: item.tournamentDate || 'Sunday, October 25, 2026',
          recipientName: item.name || item.studentName || 'ChessMed Competitor',
          position: 'Confirmed Grand Contender',
          score: 0,
          issuedAt: item.createdAt || null
        };
      }
    }
  } catch (serverErr) {
    console.warn("Server certificate verify fallback notice:", serverErr);
  }

  return null;
}

// 7. Draw premium high-contrast Landscape Certificate PDF
export function downloadCertificatePDF(cert: E_Certificate, config: CertificateConfig) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const width = doc.internal.pageSize.getWidth(); // 297mm
  const height = doc.internal.pageSize.getHeight(); // 210mm

  // Get current downloading date dynamically in US format (e.g., "May 25, 2026")
  const downloadingDateStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  // Website color theme mappings:
  // Dark Slate Blue: RGB(15, 23, 42) -> #0F172A
  // Brand Emerald: RGB(34, 197, 94) -> #22C55E
  // Brand Gold/Yellow: RGB(250, 204, 21) -> #FACC15
  // Slate Grey (Text): RGB(148, 163, 184) -> #94A3B8

  // 1. Fill Background - Website Dark Slate Blue (#0F172A)
  doc.setFillColor(15, 23, 42); 
  doc.rect(0, 0, width, height, 'F');

  // 2. Draw Premium Double Theme Borders
  // Outer Border: Brand Emerald Green
  doc.setDrawColor(34, 197, 94);
  doc.setLineWidth(1.6);
  doc.rect(10, 10, width - 20, height - 20, 'S');

  // Inner Border: Brand Gold
  doc.setDrawColor(250, 204, 21);
  doc.setLineWidth(0.4);
  doc.rect(12.5, 12.5, width - 25, height - 25, 'S');

  // 3. Elegant Geometric Corners (Royal Academy framing in Emerald Green)
  const drawCorner = (x: number, y: number, xDir: number, yDir: number) => {
    doc.setDrawColor(34, 197, 94);
    doc.setLineWidth(1.2);
    doc.line(x, y, x + xDir * 16, y);
    doc.line(x, y, x, y + yDir * 16);
    doc.setDrawColor(250, 204, 21); // Inner accent
    doc.line(x + xDir * 4, y, x, y + yDir * 4);
  };
  drawCorner(15, 15, 1, 1);
  drawCorner(width - 15, 15, -1, 1);
  drawCorner(15, height - 15, 1, -1);
  drawCorner(width - 15, height - 15, -1, -1);

  const cx = width / 2;

  // 4. Emerald crown center motif logo watermark
  doc.setFillColor(34, 197, 94); // Theme Emerald Green logo
  // Central peak
  doc.triangle(cx - 3, 44, cx + 3, 44, cx, 38, 'F');
  // Left peak
  doc.triangle(cx - 8, 46, cx - 2, 46, cx - 5, 41, 'F');
  // Right peak
  doc.triangle(cx + 2, 46, cx + 8, 46, cx + 5, 41, 'F');
  // Crown base
  doc.rect(cx - 8, 47, 16, 2, 'F');

  // 5. Typography Headings - Clean White and Emerald Green
  doc.setTextColor(255, 255, 255); // White primary header
  doc.setFont('times', 'bold');
  doc.setFontSize(26);
  doc.text((config.header || 'CHESSMED GRAND ARENA').toUpperCase(), cx, 30, { align: 'center' });

  doc.setTextColor(34, 197, 94); // Emerald subtitle
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.text((config.subtitle || 'CERTIFICATE OF ACHIEVEMENT').toUpperCase(), cx, 60, { align: 'center' });

  // Separator line - Gold
  doc.setDrawColor(250, 204, 21);
  doc.setLineWidth(0.6);
  doc.line(cx - 35, 66, cx + 35, 66);

  // Body line 1 - Slate Gray text
  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(config.body1 || 'This credential is officially conferred to certify that ChessMed Arena competitor', cx, 78, { align: 'center' });

  // Recipient Name - Big bold Brand Gold/Yellow text
  doc.setTextColor(250, 204, 21);
  doc.setFont('times', 'bold');
  doc.setFontSize(30);
  doc.text(cert.recipientName.toUpperCase(), cx, 96, { align: 'center' });

  // Body line 2 - Slate Gray
  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(config.body2 || 'has successfully completed and participated with high competitive standing in', cx, 108, { align: 'center' });

  // Tournament title in italic white times font
  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bolditalic');
  doc.setFontSize(19);
  doc.text(cert.tournamentTitle, cx, 120, { align: 'center' });

  // Performance badges / Rank - Emerald Theme Color
  doc.setTextColor(34, 197, 94);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  const positionText = cert.position 
    ? `AWARDED LEVEL: ${cert.position.toUpperCase()}`
    : 'COMPLETED HIGHEST COMPETITIVE STANDING';
  const scoreText = cert.score && cert.score > 0 ? `  |  ARENA TALLY SCORE: ${cert.score} POINTS` : '';
  doc.text(`${positionText}${scoreText}`, cx, 132, { align: 'center' });

  // Dates - Using current downloadingDateStr as official issued date
  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Official Issued Date: ${downloadingDateStr}`, cx, 144, { align: 'center' });

  // Footer separators
  doc.setDrawColor(30, 41, 59); // Slate-800 divider line
  doc.setLineWidth(0.3);
  doc.line(30, 156, width - 30, 156);

  // Signature Block Left
  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(config.signatureName || 'Nilesh', 40, 172);
  doc.text(config.signatureTitle || 'CEO & Founder, ChessMed Academy', 40, 176);
  // Signature line - Emerald Green
  doc.setDrawColor(34, 197, 94);
  doc.setLineWidth(0.4);
  doc.line(40, 168, 90, 168);
  // Elegant handwritten signature simulation in gold italic
  doc.setTextColor(250, 204, 21);
  doc.setFont('times', 'italic');
  doc.setFontSize(15);
  doc.text(config.signatureName || 'Nilesh', 46, 165);

  // Authenticity Block Right
  const rx = width - 40;
  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('ChessMed Global Registry', rx, 172, { align: 'right' });
  doc.text(`Certificate ID: ${cert.certificateId}`, rx, 176, { align: 'right' });
  // Registry line - Emerald Green
  doc.setDrawColor(34, 197, 94);
  doc.setLineWidth(0.4);
  doc.line(rx - 65, 168, rx, 168);

  // Center Verification & Academy Portal Link
  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Verify authenticity or explore programs at:', cx, 171, { align: 'center' });

  doc.setTextColor(34, 197, 94); // Brand Emerald Green
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('https://chessmed.com', cx, 176, { align: 'center' });
  doc.link(cx - 22, 172, 44, 5, { url: 'https://chessmed.com' });

  // Decorative vector security marker - Emerald & Gold
  doc.setDrawColor(34, 197, 94);
  doc.rect(rx, 153, 5, 5, 'S');
  doc.setFillColor(250, 204, 21);
  doc.rect(rx + 1.2, 154.2, 2.6, 2.6, 'F');

  // Trigger browser download
  doc.save(`certificate_${cert.certificateId.toLowerCase().replace(/-/g, '_')}.pdf`);
}
