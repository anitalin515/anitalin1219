export type Gender = 'male' | 'female' | 'cartoon';

export type CharacterStyle = 'cute' | 'youthful' | 'sexy' | 'handsome' | 'elite';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type ThemeId =
  | 'beach'
  | 'sky'
  | 'relaxing'
  | 'lakeside'
  | 'national'
  | 'mountain'
  | 'tech'
  | 'town';

export type SurfaceType = 'road' | 'grass' | 'slope' | 'gravel' | 'puddle' | 'mud';

export type CollisionSeverity = 'none' | 'wobble' | 'spin' | 'offtrack';

export type GamePhase =
  | 'setup'
  | 'countdown'
  | 'racing'
  | 'paused'
  | 'finished'
  | 'abandoned';

export interface DriverProfile {
  id: string;
  name: string;
  gender: Gender;
  style: CharacterStyle;
  isPlayer: boolean;
  carNumber: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  suitColor: string;
  hairColor: string;
  title: string;
}

export interface RaceConfig {
  difficulty: Difficulty;
  theme: ThemeId;
}

export interface ControlInputState {
  forward: boolean;
  backward: boolean;
  steerLeft: boolean;
  steerRight: boolean;
  gyroEnabled: boolean;
  gyroSteer: number; // -1 (left) to +1 (right)
  nitroRequested: boolean;
}

export interface MinimapDot {
  id: string;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  color: string;
  isPlayer: boolean;
}

export interface RaceResultRacer {
  id: string;
  name: string;
  gender: Gender;
  style: CharacterStyle;
  isPlayer: boolean;
  rank: number;
  finishTimeMs: number | null;
  carNumber: number;
  primaryColor: string;
}

export interface RaceHudSnapshot {
  phase: GamePhase;
  countdownValue: number; // 3, 2, 1, 0 (GO)
  rank: number;
  totalRacers: number;
  lap: number;
  totalLaps: number;
  speedKmh: number;
  elapsedMs: number;
  nitroUsed: boolean;
  nitroActive: boolean;
  nitroRemainingRatio: number;
  surface: SurfaceType;
  collisionSeverity: CollisionSeverity;
  collisionBannerTimer: number;
  minimapDots: MinimapDot[];
  minimapPath: Array<{ x: number; y: number }>;
  standings: RaceResultRacer[];
  gyroRawAngle: number;
  gyroEffectiveSteer: number;
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  gender: Gender;
  style: CharacterStyle;
  difficulty: Difficulty;
  theme: ThemeId;
  finishTimeMs: number;
  rank: number;
  recordedAt: string;
}
