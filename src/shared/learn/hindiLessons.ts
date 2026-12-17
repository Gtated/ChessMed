/**
 * ChessMed Learn: Hindi versions of Lion's lesson lines (Check, Checkmate). Same ids as allLessonClips() in lessonData.ts:
 * a step id for its line, "<step id>-h1" for its first hint, the two "done" lines and Lion's feedback lines.
 * Polite "aap" form; chess and app words stay in English (King, Queen, Rook, check, checkmate, capture, piece, square...).
 * Clips: public/audio/hi/lessons/<id>.mp3, made by generate-lesson-voices.mjs --hi (list: hindiLessonClips.json).
 * The text doubles as the speech bubble when the animals speak Hindi. Same ElevenLabs Lion voice as English.
 */
import { NEW_HINDI_BUTTONS, NEW_HINDI_LESSON_LINES } from './lessonsL3to5.ts'; // .ts: the voice script imports these files with plain Node
import { MATE1_HINDI_LESSON_LINES } from './lessonMateInOne.ts'; // .ts: the voice script imports these files with plain Node
import { L67_HINDI_BUTTONS, L67_HINDI_LESSON_LINES } from './lessonsL6to7.ts'; // .ts: the voice script imports these files with plain Node
import { HINDI_STREAK_LINES } from '../voice/streakLines.ts';

