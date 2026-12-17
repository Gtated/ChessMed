/**
 * ChessMed Learn: Level 5 "Mate in one" lesson + practice (14 Dec 2026). Source of truth: the "Mate in one" and
 * "Mate in one practice" tabs of the "ChessMed Level 2 Lessons" sheet. Every position was checked with chess.js:
 * each board has EXACTLY ONE checkmating move, and that move is the answer (run verify-mate-in-one.mjs).
 *
 * MERGE exactly like lessonsL3to5.ts: steps/lesson into lessonData.ts (LESSONS), Hindi into hindiLessons.ts
 * (HINDI_LESSON_LINES), practice into practiceData.ts (PRACTICES, HINDI_PRACTICE_LINES). Clip ids = step ids
 * (+ "-h1" for hint1). Lion lessons have no `feedback` (they use LESSON_LINES), like Castling and Promotion.
 * The quiz (m1-04) shows the moves WITHOUT + or # on the buttons, so the answer is not given away.
 */
import type { LessonStep, Lesson } from './lessonData';
import type { Practice } from './practiceData';

/* ---------------- Level 5: Mate in one (Lion) ---------------- */
export const MATE1_STEPS: LessonStep[] = [
  { id: 'm1-01', type: 'learn', fen: '7k/Q7/5K2/8/8/8/8/8 w - - 0 1', demo: 'Qg7', hint2: { squares: ['f6', 'g7'] },
    say: "Long ago, a Lion cub played tag with his friends. He ran and ran, but they always slipped away. The old Lion King laughed: \"A smart player doesn't run around. He waits for the one jump that catches them!\" In chess, a checkmate in a single move is called mate in one. Before you jump, ask three things: Which checks can I give? Can the King run away? Can anyone block me or capture my piece?" },
  { id: 'm1-02', type: 'try', fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    say: "The King is hiding behind his own Pawns. Find the checkmate!", task: "Find the checkmate",
    answers: ["Ra8#"], hint1: "Look at the back row. Is anyone guarding it?", hint2: { squares: ['a1'] } },
  { id: 'm1-03', type: 'try', fen: '6rk/6pp/8/6N1/8/8/8/K7 w - - 0 1',
    say: "The King is boxed in by his own pieces. Let the Knight jump in!", task: "Checkmate with the Knight",
    answers: ["Nf7#"], hint1: "Which square lets the Knight check the King?", hint2: { squares: ['g5'] } },
  { id: 'm1-04', type: 'quiz', fen: '7k/pR6/6pp/5p2/B1p5/2P5/PP1q2PP/4Q1K1 b - - 0 33',
    say: "Three moves give check, but only one is checkmate. Which one?", task: "Which move is checkmate?",
    quiz: { kind: 'buttons', options: ['Qxe1', 'Qf2', 'Qd4'], correct: 'Qxe1' }, hint1: "After each check, can the King run, or can anyone capture?", hint2: { squares: ['d2'] }, lichessId: 'U8ybH' },
  { id: 'm1-05', type: 'real', fen: 'r5kr/ppp4p/2npq2B/2b5/2B1P3/8/PPP2PPP/2KR3R w - - 0 15',
    say: "A real game! The Bishop is ready to jump. Find the checkmate!", task: "Find the checkmate",
    answers: ["Bxe6#"], hint1: "Look at the long diagonal that points at the King.", hint2: { squares: ['c4'] }, lichessId: 'Baviv' },
  { id: 'm1-06', type: 'real', fen: '7k/p1p2p1p/2np1N2/2p4R/4PK2/6r1/8/8 w - - 0 33',
    say: "Another real game! The Rook and the Knight work as a team. Find the checkmate!", task: "Find the checkmate",
    answers: ["Rxh7#"], hint1: "The Knight guards a square next to the King. Use it!", hint2: { squares: ['h5'] }, lichessId: '200BX' },
  { id: 'm1-07', type: 'boss', fen: '5q1k/pp5p/2p3pQ/8/4N3/8/PP6/1K6 w - - 2 41',
    say: "Lion's challenge! Three checks are possible, but only one ends the game. Find it, and earn your crown!", task: "Find the checkmate",
    answers: ["Qxf8#"], hint1: "Try each check. After which one can the King not escape?", hint2: { squares: ['h6'] }, lichessId: 'kVcVu' },
];

export const MATE1_LESSON: Record<string, Lesson> = {
  'mate-in-one': { id: 'mate-in-one', title: 'Mate in one', teacher: 'lion', steps: MATE1_STEPS,
    doneLine: { id: 'm1-done', text: "Roar! One jump, and the game is over. You catch checkmates like a true Lion!" } },
};

