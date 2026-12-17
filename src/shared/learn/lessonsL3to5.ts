/**
 * ChessMed Learn: Levels 3-5 new lessons + practices (Dec 2026). Source of truth: the "ChessMed Level 2 Lessons" sheet
 * (owner-reviewed 10 Dec 2026). Every position was checked with chess.js: legal, and `answers` lists EVERY move that
 * counts as correct (see verify-new-lessons.mjs).
 *
 * MERGE (see the prompt): steps/lessons go into lessonData.ts (LESSONS), Hindi into hindiLessons.ts (HINDI_LESSON_LINES),
 * practices into practiceData.ts (PRACTICES, HINDI_PRACTICE_LINES). Clip ids = step ids (+ "-h1" for hint1), same as before.
 *
 * New optional fields used here (add them to the interfaces):
 *  - LessonStep.demoLine?: string[]   learn: several moves the app plays one after another (Types of draws, repetition).
 *  - LessonStep.overlay?: 'repetition' | 'fiftyMoves' | 'handshake'   learn: a small animation over/instead of the board.
 *  - LessonStep.sayHi?: string        practice only: the Hindi bubble text of this puzzle (practices have no per-step clip).
 *  - LessonStep.why?: { en: string; hi: string }   practice button questions: shown (not spoken) after the answer.
 *  - Practice.passScore: number       ceil(steps / 2). Replaces the global PASS_SCORE for these practices.
 * Quiz steps in PRACTICES (Stalemate / Draws practice) are new: practices so far only had move puzzles.
 */
import type { LessonStep, Lesson } from './lessonData';
import type { Practice } from './practiceData';
// BEAR_LINES / FOX_LINES are passed in by lessonData.ts (NEW_LESSONS is a function, so there is no import cycle).

const BTN_CSN = ['Checkmate', 'Stalemate', 'Neither'];
const BTN_DRAW = ['Draw', 'Not a draw'];

/* ---------------- Level 3: Value of pieces (Bear) ---------------- */
export const VALUE_STEPS: LessonStep[] = [
  { id: 'val-01', type: 'learn', fen: '4k3/8/8/8/8/8/P7/1NBRQK2 w - - 0 1',
    say: 'Once upon a time, the pieces opened a market, and every piece got a price tag. A Pawn costs 1 coin. A Knight and a Bishop cost 3 coins each. A Rook costs 5, and the Queen costs 9! The King has no price tag, because if you lose him, you lose the game. This is called the value of the pieces.' },
  { id: 'val-02', type: 'quiz', fen: '4k3/8/8/2b5/8/8/8/R3K3 w - - 0 1',
    say: 'Which is worth more: a Rook or a Bishop?', task: 'Rook or Bishop?',
    quiz: { kind: 'buttons', options: ['Rook', 'Bishop', 'Same'], correct: 'Rook' },
    hint1: 'Rook is 5, Bishop is 3.' },
  { id: 'val-03', type: 'quiz', fen: '4k3/8/8/2n2b2/8/8/8/4K3 w - - 0 1',
    say: 'A Knight or a Bishop: which is worth more?', task: 'Knight or Bishop?',
    quiz: { kind: 'buttons', options: ['Knight', 'Bishop', 'Same'], correct: 'Same' },
    hint1: 'Both are worth 3.' },
  { id: 'val-04', type: 'try', fen: '7k/8/8/3n4/8/K7/8/3R3q w - - 0 1',
    say: 'Two enemy pieces are free. Take the bigger one!', task: 'Capture the piece worth more',
    answers: ['Rxh1+'], hint1: 'The Queen is 9, the Knight is 3.', hint2: { squares: ['h1'] } },
  { id: 'val-05', type: 'try', fen: '4k3/8/8/3r1n2/4P3/8/8/4K3 w - - 0 1',
    say: 'Your Pawn can take two pieces. Pick the one worth more!', task: 'Capture the piece worth more',
    answers: ['exd5'], hint1: 'The Rook is 5, the Knight is 3.', hint2: { squares: ['d5'] } },
  { id: 'val-06', type: 'quiz', fen: '4k3/5b2/8/8/8/8/4P3/R3K3 w - - 0 1',
    say: 'Count the points! Who has more: White or Black?', task: 'Who has more points?',
    quiz: { kind: 'buttons', options: ['White', 'Black', 'Same'], correct: 'White' },
    hint1: 'White: Rook 5 + Pawn 1. Black: Bishop 3.' },
  { id: 'val-07', type: 'real', fen: '2r3k1/4rppp/8/8/2R3P1/2p2P2/8/6K1 w - - 0 39',
    say: 'A real game! Take the most valuable piece.', task: 'Take the most valuable piece',
    answers: ['Rxc8+'], hint1: 'A Rook is 5, a Pawn is just 1.', hint2: { squares: ['c8'] }, lichessId: 'NfJVl' },
  { id: 'val-08', type: 'boss', fen: '4r2k/5r1p/5Pp1/8/4Q3/3p4/2nK3P/q7 w - - 0 48',
    say: "Professor's exam! Find the best capture.", task: 'Find the best capture',
    answers: ['Qxe8+'], hint1: 'Check the price of each piece you can take.', hint2: { squares: ['e8'] }, lichessId: 'ASQIo' },
];

/* ---------------- Level 4: Castling (Lion) ---------------- */
export const CASTLE_STEPS: LessonStep[] = [
  { id: 'cast-01', type: 'learn', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', demo: 'O-O',
    say: 'Long ago, enemies attacked while the King stood alone in the middle of the field. His Rook ran to him: "Quick, hide behind me!" In one jump, the King reached a safe corner and the Rook stood guard beside him. This special move is called castling: the King moves two squares towards a Rook, and the Rook jumps over to stand next to him. You can castle only once in a game.' },
  { id: 'cast-02', type: 'try', fen: 'rnbqk2r/pppp1ppp/5n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    say: "Your turn! Castle on the King's side.", task: "Castle on the King's side",
    answers: ['O-O'], hint1: 'Move your King two squares towards the Rook on h1.', hint2: { squares: ['e1', 'g1'] } },
  { id: 'cast-03', type: 'learn', fen: 'r3k2r/pppq1ppp/2npbn2/2b1p3/4P3/2NPBN2/PPPQ1PPP/R3KB1R w KQkq - 0 8', demo: 'O-O-O',
    say: "You can castle on the Queen's side too. The King still moves just two squares." },
  { id: 'cast-04', type: 'try', fen: 'r3kbnr/ppp2ppp/2nqb3/3pp3/3PP3/2NQB3/PPP2PPP/R3KBNR w KQkq - 4 6',
    say: "Now castle on the Queen's side!", task: "Castle on the Queen's side",
    answers: ['O-O-O'], hint1: 'Move your King two squares towards the Rook on a1.', hint2: { squares: ['e1', 'c1'] } },
  { id: 'cast-10', type: 'real', fen: 'r3kbnr/pp3pp1/7p/4P3/3N2QP/8/PP3P2/R3KB1q w Qkq - 0 15',
    say: 'A real game! The King is stuck in the middle. Find the best move.', task: 'Find the best move',
    answers: ['O-O-O'], hint1: 'Which move hides the King and brings a Rook into the fight?', hint2: { squares: ['e1', 'c1'] }, lichessId: 'BeR4j' },
  { id: 'cast-11', type: 'boss', fen: 'r3rk2/p5Rp/1n6/3pB3/8/8/P5PP/4K2R w K - 1 30',
    say: "Lion's challenge! Castle, and win the game in one move!", task: 'Castle and checkmate',
    answers: ['O-O#'], hint1: 'After castling, the Rook stands next to the King. Which line does it attack?', hint2: { squares: ['e1', 'f1'] }, lichessId: 'YYFFU' },
];

