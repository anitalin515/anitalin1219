import React, { useState } from 'react';
import {
  Compass,
  FlagOff,
  Home,
  Play,
  RotateCcw,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CHARACTER_STYLES,
  DIFFICULTIES,
  THEMES,
} from '../data/gameCatalog';
import type {
  LeaderboardEntry,
  RaceConfig,
  RaceResultRacer,
} from '../types/game';
import { formatRaceTime } from '../utils/storage';
import { AnimeAvatar } from './AnimeAvatar';

interface PauseModalProps {
  muted: boolean;
  gyroEnabled: boolean;
  onToggleMute: () => void;
  onCalibrateGyro: () => void;
  onResume: () => void;
  onRestart: () => void;
  onGiveUp: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  muted,
  gyroEnabled,
  onToggleMute,
  onCalibrateGyro,
  onResume,
  onRestart,
  onGiveUp,
}) => {
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/75">
      <div className="w-full max-w-sm bg-slate-900 border border-white/15 rounded-2xl p-6 shadow-2xl space-y-4">
        <div className="text-center">
          <h2 className="font-display text-2xl font-bold text-white">比賽暫停</h2>
          <p className="text-xs text-slate-400 mt-1">
            可調整聲音或重新校正陀螺儀基準角
          </p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 min-h-[48px] bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>繼續比賽</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 min-h-[46px] bg-slate-800 hover:bg-slate-700 border border-white/10 text-white rounded-xl font-semibold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>重新開始（3 秒倒數）</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 min-h-[44px] bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
              <span>{muted ? '已靜音' : '音效開啟'}</span>
            </button>

            <button
              type="button"
              disabled={!gyroEnabled}
              onClick={onCalibrateGyro}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-3 min-h-[44px] border rounded-xl text-xs font-semibold transition-colors ${
                gyroEnabled
                  ? 'bg-slate-800 hover:bg-slate-700 border-white/10 text-cyan-300 cursor-pointer'
                  : 'bg-slate-800/50 border-white/5 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>水平校正</span>
            </button>
          </div>

          {!confirmGiveUp ? (
            <button
              type="button"
              onClick={() => setConfirmGiveUp(true)}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 min-h-[44px] bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/35 text-rose-200 rounded-xl text-sm font-semibold transition-colors cursor-pointer"
            >
              <FlagOff className="w-4 h-4" />
              <span>放棄比賽</span>
            </button>
          ) : (
            <div className="p-3 bg-rose-950/90 border border-rose-500/50 rounded-xl space-y-2">
              <p className="text-xs text-rose-200 text-center font-medium">
                確定放棄本場比賽並返回整備大廳嗎？
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmGiveUp(false)}
                  className="py-2 bg-slate-800 text-slate-200 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={onGiveUp}
                  className="py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  確定放棄
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface FinishModalProps {
  standings: RaceResultRacer[];
  playerFinishTimeMs: number;
  newRecordRankIndex: number; // 0..4 if top 5, else -1
  raceConfig: RaceConfig;
  onPlayAgain: () => void;
  onBackToSetup: () => void;
  onOpenLeaderboard: () => void;
}

export const FinishModal: React.FC<FinishModalProps> = ({
  standings,
  playerFinishTimeMs,
  newRecordRankIndex,
  raceConfig,
  onPlayAgain,
  onBackToSetup,
  onOpenLeaderboard,
}) => {
  const player = standings.find((r) => r.isPlayer) || standings[0];
  const styleDef = CHARACTER_STYLES[player.style];
  const diffLabel = DIFFICULTIES[raceConfig.difficulty].label;
  const themeLabel = THEMES[raceConfig.theme].label;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80">
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-slate-900 border border-white/15 rounded-2xl p-5 sm:p-6 shadow-2xl">
        {/* Header Summary */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3.5">
            <AnimeAvatar gender={player.gender} style={player.style} size={64} />
            <div>
              <div className="text-xs text-slate-400">
                {diffLabel} · {themeLabel} · 3 圈完賽
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
                第 {player.rank} 名抵達終點！
              </h2>
              <div className="text-xs text-slate-300 mt-0.5">
                {player.name}（{styleDef.label}）
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xs text-slate-400">總完賽時間</div>
            <div className="font-mono-num text-2xl sm:text-3xl font-bold text-amber-400">
              {formatRaceTime(playerFinishTimeMs)}
            </div>
            {newRecordRankIndex >= 0 && (
              <div className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                <Trophy className="w-3.5 h-3.5" />
                <span>寫入單機前 5 名第 {newRecordRankIndex + 1} 席！</span>
              </div>
            )}
          </div>
        </div>

        {/* 10-Car Standings List */}
        <div className="my-4 flex-1 overflow-y-auto custom-scroll pr-1 space-y-1.5">
          {standings.map((r) => {
            const st = CHARACTER_STYLES[r.style];
            return (
              <div
                key={r.id}
                className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs sm:text-sm ${
                  r.isPlayer
                    ? 'bg-cyan-500/15 border-cyan-400/50 text-white font-bold'
                    : 'bg-slate-950/60 border-white/5 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`font-mono-num w-6 text-center font-bold ${
                      r.rank === 1
                        ? 'text-amber-400'
                        : r.rank <= 3
                        ? 'text-cyan-300'
                        : 'text-slate-400'
                    }`}
                  >
                    #{r.rank}
                  </span>
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: r.primaryColor }}
                  />
                  <span className="truncate">{r.name}</span>
                  <span className="text-xs text-slate-400 shrink-0">
                    {st.label}
                  </span>
                </div>
                <span className="font-mono-num text-slate-200 shrink-0">
                  {r.finishTimeMs !== null ? formatRaceTime(r.finishTimeMs) : '--:--.--'}
                </span>
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex items-center justify-center gap-2 py-3 px-4 min-h-[46px] bg-red-600 hover:bg-red-500 text-white rounded-xl font-bold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>再戰一場</span>
          </button>

          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="flex items-center justify-center gap-2 py-3 px-4 min-h-[46px] bg-slate-800 hover:bg-slate-700 border border-amber-400/30 text-amber-300 rounded-xl font-semibold transition-colors cursor-pointer"
          >
            <Trophy className="w-4 h-4" />
            <span>查看前 5 名榜</span>
          </button>

          <button
            type="button"
            onClick={onBackToSetup}
            className="flex items-center justify-center gap-2 py-3 px-4 min-h-[46px] bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 rounded-xl font-semibold transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>更換賽道/角色</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface LeaderboardModalProps {
  entries: LeaderboardEntry[];
  onClose: () => void;
  onClear: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  entries,
  onClose,
  onClear,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/80">
      <div className="w-full max-w-xl bg-slate-900 border border-white/15 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                單機極速排行榜（前 5 名）
              </h2>
              <p className="text-xs text-slate-400">
                儲存最快抵達終點的 5 筆完整 3 圈紀錄
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="關閉排行榜"
            className="w-10 h-10 flex items-center justify-center bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {entries.length === 0 ? (
          <div className="py-12 text-center bg-slate-950/50 border border-white/5 rounded-xl">
            <p className="text-sm text-slate-300 font-medium">
              目前尚無完賽紀錄
            </p>
            <p className="text-xs text-slate-500 mt-1">
              完成一場 3 圈比賽後，最快完賽成績將自動登錄於此！
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {entries.map((entry, idx) => {
              const st = CHARACTER_STYLES[entry.style];
              const diff = DIFFICULTIES[entry.difficulty];
              const thm = THEMES[entry.theme];
              return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-slate-950/75 border border-white/10 rounded-xl"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`font-display text-lg font-bold w-6 text-center font-mono-num ${
                        idx === 0
                          ? 'text-amber-400'
                          : idx === 1
                          ? 'text-slate-200'
                          : idx === 2
                          ? 'text-amber-600'
                          : 'text-slate-400'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <AnimeAvatar
                      gender={entry.gender}
                      style={entry.style}
                      size={40}
                      className="shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {entry.playerName}
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {st.label} · {diff.label} · {thm.shortLabel} · 第 {entry.rank} 名
                      </div>
                    </div>
                  </div>

                  <div className="font-mono-num text-base sm:text-lg font-bold text-cyan-300 shrink-0">
                    {formatRaceTime(entry.finishTimeMs)}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-white/10">
          {entries.length > 0 ? (
            <button
              type="button"
              onClick={onClear}
              className="flex items-center gap-1.5 text-xs text-rose-300 hover:text-rose-200 px-3 py-2 rounded-lg hover:bg-rose-950/50 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>清除單機紀錄</span>
            </button>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
          >
            關閉
          </button>
        </div>
      </div>
    </div>
  );
};
