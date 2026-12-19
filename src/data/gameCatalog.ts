import type {
  CharacterStyle,
  Difficulty,
  DriverProfile,
  Gender,
  SurfaceType,
  ThemeId,
} from '../types/game';

export const TOTAL_LAPS = 3;
export const TOTAL_RACERS = 10;

export interface StyleDefinition {
  id: CharacterStyle;
  label: string;
  maleTitle: string;
  femaleTitle: string;
  cartoonTitle: string;
  quote: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  suitColor: string;
  hairColorMale: string;
  hairColorFemale: string;
  hairColorCartoon: string;
  badgeColor: string;
}

export const CHARACTER_STYLES: Record<CharacterStyle, StyleDefinition> = {
  cute: {
    id: 'cute',
    label: '可愛風',
    maleTitle: '糖霜萌星車手',
    femaleTitle: '草莓甜心車手',
    cartoonTitle: '棉花糖萌熊寶',
    quote: '可愛就是最高時速的秘密武器！',
    primaryColor: '#FF6B9D',
    secondaryColor: '#FFF0F6',
    accentColor: '#FFD166',
    suitColor: '#FF85B3',
    hairColorMale: '#F59E0B',
    hairColorFemale: '#FB7185',
    hairColorCartoon: '#FDE047',
    badgeColor: '#F472B6',
  },
  youthful: {
    id: 'youthful',
    label: '青春風',
    maleTitle: '晴空熱血新星',
    femaleTitle: '微風元氣少女',
    cartoonTitle: '閃電元氣小獸',
    quote: '迎著海風與陽光，全速衝破終點線！',
    primaryColor: '#0EA5E9',
    secondaryColor: '#E0F2FE',
    accentColor: '#FACC15',
    suitColor: '#0284C7',
    hairColorMale: '#1E293B',
    hairColorFemale: '#D97706',
    hairColorCartoon: '#38BDF8',
    badgeColor: '#38BDF8',
  },
  sexy: {
    id: 'sexy',
    label: '性感風',
    maleTitle: '魅夜紅蓮車神',
    femaleTitle: '緋紅魅影女王',
    cartoonTitle: '俏皮紅心小狐',
    quote: '連尾燈的殘影，都讓人移不開視線。',
    primaryColor: '#E11D48',
    secondaryColor: '#1E1B2E',
    accentColor: '#F43F5E',
    suitColor: '#881337',
    hairColorMale: '#4C1D95',
    hairColorFemale: '#BE123C',
    hairColorCartoon: '#FB7185',
    badgeColor: '#FB7185',
  },
  handsome: {
    id: 'handsome',
    label: '帥氣風',
    maleTitle: '疾風銀翼騎士',
    femaleTitle: '酷颯烈焰女爵',
    cartoonTitle: '旋風酷狼隊長',
    quote: '彎道超車只需要一秒鐘的帥氣。',
    primaryColor: '#F97316',
    secondaryColor: '#0F172A',
    accentColor: '#38BDF8',
    suitColor: '#1E293B',
    hairColorMale: '#0F172A',
    hairColorFemale: '#334155',
    hairColorCartoon: '#FB923C',
    badgeColor: '#FB923C',
  },
  elite: {
    id: 'elite',
    label: '精英風',
    maleTitle: '皇家金冠王牌',
    femaleTitle: '極智白金領航',
    cartoonTitle: '星冠機甲小貓',
    quote: '精準路線與零失誤，才是王者的標準。',
    primaryColor: '#7C3AED',
    secondaryColor: '#F8FAFC',
    accentColor: '#F59E0B',
    suitColor: '#312E81',
    hairColorMale: '#CBD5E1',
    hairColorFemale: '#E2E8F0',
    hairColorCartoon: '#A78BFA',
    badgeColor: '#A78BFA',
  },
};

export const STYLE_WEIGHTS_BY_GENDER: Record<Gender, CharacterStyle[]> = {
  female: ['cute', 'youthful', 'sexy', 'handsome', 'elite'],
  male: ['handsome', 'youthful', 'elite', 'cute', 'sexy'],
  cartoon: ['cute', 'youthful', 'handsome', 'elite', 'sexy'],
};

export function getGenderLabel(gender: Gender): string {
  if (gender === 'male') return '男性車手';
  if (gender === 'cartoon') return '卡通人物';
  return '女性車手';
}

export function getStyleTitle(def: StyleDefinition, gender: Gender): string {
  if (gender === 'male') return def.maleTitle;
  if (gender === 'cartoon') return def.cartoonTitle;
  return def.femaleTitle;
}