/* ---------------- Level 4: Castling rules (Lion) ---------------- */
export const CRULE_STEPS: LessonStep[] = [
  { id: 'crule-01', type: 'learn', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    say: 'The King loved castling. But wise old Rook said, "Wait, my King! Castling has four rules. The road between us must be empty. You can\'t castle while you are in check. You can\'t pass through, or land on, a square an enemy is watching. And we can castle only if neither of us has moved before." Let\'s learn each rule!' },
  { id: 'crule-02', type: 'learn', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
    say: 'Rule 1: every square between the King and the Rook must be empty.', hint2: { squares: ['f1'] } },
  { id: 'crule-03', type: 'try', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 2 3',
    say: 'The Knight is in the way. Move it, so you can castle next!', task: 'Clear the way for castling',
    answers: ['Nf3', 'Ne2', 'Nh3'], hint1: 'Castling needs f1 and g1 to be empty.', hint2: { squares: ['g1'] } },
  { id: 'crule-04', type: 'learn', fen: 'r1bqkb1r/pppp1ppp/8/4p3/2B1P3/3n1N2/PP1P1PPP/RNBQK2R w KQkq - 0 6',
    say: "Rule 2: you can't castle while your King is in check.", hint2: { arrows: [['d3', 'e1']] } },
  { id: 'crule-05', type: 'try', fen: 'r1bqkb1r/pppp1ppp/8/4p3/2B1P3/3n1N2/PP1P1PPP/RNBQK2R w KQkq - 0 6',
    say: 'You are in check, so no castling now. Take the piece giving check!', task: 'Take the piece giving check',
    answers: ['Bxd3'], hint1: 'Which of your pieces can capture the Knight on d3?', hint2: { squares: ['c4', 'd3'] } },
  { id: 'crule-06', type: 'learn', fen: 'rn1qk1nr/pppp1ppp/b7/2b1p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 5',
    say: "Rule 3: the King can't pass through, or land on, a square an enemy is watching.", hint2: { arrows: [['a6', 'f1']] } },
  { id: 'crule-07', type: 'try', fen: 'rn1qk1nr/ppp2ppp/3pb3/2b1p3/4P3/2NP4/PPPQB1PP/R3K2R w KQkq - 0 7',
    say: 'The Bishop on c5 watches g1. Castle on the safe side!', task: 'Castle on the safe side',
    answers: ['O-O-O'], hint1: "The King's side is watched. Look at the Queen's side.", hint2: { arrows: [['c5', 'g1']], squares: ['c1'] } },
  { id: 'crule-08', type: 'learn', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK1R1 w Qkq - 6 5',
    say: 'Rule 4: if the King or that Rook has moved before, no castling on that side.', hint2: { arrows: [['h1', 'g1']] } },
  { id: 'crule-09', type: 'try', fen: 'r3k2r/ppp2ppp/2nqbn2/3pp3/3PP3/2NQBN2/PPP2PPP/R3K1R1 w Qkq - 0 8',
    say: 'Your h-Rook has moved. Castle on the other side!', task: 'Castle on the other side',
    answers: ['O-O-O'], hint1: 'The a1 Rook has never moved.', hint2: { squares: ['a1', 'c1'] } },
  { id: 'crule-10', type: 'quiz', fen: 'rnbqk1nr/pppp1ppp/8/2b1p3/4P3/5N2/PPPP2PP/RNBQK2R w KQkq - 0 5',
    say: "Lion's challenge! Which side can White castle?", task: 'Which side can White castle?',
    quiz: { kind: 'buttons', options: ["King's side", "Queen's side", 'Neither'], correct: 'Neither' },
    hint1: "King's side: is g1 safe? Queen's side: is the road empty?", hint2: { arrows: [['c5', 'g1']], squares: ['b1', 'c1', 'd1'] } },
];

/* ---------------- Level 4: Pawn promotion (Lion) ---------------- */
export const PROM_STEPS: LessonStep[] = [
  { id: 'prom-01', type: 'learn', fen: '7k/4P3/8/8/8/8/8/4K3 w - - 0 1', demo: 'e8=Q+',
    say: 'Once upon a time, there was a small Pawn. Everyone laughed: "You can only walk one step at a time!" But the Pawn kept marching forward, step by step, all the way to the last row of the board. And there, magic happened: he became a Queen! This is called promotion. When a Pawn reaches the last row, it turns into a Queen, a Rook, a Bishop or a Knight. Most of the time, choose the Queen!' },
  { id: 'prom-02', type: 'try', fen: '8/1P5k/8/8/8/8/8/4K3 w - - 0 1',
    say: 'Your turn! Push the Pawn to the last row and make a Queen.', task: 'Promote to a Queen',
    answers: ['b8=Q'], hint1: 'Move the Pawn to b8, then pick the Queen.', hint2: { squares: ['b7', 'b8'] } },
  { id: 'prom-03', type: 'learn', fen: '3r3k/4P3/8/8/8/8/8/4K3 w - - 0 1', demo: 'exd8=Q+',
    say: 'A Pawn can also promote by capturing onto the last row.' },
  { id: 'prom-04', type: 'quiz', fen: '4k3/1P6/8/8/8/8/8/4K3 w - - 0 1',
    say: 'Can a Pawn become a King?', task: 'Can a Pawn become a King?',
    quiz: { kind: 'buttons', options: ['Yes', 'No'], correct: 'No' },
    hint1: 'Each side has only one King, always.' },
  { id: 'prom-05', type: 'try', fen: '1r5k/P7/8/8/8/8/8/K7 w - - 0 1',
    say: 'Promote, and take the Rook at the same time!', task: 'Capture and promote',
    answers: ['axb8=Q+'], hint1: 'If you go straight to a8, the Rook takes your Queen. Capture instead!', hint2: { squares: ['a7', 'b8'] } },
  { id: 'prom-06', type: 'real', fen: '8/7P/8/8/8/K7/8/kb6 w - - 1 63',
    say: 'A real game! Promote your Pawn and win.', task: 'Promote and checkmate',
    answers: ['h8=Q#', 'h8=B#'], hint1: 'Which Pawn is one step from the last row?', hint2: { squares: ['h7'] }, lichessId: '93Ug8' },
  { id: 'prom-07', type: 'boss', fen: '6rk/5P1r/p7/Pp4R1/1Pn5/8/6P1/6K1 w - - 0 47',
    say: "Lion's challenge! Capture, promote and checkmate, all in one move!", task: 'Capture, promote, checkmate',
    answers: ['fxg8=Q#', 'fxg8=R#', 'Rxg8#'], hint1: 'Your f7 Pawn can capture on g8.', hint2: { squares: ['f7', 'g8'] }, lichessId: 'QL7tu' },
];

