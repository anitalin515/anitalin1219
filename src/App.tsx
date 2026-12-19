import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FinishModal, LeaderboardModal, PauseModal } from './components/Overlays';
import { RaceHud } from './components/RaceHud';
import { SetupScreen } from './components/SetupScreen';
import {
  createDriverProfile,
  generateAiDrivers,
  pickRandomStyleForGender,
  THEMES,
  TOTAL_LAPS,
  TOTAL_RACERS,
  validateDriverName,
} from './data/gameCatalog';
import { RaceEngine } from './engine/RaceEngine';
import type {
  CharacterStyle,
  CollisionSeverity,
  ControlInputState,
  Difficulty,
  GamePhase,
  Gender,
  LeaderboardEntry,
  RaceConfig,
  RaceHudSnapshot,
  RaceResultRacer,
  SurfaceType,
  ThemeId,
} from './types/game';
import { soundEngine } from './utils/audio';
import {
  computeCalibratedSteer,
  extractTiltAngle,
  type GyroPermissionState,
  isGyroSupported,
  requestGyroPermission,
} from './utils/gyroscope';
import {
  clearLeaderboard,
  loadDriverPref,
  loadLeaderboard,
  saveDriverPref,
  saveLeaderboardEntry,
} from './utils/storage';

const INITIAL_HUD: RaceHudSnapshot = {
  phase: 'setup',
  countdownValue: 3,
  rank: 1,
  totalRacers: TOTAL_RACERS,
  lap: 1,
  totalLaps: TOTAL_LAPS,
  speedKmh: 0,
  elapsedMs: 0,
  nitroUsed: false,
  nitroActive: false,
  nitroRemainingRatio: 0,
  surface: 'road',
  collisionSeverity: 'none',
  collisionBannerTimer: 0,
  minimapDots: [],
  minimapPath: [],
  standings: [],
  gyroRawAngle: 0,
  gyroEffectiveSteer: 0,
};

const THEME_IDS = Object.keys(THEMES) as ThemeId[];

function pickRandomTheme(exclude?: ThemeId): ThemeId {
  const pool = exclude ? THEME_IDS.filter((id) => id !== exclude) : THEME_IDS;
  return pool[Math.floor(Math.random() * pool.length)];
}

