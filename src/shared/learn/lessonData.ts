/**
 * ChessMed Learn: lesson scripts (Android app). Level 1, lessons 2 and 3 (Check, Checkmate), taught by Lion.
 * Source of truth: the "ChessMed Level 1 Lessons" sheet, reviewed by the owner on 29-30 Nov 2026 (the owner removed Checkmate steps mate-06 and mate-07; the other ids are kept so the recorded clips still match).
 * Every position was checked with chess.js: legal, and `answers` lists EVERY move that solves the step.
 *
 * Voice clips: public/audio/lessons/<id>.mp3 for each step's `say` (id = step id) and `hint1` (id = step id + "-h1"),
 * plus the shared LESSON_LINES below. Made by "Claude outputs/lessons/generate-lesson-voices.mjs"
 * (list of clips that exist: lessonClips.json). The text doubles as the speech bubble.
 */
import type { BotAnimal } from '../voice/animalVoices';
import { NEW_LESSONS } from './lessonsL3to5.ts'; // .ts: the voice script imports these files with plain Node
import { MATE1_LESSON } from './lessonMateInOne.ts'; // .ts: the voice script imports these files with plain Node
import { L67_LESSONS } from './lessonsL6to7.ts'; // .ts: the voice script imports these files with plain Node
import { STREAK_LINES } from '../voice/streakLines.ts';

export type StepType = 'learn' | 'try' | 'quiz' | 'real' | 'boss';

/** What the second hint shows on the board. */
export interface BoardHint {
  /** Squares to light up. */
  squares?: string[];
  /** Arrows [from, to]. */
  arrows?: [string, string][];
  /** Light up this King's square and every square around it (where it could run). */
  kingZone?: string;
}

export interface LessonStep {
  id: string;
  type: StepType;
  /** Lion's spoken line (the "Story version" column). */
  say: string;
  /** Position. The side to move is the side the child plays (or, in a quiz, the side being asked about). */
  fen: string;
  /**
   * learn: a move the app plays by itself after `say` ends (SAN), or none.
   * try / real / boss: the child plays a move.
   * quiz: the child taps an answer.
   */
  demo?: string;
  /** Short task shown above the board. */
  task?: string;
  /** try / real / boss: every move (SAN, with + or #) that counts as correct. */
  answers?: string[];
  /** boss "find all": the child must find every move in `answers` (each one, then the board resets). */
  findAll?: boolean;
  /** quiz: the buttons, and which one is right ('tapPiece' = tap a piece on the board instead). */
  quiz?: { kind: 'buttons'; options: string[]; correct: string } | { kind: 'tapPiece'; correct: string };
  hint1?: string;
  hint2?: BoardHint;
  /** Lichess puzzle id for real positions (CC0 Lichess puzzle database). */
  lichessId?: string;
  /** learn: several moves (SAN) the app plays one by one after `say` (~0.8 s apart), e.g. a repetition. */
  demoLine?: string[];
  /**
   * Moves (SAN) the app plays one by one (~0.8 s apart) to show what the tactic wins: after the child's correct move
   * (try / real / boss / practice puzzles; the child only finds the first move), or after `demo` on a learn step.
   */
  after?: string[];
  /** learn: a small animation over the board (LessonScreen StepOverlay). */
  overlay?: 'repetition' | 'fiftyMoves' | 'handshake';
  /** practice only: the Hindi bubble text of this puzzle (button questions differ per board). */
  sayHi?: string;
  /** practice button question: shown (text only, not spoken) under the board after the answer. */
  why?: { en: string; hi: string };
}

export interface Lesson {
  id: string;
  title: string;
  teacher: BotAnimal;
  steps: LessonStep[];
  /** Said when the lesson is finished. */
  doneLine: { id: string; text: string };
  /** The teacher's own feedback lines. Lessons without it use LESSON_LINES (Lion's). */
  feedback?: FeedbackLines;
}

export interface FeedbackLines {
  correct: { id: string; text: string }[];
  hint2: { id: string; text: string }[];
  show: { id: string; text: string }[];
  foundOne: { id: string; text: string }[];
}