/* ---------------- Level 5: Stalemate (Fox) ---------------- */
export const STALE_STEPS: LessonStep[] = [
  { id: 'stl-01', type: 'learn', fen: 'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1', demo: 'Qc7',
    say: 'Detective Fox was watching a game. White had a big Queen and was about to win. But White made a careless move. Now the Black King was not in check, yet he had no safe square to go to, and no other Black piece could move. The game stopped right there! This is called stalemate. A stalemate is a draw, so nobody wins, and White threw the win away. Case solved: when you are winning, watch out for stalemate!' },
  { id: 'stl-02', type: 'quiz', fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1',
    say: 'Checkmate, stalemate, or neither?', task: 'Checkmate, stalemate, or neither?',
    quiz: { kind: 'buttons', options: BTN_CSN, correct: 'Stalemate' }, hint1: 'Is the King in check? Can he move?' },
  { id: 'stl-03', type: 'quiz', fen: '7k/6Q1/6K1/8/8/8/8/8 b - - 0 1',
    say: 'And this one?', task: 'Checkmate, stalemate, or neither?',
    quiz: { kind: 'buttons', options: BTN_CSN, correct: 'Checkmate' }, hint1: 'Is the King under attack?' },
  { id: 'stl-04', type: 'quiz', fen: '7k/4Q3/5K2/8/8/8/8/8 b - - 0 1',
    say: 'One more. Checkmate, stalemate, or neither?', task: 'Checkmate, stalemate, or neither?',
    quiz: { kind: 'buttons', options: BTN_CSN, correct: 'Neither' }, hint1: 'Is any square around the King safe?', hint2: { squares: ['g8'] } },
  { id: 'stl-05', type: 'quiz', fen: 'k7/2Q5/1K6/8/7p/8/8/8 b - - 0 1',
    say: 'The King is stuck. But look at the whole board!', task: 'Checkmate, stalemate, or neither?',
    quiz: { kind: 'buttons', options: BTN_CSN, correct: 'Neither' }, hint1: 'Can any other Black piece move?', hint2: { squares: ['h4'] } },
  { id: 'stl-06', type: 'quiz', fen: 'k7/1R6/2K5/8/8/8/8/8 b - - 0 1',
    say: 'Now a Rook. Checkmate, stalemate, or neither?', task: 'Checkmate, stalemate, or neither?',
    quiz: { kind: 'buttons', options: BTN_CSN, correct: 'Stalemate' }, hint1: 'Is the King in check? Can he move?' },
  { id: 'stl-07', type: 'boss', fen: '7k/4Q3/6K1/8/8/8/8/8 w - - 0 1',
    say: "Fox's challenge! Find the checkmate, not the stalemate!", task: 'Checkmate, not stalemate',
    answers: ['Qe8#', 'Qd8#', 'Qf8#', 'Qg7#', 'Qh7#'], hint1: 'Bring the Queen close, where your King protects her.', hint2: { squares: ['g7', 'h7'] } },
];

/* ---------------- Level 5: Types of draws (Fox) ---------------- */
const KK = '8/8/3k4/8/8/4K3/8/8 w - - 0 1';
export const DRAW_STEPS: LessonStep[] = [
  { id: 'draw-01', type: 'learn', fen: KK,
    say: 'Two Kings fought all day long, but neither could win. So they shook hands and called it a draw. A draw means nobody wins. It can happen in five ways: stalemate; not enough pieces left to checkmate; the same position three times; fifty moves with no capture and no Pawn move; or when both players agree.' },
  { id: 'draw-02', type: 'quiz', fen: KK,
    say: 'Only two Kings left. Draw or not?', task: 'Draw or not?',
    quiz: { kind: 'buttons', options: BTN_DRAW, correct: 'Draw' }, hint1: 'Can a King alone checkmate?' },
  { id: 'draw-03', type: 'quiz', fen: '8/8/3k4/8/8/4KN2/8/8 w - - 0 1',
    say: 'King and Knight against a King. Draw or not?', task: 'Draw or not?',
    quiz: { kind: 'buttons', options: BTN_DRAW, correct: 'Draw' }, hint1: "One Knight alone can't checkmate a King." },
  { id: 'draw-04', type: 'quiz', fen: '8/8/3k4/8/8/4KR2/8/8 w - - 0 1',
    say: 'King and Rook against a King. Draw or not?', task: 'Draw or not?',
    quiz: { kind: 'buttons', options: BTN_DRAW, correct: 'Not a draw' }, hint1: 'A Rook and its King can checkmate.' },
  { id: 'draw-05', type: 'learn', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    demoLine: ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8'], overlay: 'repetition',
    say: 'The same position three times? It\'s a draw. Watch the Knights hop out and back!' },
  { id: 'draw-06', type: 'learn', fen: KK, overlay: 'fiftyMoves',
    say: "Fifty moves with no capture and no Pawn move? That's a draw too." },
  { id: 'draw-07', type: 'learn', fen: KK, overlay: 'handshake',
    say: 'And players can simply agree to a draw, then shake hands.' },
  { id: 'draw-08', type: 'quiz', fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1',
    say: 'Black to move. Draw or not?', task: 'Draw or not?',
    quiz: { kind: 'buttons', options: BTN_DRAW, correct: 'Draw' }, hint1: 'Is the King in check? Can he move?' },
  { id: 'draw-09', type: 'quiz', fen: '8/8/3k4/8/8/4K3/4P3/8 w - - 0 1',
    say: "Fox's challenge! King and Pawn against a King. Draw or not?", task: 'Draw or not?',
    quiz: { kind: 'buttons', options: BTN_DRAW, correct: 'Not a draw' }, hint1: 'Remember promotion! The Pawn can become a Queen.' },
];

