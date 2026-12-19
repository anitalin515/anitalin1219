import React, { useState } from 'react';
import {
  Compass,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CHARACTER_STYLES,
  DIFFICULTIES,
  getGenderLabel,
  getStyleTitle,
  THEMES,
  validateDriverName,
} from '../data/gameCatalog';
import type {
  CharacterStyle,
  Difficulty,
  Gender,
  RaceConfig,
} from '../types/game';
import type { GyroPermissionState } from '../utils/gyroscope';
import { AnimeAvatar } from './AnimeAvatar';

interface SetupScreenProps {
  driverName: string;
  onDriverNameChange: (name: string) => void;
  gender: Gender;
  onGenderChange: (gender: Gender) => void;
  style: CharacterStyle;
  onRerollStyle: () => void;
  raceConfig: RaceConfig;
  onDifficultyChange: (difficulty: Difficulty) => void;
  gyroEnabled: boolean;
  gyroPermission: GyroPermissionState;
  onToggleGyro: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenLeaderboard: () => void;
  onStartRace: () => void;
  isPortrait: boolean;
}

export const SetupScreen: React.FC<SetupScreenProps> = ({
  driverName,
  onDriverNameChange,
  gender,
  onGenderChange,
  style,
  onRerollStyle,
  raceConfig,
  onDifficultyChange,
  gyroEnabled,
  gyroPermission,
  onToggleGyro,
  muted,
  onToggleMute,
  onOpenLeaderboard,
  onStartRace,
  isPortrait,
}) => {
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const nameCheck = validateDriverName(driverName);
  const styleDef = CHARACTER_STYLES[style];
  const diffCfg = DIFFICULTIES[raceConfig.difficulty];
  const diffList = Object.values(DIFFICULTIES);
  const themeNames = Object.values(THEMES)
    .map((t) => t.shortLabel)
    .join(' · ');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    if (nameCheck.valid) {
      onStartRace();
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5 lg:p-6 pointer-events-none">
      {/* Top Bar: Brand Lockup + Utility Actions */}
      <div className="flex items-center justify-between gap-3 pointer-events-auto">
        <div className="flex items-center gap-3 bg-slate-950/88 border border-white/15 rounded-xl px-3.5 py-2 shadow-lg">
          <svg
            width="34"
            height="34"
            viewBox="0 0 40 40"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="40" height="40" rx="10" fill="#EF4444" />
            <path
              d="M7 25 L14 14 L29 14 L34 23 L30 27 L10 27 Z"
              fill="#F8FAFC"
            />
            <circle cx="14" cy="27" r="4.5" fill="#0F172A" stroke="#F59E0B" strokeWidth="2" />
            <circle cx="28" cy="27" r="4.5" fill="#0F172A" stroke="#F59E0B" strokeWidth="2" />
            <path d="M17 14 L22 9 L27 14" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          <div>
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-wide text-white leading-none whitespace-nowrap">
              TURBO GYRO KART 3D
            </h1>
            <p className="text-xs text-slate-300 mt-0.5 whitespace-nowrap">
              10 車同場競速 · 3 圈對決 · 體感陀螺儀
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] bg-slate-950/88 hover:bg-slate-900 border border-amber-400/35 text-amber-300 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Trophy className="w-4 h-4" />
            <span>前 5 名榜</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? '開啟音效與音樂' : '靜音'}
            className="flex items-center justify-center w-11 h-11 bg-slate-950/88 hover:bg-slate-900 border border-white/15 text-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5 text-rose-400" /> : <Volume2 className="w-5 h-5 text-cyan-400" />}
          </button>
        </div>
      </div>

      {/* Portrait hint banner */}
      {isPortrait && (
        <div className="mx-auto my-1 px-3 py-1 bg-slate-950/85 border border-cyan-400/30 rounded-lg text-xs text-cyan-200 pointer-events-auto text-center">
          建議將手機橫向握持，體驗更寬廣的 3D 賽道視野與陀螺儀操駕
        </div>
      )}

      {/* Main Setup Grid: Left Driver Card & Right Difficulty + Random Theme Info */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="w-full max-w-5xl mx-auto my-auto grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 max-h-[calc(100vh-135px)] overflow-y-auto custom-scroll pointer-events-auto pr-0.5"
      >
        {/* Left Panel: Driver Registration & Random Character Style */}
        <div className="lg:col-span-6 bg-slate-950/90 border border-white/15 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 shadow-2xl">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                賽車手登錄
              </h2>
              <span className="text-xs text-slate-400">支援中文 / 英文 / 數字</span>
            </div>

            {/* Name Input */}
            <div>
              <label htmlFor="driver-name" className="block text-xs font-medium text-slate-300 mb-1">
                駕駛員姓名（必填，請自行輸入）
              </label>
              <input
                id="driver-name"
                type="text"
                maxLength={12}
                required
                value={driverName}
                onChange={(e) => onDriverNameChange(e.target.value)}
                placeholder="請輸入中文、英文或數字"
                className={`w-full px-3.5 py-2.5 min-h-[44px] bg-slate-900 border rounded-xl text-sm sm:text-base text-white placeholder-slate-500 outline-none transition-colors ${
                  !nameCheck.valid && (driverName.length > 0 || submitAttempted)
                    ? 'border-rose-400 focus:border-rose-400'
                    : 'border-white/20 focus:border-cyan-400'
                }`}
              />
              {!nameCheck.valid && (driverName.length > 0 || submitAttempted) && (
                <p className="text-xs text-rose-400 mt-1">{nameCheck.error}</p>
              )}
            </div>

            {/* Gender / Character Type Selection */}
            <div>
              <span className="block text-xs font-medium text-slate-300 mb-1.5">
                性別與角色類型（依選擇隨機配對風格）
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['female', 'male', 'cartoon'] as Gender[]).map((g) => {
                  const active = gender === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => onGenderChange(g)}
                      className={`py-2.5 px-2 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {getGenderLabel(g)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Randomized Character Style Card */}
            <div className="bg-slate-900/95 border border-white/10 rounded-xl p-3 flex items-center gap-3.5">
              <AnimeAvatar gender={gender} style={style} size={68} className="shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <span className="font-bold text-amber-300">{styleDef.label}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">
                    {getStyleTitle(styleDef, gender)}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                  「{styleDef.quote}」
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <span
                    className="inline-block w-3.5 h-3.5 rounded-sm border border-white/30"
                    style={{ backgroundColor: styleDef.primaryColor }}
                  />
                  <span className="text-xs text-slate-400">角色與專屬卡丁車塗裝已登場</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onRerollStyle}
                title="重新隨機抽取人物風格"
                className="flex flex-col items-center justify-center gap-1 px-2.5 py-2 min-h-[44px] bg-slate-800 hover:bg-slate-700 border border-white/15 rounded-lg text-xs text-slate-200 transition-colors shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>換風格</span>
              </button>
            </div>
          </div>

          {/* Gyroscope & Start CTA */}
          <div className="space-y-2.5 pt-1 border-t border-white/10">
            <button
              type="button"
              onClick={onToggleGyro}
              className={`w-full flex items-center justify-center gap-2 py-2.5 px-3 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                gyroEnabled
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-slate-900 border-white/15 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Compass className="w-4 h-4 shrink-0" />
              <span>
                {gyroPermission === 'denied'
                  ? '陀螺儀權限被拒（改用按鈕）'
                  : gyroEnabled
                  ? '陀螺儀操控：已開啟'
                  : '開啟手機陀螺儀轉向'}
              </span>
            </button>

            <button
              type="submit"
              className={`w-full flex items-center justify-center gap-2 py-3.5 px-6 min-h-[52px] rounded-xl font-display text-lg font-bold tracking-wider transition-transform active:scale-[0.98] cursor-pointer ${
                nameCheck.valid
                  ? 'bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-600/30'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
              }`}
            >
              <Play className="w-5 h-5 fill-current" />
              <span>{nameCheck.valid ? '開始競速（3 圈 / 10 台對決）' : '請先輸入姓名後開始競速'}</span>
            </button>
          </div>
        </div>

        {/* Right Panel: Difficulty Selection + Automatic Random Scenic Theme */}
        <div className="lg:col-span-6 bg-slate-950/90 border border-white/15 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-2xl">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-amber-400" />
                <span>選擇賽道難度</span>
              </h2>
              <span className="text-xs text-slate-400">{diffCfg.turnSharpnessLabel}</span>
            </div>

            <div className="space-y-2.5">
              {diffList.map((d) => {
                const active = raceConfig.difficulty === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onDifficultyChange(d.id as Difficulty)}
                    className={`w-full p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div>
                      <div className="font-display text-base sm:text-lg font-bold">
                        {d.label}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {d.subtitle}
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-amber-300 whitespace-nowrap">
                      {d.turnSharpnessLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-slate-900/95 border border-cyan-400/25 rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-cyan-300">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>每場比賽自動隨機切換賽道風景</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              涵蓋：{themeNames}等 8 大主題世界，開賽時自動抽選登場，無須手動挑選。
            </p>
            <p className="text-xs text-slate-400">
              賽道外含草地、坡地、碎石、積水與泥巴區域，衝出道路將會減速。
            </p>
          </div>
        </div>
      </form>

      {/* Single flat control hint line */}
      <div className="text-center text-xs text-slate-300 bg-slate-950/80 border border-white/10 rounded-lg px-3 py-1.5 mx-auto pointer-events-auto">
        手機操作：陀螺儀左右傾斜轉向 + 前進/後退/左右按鈕 + 1 次加速器 · 電腦操作：WASD / 方向鍵 + Space 加速器 · Esc 暫停
      </div>
    </div>
  );
};