export function getStyleHairColor(def: StyleDefinition, gender: Gender): string {
  if (gender === 'male') return def.hairColorMale;
  if (gender === 'cartoon') return def.hairColorCartoon;
  return def.hairColorFemale;
}

export function pickRandomStyleForGender(
  gender: Gender,
  exclude?: CharacterStyle
): CharacterStyle {
  const pool = STYLE_WEIGHTS_BY_GENDER[gender].filter((s) => s !== exclude);
  return pool[Math.floor(Math.random() * pool.length)];
}

export function createDriverProfile(
  name: string,
  gender: Gender,
  style: CharacterStyle,
  isPlayer: boolean,
  carNumber: number
): DriverProfile {
  const def = CHARACTER_STYLES[style];
  return {
    id: isPlayer ? 'player' : `ai-${carNumber}`,
    name,
    gender,
    style,
    isPlayer,
    carNumber,
    primaryColor: def.primaryColor,
    secondaryColor: def.secondaryColor,
    accentColor: def.accentColor,
    suitColor: def.suitColor,
    hairColor: getStyleHairColor(def, gender),
    title: getStyleTitle(def, gender),
  };
}

const AI_ROSTER_SEEDS: Array<{ name: string; gender: Gender }> = [
  { name: '星野凜', gender: 'female' },
  { name: 'LeoKaze', gender: 'male' },
  { name: '波波熊', gender: 'cartoon' },
  { name: '龍崎隼', gender: 'male' },
  { name: 'Mina88', gender: 'female' },
  { name: '皮皮兔', gender: 'cartoon' },
  { name: '蘇菲亞', gender: 'female' },
  { name: 'Kenji09', gender: 'male' },
  { name: '霧島櫻', gender: 'female' },
];

const AI_CAR_PALETTES = [
  ['#22C55E', '#ECFDF5', '#FACC15'],
  ['#3B82F6', '#EFF6FF', '#22D3EE'],
  ['#EAB308', '#1E293B', '#EF4444'],
  ['#14B8A6', '#0F172A', '#A3E635'],
  ['#EC4899', '#31102F', '#38BDF8'],
  ['#6366F1', '#EEF2FF', '#F59E0B'],
  ['#EF4444', '#FEF2F2', '#FDE047'],
  ['#8B5CF6', '#1E1B4B', '#2DD4BF'],
  ['#10B981', '#064E3B', '#FBBF24'],
];

export function generateAiDrivers(): DriverProfile[] {
  const styles: CharacterStyle[] = ['cute', 'youthful', 'sexy', 'handsome', 'elite'];
  return AI_ROSTER_SEEDS.map((seed, idx) => {
    const style = styles[(idx * 2 + Math.floor(Math.random() * 5)) % styles.length];
    const base = createDriverProfile(seed.name, seed.gender, style, false, idx + 2);
    const palette = AI_CAR_PALETTES[idx % AI_CAR_PALETTES.length];
    return {
      ...base,
      primaryColor: palette[0],
      secondaryColor: palette[1],
      accentColor: palette[2],
    };
  });
}

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  subtitle: string;
  roadHalfWidth: number;
  shoulderWidth: number;
  playerMaxSpeed: number; // world units/sec (~1.6 -> km/h display)
  aiMinSpeedFactor: number;
  aiMaxSpeedFactor: number;
  hillScale: number;
  turnSharpnessLabel: string;
}

export const DIFFICULTIES: Record<Difficulty, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: '簡易',
    subtitle: '寬敞大道、柔和彎道，輕鬆體驗體感過彎',
    roadHalfWidth: 11.5,
    shoulderWidth: 11,
    playerMaxSpeed: 68,
    aiMinSpeedFactor: 0.78,
    aiMaxSpeedFactor: 0.94,
    hillScale: 0.45,
    turnSharpnessLabel: '寬闊緩彎',
  },
  normal: {
    id: 'normal',
    label: '一般',
    subtitle: '連續 S 彎與坡地起伏，考驗節奏與超車路線',
    roadHalfWidth: 9.6,
    shoulderWidth: 10.5,
    playerMaxSpeed: 74,
    aiMinSpeedFactor: 0.85,
    aiMaxSpeedFactor: 0.99,
    hillScale: 0.85,
    turnSharpnessLabel: '雙重 S 彎',
  },
  hard: {
    id: 'hard',
    label: '困難',
    subtitle: '狹窄髮夾彎與陡峭坡道，極限閃避碎石泥濘',
    roadHalfWidth: 8.1,
    shoulderWidth: 10,
    playerMaxSpeed: 80,
    aiMinSpeedFactor: 0.91,
    aiMaxSpeedFactor: 1.045,
    hillScale: 1.3,
    turnSharpnessLabel: '急彎坡道',
  },
};