/** Add to LESSONS (BEAR_LINES / FOX_LINES from lessonData.ts). */
export const NEW_LESSONS = (BEAR_LINES: Lesson['feedback'], FOX_LINES: Lesson['feedback']): Record<string, Lesson> => ({
  value: { id: 'value', title: 'Value of pieces', teacher: 'bear', steps: VALUE_STEPS, feedback: BEAR_LINES,
    doneLine: { id: 'val-done', text: 'Class dismissed! Always check the price before you capture.' } },
  castling: { id: 'castling', title: 'Castling', teacher: 'lion', steps: CASTLE_STEPS,
    doneLine: { id: 'cast-done', text: 'Long live the King! Castle early, and your King stays safe.' } },
  'castling-rules': { id: 'castling-rules', title: 'Castling rules', teacher: 'lion', steps: CRULE_STEPS,
    doneLine: { id: 'crule-done', text: 'Long live the King! Now you know every castling rule.' } },
  promotion: { id: 'promotion', title: 'Pawn promotion', teacher: 'lion', steps: PROM_STEPS,
    doneLine: { id: 'prom-done', text: 'Long live the new Queen! Every Pawn dreams of reaching the last row.' } },
  stalemate: { id: 'stalemate', title: 'Stalemate', teacher: 'fox', steps: STALE_STEPS, feedback: FOX_LINES,
    doneLine: { id: 'stl-done', text: 'Case closed! Now you can spot a stalemate before it happens.' } },
  draws: { id: 'draws', title: 'Types of draws', teacher: 'fox', steps: DRAW_STEPS, feedback: FOX_LINES,
    doneLine: { id: 'draw-done', text: 'Case closed! Now you know every way a game can end in a draw.' } },
});

