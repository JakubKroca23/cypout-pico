export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type WeaponKey = 'm4a1' | 'ak74' | 'shotgun' | 'smg' | 'dmr' | 'm249' | 'rpg' | 'g18';

export type ClassKey = 'assault' | 'medic' | 'tank' | 'sniper';

export type ScopeLevel = 1 | 2 | 4;

export type ObstacleType = 'container' | 'barrier' | 'crate' | 'barrel';

export type LootType = 'medkit' | 'armor' | 'ammo' | 'grenade' | 'weapon' | 'scope';

export type AiPolicy = 'flanker' | 'kiter' | 'suppressor' | 'medic';

export interface WeaponDef {
  key: WeaponKey;
  name: string;
  role: string;
  sound: 'rifle' | 'shotgun' | 'smg' | 'dmr' | 'lmg' | 'rpg';
  dmg: number;
  fireRate: number;
  speed: number;
  mag: number;
  reload: number;
  spreadMove: number;
  spreadStill: number;
  pellets: number;
  range: number;
  coneAngle: number;
  knock: number;
  recoil: number;
  isExplosive?: boolean;
  blastRadius?: number;
  structDmgMult?: number;
  suppressed?: boolean;
  color: string;
  tierColor: string;
}

export interface ClassDef {
  key: ClassKey;
  name: string;
  roleTag: string;
  wpnLabel: string;
  abilityName: string;
  desc: string;
  hp: number;
  armor: number;
  speed: number;
  primary: WeaponKey;
  secondary: WeaponKey;
  medkits: number;
  grenades: number;
  reviveMult: number;
  abilityCd: number;
  abilityDur: number;
  aiPolicy: AiPolicy;
  accentColor: string;
}

export interface RectObstacle {
  id: number;
  type: ObstacleType;
  x: number; // center X in meters
  z: number; // center Z in meters
  w: number; // width along X
  d: number; // depth along Z
  h: number; // height along Y
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  blocksVision: boolean;
  destructible: boolean;
  explosive?: boolean;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  styleIndex: number;
  serial: string;
  segments: [number, number, number, number][];
  corners: [number, number][];
}

export interface WeaponSlotState {
  weaponKey: WeaponKey;
  ammo: number;
  reserve: number;
}

export interface SquadMateHud {
  id: number;
  name: string;
  classKey: ClassKey;
  hp: number;
  maxHp: number;
  bleedHp: number;
  alive: boolean;
  downed: boolean;
  reviveProgress: number;
}

export interface KillFeedItem {
  id: number;
  killer: string;
  weapon: string;
  victim: string;
  killerAlly: boolean;
  victimAlly: boolean;
}

export interface HitDirectionHud {
  id: number;
  angle: number; // relative screen radians
  alpha: number;
}

export interface StickVisualState {
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
  firing?: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  aliveCount: number;
  teamsCount: number;
  zoneTimer: number;
  zoneShrinking: boolean;
  inStorm: boolean;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  downed: boolean;
  bleedHp: number;
  reviveProgress: number;
  reloading: boolean;
  reloadProgress: number;
  slots: [WeaponSlotState, WeaponSlotState];
  activeSlot: 0 | 1;
  medkits: number;
  grenades: number;
  abilityName: string;
  abilityTimer: number;
  abilityCd: number;
  abilityMaxCd: number;
  classKey: ClassKey;
  ownedScopes: ScopeLevel[];
  activeScope: ScopeLevel;
  kills: number;
  damage: number;
  revives: number;
  destroyedCount: number;
  elapsedSec: number;
  squad: SquadMateHud[];
  killFeed: KillFeedItem[];
  nearbyPickup: { label: string; kind: 'weapon' | 'scope'; key: string } | null;
  toast: string | null;
  autoFire: boolean;
  muted: boolean;
  damageFlash: number;
  hitIndicators: HitDirectionHud[];
  leftStick: StickVisualState;
  rightStick: StickVisualState;
  isTouchDevice: boolean;
  endResult: {
    victory: boolean;
    place: number;
    kills: number;
    damage: number;
    revives: number;
    destroyed: number;
    elapsedSec: number;
  } | null;
}

export interface SavedRecords {
  games: number;
  wins: number;
  totalKills: number;
  bestKills: number;
  bestDamage: number;
}

