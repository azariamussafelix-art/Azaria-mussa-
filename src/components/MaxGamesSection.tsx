import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import type { GameDefinition, GameProgressRecord, UserAccount } from '../types';
import { Gamepad2, RotateCcw, Trophy } from 'lucide-react';

interface MaxGamesSectionProps {
  token: string | null;
  user: UserAccount | null;
  onRequireAuth: () => void;
}

export const MaxGamesSection: React.FC<MaxGamesSectionProps> = ({ token, user, onRequireAuth }) => {
  const [games, setGames] = useState<GameDefinition[]>([]);
  const [progress, setProgress] = useState<GameProgressRecord[]>([]);
  const [tiles, setTiles] = useState<number[]>(() => shuffleNumbers());
  const [nextExpected, setNextExpected] = useState(1);
  const [mistakes, setMistakes] = useState(0);
  const [missionMessage, setMissionMessage] = useState<string | null>(null);

  function shuffleNumbers(): number[] {
    const arr = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j]!, arr[i]!];
    }
    return arr;
  }

  const loadGames = async () => {
    const res = await apiFetch<{ games: GameDefinition[]; progress: GameProgressRecord[] }>(
      '/api/games',
      {},
      token
    );
    setGames(res.games);
    setProgress(res.progress);
  };

  useEffect(() => {
    void loadGames();
  }, [token]);

  const handleTileClick = async (num: number) => {
    if (num === nextExpected) {
      if (nextExpected === 9) {
        const score = Math.max(15, 50 - mistakes * 10);
        setTiles(shuffleNumbers());
        setNextExpected(1);
        setMistakes(0);
        if (token && games[0]) {
          try {
            const res = await apiFetch<{ pointsAdded: number; note: string }>(
              `/api/games/${games[0].id}/record-mission`,
              {
                method: 'POST',
                body: JSON.stringify({ score }),
              },
              token
            );
            setMissionMessage(`Round cleared (+${res.pointsAdded} points). ${res.note}`);
            await loadGames();
          } catch (err) {
            setMissionMessage(err instanceof Error ? err.message : 'Unable to save mission');
          }
        } else {
          setMissionMessage('Round cleared! Sign in to save points and level progression.');
        }
      } else {
        setNextExpected((n) => n + 1);
      }
    } else if (num > nextExpected) {
      setMistakes((m) => m + 1);
    }
  };

  const resetBoard = () => {
    setTiles(shuffleNumbers());
    setNextExpected(1);
    setMistakes(0);
    setMissionMessage(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Max Games</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Skill-based casual missions with points and levels. Monetary rewards apply only when backed by a funded sponsor pool.
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[#111118] border border-amber-400/30 text-xs text-amber-100">
        <span className="font-semibold text-amber-400">No Guaranteed Earnings:</span> Max Games rewards progression points and levels. Cash or token rewards are distributed strictly from verified sponsor reward budgets configured by platform administrators.
      </div>

      {missionMessage && (
        <div className="p-3.5 rounded-xl bg-purple-950/60 border border-purple-500/40 text-xs text-purple-100">
          {missionMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Playable Cipher Grid */}
        <div className="lg:col-span-6 bg-[#111118] border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-amber-400 font-semibold">Interactive Skill Mission</p>
              <h2 className="text-lg font-bold text-white">Cipher Grid Sprint (1 to 9)</h2>
            </div>
            <button
              type="button"
              onClick={resetBoard}
              className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-zinc-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <div className="flex items-center justify-between text-xs font-mono tabular-nums text-zinc-300 bg-[#09090D] border border-white/10 rounded-xl px-4 py-2.5">
            <span>Next Target: <strong className="text-amber-400">{nextExpected}</strong></span>
            <span>Mistakes: <strong className="text-purple-300">{mistakes}</strong></span>
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-xs mx-auto">
            {tiles.map((num) => {
              const cleared = num < nextExpected;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => void handleTileClick(num)}
                  disabled={cleared}
                  className={`h-20 rounded-xl font-mono text-2xl font-bold transition-all cursor-pointer border ${
                    cleared
                      ? 'bg-purple-950/40 border-purple-500/40 text-purple-400 opacity-50'
                      : 'bg-[#09090D] border-white/15 hover:border-amber-400 text-white active:scale-95'
                  }`}
                >
                  {num}
                </button>
              );
            })}
          </div>

          {!user && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={onRequireAuth}
                className="text-xs font-semibold text-amber-400 hover:underline cursor-pointer"
              >
                Sign in to save your points & level progression
              </button>
            </div>
          )}
        </div>

        {/* Game Missions & Sponsor Pool Status */}
        <div className="lg:col-span-6 space-y-4">
          {games.map((g) => {
            const p = progress.find((item) => item.game_id === g.id);
            return (
              <div key={g.id} className="bg-[#111118] border border-white/10 rounded-2xl p-5 flex items-start gap-4">
                <img
                  src={g.emblem_url || '/src/assets/images/maxgames_crest_emblem_1796843688678.jpg'}
                  alt={g.title}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-xl object-cover border border-white/10 shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-white truncate">{g.title}</h3>
                    <span className="text-xs font-mono tabular-nums text-amber-400 shrink-0">
                      +{g.points_per_clear} pts
                    </span>
                  </div>
                  <p className="text-xs text-zinc-300">{g.mission_title}</p>
                  <p className="text-xs text-zinc-400">
                    Sponsor: {g.sponsor_name} · Funded Pool:{' '}
                    <span className="font-mono tabular-nums text-white">${g.reward_pool_funded.toFixed(2)}</span>
                  </p>
                  <div className="pt-2 flex items-center gap-4 text-xs font-mono tabular-nums text-purple-300">
                    <span className="flex items-center gap-1">
                      <Trophy className="w-3.5 h-3.5 text-amber-400" />
                      Points: {p?.points ?? 0}
                    </span>
                    <span className="flex items-center gap-1">
                      <Gamepad2 className="w-3.5 h-3.5 text-purple-400" />
                      Level: {p?.level ?? 1}
                    </span>
                    <span>Missions: {p?.missions_completed ?? 0}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
