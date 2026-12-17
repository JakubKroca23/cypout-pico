export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type WeaponKey = 'fists' | 'm4a1' | 'ak74' | 'shotgun' | 'smg' | 'dmr' | 'm249' | 'rpg' | 'g18';

export type ClassKey = 'assault' | 'medic' | 'tank' | 'sniper' | 'havir';

export type MapKey = 'yard' | 'dov' | 'stodolni' | 'bazaly' | 'svinov';

export type TimeOfDay = 'night' | 'day';

/** Lobby pick: solo BR vs player + AI squadmates on team 0. */
export type MatchMode = 'solo' | 'squad';

/** User-selectable render quality preset (pixel ratio cap + shadows). */
export type QualityLevel = 'low' | 'medium' | 'high';

export type ScopeLevel = 1 | 2 | 3 | 4;

export type ObstacleType = 'container' | 'barrier' | 'crate' | 'barrel' | 'building';

export type LootType = 'medkit' | 'armor' | 'ammo' | 'grenade' | 'weapon' | 'scope' | 'stim' | 'supply' | 'overcharge' | 'silencer';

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
  reinforced?: boolean;
  bulletDmgMult?: number;
  blastDmgMult?: number;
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

export interface HitmarkerHud {
  alpha: number;
  kind: 'hp' | 'armor' | 'crit' | 'kill';
}

export interface OffscreenMarkerHud {
  id: string;
  kind: 'downed' | 'supply' | 'zone';
  angle: number; // screen radians (0 = up, +PI/2 = right)
  distM: number;
  label: string;
}