export const WORLD_SIZE = 120; // 120m x 120m compact industrial yard
export const HALF_WORLD = WORLD_SIZE / 2;

export const SCOPES: Record<ScopeLevel, { level: ScopeLevel; label: string; zoomMult: number; visionMult: number; color: string }> = {
  1: { level: 1, label: '1x', zoomMult: 1.0, visionMult: 1.0, color: '#94a3b8' },
  2: { level: 2, label: '2x', zoomMult: 1.18, visionMult: 1.22, color: '#38bdf8' },
  4: { level: 4, label: '4x', zoomMult: 1.40, visionMult: 1.48, color: '#f59e0b' },
};

export const WEAPONS: Record<WeaponKey, WeaponDef> = {
  m4a1: {
    key: 'm4a1',
    name: 'M4A1',
    role: 'Univerzální karabina',
    sound: 'rifle',
    dmg: 18,
    fireRate: 0.175,
    speed: 48,
    mag: 30,
    reload: 1.75,
    spreadMove: 0.08,
    spreadStill: 0.03,
    pellets: 1,
    range: 27,
    coneAngle: 0.72,
    knock: 2.6,
    recoil: 0.18,
    structDmgMult: 1.0,
    color: '#ffe89e',
    tierColor: '#38bdf8',
  },
  ak74: {
    key: 'ak74',
    name: 'AK-74M',
    role: 'Vysoké poškození',
    sound: 'rifle',
    dmg: 23,
    fireRate: 0.215,
    speed: 46,
    mag: 30,
    reload: 1.95,
    spreadMove: 0.105,
    spreadStill: 0.042,
    pellets: 1,
    range: 28,
    coneAngle: 0.68,
    knock: 3.6,
    recoil: 0.25,
    structDmgMult: 1.2,
    color: '#fbbf24',
    tierColor: '#f59e0b',
  },
  shotgun: {
    key: 'shotgun',
    name: 'M870',
    role: 'Drtivý boj zblízka',
    sound: 'shotgun',
    dmg: 12.5,
    fireRate: 0.92,
    speed: 40,
    mag: 8,
    reload: 2.1,
    spreadMove: 0.26,
    spreadStill: 0.19,
    pellets: 6,
    range: 18.5,
    coneAngle: 0.92,
    knock: 6.2,
    recoil: 0.48,
    structDmgMult: 1.35,
    color: '#fb923c',
    tierColor: '#22c55e',
  },
  smg: {
    key: 'smg',
    name: 'MP5-SD',
    role: 'Tichá rychlopalba',
    sound: 'smg',
    dmg: 13,
    fireRate: 0.12,
    speed: 44,
    mag: 36,
    reload: 1.45,
    spreadMove: 0.09,
    spreadStill: 0.04,
    pellets: 1,
    range: 23,
    coneAngle: 0.78,
    knock: 1.6,
    recoil: 0.12,
    suppressed: true,
    structDmgMult: 0.85,
    color: '#6ee7b7',
    tierColor: '#34d399',
  },
  dmr: {
    key: 'dmr',
    name: 'MK14 DMR',
    role: 'Přesná ostrostřelba',
    sound: 'dmr',
    dmg: 36,
    fireRate: 0.48,
    speed: 62,
    mag: 12,
    reload: 1.95,
    spreadMove: 0.06,
    spreadStill: 0.014,
    pellets: 1,
    range: 36,
    coneAngle: 0.52,
    knock: 5.0,
    recoil: 0.36,
    structDmgMult: 1.4,
    color: '#fef08a',
    tierColor: '#ec4899',
  },
  m249: {
    key: 'm249',
    name: 'M249 SAW',
    role: 'Těžký kulomet',
    sound: 'lmg',
    dmg: 18.5,
    fireRate: 0.14,
    speed: 48,
    mag: 60,
    reload: 2.65,
    spreadMove: 0.115,
    spreadStill: 0.052,
    pellets: 1,
    range: 29,
    coneAngle: 0.74,
    knock: 3.6,
    recoil: 0.24,
    structDmgMult: 1.45,
    color: '#fde047',
    tierColor: '#eab308',
  },
  rpg: {
    key: 'rpg',
    name: 'RPG-7',
    role: 'Demoliční raketomet',
    sound: 'rpg',
    dmg: 98,
    fireRate: 1.85,
    speed: 25,
    mag: 1,
    reload: 2.6,
    spreadMove: 0.055,
    spreadStill: 0.015,
    pellets: 1,
    range: 30,
    coneAngle: 0.58,
    knock: 12,
    recoil: 0.65,
    isExplosive: true,
    blastRadius: 8.6,
    structDmgMult: 2.6,
    color: '#fb923c',
    tierColor: '#f97316',
  },
  g18: {
    key: 'g18',
    name: 'G18 AUTO',
    role: 'Záložní pistole',
    sound: 'smg',
    dmg: 10.5,
    fireRate: 0.15,
    speed: 42,
    mag: 18,
    reload: 1.25,
    spreadMove: 0.105,
    spreadStill: 0.05,
    pellets: 1,
    range: 20,
    coneAngle: 0.78,
    knock: 1.4,
    recoil: 0.1,
    structDmgMult: 0.7,
    color: '#cbd5e1',
    tierColor: '#94a3b8',
  },
};