const CHECK_STEPS: LessonStep[] = [
  {
    id: 'check-01', type: 'learn', fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', demo: 'Ra8+',
    say: 'Gather round, little ones! Long ago in India, there was a kingdom of 64 squares. Its greatest treasure was not gold. It was the King! One day a brave Rook rode up the road and stared straight at the enemy King. The guards shouted, "Check!" That means: watch out, your King is under attack!',
  },
  {
    id: 'check-02', type: 'try', fen: '4k3/8/8/8/8/8/8/3QK3 w - - 0 1',
    say: 'Then came the mighty Queen. She travels far, on straight roads and slanting roads. Can you make her give check?',
    task: 'Give check with the Queen', answers: ['Qa4+', 'Qd7+', 'Qd8+', 'Qe2+', 'Qh5+'],
    hint1: 'The Queen moves like a Rook and a Bishop together. Find a line that reaches the King.',
    hint2: { squares: ['a4'] },
  },
  {
    id: 'check-03', type: 'learn', fen: 'R3k3/8/8/8/8/8/8/4K3 b - - 0 1',
    say: 'Now remember the kingdom\'s golden rule. When your King hears "Check!", you must save him at once. Nothing else comes first. Never ignore a check!',
  },
  {
    id: 'check-04', type: 'try', fen: '6k1/8/8/8/8/8/8/R3K3 w - - 0 1',
    say: 'Now you are the general! Send your Rook to warn the enemy King.',
    task: 'Give check with the Rook', answers: ['Ra8+'],
    hint1: 'Rooks move in straight lines. Which line leads to the King?',
    hint2: { squares: ['a8'] },
  },
  {
    id: 'check-05', type: 'try', fen: '4k3/8/8/8/8/3B4/8/4K3 w - - 0 1',
    say: 'Your Bishop walks only on slanting roads. Can you make him give check?',
    task: 'Give check with the Bishop', answers: ['Bb5+', 'Bg6+'],
    hint1: 'Bishops move on diagonals. Find a diagonal that touches the King.',
    hint2: { squares: ['g6'] },
  },
  {
    id: 'check-06', type: 'try', fen: '4k3/8/8/1N6/8/8/8/4K3 w - - 0 1',
    say: 'Time for your sneaky Knight! Jump in and give check.',
    task: 'Give check with the Knight', answers: ['Nc7+', 'Nd6+'],
    hint1: 'Knights jump in an L: two squares one way, then one to the side.',
    hint2: { squares: ['c7'] },
  },
  {
    id: 'check-07', type: 'quiz', fen: '4k3/8/8/8/8/8/8/4R1K1 b - - 0 1',
    say: 'A guard needs your help. Is the black King in danger right now? Yes or no?',
    task: 'Is the black King in check?', quiz: { kind: 'buttons', options: ['Yes', 'No'], correct: 'Yes' },
    hint1: "Follow the Rook's line up the board. Is anything in the way?",
    hint2: { arrows: [['e1', 'e8']] },
  },
  {
    id: 'check-08', type: 'quiz', fen: '4k3/4p3/8/8/8/8/8/4R1K1 b - - 0 1',
    say: 'Hmm, a little Pawn is standing in the road. Is the King still in check?',
    task: 'Is the black King in check?', quiz: { kind: 'buttons', options: ['Yes', 'No'], correct: 'No' },
    hint1: 'Look closely. Is something standing between the Rook and the King?',
    hint2: { arrows: [['e1', 'e7']] },
  },
  {
    id: 'check-09', type: 'quiz', fen: '4k3/8/8/1B6/8/8/8/6K1 b - - 0 1',
    say: 'The Bishop is watching from far away. Is it check?',
    task: 'Is the black King in check?', quiz: { kind: 'buttons', options: ['Yes', 'No'], correct: 'Yes' },
    hint1: "Trace the Bishop's diagonal toward the King.",
    hint2: { arrows: [['b5', 'e8']] },
  },
  {
    id: 'check-10', type: 'quiz', fen: '4k3/8/5N2/8/8/8/8/R5K1 b - - 0 1',
    say: 'Someone is attacking the King, but who? Find the attacker and tap it!',
    task: 'Tap the piece giving check', quiz: { kind: 'tapPiece', correct: 'f6' },
    hint1: "Only one piece can reach the King. Remember the Knight's L-jump.",
    hint2: { arrows: [['f6', 'e8']] },
  },
  {
    id: 'check-11', type: 'real', fen: '2R5/8/6k1/8/5K1p/8/8/6r1 w - - 3 71', lichessId: '7TWnJ',
    say: 'Scouts have brought news from a real battle on the chessfield! Find a move that gives check.',
    task: 'Give check', answers: ['Rg8+', 'Rc6+'],
    hint1: 'Your Rook checks along a row or a column. Find one that reaches the King.',
    hint2: { squares: ['g6'] },
  },
  {
    id: 'check-12', type: 'boss', fen: 'R7/5pp1/7p/p3k3/8/2K3P1/4rP1P/8 w - - 0 40', lichessId: 'xI4Mh',
    say: "Lion's challenge! In this battle, three different soldiers can give check. Find all three to become a Royal Guard!",
    task: 'Find all 3 checks', answers: ['Re8+', 'Rxa5+', 'f4+'], findAll: true,
    hint1: "Don't forget your Pawns! They can give check too.",
    hint2: { squares: ['e5'] },
  },
];

