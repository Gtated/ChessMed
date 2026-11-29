/**
 * ChessMed Learn: lesson scripts (Android app). Level 1, lessons 2 and 3 (Check, Checkmate), taught by Lion.
 * Source of truth: the "ChessMed Level 1 Lessons" sheet, reviewed by the owner on 29-30 Nov 2026.
 * Every position was checked with chess.js: legal, and `answers` lists EVERY move that solves the step.
 *
 * Voice clips: public/audio/lessons/<id>.mp3 for each step's `say` (id = step id) and `hint1` (id = step id + "-h1"),
 * plus the shared LESSON_LINES below. Made by "Claude outputs/lessons/generate-lesson-voices.mjs"
 * (list of clips that exist: lessonClips.json). The text doubles as the speech bubble.
 */
import type { BotAnimal } from './animalVoices';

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
}

export interface Lesson {
  id: string;
  title: string;
  teacher: BotAnimal;
  steps: LessonStep[];
  /** Said when the lesson is finished. */
  doneLine: { id: string; text: string };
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
    id: 'mate-06', type: 'quiz', fen: '7k/6Q1/6K1/8/8/8/8/8 b - - 0 1',
    say: 'And now her King has come to help. Check or checkmate?',
    task: 'Check or checkmate?', quiz: { kind: 'buttons', options: ['Check', 'Checkmate'], correct: 'Checkmate' },
    hint1: 'This time the Queen is protected by her King.',
    hint2: { kingZone: 'h8' },
  },
  {
    id: 'mate-07', type: 'try', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1',
    say: 'Your turn to end the battle! Trap the King with your Rook.',
    task: 'Find the checkmate', answers: ['Ra8#'],
    hint1: 'The King is stuck behind his Pawns. Attack him along the back row!',
    hint2: { kingZone: 'g8' },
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

export const LESSONS: Record<string, Lesson> = {
  check: {
    id: 'check', title: 'Check', teacher: 'lion', steps: CHECK_STEPS,
    doneLine: { id: 'check-done', text: 'Hooray! You have learned check. The whole kingdom is proud of you. Next, we learn checkmate!' },
  },
  checkmate: {
    id: 'checkmate', title: 'Checkmate', teacher: 'lion', steps: CHECKMATE_STEPS,
    doneLine: { id: 'mate-done', text: 'You did it! You can checkmate the King now. Roar! You are a true Lion-hearted champion!' },
  },
};

/** Lines Lion says in every lesson (feedback). One is picked at random where there are several. */
export const LESSON_LINES = {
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
  return out;
}