export interface StickVisualState {
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
  firing?: boolean;
  /** 0..1 how deep the finger is inside the upper-right fire zone. */
  pushUpRatio?: number;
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
  selfRezAvailable: boolean;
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
  meleeCd: number;
  meleeMaxCd: number;
  ambushReady: boolean;
  stimTimer: number;
  stealthTimer: number;
  classKey: ClassKey;
  mapKey: MapKey;
  timeOfDay: TimeOfDay;
  ownedScopes: ScopeLevel[];
  activeScope: ScopeLevel;
  /** ADS held and optic 2x+ active. */
  adsActive: boolean;
  /** Player can ADS with current optic/weapon. */
  adsAvailable: boolean;
  /** Soft autofire lock — aim ray is on an enemy. */
  aimLock: boolean;
  kills: number;
  damage: number;
  revives: number;
  destroyedCount: number;
  elapsedSec: number;
  squad: SquadMateHud[];
  killFeed: KillFeedItem[];
  nearbyPickup: {
    label: string;
    kind: 'weapon' | 'scope';
    key: string;
    detail?: string;
    replaces?: string;
  } | null;
  toast: string | null;
  muted: boolean;
  damageFlash: number;
  hitIndicators: HitDirectionHud[];
  hitmarker: HitmarkerHud | null;
  offscreenMarkers: OffscreenMarkerHud[];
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

export const WORLD_SIZE = 120; // default compact arena (most maps)
export const HALF_WORLD = WORLD_SIZE / 2;

/** Per-map playable arena size in meters (square). Svinov stretches toward the highway bridges. */
export function mapWorldSize(mapKey: MapKey): number {
  return mapKey === 'svinov' ? 280 : WORLD_SIZE;
}

export function mapHalfWorld(mapKey: MapKey): number {
  return mapWorldSize(mapKey) * 0.5;
}

/** Optiky: zoomMult < 1 = kamera blíž při ADS, visionMult prodlužuje dohled, coneNarrow zužuje kužel. */
export const SCOPES: Record<
  ScopeLevel,
  { level: ScopeLevel; label: string; zoomMult: number; visionMult: number; coneNarrow: number; color: string }
> = {
  1: { level: 1, label: '1x', zoomMult: 1.0, visionMult: 1.0, coneNarrow: 1.0, color: '#94a3b8' },
  2: { level: 2, label: '2x', zoomMult: 0.76, visionMult: 1.36, coneNarrow: 0.86, color: '#38bdf8' },
  3: { level: 3, label: '3x', zoomMult: 0.56, visionMult: 1.68, coneNarrow: 0.70, color: '#f59e0b' },
  4: { level: 4, label: '4x', zoomMult: 0.42, visionMult: 2.1, coneNarrow: 0.52, color: '#ef4444' },
};

export const WEAPONS: Record<WeaponKey, WeaponDef> = {
  fists: {
    key: 'fists',
    name: 'Pěsti',
    role: 'Holé ruce',
    sound: 'smg',
    dmg: 22,
    fireRate: 0.45,
    speed: 0,
    mag: 0,
    reload: 0,
    spreadMove: 0,
    spreadStill: 0,
    pellets: 0,
    range: 2.3,
    coneAngle: 1.05,
    knock: 5.5,
    recoil: 0.14,
    structDmgMult: 1.1,
    color: '#cbd5e1',
    tierColor: '#64748b',
  },
  m4a1: {
    key: 'm4a1',
    name: 'M4A1',
    role: 'Univerzál do piči',
    sound: 'rifle',
    dmg: 18,
    fireRate: 0.22,
    speed: 40,
    mag: 30,
    reload: 1.9,
    spreadMove: 0.08,
    spreadStill: 0.03,
    pellets: 1,
    range: 17.0,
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
    role: 'Nalámání na hovno',
    sound: 'rifle',
    dmg: 23,
    fireRate: 0.27,
    speed: 38,
    mag: 30,
    reload: 2.1,
    spreadMove: 0.105,
    spreadStill: 0.042,
    pellets: 1,
    range: 17.5,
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
    role: 'Do piči zblízka',
    sound: 'shotgun',
    dmg: 12.5,
    fireRate: 1.12,
    speed: 34,
    mag: 8,
    reload: 2.25,
    spreadMove: 0.26,
    spreadStill: 0.19,
    pellets: 6,
    range: 11.5,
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
    role: 'Tichý spray jak cyp',
    sound: 'smg',
    dmg: 13,
    fireRate: 0.155,
    speed: 37,
    mag: 36,
    reload: 1.6,
    spreadMove: 0.09,
    spreadStill: 0.04,
    pellets: 1,
    range: 14.5,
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
    role: 'Přesná rána do hlavy',
    sound: 'dmr',
    dmg: 36,
    fireRate: 0.60,
    speed: 52,
    mag: 12,
    reload: 2.1,
    spreadMove: 0.06,
    spreadStill: 0.014,
    pellets: 1,
    range: 22.5,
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
    role: 'Těžkej mlátič',
    sound: 'lmg',
    dmg: 18.5,
    fireRate: 0.18,
    speed: 40,
    mag: 60,
    reload: 2.85,
    spreadMove: 0.115,
    spreadStill: 0.052,
    pellets: 1,
    range: 18.0,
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
    role: 'Raketa do kontejneru',
    sound: 'rpg',
    dmg: 98,
    fireRate: 2.15,
    speed: 21,
    mag: 1,
    reload: 2.8,
    spreadMove: 0.055,
    spreadStill: 0.015,
    pellets: 1,
    range: 19.0,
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
    role: 'Záložní čůrák',
    sound: 'smg',
    dmg: 10.5,
    fireRate: 0.19,
    speed: 35,
    mag: 18,
    reload: 1.4,
    spreadMove: 0.105,
    spreadStill: 0.05,
    pellets: 1,
    range: 12.5,
    coneAngle: 0.78,
    knock: 1.4,
    recoil: 0.1,
    structDmgMult: 0.7,
    color: '#cbd5e1',
    tierColor: '#94a3b8',
  },
};

export const LOOT_WEAPONS: WeaponKey[] = ['m4a1', 'ak74', 'shotgun', 'smg', 'dmr', 'm249', 'rpg'];

const LACO: ClassDef = {
  key: 'assault',
  name: 'Laco Horváth',
  roleTag: 'More · M4A1',
  wpnLabel: 'M4A1',
  abilityName: 'More',
  desc: '3 s silný štít: −55 % damage.',
  hp: 105,
  armor: 85,
  speed: 4.7,
  primary: 'm4a1',
  secondary: 'g18',
  medkits: 2,
  grenades: 2,
  reviveMult: 1.0,
  abilityCd: 13,
  abilityDur: 3.0,
  aiPolicy: 'flanker',
  accentColor: '#f59e0b',
};

export const CLASSES: Record<ClassKey, ClassDef> = {
  assault: LACO,
  medic: {
    key: 'medic',
    name: 'Nervózní socka',
    roleTag: 'Pracák · MP5-SD',
    wpnLabel: 'MP5-SD',
    abilityName: 'Pracák',
    desc: 'Okamžitě +35 HP sobě.',
    hp: 100,
    armor: 75,
    speed: 5.0,
    primary: 'smg',
    secondary: 'g18',
    medkits: 3,
    grenades: 1,
    reviveMult: 1.0,
    abilityCd: 12,
    abilityDur: 0.35,
    aiPolicy: 'medic',
    accentColor: '#34d399',
  },
  tank: {
    key: 'tank',
    name: 'Čaroděj z Přívozu',
    roleTag: 'Dojezd · M870',
    wpnLabel: 'M870',
    abilityName: 'Dojezd',
    desc: '4 s +35 % rychlost běhu.',
    hp: 120,
    armor: 90,
    speed: 4.4,
    primary: 'shotgun',
    secondary: 'g18',
    medkits: 2,
    grenades: 3,
    reviveMult: 1.0,
    abilityCd: 14,
    abilityDur: 4.0,
    aiPolicy: 'suppressor',
    accentColor: '#22d3ee',
  },
  sniper: {
    key: 'sniper',
    name: 'Chachar',
    roleTag: 'Kotel · MK14',
    wpnLabel: 'MK14 DMR',
    abilityName: 'Kotel',
    desc: '4 s střely ignorují vestu.',
    hp: 95,
    armor: 75,
    speed: 4.85,
    primary: 'dmr',
    secondary: 'smg',
    medkits: 2,
    grenades: 2,
    reviveMult: 1.0,
    abilityCd: 13,
    abilityDur: 4.0,
    aiPolicy: 'kiter',
    accentColor: '#3b82f6',
  },
  havir: {
    ...LACO,
    key: 'havir',
    name: 'Havíř',
    roleTag: 'Šichta · M4A1',
    abilityName: 'Šichta',
    accentColor: '#facc15',
  },
};

export const CLASS_ORDER = Object.keys(CLASSES) as ClassKey[];

export type SquadMates = [ClassKey, ClassKey];

/** Next two classes after the player. Used until the lobby squad pick overrides it. */
export function defaultSquadMates(player: ClassKey): SquadMates {
  const i = Math.max(0, CLASS_ORDER.indexOf(player));
  return [
    CLASS_ORDER[(i + 1) % CLASS_ORDER.length],
    CLASS_ORDER[(i + 2) % CLASS_ORDER.length],
  ];
}

export function isShieldClass(key: ClassKey): boolean {
  return key === 'assault' || key === 'havir';
}

export interface MapDef {
  key: MapKey;
  name: string;
  subtitle: string;
  location: string;
  badge: string;
  desc: string;
  accentColor: string;
}

export const MAPS: Record<MapKey, MapDef> = {
  yard: {
    key: 'yard',
    name: 'Kontejnerák',
    subtitle: 'Překladový dvůr · 120×120 m',
    location: 'Původní aréna',
    badge: 'KLASIKA',
    desc: 'Klasický deštivý přístavní plac plný zničitelných kontejnerů, bariér a výbušných sudů.',
    accentColor: '#38bdf8',
  },
  dov: {
    key: 'dov',
    name: 'Dolní Vítkovice',
    subtitle: 'Ostrava · OpenStreetMap 1:2.4',
    location: '49.819°N, 18.278°E',
    badge: 'OSTRAVA · OSM',
    desc: 'Reálný půdorys DOV z dat OSM: Vysoká pec č. 1, Aula Gong, Trafostanice, potrubí a zničitelné kryty na dvoře.',
    accentColor: '#f97316',
  },
  stodolni: {
    key: 'stodolni',
    name: 'Stodolní',
    subtitle: 'Ostrava · Noční ulice & dvorky',
    location: '49.835°N, 18.285°E',
    badge: 'OSTRAVA · CQB',
    desc: 'Dlažební třída plná neonů, hospod (Desperado, Fabric, Bernie’s, Kebab), taxíků, zahrádek, tramvajové zastávky a průchodů do dvorků.',
    accentColor: '#ec4899',
  },
  bazaly: {
    key: 'bazaly',
    name: 'Bazaly',
    subtitle: 'Ostrava · Starý stadion Baníku',
    location: '49.840°N, 18.299°E',
    badge: 'OSTRAVA · ARÉNA',
    desc: 'Legendární stadion: otevřený trávník s Kontrabandem na středovém kruhu, 4 stožáry osvětlení, střídačky, tribuny a tunely pro přepady.',
    accentColor: '#3b82f6',
  },
  svinov: {
    key: 'svinov',
    name: 'Svinov nádraží',
    subtitle: 'Ostrava · 280×280 m · až po mosty',
    location: '49.821°N, 18.210°E',
    badge: 'OSTRAVA · ČD',
    desc: 'Z Peterkovy přes prosklenou halu nebo jižní průchod na čtyři nástupiště. Severem vede pěší trasa pod Svinovskými mosty.',
    accentColor: '#ea580c',
  },
};

export const CALLSIGNS = [
  'laco_more',
  'socka_ov',
  'pikozrout',
  'chachar69',
  'banik_1904',
  'toz_cypek',
  'haldus',
  'majkl_x',
  'franta_ov',
  'cypisko',
  'pičus_',
  'mirek_panel',
  'xbanikx',
  'debilek',
  'ultras_ov',
  'kotel_raw',
  'bufetak',
  'zmrd420',
];
