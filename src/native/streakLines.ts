/**
 * The Lion's lines for the daily streak celebration (StreakCelebration.tsx). Number-free, so they can be pre-recorded.
 * Spread into allLessonClips() (lessonData.ts) and HINDI_LESSON_LINES (hindiLessons.ts), so the lesson voice script
 * records them as /audio/lessons/<id>.mp3 and /audio/hi/lessons/<id>.mp3. No clip yet = bubble text only.
 * Plain data, no imports: the voice script loads this file with plain Node.
 */
export const STREAK_LINES: { id: string; text: string }[] = [
  { id: 'streak-day', text: 'Roar! You kept your streak going!' },
  { id: 'streak-first', text: 'Your streak starts today. See you tomorrow!' },
  { id: 'streak-freeze', text: 'Brrr! The freeze saved your streak!' },
  { id: 'streak-7', text: 'A whole week! You are the King of streaks!' },
  { id: 'streak-14', text: 'Two weeks! You are way too cool!' },
  { id: 'streak-21', text: 'Three weeks! Fireworks, just for you!' },
  { id: 'streak-28', text: 'Four weeks! You are a streak legend!' },
];

export const HINDI_STREAK_LINES: Record<string, string> = {
  'streak-day': 'वाह! आपकी streak जारी है!',
  'streak-first': 'आपकी streak आज से शुरू हुई। कल फिर मिलते हैं!',
  'streak-freeze': 'ब्र्र्र! Freeze ने आपकी streak बचा ली!',
  'streak-7': 'पूरा एक हफ़्ता! आप streak के King हैं!',
  'streak-14': 'दो हफ़्ते! आप तो बहुत cool हैं!',
  'streak-21': 'तीन हफ़्ते! ये आतिशबाज़ी सिर्फ़ आपके लिए!',
  'streak-28': 'चार हफ़्ते! आप streak के legend हैं!',
};