export const LOOT_WEAPONS: WeaponKey[] = ['m4a1', 'ak74', 'shotgun', 'smg', 'dmr', 'm249', 'rpg'];

export const CLASSES: Record<ClassKey, ClassDef> = {
  assault: {
    key: 'assault',
    name: 'Útočník',
    roleTag: 'Štít · M4A1',
    wpnLabel: 'M4A1 + G18',
    abilityName: 'Taktický štít',
    desc: 'Aktivní energetický štít pohltí 75 % příchozího poškození.',
    hp: 100,
    armor: 85,
    speed: 6.2,
    primary: 'm4a1',
    secondary: 'g18',
    medkits: 2,
    grenades: 2,
    reviveMult: 1.0,
    abilityCd: 12,
    abilityDur: 4.0,
    aiPolicy: 'flanker',
    accentColor: '#38bdf8',
  },
  medic: {
    key: 'medic',
    name: 'Medik',
    roleTag: 'Léčba · MP5-SD',
    wpnLabel: 'MP5-SD + G18',
    abilityName: 'Léčivá aura',
    desc: '2× rychlejší oživení čety a impulsní léčivá vlna pro spojence.',
    hp: 100,
    armor: 70,
    speed: 6.6,
    primary: 'smg',
    secondary: 'g18',
    medkits: 3,
    grenades: 1,
    reviveMult: 2.0,
    abilityCd: 14,
    abilityDur: 4.5,
    aiPolicy: 'medic',
    accentColor: '#34d399',
  },
  tank: {
    key: 'tank',
    name: 'Tank',
    roleTag: 'Vlna · M870',
    wpnLabel: 'M870 + G18',
    abilityName: 'Tlaková vlna',
    desc: 'Vysoký pancíř, odhození nepřátel a okamžitá obnova zbroje.',
    hp: 135,
    armor: 115,
    speed: 5.5,
    primary: 'shotgun',
    secondary: 'g18',
    medkits: 2,
    grenades: 3,
    reviveMult: 1.0,
    abilityCd: 13,
    abilityDur: 3.5,
    aiPolicy: 'suppressor',
    accentColor: '#f59e0b',
  },
  sniper: {
    key: 'sniper',
    name: 'Odstřelovač',
    roleTag: 'UAV · MK14',
    wpnLabel: 'MK14 + MP5',
    abilityName: 'UAV Sken',
    desc: 'Odhalí všechny nepřátele přes krytí a zvýší poškození o 35 %.',
    hp: 92,
    armor: 70,
    speed: 6.4,
    primary: 'dmr',
    secondary: 'smg',
    medkits: 2,
    grenades: 2,
    reviveMult: 1.15,
    abilityCd: 15,
    abilityDur: 6.0,
    aiPolicy: 'kiter',
    accentColor: '#f43f5e',
  },
};

export const CALLSIGNS = [
  'Viper_X',
  'Nomad',
  'Ghost_01',
  'Reaper',
  'Kobra',
  'Spectre',
  'Hawk',
  'Raptor',
  'Shadow',
  'Wraith',
  'Valkyrie',
  'ZeroCool',
  'Striker',
  'Frost',
  'Talon',
  'Banshee',
  'Onyx',
  'Blitz',
];
