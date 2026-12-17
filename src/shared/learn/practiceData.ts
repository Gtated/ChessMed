/**
 * ChessMed Learn: PRACTICE chapters. One after each lesson: fixed puzzles (the same every time). Levels 2-3: 8 very easy
 * real Lichess puzzles (rated 399-497, the lowest Lichess has), from the CC0 Lichess puzzle database.
 * Source of truth: the "ChessMed Practice Puzzles (Level 2)" sheet (Dec 2026). Every position was checked with chess.js:
 * legal, and `answers` lists EVERY move that counts as correct (checks: every checking move; mates: every mate;
 * CPR / saving: every move that loses no material and allows no mate in one; hanging: the free capture).
 *
 * Rules (owner, 8 Dec 2026):
 *  - A puzzle scores 1 if it is solved before the teacher shows the answer (spoken hint, lit board and Hint button are fine).
 *  - At least `passScore` (half the puzzles, rounded up: 4 of 8, 3 of 5...) clears the practice and opens the next item
 *    on the Learn path. Below that: retry line, and "Try again" replays the same puzzles.
 *  - Levels 3-5 practices (lessonsL3to5.ts) can also be button questions (type 'quiz'): 1 point only if the first tap is right.
 *  - The level certificate rule does NOT change (practices are not counted for it).
 *
 * Voice: practice steps have NO clip of their own (their `say` is just the task, shown in the bubble). The clips are the
 * four lines in `lines` (intro / hint / pass / retry), ids "<x>-p-intro" etc., plus the teacher's usual feedback lines
 * (correct / hint2 / show). English public/audio/lessons/<id>.mp3, Hindi public/audio/hi/lessons/<id>.mp3.
 */
import type { BotAnimal } from '../voice/animalVoices';
import type { LessonStep } from './lessonData';
import { NEW_HINDI_PRACTICE_LINES, NEW_PRACTICES } from './lessonsL3to5.ts'; // .ts: the voice script imports these files with plain Node
import { MATE1_HINDI_PRACTICE_LINES, MATE1_PRACTICE } from './lessonMateInOne.ts'; // .ts: the voice script imports these files with plain Node
import { L67_HINDI_PRACTICE_LINES, L67_PRACTICES } from './lessonsL6to7.ts'; // .ts: the voice script imports these files with plain Node

export interface PracticeLines {
  intro: { id: string; text: string };
  /** Said on the first wrong try of any puzzle (instead of a per-puzzle hint1). */
  hint: { id: string; text: string };
  pass: { id: string; text: string };
  retry: { id: string; text: string };
}

export interface Practice {
  /** Storage key (cm_lesson_progress) and route /learn/<id>. Never rename. */
  id: string;
  title: string;
  /** The lesson this practice follows. */
  after: string;
  teacher: BotAnimal;
  /** Hindi task line (the bubble text in Hindi). */
  taskHi: string;
  lines: PracticeLines;
  steps: LessonStep[];
  /** Score needed to clear it: Math.ceil(steps.length / 2). */
  passScore: number;
}

