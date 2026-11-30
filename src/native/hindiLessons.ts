/**
 * ChessMed Learn: Hindi versions of Lion's lesson lines (Check, Checkmate). Same ids as allLessonClips() in lessonData.ts:
 * a step id for its line, "<step id>-h1" for its first hint, the two "done" lines and Lion's feedback lines.
 * Polite "aap" form; chess and app words stay in English (King, Queen, Rook, check, checkmate, capture, piece, square...).
 * Clips: public/audio/hi/lessons/<id>.mp3, made by generate-lesson-voices.mjs --hi (list: hindiLessonClips.json).
 * The text doubles as the speech bubble when the animals speak Hindi. Same ElevenLabs Lion voice as English.
 */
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
  'check-done': 'वाह! आपने check सीख लिया। पूरा राज्य आप पर गर्व कर रहा है। अब हम checkmate सीखेंगे!',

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
  'mate-done': 'आपने कर दिखाया! अब आप King को checkmate कर सकते हैं। दहाड़! आप सच्चे Lion-hearted champion हैं!',

  // ---- Lion's feedback lines ----
  'lion-correct-1': 'दहाड़! बहुत बढ़िया!',
  'lion-correct-2': 'बिल्कुल सही, बहादुर!',
  'lion-correct-3': 'शानदार चाल!',
  'lion-hint2': 'Board को देखिए। मैंने आपके लिए squares चमका दिए हैं।',
  'lion-show': 'चलिए, मैं दिखाता हूँ। ध्यान से देखिए, अगला आप ज़रूर कर लेंगे!',
  'lion-found-one': 'हाँ! अब एक और ढूँढिए।',
};