export default function App() {
  const savedPref = useMemo(() => loadDriverPref(), []);

  const [driverName, setDriverName] = useState<string>(
    savedPref.name || '極速小風'
  );
  const [gender, setGender] = useState<Gender>(savedPref.gender);
  const [style, setStyle] = useState<CharacterStyle>(() =>
    pickRandomStyleForGender(savedPref.gender)
  );
  const [raceConfig, setRaceConfig] = useState<RaceConfig>(() => ({
    difficulty: 'normal',
    theme: pickRandomTheme(),
  }));

  const [phase, setPhase] = useState<GamePhase>('setup');
  const [hud, setHud] = useState<RaceHudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState<boolean>(false);
  const [gyroEnabled, setGyroEnabled] = useState<boolean>(() =>
    isGyroSupported() && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)
  );
  const [gyroPermission, setGyroPermission] =
    useState<GyroPermissionState>('unknown');
  const [toastMsg, setToastMsg] = useState<string>('');
  const [isPortrait, setIsPortrait] = useState<boolean>(
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() =>
    loadLeaderboard()
  );
  const [showLeaderboard, setShowLeaderboard] = useState<boolean>(false);
  const [finishData, setFinishData] = useState<{
    standings: RaceResultRacer[];
    playerFinishTimeMs: number;
    newRecordRankIndex: number;
  } | null>(null);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RaceEngine | null>(null);
  const aiDriversRef = useRef(generateAiDrivers());
  const phaseRef = useRef<GamePhase>('setup');
  phaseRef.current = phase;

  const inputStateRef = useRef<ControlInputState>({
    forward: false,
    backward: false,
    steerLeft: false,
    steerRight: false,
    gyroEnabled,
    gyroSteer: 0,
    nitroRequested: false,
  });

  const zeroGyroAngleRef = useRef<number>(0);
  const latestGyroRawRef = useRef<number>(0);
  const smoothedGyroSteerRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 2200);
  }, []);

  // Track latest race config & driver refs for finish callback
  const latestMetaRef = useRef({
    driverName,
    gender,
    style,
    raceConfig,
  });
  latestMetaRef.current = { driverName, gender, style, raceConfig };

  // Viewport orientation detection
  useEffect(() => {
    const onResize = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Mount isolated Three.js RaceEngine once
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new RaceEngine(container, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onCountdownTick: (val) => {
        soundEngine.playCountdown(val);
      },
      onRaceStart: () => {
        setPhase('racing');
        soundEngine.startBgm();
      },
      onLapComplete: () => {
        soundEngine.playLapComplete();
      },
      onCollision: (severity: CollisionSeverity) => {
        soundEngine.playCollision(severity);
      },
      onSurfaceChange: (surface: SurfaceType) => {
        soundEngine.playSurfaceCue(surface);
      },
      onNitroTrigger: () => {
        soundEngine.playNitro();
      },
      onEngineRpm: (speedRatio, nitroActive) => {
        soundEngine.updateEngineRpm(speedRatio, nitroActive);
      },
      onRaceFinished: (standings, playerFinishTimeMs) => {
        setPhase('finished');
        soundEngine.stopBgm();
        soundEngine.playVictoryFanfare();

        const meta = latestMetaRef.current;
        const player = standings.find((s) => s.isPlayer);
        const { entries, newRankIndex } = saveLeaderboardEntry({
          playerName: meta.driverName.trim(),
          gender: meta.gender,
          style: meta.style,
          difficulty: meta.raceConfig.difficulty,
          theme: meta.raceConfig.theme,
          finishTimeMs: Math.round(playerFinishTimeMs),
          rank: player?.rank ?? 1,
        });
        setLeaderboard(entries);
        setFinishData({
          standings,
          playerFinishTimeMs,
          newRecordRankIndex: newRankIndex,
        });
      },
    });

    engineRef.current = engine;

    return () => {
      soundEngine.stopBgm();
      soundEngine.updateEngineRpm(0, false);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync 3D preview when in 'setup' and visual track/kart choices change
  useEffect(() => {
    if (phase !== 'setup' || !engineRef.current) return;
    const playerDriver = createDriverProfile(
      driverName.trim() || 'Player',
      gender,
      style,
      true,
      1
    );
    engineRef.current.loadRaceSetup(raceConfig, [
      playerDriver,
      ...aiDriversRef.current,
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, raceConfig.difficulty, raceConfig.theme, gender, style]);

  // Sync gyroEnabled flag to engine
  useEffect(() => {
    inputStateRef.current.gyroEnabled = gyroEnabled;
    engineRef.current?.updateInput({ gyroEnabled });
  }, [gyroEnabled]);

  // DeviceOrientation listener for mobile gyroscope steering
  useEffect(() => {
    if (!gyroEnabled || !isGyroSupported()) return;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      const raw = extractTiltAngle(e);
      latestGyroRawRef.current = raw;
      const steer = computeCalibratedSteer(raw, zeroGyroAngleRef.current);
      smoothedGyroSteerRef.current =
        smoothedGyroSteerRef.current * 0.65 + steer * 0.35;
      inputStateRef.current.gyroSteer = smoothedGyroSteerRef.current;
      engineRef.current?.updateInput(
        { gyroSteer: smoothedGyroSteerRef.current },
        raw
      );
    };

    window.addEventListener('deviceorientation', handleOrientation);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [gyroEnabled]);

  // Keyboard controls for desktop + blur safety
  useEffect(() => {
    const clearHeld = () => {
      inputStateRef.current.forward = false;
      inputStateRef.current.backward = false;
      inputStateRef.current.steerLeft = false;
      inputStateRef.current.steerRight = false;
      engineRef.current?.updateInput({
        forward: false,
        backward: false,
        steerLeft: false,
        steerRight: false,
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const currPhase = phaseRef.current;
      if (currPhase !== 'racing' && currPhase !== 'countdown') return;

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (currPhase === 'racing') {
          e.preventDefault();
          clearHeld();
          setPhase('paused');
          engineRef.current?.setPhase('paused');
          soundEngine.stopBgm();
        }
        return;
      }

      let changed = false;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        inputStateRef.current.forward = true;
        changed = true;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        inputStateRef.current.backward = true;
        changed = true;
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        inputStateRef.current.steerLeft = true;
        changed = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        inputStateRef.current.steerRight = true;
        changed = true;
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (currPhase === 'racing') {
          engineRef.current?.triggerNitro();
        }
        return;
      }

      if (changed) {
        e.preventDefault();
        engineRef.current?.updateInput({
          forward: inputStateRef.current.forward,
          backward: inputStateRef.current.backward,
          steerLeft: inputStateRef.current.steerLeft,
          steerRight: inputStateRef.current.steerRight,
        });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      let changed = false;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        inputStateRef.current.forward = false;
        changed = true;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        inputStateRef.current.backward = false;
        changed = true;
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        inputStateRef.current.steerLeft = false;
        changed = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        inputStateRef.current.steerRight = false;
        changed = true;
      }

      if (changed) {
        engineRef.current?.updateInput({
          forward: inputStateRef.current.forward,
          backward: inputStateRef.current.backward,
          steerLeft: inputStateRef.current.steerLeft,
          steerRight: inputStateRef.current.steerRight,
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeld);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeld);
    };
  }, []);

  const handleGenderChange = (nextGender: Gender) => {
    setGender(nextGender);
    setStyle(pickRandomStyleForGender(nextGender));
  };

  const handleRerollStyle = () => {
    setStyle((prev) => pickRandomStyleForGender(gender, prev));
  };

  const handleToggleMute = () => {
    soundEngine.unlock();
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleToggleGyro = async () => {
    if (!isGyroSupported()) {
      showToast('此裝置不支援陀螺儀，請使用螢幕按鈕或鍵盤操控');
      setGyroEnabled(false);
      return;
    }
    if (!gyroEnabled) {
      const perm = await requestGyroPermission();
      setGyroPermission(perm);
      if (perm === 'denied' || perm === 'unsupported') {
        setGyroEnabled(false);
        showToast('無法取得陀螺儀權限，請改用按鈕操控');
        return;
      }
      zeroGyroAngleRef.current = latestGyroRawRef.current;
      setGyroEnabled(true);
      showToast('已開啟陀螺儀並校正水平基準');
    } else {
      setGyroEnabled(false);
    }
  };

  const handleCalibrateGyro = () => {
    zeroGyroAngleRef.current = latestGyroRawRef.current;
    smoothedGyroSteerRef.current = 0;
    engineRef.current?.updateInput({ gyroSteer: 0 });
    showToast('已完成陀螺儀水平基準校正');
  };

  const startRaceFlow = async () => {
    const check = validateDriverName(driverName);
    if (!check.valid) return;

    soundEngine.unlock();
    saveDriverPref({ name: driverName.trim(), gender });

    // Request iOS gyro permission on user click if enabled
    if (gyroEnabled && gyroPermission === 'unknown') {
      const perm = await requestGyroPermission();
      setGyroPermission(perm);
      if (perm === 'denied' || perm === 'unsupported') {
        setGyroEnabled(false);
      } else {
        zeroGyroAngleRef.current = latestGyroRawRef.current;
      }
    } else if (gyroEnabled) {
      zeroGyroAngleRef.current = latestGyroRawRef.current;
    }

    setFinishData(null);
    const nextConfig: RaceConfig = {
      difficulty: raceConfig.difficulty,
      theme: pickRandomTheme(raceConfig.theme),
    };
    setRaceConfig(nextConfig);

    aiDriversRef.current = generateAiDrivers();
    const playerDriver = createDriverProfile(
      driverName.trim(),
      gender,
      style,
      true,
      1
    );

    if (engineRef.current) {
      engineRef.current.loadRaceSetup(nextConfig, [
        playerDriver,
        ...aiDriversRef.current,
      ]);
      setPhase('countdown');
      engineRef.current.startCountdown();
    }
  };

  const handleControlChange = (
    control: 'forward' | 'backward' | 'steerLeft' | 'steerRight',
    pressed: boolean
  ) => {
    soundEngine.unlock();
    inputStateRef.current[control] = pressed;
    engineRef.current?.updateInput({ [control]: pressed });
  };

  const handleTriggerNitro = () => {
    soundEngine.unlock();
    engineRef.current?.triggerNitro();
  };

  const handlePause = () => {
    if (phase !== 'racing') return;
    setPhase('paused');
    engineRef.current?.setPhase('paused');
    soundEngine.stopBgm();
  };

  const handleResume = () => {
    setPhase('racing');
    engineRef.current?.setPhase('racing');
    soundEngine.startBgm();
  };

  const handleGiveUp = () => {
    soundEngine.stopBgm();
    soundEngine.updateEngineRpm(0, false);
    setFinishData(null);
    setPhase('setup');
    engineRef.current?.setPhase('setup');
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Isolated 3D WebGL Viewport Container */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 z-0 w-full h-full"
        aria-label="3D 賽車遊戲畫面"
      />

      {/* Setup / Title Screen */}
      {phase === 'setup' && (
        <SetupScreen
          driverName={driverName}
          onDriverNameChange={setDriverName}
          gender={gender}
          onGenderChange={handleGenderChange}
          style={style}
          onRerollStyle={handleRerollStyle}
          raceConfig={raceConfig}
          onDifficultyChange={(difficulty: Difficulty) =>
            setRaceConfig((prev) => ({ ...prev, difficulty }))
          }
          gyroEnabled={gyroEnabled}
          gyroPermission={gyroPermission}
          onToggleGyro={handleToggleGyro}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onStartRace={startRaceFlow}
          isPortrait={isPortrait}
        />
      )}

      {/* Active Race & Countdown HUD */}
      {(phase === 'countdown' || phase === 'racing') && (
        <RaceHud
          hud={hud}
          raceConfig={raceConfig}
          gyroEnabled={gyroEnabled}
          muted={muted}
          isPortrait={isPortrait}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
          onCalibrateGyro={handleCalibrateGyro}
          onToggleGyro={handleToggleGyro}
          onControlChange={handleControlChange}
          onTriggerNitro={handleTriggerNitro}
        />
      )}

      {/* Pause Modal */}
      {phase === 'paused' && (
        <PauseModal
          muted={muted}
          gyroEnabled={gyroEnabled}
          onToggleMute={handleToggleMute}
          onCalibrateGyro={handleCalibrateGyro}
          onResume={handleResume}
          onRestart={startRaceFlow}
          onGiveUp={handleGiveUp}
        />
      )}

      {/* Race Finish / Podium Modal */}
      {phase === 'finished' && finishData && (
        <FinishModal
          standings={finishData.standings}
          playerFinishTimeMs={finishData.playerFinishTimeMs}
          newRecordRankIndex={finishData.newRecordRankIndex}
          raceConfig={raceConfig}
          onPlayAgain={startRaceFlow}
          onBackToSetup={handleGiveUp}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
        />
      )}

      {/* Top 5 Local Leaderboard Modal */}
      {showLeaderboard && (
        <LeaderboardModal
          entries={leaderboard}
          onClose={() => setShowLeaderboard(false)}
          onClear={() => {
            clearLeaderboard();
            setLeaderboard([]);
          }}
        />
      )}

      {/* Transient calibration / gyro toast */}
      {toastMsg && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-slate-900 border border-cyan-400/50 text-cyan-200 text-xs sm:text-sm font-semibold rounded-xl shadow-xl pointer-events-none whitespace-nowrap">
          {toastMsg}
        </div>
      )}
    </main>
  );
}
