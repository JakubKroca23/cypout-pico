export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

/** Opening insertion: plane ride, freefall, canopy, then boots on the ground. */
export type DropStage = 'none' | 'plane' | 'freefall' | 'chute' | 'landed';

export type WeaponKey = 'fists' | 'm4a1' | 'ak74' | 'shotgun' | 'smg' | 'dmr' | 'm249' | 'rpg' | 'g18' | 'molotov' | 'flamethrower';

export type ClassKey = 'assault' | 'medic' | 'tank' | 'sniper' | 'havir';

export type MapKey = 'yard' | 'dov' | 'stodolni' | 'bazaly' | 'svinov';

export type TimeOfDay = 'night' | 'day';

/** Lobby pick: solo BR vs player + AI squadmates on team 0. */
export type MatchMode = 'solo' | 'squad';

/** Lobby flow: character, then weapon, then map. */
export type TitleStep = 'mode' | 'class' | 'weapon' | 'squad' | 'map';

/** User-selectable render quality. Low is chunky and flat, high is sharp with soft shadows. */
export type QualityLevel = 'low' | 'medium' | 'high';

export type FlashlightLevel = 1 | 2 | 3;

export type ObstacleType = 'container' | 'barrier' | 'crate' | 'barrel' | 'building';

/** Live cover chunk left after a destructible prop fractures. */
export interface CollisionPart {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  hp: number;
  alive: boolean;
  /** Tall remaining chunks still hide enemies; rubble does not. */
  blocksVision: boolean;
  /** Ground cell — used to drop unsupported upper chunks. */
  ix: number;
  iy: number;
  iz: number;
}

export type LootType = 'medkit' | 'armor' | 'ammo' | 'grenade' | 'weapon' | 'flashlight' | 'stim' | 'supply' | 'overcharge' | 'silencer';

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
  /** Present after the first hit on a destructible prop. */
  parts?: CollisionPart[];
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
  kind: 'downed' | 'supply' | 'supply-incoming' | 'zone';
  etaSec?: number;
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
  flashlightLevel: FlashlightLevel;
  dropStage: DropStage;
  dropAlt: number;
  /** Camera yaw in radians, 0 faces +X. Used by the compass strip. */
  lookYaw: number;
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
    kind: 'weapon';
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
  if (mapKey === 'svinov') return 280;
  if (mapKey === 'dov') return 780;
  return WORLD_SIZE;
}

export function mapHalfWorld(mapKey: MapKey): number {
  return mapWorldSize(mapKey) * 0.5;
}

export const FLASHLIGHTS: Record<
  FlashlightLevel,
  { range: number; halfCone: number; intensity: number; color: string }
> = {
  1: { range: 18, halfCone: 0.50, intensity: 210, color: '#cbd5e1' },
  2: { range: 25, halfCone: 0.55, intensity: 300, color: '#67e8f9' },
  3: { range: 33, halfCone: 0.60, intensity: 410, color: '#fbbf24' },
};