export const PRACTICES: Record<string, Practice> = {
  'check-practice': {
    id: 'check-practice', title: 'Check practice', after: 'check', teacher: 'lion', taskHi: 'Check दीजिए', passScore: 4,
    lines: {
      intro: { id: 'check-p-intro', text: 'Practice time! In every puzzle, find a move that gives check. Let\'s go, brave one!' },
      hint: { id: 'check-p-hint', text: 'Which of your pieces can attack the enemy King right now?' },
      pass: { id: 'check-p-pass', text: 'Roar! You cleared check practice. Checkmate is open now!' },
      retry: { id: 'check-p-retry', text: 'Good try, brave one! Get at least half of them right to go on. Let\'s practice once more!' },
    },
    steps: [
      { id: 'check-p-01', type: 'real', fen: '4k3/2r5/4K3/8/8/8/1R6/8 w - - 90 113', say: 'Give check', task: 'Give check', answers: ['Rb8+'], hint2: { squares: ['b2'] }, lichessId: '88XYg' },
      { id: 'check-p-02', type: 'real', fen: '7k/6bp/6p1/8/7q/8/4Q1K1/8 w - - 0 59', say: 'Give check', task: 'Give check', answers: ['Qe8+'], hint2: { squares: ['e2'] }, lichessId: 'zy7Vw' },
      { id: 'check-p-03', type: 'real', fen: '8/7p/5np1/5k2/5P2/5K2/6B1/8 w - - 4 45', say: 'Give check', task: 'Give check', answers: ['Bh3+'], hint2: { squares: ['g2'] }, lichessId: 'MliwE' },
      { id: 'check-p-04', type: 'real', fen: '8/8/6k1/3r2P1/7K/7N/8/8 w - - 13 84', say: 'Give check', task: 'Give check', answers: ['Nf4+'], hint2: { squares: ['h3'] }, lichessId: 'HmDWz' },
      { id: 'check-p-05', type: 'real', fen: '5K1k/8/6Pr/8/8/8/8/8 w - - 0 71', say: 'Give check', task: 'Give check', answers: ['g7+'], hint2: { squares: ['g6'] }, lichessId: 'AbjPe' },
      { id: 'check-p-06', type: 'real', fen: '6r1/8/8/8/8/2K4R/8/2k5 w - - 3 65', say: 'Give check', task: 'Give check', answers: ['Rh1+'], hint2: { squares: ['h3'] }, lichessId: 'qG6o4' },
      { id: 'check-p-07', type: 'real', fen: '8/8/2b1kp2/8/4PK2/8/2N5/8 w - - 1 59', say: 'Give check', task: 'Give check', answers: ['Nd4+'], hint2: { squares: ['c2'] }, lichessId: 'NosWz' },
      { id: 'check-p-08', type: 'real', fen: '8/3K1k2/5P2/4P3/8/8/5n2/8 w - - 0 61', say: 'Give check', task: 'Give check', answers: ['e6+'], hint2: { squares: ['e5'] }, lichessId: 'kg7Es' },
    ],
  },
  'checkmate-practice': {
    id: 'checkmate-practice', title: 'Checkmate practice', after: 'checkmate', teacher: 'lion', taskHi: 'Checkmate ढूँढिए', passScore: 4,
    lines: {
      intro: { id: 'mate-p-intro', text: 'Practice time! Every puzzle has a checkmate in one move. Can you find them all?' },
      hint: { id: 'mate-p-hint', text: 'Look for a check that leaves the King nowhere to run.' },
      pass: { id: 'mate-p-pass', text: 'Roar! You are a checkmate champion. The next lesson is open now!' },
      retry: { id: 'mate-p-retry', text: 'Good try, brave one! Get at least half of them right to go on. Let\'s practice once more!' },
    },
    steps: [
      { id: 'mate-p-01', type: 'real', fen: '2k5/8/R1K5/8/8/8/8/7r w - - 3 85', say: 'Find the checkmate', task: 'Find the checkmate', answers: ['Ra8#'], hint2: { squares: ['a6'] }, lichessId: 'SaCH9' },
      { id: 'mate-p-02', type: 'real', fen: '8/8/8/8/8/6K1/8/Q3q1k1 w - - 7 58', say: 'Find the checkmate', task: 'Find the checkmate', answers: ['Qxe1#'], hint2: { squares: ['a1'] }, lichessId: 'IYyTp' },
      { id: 'mate-p-03', type: 'real', fen: '4k3/r7/1R2K3/8/8/8/8/8 w - - 21 82', say: 'Find the checkmate', task: 'Find the checkmate', answers: ['Rb8#'], hint2: { squares: ['b6'] }, lichessId: 'yOILO' },
      { id: 'mate-p-04', type: 'real', fen: 'r6k/7P/6PK/8/8/8/8/8 w - - 0 62', say: 'Find the checkmate', task: 'Find the checkmate', answers: ['g7#'], hint2: { squares: ['g6'] }, lichessId: '2it5A' },
      { id: 'mate-p-05', type: 'real', fen: '2r2k2/8/2R2K2/8/8/8/8/8 w - - 18 81', say: 'Find the checkmate', task: 'Find the checkmate', answers: ['Rxc8#'], hint2: { squares: ['c6'] }, lichessId: '4uLNP' },
      { id: 'mate-p-06', type: 'real', fen: '7k/5K1n/8/4N3/8/8/8/8 w - - 39 71', say: 'Find the checkmate', task: 'Find the checkmate', answers: ['Ng6#'], hint2: { squares: ['e5'] }, lichessId: 'zR96Z' },
      { id: 'mate-p-07', type: 'real', fen: '8/8/8/8/8/6Q1/5K2/6qk w - - 0 65', say: 'Find the checkmate', task: 'Find the checkmate', answers: ['Qxg1#'], hint2: { squares: ['g3'] }, lichessId: 'V2ove' },
      { id: 'mate-p-08', type: 'real', fen: '5k1B/5P2/5K2/8/8/8/8/2q5 w - - 0 46', say: 'Find the checkmate', task: 'Find the checkmate', answers: ['Bg7#'], hint2: { squares: ['h8'] }, lichessId: 'KKZDU' },
    ],
  },
  'cpr-practice': {
    id: 'cpr-practice', title: 'CPR practice', after: 'cpr', teacher: 'bear', taskHi: 'अपने King को बचाइए', passScore: 4,
    lines: {
      intro: { id: 'cpr-p-intro', text: 'Bodyguard practice! Your King is in check. Save him: Capture, Protect or Run!' },
      hint: { id: 'cpr-p-hint', text: 'Can you capture the attacker? If not, block the way or move your King.' },
      pass: { id: 'cpr-p-pass', text: 'Great job, bodyguard! The King is safe with you. Fox\'s lesson is open now!' },
      retry: { id: 'cpr-p-retry', text: 'Nice try, friend! Get at least half of them right to go on. Let\'s try again together!' },
    },
    steps: [
      { id: 'cpr-p-01', type: 'real', fen: '5k2/5p2/4qQ2/3K4/8/5P2/8/8 w - - 0 61', say: 'Save your King', task: 'Save your King', answers: ['Qxe6'], hint2: { squares: ['f6'] }, lichessId: 'fDexA' },
      { id: 'cpr-p-02', type: 'real', fen: '8/7k/8/8/6P1/7P/prK2P2/8 w - - 0 60', say: 'Save your King', task: 'Save your King', answers: ['Kxb2'], hint2: { squares: ['c2'] }, lichessId: 'Fy0Bh' },
      { id: 'cpr-p-03', type: 'real', fen: '8/R1P5/8/4p3/2k1p3/4K2r/8/8 w - - 1 41', say: 'Save your King', task: 'Save your King', answers: ['Kxe4','Kf2','Ke2','Kd2'], hint2: { squares: ['e3'] }, lichessId: '7PIVD' },
      { id: 'cpr-p-04', type: 'real', fen: 'k2r4/8/7p/1Q1q4/2K5/P7/1P6/8 w - - 0 50', say: 'Save your King', task: 'Save your King', answers: ['Qxd5+'], hint2: { squares: ['b5'] }, lichessId: 'rxhJy' },
      { id: 'cpr-p-05', type: 'real', fen: '8/8/8/5p2/2pr4/2k1QK2/5P2/8 b - - 7 58', say: 'Save your King', task: 'Save your King', answers: ['Rd3'], hint2: { squares: ['d4'] }, lichessId: 'hmIaq' },
      { id: 'cpr-p-06', type: 'real', fen: '8/5pk1/8/4Pp2/8/6pP/7K/8 w - - 0 47', say: 'Save your King', task: 'Save your King', answers: ['Kxg3','Kh1','Kg1','Kg2'], hint2: { squares: ['h2'] }, lichessId: 'KheTi' },
      { id: 'cpr-p-07', type: 'real', fen: '8/3q4/5pk1/8/4P1pP/5Q1K/8/8 w - - 0 54', say: 'Save your King', task: 'Save your King', answers: ['Qxg4+'], hint2: { squares: ['f3'] }, lichessId: 'lvZSG' },
      { id: 'cpr-p-08', type: 'real', fen: '5k2/6pp/P2b4/5p2/2Q1q3/6PP/8/4K3 w - - 7 52', say: 'Save your King', task: 'Save your King', answers: ['Qxe4','Qe2'], hint2: { squares: ['c4'] }, lichessId: 'yJ7gk' },
    ],
  },
  'hanging-practice': {
    id: 'hanging-practice', title: 'Hanging practice', after: 'hanging', teacher: 'fox', taskHi: 'मुफ़्त piece capture कीजिए', passScore: 4,
    lines: {
      intro: { id: 'hang-p-intro', text: 'Practice time! In every puzzle, an enemy piece is left all alone. Grab it for free!' },
      hint: { id: 'hang-p-hint', text: 'Find the enemy piece that nobody protects.' },
      pass: { id: 'hang-p-pass', text: 'Clever! You found the free pieces. Now let\'s go and play Bunny!' },
      retry: { id: 'hang-p-retry', text: 'So close, clever one! Get at least half of them right to go on. Let\'s try once more!' },
    },
    steps: [
      { id: 'hang-p-01', type: 'real', fen: 'Rb4k1/6P1/6K1/8/4p3/8/8/3q4 w - - 0 70', say: 'Capture the free piece', task: 'Capture the free piece', answers: ['Rxb8+'], hint2: { squares: ['a8'] }, lichessId: 'nVc9B' },
      { id: 'hang-p-02', type: 'real', fen: '5n1k/6pP/4q1P1/1K6/1Q6/8/8/8 w - - 0 74', say: 'Capture the free piece', task: 'Capture the free piece', answers: ['Qxf8+'], hint2: { squares: ['b4'] }, lichessId: 'trjnu' },
      { id: 'hang-p-03', type: 'real', fen: '3r2k1/5p1p/3R3P/4rp1K/8/8/8/8 w - - 0 44', say: 'Capture the free piece', task: 'Capture the free piece', answers: ['Rxd8+'], hint2: { squares: ['d6'] }, lichessId: 'UFszu' },
      { id: 'hang-p-04', type: 'real', fen: '4r2k/6pp/8/5q2/8/4R1PP/5P2/6K1 w - - 0 35', say: 'Capture the free piece', task: 'Capture the free piece', answers: ['Rxe8+'], hint2: { squares: ['e3'] }, lichessId: '0gVF0' },
      { id: 'hang-p-05', type: 'real', fen: '3r3k/6pp/7b/Q7/4q3/8/PPP5/1K6 w - - 1 35', say: 'Capture the free piece', task: 'Capture the free piece', answers: ['Qxd8+'], hint2: { squares: ['a5'] }, lichessId: 'M5nUA' },
      { id: 'hang-p-06', type: 'real', fen: '5N2/pp2k1p1/6bp/8/2KN3r/PP6/8/8 w - - 2 47', say: 'Capture the free piece', task: 'Capture the free piece', answers: ['Nxg6+'], hint2: { squares: ['f8'] }, lichessId: 'YMd85' },
      { id: 'hang-p-07', type: 'real', fen: 'k6r/pp6/2p5/8/1K2p3/P1Q5/1P6/3q4 w - - 0 40', say: 'Capture the free piece', task: 'Capture the free piece', answers: ['Qxh8+'], hint2: { squares: ['c3'] }, lichessId: '3FMrL' },
      { id: 'hang-p-08', type: 'real', fen: '2b4k/p5pp/2R5/8/8/3r4/PP4KP/8 w - - 0 29', say: 'Capture the free piece', task: 'Capture the free piece', answers: ['Rxc8+'], hint2: { squares: ['c6'] }, lichessId: 'ESSUa' },
    ],
  },
  'saving-practice': {
    id: 'saving-practice', title: 'Saving practice', after: 'saving-pieces', teacher: 'fox', taskHi: 'अपना piece बचाइए', passScore: 4,
    lines: {
      intro: { id: 'save-p-intro', text: 'Practice time! One of your pieces is in danger. Move it to a safe square, or bring a friend to guard it!' },
      hint: { id: 'save-p-hint', text: 'Which of your pieces is being attacked? Move it where nobody can take it.' },
      pass: { id: 'save-p-pass', text: 'Well done! Your pieces are safe with you. The next lesson is open now!' },
      retry: { id: 'save-p-retry', text: 'So close, clever one! Get at least half of them right to go on. Let\'s try once more!' },
    },
    steps: [
      { id: 'save-p-01', type: 'real', fen: '7k/6pp/5r2/3P4/3KR3/5b2/8/8 w - - 1 54', say: 'Save your piece', task: 'Save your piece', answers: ['Re5','Re6','Re7','Re8+','Rh4','Re3','Re1'], hint2: { squares: ['e4'] }, lichessId: '373a2' },
      { id: 'save-p-02', type: 'real', fen: '7k/p5pp/8/8/7P/P2R3K/4q3/8 w - - 7 46', say: 'Save your piece', task: 'Save your piece', answers: ['Rd4','Rd5','Rd6','Rd7','Rd8+','Rg3','Rc3','Rb3'], hint2: { squares: ['d3'] }, lichessId: '3xdn1' },
      { id: 'save-p-03', type: 'real', fen: '8/1p3kp1/8/8/p1b4P/2PN2K1/6P1/8 w - - 2 42', say: 'Save your piece', task: 'Save your piece', answers: ['Nb4','Nc5','Ne5+','Nf4','Nf2','Ne1','Nc1','Nb2'], hint2: { squares: ['d3'] }, lichessId: 'uSqgs' },
      { id: 'save-p-04', type: 'real', fen: '8/8/8/4Kp2/5Pk1/6r1/6R1/8 w - - 3 54', say: 'Save your piece', task: 'Save your piece', answers: ['Rxg3+','Rh2','Rf2','Re2','Rd2','Rc2','Rb2','Ra2'], hint2: { squares: ['g2'] }, lichessId: '2GlN5' },
      { id: 'save-p-05', type: 'real', fen: '7k/6pp/8/8/8/7P/3q1rP1/4R2K w - - 6 41', say: 'Save your piece', task: 'Save your piece', answers: ['Re4','Re5','Re6','Re7','Re8+','Rg1','Rb1','Ra1'], hint2: { squares: ['e1'] }, lichessId: 'uartA' },
      { id: 'save-p-06', type: 'real', fen: '8/2R2rk1/8/pK6/P7/8/8/8 w - - 0 62', say: 'Save your piece', task: 'Save your piece', answers: ['Rc8','Rxf7+','Rc6','Rc5','Rc4','Rc3','Rc2','Rc1','Kb6','Kc6'], hint2: { squares: ['c7'] }, lichessId: 'oft1v' },
      { id: 'save-p-07', type: 'real', fen: 'k7/1p6/pK3R2/8/4n3/2r5/8/8 w - - 2 45', say: 'Save your piece', task: 'Save your piece', answers: ['Rf7','Rf8+','Rg6','Rh6','Rf5','Rf4','Rf1','Re6'], hint2: { squares: ['f6'] }, lichessId: 'rHltT' },
      { id: 'save-p-08', type: 'real', fen: '8/8/8/6pk/2R2r2/5PK1/8/8 w - - 13 60', say: 'Save your piece', task: 'Save your piece', answers: ['Rc5','Rc6','Rc7','Rc8','Re4','Rxf4','Rc3','Rc2','Rc1'], hint2: { squares: ['c4'] }, lichessId: 'dcpmN' },
    ],
  },
  // Levels 3-5 (lessonsL3to5.ts)
  ...NEW_PRACTICES,
  // Level 5: Mate in one (lessonMateInOne.ts)
  ...MATE1_PRACTICE,
  // Levels 6-7 (lessonsL6to7.ts)
  ...L67_PRACTICES,
};