/** Add to HINDI_LESSON_LINES (step say, "-h1" hints, done line). */
export const MATE1_HINDI_LESSON_LINES: Record<string, string> = {
  'm1-01': "बहुत समय पहले, एक नन्हा शेर अपने दोस्तों के साथ पकड़म-पकड़ाई खेल रहा था। वो भागता रहा, भागता रहा, पर दोस्त हर बार फिसलकर निकल जाते। बूढ़े शेर राजा ने हँसकर कहा, \"समझदार खिलाड़ी इधर-उधर नहीं भागता। वो बस उस एक छलांग का इंतज़ार करता है, जो सबको पकड़ ले!\" Chess में, एक ही चाल में दिया गया checkmate, mate in one कहलाता है। छलांग लगाने से पहले तीन बातें पूछिए: मैं कौन-कौन से check दे सकता हूँ? क्या King भाग सकता है? क्या कोई बीच में आकर रोक सकता है, या मेरा piece capture कर सकता है?",
  'm1-02': "King अपने ही Pawns के पीछे छिपा है। Checkmate ढूँढिए!",
  'm1-02-h1': "पीछे वाली row देखिए। क्या कोई उस पर पहरा दे रहा है?",
  'm1-03': "King अपने ही pieces से घिरा है। अब Knight को अंदर कूदने दीजिए!",
  'm1-03-h1': "Knight किस square पर कूदे कि King को check लगे?",
  'm1-04': "तीन चालें check देती हैं, पर checkmate सिर्फ़ एक है। कौन सी?",
  'm1-04-h1': "हर check के बाद देखिए: क्या King भाग सकता है, या कोई capture कर सकता है?",
  'm1-05': "एक असली game! Bishop छलांग लगाने को तैयार है। Checkmate ढूँढिए!",
  'm1-05-h1': "King की तरफ़ जाने वाले लंबे diagonal को देखिए।",
  'm1-06': "एक और असली game! Rook और Knight मिलकर काम करते हैं। Checkmate ढूँढिए!",
  'm1-06-h1': "Knight, King के पास वाले एक square पर पहरा देता है। उसका फ़ायदा उठाइए!",
  'm1-07': "Lion का challenge! तीन check दिए जा सकते हैं, पर game सिर्फ़ एक ख़त्म करता है। उसे ढूँढिए, और अपना ताज जीतिए!",
  'm1-07-h1': "हर check को परखिए। किसके बाद King बच नहीं पाता?",
  'm1-done': "Roar! एक छलांग, और game ख़त्म! अब आप असली शेर की तरह checkmate पकड़ते हैं!",
};

/* ---------------- Mate in one practice ---------------- */
const mv = (id: string, fen: string, answers: string[], squares: string[], say: string, sayHi: string, lichessId?: string): LessonStep =>
  ({ id, type: lichessId ? 'real' : 'try', fen, say, sayHi, task: say, answers, hint2: { squares }, ...(lichessId ? { lichessId } : {}) });
const M1_T = ['Find the checkmate in one move!', 'एक चाल में checkmate ढूँढिए!'] as const;

export const MATE1_PRACTICE: Record<string, Practice & { passScore: number }> = {
  'mate-in-one-practice': {
    id: 'mate-in-one-practice', title: 'Mate in one practice', after: 'mate-in-one', teacher: 'lion', taskHi: M1_T[1], passScore: 4,
    lines: {
      intro: { id: 'm1-p-intro', text: "Practice time! In every puzzle, one move gives checkmate. Find it!" },
      hint: { id: 'm1-p-hint', text: "Look at every check first. Which one leaves the King no escape?" },
      pass: { id: 'm1-p-pass', text: "Roar! You're a true checkmate catcher. Well done!" },
      retry: { id: 'm1-p-retry', text: "Good try, little Lion! Get at least half of them right to go on. Let's try again together!" },
    },
    steps: [
      mv('m1-p-01', '5r1k/1pp3pp/pb3R1q/8/2B3b1/2Nr1N2/PP3PPP/R5K1 w - - 1 21', ['Rxf8#'], ['f6'], ...M1_T, 'o8wo0'),
      mv('m1-p-02', '8/p1k4r/2q5/5p1p/1R2nP2/1P1pP1P1/3P2RP/2Q3K1 b - - 0 40', ['Qxc1#'], ['c6'], ...M1_T, 'rSnqL'),
      mv('m1-p-03', 'r1k2b1r/6pp/1nP5/1P1pR3/p3bB2/2P2N2/P4PPP/R5K1 w - - 3 23', ['Re8#'], ['e5'], ...M1_T, 'cfxZa'),
      mv('m1-p-04', 'R7/5pkp/2Pr2p1/p4p2/8/8/5PPP/3R2K1 b - - 0 34', ['Rxd1#'], ['d6'], ...M1_T, 'hSt6r'),
      mv('m1-p-05', '5r1k/1b4pp/p7/8/1QPpq3/1B4P1/PP4PK/8 w - - 2 35', ['Qxf8#'], ['b4'], ...M1_T, 'oJg0F'),
      mv('m1-p-06', 'r1bqkb1r/p2np3/2p1p1p1/3p4/8/3B4/PPP2PPP/RNB1K2R w KQkq - 0 11', ['Bxg6#'], ['d3'], ...M1_T, 'GhVz8'),
      mv('m1-p-07', '4r3/1p5p/3pN1pk/3N4/4P3/P4K2/7r/7R w - - 5 40', ['Rxh2#'], ['h1'], ...M1_T, 'XQLYW'),
      mv('m1-p-08', 'r2qk2r/pp1b1ppp/5b2/3pN2Q/3p4/2N5/PPP2PPP/R3K2R w KQkq - 0 12', ['Qxf7#'], ['h5'], ...M1_T, 'dymEy'),
    ],
  },
};

export const MATE1_HINDI_PRACTICE_LINES: Record<string, string> = {
  'm1-p-intro': "Practice का समय! हर puzzle में एक चाल से checkmate होता है। उसे ढूँढिए!",
  'm1-p-hint': "पहले सारे checks देखिए। किसके बाद King के पास बचने का कोई रास्ता नहीं बचता?",
  'm1-p-pass': "Roar! आप सच्चे checkmate पकड़ने वाले हैं। शाबाश!",
  'm1-p-retry': "अच्छी कोशिश, नन्हे शेर! आगे बढ़ने के लिए कम से कम आधे सही करने हैं। चलिए, फिर से साथ में करते हैं!",
};
