import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Tv, 
  Activity, 
  Search, 
  User, 
  ExternalLink, 
  History, 
  Clock, 
  Award, 
  Play, 
  ChevronRight, 
  AlertCircle,
  TrendingUp
} from 'lucide-react';
import { fetchLichessTournamentGames, LichessGame } from '../lib/lichessService';

interface TournamentGamesSectionProps {
  tournamentId: string;
  isTournamentFinished: boolean;
}

export default function TournamentGamesSection({ 
  tournamentId, 
  isTournamentFinished 
}: TournamentGamesSectionProps) {
  const [games, setGames] = useState<LichessGame[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'ongoing' | 'completed'>('ongoing');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch games helper
  const loadTournamentGames = async (isSilent = false) => {
    if (!tournamentId) return;
    if (!isSilent) setLoading(true);
    else setRefreshing(true);

    try {
      // Fetch up to 40 games for maximum visibility
      const fetchedGames = await fetchLichessTournamentGames(tournamentId, 40);
      setGames(fetchedGames);
      setError(null);
    } catch (err: any) {
      console.error('[GAMES LOAD ERROR]', err);
      // Only set high-level error if we have no existing cached games to present
      if (games.length === 0) {
        setError(err.message || 'Unable to load tournament active game rooms.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Initial and persistent fast refresh (5 seconds for ongoing games as required!)
  useEffect(() => {
    loadTournamentGames();

    const refreshInterval = setInterval(() => {
      // Silent dynamic background tick every 5 seconds
      loadTournamentGames(true);
    }, 5000);

    return () => clearInterval(refreshInterval);
  }, [tournamentId]);

  // Separate games into Ongoing and Completed lists
  const groupedGames = useMemo(() => {
    const ongoing: LichessGame[] = [];
    const completed: LichessGame[] = [];

    games.forEach(game => {
      // In Lichess response, if status is "started", it is ongoing
      if (game.status === 'started' && !game.winner) {
        ongoing.push(game);
      } else {
        completed.push(game);
      }
    });

    // If there are no ongoing games, but the tournament is finished, auto-switch to completed games tab
    return { ongoing, completed };
  }, [games]);

  // Handle default tab view switching if finished
  useEffect(() => {
    if (isTournamentFinished || (groupedGames.ongoing.length === 0 && groupedGames.completed.length > 0)) {
      setActiveTab('completed');
    }
  }, [isTournamentFinished, groupedGames.ongoing.length, groupedGames.completed.length]);

  // Filter based on player search query
  const displayedGames = useMemo(() => {
    const list = activeTab === 'ongoing' ? groupedGames.ongoing : groupedGames.completed;
    if (!searchQuery.trim()) return list;

    const query = searchQuery.toLowerCase().trim();
    return list.filter(game => {
      const whiteName = game.players?.white?.user?.name?.toLowerCase() || '';
      const blackName = game.players?.black?.user?.name?.toLowerCase() || '';
      return whiteName.includes(query) || blackName.includes(query);
    });
  }, [activeTab, groupedGames, searchQuery]);

  // Helper format game result status text
  const getOutcomeDescription = (game: LichessGame) => {
    if (game.status === 'started') return 'In Progress';
    if (!game.winner) return 'Draw';
    const victorName = game.players[game.winner]?.user?.name || game.winner;
    const method = game.status === 'mate' ? 'by Checkmate' : 
                   game.status === 'resign' ? 'by Resignation' : 
                   game.status === 'outoftime' ? 'on Time' : 'by Forfeit';
    return `${victorName} won ${method}`;
  };

  return (
    <div className="bg-slate-900/30 border border-slate-850 rounded-3xl p-6 sm:p-8 space-y-6">
      
      {/* Dynamic Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-xl font-display font-black uppercase text-white tracking-wider flex items-center gap-2">
              ⚔ Arena Live Battle Rooms
            </h3>
            {refreshing && (
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
              </span>
            )}
          </div>
          <p className="text-slate-400 text-xs mt-1 font-semibold">
            Live games sync automatically every 5 seconds. Replay or spectate in standard FIDE layouts.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex bg-slate-950 p-1 border border-slate-850 rounded-2xl">
          <button
            onClick={() => setActiveTab('ongoing')}
            className={`px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'ongoing'
                ? 'bg-blue-600/15 border border-blue-500/30 text-blue-400 font-extrabold'
                : 'text-slate-550 hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Live Now ({groupedGames.ongoing.length})</span>
          </button>
          
          <button
            onClick={() => setActiveTab('completed')}
            className={`px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'completed'
                ? 'bg-blue-600/15 border border-blue-500/30 text-blue-400 font-extrabold'
                : 'text-slate-550 hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Completed ({groupedGames.completed.length})</span>
          </button>
        </div>
      </div>

      {/* Filter and Information Banner */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-950/40 border border-slate-850 p-4 rounded-2xl">
        <div className="relative w-full sm:w-72">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
            <Search className="h-4 w-4 text-slate-500" />
          </span>
          <input
            type="text"
            placeholder="Search by player name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-900 border border-slate-850 focus:border-blue-600 rounded-2xl pl-10 pr-4 py-2.5 text-xs font-bold text-white placeholder-slate-550 focus:outline-none transition-all"
          />
        </div>

        <div className="text-[10px] text-slate-500 font-black uppercase tracking-wider flex items-center gap-2">
          <Clock className="w-3.5 h-3.5 text-blue-500" />
          <span>Tap Spectate to follow chess engines/players live on Lichess</span>
        </div>
      </div>

      {/* Games Display Center */}
      {loading ? (
        <div className="text-center py-20 bg-slate-950/20 rounded-2xl border border-dashed border-slate-850 space-y-4">
          <div className="h-8 w-8 rounded-full border-2 border-t-transparent border-blue-500 animate-spin mx-auto" />
          <p className="text-xs text-slate-500 font-black uppercase tracking-widest font-mono">Assembling live room boards...</p>
        </div>
      ) : error ? (
        <div className="text-center py-12 bg-rose-950/20 rounded-2xl border border-rose-950/40 text-rose-300 p-6 space-y-4">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <div>
            <h4 className="font-black text-sm uppercase">Connection Interrupted</h4>
            <p className="text-xs text-rose-400/80 mt-1 max-w-sm mx-auto">
              Lichess.org server queries are currently rate limited or the tournament is fully virtualized. Standby as we retrying.
            </p>
          </div>
        </div>
      ) : displayedGames.length === 0 ? (
        <div className="text-center py-16 bg-slate-950/30 rounded-2xl border border-dashed border-slate-850 space-y-3">
          <Tv className="h-10 w-10 text-slate-750 mx-auto" />
          <h4 className="text-xs font-black uppercase text-slate-400">
            {activeTab === 'ongoing' ? 'No Games Live Right Now' : 'No Completed Games Registered'}
          </h4>
          <p className="text-slate-550 text-[11px] font-semibold max-w-xs mx-auto">
            {searchQuery 
              ? 'Try modifying your player search parameters to find matching active contests.' 
              : activeTab === 'ongoing' 
                ? 'Players might be in queue page preparing for matchmaking rounds. Wait for next pairings!' 
                : 'Scores and matches will be filed down here as they finish up in the server.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <AnimatePresence mode="popLayout">
            {displayedGames.map((game, idx) => {
              const isOngoing = game.status === 'started';
              const whiteUser = game.players?.white?.user?.name || 'White AI';
              const blackUser = game.players?.black?.user?.name || 'Black AI';
              const whiteElo = game.players?.white?.rating;
              const blackElo = game.players?.black?.rating;
              
              const isWhiteWinner = game.winner === 'white';
              const isBlackWinner = game.winner === 'black';
              
              const gameLichessLink = `https://lichess.org/${game.id}`;

              return (
                <motion.div
                  key={game.id}
                  layoutId={`game-${game.id}`}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className={`relative overflow-hidden p-6 rounded-3xl border transition-all ${
                    isOngoing 
                      ? 'bg-slate-900/60 border-blue-500/30 shadow-md shadow-blue-500/5 hover:border-blue-500/40' 
                      : 'bg-slate-950/40 border-slate-850 hover:border-slate-800'
                  }`}
                >
                  {/* Glowing vertical bar on live games */}
                  {isOngoing && (
                    <div className="absolute top-0 bottom-0 left-0 w-1 bg-gradient-to-b from-blue-500 to-indigo-600" />
                  )}

                  {/* Top toolbar */}
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-850/50">
                    <span className="text-[9px] font-black uppercase tracking-widest bg-slate-950 px-2 py-1 rounded border border-slate-850 font-mono text-slate-400">
                      ID: {game.id}
                    </span>

                    {isOngoing ? (
                      <span className="inline-flex items-center gap-1.5 text-[9px] font-black uppercase text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full animate-pulse">
                        ● Active Match
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-slate-500">
                        Finished
                      </span>
                    )}
                  </div>

                  {/* White vs Black Contender grid info */}
                  <div className="space-y-3.5 mb-5">
                    {/* White Competitor Box */}
                    <div className={`flex items-center justify-between p-2.5 rounded-xl transition-all ${
                      isWhiteWinner ? 'bg-amber-500/5 border border-amber-500/10' : ''
                    }`}>
                      <div className="flex items-center gap-2.5">
                        <div className="h-7 w-7 rounded-lg bg-white text-slate-900 border border-slate-200 text-xs font-black flex items-center justify-center">
                          W
                        </div>
                        <div>
                          <p className="text-xs font-extrabold text-white leading-tight flex items-center gap-1">
                            {whiteUser}
                            {isWhiteWinner && <span className="text-xs">🏆</span>}
                          </p>
                          <p className="text-[10px] text-slate-500 font-bold">Elo Rating: {whiteElo || 'Unrated'}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        {isOngoing ? (
                          <span className="text-[10px] font-semibold text-slate-500">Thinking</span>
                        ) : (
                          <span className={`text-xs font-black uppercase tracking-wider ${isWhiteWinner ? 'text-amber-400' : 'text-slate-600'}`}>
                            {isWhiteWinner ? 'Winner' : isBlackWinner ? 'Lost' : 'Draw'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* VS divider separator line */}
                    <div className="relative text-center select-none py-0.5">
                      <div className="absolute inset-y-1/2 left-0 right-0 h-px bg-slate-850/40" />
                      <span className="relative z-10 px-2 bg-slate-900 font-mono text-[9px] font-extrabold text-slate-650 uppercase tracking-widest">
                        VS
                      </span>
                    </div>

                    {/* Black Competitor Box */}
                    <div className={`flex items-center justify-between p-2.5 rounded-xl transition-all ${
                      isBlackWinner ? 'bg-amber-500/5 border border-amber-500/10' : ''
                    }`}>
                      <div className="flex items-center gap-2.5">
                        <div className="h-7 w-7 rounded-lg bg-slate-800 text-white border border-slate-700 text-xs font-black flex items-center justify-center">
                          B
                        </div>
                        <div>
                          <p className="text-xs font-extrabold text-white leading-tight flex items-center gap-1">
                            {blackUser}
                            {isBlackWinner && <span className="text-xs">🏆</span>}
                          </p>
                          <p className="text-[10px] text-slate-500 font-bold">Elo Rating: {blackElo || 'Unrated'}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        {isOngoing ? (
                          <span className="text-[10px] font-semibold text-slate-500">Thinking</span>
                        ) : (
                          <span className={`text-xs font-black uppercase tracking-wider ${isBlackWinner ? 'text-amber-400' : 'text-slate-650'}`}>
                            {isBlackWinner ? 'Winner' : isWhiteWinner ? 'Lost' : 'Draw'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Outcome summary and action trigger anchors */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-850/50">
                    <p className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5 text-blue-500" />
                      <span>{getOutcomeDescription(game)}</span>
                    </p>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      {isOngoing ? (
                        <a
                          href={gameLichessLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full sm:w-auto text-center bg-blue-600 hover:bg-blue-500 text-white font-black uppercase text-[10px] tracking-widest px-4 py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <Tv className="w-3.5 h-3.5" />
                          <span>Spectate</span>
                        </a>
                      ) : (
                        <a
                          href={`${gameLichessLink}/analyze`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full sm:w-auto text-center bg-slate-800 hover:bg-slate-705 text-white font-black uppercase text-[10px] tracking-widest px-4 py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Replay & Analyze</span>
                        </a>
                      )}
                    </div>
                  </div>

                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

    </div>
  );
}