/** Add to HINDI_LESSON_LINES (step say, "-h1" hints, done lines). */
export const NEW_HINDI_LESSON_LINES: Record<string, string> = {
  'val-01': 'बहुत समय पहले, pieces ने एक बाज़ार लगाया, और हर piece पर क़ीमत का एक tag लगा। Pawn की क़ीमत 1 सिक्का। Knight और Bishop की 3-3 सिक्के। Rook की 5, और Queen की पूरे 9! King पर कोई tag नहीं, क्योंकि अगर वो गया, तो game ही गया। इसे कहते हैं pieces की value, यानी क़ीमत।',
  'val-02': 'किसकी क़ीमत ज़्यादा है: Rook की या Bishop की?', 'val-02-h1': 'Rook के 5, Bishop के 3।',
  'val-03': 'Knight या Bishop: किसकी क़ीमत ज़्यादा है?', 'val-03-h1': 'दोनों के 3-3 हैं।',
  'val-04': 'दुश्मन के दो pieces मुफ़्त में मिल रहे हैं। बड़ा वाला लीजिए!', 'val-04-h1': 'Queen 9 की, Knight 3 का।',
  'val-05': 'आपका Pawn दो pieces ले सकता है। जिसकी क़ीमत ज़्यादा है, वो लीजिए!', 'val-05-h1': 'Rook 5 का, Knight 3 का।',
  'val-06': 'Points गिनिए! किसके ज़्यादा हैं: White के या Black के?', 'val-06-h1': 'White: Rook 5 + Pawn 1। Black: Bishop 3।',
  'val-07': 'एक असली game! सबसे क़ीमती piece लीजिए।', 'val-07-h1': 'Rook 5 का, Pawn सिर्फ़ 1 का।',
  'val-08': 'Professor का exam! सबसे अच्छा capture ढूँढिए।', 'val-08-h1': 'जो-जो pieces ले सकते हैं, सबकी क़ीमत देखिए।',
  'val-done': 'आज की class ख़त्म! Capture करने से पहले क़ीमत ज़रूर देखिए।',

  'cast-01': 'बहुत समय पहले, King मैदान के बीच में अकेला खड़ा था, तभी दुश्मनों ने हमला कर दिया। उसका Rook दौड़कर आया और बोला, "जल्दी, मेरे पीछे छिप जाइए!" एक ही छलांग में King कोने के सुरक्षित घर में पहुँच गया, और Rook उसके बगल में पहरा देने लगा। इस ख़ास चाल को castling कहते हैं: King अपने Rook की तरफ़ दो squares चलता है, और Rook उछलकर उसके बगल में आ जाता है। पूरे game में castling सिर्फ़ एक बार होती है।',
  'cast-02': 'अब आपकी बारी! King वाली तरफ़ castling कीजिए।', 'cast-02-h1': 'अपने King को h1 वाले Rook की तरफ़ दो squares चलाइए।',
  'cast-03': 'Queen वाली तरफ़ भी castling होती है। King फिर भी सिर्फ़ दो squares ही चलता है।',
  'cast-04': 'अब Queen वाली तरफ़ castling कीजिए!', 'cast-04-h1': 'अपने King को a1 वाले Rook की तरफ़ दो squares चलाइए।',
  'cast-10': 'एक असली game! King बीच में फँसा है। सबसे अच्छी चाल ढूँढिए।', 'cast-10-h1': 'कौन सी चाल King को छिपाती है और Rook को लड़ाई में लाती है?',
  'cast-11': 'Lion का challenge! Castling कीजिए, और एक ही चाल में game जीत लीजिए!', 'cast-11-h1': 'Castling के बाद Rook, King के बगल में आ जाता है। वो किस लाइन पर हमला करेगा?',
  'cast-done': 'King अमर रहे! जल्दी castling कीजिए, और आपका King सुरक्षित रहेगा।',

  'crule-01': 'King को castling बहुत पसंद थी। पर समझदार बूढ़े Rook ने कहा, "रुकिए, महाराज! Castling के चार नियम हैं। हमारे बीच का रास्ता खाली होना चाहिए। Check में रहते हुए castling नहीं होती। जिस square पर दुश्मन की नज़र हो, King न वहाँ से गुज़र सकता है, न वहाँ पहुँच सकता है। और castling तभी होती है जब हम दोनों में से कोई पहले न चला हो।" चलिए, हर नियम सीखते हैं!',
  'crule-02': 'नियम 1: King और Rook के बीच के सारे squares खाली होने चाहिए।',
  'crule-03': 'Knight रास्ते में है। उसे हटाइए, ताकि अगली बार castling हो सके!', 'crule-03-h1': 'Castling के लिए f1 और g1 खाली होने चाहिए।',
  'crule-04': 'नियम 2: King check में हो, तो castling नहीं होती।',
  'crule-05': 'आप check में हैं, इसलिए अभी castling नहीं। Check देने वाले piece को ले लीजिए!', 'crule-05-h1': 'आपका कौन सा piece d3 वाले Knight को ले सकता है?',
  'crule-06': 'नियम 3: जिस square पर दुश्मन की नज़र हो, King न वहाँ से गुज़र सकता है, न वहाँ पहुँच सकता है।',
  'crule-07': 'c5 वाला Bishop, g1 पर नज़र रखे हुए है। सुरक्षित तरफ़ castling कीजिए!', 'crule-07-h1': 'King वाली तरफ़ पर नज़र है। Queen वाली तरफ़ देखिए।',
  'crule-08': 'नियम 4: अगर King या वो Rook पहले चल चुका है, तो उस तरफ़ castling नहीं होती।',
  'crule-09': 'आपका h वाला Rook चल चुका है। दूसरी तरफ़ castling कीजिए!', 'crule-09-h1': 'a1 वाला Rook कभी नहीं चला।',
  'crule-10': 'Lion का challenge! White किस तरफ़ castling कर सकता है?', 'crule-10-h1': 'King वाली तरफ़: क्या g1 सुरक्षित है? Queen वाली तरफ़: क्या रास्ता खाली है?',
  'crule-done': 'King अमर रहे! अब आप castling के सारे नियम जानते हैं।',

  'prom-01': 'बहुत समय पहले एक छोटा सा Pawn था। सब उस पर हँसते थे: "तुम तो एक बार में बस एक कदम चलते हो!" पर Pawn कदम-कदम आगे बढ़ता रहा, और board की आख़िरी लाइन तक पहुँच गया। और वहाँ जादू हुआ: वो Queen बन गया! इसे promotion कहते हैं। जब Pawn आख़िरी लाइन पर पहुँचता है, तो वो Queen, Rook, Bishop या Knight बन जाता है। ज़्यादातर बार Queen ही चुनिए!',
  'prom-02': 'अब आपकी बारी! Pawn को आख़िरी लाइन तक पहुँचाइए और Queen बनाइए।', 'prom-02-h1': 'Pawn को b8 पर ले जाइए, फिर Queen चुनिए।',
  'prom-03': 'Pawn आख़िरी लाइन पर capture करके भी promote हो सकता है।',
  'prom-04': 'क्या Pawn, King बन सकता है?', 'prom-04-h1': 'हर तरफ़ सिर्फ़ एक ही King होता है, हमेशा।',
  'prom-05': 'Promotion भी कीजिए, और साथ में Rook भी लीजिए!', 'prom-05-h1': 'सीधे a8 पर गए, तो Rook आपकी Queen ले लेगा। Capture कीजिए!',
  'prom-06': 'एक असली game! अपने Pawn को promote कीजिए और जीत जाइए।', 'prom-06-h1': 'कौन सा Pawn आख़िरी लाइन से बस एक कदम दूर है?',
  'prom-07': 'Lion का challenge! Capture, promotion और checkmate, सब एक ही चाल में!', 'prom-07-h1': 'आपका f7 वाला Pawn, g8 पर capture कर सकता है।',
  'prom-done': 'नई Queen अमर रहे! हर Pawn का सपना होता है आख़िरी लाइन तक पहुँचना।',

  'stl-01': 'Detective Fox एक game देख रहे थे। White के पास बड़ी Queen थी, और वो जीतने ही वाला था। पर White ने एक लापरवाह चाल चल दी। अब Black का King check में नहीं था, फिर भी उसके पास जाने के लिए कोई सुरक्षित square नहीं था, और Black का कोई दूसरा piece भी चल नहीं सकता था। Game वहीं रुक गया! इसे stalemate कहते हैं। Stalemate यानी draw, कोई नहीं जीतता, और White की जीत हाथ से निकल गई। केस हल: जब आप जीत रहे हों, stalemate से सावधान रहिए!',
  'stl-02': 'Checkmate, stalemate, या कुछ नहीं?', 'stl-02-h1': 'क्या King check में है? क्या वो चल सकता है?',
  'stl-03': 'और ये वाला?', 'stl-03-h1': 'क्या King पर हमला हो रहा है?',
  'stl-04': 'एक और। Checkmate, stalemate, या कुछ नहीं?', 'stl-04-h1': 'क्या King के आसपास कोई square सुरक्षित है?',
  'stl-05': 'King फँसा हुआ है। पर पूरे board को देखिए!', 'stl-05-h1': 'क्या Black का कोई और piece चल सकता है?',
  'stl-06': 'अब एक Rook। Checkmate, stalemate, या कुछ नहीं?', 'stl-06-h1': 'क्या King check में है? क्या वो चल सकता है?',
  'stl-07': 'Fox का challenge! Checkmate ढूँढिए, stalemate नहीं!', 'stl-07-h1': 'Queen को पास लाइए, जहाँ आपका King उसकी रक्षा करे।',
  'stl-done': 'केस बंद! अब आप stalemate को होने से पहले ही पकड़ लेते हैं।',

  'draw-01': 'दो King पूरे दिन लड़ते रहे, पर कोई भी जीत नहीं पाया। तो उन्होंने हाथ मिलाया और game को draw मान लिया। Draw का मतलब है कोई नहीं जीता। Draw पाँच तरह से हो सकता है: stalemate; checkmate के लिए pieces कम पड़ जाएँ; एक ही position तीन बार आ जाए; 50 चालों तक न कोई capture हो, न कोई Pawn चले; या दोनों players मान जाएँ।',
  'draw-02': 'सिर्फ़ दो King बचे। Draw है या नहीं?', 'draw-02-h1': 'क्या अकेला King checkmate कर सकता है?',
  'draw-03': 'King और Knight, एक King के ख़िलाफ़। Draw है या नहीं?', 'draw-03-h1': 'अकेला Knight, King को checkmate नहीं कर सकता।',
  'draw-04': 'King और Rook, एक King के ख़िलाफ़। Draw है या नहीं?', 'draw-04-h1': 'Rook अपने King के साथ checkmate कर सकता है।',
  'draw-05': 'एक ही position तीन बार आ गई? Draw! देखिए, Knights बाहर जाते हैं और वापस आते हैं!',
  'draw-06': '50 चालों तक न कोई capture, न कोई Pawn चला? ये भी draw है।',
  'draw-07': 'और players आपस में draw मान भी सकते हैं, फिर हाथ मिलाते हैं।',
  'draw-08': 'Black की चाल है। Draw है या नहीं?', 'draw-08-h1': 'क्या King check में है? क्या वो चल सकता है?',
  'draw-09': 'Fox का challenge! King और Pawn, एक King के ख़िलाफ़। Draw है या नहीं?', 'draw-09-h1': 'Promotion याद है? Pawn, Queen बन सकता है।',
  'draw-done': 'केस बंद! अब आप draw होने के सारे तरीक़े जानते हैं।',
};

/** Hindi for the quiz buttons (if hindiLessons.ts has no button map yet, add one). */
export const NEW_HINDI_BUTTONS: Record<string, string> = {
  Rook: 'Rook', Bishop: 'Bishop', Knight: 'Knight', Same: 'बराबर', White: 'White', Black: 'Black', Yes: 'हाँ', No: 'नहीं',
  "King's side": 'King वाली तरफ़', "Queen's side": 'Queen वाली तरफ़', Neither: 'कोई नहीं',
  Checkmate: 'Checkmate', Stalemate: 'Stalemate', 'Draw': 'Draw', 'Not a draw': 'Draw नहीं',
};