const CHECKMATE_STEPS: LessonStep[] = [
  {
    id: 'mate-01', type: 'learn', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', demo: 'Ra8#',
    say: 'The enemy King hid in his castle, behind his own Pawns. He thought he was safe. Then my Rook raced along the back road. Watch!',
  },
  {
    id: 'mate-02', type: 'learn', fen: 'R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1',
    say: 'The King looked left, right and forward. His own Pawns blocked every path! Nobody could stop the Rook or capture it. This is called "checkmate" and checkmate wins the whole game!',
    hint2: { kingZone: 'g8' }, // shown while Lion speaks (the King's blocked squares)
  },
  {
    id: 'mate-03', type: 'try', fen: '7k/4Q3/6K1/8/8/8/8/8 w - - 0 1',
    say: 'The Queen and her King are best friends. When the Queen walks right up to the enemy King, her own King protects her. Can you find the checkmate?',
    task: 'Find the checkmate', answers: ['Qd8#', 'Qe8#', 'Qf8#', 'Qg7#', 'Qh7#'],
    hint1: 'Put the Queen next to the enemy King where your King protects her, or attack the back row.',
    hint2: { squares: ['g7'] },
  },
  {
    id: 'mate-04', type: 'quiz', fen: 'R5k1/5p1p/8/8/8/8/8/6K1 b - - 0 1',
    say: 'Look carefully, one Pawn has moved. Check or checkmate now?',
    task: 'Check or checkmate?', quiz: { kind: 'buttons', options: ['Check', 'Checkmate'], correct: 'Check' },
    hint1: 'Look at the square next to the King. Is it free and safe?',
    hint2: { kingZone: 'g8' },
  },
  {
    id: 'mate-05', type: 'quiz', fen: '6Qk/8/6K1/8/8/8/8/8 b - - 0 1',
    say: 'The Queen is right next to the King. But is anyone protecting her? Check or checkmate?',
    task: 'Check or checkmate?', quiz: { kind: 'buttons', options: ['Check', 'Checkmate'], correct: 'Check' },
    hint1: 'Can the King capture the Queen? Is she protected?',
    hint2: { kingZone: 'h8' },
  },


  {
    id: 'mate-08', type: 'try', fen: 'k7/8/1K6/8/8/8/8/6Q1 w - - 0 1',
    say: 'The Queen and her King are ready. Win the game with a checkmate!',
    task: 'Find the checkmate', answers: ['Qg8#'],
    hint1: 'Your King already guards the squares in front of the enemy King. Now attack the top row with your Queen.',
    hint2: { squares: ['g8'] },
  },
  {
    id: 'mate-09', type: 'try', fen: 'k7/7R/8/8/8/8/8/2R3K1 w - - 0 1',
    say: 'Two Rooks working together, like a ladder. One guards a row. Use the other to win!',
    task: 'Find the checkmate', answers: ['Rc8#'],
    hint1: 'The King is stuck on the top row. Bring a Rook to that row.',
    hint2: { kingZone: 'a8' },
  },
  {
    id: 'mate-10', type: 'real', fen: '4r3/1p5p/3pN1pk/3N4/4P3/P4K2/7r/7R w - - 5 40', lichessId: 'XQLYW',
    say: 'Scouts have brought a puzzle from a real battle on the chessfield! The black King is stuck at the edge of the board. Find the move that ends the battle!',
    task: 'Find the checkmate', answers: ['Rxh2#'],
    hint1: 'The black King is on the edge of the board. Which capture gives check with no escape?',
    hint2: { kingZone: 'h6' },
  },
  {
    id: 'mate-11', type: 'boss', fen: '2kr4/3q4/8/7p/Q4B2/6PP/5P1K/8 w - - 3 66', lichessId: 'CzEOB',
    say: "Lion's final challenge! Solve this real checkmate puzzle and become a Lion-hearted champion!",
    task: 'Find the checkmate', answers: ['Qa8#'],
    hint1: 'The Queen loves long diagonals and long lines. Where can she check with no escape?',
    hint2: { kingZone: 'c8' },
  },
];


