import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  Flame, 
  Search, 
  ExternalLink, 
  Zap, 
  TrendingUp, 
  History,
  Activity,
  Award
} from 'lucide-react';
import { usePlayAuth } from '../context/PlayAuthContext';
import { StandingPlayer } from '../lib/lichessService';

interface LiveStandingsProps {
  standings: StandingPlayer[];
  loading: boolean;
  refreshing: boolean;
  lastUpdated: Date | null;
  error: string | null;
}

export default function LiveStandings({ 
  standings, 
  loading, 
  refreshing, 
  lastUpdated, 
  error 
}: LiveStandingsProps) {
  const { userProfile } = usePlayAuth();
  const [searchQuery, setSearchQuery] = useState('');

  // Normalize current user names to compare
  const currentUserNames = useMemo(() => {
    const list: string[] = [];
    if (userProfile?.username) {
      list.push(userProfile.username.toLowerCase().trim());
    }
    if (userProfile?.fullName) {
      list.push(userProfile.fullName.toLowerCase().trim());
    }
    return list;
  }, [userProfile]);

  // Player search logic
  const filteredStandings = useMemo(() => {
    if (!searchQuery.trim()) return standings;
    const lowerQuery = searchQuery.toLowerCase().trim();
    return standings.filter(player => 
      player.username.toLowerCase().includes(lowerQuery)
    );
  }, [standings, searchQuery]);

  // Top 3 Players for Podiums
  const topThree = useMemo(() => {
    const playersMap = new Map<number, StandingPlayer>();
    standings.forEach(player => {
      if (player.rank <= 3) {
        playersMap.set(player.rank, player);
      }
    });
    return {
      first: playersMap.get(1) || null,
      second: playersMap.get(2) || null,
      third: playersMap.get(3) || null,
    };
  }, [standings]);

  // Formatter for timestamp
  const formatTime = (date: Date | null) => {
    if (!date) return 'Never';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  // Check if target row is current user
  const isCurrentUser = (username: string) => {
    const lowerName = username.toLowerCase();
    return currentUserNames.includes(lowerName);
  };

  return (
    <div className="space-y-8">
      {/* Top Section with title, search, and live indicator */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-display font-black uppercase text-white tracking-wider flex items-center gap-2.5">
            🏆 Arena Standings Leaderboard
          </h3>
          <p className="text-slate-400 text-xs mt-1 font-semibold flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75`}></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span>Live status updated every 10 seconds</span>
            {lastUpdated && (
              <span className="text-slate-500 font-mono text-[10px] bg-slate-900 border border-slate-850 px-2 py-0.5 rounded ml-1">
                LastSync: {formatTime(lastUpdated)}
              </span>
            )}
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
            <Search className="h-4 w-4 text-slate-500" />
          </span>
          <input
            type="text"
            placeholder="Search Arena contender..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-900/60 border border-slate-850 focus:border-blue-600 rounded-2xl pl-10 pr-4 py-3 text-xs font-bold text-white placeholder-slate-500 focus:outline-none transition-all"
          />
        </div>
      </div>

      {error && (
        <div className="bg-rose-950/40 border border-rose-900/50 text-rose-300 text-xs px-4 py-3.5 rounded-2xl font-semibold flex items-center gap-2">
          <span className="text-sm">⚠️</span>
          <span>{error}</span>
        </div>
      )}

      {/* Podium Cards for Top 3 */}
      {!searchQuery && standings.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4">
          
          {/* Second Place Podium Header Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className={`relative overflow-hidden p-6 rounded-3xl border ${
              topThree.second && isCurrentUser(topThree.second.username)
                ? 'bg-blue-950/40 border-blue-500 shadow-xl'
                : 'bg-slate-900/40 border-slate-850'
            } text-center flex flex-col justify-between`}
          >
            <div className="absolute top-0 right-0 p-4 bg-slate-800/20 border border-slate-700/10 text-xs font-black uppercase text-slate-300 px-3.5 py-1 rounded-full">
              🥈 Rank 2
            </div>
            {topThree.second ? (
              <div className="space-y-4 pt-4">
                <div className="text-3xl font-display font-black text-slate-300 italic tracking-tighter">
                  {topThree.second.score} <span className="text-[10px] uppercase font-mono tracking-normal text-slate-500">pts</span>
                </div>
                <div>
                  <a 
                    href={`https://lichess.org/@/${topThree.second.username}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-black text-sm text-white hover:text-blue-400 flex items-center justify-center gap-1.5"
                  >
                    <span>{topThree.second.username}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-650" />
                  </a>
                  <p className="text-[10px] text-slate-500 font-extrabold mt-1">Rating: {topThree.second.rating}</p>
                </div>
                <div className="flex justify-center items-center gap-4 text-[10px] font-black uppercase text-slate-400 border-t border-slate-850/50 pt-3">
                  <div>Games: {topThree.second.sheet?.scores?.length || 0}</div>
                  {topThree.second.sheet?.fire && (
                    <span className="text-red-400 flex items-center gap-0.5 animate-pulse"><Flame className="w-3.5 h-3.5 text-red-500 fill-red-500" /> ON FIRE</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-8 text-slate-600 text-xs font-black">WAITING FOR REGISTERED RUNNER</div>
            )}
          </motion.div>

          {/* First Place Podium Header Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`relative overflow-hidden p-8 rounded-3xl border-2 ${
              topThree.first && isCurrentUser(topThree.first.username)
                ? 'bg-gradient-to-br from-amber-950/40 to-blue-950/40 border-amber-500 shadow-2xl shadow-amber-500/10'
                : 'bg-gradient-to-br from-amber-950/20 via-slate-900/50 to-slate-900/50 border-amber-500/30 shadow-xl'
            } text-center flex flex-col justify-between sm:-translate-y-3`}
          >
            {/* Crown decoration icon */}
            <div className="absolute top-2 left-1/2 -translate-x-1/2 text-2xl animate-bounce">👑</div>
            <div className="absolute top-6 right-6 text-xs font-black uppercase text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-full">
              🥇 Champion
            </div>
            {topThree.first ? (
              <div className="space-y-4 pt-6">
                <div className="text-4xl font-display font-black text-amber-400 italic tracking-tighter">
                  {topThree.first.score} <span className="text-[10px] uppercase font-mono tracking-normal text-slate-500">pts</span>
                </div>
                <div>
                  <a 
                    href={`https://lichess.org/@/${topThree.first.username}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-black text-base text-white hover:text-amber-400 flex items-center justify-center gap-1.5"
                  >
                    <span>{topThree.first.username}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-650" />
                  </a>
                  <p className="text-[10px] text-slate-400 font-extrabold mt-1">Rating: {topThree.first.rating}</p>
                </div>
                <div className="flex justify-center items-center gap-4 text-[10px] font-black uppercase text-slate-300 border-t border-slate-850/50 pt-3">
                  <div>Games: {topThree.first.sheet?.scores?.length || 0}</div>
                  {topThree.first.sheet?.fire && (
                    <span className="text-red-400 flex items-center gap-0.5 animate-pulse"><Flame className="w-3.5 h-3.5 text-red-500 fill-red-500" /> ON FIRE</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-8 text-slate-600 text-xs font-black">WAITING FOR REGISTERED RUNNER</div>
            )}
          </motion.div>

          {/* Third Place Podium Header Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className={`relative overflow-hidden p-6 rounded-3xl border ${
              topThree.third && isCurrentUser(topThree.third.username)
                ? 'bg-blue-950/40 border-blue-500 shadow-xl'
                : 'bg-slate-900/40 border-slate-850'
            } text-center flex flex-col justify-between`}
          >
            <div className="absolute top-0 right-0 p-4 bg-slate-800/20 border border-slate-700/10 text-xs font-black uppercase text-amber-600 px-3.5 py-1 rounded-full">
              🥉 Rank 3
            </div>
            {topThree.third ? (
              <div className="space-y-4 pt-4">
                <div className="text-3xl font-display font-black text-amber-700 italic tracking-tighter">
                  {topThree.third.score} <span className="text-[10px] uppercase font-mono tracking-normal text-slate-500">pts</span>
                </div>
                <div>
                  <a 
                    href={`https://lichess.org/@/${topThree.third.username}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-black text-sm text-white hover:text-blue-400 flex items-center justify-center gap-1.5"
                  >
                    <span>{topThree.third.username}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-650" />
                  </a>
                  <p className="text-[10px] text-slate-500 font-extrabold mt-1">Rating: {topThree.third.rating}</p>
                </div>
                <div className="flex justify-center items-center gap-4 text-[10px] font-black uppercase text-slate-400 border-t border-slate-850/50 pt-3">
                  <div>Games: {topThree.third.sheet?.scores?.length || 0}</div>
                  {topThree.third.sheet?.fire && (
                    <span className="text-red-400 flex items-center gap-0.5 animate-pulse"><Flame className="w-3.5 h-3.5 text-red-500 fill-red-500" /> ON FIRE</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-8 text-slate-600 text-xs font-black">WAITING FOR REGISTERED RUNNER</div>
            )}
          </motion.div>

        </div>
      )}

      {/* Main Leaderboard Rankings Sheet Container */}
      <div className="bg-slate-900/30 border border-slate-850 rounded-3xl overflow-hidden">
        {filteredStandings.length === 0 ? (
          <div className="text-center py-20 bg-slate-950/10 space-y-3">
            <Trophy className="h-12 w-12 text-slate-600 mx-auto" />
            <h4 className="text-sm font-black text-slate-350 uppercase tracking-wider">No matching contestants</h4>
            <p className="text-xs text-slate-500 font-semibold max-w-xs mx-auto">
              {searchQuery ? 'Change your query to look up another contestant username.' : 'Be the first to step into the arena to view the live standings.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-850 text-slate-500 text-[10px] font-black uppercase tracking-wider bg-slate-950/50">
                  <th className="py-5 px-6 w-20 text-center">Rank</th>
                  <th className="py-5 px-6">Contender</th>
                  <th className="py-5 px-6">Lichess Rating</th>
                  <th className="py-5 px-6 text-center">Games Played</th>
                  <th className="py-5 px-6 text-center">Win Streak</th>
                  <th className="py-5 px-6 text-right">Arena Points</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {filteredStandings.map((player) => {
                    const isTop3 = player.rank <= 3;
                    const isMe = isCurrentUser(player.username);
                    const gamesCount = player.sheet?.scores ? player.sheet.scores.length : 0;
                    
                    // Streak calculation inside sheets or direct fire indicators
                    const onFire = player.sheet?.fire === true;

                    return (
                      <motion.tr
                        layoutId={`player-${player.username}`}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        key={player.username}
                        className={`border-b border-slate-850/40 transition-all ${
                          isMe 
                            ? 'bg-blue-500/5 hover:bg-blue-500/10 border-l-2 border-l-blue-500' 
                            : 'hover:bg-slate-900/15'
                        }`}
                      >
                        {/* 1. Rank & Medal Designation */}
                        <td className="py-4.5 px-6 text-center">
                          <div className="flex items-center justify-center">
                            {isTop3 ? (
                              <span className={`h-7 w-7 rounded-full border text-xs font-black flex items-center justify-center ${
                                player.rank === 1 ? 'border-amber-500 bg-amber-500/15 text-amber-400' :
                                player.rank === 2 ? 'border-slate-300 bg-slate-300/15 text-slate-100' :
                                'border-amber-700 bg-amber-700/15 text-amber-600'
                              }`}>
                                {player.rank}
                              </span>
                            ) : (
                              <span className="text-xs font-black text-slate-400 font-mono">
                                {player.rank}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 2. Chess Competitor profile */}
                        <td className="py-4.5 px-6">
                          <div className="flex items-center gap-3">
                            <a 
                              href={`https://lichess.org/@/${player.username}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-black text-xs text-white hover:text-blue-400 transition-all inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <span>{player.username}</span>
                              <ExternalLink className="w-3.5 h-3.5 text-slate-650" />
                            </a>

                            {isMe && (
                              <span className="text-[9px] font-black text-blue-300 uppercase tracking-widest bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 rounded-md">
                                You
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 3. Lichess Elo rating */}
                        <td className="py-4.5 px-6">
                          <span className="font-mono text-xs font-bold text-slate-500 bg-slate-950/60 border border-slate-850 px-2.5 py-1 rounded-md">
                            {player.rating || 'Unrated'}
                          </span>
                        </td>

                        {/* 4. Games Played */}
                        <td className="py-4.5 px-6 text-center">
                          <span className="text-xs font-black text-slate-300 font-mono">
                            {gamesCount}
                          </span>
                        </td>

                        {/* 5. Streak Status Indicator */}
                        <td className="py-4.5 px-6 text-center">
                          <div className="flex items-center justify-center">
                            {onFire ? (
                              <span className="inline-flex items-center gap-1 bg-red-500/10 border border-red-500/20 text-red-500 text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full animate-pulse">
                                <Flame className="w-3.5 h-3.5 fill-red-500 text-red-500" /> On Fire
                              </span>
                            ) : (
                              <span className="text-slate-600 text-xs">—</span>
                            )}
                          </div>
                        </td>

                        {/* 6. Score */}
                        <td className="py-4.5 px-6 text-right">
                          <span className="text-sm font-black text-brand-accent">
                            {player.score} pts
                          </span>
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