/* ================================ PRACTICES ================================ */
const mv = (id: string, fen: string, answers: string[], squares: string[], say: string, sayHi: string, lichessId?: string): LessonStep =>
  ({ id, type: lichessId ? 'real' : 'try', fen, say, sayHi, task: say, answers, hint2: { squares }, ...(lichessId ? { lichessId } : {}) });
const bq = (id: string, fen: string, say: string, sayHi: string, options: string[], correct: string, whyEn: string, whyHi: string): LessonStep =>
  ({ id, type: 'quiz', fen, say, sayHi, task: say, quiz: { kind: 'buttons', options, correct }, why: { en: whyEn, hi: whyHi } });

const VAL_T = ['Take the most valuable piece', 'सबसे क़ीमती piece लीजिए'] as const;
const CAST_T = ['Castle your King!', 'अपने King की castling कीजिए!'] as const;
const CR_T = ['Castle your King to safety', 'Castling करके King को सुरक्षित कीजिए'] as const;
const CR_E = ["You can't castle yet. Make a move so you can castle next!", 'अभी castling नहीं हो सकती। ऐसी चाल चलिए कि अगली बार castling हो सके!'] as const;
const PR_T = ['Promote your Pawn!', 'अपने Pawn को promote कीजिए!'] as const;
const Q_B = ['Black to move. Checkmate, stalemate, or neither?', 'Black की चाल है। Checkmate, stalemate, या कुछ नहीं?'] as const;
const Q_W = ['White to move. Checkmate, stalemate, or neither?', 'White की चाल है। Checkmate, stalemate, या कुछ नहीं?'] as const;
const LION_RETRY = "Good try, brave one! Get at least half of them right to go on. Let's practice once more!";
const FOX_RETRY = "So close, clever one! Get at least half of them right to go on. Let's try once more!";

