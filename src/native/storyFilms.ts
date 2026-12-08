/**
 * ChessMed Learn: story films (the lesson's teacher narrates, a short film plays, then the board).
 * The story uses the EXISTING voice clips of the steps it covers (no new recording): Check = check-01,
 * Checkmate = mate-01 then mate-02 (0.3 s gap), CPR = cpr-01 (Bear), Hanging = hang-01 (Fox), Saving = save-01 (Fox). English: public/audio/lessons/<id>.mp3,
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
  'cpr': {
    lessonId: 'cpr', film: 'cpr', covers: ['cpr-01'],
    lines: {
      en: [
        "Hello, friends! I'm Bear, the King's bodyguard.",
        "Remember the golden rule: when the King hears \"Check!\", we must save him at once.",
        "There are three ways, and I call them C-P-R.",
        "C is for Capture: take the piece that is attacking.",
        "Look, the enemy Queen came too close, and nobody protects her.",
        "My King captures her!",
      ],
      hi: [
        "Hello दोस्तों! मैं Bear हूँ, King का bodyguard।",
        "सुनहरा नियम याद है? जब King \"Check!\" सुने, तो उसे तुरंत बचाना है।",
        "इसके तीन तरीक़े हैं, और मैं इन्हें C-P-R कहता हूँ।",
        "C मतलब Capture: हमला करने वाले piece को capture कर लो।",
        "देखिए, दुश्मन की Queen बहुत पास आ गई, और उसे कोई नहीं बचा रहा।",
        "मेरा King उसे capture कर लेता है!",
      ],
    },
  },
  'hanging': {
    lessonId: 'hanging', film: 'hanging', covers: ['hang-01'],
    lines: {
      en: [
        "Hi, friends! I'm Fox, the cleverest animal in the kingdom.",
        "Let me tell you a secret: a piece that nobody protects is called a hanging piece.",
        "It's like a sweet left on the table.",
        "Anyone can take it for free!",
        "Watch me grab one.",
      ],
      hi: [
        "Hi दोस्तों! मैं Fox हूँ, राज्य का सबसे चालाक animal।",
        "आपको एक राज़ बताता हूँ: जिस piece को कोई नहीं बचा रहा, उसे hanging piece कहते हैं।",
        "वो टेबल पर छोड़ी हुई मिठाई जैसा है,",
        "कोई भी उसे मुफ़्त में ले सकता है!",
        "देखिए, मैं एक उठाता हूँ।",
      ],
    },
  },
  'saving-pieces': {
    lessonId: 'saving-pieces', film: 'saving-pieces', covers: ['save-01'],
    lines: {
      en: [
        "Hello again, friend! It's Fox.",
        "Last time you grabbed free pieces.",
        "Now let's make sure the enemy never grabs yours!",
        "When the enemy attacks one of your pieces and nobody protects it, save it:",
        "move it to a safe square, or bring a friend to protect it.",
        "Watch my Knight run to safety!",
      ],
      hi: [
        "Hello दोस्त, मैं Fox फिर से आ गया!",
        "पिछली बार आपने मुफ़्त pieces पकड़े थे।",
        "अब पक्का करते हैं कि दुश्मन कभी आपके pieces न ले पाए!",
        "जब दुश्मन आपके किसी piece पर हमला करे और उसे कोई न बचा रहा हो, तो उसे बचाइए:",
        "किसी सुरक्षित square पर ले जाइए, या किसी दोस्त piece से उसकी रक्षा करवाइए।",
        "देखिए, मेरा Knight सुरक्षित जगह भाग गया!",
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