/**
 * Lesson 4: Defending check (CPR), taught by Bear. Every position is a real Lichess puzzle position (CC0), taken
 * from the full Lichess puzzle database (easy, popular puzzles). Some come from inside a puzzle (after its first
 * moves), so the Lichess link opens that puzzle at its start.
 */
const CPR_STEPS: LessonStep[] = [
  {
    id: 'cpr-01', type: 'learn', fen: '8/8/8/5k2/8/5q2/6K1/8 w - - 0 66', demo: 'Kxf3', lichessId: 'cBvHI',
    say: "Hello, friends! I'm Bear, the King's bodyguard. Remember the golden rule: when the King hears \"Check!\", we must save him at once. There are three ways, and I call them C-P-R. C is for Capture: take the piece that is attacking. Look, the enemy Queen came too close, and nobody protects her. My King captures her!",
  },
  {
    id: 'cpr-02', type: 'try', fen: '8/8/8/8/8/1K6/1q5Q/1k6 w - - 15 90', lichessId: 'e0F5C',
    say: 'Your turn! The enemy Queen is giving check, right next to your King. Capture her with your own Queen!',
    task: 'Capture the attacker', answers: ['Qxb2#'],
    hint1: 'Your Queen can reach the enemy Queen. Look along the second rank.',
    hint2: { arrows: [['h2', 'b2']] },
  },
  {
    id: 'cpr-03', type: 'learn', fen: '8/8/2KQ2kp/5r2/8/8/8/8 b - - 2 73', demo: 'Rf6', lichessId: 'G81TK',
    say: 'P is for Protect. Put one of your pieces in the way, like a shield, so the attack cannot reach the King. Watch my Rook jump in front!',
  },
  {
    id: 'cpr-04', type: 'try', fen: '8/8/8/8/8/4PR2/4K1qk/8 w - - 4 61', lichessId: '4qvno',
    say: 'Now you protect the King. Put your Rook in the way of the Queen!',
    task: 'Block the check', answers: ['Rf2'],
    hint1: 'The Queen attacks along the row. Which square between the Queen and your King can your Rook reach?',
    hint2: { squares: ['f2'] },
  },
  {
    id: 'cpr-05', type: 'learn', fen: '8/8/KPk5/8/8/3b4/8/8 w - - 1 52', demo: 'Ka7', lichessId: 'KorMY',
    say: 'R is for Run. When nothing can capture the attacker or block it, the King steps to a safe square. Watch!',
  },
  {
    id: 'cpr-06', type: 'try', fen: '8/8/8/6p1/5kPK/8/8/8 w - - 0 62', lichessId: 'Uic9e',
    say: 'Your King must run! A little Pawn is giving check. Find a safe square.',
    task: 'Move the King to safety', answers: ['Kh5', 'Kh3'],
    hint1: "The Pawn is protected by the enemy King, so you can't capture it. Step to a square nobody attacks.",
    hint2: { kingZone: 'h4' },
  },

  {
    id: 'cpr-07', type: 'quiz', fen: '8/8/8/P1K4Q/7k/6p1/8/8 b - - 0 74', lichessId: 'OW4sK',
    say: 'The enemy Queen is right next to your King. Which way saves him?',
    task: 'How do you save the King?', quiz: { kind: 'buttons', options: ['Capture', 'Protect', 'Run'], correct: 'Capture' },
    hint1: 'Is anyone protecting the Queen?',
    hint2: { arrows: [['h4', 'h5']] },
  },
  {
    id: 'cpr-08', type: 'quiz', fen: '1R5k/6pp/8/3q4/5P2/7P/4p1P1/7K b - - 1 44', lichessId: 'cCazN',
    say: 'The enemy Rook is on your back rank. Which way saves the King this time?',
    task: 'How do you save the King?', quiz: { kind: 'buttons', options: ['Capture', 'Protect', 'Run'], correct: 'Protect' },
    hint1: 'The King is stuck behind his Pawns, and nothing can capture the Rook. Can a piece step in between?',
    hint2: { squares: ['g8'] },
  },
  {
    id: 'cpr-09', type: 'real', fen: '8/8/8/4N3/6P1/3q2K1/3k4/8 w - - 0 61', lichessId: 'nHLkE',
    say: 'Scouts have brought a real battle from the chessfield! The enemy Queen gives check. Find the best way to save your King.',
    task: 'Save the King the best way', answers: ['Nxd3'],
    hint1: 'Running works, but one of your pieces can capture the Queen. Remember how the Knight jumps!',
    hint2: { arrows: [['e5', 'd3']] },
  },

  {
    id: 'cpr-10', type: 'real', fen: '8/8/8/8/8/p1K5/k2Q4/1q6 b - - 1 75', lichessId: 'hFsTS',
    say: 'This time you lead the black army, and your King is in check! Find the best way to save him.',
    task: 'Save the King the best way', answers: ['Qb2+', 'Ka1'],
    hint1: 'Your King has almost nowhere to run. Put your Queen in the way, on a square where your King protects her, and give check back!',
    hint2: { arrows: [['b1', 'b2']] },
  },

  {
    id: 'cpr-11', type: 'boss', fen: '8/8/1p6/k1Q5/p1K5/8/8/8 b - - 0 67', lichessId: 'Q05oT',
    say: "Bear's challenge! Here all three ways work: Capture, Protect and Run. Find all three to become a Royal Bodyguard!",
    task: 'Find all 3 ways: C, P and R', answers: ['bxc5', 'b5+', 'Ka6'], findAll: true,
    hint1: 'Your Pawn can capture, the same Pawn can block, and the King has one safe square.',
    hint2: { squares: ['c5', 'b5', 'a6'] },
  },

];

