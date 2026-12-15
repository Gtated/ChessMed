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
  // Levels 3-5 (Dec 2026): each replaces step 1 of its lesson; cues come from the voice script (fallback clock until then).
  'value': {
    lessonId: 'value', film: 'value', covers: ['val-01'],
    lines: {
      en: [
        "Once upon a time, the pieces opened a market, and every piece got a price tag.",
        "A Pawn costs 1 coin.",
        "A Knight and a Bishop cost 3 coins each.",
        "A Rook costs 5, and the Queen costs 9!",
        "The King has no price tag, because if you lose him, you lose the game.",
        "This is called the value of the pieces.",
      ],
      hi: [
        "बहुत समय पहले, pieces ने एक बाज़ार लगाया, और हर piece पर क़ीमत का एक tag लगा।",
        "Pawn की क़ीमत 1 सिक्का।",
        "Knight और Bishop की 3-3 सिक्के।",
        "Rook की 5, और Queen की पूरे 9!",
        "King पर कोई tag नहीं, क्योंकि अगर वो गया, तो game ही गया।",
        "इसे कहते हैं pieces की value, यानी क़ीमत।",
      ],
    },
  },
  'castling': {
    lessonId: 'castling', film: 'castling', covers: ['cast-01'],
    lines: {
      en: [
        "Long ago, enemies attacked while the King stood alone in the middle of the field.",
        "His Rook ran to him: \"Quick, hide behind me!\"",
        "In one jump, the King reached a safe corner and the Rook stood guard beside him.",
        "This special move is called castling:",
        "the King moves two squares towards a Rook, and the Rook jumps over to stand next to him.",
        "You can castle only once in a game.",
      ],
      hi: [
        "बहुत समय पहले, King मैदान के बीच में अकेला खड़ा था, तभी दुश्मनों ने हमला कर दिया।",
        "उसका Rook दौड़कर आया और बोला, \"जल्दी, मेरे पीछे छिप जाइए!\"",
        "एक ही छलांग में King कोने के सुरक्षित घर में पहुँच गया, और Rook उसके बगल में पहरा देने लगा।",
        "इस ख़ास चाल को castling कहते हैं:",
        "King अपने Rook की तरफ़ दो squares चलता है, और Rook उछलकर उसके बगल में आ जाता है।",
        "पूरे game में castling सिर्फ़ एक बार होती है।",
      ],
    },
  },
  'castling-rules': {
    lessonId: 'castling-rules', film: 'castling-rules', covers: ['crule-01'],
    lines: {
      en: [
        "The King loved castling.",
        "But wise old Rook said, \"Wait, my King! Castling has four rules.",
        "The road between us must be empty.",
        "You can't castle while you are in check.",
        "You can't pass through, or land on, a square an enemy is watching.",
        "And we can castle only if neither of us has moved before.\"",
        "Let's learn each rule!",
      ],
      hi: [
        "King को castling बहुत पसंद थी।",
        "पर समझदार बूढ़े Rook ने कहा, \"रुकिए, महाराज! Castling के चार नियम हैं।",
        "हमारे बीच का रास्ता खाली होना चाहिए।",
        "Check में रहते हुए castling नहीं होती।",
        "जिस square पर दुश्मन की नज़र हो, King न वहाँ से गुज़र सकता है, न वहाँ पहुँच सकता है।",
        "और castling तभी होती है जब हम दोनों में से कोई पहले न चला हो।\"",
        "चलिए, हर नियम सीखते हैं!",
      ],
    },
  },
  'promotion': {
    lessonId: 'promotion', film: 'promotion', covers: ['prom-01'],
    lines: {
      en: [
        "Once upon a time, there was a small Pawn.",
        "Everyone laughed: \"You can only walk one step at a time!\"",
        "But the Pawn kept marching forward, step by step, all the way to the last row of the board.",
        "And there, magic happened: he became a Queen!",
        "This is called promotion.",
        "When a Pawn reaches the last row, it turns into a Queen, a Rook, a Bishop or a Knight.",
        "Most of the time, choose the Queen!",
      ],
      hi: [
        "बहुत समय पहले एक छोटा सा Pawn था।",
        "सब उस पर हँसते थे: \"तुम तो एक बार में बस एक कदम चलते हो!\"",
        "पर Pawn कदम-कदम आगे बढ़ता रहा, और board की आख़िरी लाइन तक पहुँच गया।",
        "और वहाँ जादू हुआ: वो Queen बन गया!",
        "इसे promotion कहते हैं।",
        "जब Pawn आख़िरी लाइन पर पहुँचता है, तो वो Queen, Rook, Bishop या Knight बन जाता है।",
        "ज़्यादातर बार Queen ही चुनिए!",
      ],
    },
  },
  'stalemate': {
    lessonId: 'stalemate', film: 'stalemate', covers: ['stl-01'],
    lines: {
      en: [
        "Detective Fox was watching a game.",
        "White had a big Queen and was about to win.",
        "But White made a careless move.",
        "Now the Black King was not in check, yet he had no safe square to go to, and no other Black piece could move.",
        "The game stopped right there! This is called stalemate.",
        "A stalemate is a draw, so nobody wins, and White threw the win away.",
        "Case solved: when you are winning, watch out for stalemate!",
      ],
      hi: [
        "Detective Fox एक game देख रहे थे।",
        "White के पास बड़ी Queen थी, और वो जीतने ही वाला था।",
        "पर White ने एक लापरवाह चाल चल दी।",
        "अब Black का King check में नहीं था, फिर भी उसके पास जाने के लिए कोई सुरक्षित square नहीं था, और Black का कोई दूसरा piece भी चल नहीं सकता था।",
        "Game वहीं रुक गया! इसे stalemate कहते हैं।",
        "Stalemate यानी draw, कोई नहीं जीतता, और White की जीत हाथ से निकल गई।",
        "केस हल: जब आप जीत रहे हों, stalemate से सावधान रहिए!",
      ],
    },
  },
  'draws': {
    lessonId: 'draws', film: 'draws', covers: ['draw-01'],
    lines: {
      en: [
        "Two Kings fought all day long, but neither could win.",
        "So they shook hands and called it a draw.",
        "A draw means nobody wins.",
        "It can happen in five ways: stalemate;",
        "not enough pieces left to checkmate;",
        "the same position three times;",
        "fifty moves with no capture and no Pawn move;",
        "or when both players agree.",
      ],
      hi: [
        "दो King पूरे दिन लड़ते रहे, पर कोई भी जीत नहीं पाया।",
        "तो उन्होंने हाथ मिलाया और game को draw मान लिया।",
        "Draw का मतलब है कोई नहीं जीता।",
        "Draw पाँच तरह से हो सकता है: stalemate;",
        "checkmate के लिए pieces कम पड़ जाएँ;",
        "एक ही position तीन बार आ जाए;",
        "50 चालों तक न कोई capture हो, न कोई Pawn चले;",
        "या दोनों players मान जाएँ।",
      ],
    },
  },
  // Level 5: Mate in one (Lion), "The Lion's One Jump".
  'mate-in-one': {
    lessonId: 'mate-in-one', film: 'mate', covers: ['m1-01'],
    lines: {
      en: [
        "Long ago, a Lion cub played tag with his friends.",
        "He ran and ran, but they always slipped away.",
        "The old Lion King laughed: \"A smart player doesn't run around. He waits for the one jump that catches them!\"",
        "In chess, a checkmate in a single move is called mate in one.",
        "Before you jump, ask three things:",
        "Which checks can I give?",
        "Can the King run away?",
        "Can anyone block me or capture my piece?",
      ],
      hi: [
        "बहुत समय पहले, एक नन्हा शेर अपने दोस्तों के साथ पकड़म-पकड़ाई खेल रहा था।",
        "वो भागता रहा, भागता रहा, पर दोस्त हर बार फिसलकर निकल जाते।",
        "बूढ़े शेर राजा ने हँसकर कहा, \"समझदार खिलाड़ी इधर-उधर नहीं भागता। वो बस उस एक छलांग का इंतज़ार करता है, जो सबको पकड़ ले!\"",
        "Chess में, एक ही चाल में दिया गया checkmate, mate in one कहलाता है।",
        "छलांग लगाने से पहले तीन बातें पूछिए:",
        "मैं कौन-कौन से check दे सकता हूँ?",
        "क्या King भाग सकता है?",
        "क्या कोई बीच में आकर रोक सकता है, या मेरा piece capture कर सकता है?",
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