export function rollFlashlightLevel(random = Math.random()): FlashlightLevel {
  return random < 0.25 ? 3 : 2;
}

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
    name: 'Karabina',
    role: 'Univerzál na střední vzdálenost',
    sound: 'rifle',
    dmg: 19,
    fireRate: 0.21,
    speed: 58,
    mag: 30,
    reload: 1.9,
    spreadMove: 0.08,
    spreadStill: 0.03,
    pellets: 1,
    range: 320,
    coneAngle: 0.72,
    knock: 2.6,
    recoil: 0.18,
    structDmgMult: 1.0,
    color: '#ffe89e',
    tierColor: '#38bdf8',
  },
  ak74: {
    key: 'ak74',
    name: 'Akáčko',
    role: 'Silnější rána, větší kopanec',
    sound: 'rifle',
    dmg: 29,
    fireRate: 0.32,
    speed: 54,
    mag: 24,
    reload: 2.3,
    spreadMove: 0.105,
    spreadStill: 0.042,
    pellets: 1,
    range: 300,
    coneAngle: 0.68,
    knock: 3.6,
    recoil: 0.34,
    structDmgMult: 1.2,
    color: '#fbbf24',
    tierColor: '#f59e0b',
  },
  shotgun: {
    key: 'shotgun',
    name: 'Brokna',
    role: 'Silná zblízka, na dálku ztrácí dech',
    sound: 'shotgun',
    dmg: 14,
    fireRate: 0.95,
    speed: 44,
    mag: 6,
    reload: 2.25,
    spreadMove: 0.26,
    spreadStill: 0.19,
    pellets: 6,
    range: 40,
    coneAngle: 0.92,
    knock: 6.2,
    recoil: 0.48,
    structDmgMult: 1.35,
    color: '#fb923c',
    tierColor: '#22c55e',
  },
  smg: {
    key: 'smg',
    name: 'Samopal',
    role: 'Rychlý a tichý, ale s krátkým dosahem',
    sound: 'smg',
    dmg: 11,
    fireRate: 0.115,
    speed: 52,
    mag: 36,
    reload: 1.45,
    spreadMove: 0.09,
    spreadStill: 0.04,
    pellets: 1,
    range: 140,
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
    name: 'Sniperka',
    role: 'Přesná na dálku, pomalá mezi ranami',
    sound: 'dmr',
    dmg: 60,
    fireRate: 0.95,
    speed: 74,
    mag: 5,
    reload: 2.6,
    spreadMove: 0.06,
    spreadStill: 0.014,
    pellets: 1,
    range: 800,
    coneAngle: 0.52,
    knock: 5.0,
    recoil: 0.36,
    structDmgMult: 1.4,
    color: '#fef08a',
    tierColor: '#ec4899',
  },
  m249: {
    key: 'm249',
    name: 'Kulomet',
    role: 'Dlouhé dávky, pomalé přebíjení',
    sound: 'lmg',
    dmg: 17,
    fireRate: 0.16,
    speed: 56,
    mag: 60,
    reload: 3.8,
    spreadMove: 0.115,
    spreadStill: 0.052,
    pellets: 1,
    range: 450,
    coneAngle: 0.74,
    knock: 3.6,
    recoil: 0.24,
    structDmgMult: 1.45,
    color: '#fde047',
    tierColor: '#eab308',
  },
  rpg: {
    key: 'rpg',
    name: 'Rakeťák',
    role: 'Výbuch zasáhne i okolí, pak dobíjíš',
    sound: 'rpg',
    dmg: 110,
    fireRate: 2.15,
    speed: 28,
    mag: 1,
    reload: 3.4,
    spreadMove: 0.055,
    spreadStill: 0.015,
    pellets: 1,
    range: 280,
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
    name: 'Pistole',
    role: 'Rychle přebíjená záloha',
    sound: 'smg',
    dmg: 14,
    fireRate: 0.25,
    speed: 48,
    mag: 15,
    reload: 1.25,
    spreadMove: 0.105,
    spreadStill: 0.05,
    pellets: 1,
    range: 55,
    coneAngle: 0.78,
    knock: 1.4,
    recoil: 0.1,
    structDmgMult: 0.7,
    color: '#cbd5e1',
    tierColor: '#94a3b8',
  },
  molotov: {
    key: 'molotov',
    name: 'Molotov',
    role: 'Hozením na chvíli zapálíš místo dopadu',
    sound: 'rpg',
    dmg: 24,
    fireRate: 1.15,
    speed: 16,
    mag: 1,
    reload: 1.7,
    spreadMove: 0.045,
    spreadStill: 0.025,
    pellets: 1,
    range: 22,
    coneAngle: 0.6,
    knock: 1.5,
    recoil: 0.1,
    isExplosive: true,
    blastRadius: 3.2,
    color: '#fb923c',
    tierColor: '#f97316',
  },
  flamethrower: {
    key: 'flamethrower',
    name: 'Plamenomet',
    role: 'Souvislý proud ohně na krátkou vzdálenost',
    sound: 'smg',
    dmg: 5,
    fireRate: 0.12,
    speed: 24,
    mag: 36,
    reload: 3,
    spreadMove: 0.28,
    spreadStill: 0.22,
    pellets: 3,
    range: 24,
    coneAngle: 0.8,
    knock: 0.15,
    recoil: 0.07,
    structDmgMult: 0.45,
    color: '#ff762f',
    tierColor: '#facc15',
  },
};