/** Bear's feedback lines (used by lessons he teaches). */
export const BEAR_LINES: FeedbackLines = {
  correct: [
    { id: 'bear-correct-1', text: 'Well done, my friend!' },
    { id: 'bear-correct-2', text: "That's the way! The King is safe." },
    { id: 'bear-correct-3', text: 'Great job!' },
  ],
  hint2: [{ id: 'bear-hint2', text: "Look at the board. I've lit it up for you." }],
  show: [{ id: 'bear-show', text: "Let me show you. Watch closely, and you'll get the next one!" }],
  foundOne: [{ id: 'bear-found-one', text: 'Yes! Now find another way.' }],
};

/**
 * Lesson 5: Hanging pieces, taught by Fox. Real Lichess puzzle positions (CC0) from the full puzzle database:
 * an enemy Knight or bigger that nobody guards, and the Lichess solution captures it.
 */
const HANG_STEPS: LessonStep[] = [
  {
    id: 'hang-01', type: 'learn', fen: '8/8/6n1/7P/3k4/8/K7/8 w - - 0 60', demo: 'hxg6', lichessId: 'I4VEG',
    say: "Hi, friends! I'm Fox, the cleverest animal in the kingdom. Let me tell you a secret: a piece that nobody protects is called a hanging piece. It's like a sweet left on the table. Anyone can take it for free! Watch me grab one.",
  },
  {
    id: 'hang-02', type: 'try', fen: '8/3r3k/pp2pb2/6p1/5pN1/1P5P/P5K1/8 w - - 0 39', lichessId: 'oLJcn',
    say: 'Your turn! An enemy piece is hanging. Nobody protects it. Capture it for free!',
    task: 'Capture the hanging piece', answers: ['Nxf6+'],
    hint1: 'Look at the black Bishop. Nobody protects it. Which of your pieces can jump to it?',
    hint2: { arrows: [['g4', 'f6']] },
  },
  {
    id: 'hang-03', type: 'try', fen: '6k1/p4p1p/2r3p1/1p1P4/2p5/1P5P/P4PP1/6K1 w - - 0 27', lichessId: 'U5frj',
    say: 'Another free piece is waiting for you. Can you find it and capture it?',
    task: 'Capture the hanging piece', answers: ['dxc6'],
    hint1: 'A Rook is standing right next to your Pawn. Remember, Pawns capture diagonally!',
    hint2: { arrows: [['d5', 'c6']] },
  },
  {
    id: 'hang-04', type: 'quiz', fen: '8/3r1p2/3k1p2/p2R1P1p/4R3/1P1p4/6PP/6K1 b - - 0 39', lichessId: 'wGGcZ',
    say: 'Look carefully. Which enemy piece is hanging? Tap it!',
    task: 'Tap the hanging piece', quiz: { kind: 'tapPiece', correct: 'd5' },
    hint1: 'Find the white piece that your pieces attack, with nobody to protect it.',
    hint2: { arrows: [['d6', 'd5']] },
  },
  {
    id: 'hang-05', type: 'quiz', fen: '6k1/p6p/2p1p1p1/8/8/4Q1P1/PPP5/1K1N1r2 b - - 0 25', lichessId: 'xi9HI',
    say: 'Sharp eyes now! Tap the enemy piece that nobody protects.',
    task: 'Tap the hanging piece', quiz: { kind: 'tapPiece', correct: 'd1' },
    hint1: 'Check each white piece. Is it attacked? Does anything protect it?',
    hint2: { arrows: [['f1', 'd1']] },
  },
  {
    id: 'hang-06', type: 'real', fen: 'r4rk1/3q1p1p/p3pb2/1pp5/4N3/3P4/PPP2PPP/R3K2R w KQ - 0 15', lichessId: 'dJTRo',
    say: 'Scouts have brought a real battle from the chessfield! The enemy left a piece hanging. Find it and capture it!',
    task: 'Capture the hanging piece', answers: ['Nxf6+'],
    hint1: 'A black Bishop is unprotected. Your Knight can capture it, with check!',
    hint2: { arrows: [['e4', 'f6']] },
  },
  {
    id: 'hang-07', type: 'real', fen: 'r4rk1/ppp2pp1/3p3p/8/4PPn1/1PPPB1N1/1P4K1/R4R2 b - - 0 21', lichessId: 'f5sTo',
    say: 'Another real battle! Somewhere on this board, a piece is waiting for you. Find it and capture it!',
    task: 'Capture the hanging piece', answers: ['Nxe3+'],
    hint1: 'Look at the white Bishop in the middle. Who protects it? Your Knight can capture it with check!',
    hint2: { arrows: [['g4', 'e3']] },
  },
  {
    id: 'hang-08', type: 'boss', fen: '2k2r2/1ppq4/p2p2p1/3Pp2p/2P1P1bP/2N1b3/PP4P1/R3KR2 w Q - 0 21', lichessId: 'aYyg3',
    say: "Fox's challenge! This battle is full of tricks. Find the hanging piece and win it, and you'll be as clever as a fox!",
    task: 'Win the hanging piece', answers: ['Rxf8+'],
    hint1: 'Look along the f-file. Which black piece has no friend to protect it?',
    hint2: { arrows: [['f1', 'f8']] },
  },
];