export const NEW_PRACTICES: Record<string, Practice & { passScore: number }> = {
  'value-practice': {
    id: 'value-practice', title: 'Value practice', after: 'value', teacher: 'bear', taskHi: VAL_T[1], passScore: 4,
    lines: {
      intro: { id: 'val-p-intro', text: "Practice time, class! In every puzzle, capture the piece that's worth the most." },
      hint: { id: 'val-p-hint', text: 'Count the points: Queen 9, Rook 5, Bishop and Knight 3, Pawn 1.' },
      pass: { id: 'val-p-pass', text: 'Excellent, class! You know the price of every piece. The next lesson is open now!' },
      retry: { id: 'val-p-retry', text: "Nice try, friend! Get at least half of them right to go on. Let's try again together!" },
    },
    steps: [
      mv('val-p-01', '2b3k1/5ppp/8/8/8/2R1P1P1/2p3KP/3r4 w - - 0 39', ['Rxc8+'], ['c3'], ...VAL_T, 'wbQZn'),
      mv('val-p-02', '6k1/2r3p1/R5P1/pp3p2/8/7n/P6K/8 w - - 0 38', ['Kxh3'], ['h2'], ...VAL_T, 'uNeo6'),
      mv('val-p-03', '4r2k/2r3bp/6p1/p7/Q7/6P1/7P/7K w - - 0 38', ['Qxe8+'], ['a4'], ...VAL_T, 'RTY2S'),
      mv('val-p-04', '6k1/p4ppp/3r4/4Pn2/2R1K3/6P1/7P/8 w - - 10 34', ['exd6'], ['e5'], ...VAL_T, 'vFFzp'),
      mv('val-p-05', '4b2k/6p1/7p/8/3q4/3B1r1P/2P3P1/4R2K w - - 0 35', ['gxf3'], ['g2'], ...VAL_T, 'rgKHl'),
      mv('val-p-06', '8/p7/2k4q/1ppp3R/8/5P1K/6r1/8 w - - 0 41', ['Rxh6+'], ['h5'], ...VAL_T, 'RkDc7'),
      mv('val-p-07', '4r2k/2qQ2bp/8/8/5P2/1p5P/6P1/6K1 w - - 0 39', ['Qxc7'], ['d7'], ...VAL_T, '5lAsE'),
      mv('val-p-08', '3q2k1/pp3ppp/8/8/8/4r3/5PPP/3R2K1 w - - 0 27', ['Rxd8+'], ['d1'], ...VAL_T, '8aF3I'),
    ],
  },
  'castling-practice': {
    id: 'castling-practice', title: 'Castling practice', after: 'castling', teacher: 'lion', taskHi: CAST_T[1], passScore: 3,
    lines: {
      intro: { id: 'cast-p-intro', text: 'Practice time! In every puzzle, castle your King to safety.' },
      hint: { id: 'cast-p-hint', text: 'Move your King two squares towards a Rook.' },
      pass: { id: 'cast-p-pass', text: 'Roar! Your King always finds his safe home. The next lesson is open now!' },
      retry: { id: 'cast-p-retry', text: LION_RETRY },
    },
    steps: [
      mv('cast-p-01', 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 1 5', ['O-O'], ['e1'], ...CAST_T),
      mv('cast-p-02', 'rnbqk2r/pppp1ppp/5n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4', ['O-O'], ['e8'], ...CAST_T),
      mv('cast-p-03', 'r3kb1r/pppqpppp/2n2n2/3p4/3P1B2/2N1P3/PPPQ1PPP/R3KBNR w KQkq - 2 6', ['O-O-O'], ['e1'], ...CAST_T),
      mv('cast-p-04', 'rnbqk2r/ppp1bppp/4pn2/3p4/3P4/5NP1/PPP1PPBP/RNBQK2R w KQkq - 2 5', ['O-O'], ['e1'], ...CAST_T),
      mv('cast-p-05', 'r3kbnr/pppqpppp/2n5/3p1b2/3P1B2/2N1PN2/PPP2PPP/R2QKB1R b KQkq - 4 5', ['O-O-O'], ['e8'], ...CAST_T),
    ],
  },
  'castling-rules-practice': {
    id: 'castling-rules-practice', title: 'Castling rules practice', after: 'castling-rules', teacher: 'lion', taskHi: CR_T[1], passScore: 5,
    lines: {
      intro: { id: 'crule-p-intro', text: "Practice time! Get your King to safety by castling. Careful: sometimes one side isn't allowed, and sometimes you must clear the way first!" },
      hint: { id: 'crule-p-hint', text: 'Look at the squares the King crosses. Is an enemy watching one of them?' },
      pass: { id: 'crule-p-pass', text: 'Roar! You know every castling rule. The next lesson is open now!' },
      retry: { id: 'crule-p-retry', text: LION_RETRY },
    },
    steps: [
      mv('crule-p-01', '2k5/ppqb4/4p3/4P3/3B1rP1/P1p5/2P3B1/R3K2R w KQ - 0 25', ['O-O-O'], ['e1'], ...CR_T, '50iF4'),
      mv('crule-p-02', '1k1r4/p1p2p2/1p5P/8/2nNp3/P1P2P2/6r1/R3K2R w KQ - 0 25', ['O-O-O'], ['e1'], ...CR_T, '3JJwZ'),
      mv('crule-p-03', '2r3k1/p4rp1/3qp3/3p4/8/2nQ1N2/P4PP1/R3K2R w KQ - 2 21', ['O-O'], ['e1'], ...CR_T, 'Has3t'),
      mv('crule-p-04', 'rn5k/pp3rpp/1b2Q3/8/3q4/8/PP1N2PP/R3K2R w KQ - 0 19', ['O-O-O'], ['e1'], ...CR_T, 'rZjSo'),
      mv('crule-p-05', 'r1b3k1/pp3ppp/8/8/4rP2/8/PqPQB1PP/R3K2R w KQ - 0 17', ['O-O'], ['e1'], ...CR_T, 'GaT8D'),
      mv('crule-p-06', '3r2k1/1p2rp1n/1qb1p3/p7/2P5/4P3/P1Q2PP1/R3K2R w KQ - 0 25', ['O-O'], ['e1'], ...CR_T, '8NOyR'),
      mv('crule-p-07', 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', ['Be2', 'Bd3', 'Bc4', 'Bb5'], ['f1'], ...CR_E),
      mv('crule-p-08', 'rnbqk2r/pppp1ppp/5n2/2b1p3/2B1P3/3P4/PPP2PPP/RNBQK1NR w KQkq - 0 4', ['Nf3', 'Ne2', 'Nh3'], ['g1'], ...CR_E),
      mv('crule-p-09', 'rn1qk1nr/pppp1ppp/b7/2b1p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 5', ['d3', 'c4'], ['a6', 'f1'], ...CR_E),
    ],
  },
  'promotion-practice': {
    id: 'promotion-practice', title: 'Promotion practice', after: 'promotion', teacher: 'lion', taskHi: PR_T[1], passScore: 3,
    lines: {
      intro: { id: 'prom-p-intro', text: 'Practice time! In every puzzle, march a Pawn to the last row and make it a Queen.' },
      hint: { id: 'prom-p-hint', text: 'Which Pawn is one step from the last row? Is that square safe?' },
      pass: { id: 'prom-p-pass', text: 'Roar! Your Pawns became Queens. The next lesson is open now!' },
      retry: { id: 'prom-p-retry', text: LION_RETRY },
    },
    steps: [
      mv('prom-p-01', '3k4/5P2/3K4/8/8/8/8/1q6 w - - 0 58', ['f8=Q#', 'f8=R#'], ['f7'], ...PR_T, 'sUL1D'),
      mv('prom-p-02', '2k5/P7/2K5/8/8/7p/8/6b1 w - - 1 63', ['a8=Q#', 'a8=R#'], ['a7'], ...PR_T, 'HxP6A'),
      mv('prom-p-03', '5q2/KP6/P7/8/7p/6k1/8/8 w - - 0 74', ['b8=Q+'], ['b7'], ...PR_T, 'ki83B'),
      mv('prom-p-04', '5k2/1P3p2/5K2/8/8/8/6p1/8 w - - 0 61', ['b8=Q#', 'b8=R#'], ['b7'], ...PR_T, '4DW8R'),
      mv('prom-p-05', '7K/2p2kPP/8/8/8/8/1p6/6r1 w - - 0 58', ['g8=Q+'], ['g7'], ...PR_T, 'Eaw2J'),
    ],
  },
  'stalemate-practice': {
    id: 'stalemate-practice', title: 'Stalemate practice', after: 'stalemate', teacher: 'fox', taskHi: Q_B[1], passScore: 4,
    lines: {
      intro: { id: 'stl-p-intro', text: 'Detective practice! For each board, decide: checkmate, stalemate, or neither?' },
      hint: { id: 'stl-p-hint', text: 'First ask: is the King in check? Then: can any piece move?' },
      pass: { id: 'stl-p-pass', text: 'Case solved, partner! You can spot a stalemate anywhere. The next lesson is open now!' },
      retry: { id: 'stl-p-retry', text: FOX_RETRY },
    },
    steps: [
      bq('stl-p-01', '5k2/5P2/5K2/8/8/8/8/8 b - - 0 1', ...Q_B, BTN_CSN, 'Stalemate', 'The King is not in check, but every square around him is watched.', 'King check में नहीं है, पर उसके आसपास हर square पर नज़र है।'),
      bq('stl-p-02', 'R6k/6pp/8/8/8/8/8/6K1 b - - 0 1', ...Q_B, BTN_CSN, 'Checkmate', "The Rook gives check, and the King's own Pawns block his escape.", 'Rook check दे रहा है, और King के अपने Pawns ने रास्ता रोक रखा है।'),
      bq('stl-p-03', '7k/7P/6K1/8/8/8/8/8 b - - 0 1', ...Q_B, BTN_CSN, 'Stalemate', "The King can't take the Pawn, because the White King protects it. No move at all!", 'King, Pawn को नहीं ले सकता, क्योंकि White का King उसकी रक्षा कर रहा है। कोई चाल नहीं!'),
      bq('stl-p-04', '6k1/5ppp/8/8/8/8/8/R5K1 b - - 0 1', ...Q_B, BTN_CSN, 'Neither', 'Black is not in check and has plenty of moves, like Kf8 or h6.', 'Black check में नहीं है, और उसके पास बहुत सी चालें हैं, जैसे Kf8 या h6।'),
      bq('stl-p-05', 'k7/1Q6/1K6/8/8/8/8/8 b - - 0 1', ...Q_B, BTN_CSN, 'Checkmate', 'The Queen gives check and the White King protects her. No escape!', 'Queen check दे रही है और White का King उसकी रक्षा कर रहा है। बचने का कोई रास्ता नहीं!'),
      bq('stl-p-06', 'k7/8/1Q6/8/8/8/8/7K b - - 0 1', ...Q_B, BTN_CSN, 'Stalemate', 'The Queen watches a7, b7 and b8, but the King is not in check.', 'Queen ने a7, b7 और b8 पर नज़र रखी है, पर King check में नहीं है।'),
      bq('stl-p-07', '7k/8/5K2/8/8/8/8/1R6 b - - 0 1', ...Q_B, BTN_CSN, 'Neither', 'The King is not in check, and he can still go to g8 or h7.', 'King check में नहीं है, और वो अब भी g8 या h7 पर जा सकता है।'),
      bq('stl-p-08', '7k/8/8/8/8/1q6/p7/K7 w - - 0 1', ...Q_W, BTN_CSN, 'Stalemate', "This time it's White! The White King can't move, and White has no other piece.", 'इस बार White की बारी है! White का King चल नहीं सकता, और White के पास कोई दूसरा piece नहीं।'),
    ],
  },
  'draws-practice': {
    id: 'draws-practice', title: 'Draws practice', after: 'draws', teacher: 'fox', taskHi: 'Draw है या नहीं?', passScore: 3,
    lines: {
      intro: { id: 'draw-p-intro', text: 'Detective practice! Look at each board: is it a draw, or not?' },
      hint: { id: 'draw-p-hint', text: 'Can anyone still checkmate? Is a King stuck without being in check?' },
      pass: { id: 'draw-p-pass', text: 'Brilliant, partner! You know all about draws. The next lesson is open now!' },
      retry: { id: 'draw-p-retry', text: FOX_RETRY },
    },
    steps: [
      bq('draw-p-01', '8/5k2/8/8/2B5/8/8/4K3 w - - 0 1', 'King and Bishop against a King. Draw or not?', 'King और Bishop, एक King के ख़िलाफ़। Draw है या नहीं?', BTN_DRAW, 'Draw', "A Bishop alone can't checkmate.", 'अकेला Bishop, checkmate नहीं कर सकता।'),
      bq('draw-p-02', '8/5k2/8/8/2Q5/8/8/4K3 w - - 0 1', 'King and Queen against a King. Draw or not?', 'King और Queen, एक King के ख़िलाफ़। Draw है या नहीं?', BTN_DRAW, 'Not a draw', 'A Queen and her King can checkmate.', 'Queen अपने King के साथ checkmate कर सकती है।'),
      bq('draw-p-03', '7k/7P/6K1/8/8/8/8/8 b - - 0 1', 'Black to move. Draw or not?', 'Black की चाल है। Draw है या नहीं?', BTN_DRAW, 'Draw', 'Stalemate! The King is not in check and has no move.', 'Stalemate! King check में नहीं है, और उसके पास कोई चाल नहीं।'),
      bq('draw-p-04', 'k7/1Q6/1K6/8/8/8/8/8 b - - 0 1', 'Black to move. Draw or not?', 'Black की चाल है। Draw है या नहीं?', BTN_DRAW, 'Not a draw', "It's checkmate! White wins.", 'ये checkmate है! White जीत गया।'),
      bq('draw-p-05', '8/8/8/2k5/8/8/5PK1/8 w - - 0 1', 'King and Pawn against a King. Draw or not?', 'King और Pawn, एक King के ख़िलाफ़। Draw है या नहीं?', BTN_DRAW, 'Not a draw', 'The Pawn can promote to a Queen.', 'Pawn, promote होकर Queen बन सकता है।'),
    ],
  },
};

/** Add to HINDI_PRACTICE_LINES. */
export const NEW_HINDI_PRACTICE_LINES: Record<string, string> = {
  'val-p-intro': 'Practice का समय, class! हर puzzle में वो piece capture कीजिए जिसकी क़ीमत सबसे ज़्यादा है।',
  'val-p-hint': 'Points गिनिए: Queen 9, Rook 5, Bishop और Knight 3, Pawn 1।',
  'val-p-pass': 'शाबाश, class! आपको हर piece की क़ीमत पता है। अगला lesson अब खुल गया है!',
  'val-p-retry': 'अच्छी कोशिश, दोस्त! आगे बढ़ने के लिए कम से कम आधे सही करने हैं। चलिए, फिर से साथ में करते हैं!',
  'cast-p-intro': 'Practice का समय! हर puzzle में castling करके अपने King को सुरक्षित कीजिए।',
  'cast-p-hint': 'अपने King को एक Rook की तरफ़ दो squares चलाइए।',
  'cast-p-pass': 'वाह! आपका King हमेशा अपना सुरक्षित घर ढूँढ लेता है। अगला lesson अब खुल गया है!',
  'cast-p-retry': 'अच्छी कोशिश, बहादुर दोस्त! आगे बढ़ने के लिए कम से कम आधे सही करने हैं। चलिए, एक बार और practice करते हैं!',
  'crule-p-intro': 'Practice का समय! Castling करके अपने King को सुरक्षित कीजिए। ध्यान रहे: कभी एक तरफ़ castling की इजाज़त नहीं होती, और कभी पहले रास्ता साफ़ करना पड़ता है!',
  'crule-p-hint': 'King जिन squares से गुज़रेगा, उन्हें देखिए। क्या उनमें से किसी पर दुश्मन की नज़र है?',
  'crule-p-pass': 'वाह! आप castling के सारे नियम जानते हैं। अगला lesson अब खुल गया है!',
  'crule-p-retry': 'अच्छी कोशिश, बहादुर दोस्त! आगे बढ़ने के लिए कम से कम आधे सही करने हैं। चलिए, एक बार और practice करते हैं!',
  'prom-p-intro': 'Practice का समय! हर puzzle में एक Pawn को आख़िरी लाइन तक पहुँचाइए और उसे Queen बनाइए।',
  'prom-p-hint': 'कौन सा Pawn आख़िरी लाइन से एक कदम दूर है? क्या वो square सुरक्षित है?',
  'prom-p-pass': 'वाह! आपके Pawns, Queen बन गए। अगला lesson अब खुल गया है!',
  'prom-p-retry': 'अच्छी कोशिश, बहादुर दोस्त! आगे बढ़ने के लिए कम से कम आधे सही करने हैं। चलिए, एक बार और practice करते हैं!',
  'stl-p-intro': 'Detective practice! हर board देखकर बताइए: checkmate, stalemate, या कुछ नहीं?',
  'stl-p-hint': 'पहले देखिए: क्या King check में है? फिर: क्या कोई piece चल सकता है?',
  'stl-p-pass': 'केस हल, partner! अब आप कहीं भी stalemate पहचान लेते हैं। अगला lesson अब खुल गया है!',
  'stl-p-retry': 'बस थोड़ा सा और, चालाक दोस्त! आगे बढ़ने के लिए कम से कम आधे सही करने हैं। चलिए, एक बार और!',
  'draw-p-intro': 'Detective practice! हर board देखिए: draw है, या नहीं?',
  'draw-p-hint': 'क्या कोई अब भी checkmate कर सकता है? क्या कोई King, बिना check के फँसा है?',
  'draw-p-pass': 'शानदार, partner! आप draw के बारे में सब जानते हैं। अगला lesson अब खुल गया है!',
  'draw-p-retry': 'बस थोड़ा सा और, चालाक दोस्त! आगे बढ़ने के लिए कम से कम आधे सही करने हैं। चलिए, एक बार और!',
};
