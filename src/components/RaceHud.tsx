import React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  Flag,
  Pause,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { DIFFICULTIES, SURFACES, THEMES } from '../data/gameCatalog';
import type { CollisionSeverity, RaceConfig, RaceHudSnapshot } from '../types/game';
import { formatRaceTime } from '../utils/storage';

interface RaceHudProps {
  hud: RaceHudSnapshot;
  raceConfig: RaceConfig;
  gyroEnabled: boolean;
  muted: boolean;
  isPortrait: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onCalibrateGyro: () => void;
  onToggleGyro: () => void;
  onControlChange: (
    control: 'forward' | 'backward' | 'steerLeft' | 'steerRight',
    pressed: boolean
  ) => void;
  onTriggerNitro: () => void;
}

const COLLISION_LABELS: Record<CollisionSeverity, { title: string; colorClass: string }> = {
  none: { title: '', colorClass: '' },
  wobble: {
    title: '輕微碰撞 · 車輛左右搖擺',
    colorClass: 'bg-amber-950/90 border-amber-400 text-amber-200',
  },
  spin: {
    title: '中度碰撞 · 車輛轉圈失控！',
    colorClass: 'bg-orange-950/90 border-orange-400 text-orange-200',
  },
  offtrack: {
    title: '重度碰撞 · 跑至賽道外區域！',
    colorClass: 'bg-red-950/92 border-red-400 text-red-100',
  },
};