/**
 * Lesson 6: Saving the pieces, taught by Fox. Real Lichess puzzle positions (CC0): one of your pieces (Knight or bigger)
 * is attacked and unguarded. Try steps accept every move that leaves no piece hanging and allows no mate in one;
 * real-game steps accept the Lichess solution (the challenge also accepts any safe Rook move, as the owner chose).
 */
const SAVE_STEPS: LessonStep[] = [
  {
    id: 'save-01', type: 'learn', fen: '8/5pk1/8/5np1/8/8/8/3K1R2 b - - 1 52', demo: 'Ne3+', lichessId: '6yTcR',
    say: "Hello again, friend! It's Fox. Last time you grabbed free pieces. Now let's make sure the enemy never grabs yours! When the enemy attacks one of your pieces and nobody protects it, save it: move it to a safe square, or bring a friend to protect it. Watch my Knight run to safety!",
  },
  {
    id: 'save-02', type: 'try', fen: '8/8/2r3k1/8/2N3K1/5P1P/8/8 w - - 9 51', lichessId: 'yWntL',
    say: 'Uh-oh! One of your pieces is under attack, and nobody protects it. Move it to a safe square!',
    task: 'Move the Knight to safety', answers: ['Na5', 'Ne5+', 'Ne3', 'Nd2', 'Nb2', 'Na3'],
    hint1: "The Rook attacks your Knight along the file. Jump to a square the Rook can't reach.",
    hint2: { squares: ['e5', 'e3', 'd2', 'b2', 'a3', 'a5'] },
  },
  {
    id: 'save-03', type: 'learn', fen: '8/2p5/2p5/3q4/1P6/2K5/2N3k1/5R2 w - - 12 60', demo: 'Ne3+', lichessId: 'dPdF1',
    say: "Now the second way. If your piece can't run, or doesn't want to, bring a friend to protect it. Watch my Knight jump in to guard the Rook!",
  },
  {
    id: 'save-04', type: 'try', fen: '1r3N1K/8/6Pk/8/8/8/8/8 w - - 2 59', lichessId: 'bFuyv',
    say: 'Your piece is in danger again. This time, protect it with another piece!',
    task: 'Protect the Knight', answers: ['g7', 'Kg8'],
    hint1: 'Your Knight has no safe square to run to. Can your Pawn or your King guard it?',
    hint2: { squares: ['g7', 'g8'] },
  },
  {
    id: 'save-05', type: 'quiz', fen: '8/1ppk4/p7/5n1R/P7/8/8/7K b - - 0 38', lichessId: '4VYiW',
    say: 'Look at your own pieces. Which one is in danger? Tap it!',
    task: 'Tap your piece in danger', quiz: { kind: 'tapPiece', correct: 'f5' },
    hint1: 'Find your piece that an enemy attacks, with nobody to protect it.',
    hint2: { arrows: [['h5', 'f5']] },
  },
  {
    id: 'save-06', type: 'quiz', fen: '6k1/7p/p5p1/1p6/1P2N1r1/6P1/2K5/8 w - - 2 38', lichessId: 'sUAfJ',
    say: 'Sharp eyes! Tap your piece that is in danger.',
    task: 'Tap your piece in danger', quiz: { kind: 'tapPiece', correct: 'e4' },
    hint1: 'Which of your pieces is the enemy Rook attacking?',
    hint2: { arrows: [['g4', 'e4']] },
  },
  {
    id: 'save-07', type: 'try', fen: '8/1k5p/6p1/5N2/2r5/7P/6PK/8 w - - 0 43', lichessId: 'xXdi3',
    say: 'A little Pawn is attacking your Knight. Save it!',
    task: 'Save the Knight', answers: ['Nd6+', 'Ne7', 'Ng7', 'Nh6', 'Ng3', 'Ne3'],
    hint1: 'The Pawn attacks diagonally. Move your Knight to a square nobody attacks.',
    hint2: { squares: ['d6', 'e7', 'g7', 'h6', 'g3', 'e3'] },
  },
  {
    id: 'save-08', type: 'real', fen: '8/4k2p/1q4p1/4Pp2/5N2/4R2P/6PK/8 w - - 3 45', lichessId: 'Z4WK4',
    say: 'Scouts have brought a real battle from the chessfield! One of your pieces is in danger. Find the best way to save it!',
    task: 'Save your Rook the best way', answers: ['Nd5+'],
    hint1: 'Your Rook is attacked by the Queen. Instead of running, protect it with your Knight, with check!',
    hint2: { arrows: [['f4', 'd5']] },
  },
  {
    id: 'save-09', type: 'boss', fen: '4r3/5pkp/2Q3p1/1p6/p1pP4/P1P4P/1P2q1P1/5R1K w - - 1 30', lichessId: 'QNyQl',
    say: "Fox's challenge! Your Rook is in danger, and this battle is full of tricks. Save it the clever way!",
    task: 'Save your Rook', answers: ['Qf6+', 'Rf3', 'Rf4', 'Rf6', 'Rg1', 'Rc1', 'Rb1', 'Ra1'],
    hint1: 'Your Rook is attacked by the Queen. Can your own Queen give check and protect the Rook at the same time?',
    hint2: { arrows: [['c6', 'f6']] },
  },
];

