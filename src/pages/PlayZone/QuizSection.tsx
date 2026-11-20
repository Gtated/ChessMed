import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import SEO from '../../components/SEO';
import { 
  getDailyQuizForDate, 
  checkQuizAttemptToday, 
  submitQuizAnswer, 
  isSameDay 
} from '../../lib/chessFirebase';
import { QuizQuestion, QuizAttempt } from '../../types/chessPlay';
import { SEED_QUIZZES } from '../../data/seedData';
import { 
  ArrowLeft, 
  Sparkles, 
  CheckCircle, 
  XCircle, 
  Trophy, 
  Flame, 
  Hourglass, 
  Award, 
  Brain, 
  Loader2 
} from 'lucide-react';

export default function QuizSection() {
  const { user, userProfile, refreshProfile } = usePlayAuth();
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState<QuizQuestion | null>(null);
  const [loading, setLoading] = useState(true);
  const [alreadyAttempted, setAlreadyAttempted] = useState<QuizAttempt | null>(null);
  
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isAnswersCorrect, setIsAnswersCorrect] = useState(false);
  
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [errorHeader, setErrorHeader] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      navigate('/play-zone');
      return;
    }

    const loadDailyQuizInfo = async () => {
      setLoading(true);
      try {
        const todayStr = new Date().toISOString().split('T')[0];
        let fetchedQuiz = await getDailyQuizForDate(todayStr);
        
        // Dynamic seed fallback if no live database quizzes are designed yet
        if (!fetchedQuiz) {
          const dayVal = new Date().getDate();
          const seedIdx = dayVal % SEED_QUIZZES.length;
          const targetSeed = SEED_QUIZZES[seedIdx];
          
          fetchedQuiz = {
            id: `seed_quiz_${seedIdx}`,
            ...targetSeed,
            date: todayStr
          };
        }

        setQuiz(fetchedQuiz);

        // Fetch user attempt for this quiz
        const attempt = await checkQuizAttemptToday(user.uid, fetchedQuiz.id);
        if (attempt) {
          setAlreadyAttempted(attempt);
          setSelectedOption(attempt.isCorrect ? fetchedQuiz.correctAnswerIndex : (fetchedQuiz.correctAnswerIndex + 1) % fetchedQuiz.options.length); // mock visually
          setHasSubmitted(true);
          setIsAnswersCorrect(attempt.isCorrect);
        }
      } catch (err) {
        console.error("Error setting up daily quiz interface:", err);
        setErrorHeader("Could not connect to database.");
      } finally {
        setLoading(false);
      }
    };

    loadDailyQuizInfo();
  }, [user, navigate]);

  const handleAnswerSubmit = async () => {
    if (selectedOption === null || hasSubmitted || !quiz || !user || !userProfile) return;
    
    setSubmittingAnswer(true);
    setErrorHeader(null);
    const correctVal = selectedOption === quiz.correctAnswerIndex;
    try {
      const response = await submitQuizAnswer(user.uid, userProfile, quiz, correctVal);
      setIsAnswersCorrect(correctVal);
      setHasSubmitted(true);
      setErrorHeader(null);
      
      // Update global context profile so streaks reflect instantly on home dashboard
      await refreshProfile().catch(() => {});
    } catch (e) {
      console.warn("Quiz submission caught locally:", e);
      setIsAnswersCorrect(correctVal);
      setHasSubmitted(true);
      setErrorHeader(null);
      try {
        localStorage.setItem(`offline_quiz_solved_${user.uid}_${quiz.id}`, 'true');
        localStorage.setItem(`chessmed_quiz_attempt_${user.uid}_${quiz.id}`, 'true');
      } catch {}
    } finally {
      setSubmittingAnswer(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="w-10 h-10 animate-spin text-green-400 mx-auto" />
          <p className="text-xs uppercase font-black text-slate-500 tracking-wider">Syncing Arena Quiz Data...</p>
        </div>
      </div>
    );
  }

  const categoryLabels: Record<string, string> = {
    trivia: 'Chess Trivia',
    opening: 'Opening Identification',
    player: 'Famous Players',
    history: 'Chess History',
    champion: 'World Champions'
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white pt-32 pb-24 relative overflow-hidden">
      <SEO
        title="Daily Tactical Chess Quiz | Earn XP & Medals | ChessMed"
        description="Challenge yourself with today's daily chess quiz. Solve interactive openings, history, and tactics questions to earn XP and level up your chess ranking."
        keywords="daily chess quiz, chess quiz today, test chess knowledge, chess tactics test online"
        canonical="/play-zone/quiz"
      />
      {/* Decorative Blur */}
      <div className="absolute top-[30%] right-[-10%] w-[500px] h-[500px] bg-green-500/5 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 relative z-10">
        
        {/* Navigation */}
        <Link 
          to="/play-zone"
          className="inline-flex items-center gap-2 text-xs font-black uppercase text-slate-500 hover:text-white tracking-widest mb-10 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to reward hub
        </Link>

        {errorHeader && (
          <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs font-bold text-red-400 text-center">
            {errorHeader}
          </div>
        )}

        {quiz && (
          <div className="space-y-8">
            
            {/* Header info */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
              <div>
                <span className="px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-[10px] font-black uppercase tracking-widest text-slate-400">
                  {categoryLabels[quiz.type] || 'Daily Quiz'}
                </span>
                <h1 className="text-3xl font-display font-black uppercase italic tracking-tight mt-3">
                  DAILY CHESS <span className="text-brand-accent italic">QUESTION</span>
                </h1>
              </div>

              {alreadyAttempted && (
                <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider text-slate-400 shrink-0">
                  <CheckCircle className="w-4 h-4 text-green-400" />
                  Attempt Saved Today
                </div>
              )}
            </div>

            {/* Economy details */}
            <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-wrap items-center justify-between text-xs font-black uppercase tracking-wider gap-3">
              <span className="text-amber-400">🎟️ Entry Fee: 100 XP</span>
              <span className="text-green-400">🏆 Correct Answer: +150 XP</span>
              <span className="text-slate-400">❌ Incorrect: -100 XP (Entry Fee Lost)</span>
            </div>

            {userProfile && userProfile.points < 100 && !alreadyAttempted && (
              <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                <div className="text-rose-300 font-medium">
                  <strong className="text-rose-400 font-black uppercase">Low XP Warning:</strong> You have {userProfile.points} XP (Need 100 XP to play). Jump into the Free Chess Basics Academy to practice and earn XP back!
                </div>
                <Link
                  to="/play-zone/basics"
                  className="px-4 py-2 rounded-xl bg-green-500 hover:bg-green-400 text-slate-950 font-black uppercase tracking-wider text-xs whitespace-nowrap shadow-md"
                >
                  Play Free Game (+40 XP)
                </Link>
              </div>
            )}

            {/* Question Card */}
            <div className="glass-card p-10 border-slate-800 rounded-3xl bg-slate-900/40 space-y-8">
              
              {/* Question Text */}
              <div className="space-y-2">
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Question Segment</span>
                <p className="text-xl sm:text-2xl font-black leading-snug text-white">
                  {quiz.question}
                </p>
              </div>

              {/* Options lists */}
              <div className="grid gap-4">
                {quiz.options.map((option, idx) => {
                  const isSelected = selectedOption === idx;
                  const isCorrectAnswer = idx === quiz.correctAnswerIndex;
                  
                  // Visual responses colors
                  let optionStyle = 'border-slate-800 bg-slate-950/40 hover:border-slate-700';
                  if (isSelected && !hasSubmitted) {
                    optionStyle = 'border-green-500/40 bg-green-500/5 text-green-400';
                  } else if (hasSubmitted) {
                    if (isCorrectAnswer) {
                      optionStyle = 'border-green-500 bg-green-500/10 text-green-400';
                    } else if (isSelected) {
                      optionStyle = 'border-red-500 bg-red-500/10 text-red-500';
                    } else {
                      optionStyle = 'border-slate-900 bg-slate-950/20 text-slate-600 cursor-not-allowed';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      onClick={() => !hasSubmitted && setSelectedOption(idx)}
                      disabled={hasSubmitted}
                      className={`w-full text-left p-5 rounded-2xl border text-base font-black transition-all flex items-center justify-between ${optionStyle}`}
                    >
                      <span>{option}</span>
                      {hasSubmitted && (
                        <span>
                          {isCorrectAnswer ? (
                            <CheckCircle className="w-5 h-5 text-green-400" />
                          ) : (
                            isSelected && <XCircle className="w-5 h-5 text-red-500" />
                          )}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Action and feedback */}
              {!hasSubmitted ? (
                <div className="pt-4">
                  <button
                    onClick={handleAnswerSubmit}
                    disabled={selectedOption === null || submittingAnswer}
                    className="w-full bg-gradient-to-r from-green-600 to-emerald-500 hover:brightness-110 disabled:opacity-40 text-white font-black uppercase text-xs tracking-widest py-4 rounded-xl shadow-lg shadow-green-500/20 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {submittingAnswer ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <Brain className="w-4 h-4" /> Register Locked Choice
                      </>
                    )}
                  </button>
                </div>
              ) : (
                
                // Explanations segment
                <motion.div 
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="pt-6 border-t border-slate-800 space-y-6"
                >
                  <div className={`p-6 rounded-2xl border ${
                    isAnswersCorrect 
                      ? 'border-green-500/20 bg-green-500/5' 
                      : 'border-slate-800 bg-slate-950/40'
                  }`}>
                    <div className="flex items-center gap-3 mb-3">
                      <div className={`p-2 rounded-xl ${isAnswersCorrect ? 'bg-green-500/15 text-green-400' : 'bg-slate-800 text-slate-400'}`}>
                        {isAnswersCorrect ? <Sparkles className="w-5 h-5" /> : <Hourglass className="w-5 h-5" />}
                      </div>
                      <div>
                        <h4 className="font-display font-black uppercase italic text-lg">
                          {isAnswersCorrect ? 'Excellent Solve! (+100 XP)' : 'Attempt Recorded (0 XP)'}
                        </h4>
                        <p className="text-xs font-black uppercase text-slate-500 tracking-wider">
                          {isAnswersCorrect ? 'Streak levels increased!' : 'Study the explanation below for key learnings.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Master Analysis & Explanation</span>
                    <p className="text-sm font-medium text-slate-400 leading-relaxed bg-slate-950/60 border border-slate-900 p-6 rounded-2xl">
                      {quiz.explanation}
                    </p>
                  </div>

                  <div className="flex justify-end pt-4">
                    <Link 
                      to="/play-zone" 
                      className="bg-slate-900 border border-slate-800 hover:text-white text-slate-400 font-black uppercase text-xs tracking-widest px-8 py-4 rounded-xl transition-all"
                    >
                      Back to Dashboard
                    </Link>
                  </div>
                </motion.div>
              )}

            </div>

          </div>
        )}

      </div>
    </div>
  );
}
