/**
 * ChessMed Learn: story films (Lion narrates, a short film plays, then the board).
 * The story uses the EXISTING voice clips of the steps it covers (no new recording): Check = check-01,
 * Checkmate = mate-01 then mate-02, played back to back with a 0.3 s gap. English: public/audio/lessons/<id>.mp3,
 * Hindi: public/audio/hi/lessons/<id>.mp3.
 * `lines` are the caption lines; joined with single spaces they are EXACTLY the covered steps' text
 * (English `say`, Hindi HINDI_LESSON_LINES). Each line starts one scene of the film.
 * Timings: public/films/<film>.cues.json, per language:
 *   { clips: [{ id, start }], cues: [story second where each line starts], duration }
 *   Worked out from the pauses in the existing clips (about +/- 0.5 s). If a scene feels early or late, nudge its number.
 *   If a covered clip is ever re-recorded, its cues must be checked again.
 * Film:   public/films/<film>.html (self-contained SVG; the app drives it with filmSeek(t)).
 */
export interface StoryFilm {
  lessonId: string;
  film: string;
  /** Step ids the film replaces; their voice clips are the story audio, played in this order. Always the first steps of the lesson. */
  covers: string[];
  lines: { en: string[]; hi: string[] };
}

export const STORY_FILMS: Record<string, StoryFilm> = {
  check: {
    lessonId: 'check', film: 'check', covers: ['check-01'],
    lines: {
      en: [
        'Gather round, little ones! Long ago in India, there was a kingdom of 64 squares.',
        'Its greatest treasure was not gold. It was the King!',
        'One day a brave Rook rode up the road',
        'and stared straight at the enemy King.',
        'The guards shouted, "Check!"',
        'That means: watch out, your King is under attack!',
      ],
      hi: [
        'आइए दोस्तों, बहुत समय पहले भारत में 64 squares का एक राज्य था।',
        'उसका सबसे बड़ा ख़ज़ाना सोना नहीं था, बल्कि King था!',
        'एक दिन एक बहादुर Rook सड़क पर आगे बढ़ा',
        'और सीधे दुश्मन के King को घूरने लगा।',
        'पहरेदार चिल्लाए, "Check!"',
        'इसका मतलब है: सावधान, आपके King पर हमला हो रहा है!',
      ],
    },
  },
  checkmate: {
    lessonId: 'checkmate', film: 'checkmate', covers: ['mate-01', 'mate-02'],
    lines: {
      en: [
        'The enemy King hid in his castle, behind his own Pawns.',
        'He thought he was safe.',
        'Then my Rook raced along the back road. Watch!',
        'The King looked left, right and forward.',
        'His own Pawns blocked every path!',
        'Nobody could stop the Rook or capture it.',
        'This is called "checkmate" and checkmate wins the whole game!',
      ],
      hi: [
        'दुश्मन का King अपने किले में, अपने ही Pawns के पीछे छिप गया।',
        'उसे लगा कि वो सुरक्षित है।',
        'तभी मेरा Rook पीछे वाली सड़क पर दौड़ पड़ा। देखिए!',
        'King ने बाएँ देखा, दाएँ देखा, आगे देखा।',
        'उसके अपने ही Pawns ने हर रास्ता रोक रखा था!',
        'कोई Rook को रोक नहीं पाया, न ही उसे capture कर पाया।',
        'इसे कहते हैं "checkmate", और checkmate से पूरा game जीता जाता है!',
      ],
    },
  },
};

/** Film time for a voice time: each line's stretch of voice is mapped onto that line's scene. */
export function filmTimeFor(voiceT: number, cues: number[], voiceEnd: number, starts: number[], talkEnd: number): number {
  let i = 0;
  for (let j = 0; j < cues.length; j++) if (voiceT >= cues[j]) i = j;
  const v0 = cues[i], v1 = i + 1 < cues.length ? cues[i + 1] : voiceEnd;
  const f0 = starts[i], f1 = i + 1 < starts.length ? starts[i + 1] : talkEnd;
  const p = v1 > v0 ? Math.min(1, Math.max(0, (voiceT - v0) / (v1 - v0))) : 1;
  return f0 + (f1 - f0) * p;
}