export const HINDI_LESSON_LINES: Record<string, string> = {
  // ---- Check ----
  'check-01': 'आइए दोस्तों, बहुत समय पहले भारत में 64 squares का एक राज्य था। उसका सबसे बड़ा ख़ज़ाना सोना नहीं था, बल्कि King था! एक दिन एक बहादुर Rook सड़क पर आगे बढ़ा और सीधे दुश्मन के King को घूरने लगा। पहरेदार चिल्लाए, "Check!" इसका मतलब है: सावधान, आपके King पर हमला हो रहा है!',
  'check-02': 'फिर आई ताक़तवर Queen। वो सीधे रास्तों पर भी चलती है और तिरछे रास्तों पर भी, और बहुत दूर तक जाती है। क्या आप उससे check दिलवा सकते हैं?',
  'check-02-h1': 'Queen, Rook और Bishop दोनों की तरह चलती है। ऐसी लाइन ढूँढिए जो King तक पहुँचे।',
  'check-03': 'अब राज्य का सुनहरा नियम याद रखिए। जब आपका King "Check!" सुने, तो उसे तुरंत बचाइए। उससे पहले कुछ और नहीं। Check को कभी अनदेखा मत कीजिए!',
  'check-04': 'अब आप सेनापति हैं! अपने Rook को भेजिए और दुश्मन के King को check दीजिए।',
  'check-04-h1': 'Rook सीधी लाइन में चलता है। कौन सी लाइन King तक जाती है?',
  'check-05': 'आपका Bishop सिर्फ़ तिरछे रास्तों पर चलता है। क्या आप उससे check दिलवा सकते हैं?',
  'check-05-h1': 'Bishop तिरछा चलता है। ऐसी तिरछी लाइन ढूँढिए जो King को छूती हो।',
  'check-06': 'अब बारी है आपके चालाक Knight की! कूदिए और check दीजिए।',
  'check-06-h1': 'Knight L की तरह कूदता है: एक तरफ़ दो squares, फिर बगल में एक।',
  'check-07': 'एक पहरेदार को आपकी मदद चाहिए। क्या अभी Black का King ख़तरे में है? Yes या No?',
  'check-07-h1': 'Rook की लाइन को board पर ऊपर तक देखिए। क्या बीच में कुछ है?',
  'check-08': 'हम्म, एक छोटा Pawn सड़क के बीच में खड़ा है। क्या King अब भी check में है?',
  'check-08-h1': 'ध्यान से देखिए। क्या Rook और King के बीच कोई खड़ा है?',
  'check-09': 'Bishop दूर से नज़र रखे हुए है। क्या ये check है?',
  'check-09-h1': 'Bishop की तिरछी लाइन को King की तरफ़ देखिए।',
  'check-10': 'कोई King पर हमला कर रहा है, पर कौन? हमला करने वाले piece को ढूँढिए और उसे दबाइए!',
  'check-10-h1': 'सिर्फ़ एक piece King तक पहुँच सकता है। Knight की L वाली छलांग याद कीजिए।',
  'check-11': 'Scouts chessfield पर हुई एक असली लड़ाई की ख़बर लाए हैं! ऐसी चाल ढूँढिए जो check दे।',
  'check-11-h1': 'आपका Rook row या column में check देता है। ऐसी लाइन ढूँढिए जो King तक पहुँचे।',
  'check-12': 'Lion का challenge! इस लड़ाई में तीन अलग-अलग Pieces check दे सकते हैं। तीनों को ढूँढिए और Royal Guard बन जाइए!',
  'check-12-h1': 'अपने Pawns को मत भूलिए! वो भी check दे सकते हैं।',
  'check-done': 'वाह! आपने check सीख लिया। पूरा राज्य आप पर गर्व कर रहा है!',

  // ---- Checkmate ----
  'mate-01': 'दुश्मन का King अपने किले में, अपने ही Pawns के पीछे छिप गया। उसे लगा कि वो सुरक्षित है। तभी मेरा Rook पीछे वाली सड़क पर दौड़ पड़ा। देखिए!',
  'mate-02': 'King ने बाएँ देखा, दाएँ देखा, आगे देखा। उसके अपने ही Pawns ने हर रास्ता रोक रखा था! कोई Rook को रोक नहीं पाया, न ही उसे capture कर पाया। इसे कहते हैं "checkmate", और checkmate से पूरा game जीता जाता है!',
  'mate-03': 'Queen और उसका King पक्के दोस्त हैं। जब Queen दुश्मन के King के ठीक पास जाती है, तो उसका अपना King उसकी रक्षा करता है। क्या आप checkmate ढूँढ सकते हैं?',
  'mate-03-h1': 'Queen को दुश्मन के King के पास रखिए जहाँ आपका King उसे बचाए, या आख़िरी row पर हमला कीजिए।',
  'mate-04': 'ध्यान से देखिए, एक Pawn अपनी जगह से हिल गया है। अब ये check है या checkmate?',
  'mate-04-h1': 'King के बगल वाले square को देखिए। क्या वो खाली और सुरक्षित है?',
  'mate-05': 'Queen बिल्कुल King के पास है। पर क्या कोई उसकी रक्षा कर रहा है? Check या checkmate?',
  'mate-05-h1': 'क्या King, Queen को capture कर सकता है? क्या कोई उसे बचा रहा है?',
  'mate-08': 'Queen और उसका King तैयार हैं। Checkmate करके game जीतिए!',
  'mate-08-h1': 'आपका King पहले से दुश्मन के King के सामने वाले squares को रोके हुए है। अब अपनी Queen से सबसे ऊपर वाली row पर हमला कीजिए।',
  'mate-09': 'दो Rooks मिलकर काम कर रहे हैं, सीढ़ी की तरह। एक Rook एक row को रोके हुए है। दूसरे से जीत जाइए!',
  'mate-09-h1': 'King सबसे ऊपर वाली row में फँसा है। उस row पर एक Rook लाइए।',
  'mate-10': 'दूत chessfield पर हुई एक असली लड़ाई से puzzle लाए हैं! Black का King board के किनारे पर फँसा है। वो चाल ढूँढिए जो लड़ाई ख़त्म कर दे!',
  'mate-10-h1': 'Black का King board के किनारे पर है। कौन सा capture ऐसा check देगा जिससे बचने का कोई रास्ता न हो?',
  'mate-11': 'Lion का आख़िरी challenge! ये असली checkmate puzzle हल कीजिए और बन जाइए Lion-hearted champion!',
  'mate-11-h1': 'Queen को लंबी सीधी और तिरछी लाइनें पसंद हैं। वो कहाँ से ऐसा check दे सकती है जिससे बचने का रास्ता न हो?',
  'mate-done': 'आपने कर दिखाया! अब आप King को checkmate कर सकते हैं। Roar! आप सच्चे Lion-hearted champion हैं!',

  // ---- Lion's feedback lines ----
  'lion-correct-1': 'Roar! बहुत बढ़िया!',
  'lion-correct-2': 'बिल्कुल सही, बहादुर!',
  'lion-correct-3': 'शानदार चाल!',
  'lion-hint2': 'Board को देखिए। मैंने आपके लिए squares चमका दिए हैं।',
  'lion-show': 'चलिए, मैं दिखाता हूँ। ध्यान से देखिए, अगला आप ज़रूर कर लेंगे!',
  'lion-found-one': 'हाँ! अब एक और ढूँढिए।',
  // ---- Defending check (CPR), taught by Bear (draft for review) ----
  'cpr-01': 'Hello दोस्तों! मैं Bear हूँ, King का bodyguard। सुनहरा नियम याद है? जब King "Check!" सुने, तो उसे तुरंत बचाना है। इसके तीन तरीक़े हैं, और मैं इन्हें C-P-R कहता हूँ। C मतलब Capture: हमला करने वाले piece को capture कर लो। देखिए, दुश्मन की Queen बहुत पास आ गई, और उसे कोई नहीं बचा रहा। मेरा King उसे capture कर लेता है!',
  'cpr-02': 'अब आपकी बारी! दुश्मन की Queen आपके King के ठीक बगल से check दे रही है। अपनी Queen से उसे capture कीजिए!',
  'cpr-02-h1': 'आपकी Queen दुश्मन की Queen तक पहुँच सकती है। second rank में देखिए।',
  'cpr-03': 'P मतलब Protect। अपने किसी piece को बीच में ढाल की तरह रख दीजिए, ताकि हमला King तक न पहुँचे। देखिए, मेरा Rook सामने कूद गया!',
  'cpr-04': 'अब आप King को बचाइए। अपने Rook को Queen के रास्ते में रख दीजिए!',
  'cpr-04-h1': 'Queen row में हमला कर रही है। Queen और आपके King के बीच का कौन सा square आपका Rook पकड़ सकता है?',
  'cpr-05': 'R मतलब Run। जब हमला करने वाले को न capture कर सकें, न रोक सकें, तो King किसी सुरक्षित square पर चला जाता है। देखिए!',
  'cpr-06': 'आपके King को भागना होगा! एक Pawn check दे रहा है। कोई सुरक्षित square ढूँढिए।',
  'cpr-06-h1': 'उस Pawn को दुश्मन का King बचा रहा है, इसलिए आप उसे capture नहीं कर सकते। ऐसे square पर जाइए जिस पर कोई हमला न कर रहा हो।',
  'cpr-07': 'दुश्मन की Queen आपके King के ठीक बगल में है। उसे कौन सा तरीक़ा बचाएगा?',
  'cpr-07-h1': 'क्या कोई Queen की रक्षा कर रहा है?',
  'cpr-08': 'दुश्मन का Rook आपकी आख़िरी rank पर है। इस बार King को कौन सा तरीक़ा बचाएगा?',
  'cpr-08-h1': 'King अपने Pawns के पीछे फँसा है, और Rook को कोई capture नहीं कर सकता। क्या कोई piece बीच में आ सकता है?',
  'cpr-09': 'Scouts chessfield से एक असली लड़ाई लाए हैं! दुश्मन की Queen check दे रही है। अपने King को बचाने का सबसे अच्छा तरीक़ा ढूँढिए।',
  'cpr-09-h1': 'भागना भी चलेगा, पर आपका एक piece Queen को capture कर सकता है। याद कीजिए Knight कैसे कूदता है!',
  'cpr-10': 'इस बार आप Black की सेना चला रहे हैं, और आपका King check में है! उसे बचाने का सबसे अच्छा तरीक़ा ढूँढिए।',
  'cpr-10-h1': 'आपका King मुश्किल से कहीं भाग सकता है। अपनी Queen को रास्ते में रखिए, ऐसे square पर जहाँ आपका King उसे बचाए, और बदले में check दीजिए!',
  'cpr-11': 'Bear का challenge! यहाँ तीनों तरीक़े काम करते हैं: Capture, Protect और Run। तीनों ढूँढिए और Royal Bodyguard बन जाइए!',
  'cpr-11-h1': 'आपका Pawn capture कर सकता है, वही Pawn बीच में आ सकता है, और King के पास एक सुरक्षित square है।',
  'cpr-done': 'शानदार! अब आप C-P-R जानते हैं: Capture, Protect, Run। आपके साथ आपका King हमेशा सुरक्षित रहेगा!',
  'bear-correct-1': 'बहुत बढ़िया, दोस्त!',
  'bear-correct-2': 'यही तरीक़ा है! King सुरक्षित है।',
  'bear-correct-3': 'शाबाश!',
  'bear-hint2': 'Board को देखिए। मैंने आपके लिए squares चमका दिए हैं।',
  'bear-show': 'चलिए, मैं दिखाता हूँ। ध्यान से देखिए, अगला आप ज़रूर कर लेंगे!',
  'bear-found-one': 'हाँ! अब दूसरा तरीक़ा ढूँढिए।',
  // ---- Hanging pieces, taught by Fox ----
  'hang-01': 'Hi दोस्तों! मैं Fox हूँ, राज्य का सबसे चालाक animal। आपको एक राज़ बताता हूँ: जिस piece को कोई नहीं बचा रहा, उसे hanging piece कहते हैं। वो टेबल पर छोड़ी हुई मिठाई जैसा है, कोई भी उसे मुफ़्त में ले सकता है! देखिए, मैं एक उठाता हूँ।',
  'hang-02': 'अब आपकी बारी! दुश्मन का एक piece hanging है, उसे कोई नहीं बचा रहा। उसे मुफ़्त में capture कीजिए!',
  'hang-02-h1': 'Black के Bishop को देखिए। उसे कोई नहीं बचा रहा। आपका कौन सा piece कूदकर उस तक पहुँच सकता है?',
  'hang-03': 'एक मुफ़्त piece आपका इंतज़ार कर रहा है। क्या आप उसे ढूँढकर capture कर सकते हैं?',
  'hang-03-h1': 'एक Rook आपके Pawn के ठीक बगल में खड़ा है। याद रखिए, Pawn तिरछा capture करता है!',
  'hang-04': 'ध्यान से देखिए। दुश्मन का कौन सा piece hanging है? उस पर tap कीजिए!',
  'hang-04-h1': 'White का वो piece ढूँढिए जिस पर आपके pieces हमला कर रहे हैं, और जिसे कोई नहीं बचा रहा।',
  'hang-05': 'अब तेज़ नज़र चाहिए! दुश्मन का वो piece tap कीजिए जिसे कोई नहीं बचा रहा।',
  'hang-05-h1': 'White के हर piece को देखिए। क्या उस पर हमला है? क्या कोई उसे बचा रहा है?',
  'hang-06': 'Scouts chessfield से एक असली लड़ाई लाए हैं! दुश्मन ने एक piece hanging छोड़ दिया है। उसे ढूँढिए और capture कीजिए!',
  'hang-06-h1': 'Black का एक Bishop अकेला है। आपका Knight check देते हुए उसे capture कर सकता है!',
  'hang-07': 'एक और असली लड़ाई! इस board पर कहीं एक piece आपका इंतज़ार कर रहा है। उसे ढूँढिए और capture कीजिए!',
  'hang-07-h1': 'बीच वाले White Bishop को देखिए। उसे कौन बचा रहा है? आपका Knight check देते हुए उसे capture कर सकता है!',
  'hang-08': 'Fox का challenge! ये लड़ाई चालों से भरी है। hanging piece ढूँढिए और उसे जीत लीजिए, फिर आप भी Fox जितने चालाक बन जाएँगे!',
  'hang-08-h1': 'f-file पर देखिए। Black के किस piece को बचाने वाला कोई दोस्त नहीं है?',
  'hang-done': 'शाबाश, Smart दोस्त! मेरा राज़ याद रखिए: हमेशा hanging pieces ढूँढिए, मुफ़्त वाले ले लीजिए, और अपने pieces को कभी अकेला मत छोड़िए!',
  'fox-correct-1': 'चालाक चाल!',
  'fox-correct-2': 'तेज़ नज़र! बहुत बढ़िया।',
  'fox-correct-3': 'ये हुई ना चालाक दोस्त वाली बात!',
  'fox-hint2': 'Board को देखिए। मैंने आपके लिए squares चमका दिए हैं।',
  'fox-show': 'चलिए, मैं आपको एक छोटी सी चाल दिखाता हूँ। ध्यान से देखिए!',
  'fox-found-one': 'हाँ! अब एक और ढूँढिए।',
  // ---- Saving the pieces, taught by Fox ----
  'save-01': 'Hello दोस्त, मैं Fox फिर से आ गया! पिछली बार आपने मुफ़्त pieces पकड़े थे। अब पक्का करते हैं कि दुश्मन कभी आपके pieces न ले पाए! जब दुश्मन आपके किसी piece पर हमला करे और उसे कोई न बचा रहा हो, तो उसे बचाइए: किसी सुरक्षित square पर ले जाइए, या किसी दोस्त piece से उसकी रक्षा करवाइए। देखिए, मेरा Knight सुरक्षित जगह भाग गया!',
  'save-02': 'अरे! आपके एक piece पर हमला हो रहा है, और उसे कोई नहीं बचा रहा। उसे किसी सुरक्षित square पर ले जाइए!',
  'save-02-h1': 'Rook file पर आपके Knight पर हमला कर रहा है। ऐसे square पर कूदिए जहाँ Rook न पहुँच सके।',
  'save-03': 'अब दूसरा तरीक़ा। अगर आपका piece भाग नहीं सकता, या भागना नहीं चाहता, तो किसी दोस्त piece को उसकी रक्षा के लिए बुलाइए। देखिए, मेरा Knight कूदकर Rook की रक्षा करने आ गया!',
  'save-04': 'आपका piece फिर से ख़तरे में है। इस बार उसे किसी दूसरे piece से बचाइए!',
  'save-04-h1': 'आपके Knight के पास भागने के लिए कोई सुरक्षित square नहीं है। क्या आपका Pawn या King उसकी रक्षा कर सकता है?',
  'save-05': 'अपने pieces को देखिए। कौन सा ख़तरे में है? उस पर tap कीजिए!',
  'save-05-h1': 'अपना वो piece ढूँढिए जिस पर दुश्मन हमला कर रहा है, और जिसे कोई नहीं बचा रहा।',
  'save-06': 'तेज़ नज़र! अपना वो piece tap कीजिए जो ख़तरे में है।',
  'save-06-h1': 'दुश्मन का Rook आपके किस piece पर हमला कर रहा है?',
  'save-07': 'एक Pawn आपके Knight पर हमला कर रहा है। उसे बचाइए!',
  'save-07-h1': 'Pawn तिरछा हमला करता है। अपने Knight को ऐसे square पर ले जाइए जिस पर कोई हमला न कर रहा हो।',
  'save-08': 'Scouts chessfield से एक असली लड़ाई लाए हैं! आपका एक piece ख़तरे में है। उसे बचाने का सबसे अच्छा तरीक़ा ढूँढिए!',
  'save-08-h1': 'आपके Rook पर Queen हमला कर रही है। भागने के बजाय, अपने Knight से check देते हुए उसकी रक्षा कीजिए!',
  'save-09': 'Fox का challenge! आपका Rook ख़तरे में है, और ये लड़ाई चालों से भरी है। उसे चालाकी से बचाइए!',
  'save-09-h1': 'आपके Rook पर Queen हमला कर रही है। क्या आपकी अपनी Queen check देते हुए उसी समय Rook की रक्षा कर सकती है?',
  'save-done': 'शानदार! अब आपके pieces आपके साथ सुरक्षित हैं। किसी सुरक्षित square पर भागिए, या किसी दोस्त piece से उनकी रक्षा करवाइए। आप Fox जितने चालाक हैं!',
  // Levels 3-5 (lessonsL3to5.ts)
  ...NEW_HINDI_LESSON_LINES,
  // Level 5: Mate in one (lessonMateInOne.ts)
  ...MATE1_HINDI_LESSON_LINES,
  // Levels 6-7: tactics (lessonsL6to7.ts)
  ...L67_HINDI_LESSON_LINES,
  // Daily streak celebration (streakLines.ts)
  ...HINDI_STREAK_LINES,
};

/** Hindi labels for quiz buttons (unknown labels stay English: chess moves like "Qxe1" need no entry). */
export const HINDI_BUTTONS: Record<string, string> = { ...L67_HINDI_BUTTONS, ...NEW_HINDI_BUTTONS };

/** A quiz button's label in the voice language. */
export const buttonLabel = (opt: string, hindi: boolean): string => (hindi && HINDI_BUTTONS[opt]) || opt;