export interface ThemeConfig {
  id: ThemeId;
  label: string;
  shortLabel: string;
  description: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  groundBase: string;
  roadTint: string;
  curbA: string;
  curbB: string;
  accentPropColor: string;
  secondaryPropColor: string;
  isNightOrTech?: boolean;
}

export const THEMES: Record<ThemeId, ThemeConfig> = {
  beach: {
    id: 'beach',
    label: '海灘碧海',
    shortLabel: '海灘',
    description: '金黃沙灘與椰林海岸線，蔚藍海浪拍打賽道邊緣',
    skyTop: '#0284C7',
    skyBottom: '#BAE6FD',
    fogColor: '#BAE6FD',
    fogDensity: 0.0014,
    sunColor: '#FFF7ED',
    sunIntensity: 1.85,
    hemiSky: '#7DD3FC',
    hemiGround: '#FCD34D',
    groundBase: '#F6D38D',
    roadTint: '#3B4252',
    curbA: '#F97316',
    curbB: '#FFFBEB',
    accentPropColor: '#16A34A',
    secondaryPropColor: '#0EA5E9',
  },
  sky: {
    id: 'sky',
    label: '藍天白雲',
    shortLabel: '藍天白雲',
    description: '高空雲海晴朗高原，巨型積雲與熱氣球點綴天際',
    skyTop: '#2563EB',
    skyBottom: '#E0F2FE',
    fogColor: '#DBEAFE',
    fogDensity: 0.0013,
    sunColor: '#FFFFFF',
    sunIntensity: 1.9,
    hemiSky: '#93C5FD',
    hemiGround: '#86EFAC',
    groundBase: '#6EE7B7',
    roadTint: '#334155',
    curbA: '#38BDF8',
    curbB: '#FFFFFF',
    accentPropColor: '#FFFFFF',
    secondaryPropColor: '#F43F5E',
  },
  relaxing: {
    id: 'relaxing',
    label: '悠閒田園',
    shortLabel: '悠閒',
    description: '柔和陽光灑落風車與繽紛花田，療癒系郊外奔馳',
    skyTop: '#38BDF8',
    skyBottom: '#FEF9C3',
    fogColor: '#ECFCCB',
    fogDensity: 0.0015,
    sunColor: '#FEF08A',
    sunIntensity: 1.75,
    hemiSky: '#BAE6FD',
    hemiGround: '#A3E635',
    groundBase: '#74B84D',
    roadTint: '#3F444E',
    curbA: '#84CC16',
    curbB: '#FEFCE8',
    accentPropColor: '#F59E0B',
    secondaryPropColor: '#F472B6',
  },
  lakeside: {
    id: 'lakeside',
    label: '輕鬆湖畔',
    shortLabel: '輕鬆',
    description: '靜謐粉彩夕照湖面與木棧碼頭，輕鬆寫意的環湖公路',
    skyTop: '#6366F1',
    skyBottom: '#FDBA74',
    fogColor: '#FED7AA',
    fogDensity: 0.0016,
    sunColor: '#FFEDD5',
    sunIntensity: 1.65,
    hemiSky: '#FDBA74',
    hemiGround: '#34D399',
    groundBase: '#4D9B78',
    roadTint: '#374151',
    curbA: '#FB923C',
    curbB: '#F8FAFC',
    accentPropColor: '#14B8A6',
    secondaryPropColor: '#F59E0B',
  },
  national: {
    id: 'national',
    label: '國家慶典大道',
    shortLabel: '國家',
    description: '旗海飄揚與盛大看台拱門，國際級冠軍錦標賽氛圍',
    skyTop: '#1D4ED8',
    skyBottom: '#DBEAFE',
    fogColor: '#DBEAFE',
    fogDensity: 0.0014,
    sunColor: '#FFFBEB',
    sunIntensity: 1.85,
    hemiSky: '#93C5FD',
    hemiGround: '#4ADE80',
    groundBase: '#4B8B5A',
    roadTint: '#2B303A',
    curbA: '#EF4444',
    curbB: '#FFFFFF',
    accentPropColor: '#DC2626',
    secondaryPropColor: '#FACC15',
  },
  mountain: {
    id: 'mountain',
    label: '山邊峽谷',
    shortLabel: '山邊',
    description: '壯麗層巒岩壁與高山針葉林，險峻刺激的盤山賽道',
    skyTop: '#0369A1',
    skyBottom: '#CBD5E1',
    fogColor: '#CBD5E1',
    fogDensity: 0.0017,
    sunColor: '#FEF3C7',
    sunIntensity: 1.8,
    hemiSky: '#BAE6FD',
    hemiGround: '#57534E',
    groundBase: '#6B705C',
    roadTint: '#373D47',
    curbA: '#EAB308',
    curbB: '#1E293B',
    accentPropColor: '#15803D',
    secondaryPropColor: '#78716C',
  },
  tech: {
    id: 'tech',
    label: '未來科技',
    shortLabel: '科技',
    description: '霓虹能量柱與全息光門環繞，賽博高速競速迴路',
    skyTop: '#020617',
    skyBottom: '#1E1B4B',
    fogColor: '#0F172A',
    fogDensity: 0.0019,
    sunColor: '#67E8F9',
    sunIntensity: 1.6,
    hemiSky: '#38BDF8',
    hemiGround: '#4338CA',
    groundBase: '#0F172A',
    roadTint: '#1E293B',
    curbA: '#06B6D4',
    curbB: '#F59E0B',
    accentPropColor: '#22D3EE',
    secondaryPropColor: '#A855F7',
    isNightOrTech: true,
  },
  town: {
    id: 'town',
    label: '活力城鎮',
    shortLabel: '城鎮',
    description: '色彩繽紛的歐風街屋、咖啡座與行道樹，穿梭街道甩尾',
    skyTop: '#0284C7',
    skyBottom: '#FCE7F3',
    fogColor: '#E0F2FE',
    fogDensity: 0.0015,
    sunColor: '#FFF7ED',
    sunIntensity: 1.8,
    hemiSky: '#93C5FD',
    hemiGround: '#94A3B8',
    groundBase: '#789668',
    roadTint: '#333945',
    curbA: '#EC4899',
    curbB: '#F8FAFC',
    accentPropColor: '#F97316',
    secondaryPropColor: '#3B82F6',
  },
};

