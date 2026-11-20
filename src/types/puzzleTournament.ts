export interface PuzzleTournamentRegistration {
  id: string;
  studentName: string;
  parentName: string;
  studentAge: number;
  email: string;
  phone: string;
  countryCode: string;
  shippingAddress: string;
  city: string;
  pincode: string;
  paymentStatus: 'pending' | 'completed';
  paymentId?: string;
  orderId?: string;
  amount: number; // 99 INR
  puzzlesSolved: number;
  puzzlesAttempted: number;
  qualified: boolean; // true if puzzlesSolved >= targetThreshold
  targetThreshold: number; // default 15
  medalStatus: 'pending' | 'unlocked' | 'dispatched' | 'delivered';
  trackingNumber?: string;
  dispatchNotes?: string;
  startedAt?: any;
  completedAt?: any;
  createdAt: any;
}

export interface PuzzleTournamentConfig {
  title: string;
  durationMinutes: number; // 15
  minimumThreshold: number; // 15
  entryFee: number; // 99
  prizeTitle: string; // "Real Physical Engraved Medal"
  scheduledDateTime: string; // e.g. "Every Sunday at 5:00 PM IST"
  isOpen: boolean;
}

export const DEFAULT_PUZZLE_TOURNAMENT_CONFIG: PuzzleTournamentConfig = {
  title: "ChessMed 15-Minute Puzzle Championship",
  durationMinutes: 15,
  minimumThreshold: 15,
  entryFee: 99,
  prizeTitle: "Real Physical Engraved Medal",
  scheduledDateTime: "Sunday • 5:00 PM IST (15-Minute Sprint)",
  isOpen: true,
};