/** Fox's feedback lines (used by lessons he teaches). */
export const FOX_LINES: FeedbackLines = {
  correct: [
    { id: 'fox-correct-1', text: 'Clever move!' },
    { id: 'fox-correct-2', text: 'Sharp eyes! Well done.' },
    { id: 'fox-correct-3', text: "That's my clever friend!" },
  ],
  hint2: [{ id: 'fox-hint2', text: "Look at the board. I've lit it up for you." }],
  show: [{ id: 'fox-show', text: 'Let me show you a little trick. Watch closely!' }],
  foundOne: [{ id: 'fox-found-one', text: 'Yes! Now find another one.' }],
};

export const LESSONS: Record<string, Lesson> = {
  check: {
    id: 'check', title: 'Check', teacher: 'lion', steps: CHECK_STEPS,
    doneLine: { id: 'check-done', text: 'Hooray! You have learned check. The whole kingdom is proud of you!' },
  },
  checkmate: {
    id: 'checkmate', title: 'Checkmate', teacher: 'lion', steps: CHECKMATE_STEPS,
    doneLine: { id: 'mate-done', text: 'You did it! You can checkmate the King now. Roar! You are a true Lion-hearted champion!' },
  },
  cpr: {
    id: 'cpr', title: 'Defending check (CPR)', teacher: 'bear', steps: CPR_STEPS, feedback: BEAR_LINES,
    doneLine: { id: 'cpr-done', text: 'Brilliant! Now you know C-P-R: Capture, Protect, Run. Your King will always be safe with you!' },
  },
  hanging: {
    id: 'hanging', title: 'Hanging pieces', teacher: 'fox', steps: HANG_STEPS, feedback: FOX_LINES,
    doneLine: { id: 'hang-done', text: 'Well done, clever one! Remember my secret: always look for hanging pieces, take the free ones, and never leave your own pieces alone!' },
  },
  'saving-pieces': {
    id: 'saving-pieces', title: 'Saving the pieces', teacher: 'fox', steps: SAVE_STEPS, feedback: FOX_LINES,
    doneLine: { id: 'save-done', text: 'Brilliant! Now your pieces are safe with you. Run to a safe square, or bring a friend to protect them. You are as clever as a fox!' },
  },
  // Levels 3-5 (Dec 2026): Value, Castling, Castling rules, Promotion, Stalemate, Types of draws (lessonsL3to5.ts).
  ...NEW_LESSONS(BEAR_LINES, FOX_LINES),
  // Level 5: Mate in one (Lion, uses LESSON_LINES; lessonMateInOne.ts).
  ...MATE1_LESSON,
  // Levels 6-7 (Dec 2026): Fork, Pin, Skewer, Discovered attack, Discovered check, Double check (lessonsL6to7.ts).
  ...L67_LESSONS(BEAR_LINES, FOX_LINES),
};