export interface SurfaceConfig {
  id: SurfaceType;
  label: string;
  speedMultiplier: number;
  gripMultiplier: number;
  bumpiness: number;
  particleColor: string;
  warningText: string;
}

export const SURFACES: Record<SurfaceType, SurfaceConfig> = {
  road: {
    id: 'road',
    label: '柏油賽道',
    speedMultiplier: 1.0,
    gripMultiplier: 1.0,
    bumpiness: 0,
    particleColor: '#E2E8F0',
    warningText: '',
  },
  grass: {
    id: 'grass',
    label: '草地',
    speedMultiplier: 0.78,
    gripMultiplier: 0.85,
    bumpiness: 0.25,
    particleColor: '#4ADE80',
    warningText: '草地緩衝 · 速度略減',
  },
  slope: {
    id: 'slope',
    label: '坡地',
    speedMultiplier: 0.74,
    gripMultiplier: 0.8,
    bumpiness: 0.45,
    particleColor: '#A3A3A3',
    warningText: '坡地爬升 · 速度減慢',
  },
  gravel: {
    id: 'gravel',
    label: '碎石',
    speedMultiplier: 0.7,
    gripMultiplier: 0.72,
    bumpiness: 0.8,
    particleColor: '#D6D3D1',
    warningText: '碎石路肩 · 顛簸減速',
  },
  puddle: {
    id: 'puddle',
    label: '積水',
    speedMultiplier: 0.76,
    gripMultiplier: 0.62,
    bumpiness: 0.15,
    particleColor: '#38BDF8',
    warningText: '積水區域 · 水花打滑減速',
  },
  mud: {
    id: 'mud',
    label: '泥巴',
    speedMultiplier: 0.62,
    gripMultiplier: 0.66,
    bumpiness: 0.55,
    particleColor: '#78350F',
    warningText: '泥巴坑道 · 阻力大幅減速',
  },
};

export function validateDriverName(name: string): { valid: boolean; error?: string } {
  const trimmed = name.trim();
  if (!trimmed) {
    return { valid: false, error: '請輸入駕駛員姓名' };
  }
  if (trimmed.length > 12) {
    return { valid: false, error: '姓名長度請勿超過 12 個字元' };
  }
  if (!/^[\u4e00-\u9fa5\u3400-\u4dbfa-zA-Z0-9]+$/.test(trimmed)) {
    return { valid: false, error: '僅限輸入中文、英文或數字（不可含符號或空格）' };
  }
  return { valid: true };
}