export const RaceHud: React.FC<RaceHudProps> = ({
  hud,
  raceConfig,
  gyroEnabled,
  muted,
  isPortrait,
  onPause,
  onToggleMute,
  onCalibrateGyro,
  onToggleGyro,
  onControlChange,
  onTriggerNitro,
}) => {
  const surfaceCfg = SURFACES[hud.surface];
  const isOfftrack = hud.surface !== 'road';
  const showCollision = hud.collisionBannerTimer > 0 && hud.collisionSeverity !== 'none';
  const collisionInfo = COLLISION_LABELS[hud.collisionSeverity];

  const pathPoints = hud.minimapPath
    .map((p) => `${(p.x * 100).toFixed(1)},${(p.y * 100).toFixed(1)}`)
    .join(' ');

  const bindTouchHold = (
    control: 'forward' | 'backward' | 'steerLeft' | 'steerRight'
  ) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      onControlChange(control, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onControlChange(control, false);
    },
    onPointerCancel: () => onControlChange(control, false),
    onLostPointerCapture: () => onControlChange(control, false),
  });

  return (
    <div className="fixed inset-0 z-20 overflow-hidden pointer-events-none flex flex-col justify-between p-2.5 sm:p-4 pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(0.625rem,env(safe-area-inset-bottom))] pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))]">
      {/* Top Status Cluster (<= 15% height, zero backdrop-filter) */}
      <div className="flex items-start justify-between gap-1.5 sm:gap-2 min-w-0">
        {/* Left: Rank + Lap + Timer */}
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 bg-slate-950/84 border border-white/15 rounded-xl px-2 sm:px-3 py-1.5 sm:py-2 shadow-lg">
          <div className="pr-2 sm:pr-2.5 border-r border-white/15 shrink-0">
            <div className="text-[10px] sm:text-xs text-slate-400">名次</div>
            <div className="font-display text-lg sm:text-2xl font-bold leading-none text-amber-400 font-mono-num">
              {hud.rank}
              <span className="text-[11px] sm:text-sm text-slate-400 font-normal">
                /{hud.totalRacers}
              </span>
            </div>
          </div>

          <div className="pr-2 sm:pr-2.5 border-r border-white/15 shrink-0">
            <div className="text-[10px] sm:text-xs text-slate-400">圈數</div>
            <div className="font-display text-base sm:text-xl font-bold leading-none text-white font-mono-num">
              {hud.lap}
              <span className="text-[11px] sm:text-sm text-slate-400 font-normal">
                /{hud.totalLaps}
              </span>
            </div>
          </div>

          <div className="min-w-0">
            <div className="text-[10px] sm:text-xs text-slate-400 truncate max-w-[96px] sm:max-w-none">
              {THEMES[raceConfig.theme].shortLabel} · {DIFFICULTIES[raceConfig.difficulty].label}
            </div>
            <div className="font-mono-num text-sm sm:text-lg font-bold leading-none text-cyan-300">
              {formatRaceTime(hud.elapsedMs)}
            </div>
          </div>
        </div>

        {/* Center Alerts: Off-track terrain or Collision warning */}
        <div className="hidden sm:flex flex-col items-center gap-1.5 max-w-sm">
          {showCollision && (
            <div
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-xs font-bold shadow-lg ${collisionInfo.colorClass}`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{collisionInfo.title}</span>
            </div>
          )}
          {isOfftrack && (
            <div className="flex items-center gap-2 px-3 py-1 bg-slate-950/88 border border-amber-400/50 rounded-lg text-xs font-semibold text-amber-300 shadow">
              <Flag className="w-3.5 h-3.5 shrink-0" />
              <span>{surfaceCfg.warningText}</span>
            </div>
          )}
        </div>

        {/* Right: Speedometer + Minimap + Pause / Mute */}
        <div className="flex items-start gap-1.5 sm:gap-2 shrink-0 pointer-events-auto">
          <div className="hidden md:flex flex-col items-end justify-center bg-slate-950/84 border border-white/15 rounded-xl px-3 py-2 shadow-lg">
            <span className="text-[10px] text-slate-400">目前時速</span>
            <span className="font-mono-num text-xl font-bold text-white leading-none">
              {hud.speedKmh}{' '}
              <span className="text-xs font-normal text-slate-400">km/h</span>
            </span>
          </div>

          {/* Minimap */}
          <div className="hidden sm:block w-20 h-20 bg-slate-950/84 border border-white/15 rounded-xl p-1.5 shadow-lg">
            <svg viewBox="0 0 100 100" className="w-full h-full">
              {pathPoints && (
                <polygon
                  points={pathPoints}
                  fill="none"
                  stroke="rgba(148,163,184,0.45)"
                  strokeWidth="6"
                  strokeLinejoin="round"
                />
              )}
              {hud.minimapDots.map((dot) => (
                <circle
                  key={dot.id}
                  cx={dot.x * 100}
                  cy={dot.y * 100}
                  r={dot.isPlayer ? 5.2 : 3.2}
                  fill={dot.isPlayer ? '#FACC15' : dot.color}
                  stroke={dot.isPlayer ? '#0F172A' : 'none'}
                  strokeWidth={dot.isPlayer ? 1.5 : 0}
                />
              ))}
            </svg>
          </div>

          <div className="flex flex-col sm:flex-row gap-1.5">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? '開啟聲音' : '靜音'}
              className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center bg-slate-950/84 hover:bg-slate-900 border border-white/15 rounded-xl text-white transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-400" />
              )}
            </button>

            <button
              type="button"
              onClick={onPause}
              className="h-10 sm:h-11 px-2.5 sm:px-3 flex items-center gap-1 sm:gap-1.5 bg-slate-950/84 hover:bg-slate-900 border border-white/15 rounded-xl text-xs sm:text-sm font-bold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pause className="w-4 h-4 shrink-0" />
              <span>暫停</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Compact Alerts Row */}
      <div className="sm:hidden flex flex-col items-center gap-1 mt-1">
        {showCollision && (
          <div
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-bold ${collisionInfo.colorClass}`}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{collisionInfo.title}</span>
          </div>
        )}
        {isOfftrack && (
          <div className="px-2.5 py-1 bg-slate-950/88 border border-amber-400/50 rounded-lg text-xs font-semibold text-amber-300">
            {surfaceCfg.warningText}
          </div>
        )}
      </div>

      {/* Center 3-Second Countdown Overlay */}
      {hud.phase === 'countdown' && (
        <div className="my-auto flex flex-col items-center justify-center">
          <div className="bg-slate-950/88 border-2 border-amber-400 rounded-2xl px-8 py-5 text-center shadow-2xl">
            <div className="text-xs font-semibold tracking-widest text-amber-300 mb-1">
              準備起跑
            </div>
            <div className="font-display text-6xl sm:text-7xl font-bold text-white font-mono-num leading-none">
              {hud.countdownValue > 0 ? hud.countdownValue : 'GO!'}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Controls: Dedicated stacked rows for portrait so buttons never overflow horizontally */}
      {isPortrait ? (
        <div className="mt-auto flex flex-col gap-2 w-full min-w-0">
          {/* Upper utility row: Speedometer + Gyro bar (left) and single-use Nitro (right) */}
          <div className="flex items-end justify-between gap-2 w-full min-w-0">
            <div className="flex flex-col items-start gap-1.5 min-w-0 pointer-events-auto">
              <div className="bg-slate-950/82 border border-white/15 rounded-xl px-2.5 py-1 flex items-baseline gap-1 shrink-0">
                <span className="font-mono-num text-base font-bold text-white leading-none">
                  {hud.speedKmh}
                </span>
                <span className="text-[10px] text-slate-400">km/h</span>
              </div>

              <div className="flex items-center gap-1 max-w-full bg-slate-950/82 border border-white/15 rounded-xl px-2 py-1.5">
                <button
                  type="button"
                  onClick={onToggleGyro}
                  className={`flex items-center gap-1 text-[11px] font-bold px-1.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    gyroEnabled
                      ? 'bg-emerald-500/25 text-emerald-300'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5 shrink-0" />
                  <span>{gyroEnabled ? '陀螺儀中' : '陀螺儀關'}</span>
                </button>

                {gyroEnabled && (
                  <>
                    <div className="w-10 h-2 bg-slate-800 rounded-full relative overflow-hidden shrink-0">
                      <div
                        className="absolute top-0 bottom-0 w-2 bg-cyan-400 rounded-full transition-transform duration-75"
                        style={{
                          left: 'calc(50% - 4px)',
                          transform: `translateX(${Math.round(hud.gyroEffectiveSteer * 16)}px)`,
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={onCalibrateGyro}
                      className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 px-1.5 py-0.5 bg-slate-800 rounded cursor-pointer whitespace-nowrap shrink-0"
                    >
                      校正
                    </button>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={hud.nitroUsed || hud.phase !== 'racing'}
              onPointerDown={(e) => {
                e.preventDefault();
                onTriggerNitro();
              }}
              className={`pointer-events-auto touch-control-btn shrink-0 px-3 h-14 min-w-[74px] flex flex-col items-center justify-center gap-0.5 rounded-2xl border-2 font-bold shadow-lg transition-transform cursor-pointer ${
                hud.nitroActive
                  ? 'bg-amber-500 border-yellow-200 text-slate-950 scale-105'
                  : hud.nitroUsed
                  ? 'bg-slate-900/75 border-white/10 text-slate-500 cursor-not-allowed'
                  : 'bg-amber-500/90 hover:bg-amber-400 active:scale-95 border-amber-200 text-slate-950'
              }`}
            >
              <Zap className="w-4 h-4 fill-current" />
              <span className="text-[11px] font-extrabold whitespace-nowrap leading-none">
                {hud.nitroActive ? '加速中' : hud.nitroUsed ? '已使用' : '加速器'}
              </span>
              {!hud.nitroUsed && (
                <span className="text-[9px] font-bold leading-none">限 1 次</span>
              )}
            </button>
          </div>

          {/* Primary thumb driving row: guaranteed to fit within 320px portrait screens */}
          <div className="flex items-end justify-between gap-1.5 w-full min-w-0 pointer-events-auto">
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                {...bindTouchHold('steerLeft')}
                aria-label="左轉"
                className="touch-control-btn w-14 h-14 flex flex-col items-center justify-center gap-0.5 bg-slate-950/84 active:bg-cyan-600/80 border-2 border-white/25 active:border-cyan-300 rounded-2xl text-white shadow-lg transition-transform active:scale-95 cursor-pointer"
              >
                <ArrowLeft className="w-6 h-6" />
                <span className="text-[10px] font-bold leading-none">左轉</span>
              </button>

              <button
                type="button"
                {...bindTouchHold('steerRight')}
                aria-label="右轉"
                className="touch-control-btn w-14 h-14 flex flex-col items-center justify-center gap-0.5 bg-slate-950/84 active:bg-cyan-600/80 border-2 border-white/25 active:border-cyan-300 rounded-2xl text-white shadow-lg transition-transform active:scale-95 cursor-pointer"
              >
                <ArrowRight className="w-6 h-6" />
                <span className="text-[10px] font-bold leading-none">右轉</span>
              </button>
            </div>

            <div className="flex items-end gap-1.5 shrink-0">
              <button
                type="button"
                {...bindTouchHold('backward')}
                aria-label="後退"
                className="touch-control-btn w-14 h-14 flex flex-col items-center justify-center gap-0.5 bg-slate-950/84 active:bg-rose-600/80 border-2 border-white/25 active:border-rose-300 rounded-2xl text-white shadow-lg transition-transform active:scale-95 cursor-pointer"
              >
                <ArrowDown className="w-6 h-6" />
                <span className="text-[10px] font-bold leading-none">後退</span>
              </button>

              <button
                type="button"
                {...bindTouchHold('forward')}
                aria-label="前進"
                className="touch-control-btn w-16 h-16 flex flex-col items-center justify-center gap-0.5 bg-emerald-600/90 active:bg-emerald-500 border-2 border-emerald-300 rounded-2xl text-white shadow-lg transition-transform active:scale-95 cursor-pointer"
              >
                <ArrowUp className="w-7 h-7" />
                <span className="text-xs font-extrabold leading-none">前進</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-auto flex items-end justify-between gap-2 sm:gap-4 w-full min-w-0">
          {/* Left Control Cluster: Left/Right Steering + Gyro Status & Calibrate */}
          <div className="flex flex-col gap-2 pointer-events-auto shrink-0">
            {/* Gyroscope mini bar */}
            <div className="flex items-center gap-1.5 bg-slate-950/82 border border-white/15 rounded-xl px-2.5 py-1.5">
              <button
                type="button"
                onClick={onToggleGyro}
                className={`flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  gyroEnabled
                    ? 'bg-emerald-500/25 text-emerald-300'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>{gyroEnabled ? '陀螺儀中' : '陀螺儀關'}</span>
              </button>

              {gyroEnabled && (
                <>
                  <div className="w-16 h-2 bg-slate-800 rounded-full relative overflow-hidden">
                    <div
                      className="absolute top-0 bottom-0 w-2 bg-cyan-400 rounded-full transition-transform duration-75"
                      style={{
                        left: 'calc(50% - 4px)',
                        transform: `translateX(${Math.round(hud.gyroEffectiveSteer * 26)}px)`,
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={onCalibrateGyro}
                    className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 px-1.5 py-0.5 bg-slate-800 rounded cursor-pointer whitespace-nowrap"
                  >
                    水平校正
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                {...bindTouchHold('steerLeft')}
                aria-label="左轉"
                className="touch-control-btn w-16 h-16 sm:w-20 sm:h-20 flex flex-col items-center justify-center gap-0.5 bg-slate-950/84 active:bg-cyan-600/80 border-2 border-white/25 active:border-cyan-300 rounded-2xl text-white shadow-lg transition-transform active:scale-95 cursor-pointer"
              >
                <ArrowLeft className="w-7 h-7 sm:w-8 sm:h-8" />
                <span className="text-[11px] font-bold">左轉</span>
              </button>

              <button
                type="button"
                {...bindTouchHold('steerRight')}
                aria-label="右轉"
                className="touch-control-btn w-16 h-16 sm:w-20 sm:h-20 flex flex-col items-center justify-center gap-0.5 bg-slate-950/84 active:bg-cyan-600/80 border-2 border-white/25 active:border-cyan-300 rounded-2xl text-white shadow-lg transition-transform active:scale-95 cursor-pointer"
              >
                <ArrowRight className="w-7 h-7 sm:w-8 sm:h-8" />
                <span className="text-[11px] font-bold">右轉</span>
              </button>
            </div>
          </div>

          {/* Center-bottom mobile speedometer (only on landscape phones wide enough) */}
          <div className="hidden sm:block md:hidden mb-1 bg-slate-950/82 border border-white/15 rounded-xl px-3 py-1.5 text-center shrink-0">
            <span className="font-mono-num text-lg font-bold text-white">
              {hud.speedKmh}
            </span>
            <span className="text-[10px] text-slate-400 ml-1">km/h</span>
          </div>

          {/* Right Control Cluster: Single-use Nitro + Reverse + Forward */}
          <div className="flex items-end gap-2 sm:gap-3 pointer-events-auto shrink-0">
            <button
              type="button"
              disabled={hud.nitroUsed || hud.phase !== 'racing'}
              onPointerDown={(e) => {
                e.preventDefault();
                onTriggerNitro();
              }}
              className={`touch-control-btn px-3 sm:px-3.5 h-16 sm:h-20 min-w-[74px] sm:min-w-[88px] flex flex-col items-center justify-center gap-0.5 rounded-2xl border-2 font-bold shadow-lg transition-transform cursor-pointer ${
                hud.nitroActive
                  ? 'bg-amber-500 border-yellow-200 text-slate-950 scale-105'
                  : hud.nitroUsed
                  ? 'bg-slate-900/75 border-white/10 text-slate-500 cursor-not-allowed'
                  : 'bg-amber-500/90 hover:bg-amber-400 active:scale-95 border-amber-200 text-slate-950'
              }`}
            >
              <Zap className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
              <span className="text-xs font-extrabold whitespace-nowrap">
                {hud.nitroActive ? '加速中' : hud.nitroUsed ? '已使用' : '加速器'}
              </span>
              {!hud.nitroUsed && (
                <span className="text-[10px] font-bold leading-none">限 1 次</span>
              )}
            </button>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                {...bindTouchHold('backward')}
                aria-label="後退"
                className="touch-control-btn w-15 h-16 sm:w-18 sm:h-20 flex flex-col items-center justify-center gap-0.5 bg-slate-950/84 active:bg-rose-600/80 border-2 border-white/25 active:border-rose-300 rounded-2xl text-white shadow-lg transition-transform active:scale-95 cursor-pointer"
              >
                <ArrowDown className="w-6 h-6 sm:w-7 sm:h-7" />
                <span className="text-[11px] font-bold">後退</span>
              </button>

              <button
                type="button"
                {...bindTouchHold('forward')}
                aria-label="前進"
                className="touch-control-btn w-18 h-18 sm:w-22 sm:h-24 flex flex-col items-center justify-center gap-0.5 bg-emerald-600/90 active:bg-emerald-500 border-2 border-emerald-300 rounded-2xl text-white shadow-lg transition-transform active:scale-95 cursor-pointer"
              >
                <ArrowUp className="w-7 h-7 sm:w-8 sm:h-8" />
                <span className="text-xs font-extrabold">前進</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