/** Lines Lion says in every lesson (feedback). One is picked at random where there are several. */
export const LESSON_LINES: FeedbackLines = {
  correct: [
    { id: 'lion-correct-1', text: 'Roar! Well done!' },
    { id: 'lion-correct-2', text: "That's it, brave one!" },
    { id: 'lion-correct-3', text: 'Perfect move!' },
  ],
  /** Second wrong try: the squares light up. */
  hint2: [{ id: 'lion-hint2', text: "Look at the board. I've lit it up for you." }],
  /** Third wrong try: Lion shows the answer. */
  show: [{ id: 'lion-show', text: "Let me show you. Watch closely, and you'll get the next one!" }],
  /** Boss "find all": one found, more to go. */
  foundOne: [{ id: 'lion-found-one', text: 'Yes! Now find another one.' }],
};

/** Every line that needs a voice clip: [clip id, animal, text]. */
export function allLessonClips(): { id: string; animal: BotAnimal; text: string }[] {
  const out: { id: string; animal: BotAnimal; text: string }[] = [];
  for (const l of Object.values(LESSONS)) {
    for (const s of l.steps) {
      out.push({ id: s.id, animal: l.teacher, text: s.say });
      if (s.hint1) out.push({ id: `${s.id}-h1`, animal: l.teacher, text: s.hint1 });
    }
    out.push({ id: l.doneLine.id, animal: l.teacher, text: l.doneLine.text });
  }
  for (const group of Object.values(LESSON_LINES)) for (const line of group) out.push({ id: line.id, animal: 'lion', text: line.text });
  for (const l of Object.values(LESSONS)) {
    if (!l.feedback) continue;
    for (const group of Object.values(l.feedback)) for (const line of group) {
      if (!out.some((c) => c.id === line.id)) out.push({ id: line.id, animal: l.teacher, text: line.text });
    }
  }
  // The daily streak celebration (StreakCelebration.tsx): Lion.
  for (const line of STREAK_LINES) out.push({ id: line.id, animal: 'lion', text: line.text });
  return out;
}