/** Hindi versions of the practice lines (same ids). Natural Hindi, chess words in English, polite "aap". */
export const HINDI_PRACTICE_LINES: Record<string, string> = {
  'check-p-intro': 'Practice का समय! हर puzzle में ऐसी चाल ढूँढिए जो check दे। चलिए, बहादुर दोस्त!',
  'check-p-hint': 'आपका कौन सा piece अभी दुश्मन के King पर हमला कर सकता है?',
  'check-p-pass': 'वाह! आपने check की practice पूरी कर ली। अब checkmate खुल गया है!',
  'check-p-retry': 'अच्छी कोशिश, बहादुर दोस्त! आगे बढ़ने के लिए कम से कम आधे सही करने हैं। चलिए, एक बार और practice करते हैं!',
  'mate-p-intro': 'Practice का समय! हर puzzle में एक ही चाल में checkmate है। क्या आप सब ढूँढ पाएँगे?',
  'mate-p-hint': 'ऐसा check ढूँढिए जिसके बाद King के पास भागने की कोई जगह न बचे।',
  'mate-p-pass': 'वाह! आप तो checkmate के champion हैं। अगला lesson अब खुल गया है!',
  'mate-p-retry': 'अच्छी कोशिश, बहादुर दोस्त! आगे बढ़ने के लिए कम से कम आधे सही करने हैं। चलिए, एक बार और practice करते हैं!',
  'cpr-p-intro': 'Bodyguard practice! आपका King check में है। उसे बचाइए: Capture, Protect या Run!',
  'cpr-p-hint': 'क्या आप हमला करने वाले को capture कर सकते हैं? अगर नहीं, तो रास्ता रोकिए या King को हटाइए।',
  'cpr-p-pass': 'शाबाश, bodyguard! आपके रहते King सुरक्षित है। अब Fox का lesson खुल गया है!',
  'cpr-p-retry': 'अच्छी कोशिश, दोस्त! आगे बढ़ने के लिए कम से कम आधे सही करने हैं। चलिए, फिर से साथ में करते हैं!',
  'hang-p-intro': 'Practice का समय! हर puzzle में दुश्मन का एक piece बिल्कुल अकेला छूटा है। उसे मुफ़्त में ले लीजिए!',
  'hang-p-hint': 'दुश्मन का वो piece ढूँढिए जिसे कोई नहीं बचा रहा।',
  'hang-p-pass': 'क्या बात है! आपने मुफ़्त pieces ढूँढ लिए। अब चलिए, Bunny के साथ खेलते हैं!',
  'hang-p-retry': 'बस थोड़ा सा और, चालाक दोस्त! आगे बढ़ने के लिए कम से कम आधे सही करने हैं। चलिए, एक बार और!',
  'save-p-intro': 'Practice का समय! आपका एक piece ख़तरे में है। उसे सुरक्षित square पर ले जाइए, या किसी दोस्त piece से उसकी रक्षा करवाइए!',
  'save-p-hint': 'आपके किस piece पर हमला हो रहा है? उसे ऐसी जगह ले जाइए जहाँ कोई उसे न ले पाए।',
  'save-p-pass': 'शाबाश! आपके pieces आपके पास सुरक्षित हैं। अगला lesson अब खुल गया है!',
  'save-p-retry': 'बस थोड़ा सा और, चालाक दोस्त! आगे बढ़ने के लिए कम से कम आधे सही करने हैं। चलिए, एक बार और!',
  ...NEW_HINDI_PRACTICE_LINES,
  ...MATE1_HINDI_PRACTICE_LINES,
  ...L67_HINDI_PRACTICE_LINES,
};

/** The practice that comes right after a lesson, if any. */
export const practiceAfter = (lessonId: string): Practice | undefined => Object.values(PRACTICES).find((p) => p.after === lessonId);

/** Every practice line that needs a voice clip (both languages use the same ids). */
export function allPracticeClips(): { id: string; animal: BotAnimal; text: string }[] {
  return Object.values(PRACTICES).flatMap((p) => Object.values(p.lines).map((l) => ({ id: l.id, animal: p.teacher, text: l.text })));
}