/** Night sight stays tactical even when the round itself can fly much farther. */
export function weaponNightSight(key: WeaponKey): number {
  switch (key) {
    case 'dmr':
      return 42;
    case 'm249':
      return 36;
    case 'm4a1':
    case 'ak74':
      return 34;
    case 'rpg':
      return 30;
    case 'smg':
      return 28;
    case 'g18':
      return 24;
    case 'shotgun':
      return 20;
    case 'molotov':
      return 18;
    case 'flamethrower':
      return 16;
    default:
      return 14;
  }
}

export const STARTER_WEAPONS: readonly WeaponKey[] = ['m4a1', 'ak74', 'shotgun'];
export const PREMIUM_WEAPONS: readonly WeaponKey[] = ['smg', 'dmr', 'm249', 'rpg', 'molotov'];
export const LOOT_WEAPONS = [...STARTER_WEAPONS, ...PREMIUM_WEAPONS];

const LACO: ClassDef = {
  key: 'assault',
  name: 'Laco Horváth',
  roleTag: `More · ${WEAPONS.m4a1.name}`,
  wpnLabel: WEAPONS.m4a1.name,
  abilityName: 'More',
  desc: '3 s silný štít: −55 % damage.',
  hp: 100,
  armor: 20,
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
    roleTag: `Pracák · ${WEAPONS.smg.name}`,
    wpnLabel: WEAPONS.smg.name,
    abilityName: 'Pracák',
    desc: 'Okamžitě +35 HP sobě.',
    hp: 100,
    armor: 20,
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
    roleTag: `Dojezd · ${WEAPONS.shotgun.name}`,
    wpnLabel: WEAPONS.shotgun.name,
    abilityName: 'Dojezd',
    desc: '4 s +35 % rychlost běhu.',
    hp: 100,
    armor: 20,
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
    roleTag: `Kotel · ${WEAPONS.dmr.name}`,
    wpnLabel: WEAPONS.dmr.name,
    abilityName: 'Kotel',
    desc: '4 s střely ignorují vestu.',
    hp: 100,
    armor: 20,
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
    roleTag: `Šichta · ${WEAPONS.m4a1.name}`,
    abilityName: 'Šichta',
    accentColor: '#facc15',
  },
};

export const CLASS_ORDER = Object.keys(CLASSES) as ClassKey[];

export type SquadMates = [ClassKey, ClassKey];

/** Next two classes after the player. Fallback when a random roll has no pool. */
export function defaultSquadMates(player: ClassKey): SquadMates {
  const i = Math.max(0, CLASS_ORDER.indexOf(player));
  return [
    CLASS_ORDER[(i + 1) % CLASS_ORDER.length],
    CLASS_ORDER[(i + 2) % CLASS_ORDER.length],
  ];
}

/** Two different teammates, never a copy of the player's class. */
export function randomSquadMates(player: ClassKey, rng: () => number = Math.random): SquadMates {
  const pool = CLASS_ORDER.filter((key) => key !== player);
  if (pool.length < 2) return defaultSquadMates(player);
  const first = pool[Math.floor(rng() * pool.length)];
  const rest = pool.filter((key) => key !== first);
  const second = rest[Math.floor(rng() * rest.length)];
  return [first, second];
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
    subtitle: 'Ostrava · OpenStreetMap 1:1',
    location: '49.820°N, 18.279°E',
    badge: 'OSTRAVA · OSM',
    desc: 'Dolní oblast Vítkovice v měřítku 1:1: Vysoká pec č. 1 s Bolt Tower, Aula Gong, Malý i Velký svět techniky, Hotel VP1, Hlubina, haly, koleje a potrubní mosty.',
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
