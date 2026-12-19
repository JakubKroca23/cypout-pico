import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getLogicalViewportSize, toLogicalPoint } from './viewport';
import {
  CALLSIGNS,
  CLASSES,
  CLASS_ORDER,
  defaultSquadMates,
  HALF_WORLD,
  LOOT_WEAPONS,
  PREMIUM_WEAPONS,
  STARTER_WEAPONS,
  MAPS,
  FLASHLIGHTS,
  rollFlashlightLevel,
  WEAPONS,
  WORLD_SIZE,
  isShieldClass,
  mapWorldSize,
  weaponNightSight,
  type ClassKey,
  type DropStage,
  type GamePhase,
  type HitDirectionHud,
  type HitmarkerHud,
  type HudSnapshot,
  type KillFeedItem,
  type LootType,
  type MapKey,
  type ObstacleType,
  type OffscreenMarkerHud,
  type RectObstacle,
  type FlashlightLevel,
  type MatchMode,
  type SquadMateHud,
  type SquadMates,
  type StickVisualState,
  type TimeOfDay,
  type TitleStep,
  type WeaponKey,
  type WeaponSlotState,
  type QualityLevel,
} from './types';
import {
  aimDirectionFromYawPitch,
  arenaPivotForPlayer,
  ballisticDamageScale,
  bulletSegmentHitsSoldierCapsule,
  calculateDamageImpact,
  clamp,
  damp,
  dampAngle,
  dist2D,
  distSq2D,
  evaluateMatchOutcome,
  fillRaytraced360DistancesXZ,
  fillRaytracedSectorDistancesXZ,
  hasLineOfSightXZ,
  darknessLightFactor,
  isPointVisibleInDarkness,
  isTargetOnAimRay,
  lerp,
  makeRectObstacle,
  moveInputToWorldXZ,
  normalizeAngle,
  raycastObstaclesFlight,
  raycastObstaclesXZ,
  resolveArcadeCombatAim,
  resolveCircleRectXZ,
  yawRotateXZ,
} from './math';
import {
  AIM_CAMERA_CONFIG,
  accumulateAimDelta,
  applyJoystickDeadzone,
  beginTouchLook,
  createAimCarryState,
  createMouseDeadzoneState,
  createTouchLookState,
  hasTouchIdentifier,
  moveTouchLook,
  processMouseDelta,
  resetAimCarry,
  resetMouseDeadzone,
  resetTouchLook,
  stepAimCarry,
  updateSmoothedCameraYaw,
} from './aimCamera';
import { TacticalAudio, triggerHaptic, type QuipKind } from './audio';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import {
  applyWetAsphaltShader,
  createSonarRippleMaterial,
  createStormWallMaterial,
  RAY_DIST_TEX_SIZE,
  type WetGroundUniforms,
} from './shaders';
import {
  createBarrelMesh,
  createBarrierMesh,
  createContainerMesh,
  createCrateMesh,
  createIndustrialYardDetails,
  createLootMesh,
  createPerimeterCompound,
  createShowcaseWeapon,
  createSoldierModel,
  type LootMeshBundle,
  type ObstacleMeshBundle,
  type SoldierRig,
} from './models';
import { DOV_MAP_DATA, createDovArchitectureGroup, createDovGroundTexture } from './maps/dovBuilder';
import {
  STODOLNI_MAP_DATA,
  createStodolniArchitectureGroup,
  createStodolniGroundTexture,
  createStodolniPropMesh,
} from './maps/stodolniBuilder';
import {
  BAZALY_MAP_DATA,
  createBazalyArchitectureGroup,
  createBazalyGroundTexture,
  createBazalyPropMesh,
} from './maps/bazalyBuilder';
import {
  SVINOV_MAP_DATA,
  createSvinovArchitectureGroup,
  createSvinovGroundTexture,
  createSvinovPropMesh,
  createSvinovPropObstacle,
  createSvinovStaticObstacles,
} from './maps/svinovBuilder';
import {
  createFractureVisual,
  damageFracturedObstacle,
  disposeFractureVisual,
  fractureObstacle,
  syncFractureVisual,
  type FractureVisual,
} from './destruction';
import { MatchPostFx } from './postfx';
import { SkyDome } from './sky';
import { FirstPersonViewmodel } from './viewmodel';
import {
  DROP_AUTO_JUMP_SEC,
  DROP_CHUTE_AUTO_ALT,
  DROP_CHUTE_MIN_ALT,
  DROP_PLANE_ALT,
  DROP_PLANE_SPEED,
  createDropPlane,
  createParachute,
  disposeDropObject,
  stepChute,
  stepFreefall,
} from './drop';
import {
  resetQuaterniusSpeechPose,
  safeDisposeQuaterniusObject,
  updateQuaterniusLocomotion,
  updateQuaterniusSpeech,
} from './quaterniusAssets';
import { saveMatchRecord } from './records';

// Pre-allocated zero-GC scratch objects
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const muzzlePoint = new THREE.Vector3();
const aimForward = new THREE.Vector3();
const aimRight = new THREE.Vector3();
const aimUp = new THREE.Vector3();
const aimArmDir = new THREE.Vector3();
const aimArmTarget = new THREE.Vector3();
const aimWorldUp = new THREE.Vector3(0, 1, 0);
const aimBasis = new THREE.Matrix4();
const aimParentQuat = new THREE.Quaternion();
const aimDelta = new THREE.Quaternion();
const aimIdentity = new THREE.Quaternion();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _color = new THREE.Color();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _planeHit = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _invParentQuat = new THREE.Quaternion();
const _vFacing = new THREE.Vector3();
const _titleLocal = new THREE.Vector3();

/** First-person eye camera. Title flyover still uses its own cinematic poses. */
const FPS_CAMERA_FOV = 74;
const FPS_CAMERA_NEAR = 0.06;
const FPS_EYE_HEIGHT = 1.64;
const FPS_DOWNED_EYE = 0.48;
const TITLE_CAMERA_FOV = 48;
const TITLE_CAMERA_NEAR = 0.28;

/** Arcade tuning: snappier movement, tighter spread, faster reloads and punchier visuals. */
const ARCADE_PLAYER_SPEED_MULT = 1.12;
const ARCADE_PLAYER_SPREAD_MULT = 0.75;
const ARCADE_PLAYER_RELOAD_MULT = 1.15;

function createSoftDustTexture(): THREE.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.66, 'rgba(255,255,255,0.20)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface SoldierEntity {
  id: number;
  name: string;
  teamId: number;
  isPlayer: boolean;
  classKey: ClassKey;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  knockVx: number;
  knockVz: number;
  radius: number;
  angle: number;
  targetAngle: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  speed: number;
  alive: boolean;
  downed: boolean;
  bleedHp: number;
  reviveProgress: number;
  selfRezAvailable: boolean;
  selfRezing: boolean;
  koTimer: number;
  slots: [WeaponSlotState, WeaponSlotState];
  activeSlot: 0 | 1;
  flashlightLevel: FlashlightLevel;
  reloading: boolean;
  reloadTimer: number;
  fireCooldown: number;
  medkits: number;
  grenades: number;
  abilityTimer: number;
  abilityCd: number;
  stimTimer: number;
  stealthTimer: number;
  stillTimer: number;
  muzzleTimer: number;
  weaponRaiseTimer: number;
  weaponLift: number;
  shotYaw: number;
  recoil: number;
  hitFlash: number;
  walkDist: number;
  footstepTimer: number;
  stepSide: 1 | -1;
  revealTimer: number;
  currentSpread: number;
  rig: SoldierRig;
  ai: {
    goalX: number;
    goalZ: number;
    thinkTimer: number;
    strafeDir: number;
    grenadeCd: number;
    alertX: number;
    alertZ: number;
    alertTimer: number;
  };
}

interface BulletEntity {
  active: boolean;
  x: number;
  y: number;
  z: number;
  prevX: number;
  prevY: number;
  prevZ: number;
  vx: number;
  vy: number;
  vz: number;
  angle: number;
  /** Pitch elevation for tracer orientation (positive = up). */
  elev: number;
  dmg: number;
  knock: number;
  structDmgMult: number;
  pierceArmor: boolean;
  isRocket: boolean;
  isMolotov: boolean;
  isFlame: boolean;
  blastRadius: number;
  teamId: number;
  ownerId: number;
  weaponName: string;
  life: number;
  colorHex: string;
  originX: number;
  originY: number;
  originZ: number;
  effectiveRange: number;
  steepFalloff: boolean;
}

interface GrenadeEntity {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
  targetX: number;
  targetZ: number;
  grounded: boolean;
  ownerId: number;
  teamId: number;
  mesh: THREE.Group;
  ringMesh: THREE.Mesh;
}

interface LootEntity {
  id: number;
  x: number;
  z: number;
  type: LootType;
  weaponKey?: WeaponKey;
  flashlightLevel?: FlashlightLevel;
  phase: number;
  collected: boolean;
  bundle: LootMeshBundle;
}

interface FirePatch {
  x: number;
  z: number;
  r: number;
  life: number;
  maxLife: number;
  ownerId: number;
  mesh: THREE.Mesh;
}

interface ParticleItem {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  color: THREE.Color;
}

interface DebrisItem {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  sx: number;
  sy: number;
  sz: number;
  life: number;
  color: THREE.Color;
}

interface DustCloudItem {
  active: boolean;
  sprite: THREE.Sprite;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  startScale: number;
  growth: number;
  spin: number;
  baseOpacity: number;
}

interface SonarRippleItem {
  active: boolean;
  x: number;
  z: number;
  maxR: number;
  life: number;
  maxLife: number;
  isEnemy: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}

interface ShockRingItem {
  active: boolean;
  life: number;
  maxLife: number;
  maxR: number;
  mesh: THREE.Mesh;
}

interface LightningBoltItem {
  life: number;
  maxLife: number;
  line: THREE.Line;
}

interface EnemyTrackItem {
  active: boolean;
  x: number;
  z: number;
  life: number;
  maxLife: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class TacticalGameEngine {
  private mountEl: HTMLElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onRecordsChange: () => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private titleEnvTex: THREE.Texture | null = null;
  private titleStage = new THREE.Scene();
  private titleAnchor = new THREE.Group();
  private titleWeaponAnchor = new THREE.Group();
  private titleWeaponMesh: THREE.Group | null = null;
  private titleRig: SoldierRig | null = null;
  private titleRigClass: ClassKey = 'assault';
  private titleAccentLight: THREE.PointLight | null = null;
  private titleBgTarget: THREE.WebGLRenderTarget | null = null;
  private titleBackdropScene: THREE.Scene | null = null;
  private titleBackdropCamera: THREE.OrthographicCamera | null = null;
  private titleBackdropMat: THREE.ShaderMaterial | null = null;
  /** Face directly toward the camera eye from the right half of the screen. */
  private static readonly TITLE_FACE_YAW = 1.28;
  private titleYaw = 0;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private audio = new TacticalAudio();
  private qualityLevel: QualityLevel = 'medium';
  /** Effective pixel ratio after adaptive resolution scaling, clamped to [1, quality cap]. */
  private adaptivePixelRatio = 1;
  private frameTimeEma = 0;
  private adaptiveEvalTimer = 0;

  private worldGroup = new THREE.Group();
  private decalGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private yardStaticGroup = new THREE.Group();
  private dovStaticGroup: THREE.Group | null = null;
  private perimeterCompound: THREE.Group | null = null;
  private stodolniStaticGroup: THREE.Group | null = null;
  private bazalyStaticGroup: THREE.Group | null = null;
  private svinovStaticGroup: THREE.Group | null = null;
  private svinovOverpasses: THREE.Object3D | undefined;
  private groundMat!: THREE.MeshPhysicalMaterial;
  private groundMesh: THREE.Mesh | null = null;
  /** Active arena size for the selected map (Svinov is larger). */
  private playWorldSize = WORLD_SIZE;
  private halfWorld = HALF_WORLD;
  private dovGroundTexture: THREE.CanvasTexture | null = null;
  private stodolniGroundTexture: THREE.CanvasTexture | null = null;
  private bazalyGroundTexture: THREE.CanvasTexture | null = null;
  private svinovGroundTexture: THREE.CanvasTexture | null = null;
  private selectedMap: MapKey = 'dov';
  private matchMode: MatchMode = 'solo';
  private squadMates: SquadMates = defaultSquadMates('assault');
  private titlePreviewClass: ClassKey = 'medic';
  private titleStep: TitleStep = 'class';
  private selectedWeapon: WeaponKey = 'm4a1';
  private builtLobbyMap: MapKey | null = null;
  private mapPreviewYaw = 0.65;
  private mapPreviewPitch = 0.66;
  private mapPreviewDist = 66;
  private mapPreviewTargetX = 0;
  private mapPreviewTargetZ = 0;
  private mapPreviewAutoSpin = true;
  private selectedTimeOfDay: TimeOfDay = 'night';
  private tmpSkyColor = new THREE.Color();

  private wetGroundUniforms!: WetGroundUniforms;
  private stormWallMesh!: THREE.Mesh;
  private stormWallMat!: THREE.ShaderMaterial;
  private nextZoneRing!: THREE.Mesh;
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private flashlightSpot!: THREE.SpotLight;
  private playerNearLight!: THREE.PointLight;
  private muzzleLight!: THREE.PointLight;
  private blastLight!: THREE.PointLight;
  private readonly RANGE_ARC_STEPS = 28;
  private weaponRangeArc!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private weaponAimLine!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private weaponRangeMarker!: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private ray360Distances = new Float32Array(RAY_DIST_TEX_SIZE);
  private rangeArcDistances = new Float32Array(29);
  private rangeArcHalfAngle = 0.30;
  private rangeArcOriginX = 0;
  private rangeArcOriginZ = 0;
  private grenadeAimRing!: THREE.Mesh;
  private grenadeAimLine!: THREE.Line;
  private grenadeAimState = {
    active: false,
    screenX: 0,
    screenY: 1,
    power: 0,
    useWorldTarget: false,
    worldX: 0,
    worldZ: 0,
  };
  /** Close omnidirectional awareness bubble (night FoW), raytraced against walls. */
  private readonly NEAR_VISION_RADIUS = 4.4;

  // Pooled GPU InstancedMeshes (zero-GC render loop!)
  private readonly MAX_PARTICLES = 320;
  private particleInst!: THREE.InstancedMesh;
  private particles: ParticleItem[] = [];
  private particleCursor = 0;

  private readonly MAX_DEBRIS = 320;
  private debrisInst!: THREE.InstancedMesh;
  private debrisList: DebrisItem[] = [];
  private debrisCursor = 0;
  /** Pooled soft dust / smoke sprites for Battlefield-style destruction clouds. */
  private dustClouds: DustCloudItem[] = [];

  private readonly MAX_TRACERS = 70;
  private tracerInst!: THREE.InstancedMesh;
  private bullets: BulletEntity[] = [];

  private ripples: SonarRippleItem[] = [];
  private rippleCursor = 0;
  private enemyTracks: EnemyTrackItem[] = [];
  private enemyTrackCursor = 0;
  private shockRings: ShockRingItem[] = [];
  private lightningBolts: LightningBoltItem[] = [];
  private decals: THREE.Mesh[] = [];
  private readonly MAX_DECALS = 45;

  /** Death/down FX deferred off the critical combat frame to avoid hitch/stutter. */
  private pendingDeathDrops: {
    x: number;
    z: number;
    type: LootType;
    id: number;
    weaponKey?: WeaponKey;
    flashlightLevel?: FlashlightLevel;
  }[] = [];
  private pendingDecals: { x: number; z: number; size: number; kind: 'scorch' | 'blood' | 'rubble' }[] = [];
  private pendingExplosions: {
    x: number;
    z: number;
    radius: number;
    maxDmg: number;
    ownerId: number;
    label: string;
    spawnFire: boolean;
  }[] = [];
  private explosionsThisFrame = 0;
  private readonly MAX_EXPLOSIONS_PER_FRAME = 2;
  private hudDirty = false;
  private deathDropSeq = 0;

  // Gameplay entities
  private obstacles: RectObstacle[] = [];
  private obstacleMeshes = new Map<number, ObstacleMeshBundle>();
  private soldiers: SoldierEntity[] = [];
  private readonly armPoseBases = new WeakMap<THREE.Object3D, { rotation: THREE.Quaternion; applied: boolean }>();
  private player: SoldierEntity | null = null;
  private grenades: GrenadeEntity[] = [];
  private loots: LootEntity[] = [];
  private fires: FirePatch[] = [];

  // State machine & stats
  private phase: GamePhase = 'title';
  private selectedClass: ClassKey = 'assault';
  private isTouchDevice = false;
  private elapsedTime = 0;
  private matchStartTime = 0;
  private dropStage: DropStage = 'none';
  private dropTimer = 0;
  private dropDirX = 1;
  private dropDirZ = 0;
  private dropPlaneDist = 0;
  private dropPlane: THREE.Group | null = null;
  private dropChute: THREE.Group | null = null;
  private dropActionLatched = false;
  private mouseWasDown = false;
  private nextSupplyDropSec = 42;
  private incomingSupply: {
    x: number;
    z: number;
    marker: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
    bundle?: LootMeshBundle;
  } | null = null;
  private lootSeq = 10000;
  private hitstopTimer = 0;
  private trauma = 0;
  private damageFlash = 0;
  private blastLightIntensity = 0;
  private kills = 0;
  private damageDealt = 0;
  private revives = 0;
  private destroyedCount = 0;
  private endResult: HudSnapshot['endResult'] = null;
  private endDelayTimer = 0;
  private pendingEnd: { victory: boolean; place: number } | null = null;
  private meleeCd = 0;
  private readonly MELEE_MAX_CD = 0.72;
  private hitmarkerTimer = 0;
  private hitmarkerKind: HitmarkerHud['kind'] = 'hp';
  private rightTapFireTimer = 0;
  /** Touch/UI fire button held — replaces auto-fire. */
  private hudFireHeld = false;
  /** Drag-to-aim look state while the fire button is held. */
  private hudFireAimTouch = createTouchLookState();
  private hudFireAimSource: 'touch' | 'mouse' = 'touch';
  /** No auto-aim: reticle lock flag kept false for HUD compatibility. */
  private aimLockActive = false;
  private desktopGrenadeHeld = false;
  private lastMouseMoveTime = -10;

  private killFeed: KillFeedItem[] = [];
  private killFeedSeq = 1;
  private hitIndicators: (HitDirectionHud & { life: number; maxLife: number })[] = [];
  private hitSeq = 1;
  private toastText: string | null = null;
  private toastTimer = 0;
  private nearbyPickup: LootEntity | null = null;

  private zone = {
    x: 0,
    z: 0,
    r: HALF_WORLD * 1.24,
    startR: HALF_WORLD * 1.24,
    targetX: 0,
    targetZ: 0,
    targetR: HALF_WORLD * 0.72,
    phase: 1,
    timer: 36,
    shrinking: false,
    dps: 4.5,
  };

  // Smooth camera state — first-person eye, yaw/pitch from look input.
  private camFocusX = 0;
  private camFocusZ = 0;
  private camYaw = 0;
  /** Look pitch in rad. Positive looks down. */
  private camPitch: number = AIM_CAMERA_CONFIG.defaultPitchRad;
  private viewmodel = new FirstPersonViewmodel();
  private postFx: MatchPostFx | null = null;
  private skyDome: SkyDome | null = null;
  private fractureVisuals = new Map<number, FractureVisual>();
  /** Lossless aim carry buffer shared by touch drag and pointer-lock mouse. */
  private aimCarry = createAimCarryState();
  private lookTouch = createTouchLookState();
  private mouseDeadzone = createMouseDeadzoneState();
  private pointerLocked = false;
  /** World visuals parented here so a touch turn rotates the arena, not the character. */
  private arenaPivot = new THREE.Group();
  private touchViewLocked = false;
  /** Gameplay look sensitivity multiplier (0.25..3), applied to mouse/touch aim deltas. */
  private lookSensitivity = 1;

  // Unified input state
  private keys = new Set<string>();
  private mouse = { x: 0, y: 0, down: false, active: false };
  private leftStick = {
    active: false,
    id: -1,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
    dx: 0,
    dy: 0,
  };

  // Lifecycle handles
  private frameId = 0;
  private lastPerfTime = 0;
  private hudTimer = 0;
  private disposed = false;
  private glContextLost = false;
  private resizeObserver: ResizeObserver;
  private boundCleanup: (() => void)[] = [];

  constructor(opts: {
    mountEl: HTMLElement;
    onHudUpdate: (snap: HudSnapshot) => void;
    onRecordsChange: () => void;
  }) {
    this.mountEl = opts.mountEl;
    this.onHudUpdate = opts.onHudUpdate;
    this.onRecordsChange = opts.onRecordsChange;
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 768);

    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.adaptivePixelRatio = this.getQualityPixelRatioCap();
    this.applyRendererQuality();

    const logical = getLogicalViewportSize();
    const w = Math.max(1, this.mountEl.clientWidth || logical.width);
    const h = Math.max(1, this.mountEl.clientHeight || logical.height);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.dataset.testid = 'game-canvas';
    this.mountEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020509);
    this.scene.fog = new THREE.FogExp2(0x020509, 0.019);

    // Studio PMREM reflection environment for title showcase (disabled in dark gameplay so arena stays pitch-black outside player light)
    if (!this.isSoftwareGl) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.titleEnvTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = this.titleEnvTex;
      pmrem.dispose();
    }

    this.camera = new THREE.PerspectiveCamera(TITLE_CAMERA_FOV, w / h, TITLE_CAMERA_NEAR, 1800);
    this.scene.add(this.camera);
    this.camera.add(this.viewmodel.root);
    this.skyDome = new SkyDome();
    this.scene.add(this.skyDome.mesh);
    this.postFx = this.isSoftwareGl ? null : new MatchPostFx(this.renderer, this.scene, this.camera);
    this.arenaPivot.name = 'arenaPivot';
    this.scene.add(this.arenaPivot);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.setupTitleStage();

    this.setupLighting();
    this.setupGroundAndCompound();
    this.setupStormVisuals();
    this.setupTacticalVisuals();
    this.setupPooledEffects();

    this.arenaPivot.add(this.worldGroup, this.decalGroup, this.fxGroup);

    // Generate initial live DOV arena for the mode-splash flyover
    this.buildArenaAndSquads('assault', 'dov');
    this.resetMapPreviewCamera();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.attachEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.mountEl);

    document.body.dataset.state = 'title';
    this.emitHud();

    // Render frame 1 synchronously so the canvas is never blank on load
    this.updateTitleShowcase(0.016);
    this.updateVisualShadersAndCamera(0.016);
    this.renderFrame();

    this.lastPerfTime = performance.now();
    this.scheduleNextFrame();
  }

  private getQualityPixelRatioCap(): number {
    if (this.isSoftwareGl) return 1;
    const dpr = (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;
    if (this.qualityLevel === 'low') return 0.55;
    if (this.qualityLevel === 'medium') return 1;
    return Math.min(2, Math.max(dpr, 1.75));
  }

  private qualityFogScale(): number {
    if (this.qualityLevel === 'low') return 1.85;
    if (this.qualityLevel === 'high') return 0.55;
    return 1;
  }

  /** Low drops reflections so metals read flat; medium and high keep the studio IBL. */
  private desiredEnvironment(lobbyOrDay: boolean): THREE.Texture | null {
    if (!lobbyOrDay || this.qualityLevel === 'low' || this.isSoftwareGl) return null;
    return this.titleEnvTex;
  }

  private releaseKeyShadowMap(): void {
    const map = this.keyLight?.shadow.map;
    if (map) {
      map.dispose();
      this.keyLight.shadow.map = null;
    }
    const spotMap = this.flashlightSpot?.shadow.map;
    if (spotMap) {
      spotMap.dispose();
      this.flashlightSpot.shadow.map = null;
    }
  }

  /** Applies effective pixel ratio (quality cap + adaptive scaling) and shadow state. */
  private applyRendererQuality(): void {
    const cap = this.getQualityPixelRatioCap();
    const floor = this.qualityLevel === 'low' ? cap : 1;
    const ratio = clamp(this.adaptivePixelRatio || cap, floor, Math.max(floor, cap));
    this.adaptivePixelRatio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.domElement.style.imageRendering = this.qualityLevel === 'low' ? 'pixelated' : 'auto';

    const shadows = !this.isSoftwareGl && this.qualityLevel !== 'low';
    const shadowType = this.qualityLevel === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    const shadowSize = this.qualityLevel === 'high' ? 2048 : 1024;
    if (this.renderer.shadowMap.type !== shadowType) {
      this.renderer.shadowMap.type = shadowType;
      this.releaseKeyShadowMap();
    }
    this.renderer.shadowMap.enabled = shadows;
    if (this.keyLight) {
      this.keyLight.castShadow = shadows;
      if (this.keyLight.shadow.mapSize.x !== shadowSize) {
        this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
        this.releaseKeyShadowMap();
      }
      this.keyLight.shadow.radius = this.qualityLevel === 'high' ? 3 : 1;
    }
    if (this.flashlightSpot) {
      this.flashlightSpot.castShadow = shadows;
      if (this.flashlightSpot.shadow.mapSize.x !== shadowSize) {
        this.flashlightSpot.shadow.mapSize.set(shadowSize, shadowSize);
        this.releaseKeyShadowMap();
      }
      this.flashlightSpot.shadow.radius = this.qualityLevel === 'high' ? 3 : 1.5;
    }
    this.renderer.shadowMap.needsUpdate = true;

    if (this.scene) {
      const env = this.desiredEnvironment(this.phase === 'title' || this.selectedTimeOfDay === 'day');
      if (this.scene.environment !== env) this.scene.environment = env;
      if (this.titleStage.environment !== env) this.titleStage.environment = env;
    }
  }

  public setQuality(q: QualityLevel): void {
    if (this.qualityLevel === q) return;
    this.qualityLevel = q;
    this.adaptivePixelRatio = this.getQualityPixelRatioCap();
    this.frameTimeEma = 0;
    this.adaptiveEvalTimer = 0;
    this.applyRendererQuality();
    this.postFx?.setQuality(this.qualityLevel, this.phase !== 'title');
    this.handleResize();
    this.renderFrame();
  }

  public getQuality(): QualityLevel {
    return this.qualityLevel;
  }

  public setLookSensitivity(mult: number): void {
    const value = Number.isFinite(mult) ? mult : 1;
    this.lookSensitivity = clamp(value, 0.25, 3);
  }

  public getLookSensitivity(): number {
    return this.lookSensitivity;
  }

  public setMasterVolume(volume: number): void {
    this.audio.setMasterVolume(volume);
  }

  public getMasterVolume(): number {
    return this.audio.getMasterVolume();
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
    if (canvas && (this.phase === 'playing' || this.phase === 'paused')) {
      this.renderMinimap();
    }
  }

  public setSelectedClass(cls: ClassKey): void {
    this.selectedClass = cls;
    this.audio.setCharacter(cls);
    if (this.phase === 'title') {
      this.audio.init();
      this.audio.setLobby(true);
      this.audio.playSwitch();
      this.audio.playQuip('lobby', true, cls);
      this.rebuildTitleOperator(cls);
    }
  }

  public setSelectedMap(mapKey: MapKey): void {
    if (this.selectedMap === mapKey) return;
    this.selectedMap = mapKey;
    if (this.phase === 'title') {
      this.audio.init();
      this.audio.playSwitch();
      if (
        (this.titleStep === 'map' || this.titleStep === 'mode') &&
        this.builtLobbyMap !== mapKey
      ) {
        this.buildArenaAndSquads(this.selectedClass, mapKey);
        this.resetMapPreviewCamera();
      }
      this.emitHud();
    }
  }

  public setMatchMode(mode: MatchMode): void {
    this.matchMode = mode;
    if (this.phase === 'title') {
      this.audio.init();
      this.audio.setLobby(true);
    }
  }

  public setSelectedWeapon(key: WeaponKey): void {
    if (!STARTER_WEAPONS.includes(key)) return;
    this.selectedWeapon = key;
    if (this.phase === 'title' && this.titleStep === 'weapon') {
      this.rebuildTitleWeapon();
    }
  }

  public setTitleStep(step: TitleStep): void {
    if (this.titleStep === step) return;
    this.titleStep = step;
    if (this.phase === 'title') {
      if (step === 'map' || step === 'mode') {
        this.audio.setCharacter(this.selectedClass);
        if (this.builtLobbyMap !== this.selectedMap) {
          this.buildArenaAndSquads(this.selectedClass, this.selectedMap);
        }
        this.resetMapPreviewCamera();
      } else {
        const preview = step === 'squad' ? this.titlePreviewClass : this.selectedClass;
        if (this.builtLobbyMap !== 'dov') {
          this.buildArenaAndSquads(this.selectedClass, 'dov');
        }
        this.rebuildTitleOperator(preview);
        if (step === 'weapon') this.rebuildTitleWeapon();
        this.audio.init();
        this.audio.setLobby(true);
        this.audio.setCharacter(preview);
        this.audio.playQuip('lobby', true, preview);
      }
    }
  }

  /** Lobby 3D preview for a squadmate. Does not change the player's class. */
  public previewTitleClass(cls: ClassKey): void {
    this.titlePreviewClass = cls;
    if (this.phase !== 'title' || this.titleStep !== 'squad') return;
    if (this.titleRigClass === cls) return;
    this.rebuildTitleOperator(cls);
    this.audio.init();
    this.audio.setLobby(true);
    this.audio.setCharacter(cls);
    this.audio.playSwitch();
    this.audio.playQuip('lobby', true, cls);
  }

  public resetMapPreviewCamera(): void {
    this.mapPreviewAutoSpin = true;
    this.mapPreviewTargetX = 0;
    this.mapPreviewTargetZ = 0;
    if (this.selectedMap === 'dov') {
      this.mapPreviewYaw = 1.18;
      this.mapPreviewPitch = 0.52;
      this.mapPreviewDist = 340;
      this.mapPreviewTargetX = 20;
      this.mapPreviewTargetZ = 10;
    } else if (this.selectedMap === 'stodolni') {
      this.mapPreviewYaw = 0.48;
      this.mapPreviewPitch = 0.56;
      this.mapPreviewDist = 64;
    } else if (this.selectedMap === 'bazaly') {
      this.mapPreviewYaw = 0.72;
      this.mapPreviewPitch = 0.62;
      this.mapPreviewDist = 72;
    } else if (this.selectedMap === 'svinov') {
      this.mapPreviewYaw = 0.55;
      this.mapPreviewPitch = 0.48;
      this.mapPreviewDist = 125;
      this.mapPreviewTargetX = 0;
      this.mapPreviewTargetZ = -40;
    } else {
      this.mapPreviewYaw = 0.75;
      this.mapPreviewPitch = 0.66;
      this.mapPreviewDist = 62;
    }
  }

  public orbitMapPreview(deltaYaw: number, deltaPitch: number): void {
    if (this.phase !== 'title' || this.titleStep !== 'map') return;
    this.mapPreviewAutoSpin = false;
    this.mapPreviewYaw += deltaYaw;
    this.mapPreviewPitch = clamp(this.mapPreviewPitch + deltaPitch, 0.20, 1.38);
  }

  public zoomMapPreview(scaleFactor: number): void {
    if (this.phase !== 'title' || this.titleStep !== 'map') return;
    this.mapPreviewAutoSpin = false;
    this.mapPreviewDist = clamp(
      this.mapPreviewDist * scaleFactor,
      16,
      this.selectedMap === 'dov' ? 560 : this.selectedMap === 'svinov' ? 240 : 120,
    );
  }

  public panMapPreview(screenDx: number, screenDy: number): void {
    if (this.phase !== 'title' || this.titleStep !== 'map') return;
    this.mapPreviewAutoSpin = false;
    const scale = this.mapPreviewDist * 0.0018;
    const cosY = Math.cos(this.mapPreviewYaw);
    const sinY = Math.sin(this.mapPreviewYaw);
    const moveX = (-sinY * screenDx - cosY * screenDy) * scale;
    const moveZ = (cosY * screenDx - sinY * screenDy) * scale;
    const panLimit = this.selectedMap === 'dov' ? 300 : this.selectedMap === 'svinov' ? 160 : 48;
    this.mapPreviewTargetX = clamp(this.mapPreviewTargetX + moveX, -panLimit, panLimit);
    this.mapPreviewTargetZ = clamp(this.mapPreviewTargetZ + moveZ, -panLimit, panLimit);
  }

  public setTimeOfDay(timeOfDay: TimeOfDay): void {
    if (this.selectedTimeOfDay === timeOfDay) return;
    this.selectedTimeOfDay = timeOfDay;
    if (this.phase === 'title') {
      this.audio.init();
      this.audio.playSwitch();
      this.emitHud();
    }
  }

  public orbitTitleOperator(deltaYaw: number): void {
    if (this.phase !== 'title') return;
    this.audio.init();
    this.audio.setLobby(true);
    this.titleYaw += deltaYaw;
  }

  private setupTitleStage(): void {
    this.titleStage.fog = null;
    this.titleStage.background = null;
    this.titleStage.environment = this.scene.environment;
    this.titleAnchor.name = 'titleOperator';
    // Parent to camera so the operator stays locked in screen space (camera must be in this scene).
    this.titleStage.add(this.camera);
    this.camera.add(this.titleAnchor);
    this.titleWeaponAnchor.name = 'titleWeapon';
    this.camera.add(this.titleWeaponAnchor);
    this.titleWeaponAnchor.visible = false;
    const weaponKey = new THREE.PointLight(0xfff6ea, 18, 8, 1.2);
    weaponKey.position.set(0.8, 0.7, 1.2);
    const weaponRim = new THREE.PointLight(0x9fd4ff, 10, 8, 1.4);
    weaponRim.position.set(-0.9, 0.2, -0.6);
    this.titleWeaponAnchor.add(weaponKey, weaponRim);
    this.titleAnchor.position.set(1.06, -0.74, -2.72);
    this.titleAnchor.rotation.set(0, TacticalGameEngine.TITLE_FACE_YAW, 0);
    this.titleAnchor.scale.setScalar(1.05);
    this.titleYaw = 0;

    const hemi = new THREE.HemisphereLight(0xffffff, 0x334455, 1.35);
    const key = new THREE.DirectionalLight(0xfff4e6, 2.1);
    key.position.set(2.2, 4.2, 3.2);
    const fill = new THREE.DirectionalLight(0x88ccff, 0.85);
    fill.position.set(-2.4, 2.0, 1.8);
    const rim = new THREE.DirectionalLight(0xff8866, 0.55);
    rim.position.set(0.5, 2.0, -3.0);
    this.titleStage.add(hemi, key, fill, rim);

    const closeKey = new THREE.PointLight(0xfff3e0, 20, 12, 1.15);
    closeKey.position.set(0.65, 2.15, 1.75);
    const closeFill = new THREE.PointLight(0x9ad4ff, 10, 10, 1.25);
    closeFill.position.set(-1.25, 1.45, 1.1);
    const closeLowFill = new THREE.PointLight(0xcbe4ff, 10, 8, 1.25);
    closeLowFill.position.set(0.35, 0.45, 1.7);
    const closeRim = new THREE.PointLight(0x38bdf8, 12, 9, 1.3);
    closeRim.position.set(-0.35, 1.7, -1.35);
    this.titleAccentLight = closeRim;
    this.titleAnchor.add(closeKey, closeFill, closeLowFill, closeRim);

    this.setupTitleBackdropPass();
    this.rebuildTitleOperator(this.selectedClass);
  }

  private setupTitleBackdropPass(): void {
    const size = new THREE.Vector2();
    this.renderer.getDrawingBufferSize(size);
    const rw = Math.max(256, Math.round(size.x || window.innerWidth));
    const rh = Math.max(256, Math.round(size.y || window.innerHeight));
    this.titleBgTarget = new THREE.WebGLRenderTarget(rw, rh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.HalfFloatType,
    });
    this.titleBackdropCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.titleBackdropScene = new THREE.Scene();
    this.titleBackdropMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: this.titleBgTarget.texture },
        uTexelSize: { value: new THREE.Vector2(1 / rw, 1 / rh) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 uTexelSize;
        varying vec2 vUv;

        void main() {
          // Full-screen multi-ring Gaussian blur + darker moody shade behind the 3D operator
          vec4 crisp = texture2D(tDiffuse, vUv);
          vec2 s1 = uTexelSize * 3.2;
          vec2 s2 = uTexelSize * 6.8;

          vec3 blur = crisp.rgb * 0.16;
          blur += texture2D(tDiffuse, vUv + vec2( s1.x, 0.0)).rgb * 0.09;
          blur += texture2D(tDiffuse, vUv + vec2(-s1.x, 0.0)).rgb * 0.09;
          blur += texture2D(tDiffuse, vUv + vec2(0.0,  s1.y)).rgb * 0.09;
          blur += texture2D(tDiffuse, vUv + vec2(0.0, -s1.y)).rgb * 0.09;
          blur += texture2D(tDiffuse, vUv + vec2( s1.x,  s1.y)).rgb * 0.06;
          blur += texture2D(tDiffuse, vUv + vec2(-s1.x,  s1.y)).rgb * 0.06;
          blur += texture2D(tDiffuse, vUv + vec2( s1.x, -s1.y)).rgb * 0.06;
          blur += texture2D(tDiffuse, vUv + vec2(-s1.x, -s1.y)).rgb * 0.06;

          blur += texture2D(tDiffuse, vUv + vec2( s2.x, 0.0)).rgb * 0.04;
          blur += texture2D(tDiffuse, vUv + vec2(-s2.x, 0.0)).rgb * 0.04;
          blur += texture2D(tDiffuse, vUv + vec2(0.0,  s2.y)).rgb * 0.04;
          blur += texture2D(tDiffuse, vUv + vec2(0.0, -s2.y)).rgb * 0.04;
          blur += texture2D(tDiffuse, vUv + vec2( s2.x,  s2.y)).rgb * 0.02;
          blur += texture2D(tDiffuse, vUv + vec2(-s2.x,  s2.y)).rgb * 0.02;
          blur += texture2D(tDiffuse, vUv + vec2( s2.x, -s2.y)).rgb * 0.02;
          blur += texture2D(tDiffuse, vUv + vec2(-s2.x, -s2.y)).rgb * 0.02;

          // Darker overall backdrop with soft vignette so logo, UI and 3D operator pop
          vec2 d = vUv - vec2(0.56, 0.50);
          float vig = smoothstep(0.18, 0.88, length(d));
          float shade = mix(0.32, 0.10, vig);
          vec3 col = blur * shade + vec3(0.004, 0.008, 0.016);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.titleBackdropMat);
    quad.frustumCulled = false;
    this.titleBackdropScene.add(quad);
  }

  private rebuildTitleOperator(cls: ClassKey): void {
    if (this.titleRig) {
      this.titleAnchor.remove(this.titleRig.root);
      this.disposeObject3D(this.titleRig.root);
      this.titleRig = null;
    }

    this.titleRigClass = cls;
    const def = CLASSES[cls];
    if (this.titleAccentLight) this.titleAccentLight.color.set(def.accentColor);
    const rig = createSoldierModel(0, cls, true, this.textures, false);
    rig.hpBarGroup.visible = false;
    rig.shieldDome.visible = false;
    rig.downedRing.visible = false;
    rig.reviveRing.visible = false;
    rig.uavRing.visible = false;
    this.titleAnchor.add(rig.root);
    this.titleRig = rig;
    this.applyTitleWeaponVisibility();
  }

  /** Character pick shows an empty-handed operator. The gun appears only on the weapon step. */
  private applyTitleWeaponVisibility(): void {
    if (!this.titleRig) return;
    const show = this.titleStep === 'weapon' ? this.selectedWeapon : null;
    (Object.keys(this.titleRig.weaponMeshes) as WeaponKey[]).forEach((k) => {
      this.titleRig!.weaponMeshes[k].visible = show !== null && k === show;
    });
  }

  private disposeObject3D(root: THREE.Object3D): void {
    // Quaternius GLB clones share BufferGeometry with cached templates.
    // Disposing those (esp. React StrictMode remount) made every soldier invisible.
    safeDisposeQuaterniusObject(root);
  }

  private titleOperatorVisible(): boolean {
    return this.titleStep === 'class' || this.titleStep === 'weapon' || this.titleStep === 'squad';
  }

  private rebuildTitleWeapon(): void {
    if (this.titleWeaponMesh) {
      this.titleWeaponAnchor.remove(this.titleWeaponMesh);
      this.disposeObject3D(this.titleWeaponMesh);
      this.titleWeaponMesh = null;
    }
    const mesh = createShowcaseWeapon(this.selectedWeapon);
    this.titleWeaponAnchor.add(mesh);
    this.titleWeaponMesh = mesh;
  }

  private syncTitleOperator(dt = 0.016): void {
    if (this.phase !== 'title' || !this.titleOperatorVisible()) {
      this.titleAnchor.visible = false;
      this.titleWeaponAnchor.visible = false;
      return;
    }
    if (this.titleStep === 'weapon') {
      this.titleAnchor.visible = false;
      this.titleWeaponAnchor.visible = true;
      if (!this.titleWeaponMesh) this.rebuildTitleWeapon();
      const anchorDist = 2.58;
      const halfH = anchorDist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
      const halfW = halfH * this.camera.aspect;
      this.titleWeaponAnchor.position.set(halfW * 0.4, 0.12, -anchorDist);
      this.titleWeaponAnchor.rotation.set(0.16, this.elapsedTime * 0.55 + this.titleYaw, 0.04);
      this.titleWeaponAnchor.scale.setScalar(1);
      return;
    }
    this.titleWeaponAnchor.visible = false;
    if (!this.titleRig) {
      this.titleAnchor.visible = false;
      return;
    }
    this.titleAnchor.visible = true;
    // Exact screen-space centering inside the right half of the display (NDC x = +0.5, y = 0)
    // across any aspect ratio (desktop, ultrawide, mobile landscape).
    const anchorDist = 2.58;
    const anchorScale = this.titleRig.quaternius ? 1.02 : 1.08;
    const halfH = anchorDist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const halfW = halfH * this.camera.aspect;
    const charHalfHeight = 0.92 * anchorScale;
    this.titleAnchor.position.set(halfW * 0.5, -charHalfHeight, -anchorDist);
    // Quaternius +90° face-fix vs procedural +X: add PI so the lobby still faces the camera.
    const titleFace =
      TacticalGameEngine.TITLE_FACE_YAW +
      this.titleYaw +
      (this.titleRig.quaternius ? Math.PI : 0);
    this.titleAnchor.rotation.set(0, titleFace, 0);
    this.titleAnchor.scale.setScalar(anchorScale);
    this.titleRig.root.position.set(0, 0, 0);
    this.titleRig.root.rotation.set(0, 0, 0);
    this.titleRig.bodyPivot.rotation.y = this.titleRig.quaternius ? Math.PI / 2 : 0;
    const isPiko = this.titleRigClass === 'tank';
    const twitchX = isPiko ? Math.sin(this.elapsedTime * 27) * 0.012 : 0;
    const twitchZ = isPiko ? Math.cos(this.elapsedTime * 33) * 0.012 : 0;
    this.titleRig.bodyPivot.position.set(
      twitchX,
      Math.sin(this.elapsedTime * (isPiko ? 4.2 : 1.55)) * (isPiko ? 0.045 : 0.03),
      twitchZ,
    );
    if (this.titleRig.quaternius) {
      resetQuaterniusSpeechPose(this.titleRig.quaternius);
      updateQuaterniusLocomotion(this.titleRig.quaternius, 0, dt);
      updateQuaterniusSpeech(
        this.titleRig.quaternius,
        this.audio.getVoiceLevel(),
        this.audio.isSpeaking(),
        this.elapsedTime,
        dt,
      );
    }
  }

  private renderFrame(dt = 0.016): void {
    if (this.phase === 'title') this.syncTitleOperator(dt);
    if (this.svinovOverpasses && this.selectedMap === 'svinov') {
      const p = this.player;
      this.svinovOverpasses.visible = this.phase === 'title' || !p ||
        !SVINOV_MAP_DATA.highwayBridges.some((b) =>
          p.x > b.x0 - 12 && p.x < b.x1 + 12 && Math.abs(p.z - b.cz) < b.deckW / 2 + 12,
        );
    }
    const useRightBlur =
      this.phase === 'title' &&
      this.titleRig &&
      this.titleOperatorVisible() &&
      this.titleBgTarget &&
      this.titleBackdropScene &&
      this.titleBackdropCamera;

    if (useRightBlur) {
      // Pass 1: render background 3D map into offscreen target
      this.renderer.setRenderTarget(this.titleBgTarget);
      this.renderer.autoClear = true;
      this.renderer.render(this.scene, this.camera);
      // Pass 2: composite to screen with right-half soft blur & darkening
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.titleBackdropScene!, this.titleBackdropCamera!);
      // Pass 3: render razor-sharp 3D operator on top of the blurred dark right backdrop
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.titleStage, this.camera);
      this.renderer.autoClear = true;
      return;
    }

    this.renderer.autoClear = true;
    const usedPost =
      this.phase !== 'title' &&
      this.postFx &&
      this.qualityLevel !== 'low' &&
      !this.isSoftwareGl &&
      this.postFx.render();
    if (!usedPost) this.renderer.render(this.scene, this.camera);
    if (this.phase === 'title' && this.titleRig && this.titleOperatorVisible()) {
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.titleStage, this.camera);
      this.renderer.autoClear = true;
    }
  }

  public preloadAudio(onProgress?: (loaded: number, total: number) => void): Promise<void> {
    return this.audio.preloadAllAssets(onProgress);
  }

  /** Called when entering the lobby after all assets are loaded; unlocks audio, starts lobby music and greeting quip. */
  public enterLobby(): void {
    this.audio.init();
    this.audio.setCharacter(this.selectedClass);
    this.audio.setLobby(true);
    this.audio.preloadAllClassQuips();
    this.audio.playQuip('lobby', true, this.selectedClass);
  }

  public startMatch(
    classKey?: ClassKey,
    mapKey?: MapKey,
    timeOfDay?: TimeOfDay,
    matchMode?: MatchMode,
    squadMates?: SquadMates,
  ): void {
    if (classKey) this.selectedClass = classKey;
    if (mapKey) this.selectedMap = mapKey;
    if (timeOfDay) this.selectedTimeOfDay = timeOfDay;
    if (matchMode) this.matchMode = matchMode;
    if (squadMates) this.squadMates = [squadMates[0], squadMates[1]];
    this.audio.setCharacter(this.selectedClass);
    this.audio.init();
    this.audio.preloadAllClassQuips();
    this.audio.setLobby(false);
    this.audio.pauseAmbience(false);
    this.keys.clear();
    this.mouse.down = false;
    this.exitPointerLock();
    this.resetTouchSticks();

    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.frameTimeEma = 0;
    this.adaptiveEvalTimer = 0;
    this.endResult = null;
    this.pendingEnd = null;
    this.endDelayTimer = 0;
    this.kills = 0;
    this.damageDealt = 0;
    this.revives = 0;
    this.destroyedCount = 0;
    this.killFeed = [];
    this.hitIndicators = [];
    this.trauma = 0;
    this.damageFlash = 0;
    this.hitstopTimer = 0;
    this.pendingExplosions = [];
    this.explosionsThisFrame = 0;
    this.meleeCd = 0;
    this.hitmarkerTimer = 0;
    this.rightTapFireTimer = 0;
    this.hudFireHeld = false;
    this.aimLockActive = false;
    this.camera.fov = FPS_CAMERA_FOV;
    this.camera.near = FPS_CAMERA_NEAR;
    this.camera.updateProjectionMatrix();
    this.desktopGrenadeHeld = false;
    this.grenadeAimState.active = false;
    this.grenadeAimState.useWorldTarget = false;
    this.nextSupplyDropSec = 42;
    this.matchStartTime = this.elapsedTime;

    this.buildArenaAndSquads(this.selectedClass);
    this.beginDrop();
    if (this.player) {
      this.camYaw = this.player.angle;
      this.camPitch = 1.05;
      this.player.targetAngle = this.player.angle;
      this.camFocusX = this.player.x;
      this.camFocusZ = this.player.z;
    }
    this.showToast('LETADLO NAD MAPOU · MEZERNÍK NEBO KLIK = VÝSKOK');
    this.audio.playMatchStart();
    this.audio.playQuip('start', true);
    this.emitHud();
    this.syncCameraParent();
    this.updateVisualShadersAndCamera(0.016);
    this.renderer.render(this.scene, this.camera);
    this.renderMinimap();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      document.body.dataset.state = 'paused';
      this.keys.clear();
      this.mouse.down = false;
      this.exitPointerLock();
      this.resetTouchSticks();
      this.audio.pauseAmbience(true);
      this.frameTimeEma = 0;
      this.adaptiveEvalTimer = 0;
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      document.body.dataset.state = 'playing';
      resetAimCarry(this.aimCarry);
      this.audio.pauseAmbience(false);
      this.lastPerfTime = performance.now();
      this.frameTimeEma = 0;
      this.adaptiveEvalTimer = 0;
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.titleStep = 'class';
    document.body.dataset.state = 'title';
    this.keys.clear();
    this.mouse.down = false;
    this.exitPointerLock();
    this.resetTouchSticks();
    this.endResult = null;
    this.pendingEnd = null;
    this.audio.setInStorm(false);
    this.audio.pauseAmbience(false);
    this.audio.setCharacter(this.selectedClass);
    this.audio.setLobby(true);
    this.audio.playQuip('lobby', true, this.selectedClass);
    this.selectedMap = 'dov';
    this.buildArenaAndSquads(this.selectedClass, 'dov');
    this.camera.fov = TITLE_CAMERA_FOV;
    this.camera.near = TITLE_CAMERA_NEAR;
    this.camera.rotation.set(0, 0, 0);
    this.camera.updateProjectionMatrix();
    this.viewmodel.root.visible = false;
    this.syncCameraParent();
    this.resetMapPreviewCamera();
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.init();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  public triggerReload(): void {
    if (this.phase !== 'playing' || !this.player) return;
    this.startReload(this.player);
  }

  public triggerMedkit(): void {
    if (this.phase !== 'playing' || !this.player) return;
    this.useMedkit(this.player);
  }

  private screenDirToWorldXZ(screenX: number, screenY: number): { x: number; z: number } {
    return moveInputToWorldXZ(screenX, screenY, this.camYaw);
  }

  private getMouseGroundXZ(): { x: number; z: number } | null {
    const logical = getLogicalViewportSize();
    const w = Math.max(1, this.mountEl.clientWidth || logical.width);
    const h = Math.max(1, this.mountEl.clientHeight || logical.height);
    _ndc.x = (this.mouse.x / w) * 2 - 1;
    _ndc.y = -(this.mouse.y / h) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    if (_raycaster.ray.intersectPlane(_groundPlane, _planeHit)) {
      return { x: _planeHit.x, z: _planeHit.z };
    }
    return null;
  }

  public setGrenadeAimPreview(active: boolean, screenX = 0, screenY = 1, power = 0): void {
    this.grenadeAimState.active = active && this.phase === 'playing' && !!this.player && this.player.grenades > 0;
    this.grenadeAimState.useWorldTarget = false;
    this.grenadeAimState.screenX = screenX;
    this.grenadeAimState.screenY = screenY;
    this.grenadeAimState.power = clamp(power, 0, 1);
  }

  private updateDesktopGrenadeTarget(): { x: number; z: number } | null {
    const p = this.player;
    if (!p) return null;
    const hit = !this.pointerLocked && this.mouse.active ? this.getMouseGroundXZ() : null;
    const dx = hit ? hit.x - p.x : Math.cos(p.angle) * 12.5;
    const dz = hit ? hit.z - p.z : Math.sin(p.angle) * 12.5;
    const d = Math.hypot(dx, dz);
    const clampedD = clamp(d || 12.5, 3.2, 18.5);
    const a = d > 0.05 ? Math.atan2(dz, dx) : p.angle;
    const tx = p.x + Math.cos(a) * clampedD;
    const tz = p.z + Math.sin(a) * clampedD;
    this.grenadeAimState.worldX = tx;
    this.grenadeAimState.worldZ = tz;
    return { x: tx, z: tz };
  }

  public triggerGrenade(): void {
    if (this.phase !== 'playing' || !this.player) return;
    this.grenadeAimState.active = false;
    this.grenadeAimState.useWorldTarget = false;
    const p = this.player;
    const target = !this.isTouchDevice && this.mouse.active ? this.updateDesktopGrenadeTarget() : null;
    if (target) {
      this.throwGrenade(p, target.x, target.z);
    } else {
      this.throwGrenade(p, p.x + Math.cos(p.angle) * 13.0, p.z + Math.sin(p.angle) * 13.0);
    }
  }

  public triggerGrenadeInScreenDir(screenX: number, screenY: number, power: number): void {
    this.grenadeAimState.active = false;
    this.grenadeAimState.useWorldTarget = false;
    if (this.phase !== 'playing' || !this.player) return;
    const p = this.player;
    const len = Math.hypot(screenX, screenY);
    if (len < 0.05) {
      this.throwGrenade(p, p.x + Math.cos(p.angle) * 13.0, p.z + Math.sin(p.angle) * 13.0);
      return;
    }
    const worldDir = this.screenDirToWorldXZ(screenX / len, screenY / len);
    const wLen = Math.hypot(worldDir.x, worldDir.z) || 1;
    const dist = 3.5 + clamp(power, 0, 1) * 18.0;
    const tx = p.x + (worldDir.x / wLen) * dist;
    const tz = p.z + (worldDir.z / wLen) * dist;
    this.throwGrenade(p, tx, tz);
  }

  public triggerAbility(): void {
    if (this.phase !== 'playing' || !this.player) return;
    if (this.isDropping()) {
      this.tryDropAction();
      return;
    }
    if (this.player.downed) {
      this.beginSelfRez(this.player);
      return;
    }
    this.activateAbility(this.player);
  }

  public triggerSwitchWeapon(slot?: 0 | 1): void {
    if (this.phase !== 'playing' || !this.player) return;
    const target = slot !== undefined ? slot : this.player.activeSlot === 0 ? 1 : 0;
    this.switchWeapon(this.player, target);
  }

  public triggerPickup(): void {
    if (this.phase !== 'playing' || !this.player || !this.nearbyPickup) return;
    this.collectManualPickup(this.player, this.nearbyPickup);
  }

  /** Hold/release the on-screen fire button (touch). */
  public setHudFireHeld(held: boolean): void {
    this.hudFireHeld = held && this.phase === 'playing';
    if (!this.hudFireHeld) resetTouchLook(this.hudFireAimTouch);
  }

  /** Start drag-to-aim while pressing/holding the on-screen fire button. */
  public beginHudFireAim(
    clientX: number,
    clientY: number,
    source: 'touch' | 'mouse' = 'touch',
  ): void {
    const p = this.player;
    if (this.phase !== 'playing' || !p || !p.alive || p.downed) return;
    this.hudFireAimSource = source;
    beginTouchLook(this.hudFireAimTouch, 0, clientX, clientY, performance.now());
  }

  /** Relative drag-to-aim delta from the held fire button (same feel as right-half look). */
  public moveHudFireAim(clientX: number, clientY: number): void {
    const p = this.player;
    if (this.phase !== 'playing' || !p || !p.alive || p.downed) return;
    const delta = moveTouchLook(this.hudFireAimTouch, clientX, clientY, performance.now());
    if (!delta) return;
    const vp = getLogicalViewportSize();
    accumulateAimDelta(
      this.aimCarry,
      this.hudFireAimSource,
      delta.dx * this.lookSensitivity,
      delta.dy * this.lookSensitivity,
      delta.dtSec,
      vp.width,
      vp.height,
    );
  }

  public endHudFireAim(): void {
    resetTouchLook(this.hudFireAimTouch);
  }

  public triggerMelee(): void {
    if (this.phase !== 'playing' || !this.player) return;
    const p = this.player;
    if (!p.alive || p.downed || this.meleeCd > 0) return;
    this.audio.init();
    this.meleeCd = this.MELEE_MAX_CD;
    p.recoil = 0.42;

    const range = 3.0;
    const halfArc = 1.0; // ~115° wide tactical melee swing
    const cx = p.x + Math.cos(p.angle) * 1.1;
    const cz = p.z + Math.sin(p.angle) * 1.1;

    this.spawnShockRing(cx, cz, 2.7, '#fb923c');
    for (let i = 0; i < 10; i++) {
      const a = p.angle + (i / 9 - 0.5) * halfArc * 1.7;
      const sp = 5.5 + Math.random() * 4.5;
      this.spawnParticle(
        p.x + Math.cos(a) * 0.9,
        1.0,
        p.z + Math.sin(a) * 0.9,
        Math.cos(a) * sp,
        1.2 + Math.random() * 1.4,
        Math.sin(a) * sp,
        0.2,
        0.95,
        '#fed7aa',
        6,
      );
    }

    let hitAny = false;
    for (const e of this.soldiers) {
      if (!e.alive || e.teamId === p.teamId) continue;
      const d = dist2D(p.x, p.z, e.x, e.z);
      if (d > range + e.radius) continue;
      const ang = Math.atan2(e.z - p.z, e.x - p.x);
      if (Math.abs(normalizeAngle(ang - p.angle)) <= halfArc) {
        e.knockVx += Math.cos(ang) * 13.5;
        e.knockVz += Math.sin(ang) * 13.5;
        this.damageSoldier(e, 44, p, 'PAŽBA DO KSICHTU', p.x, p.z, false);
        hitAny = true;
      }
    }

    for (const obs of this.obstacles) {
      if (obs.destroyed || !obs.destructible) continue;
      const d = dist2D(cx, cz, obs.x, obs.z);
      if (d <= range + Math.max(obs.w, obs.d) * 0.55) {
        this.damageObstacle(obs, 56, obs.x, obs.z, p, false);
        hitAny = true;
      }
    }

    if (hitAny) {
      this.trauma = Math.min(1, this.trauma + 0.28);
      triggerHaptic(22);
    } else {
      this.audio.playSwitch();
      triggerHaptic(10);
    }
    this.emitHud();
  }

  public dispose(): void {
    this.disposed = true;
    this.glContextLost = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.frameId = 0;
    this.resizeObserver.disconnect();
    this.boundCleanup.forEach((fn) => fn());
    this.audio.setMuted(true);
    this.audio.dispose();
    this.flashlightSpot.shadow.dispose();

    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    const renderTargets = new Set<THREE.WebGLRenderTarget>();
    const excludedTextures = new Set<string>();

    if (this.titleBgTarget) {
      renderTargets.add(this.titleBgTarget);
      // Disposing the render target releases its attachments; avoid a second texture dispose.
      excludedTextures.add(this.titleBgTarget.texture.uuid);
    }

    const addTexture = (value: unknown): void => {
      if (!value) return;
      if (value instanceof THREE.Texture) {
        if (!excludedTextures.has(value.uuid)) textures.add(value);
        return;
      }
      if (Array.isArray(value)) {
        for (const item of value) addTexture(item);
      }
    };

    // Keep manually disposed textures in the same Set so nothing is disposed twice.
    addTexture(this.titleEnvTex);
    addTexture(this.dovGroundTexture);
    addTexture(this.stodolniGroundTexture);
    addTexture(this.bazalyGroundTexture);
    addTexture(this.svinovGroundTexture);
    for (const value of Object.values(this.textures)) addTexture(value);
    addTexture(this.wetGroundUniforms?.uRayDistTex.value);

    const collectMaterial = (mat: THREE.Material | null | undefined): void => {
      if (!mat || mat.userData?.sharedTemplate || materials.has(mat)) return;
      materials.add(mat);
      for (const key of Object.keys(mat)) {
        addTexture((mat as unknown as Record<string, unknown>)[key]);
      }
      const shaderMat = mat as THREE.ShaderMaterial;
      if (shaderMat.uniforms) {
        for (const uniform of Object.values(shaderMat.uniforms)) {
          addTexture(uniform?.value);
        }
      }
    };

    const collectObject = (obj: THREE.Object3D): void => {
      // Quaternius geometries are shared with cached templates — never dispose those.
      const fromQuaternius = !!obj.userData?.fromQuaternius;
      const geoHolder = obj as THREE.Object3D & { geometry?: THREE.BufferGeometry };
      if (geoHolder.geometry && !fromQuaternius) geometries.add(geoHolder.geometry);
      const mesh = obj as THREE.Mesh;
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          for (const m of mesh.material) collectMaterial(m);
        } else {
          collectMaterial(mesh.material);
        }
      }
    };

    this.scene.traverse(collectObject);
    this.titleStage.traverse(collectObject);
    if (this.titleBackdropScene) this.titleBackdropScene.traverse(collectObject);
    // Include pooled instanced meshes explicitly even if detached from the scene graph.
    if (this.particleInst) collectObject(this.particleInst);
    if (this.debrisInst) collectObject(this.debrisInst);
    if (this.tracerInst) collectObject(this.tracerInst);

    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const texture of textures) texture.dispose();
    for (const target of renderTargets) target.dispose();

    this.postFx?.dispose();
    this.skyDome?.dispose();
    this.viewmodel.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }

  // =========================================================================
  // SCENE SETUP
  // =========================================================================
  private setupLighting(): void {
    // Deep night storm hemisphere fill (brightened slightly on title showcase, darkened in gameplay)
    this.hemiLight = new THREE.HemisphereLight(0x4a6f9c, 0x060a10, 0.22);
    this.hemiLight.position.set(0, 40, 0);
    this.scene.add(this.hemiLight);

    // Subtle cool moonlight directional key light so container silhouettes stay dimly legible
    this.keyLight = new THREE.DirectionalLight(0x9bc0ea, 0.34);
    this.keyLight.position.set(22, 34, 18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 6;
    this.keyLight.shadow.camera.far = 92;
    const d = 22;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight, this.keyLight.target);

    // Dim cold rim backlight
    this.rimLight = new THREE.DirectionalLight(0x3a6fa8, 0.22);
    this.rimLight.position.set(-28, 18, -22);
    this.scene.add(this.rimLight);

    // Real tactical 3D weapon flashlight with optical lens map & soft shadows on cover/enemies
    this.flashlightSpot = new THREE.SpotLight(0xfff5e0, 210, 22, 0.56, 0.58, 1.15);
    this.flashlightSpot.map = this.textures.flashlightLensMap;
    this.flashlightSpot.position.set(0, 1.54, 0);
    this.flashlightSpot.castShadow = !this.isSoftwareGl;
    const spotShadowSize = this.qualityLevel === 'high' ? 2048 : 1024;
    this.flashlightSpot.shadow.mapSize.set(spotShadowSize, spotShadowSize);
    this.flashlightSpot.shadow.camera.near = 0.25;
    this.flashlightSpot.shadow.camera.far = 38;
    this.flashlightSpot.shadow.bias = -0.0003;
    this.flashlightSpot.shadow.normalBias = 0.03;
    this.flashlightSpot.shadow.radius = this.qualityLevel === 'high' ? 3 : 1.5;
    this.arenaPivot.add(this.flashlightSpot, this.flashlightSpot.target);

    // Smooth personal close-awareness glow illuminating the immediate area around the operator
    this.playerNearLight = new THREE.PointLight(0xbfd9f8, 8.5, 10.5, 1.45);
    this.playerNearLight.position.set(0, 2.55, 0);
    this.arenaPivot.add(this.playerNearLight);

    // Dynamic unshadowed point lights for muzzle flash & explosions
    this.muzzleLight = new THREE.PointLight(0xffcf70, 0, 14, 1.8);
    this.muzzleLight.position.set(0, 1.4, 0);
    this.arenaPivot.add(this.muzzleLight);

    this.blastLight = new THREE.PointLight(0xff6b2b, 0, 28, 1.45);
    this.blastLight.position.set(0, 2.2, 0);
    this.arenaPivot.add(this.blastLight);
  }

  private setupGroundAndCompound(): void {
    const groundMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: this.textures.asphaltMap,
      roughnessMap: this.textures.asphaltRoughness,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.055,
      roughness: 0.72,
      metalness: 0.06,
      clearcoat: 0.28,
      clearcoatRoughness: 0.42,
      reflectivity: 0.28,
      envMapIntensity: 0.42,
    });
    this.groundMat = groundMat;
    this.wetGroundUniforms = applyWetAsphaltShader(groundMat);

    // Extended outdoor asphalt so edges dissolve into fog (resized per map via ensurePlayWorldSize)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE + 80, WORLD_SIZE + 80), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.groundMesh = ground;
    this.arenaPivot.add(ground);

    const compound = createPerimeterCompound(WORLD_SIZE, this.textures);
    this.perimeterCompound = compound;
    this.arenaPivot.add(compound);

    const yardDetails = createIndustrialYardDetails(WORLD_SIZE);
    this.yardStaticGroup.add(yardDetails);
    this.arenaPivot.add(this.yardStaticGroup);
  }

  private ensurePlayWorldSize(mapKey: MapKey): void {
    const next = mapWorldSize(mapKey);
    this.playWorldSize = next;
    this.halfWorld = next * 0.5;
    if (!this.groundMesh) return;
    const want = next + 80;
    const geo = this.groundMesh.geometry as THREE.PlaneGeometry;
    const params = geo.parameters;
    if (Math.abs(params.width - want) > 0.5 || Math.abs(params.height - want) > 0.5) {
      geo.dispose();
      this.groundMesh.geometry = new THREE.PlaneGeometry(want, want);
    }
  }

  private applyMapStaticEnvironment(mapKey: MapKey): void {
    this.ensurePlayWorldSize(mapKey);
    if (mapKey !== 'dov' && this.groundMat) {
      this.groundMat.roughnessMap = this.textures.asphaltRoughness;
      this.groundMat.bumpMap = this.textures.asphaltBump;
      this.groundMat.clearcoat = 0.28;
    }
    if (this.perimeterCompound) this.perimeterCompound.visible = mapKey !== 'dov';
    this.yardStaticGroup.visible = false;
    if (this.dovStaticGroup) this.dovStaticGroup.visible = false;
    if (this.stodolniStaticGroup) this.stodolniStaticGroup.visible = false;
    if (this.bazalyStaticGroup) this.bazalyStaticGroup.visible = false;
    if (this.svinovStaticGroup) this.svinovStaticGroup.visible = false;

    if (mapKey === 'dov') {
      const DOV_ARCH_REV = 6;
      if ((this as { dovArchRev?: number }).dovArchRev !== DOV_ARCH_REV) {
        if (this.dovStaticGroup) {
          this.arenaPivot.remove(this.dovStaticGroup);
          this.disposeObject3D(this.dovStaticGroup);
          this.dovStaticGroup = null;
        }
        this.dovGroundTexture?.dispose();
        this.dovGroundTexture = null;
        (this as { dovArchRev?: number }).dovArchRev = DOV_ARCH_REV;
      }
      if (!this.dovGroundTexture) {
        this.dovGroundTexture = createDovGroundTexture(this.renderer.capabilities.getMaxAnisotropy());
      }
      if (!this.dovStaticGroup) {
        this.dovStaticGroup = createDovArchitectureGroup(!this.isSoftwareGl);
        this.arenaPivot.add(this.dovStaticGroup);
      }
      this.dovStaticGroup.visible = true;
      if (this.groundMat.map !== this.dovGroundTexture) {
        this.groundMat.map = this.dovGroundTexture;
        this.groundMat.needsUpdate = true;
      }
      // The shared asphalt roughness map marks puddles; on the DOV plan those read as blown-out white.
      this.groundMat.roughnessMap = null;
      this.groundMat.bumpMap = null;
      this.groundMat.clearcoat = 0.08;
      this.groundMat.needsUpdate = true;
    } else if (mapKey === 'stodolni') {
      if (!this.stodolniGroundTexture) {
        this.stodolniGroundTexture = createStodolniGroundTexture(this.renderer.capabilities.getMaxAnisotropy());
      }
      if (!this.stodolniStaticGroup) {
        this.stodolniStaticGroup = createStodolniArchitectureGroup(!this.isSoftwareGl);
        this.arenaPivot.add(this.stodolniStaticGroup);
      }
      this.stodolniStaticGroup.visible = true;
      if (this.groundMat.map !== this.stodolniGroundTexture) {
        this.groundMat.map = this.stodolniGroundTexture;
        this.groundMat.needsUpdate = true;
      }
    } else if (mapKey === 'bazaly') {
      if (!this.bazalyGroundTexture) {
        this.bazalyGroundTexture = createBazalyGroundTexture(this.renderer.capabilities.getMaxAnisotropy());
      }
      if (!this.bazalyStaticGroup) {
        this.bazalyStaticGroup = createBazalyArchitectureGroup(!this.isSoftwareGl);
        this.arenaPivot.add(this.bazalyStaticGroup);
      }
      this.bazalyStaticGroup.visible = true;
      if (this.groundMat.map !== this.bazalyGroundTexture) {
        this.groundMat.map = this.bazalyGroundTexture;
        this.groundMat.needsUpdate = true;
      }
    } else if (mapKey === 'svinov') {
      // Rebuild when layout revision bumps (Peterkova / mosty realism pass)
      const SVINOV_ARCH_REV = 5;
      if ((this as { svinovArchRev?: number }).svinovArchRev !== SVINOV_ARCH_REV) {
        if (this.svinovStaticGroup) {
          this.arenaPivot.remove(this.svinovStaticGroup);
          this.disposeObject3D(this.svinovStaticGroup);
          this.svinovStaticGroup = null;
          this.svinovOverpasses = undefined;
        }
        this.svinovGroundTexture?.dispose();
        this.svinovGroundTexture = null;
        (this as { svinovArchRev?: number }).svinovArchRev = SVINOV_ARCH_REV;
      }
      if (!this.svinovGroundTexture) {
        this.svinovGroundTexture = createSvinovGroundTexture(this.renderer.capabilities.getMaxAnisotropy());
      }
      if (!this.svinovStaticGroup) {
        this.svinovStaticGroup = createSvinovArchitectureGroup(!this.isSoftwareGl);
        this.svinovOverpasses = this.svinovStaticGroup.getObjectByName('svinov-overpasses');
        this.arenaPivot.add(this.svinovStaticGroup);
      }
      this.svinovStaticGroup.visible = true;
      if (this.groundMat.map !== this.svinovGroundTexture) {
        this.groundMat.map = this.svinovGroundTexture;
        this.groundMat.roughness = 0.55;
        this.groundMat.metalness = 0.28;
        this.groundMat.needsUpdate = true;
      }
    } else {
      this.yardStaticGroup.visible = true;
      if (this.groundMat.map !== this.textures.asphaltMap) {
        this.groundMat.map = this.textures.asphaltMap;
        this.groundMat.needsUpdate = true;
      }
      this.groundMat.roughnessMap = this.textures.asphaltRoughness;
      this.groundMat.bumpMap = this.textures.asphaltBump;
      this.groundMat.clearcoat = 0.28;
      this.groundMat.needsUpdate = true;
    }
  }

  private setupStormVisuals(): void {
    this.stormWallMat = createStormWallMaterial();
    const cylGeo = new THREE.CylinderGeometry(1, 1, 9.5, 72, 1, true);
    cylGeo.translate(0, 4.75, 0);
    this.stormWallMesh = new THREE.Mesh(cylGeo, this.stormWallMat);
    this.arenaPivot.add(this.stormWallMesh);

    const nextGeo = new THREE.RingGeometry(0.985, 1.0, 72);
    nextGeo.rotateX(-Math.PI / 2);
    this.nextZoneRing = new THREE.Mesh(
      nextGeo,
      new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.nextZoneRing.position.y = 0.04;
    this.arenaPivot.add(this.nextZoneRing);
  }

  private setupTacticalVisuals(): void {
    // Dynamic raytraced weapon range ribbon (clips cleanly around walls & cover)
    const arcCount = this.RANGE_ARC_STEPS + 1;
    const rangeGeo = new THREE.BufferGeometry();
    rangeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arcCount * 2 * 3), 3));
    rangeGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(arcCount * 2 * 3), 3));
    const arcIndices: number[] = [];
    for (let i = 0; i < this.RANGE_ARC_STEPS; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      arcIndices.push(a, c, b, b, c, d);
    }
    rangeGeo.setIndex(arcIndices);
    this.weaponRangeArc = new THREE.Mesh(
      rangeGeo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.weaponRangeArc.frustumCulled = false;
    this.weaponRangeArc.visible = false;
    this.arenaPivot.add(this.weaponRangeArc);

    // Subtle ground-level raytraced center sightline from muzzle to effective reach / obstacle / target
    const aimGeo = new THREE.BufferGeometry();
    aimGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 3), 3));
    aimGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(4 * 3), 3));
    aimGeo.setIndex([0, 2, 1, 1, 2, 3]);
    this.weaponAimLine = new THREE.Mesh(
      aimGeo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.weaponAimLine.frustumCulled = false;
    this.weaponAimLine.visible = false;
    this.arenaPivot.add(this.weaponAimLine);

    // End-of-range / wall-impact / target-lock tactical ring on the ground
    const markerGeo = new THREE.RingGeometry(0.26, 0.40, 24);
    markerGeo.rotateX(-Math.PI / 2);
    this.weaponRangeMarker = new THREE.Mesh(
      markerGeo,
      new THREE.MeshBasicMaterial({
        color: '#67e8f9',
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.weaponRangeMarker.visible = false;
    this.arenaPivot.add(this.weaponRangeMarker);

    // Live grenade drag-to-aim ground target ring & arc preview
    this.grenadeAimRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 32),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.grenadeAimRing.rotation.x = -Math.PI / 2;
    this.grenadeAimRing.visible = false;
    this.arenaPivot.add(this.grenadeAimRing);

    const gArcGeo = new THREE.BufferGeometry();
    gArcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(17 * 3), 3));
    this.grenadeAimLine = new THREE.Line(
      gArcGeo,
      new THREE.LineBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    );
    this.grenadeAimLine.frustumCulled = false;
    this.grenadeAimLine.visible = false;
    this.arenaPivot.add(this.grenadeAimLine);
  }

  private setupPooledEffects(): void {
    // 1. Pooled glowing particles (sparks, embers, blood, smoke)
    const pGeo = new THREE.DodecahedronGeometry(0.14, 0);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.particleInst = new THREE.InstancedMesh(pGeo, pMat, this.MAX_PARTICLES);
    this.particleInst.frustumCulled = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        gravity: 9.8,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleInst.setMatrixAt(i, _mat4);
      this.particleInst.setColorAt(i, _color.set(0xffffff));
    }
    this.particleInst.instanceMatrix.needsUpdate = true;
    this.arenaPivot.add(this.particleInst);

    // 2. Pooled 3D physical debris (splinters, concrete chunks, spinning brass shells)
    const dGeo = new THREE.BoxGeometry(1, 1, 1);
    const dMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.65,
      metalness: 0.25,
    });
    this.debrisInst = new THREE.InstancedMesh(dGeo, dMat, this.MAX_DEBRIS);
    this.debrisInst.frustumCulled = false;
    for (let i = 0; i < this.MAX_DEBRIS; i++) {
      this.debrisList.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        sx: 0.1,
        sy: 0.1,
        sz: 0.1,
        life: 0,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeScale(0, 0, 0);
      this.debrisInst.setMatrixAt(i, _mat4);
      this.debrisInst.setColorAt(i, _color.set(0xffffff));
    }
    this.debrisInst.instanceMatrix.needsUpdate = true;
    this.arenaPivot.add(this.debrisInst);

    // 2b. Pooled soft dust/smoke sprites for Battlefield-style destruction clouds
    const dustTex = createSoftDustTexture();
    for (let i = 0; i < 30; i++) {
      const mat = new THREE.SpriteMaterial({
        map: dustTex,
        color: 0x8b8f96,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.NormalBlending,
        fog: true,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.position.set(0, -50, 0);
      this.arenaPivot.add(sprite);
      this.dustClouds.push({
        active: false,
        sprite,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        startScale: 1,
        growth: 1,
        spin: 0,
        baseOpacity: 0.5,
      });
    }

    // 3. Pooled tracers — short hot streaks, not arcade bolts
    const tGeo = new THREE.BoxGeometry(1.0, 0.055, 0.055);
    const tMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.tracerInst = new THREE.InstancedMesh(tGeo, tMat, this.MAX_TRACERS);
    this.tracerInst.frustumCulled = false;
    for (let i = 0; i < this.MAX_TRACERS; i++) {
      this.bullets.push({
        active: false,
        x: 0,
        y: 1.05,
        z: 0,
        prevX: 0,
        prevY: 1.05,
        prevZ: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        angle: 0,
        elev: 0,
        dmg: 0,
        knock: 0,
        structDmgMult: 1,
        pierceArmor: false,
        isRocket: false,
        isMolotov: false,
        isFlame: false,
        blastRadius: 0,
        teamId: 0,
        ownerId: -1,
        weaponName: '',
        life: 0,
        colorHex: '#ffe599',
        originX: 0,
        originY: 1.05,
        originZ: 0,
        effectiveRange: 0,
        steepFalloff: false,
      });
      _mat4.makeScale(0, 0, 0);
      this.tracerInst.setMatrixAt(i, _mat4);
      this.tracerInst.setColorAt(i, _color.set('#ffe599'));
    }
    this.tracerInst.instanceMatrix.needsUpdate = true;
    this.arenaPivot.add(this.tracerInst);

    // 5. Pooled shader-driven sonar sound ripples on wet ground
    const ripGeo = new THREE.PlaneGeometry(1, 1);
    ripGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 28; i++) {
      const mat = createSonarRippleMaterial();
      const mesh = new THREE.Mesh(ripGeo, mat);
      mesh.position.y = 0.045;
      mesh.visible = false;
      this.arenaPivot.add(mesh);
      this.ripples.push({
        active: false,
        x: 0,
        z: 0,
        maxR: 4,
        life: 0,
        maxLife: 0.7,
        isEnemy: false,
        mesh,
        mat,
      });
    }

    // 6. Pooled explosion / shockwave expanding rings
    const ringGeo = new THREE.RingGeometry(0.76, 1.0, 32);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 10; i++) {
      const mesh = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0xff9f43,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      mesh.position.y = 0.09;
      mesh.visible = false;
      this.arenaPivot.add(mesh);
      this.shockRings.push({ active: false, life: 0, maxLife: 0.4, maxR: 8, mesh });
    }

    // 7. Pooled glowing directional enemy bootprints (visible clues in darkness when unseen enemies walk!)
    const trackGeo = new THREE.PlaneGeometry(1.38, 0.9);
    trackGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 72; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.textures.footprintTexture,
        color: 0xff784f,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const mesh = new THREE.Mesh(trackGeo, mat);
      mesh.position.y = 0.075;
      mesh.renderOrder = 5;
      mesh.visible = false;
      this.arenaPivot.add(mesh);
      this.enemyTracks.push({
        active: false,
        x: 0,
        z: 0,
        life: 0,
        maxLife: 5.5,
        mesh,
        mat,
      });
    }
  }

  // =========================================================================
  // ARENA & SQUAD GENERATION
  // =========================================================================
  private clearDynamicWorld(): void {
    this.clearDropVisuals();
    this.dropStage = 'none';
    this.clearIncomingSupply();
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    while (this.decalGroup.children.length > 0) {
      this.decalGroup.remove(this.decalGroup.children[0]);
    }
    while (this.fxGroup.children.length > 0) {
      this.fxGroup.remove(this.fxGroup.children[0]);
    }
    this.obstacleMeshes.clear();
    for (const visual of this.fractureVisuals.values()) disposeFractureVisual(visual);
    this.fractureVisuals.clear();
    this.obstacles = [];
    this.soldiers = [];
    this.grenades = [];
    this.loots = [];
    this.fires = [];
    this.decals = [];
    this.pendingExplosions = [];
    this.pendingDeathDrops = [];
    this.pendingDecals = [];
    this.explosionsThisFrame = 0;
    this.lightningBolts = [];
    this.pendingDeathDrops = [];
    this.pendingDecals = [];
    this.hudDirty = false;
    this.deathDropSeq = 0;
    this.nearbyPickup = null;

    for (const b of this.bullets) b.active = false;
    for (const p of this.particles) p.active = false;
    for (const d of this.debrisList) d.active = false;
    for (const dust of this.dustClouds) {
      dust.active = false;
      dust.sprite.visible = false;
    }
    for (const r of this.ripples) {
      r.active = false;
      r.mesh.visible = false;
    }
    for (const sr of this.shockRings) {
      sr.active = false;
      sr.mesh.visible = false;
    }
    for (const tr of this.enemyTracks) {
      tr.active = false;
      tr.mesh.visible = false;
    }
  }

  private clearIncomingSupply(): void {
    const drop = this.incomingSupply;
    if (!drop) return;
    this.fxGroup.remove(drop.marker);
    drop.marker.geometry.dispose();
    drop.marker.material.dispose();
    this.incomingSupply = null;
  }

  private buildArenaAndSquads(playerClass: ClassKey, mapOverride?: MapKey): void {
    const activeMap = mapOverride ?? this.selectedMap;
    this.builtLobbyMap = activeMap;
    this.clearDynamicWorld();
    this.applyMapStaticEnvironment(activeMap);

    this.zone = {
      x: 0,
      z: 0,
      r: this.halfWorld * 1.24,
      startR: this.halfWorld * 1.24,
      targetX: (Math.random() - 0.5) * 20,
      targetZ: (Math.random() - 0.5) * 20,
      targetR: this.halfWorld * 0.72,
      phase: 1,
      timer: 22,
      shrinking: false,
      dps: 4.5,
    };

    let obsId = 1;
    const canPlace = (x: number, z: number, w: number, d: number, pad = 2.8) => {
      if (Math.abs(x) + w / 2 > this.halfWorld - 4 || Math.abs(z) + d / 2 > this.halfWorld - 4) return false;
      for (const o of this.obstacles) {
        if (
          x - w / 2 - pad < o.maxX &&
          x + w / 2 + pad > o.minX &&
          z - d / 2 - pad < o.maxZ &&
          z + d / 2 + pad > o.minZ
        ) {
          return false;
        }
      }
      return true;
    };

    const addObs = (
      type: RectObstacle['type'],
      x: number,
      z: number,
      w: number,
      d: number,
      h: number,
      opts: {
        blocksVision: boolean;
        destructible: boolean;
        hp: number;
        explosive?: boolean;
        reinforced?: boolean;
        bulletDmgMult?: number;
        blastDmgMult?: number;
        styleIndex?: number;
      },
    ) => {
      const obs = makeRectObstacle(obsId++, type, x, z, w, d, h, {
        ...opts,
        serial: `NVLU ${200000 + obsId * 137}`,
      });
      this.obstacles.push(obs);
      const castShadow = !this.isSoftwareGl;
      const bundle =
        type === 'container'
          ? createContainerMesh(obs, this.textures, castShadow)
          : type === 'barrier'
            ? createBarrierMesh(obs, this.textures, castShadow)
            : type === 'crate'
              ? createCrateMesh(obs, this.textures, castShadow)
              : createBarrelMesh(obs, castShadow);
      if (opts.reinforced) {
        // Subtle darker armored finish so players can tell heavy cover at a glance
        bundle.primaryMat.color.multiplyScalar(type === 'container' ? 0.72 : 0.8);
        bundle.primaryMat.metalness = Math.min(0.85, bundle.primaryMat.metalness + 0.25);
      }
      this.obstacleMeshes.set(obs.id, bundle);
      this.worldGroup.add(bundle.group);
    };

    const containerOpts = (reinforced: boolean, styleIndex: number) => ({
      blocksVision: true,
      destructible: true,
      reinforced,
      hp: reinforced ? 1450 : 760,
      bulletDmgMult: reinforced ? 0.32 : 0.55,
      blastDmgMult: reinforced ? 0.72 : 0.9,
      styleIndex,
    });

    const barrierOpts = (reinforced: boolean) => ({
      blocksVision: false,
      destructible: true,
      reinforced,
      hp: reinforced ? 440 : 280,
      bulletDmgMult: reinforced ? 0.55 : 0.75,
      blastDmgMult: reinforced ? 0.85 : 1.0,
    });

    if (activeMap === 'dov') {
      // Register real OpenStreetMap Dolní oblast Vítkovice buildings as indestructible cover
      for (const b of DOV_MAP_DATA.buildings) {
        for (const [bx, bz, bw, bd] of b.colliders) {
          const obs = makeRectObstacle(obsId++, 'building', bx, bz, bw, bd, b.height, {
            blocksVision: true,
            destructible: false,
            hp: 999999,
            serial: b.name,
          });
          this.obstacles.push(obs);
        }
      }

      // Tactical destructible cover in the central courtyard & lanes between VP1, Trafostanice and Gong
      let placed = 0;
      for (let tries = 0; tries < 520 && placed < 8; tries++) {
        const horiz = Math.random() > 0.5;
        const w = horiz ? 8.2 + Math.random() * 1.8 : 3.4;
        const d = horiz ? 3.4 : 8.2 + Math.random() * 1.8;
        const x = (Math.random() - 0.5) * (this.playWorldSize - 16);
        const z = (Math.random() - 0.5) * (this.playWorldSize - 16);
        if (Math.hypot(x, z) < 7.5) continue; // Keep central spawn lane open
        if (canPlace(x, z, w, d, 3.8)) {
          addObs('container', x, z, w, d, 2.9, containerOpts(placed % 3 === 0, placed % 3));
          placed++;
        }
      }

      placed = 0;
      for (let tries = 0; tries < 480 && placed < 18; tries++) {
        const horiz = Math.random() > 0.5;
        const w = horiz ? 4.4 : 1.0;
        const d = horiz ? 1.0 : 4.4;
        const x = (Math.random() - 0.5) * (this.playWorldSize - 14);
        const z = (Math.random() - 0.5) * (this.playWorldSize - 14);
        if (canPlace(x, z, w, d, 2.2)) {
          addObs('barrier', x, z, w, d, 1.15, barrierOpts(placed % 2 === 0));
          placed++;
        }
      }

      placed = 0;
      for (let tries = 0; tries < 420 && placed < 16; tries++) {
        const x = (Math.random() - 0.5) * (this.playWorldSize - 14);
        const z = (Math.random() - 0.5) * (this.playWorldSize - 14);
        if (canPlace(x, z, 1.85, 1.85, 1.7)) {
          addObs('crate', x, z, 1.85, 1.85, 1.4, {
            blocksVision: true,
            destructible: true,
            hp: 75,
            blastDmgMult: 1.25,
          });
          placed++;
        }
      }

      placed = 0;
      for (let tries = 0; tries < 300 && placed < 22; tries++) {
        const x = (Math.random() - 0.5) * (this.playWorldSize - 14);
        const z = (Math.random() - 0.5) * (this.playWorldSize - 14);
        if (canPlace(x, z, 1.15, 1.15, 1.4)) {
          const explosive = Math.random() < 0.62;
          addObs('barrel', x, z, 1.15, 1.15, 1.35, {
            blocksVision: false,
            destructible: true,
            hp: explosive ? 42 : 95,
            explosive,
            blastDmgMult: explosive ? 1.4 : 1.0,
          });
          placed++;
        }
      }
    } else if (activeMap === 'stodolni') {
      // Register Stodolní historic tenement buildings as indestructible cover
      for (const b of STODOLNI_MAP_DATA.buildings) {
        const obs = makeRectObstacle(obsId++, 'building', b.cx, b.cz, b.w, b.d, b.height, {
          blocksVision: true,
          destructible: false,
          hp: 999999,
          serial: b.name,
        });
        this.obstacles.push(obs);
      }

      // Realistic Stodolní urban cover: Ostrava taxis, parked cars, pub patios, kiosks, planters & bins (NO containers!)
      for (const prop of STODOLNI_MAP_DATA.props) {
        const obsType = prop.kind === 'kiosk' || prop.kind === 'dumpster' ? 'crate' : 'barrier';
        const obs = makeRectObstacle(obsId++, obsType, prop.x, prop.z, prop.w, prop.d, prop.h, {
          blocksVision: prop.blocksVision,
          destructible: prop.destructible,
          explosive: prop.explosive,
          hp: prop.hp,
          bulletDmgMult: prop.kind === 'planter' ? 0.55 : 0.85,
          blastDmgMult: prop.explosive ? 1.35 : 1.1,
        });
        this.obstacles.push(obs);
        const bundle = createStodolniPropMesh(prop.kind, obs, !this.isSoftwareGl, prop.color);
        this.worldGroup.add(bundle.group);
        this.obstacleMeshes.set(obs.id, bundle);
      }

      // A few explosive gas/beer-keg barrels tucked near Kebab 24/7, patios & courtyard corners
      const gasSpots: [number, number][] = [
        [-20.5, -9.2],
        [-1.0, 9.2],
        [23.5, -9.2],
        [33.5, 8.8],
        [-26.5, -28.5],
        [12.0, -28.0],
        [-15.5, 28.5],
        [22.0, 28.5],
      ];
      for (const [gx, gz] of gasSpots) {
        if (canPlace(gx, gz, 1.15, 1.15, 0.8)) {
          addObs('barrel', gx, gz, 1.15, 1.15, 1.35, {
            blocksVision: false,
            destructible: true,
            hp: 40,
            explosive: true,
            blastDmgMult: 1.45,
          });
        }
      }
    } else if (activeMap === 'bazaly') {
      // Register Bazaly stadium grandstands & floodlight tower bases as indestructible cover
      for (const st of BAZALY_MAP_DATA.stands) {
        const obs = makeRectObstacle(obsId++, 'building', st.cx, st.cz, st.w, st.d, st.height, {
          blocksVision: true,
          destructible: false,
          hp: 999999,
          serial: st.name,
        });
        this.obstacles.push(obs);
      }
      for (const [tx, tz] of BAZALY_MAP_DATA.towers) {
        const obs = makeRectObstacle(obsId++, 'building', tx, tz, 2.3, 2.3, 22, {
          blocksVision: true,
          destructible: false,
          hp: 999999,
          serial: 'Stožár osvětlení',
        });
        this.obstacles.push(obs);
      }

      // Realistic Bazaly cover: dugouts, adboards, training walls, bufet kiosks & ambulance/broadcast vans
      for (const prop of BAZALY_MAP_DATA.props) {
        const obsType = prop.kind === 'booth' || prop.kind === 'dugout' ? 'crate' : 'barrier';
        const obs = makeRectObstacle(obsId++, obsType, prop.x, prop.z, prop.w, prop.d, prop.h, {
          blocksVision: prop.blocksVision,
          destructible: prop.destructible,
          explosive: prop.explosive,
          hp: prop.hp,
          bulletDmgMult: prop.kind === 'adboard' ? 0.9 : 0.8,
          blastDmgMult: prop.explosive ? 1.35 : 1.15,
        });
        this.obstacles.push(obs);
        const bundle = createBazalyPropMesh(prop.kind, obs, !this.isSoftwareGl);
        this.worldGroup.add(bundle.group);
        this.obstacleMeshes.set(obs.id, bundle);
      }

      // Pyro / propane barrels near bufet kiosks & Kotel corners
      const pyroSpots: [number, number][] = [
        [-28, -51.5],
        [28, -51.5],
        [-28, 51.5],
        [28, 51.5],
        [-38, 26],
        [38, -26],
      ];
      for (const [px, pz] of pyroSpots) {
        if (canPlace(px, pz, 1.15, 1.15, 0.8)) {
          addObs('barrel', px, pz, 1.15, 1.15, 1.35, {
            blocksVision: false,
            destructible: true,
            hp: 40,
            explosive: true,
            blastDmgMult: 1.45,
          });
        }
      }

      // Signature Bazaly centerpiece: high-stakes Kontraband crate right on the center spot!
      const centerSupply = createLootMesh('supply');
      centerSupply.group.position.set(0, 0, 0);
      this.worldGroup.add(centerSupply.group);
      this.loots.push({
        id: ++this.lootSeq,
        x: 0,
        z: 0,
        type: 'supply',
        phase: 0,
        collected: false,
        bundle: centerSupply,
      });
    } else if (activeMap === 'svinov') {
      const stationObstacles = createSvinovStaticObstacles(obsId);
      this.obstacles.push(...stationObstacles);
      obsId += stationObstacles.length;

      // Forecourt props: taxis, buses, cars, kiosks, benches, carts…
      for (const prop of SVINOV_MAP_DATA.props) {
        const obs = createSvinovPropObstacle(obsId++, prop);
        this.obstacles.push(obs);
        const bundle = createSvinovPropMesh(prop.kind, obs, !this.isSoftwareGl, prop.color);
        this.worldGroup.add(bundle.group);
        this.obstacleMeshes.set(obs.id, bundle);
      }

      // Fuel bottles near Peterkova bus stops, parking & under mosty
      const gasSpots: [number, number][] = [
        [-55, -92],
        [55, -92],
        [-85, -55],
        [90, -48],
        [-25, -30],
        [25, -28],
        [-70, 20],
        [70, 52],
      ];
      for (const [gx, gz] of gasSpots) {
        if (canPlace(gx, gz, 1.15, 1.15, 0.8)) {
          addObs('barrel', gx, gz, 1.15, 1.15, 1.35, {
            blocksVision: false,
            destructible: true,
            hp: 40,
            explosive: true,
            blastDmgMult: 1.45,
          });
        }
      }

      // Signature supply at fountain on přednádraží
      const plazaSupply = createLootMesh('supply');
      plazaSupply.group.position.set(-53, 0, -11);
      this.worldGroup.add(plazaSupply.group);
      this.loots.push({
        id: ++this.lootSeq,
        x: -53,
        z: -11,
        type: 'supply',
        phase: 0,
        collected: false,
        bundle: plazaSupply,
      });
    } else {
      // Heroic central container yard composition (2 reinforced anchors + 2 standard containers)
      addObs('container', -11.5, -8.5, 9.6, 3.6, 2.9, containerOpts(true, 0));
      addObs('container', 11.5, -6.5, 3.6, 9.6, 2.9, containerOpts(false, 1));
      addObs('container', -12.0, 9.5, 9.2, 3.6, 2.9, containerOpts(false, 1));
      addObs('container', 9.5, 11.0, 9.6, 3.6, 2.9, containerOpts(true, 0));
      addObs('barrier', -2.5, -6.0, 4.6, 1.0, 1.15, barrierOpts(true));
      addObs('barrier', 5.2, 2.6, 1.0, 4.6, 1.15, barrierOpts(true));
      addObs('crate', -5.4, 2.8, 1.9, 1.9, 1.45, {
        blocksVision: true,
        destructible: true,
        hp: 75,
        blastDmgMult: 1.25,
      });
      addObs('barrel', -4.2, -2.6, 1.15, 1.15, 1.35, {
        blocksVision: false,
        destructible: true,
        hp: 42,
        explosive: true,
        blastDmgMult: 1.4,
      });
      addObs('barrel', 6.8, -1.8, 1.15, 1.15, 1.35, {
        blocksVision: false,
        destructible: true,
        hp: 42,
        explosive: true,
        blastDmgMult: 1.4,
      });

      // Scatter outer industrial containers (every 3rd is heavy reinforced steel!)
      let placed = 0;
      for (let tries = 0; tries < 550 && placed < 24; tries++) {
        const horiz = Math.random() > 0.5;
        const w = horiz ? 8.6 + Math.random() * 2.2 : 3.5;
        const d = horiz ? 3.5 : 8.6 + Math.random() * 2.2;
        const x = (Math.random() - 0.5) * (this.playWorldSize - 18);
        const z = (Math.random() - 0.5) * (this.playWorldSize - 18);
        if (canPlace(x, z, w, d, 4.4)) {
          addObs('container', x, z, w, d, 2.9, containerOpts(placed % 3 === 0, placed % 3));
          placed++;
        }
      }

      // Scatter destructible concrete barriers (half reinforced, half standard)
      placed = 0;
      for (let tries = 0; tries < 400 && placed < 26; tries++) {
        const horiz = Math.random() > 0.5;
        const w = horiz ? 4.4 : 1.0;
        const d = horiz ? 1.0 : 4.4;
        const x = (Math.random() - 0.5) * (this.playWorldSize - 14);
        const z = (Math.random() - 0.5) * (this.playWorldSize - 14);
        if (canPlace(x, z, w, d, 2.4)) {
          addObs('barrier', x, z, w, d, 1.15, barrierOpts(placed % 2 === 0));
          placed++;
        }
      }

      // Scatter destructible wooden crates & explosive barrels
      placed = 0;
      for (let tries = 0; tries < 360 && placed < 24; tries++) {
        const x = (Math.random() - 0.5) * (this.playWorldSize - 14);
        const z = (Math.random() - 0.5) * (this.playWorldSize - 14);
        if (canPlace(x, z, 1.85, 1.85, 1.8)) {
          addObs('crate', x, z, 1.85, 1.85, 1.4, {
            blocksVision: true,
            destructible: true,
            hp: 75,
            blastDmgMult: 1.25,
          });
          placed++;
        }
      }

      placed = 0;
      for (let tries = 0; tries < 300 && placed < 24; tries++) {
        const x = (Math.random() - 0.5) * (this.playWorldSize - 14);
        const z = (Math.random() - 0.5) * (this.playWorldSize - 14);
        if (canPlace(x, z, 1.15, 1.15, 1.4)) {
          const explosive = Math.random() < 0.62;
          addObs('barrel', x, z, 1.15, 1.15, 1.35, {
            blocksVision: false,
            destructible: true,
            hp: explosive ? 42 : 95,
            explosive,
            blastDmgMult: explosive ? 1.4 : 1.0,
          });
          placed++;
        }
      }
    }

    // ---- Loot: dense starter + cover clusters + ring drops (solo BR needs more ground loot) ----
    let lootId = 1;
    const lootPositions = this.loots.map(({ x, z }) => ({ x, z }));
    const lootClearOf = (x: number, z: number, minDist: number) =>
      lootPositions.every((p) => dist2D(p.x, p.z, x, z) >= minDist);

    const spawnLoot = (x: number, z: number, type: LootType, weaponKey?: WeaponKey) => {
      if (!lootClearOf(x, z, 2.1)) return false;
      const flashlightLevel = type === 'flashlight' ? rollFlashlightLevel() : undefined;
      const bundle = createLootMesh(type, weaponKey, flashlightLevel);
      bundle.group.position.set(x, 0, z);
      this.worldGroup.add(bundle.group);
      this.loots.push({
        id: lootId++,
        x,
        z,
        type,
        weaponKey,
        flashlightLevel,
        phase: Math.random() * Math.PI * 2,
        collected: false,
        bundle,
      });
      lootPositions.push({ x, z });
      return true;
    };

    const trySpawnNear = (
      cx: number,
      cz: number,
      radius: number,
      type: LootType,
      weaponKey?: WeaponKey,
    ) => {
      for (let attempt = 0; attempt < 14; attempt++) {
        const pt = this.findFreeSpotNear(cx, cz, radius);
        if (spawnLoot(pt.x, pt.z, type, weaponKey)) return true;
      }
      return false;
    };

    const rollStarter = () => STARTER_WEAPONS[Math.floor(Math.random() * STARTER_WEAPONS.length)];
    const rollWeapon = () => Math.random() < 0.3
      ? PREMIUM_WEAPONS[Math.floor(Math.random() * PREMIUM_WEAPONS.length)]
      : rollStarter();

    // Randomize player drop sector around outer ring so every match feels fresh
    const spawnBaseAngle = Math.random() * Math.PI * 2;
    const spawnScale = this.playWorldSize / WORLD_SIZE;
    const playerSpawnRad = (36 + Math.random() * 8) * Math.min(1.65, 0.55 + spawnScale * 0.45);
    const playerSpawnX = Math.cos(spawnBaseAngle) * playerSpawnRad;
    const playerSpawnZ = Math.sin(spawnBaseAngle) * playerSpawnRad;

    // Reserve one map position for the legendary pickup before populating ordinary loot.
    let legendaryPlaced = false;
    for (let attempt = 0; attempt < 24 && !legendaryPlaced; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = this.halfWorld * (0.25 + Math.random() * 0.4);
      legendaryPlaced = trySpawnNear(Math.cos(angle) * radius, Math.sin(angle) * radius, 6, 'weapon', 'flamethrower');
    }
    for (let x = -this.halfWorld + 4; x < this.halfWorld - 4 && !legendaryPlaced; x += 3) {
      for (let z = -this.halfWorld + 4; z < this.halfWorld - 4 && !legendaryPlaced; z += 3) {
        if (this.obstacles.some((o) => !o.destroyed &&
          x > o.minX - 1.1 && x < o.maxX + 1.1 && z > o.minZ - 1.1 && z < o.maxZ + 1.1)) continue;
        legendaryPlaced = spawnLoot(x, z, 'weapon', 'flamethrower');
      }
    }

    // Starter kit near player's drop (extra weapons/ammo so the first gun is easy to find)
    const starterPool: LootType[] = [
      'weapon', 'weapon', 'ammo', 'ammo', 'medkit', 'armor', 'grenade', 'stim', 'overcharge', 'silencer',
    ];
    const shuffledStarter = starterPool.slice().sort(() => Math.random() - 0.5);
    for (let si = 0; si < shuffledStarter.length; si++) {
      const a = (si / shuffledStarter.length) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 2.4 + Math.random() * 4.8;
      const lt = shuffledStarter[si];
      trySpawnNear(
        playerSpawnX + Math.cos(a) * dist,
        playerSpawnZ + Math.sin(a) * dist,
        3.2,
        lt,
        lt === 'weapon' ? rollStarter() : undefined,
      );
    }

    // Contested golden Kontraband crates across mid map
    for (let ci = 0; ci < 3; ci++) {
      const ca = (ci / 3) * Math.PI * 2 + Math.random() * 0.4;
      const cr = 10 + Math.random() * 18;
      trySpawnNear(Math.cos(ca) * cr, Math.sin(ca) * cr, 5.5, 'supply');
    }
    this.nextSupplyDropSec = 28;

    // Park loot against cover (crates / containers / barriers / buildings)
    const coverAnchors = this.obstacles
      .filter((o) => o.type === 'crate' || o.type === 'container' || o.type === 'barrier' || o.type === 'building')
      .slice()
      .sort(() => Math.random() - 0.5);
    const coverLootTable: LootType[] = [
      'ammo', 'ammo', 'ammo', 'weapon', 'weapon', 'medkit', 'stim', 'armor', 'grenade',
      'flashlight', 'overcharge', 'silencer', 'ammo', 'medkit', 'weapon',
    ];
    let coverLootI = 0;
    const coverLootCap = 58;
    for (const obs of coverAnchors) {
      if (coverLootI >= coverLootCap) break;
      const picks = obs.type === 'building' || obs.type === 'container' ? 2 : 1;
      for (let p = 0; p < picks; p++) {
        if (coverLootI >= coverLootCap) break;
        const side = Math.floor(Math.random() * 4);
        const ox = side === 0 ? obs.w * 0.55 + 1.15 : side === 1 ? -(obs.w * 0.55 + 1.15) : (Math.random() - 0.5) * obs.w;
        const oz = side === 2 ? obs.d * 0.55 + 1.15 : side === 3 ? -(obs.d * 0.55 + 1.15) : (Math.random() - 0.5) * obs.d;
        const t = coverLootTable[Math.floor(Math.random() * coverLootTable.length)];
        const placed = trySpawnNear(
          obs.x + ox,
          obs.z + oz,
          2.6,
          t,
          t === 'weapon' ? rollWeapon() : undefined,
        );
        if (placed) coverLootI++;
      }
    }

    // Ring drops across the yard (scaled out on larger arenas like Svinov)
    const ringScale = Math.min(2.1, this.playWorldSize / WORLD_SIZE);
    const ringLoot: { r: number; count: number; table: LootType[] }[] = [
      { r: 12 * ringScale, count: 12, table: ['ammo', 'ammo', 'medkit', 'stim', 'weapon', 'weapon', 'armor', 'grenade'] },
      { r: 22 * ringScale, count: 16, table: ['ammo', 'ammo', 'medkit', 'stim', 'weapon', 'weapon', 'armor', 'overcharge', 'silencer', 'flashlight'] },
      { r: 34 * ringScale, count: 18, table: ['weapon', 'weapon', 'flashlight', 'stim', 'ammo', 'grenade', 'armor', 'overcharge', 'medkit'] },
      { r: 46 * ringScale, count: 16, table: ['weapon', 'flashlight', 'medkit', 'stim', 'ammo', 'ammo', 'armor', 'silencer', 'grenade'] },
    ];
    for (const ring of ringLoot) {
      for (let i = 0; i < ring.count; i++) {
        const ang = (i / ring.count) * Math.PI * 2 + Math.random() * 0.4;
        const rad = ring.r + (Math.random() - 0.5) * 6 * ringScale;
        const t = ring.table[Math.floor(Math.random() * ring.table.length)];
        trySpawnNear(
          Math.cos(ang) * rad,
          Math.sin(ang) * rad,
          4.5,
          t,
          t === 'weapon' ? rollWeapon() : undefined,
        );
      }
    }

    // ---- Solo BR: every fighter is their own team ----
    const clsKeys = CLASS_ORDER;
    let uid = 1;
    let callIdx = 0;

    const spawnUnit = (
      teamId: number,
      cKey: ClassKey,
      x: number,
      z: number,
      isPl: boolean,
      name: string,
    ) => {
      const pos = this.findFreeSpotNear(x, z, isPl ? 3.5 : 5.5);
      const cls = CLASSES[cKey];
      const rig = createSoldierModel(teamId, cKey, isPl, this.textures, !this.isSoftwareGl);
      rig.root.position.set(pos.x, 0, pos.z);
      this.worldGroup.add(rig.root);
      const primaryKey = isPl ? this.selectedWeapon : STARTER_WEAPONS.includes(cls.primary) ? cls.primary : rollStarter();
      const primaryDef = WEAPONS[primaryKey];
      const aimAng = isPl ? -Math.PI * 0.25 : Math.atan2(-pos.z, -pos.x);
      const unit: SoldierEntity = {
        id: uid++,
        name,
        teamId,
        isPlayer: isPl,
        classKey: cKey,
        x: pos.x,
        y: 0,
        z: pos.z,
        vx: 0,
        vy: 0,
        vz: 0,
        knockVx: 0,
        knockVz: 0,
        radius: 0.68,
        angle: aimAng,
        targetAngle: aimAng,
        hp: cls.hp,
        maxHp: cls.hp,
        armor: cls.armor,
        maxArmor: cls.armor,
        speed: cls.speed,
        alive: true,
        downed: false,
        bleedHp: 100,
        reviveProgress: 0,
        selfRezAvailable: true,
        selfRezing: false,
        koTimer: 0,
        slots: [
          {
            weaponKey: primaryKey,
            ammo: primaryDef.mag,
            reserve: primaryDef.isExplosive ? 4 : primaryDef.mag * 3,
          },
          { weaponKey: 'fists', ammo: 0, reserve: 0 },
        ],
        activeSlot: 0,
        flashlightLevel: 1,
        reloading: false,
        reloadTimer: 0,
        fireCooldown: 0,
        medkits: cls.medkits,
        grenades: cls.grenades,
        abilityTimer: 0,
        abilityCd: 0,
        stimTimer: 0,
        stealthTimer: 0,
        stillTimer: 0,
        muzzleTimer: 0,
        weaponRaiseTimer: 0,
        weaponLift: 0,
        shotYaw: aimAng,
        recoil: 0,
        hitFlash: 0,
        walkDist: 0,
        footstepTimer: Math.random() * 0.35,
        stepSide: Math.random() > 0.5 ? 1 : -1,
        revealTimer: 0,
        currentSpread: primaryDef.spreadStill,
        rig,
        ai: {
          goalX: pos.x,
          goalZ: pos.z,
          thinkTimer: isPl ? 0.4 : 3.5 + Math.random() * 3.2,
          strafeDir: Math.random() > 0.5 ? 1 : -1,
          grenadeCd: 14 + Math.random() * 10,
          alertX: 0,
          alertZ: 0,
          alertTimer: 0,
        },
      };
      this.syncSoldierWeaponMesh(unit);
      this.soldiers.push(unit);
      if (isPl) {
        this.player = unit;
        this.camYaw = unit.angle;
        this.camPitch = AIM_CAMERA_CONFIG.defaultPitchRad;
        this.camFocusX = unit.x;
        this.camFocusZ = unit.z;
      }
    };

    // Player (+ optional AI squadmates on team 0) + enemy bots around the ring
    spawnUnit(0, playerClass, playerSpawnX, playerSpawnZ, true, 'YOU');
    if (this.matchMode === 'squad') {
      for (let i = 0; i < 2; i++) {
        const a = spawnBaseAngle + (i === 0 ? 0.55 : -0.55);
        const cKey = this.squadMates[i];
        spawnUnit(
          0,
          cKey,
          playerSpawnX + Math.cos(a) * 4.2,
          playerSpawnZ + Math.sin(a) * 4.2,
          false,
          CALLSIGNS[callIdx++ % CALLSIGNS.length],
        );
      }
    }
    const botCount = this.matchMode === 'squad' ? 15 : 17;
    for (let i = 0; i < botCount; i++) {
      const teamId = i + 1;
      const ang = spawnBaseAngle + ((i + 1) / (botCount + 1)) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
      const rad = 40 + (i % 3) * 6 + Math.random() * 3;
      const cKey = clsKeys[i % clsKeys.length];
      spawnUnit(
        teamId,
        cKey,
        Math.cos(ang) * rad,
        Math.sin(ang) * rad,
        false,
        CALLSIGNS[callIdx++ % CALLSIGNS.length],
      );
    }
  }

  private findFreeSpotNear(cx: number, cz: number, radius: number): { x: number; z: number } {
    for (let i = 0; i < 84; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = i === 0 ? 0 : i < 40 ? Math.random() * radius : radius + Math.random() * 20;
      const x = clamp(cx + Math.cos(ang) * r, -this.halfWorld + 4, this.halfWorld - 4);
      const z = clamp(cz + Math.sin(ang) * r, -this.halfWorld + 4, this.halfWorld - 4);
      let blocked = false;
      for (const o of this.obstacles) {
        if (o.destroyed) continue;
        if (x > o.minX - 1.1 && x < o.maxX + 1.1 && z > o.minZ - 1.1 && z < o.maxZ + 1.1) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return { x, z };
    }
    return { x: 0, z: 4 };
  }

  private syncSoldierWeaponMesh(s: SoldierEntity): void {
    const activeKey = s.slots[s.activeSlot].weaponKey;
    (Object.keys(s.rig.weaponMeshes) as WeaponKey[]).forEach((k) => {
      s.rig.weaponMeshes[k].visible = k === activeKey && !s.downed;
    });
  }

  // =========================================================================
  // COMBAT, DESTRUCTION & POOLED FX SPAWNERS
  // =========================================================================
  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    colorHex: string,
    gravity = 9.8,
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.MAX_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = life;
    p.maxLife = life;
    p.size = size;
    p.gravity = gravity;
    p.color.set(colorHex);
  }

  private spawnDebris(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    sx: number,
    sy: number,
    sz: number,
    colorHex: string,
    life = 4.2,
  ): void {
    const d = this.debrisList[this.debrisCursor];
    this.debrisCursor = (this.debrisCursor + 1) % this.MAX_DEBRIS;
    d.active = true;
    d.x = x;
    d.y = y;
    d.z = z;
    d.vx = vx;
    d.vy = vy;
    d.vz = vz;
    d.rx = Math.random() * Math.PI;
    d.ry = Math.random() * Math.PI;
    d.rz = Math.random() * Math.PI;
    d.vrx = (Math.random() - 0.5) * 14;
    d.vry = (Math.random() - 0.5) * 14;
    d.vrz = (Math.random() - 0.5) * 10;
    d.sx = sx;
    d.sy = sy;
    d.sz = sz;
    d.life = life;
    d.color.set(colorHex);
  }

  private spawnDustCloud(
    x: number,
    y: number,
    z: number,
    radius: number,
    colorHex: string,
    count = 10,
  ): void {
    if (this.dustClouds.length === 0) return;
    const safeRadius = Math.max(0.6, radius);
    for (let n = 0; n < count; n++) {
      const item =
        this.dustClouds.find((d) => !d.active) ??
        this.dustClouds[Math.floor(Math.random() * this.dustClouds.length)];
      if (!item) continue;
      const ang = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * safeRadius * 0.85;
      const speed = 0.4 + Math.random() * 1.7;
      item.active = true;
      item.life = item.maxLife = 1.3 + Math.random() * 1.8;
      item.vx = Math.cos(ang) * speed;
      item.vz = Math.sin(ang) * speed;
      item.vy = 0.25 + Math.random() * 1.05;
      item.startScale = safeRadius * (0.45 + Math.random() * 0.75);
      item.growth = 0.9 + Math.random() * 1.0;
      item.spin = (Math.random() - 0.5) * 0.7;
      item.baseOpacity = 0.30 + Math.random() * 0.30;
      item.sprite.visible = true;
      item.sprite.position.set(x + Math.cos(ang) * r, y + Math.random() * 0.9, z + Math.sin(ang) * r);
      item.sprite.scale.setScalar(item.startScale);
      const mat = item.sprite.material as THREE.SpriteMaterial;
      mat.color.set(colorHex);
      mat.opacity = item.baseOpacity;
      mat.rotation = Math.random() * Math.PI * 2;
    }
  }

  private spawnSonarRipple(x: number, z: number, maxR: number, isEnemy: boolean): void {
    const rip = this.ripples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % this.ripples.length;
    rip.active = true;
    rip.x = x;
    rip.z = z;
    rip.maxR = maxR;
    rip.life = 0.85;
    rip.maxLife = 0.85;
    rip.isEnemy = isEnemy;
    rip.mat.uniforms.uColor.value.set(isEnemy ? '#ff3838' : '#bceeff');
    rip.mat.uniforms.uProgress.value = 0;
    rip.mesh.position.set(x, 0.045, z);
    rip.mesh.scale.setScalar(0.5);
    rip.mesh.visible = true;
  }

  private spawnEnemyTrack(x: number, z: number, headingAngle: number, side: 1 | -1): void {
    const tr = this.enemyTracks[this.enemyTrackCursor];
    this.enemyTrackCursor = (this.enemyTrackCursor + 1) % this.enemyTracks.length;
    const perp = headingAngle + Math.PI * 0.5;
    const stride = 0.34;
    const ox = x + Math.cos(perp) * stride * side;
    const oz = z + Math.sin(perp) * stride * side;
    const distToPl = this.player ? dist2D(this.player.x, this.player.z, ox, oz) : 18;
    // Closer prints linger longer — distant ones are fleeting sonar ghosts
    const life = clamp(9.2 - distToPl * 0.16, 3.8, 9.2);
    tr.active = true;
    tr.x = ox;
    tr.z = oz;
    tr.life = life;
    tr.maxLife = life;
    tr.mesh.position.set(ox, 0.078, oz);
    tr.mesh.scale.setScalar(clamp(1.05 - distToPl * 0.012, 0.72, 1.08));
    // Bootprint texture points along +X in UV; Plane rotated -PI/2 around X puts +X along +X and +Y along -Z -> rotation.y = -headingAngle
    tr.mesh.rotation.y = -headingAngle;
    tr.mat.opacity = 0.0;
    tr.mesh.visible = true;
  }

  /** Shared night vision numbers: personal aura + flashlight cone shaped by weapon & optic. */
  private getPlayerVisionParams(): {
    nearRadius: number;
    visRange: number;
    halfCone: number;
  } | null {
    const p = this.player;
    if (!p) return null;
    const fl = FLASHLIGHTS[p.flashlightLevel];
    const weaponKey = p.slots[p.activeSlot].weaponKey;
    const visRange = Math.max(fl.range, weaponNightSight(weaponKey));
    return {
      nearRadius: this.NEAR_VISION_RADIUS,
      visRange,
      halfCone: fl.halfCone,
    };
  }

  private isEnemyVisibleToPlayer(enemy: SoldierEntity): boolean {
    const p = this.player;
    if (!p || this.phase !== 'playing') return true;
    // Day mode: no fog of war, enemies are always visible
    if (this.selectedTimeOfDay === 'day') return true;
    // After player death, freeze visibility — forcing every culled enemy mesh visible hitches the GPU
    if (!p.alive) return enemy.rig.root.visible;
    // Muzzle flash / hit reveal briefly punches through darkness
    if (enemy.revealTimer > 0 && dist2D(p.x, p.z, enemy.x, enemy.z) < 26) {
      return true;
    }

    const vis = this.getPlayerVisionParams();
    if (!vis) return true;

    // Tactical night fog-of-war: personal aura + hard beam + soft peripheral
    if (
      isPointVisibleInDarkness({
        ox: p.x,
        oz: p.z,
        aimAngle: p.angle,
        tx: enemy.x,
        tz: enemy.z,
        nearRadius: vis.nearRadius,
        coneRange: vis.visRange,
        halfConeAngle: vis.halfCone,
        peripheralPad: vis.halfCone * 0.28,
        obstacles: this.obstacles,
        uavActive: false,
      })
    ) {
      return true;
    }

    // Living squadmates share a tight awareness bubble
    for (const ally of this.soldiers) {
      if (ally === p || ally.teamId !== 0 || !ally.alive || ally.downed) continue;
      if (
        dist2D(ally.x, ally.z, enemy.x, enemy.z) <= 6.8 &&
        hasLineOfSightXZ(ally.x, ally.z, enemy.x, enemy.z, this.obstacles, true)
      ) {
        return true;
      }
    }
    return false;
  }

  /** Loot is only rendered (and interactable by the player) when the player can actually see it. */
  private isLootVisibleToPlayer(l: LootEntity): boolean {
    const p = this.player;
    if (!p || !p.alive) return false;
    if (!hasLineOfSightXZ(p.x, p.z, l.x, l.z, this.obstacles, true)) return false;
    if (this.selectedTimeOfDay === 'day') return true;
    const vis = this.getPlayerVisionParams();
    if (!vis) return false;
    return isPointVisibleInDarkness({
      ox: p.x,
      oz: p.z,
      aimAngle: p.angle,
      tx: l.x,
      tz: l.z,
      nearRadius: vis.nearRadius + 1.35,
      coneRange: vis.visRange,
      halfConeAngle: vis.halfCone + 0.06,
      peripheralPad: vis.halfCone * 0.32,
      obstacles: this.obstacles,
      uavActive: false,
    });
  }

  private spawnShockRing(x: number, z: number, maxR: number, colorHex: string): void {
    const sr = this.shockRings.find((r) => !r.active) || this.shockRings[0];
    sr.active = true;
    sr.life = 0.4;
    sr.maxLife = 0.4;
    sr.maxR = maxR;
    sr.mesh.position.set(x, 0.1, z);
    sr.mesh.scale.setScalar(0.4);
    (sr.mesh.material as THREE.MeshBasicMaterial).color.set(colorHex);
    (sr.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9;
    sr.mesh.visible = true;
  }

  private queueDecal(x: number, z: number, size: number, kind: 'scorch' | 'blood' | 'rubble'): void {
    this.pendingDecals.push({ x, z, size, kind });
  }

  private spawnDecal(x: number, z: number, size: number, kind: 'scorch' | 'blood' | 'rubble'): void {
    const tex =
      kind === 'scorch'
        ? this.textures.scorchTexture
        : kind === 'blood'
          ? this.textures.bloodTexture
          : this.textures.rubbleTexture;

    // Reuse oldest decal mesh instead of dispose+realloc (GPU resource churn hitchs the death frame)
    let mesh: THREE.Mesh;
    if (this.decals.length >= this.MAX_DECALS) {
      mesh = this.decals.shift()!;
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.map = tex;
      mat.opacity = kind === 'scorch' ? 0.92 : 0.8;
      mat.needsUpdate = true;
    } else {
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: kind === 'scorch' ? 0.92 : 0.8,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      mesh.rotation.x = -Math.PI / 2;
      this.decalGroup.add(mesh);
    }
    mesh.scale.set(size, size, 1);
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.position.set(x, 0.025 + (this.decals.length % 5) * 0.002, z);
    this.decals.push(mesh);
  }

  /** Spread death loot / decal mesh work across frames after the downed/elim combat frame. */
  private flushDeferredDeathFx(budget = 1): void {
    let spent = 0;
    while (spent < budget && this.pendingDecals.length > 0) {
      const d = this.pendingDecals.shift()!;
      this.spawnDecal(d.x, d.z, d.size, d.kind);
      spent++;
    }
    while (spent < budget && this.pendingDeathDrops.length > 0) {
      const drop = this.pendingDeathDrops.shift()!;
      const b = createLootMesh(drop.type, drop.weaponKey, drop.flashlightLevel);
      b.group.position.set(drop.x, 0, drop.z);
      this.worldGroup.add(b.group);
      this.loots.push({
        id: drop.id,
        x: drop.x,
        z: drop.z,
        type: drop.type,
        weaponKey: drop.weaponKey,
        flashlightLevel: drop.flashlightLevel,
        phase: 0,
        collected: false,
        bundle: b,
      });
      spent++;
    }
  }

  private flushPendingExplosions(): void {
    while (this.explosionsThisFrame < this.MAX_EXPLOSIONS_PER_FRAME && this.pendingExplosions.length > 0) {
      const e = this.pendingExplosions.shift()!;
      const owner = this.soldiers.find((s) => s.id === e.ownerId) ?? null;
      this.runExplosion(e.x, e.z, e.radius, e.maxDmg, owner, e.label, e.spawnFire);
    }
  }

  /**
   * Aim unit vector for shots.
   * Player: pure yaw-only facing (no auto-aim / magnetism).
   * AI: nearest hostile chest (or flat facing when idle).
   */
  private getSoldierAimDirection(s: SoldierEntity): { x: number; y: number; z: number } {
    if (s.isPlayer) {
      // Positive camPitch looks down; aim elevation is the opposite sign.
      return aimDirectionFromYawPitch(s.angle, -this.camPitch);
    }

    let best: SoldierEntity | null = null;
    let bestD = Infinity;
    for (const e of this.soldiers) {
      if (!e.alive || e.teamId === s.teamId) continue;
      const d = dist2D(s.x, s.z, e.x, e.z);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    if (best && bestD < 28) {
      const dx = best.x - s.x;
      const dz = best.z - s.z;
      return aimDirectionFromYawPitch(Math.atan2(dz, dx), 0);
    }
    return aimDirectionFromYawPitch(s.angle, 0);
  }

  private resetAimArms(rig: SoldierRig): void {
    const speech = rig.quaternius?.speech;
    if (!speech) return;
    for (const arm of [speech.upperArmL, speech.upperArmR]) {
      if (!arm) continue;
      const base = this.armPoseBases.get(arm);
      if (base?.applied) {
        arm.quaternion.copy(base.rotation);
        base.applied = false;
      }
    }
  }

  private raiseAimArm(arm: THREE.Object3D | null, hand: THREE.Object3D | null, lift: number): void {
    if (!arm?.parent || !hand || lift < 0.01) return;
    hand.getWorldPosition(aimArmDir);
    arm.getWorldPosition(aimArmTarget);
    aimArmDir.sub(aimArmTarget);
    if (aimArmDir.lengthSq() < 0.001) return;
    arm.parent.getWorldQuaternion(aimParentQuat).invert();
    aimArmDir.normalize().applyQuaternion(aimParentQuat);
    aimArmTarget.copy(aimForward).addScaledVector(aimWorldUp, -0.22).normalize().applyQuaternion(aimParentQuat);
    aimDelta.setFromUnitVectors(aimArmDir, aimArmTarget).slerp(aimIdentity, 1 - lift);
    let base = this.armPoseBases.get(arm);
    if (!base) {
      base = { rotation: new THREE.Quaternion(), applied: false };
      this.armPoseBases.set(arm, base);
    }
    base.rotation.copy(arm.quaternion);
    base.applied = true;
    arm.quaternion.premultiply(aimDelta);
  }

  private poseSoldierWeapon(s: SoldierEntity, yaw: number): void {
    const { rig } = s;
    const key = s.slots[s.activeSlot].weaponKey;
    const lift = key === 'fists' || s.downed ? 0 : s.weaponLift;
    const pitch = -0.68 * (1 - lift) + s.recoil * 0.16;
    rig.muzzleFlash.position.copy(rig.muzzleOffsets[key]);
    if (!rig.quaternius) {
      rig.weaponPivot.position.x = 0.16 - s.recoil * 0.25;
      rig.weaponPivot.position.y = 1.02 + lift * 0.19;
      rig.weaponPivot.rotation.set(0, s.angle - yaw, pitch, 'YZX');
      if (rig.supportArm) rig.supportArm.rotation.z = pitch * 0.8;
      return;
    }

    this.resetAimArms(rig);
    const worldYaw = yaw - this.arenaPivot.rotation.y;
    aimForward.set(Math.cos(worldYaw), 0, Math.sin(worldYaw));
    const { speech, leftHand } = rig.quaternius;
    this.raiseAimArm(speech.upperArmR, rig.weaponPivot.parent, lift);
    this.raiseAimArm(speech.upperArmL, leftHand, lift * (key === 'g18' || key === 'molotov' ? 0 : 0.9));
    aimForward.set(Math.cos(worldYaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(worldYaw) * Math.cos(pitch));
    aimRight.crossVectors(aimForward, aimWorldUp).normalize();
    aimUp.crossVectors(aimRight, aimForward);
    aimBasis.makeBasis(aimForward, aimUp, aimRight);
    rig.weaponPivot.quaternion.setFromRotationMatrix(aimBasis);
    if (rig.weaponPivot.parent) {
      rig.weaponPivot.parent.getWorldQuaternion(aimParentQuat).invert();
      rig.weaponPivot.quaternion.premultiply(aimParentQuat);
    }
  }

  private fireWeapon(s: SoldierEntity): void {
    if (this.isDropping()) return;
    if (!s.alive || s.downed || s.reloading || s.fireCooldown > 0) return;
    const slot = s.slots[s.activeSlot];
    const w = WEAPONS[slot.weaponKey];
    if (slot.weaponKey === 'fists') {
      s.fireCooldown = w.fireRate;
      s.recoil = 0.22;
      let hitAny = false;
      for (const e of this.soldiers) {
        if (!e.alive || e.teamId === s.teamId) continue;
        const d = dist2D(s.x, s.z, e.x, e.z);
        if (d <= w.range) {
          const ang = Math.atan2(e.z - s.z, e.x - s.x);
          if (Math.abs(normalizeAngle(ang - s.angle)) <= w.coneAngle * 0.65) {
            e.knockVx += Math.cos(ang) * w.knock;
            e.knockVz += Math.sin(ang) * w.knock;
            this.damageSoldier(e, w.dmg, s, w.name, s.x, s.z);
            hitAny = true;
          }
        }
      }
      if (s.isPlayer) {
        this.audio.playHitmarker(hitAny);
      }
      return;
    }
    if (slot.ammo <= 0) {
      // Dry-fire click only on manual trigger — autofire lock would spam it every frame.
      if (s.isPlayer && slot.reserve <= 0 && (this.hudFireHeld || this.mouse.down)) {
        this.audio.playDryFire();
      }
      this.startReload(s);
      return;
    }

    slot.ammo--;
    s.fireCooldown = w.fireRate;
    s.muzzleTimer = 0.068;
    s.recoil = Math.min(0.45, w.recoil);
    if (s.isPlayer) this.viewmodel.kickRecoil(0.045 + w.recoil * 0.08);

    const aim = this.getSoldierAimDirection(s);
    s.weaponRaiseTimer = 0.32;
    s.weaponLift = 1;
    s.shotYaw = Math.atan2(aim.z, aim.x);
    s.rig.root.position.set(s.x, s.y, s.z);
    if (s.rig.quaternius) s.rig.root.rotation.y = -s.angle;
    else s.rig.bodyPivot.rotation.y = -s.angle;
    this.poseSoldierWeapon(s, s.shotYaw);
    s.rig.muzzleFlash.getWorldPosition(muzzlePoint);
    this.arenaPivot.worldToLocal(muzzlePoint);
    const muzzleBlock = raycastObstaclesXZ(s.x, s.z, muzzlePoint.x, muzzlePoint.z, this.obstacles, false);
    if (muzzleBlock && muzzleBlock.obs.h >= muzzlePoint.y) {
      muzzlePoint.x = muzzleBlock.x + muzzleBlock.nx * 0.025;
      muzzlePoint.z = muzzleBlock.z + muzzleBlock.nz * 0.025;
    }
    const { x: mx, y: my, z: mz } = muzzlePoint;
    const kotelActive = s.classKey === 'sniper' && s.abilityTimer > 0;
    const isAmbush = s.isPlayer && (s.stillTimer >= 0.8 || s.stealthTimer > 0);
    const ambushMult = isAmbush ? (s.stealthTimer > 0 ? 1.22 : 1.3) : 1.0;
    if (s.stillTimer >= 0.8) {
      s.stillTimer = 0;
      if (s.isPlayer) this.showToast('PŘEPAD ZE TMY (+30 % DMG)!');
    }
    const critMult = ambushMult;
    const spreadAbilityMult = 1.0;
    const speedMult = 1.0;

    const aiMiss =
      !s.isPlayer && s.teamId !== 0
        ? 1.35 + (1 - this.earlyPressure()) * 1.1
        : 1;
    // Local basis for 3D pellet spread (right = facing-right on XZ, up = aim × right).
    let rx = -aim.z;
    let rz = aim.x;
    let rLen = Math.hypot(rx, rz);
    if (rLen < 1e-4) {
      rx = 1;
      rz = 0;
      rLen = 1;
    }
    rx /= rLen;
    rz /= rLen;
    let ux = aim.y * rz;
    let uy = aim.z * rx - aim.x * rz;
    let uz = -aim.y * rx;
    const uLen = Math.hypot(ux, uy, uz) || 1;
    ux /= uLen;
    uy /= uLen;
    uz /= uLen;

    for (let p = 0; p < w.pellets; p++) {
      const b = this.bullets.find((item) => !item.active);
      if (!b) break;
      const yawSpread = (Math.random() - 0.5) * s.currentSpread * spreadAbilityMult * aiMiss;
      const pitchSpread = (Math.random() - 0.5) * s.currentSpread * 0.72 * spreadAbilityMult * aiMiss;
      let dx = aim.x + rx * yawSpread + ux * pitchSpread;
      let dy = aim.y + uy * pitchSpread;
      let dz = aim.z + rz * yawSpread + uz * pitchSpread;
      const dlen = Math.hypot(dx, dy, dz) || 1;
      dx /= dlen;
      dy /= dlen;
      dz /= dlen;
      const spd = w.speed * speedMult;
      b.active = true;
      b.x = mx;
      b.y = my;
      b.z = mz;
      b.prevX = mx;
      b.prevY = my;
      b.prevZ = mz;
      b.vx = dx * spd;
      b.vy = w.key === 'molotov' ? Math.max(dy * spd, -3) + 4 : dy * spd;
      b.vz = dz * spd;
      b.angle = Math.atan2(dz, dx);
      b.elev = Math.atan2(dy, Math.hypot(dx, dz));
      b.dmg = w.dmg * critMult;
      b.knock = w.knock;
      b.structDmgMult = w.structDmgMult ?? 1.0;
      b.pierceArmor = kotelActive;
      b.isRocket = !!w.isExplosive;
      b.isMolotov = w.key === 'molotov';
      b.isFlame = w.key === 'flamethrower';
      b.blastRadius = w.blastRadius ?? 0;
      b.teamId = s.teamId;
      b.ownerId = s.id;
      b.weaponName = w.name;
      b.originX = mx;
      b.originY = my;
      b.originZ = mz;
      b.effectiveRange = w.range;
      b.steepFalloff = w.key === 'shotgun' || w.key === 'flamethrower';
      // Flame jets burn out quickly. Bullets, pellets, rockets and bottles keep flying
      // until they hit something, the ground, or leave the arena.
      const flightBudget = this.playWorldSize * 1.85;
      b.life = b.isFlame ? Math.max(0.28, w.range / Math.max(1, spd)) : flightBudget / Math.max(8, spd);
      b.colorHex = kotelActive ? '#60a5fa' : w.color;
    }

    // Muzzle flash sparks & spinning brass shell
    for (let k = 0; k < (w.isExplosive ? 14 : 6); k++) {
      const a = s.angle + (Math.random() - 0.5) * 0.7;
      const sp = 5 + Math.random() * 9;
      this.spawnParticle(mx, my, mz, Math.cos(a) * sp, 0.8 + Math.random() * 2, Math.sin(a) * sp, 0.16, 1.2, '#ffe082', 4);
    }

    if (!w.isExplosive) {
      const side = s.angle + Math.PI * 0.52;
      const sp = 2.4 + Math.random() * 1.8;
      this.spawnDebris(
        s.x + Math.cos(s.angle) * 0.5,
        1.05,
        s.z + Math.sin(s.angle) * 0.5,
        Math.cos(side) * sp,
        2.5 + Math.random() * 1.4,
        Math.sin(side) * sp,
        0.14,
        0.045,
        0.045,
        '#e6c15a',
        2.6,
      );
    }

    const isEnemy = s.teamId !== 0;
    if (isEnemy && !w.suppressed) {
      // Gunfire briefly silhouettes the shooter through FoW
      s.revealTimer = Math.max(s.revealTimer, 0.85);
    } else if (isEnemy && w.suppressed) {
      s.revealTimer = Math.max(s.revealTimer, 0.22);
    }
    this.spawnSonarRipple(s.x, s.z, w.suppressed ? 3.4 : isEnemy ? 6.8 : 5.0, isEnemy);

    // Alert nearby AI bots (shorter hearing early so one shot doesn't rally the whole yard)
    const hearScale = 0.55 + 0.45 * this.earlyPressure();
    const soundR = (w.suppressed ? 14 : 32) * hearScale;
    for (const bot of this.soldiers) {
      if (!bot.alive || bot.isPlayer || bot.teamId === s.teamId) continue;
      if (distSq2D(bot.x, bot.z, s.x, s.z) < soundR * soundR) {
        bot.ai.alertX = s.x;
        bot.ai.alertZ = s.z;
        bot.ai.alertTimer = 3.2 + 1.2 * this.earlyPressure();
      }
    }

    const dCam = dist2D(s.x, s.z, this.camFocusX, this.camFocusZ);
    this.audio.playGunshot(w.sound, dCam, !!w.suppressed);

    if (dCam < 24) {
      this.muzzleLight.position.set(mx, 1.35, mz);
      this.muzzleLight.intensity = w.isExplosive ? 16 : 9;
    }

    if (s.isPlayer) {
      this.trauma = Math.min(1, this.trauma + (w.sound === 'shotgun' || w.isExplosive ? 0.36 : 0.13));
      triggerHaptic(w.sound === 'shotgun' || w.isExplosive ? 22 : 8);
    }

    if (slot.ammo === 0 && slot.reserve > 0) {
      this.startReload(s);
    }
  }

  private emitSoldierQuip(s: SoldierEntity, kind: QuipKind, force = false): void {
    if (this.phase !== 'playing') return;
    if (s.isPlayer) {
      this.audio.playQuip(kind, force, s.classKey);
      return;
    }
    const refX = this.player ? this.player.x : this.camFocusX;
    const refZ = this.player ? this.player.z : this.camFocusZ;
    const dx = s.x - refX;
    const dz = s.z - refZ;
    const dist = Math.hypot(dx, dz);
    const isAlly = s.teamId === 0;
    const maxDist = isAlly ? 48 : 34;
    if (dist > maxDist) return;
    // Stereo pan relative to camera yaw (screen-up is camYaw, right is camYaw + PI/2)
    const relAng = normalizeAngle(Math.atan2(dz, dx) - this.camYaw);
    const pan = clamp(Math.sin(relAng), -0.85, 0.85);
    this.audio.playWorldQuip(s.classKey, kind, dist, pan, isAlly, force);
  }

  private startReload(s: SoldierEntity): void {
    if (!s.alive || s.downed || s.reloading) return;
    const slot = s.slots[s.activeSlot];
    if (slot.weaponKey === 'fists') return;
    const w = WEAPONS[slot.weaponKey];
    if (slot.reserve <= 0 || slot.ammo >= w.mag) return;
    s.reloading = true;
    s.reloadTimer = w.reload;
    if (s.isPlayer) {
      this.audio.playReload();
      this.showToast('PŘEBÍJÍM TO DO PIČI...');
    }
    if (Math.random() < (s.isPlayer ? 0.16 : 0.18)) {
      this.emitSoldierQuip(s, 'reload');
    }
  }

  private switchWeapon(s: SoldierEntity, idx: 0 | 1): void {
    if (!s.alive || s.downed || s.activeSlot === idx) return;
    s.activeSlot = idx;
    s.reloading = false;
    s.reloadTimer = 0;
    s.fireCooldown = 0.14;
    this.syncSoldierWeaponMesh(s);
    if (s.isPlayer) {
      this.audio.playSwitch();
      this.showToast(`MÁŠ V RUCE: ${WEAPONS[s.slots[idx].weaponKey].name}`);
      this.emitHud();
    }
  }

  private useMedkit(s: SoldierEntity): void {
    if (!s.alive || s.downed) return;
    if (s.medkits <= 0) {
      if (s.isPlayer) this.showToast('NEMÁŠ LÉKÁRNIČKU TY VOLE');
      return;
    }
    if (s.hp >= s.maxHp) {
      if (s.isPlayer) this.showToast('MÁŠ FULL HP — LÉKÁRNA AŽ AŽ BUDEŠ ZRANĚNEJ');
      return;
    }
    s.medkits--;
    s.hp = Math.min(s.maxHp, s.hp + 58);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.spawnParticle(s.x + Math.cos(a) * 0.5, 0.6, s.z + Math.sin(a) * 0.5, Math.cos(a) * 2.5, 3.2, Math.sin(a) * 2.5, 0.5, 1.1, '#4ade80', -1);
    }
    if (s.isPlayer) {
      this.audio.playHeal();
      this.showToast('+58 HP, ŽIJEŠ TY CYPU');
      this.emitHud();
    }
    this.emitSoldierQuip(s, 'heal');
  }

  private throwGrenade(s: SoldierEntity, tx: number, tz: number): void {
    if (!s.alive || s.downed || s.grenades <= 0) return;
    s.grenades--;
    const dx = tx - s.x;
    const dz = tz - s.z;
    const d = clamp(Math.hypot(dx, dz), 2.5, 22);
    const a = Math.atan2(dz, dx);
    // Do not rotate the player character toward the throw direction; AI still faces its lob.
    if (!s.isPlayer) {
      s.targetAngle = a;
      s.angle = a;
    }

    // Ballistic flight time scales with range — lands near the aim ring.
    const flight = clamp(0.55 + d * 0.032, 0.7, 1.25);
    const startY = 1.15;
    const landY = 0.22;
    const gAcc = 18;
    const vy = (landY - startY) / flight + 0.5 * gAcc * flight;

    const mesh = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b4d38, roughness: 0.55, metalness: 0.35 }),
    );
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3838 }));
    led.position.y = 0.22;
    mesh.add(body, led);
    mesh.position.set(s.x + Math.cos(a) * 0.85, startY, s.z + Math.sin(a) * 0.85);
    this.fxGroup.add(mesh);

    // Landing telegraph stays on the aimed spot (not glued to the flying mesh).
    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(2.4, 2.75, 40),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(tx, 0.07, tz);
    this.fxGroup.add(ringMesh);

    this.grenades.push({
      x: mesh.position.x,
      y: startY,
      z: mesh.position.z,
      vx: (tx - mesh.position.x) / flight,
      vy,
      vz: (tz - mesh.position.z) / flight,
      fuse: flight + 0.28,
      targetX: tx,
      targetZ: tz,
      grounded: false,
      ownerId: s.id,
      teamId: s.teamId,
      mesh,
      ringMesh,
    });

    if (s.isPlayer) {
      this.audio.playGrenadeThrow();
      this.showToast('GRANÁT LETÍ DO PIČI!');
      this.emitHud();
    }
    this.emitSoldierQuip(s, 'grenade');
  }

  private activateAbility(s: SoldierEntity): void {
    if (!s.alive || s.downed || s.abilityCd > 0) return;
    const cls = CLASSES[s.classKey];
    s.abilityTimer = cls.abilityDur;
    s.abilityCd = cls.abilityCd;

    if (s.isPlayer) {
      this.audio.playAbility();
      triggerHaptic([15, 25, 15]);
    }
    this.emitSoldierQuip(s, 'ability');

    if (s.classKey === 'medic') {
      // Pracák: instant self heal
      s.hp = Math.min(s.maxHp, s.hp + 35);
      this.spawnShockRing(s.x, s.z, 4.2, '#34d399');
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        this.spawnParticle(s.x, 0.8, s.z, Math.cos(a) * 2.4, 3, Math.sin(a) * 2.4, 0.4, 1.0, '#4ade80', -1);
      }
      if (s.isPlayer) this.showToast('PRACÁK — +35 HP!');
    } else if (s.classKey === 'tank') {
      // Dojezd: speed burst only
      this.spawnShockRing(s.x, s.z, 5.0, '#22d3ee');
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        this.spawnParticle(s.x, 1.0, s.z, Math.cos(a) * 4.5, 2.2, Math.sin(a) * 4.5, 0.4, 1.0, '#22d3ee', 2);
      }
      if (s.isPlayer) this.showToast('DOJEZD — RYCHLEJC BĚŽÍŠ!');
    } else if (s.classKey === 'sniper') {
      // Kotel: armor pierce window
      this.spawnShockRing(s.x, s.z, 4.5, '#3b82f6');
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        this.spawnParticle(s.x, 0.9, s.z, Math.cos(a) * 3.5, 2.0, Math.sin(a) * 3.5, 0.35, 0.9, '#60a5fa', 1);
      }
      if (s.isPlayer) this.showToast('KOTEL — STŘELY IGNORUJÍ VESTU!');
    } else {
      // More: damage shield
      this.spawnShockRing(s.x, s.z, 4.5, '#f59e0b');
      if (s.isPlayer) this.showToast('MORE — ŠTÍT 55 %!');
    }
    if (s.isPlayer) this.emitHud();
  }

  private beginSelfRez(s: SoldierEntity): void {
    if (!s.alive || !s.downed || !s.selfRezAvailable || s.selfRezing) return;
    s.selfRezing = true;
    s.reviveProgress = Math.max(s.reviveProgress, 0.02);
    if (s.isPlayer) this.showToast('SELF-REZ — VSTÁVEJ CYPU!');
  }

  /** Battlefield-style particle destruction: dozens of physical chunks + dust cloud + sparks. */
  private spawnDestructionBurst(obs: RectObstacle): void {
    const palettes: Record<ObstacleType, string[]> = {
      crate: ['#7a5a3a', '#8a6743', '#5e442c', '#a07a4c'],
      barrier: ['#8d96a0', '#aab3bd', '#6b747e', '#c2cad1'],
      container:
        obs.styleIndex % 2 === 0
          ? ['#7a3528', '#8f4331', '#a34f38', '#5d2a20', '#9aa1a8']
          : ['#2b495e', '#3a5f78', '#487a94', '#1f3747', '#9aa1a8'],
      barrel: ['#b45309', '#f97316', '#7c2d12', '#9ca3af', '#e5e7eb'],
      building: ['#8b8175', '#a49a8d', '#6f675e', '#c3b8aa'],
    };
    const palette = palettes[obs.type] ?? palettes.building;
    const dustColor =
      obs.type === 'crate'
        ? '#6b4f32'
        : obs.type === 'barrier'
          ? '#8a8f96'
          : obs.type === 'container'
            ? '#3c4650'
            : obs.type === 'barrel'
              ? '#4b5563'
              : '#7c746a';
    const volume = Math.max(1, obs.w * obs.d * Math.min(obs.h, 3.2));
    const count = Math.round(clamp(volume * 4.6, 20, 72));
    const longMax = obs.type === 'container' ? 1.6 : obs.type === 'barrier' ? 1.05 : 0.75;
    for (let i = 0; i < count; i++) {
      const ox = obs.x + (Math.random() - 0.5) * obs.w * 0.92;
      const oz = obs.z + (Math.random() - 0.5) * obs.d * 0.92;
      const oy = 0.18 + Math.random() * Math.min(obs.h, 3.1);
      const ang = Math.atan2(oz - obs.z, ox - obs.x) + (Math.random() - 0.5) * 0.9;
      const speed = 2.2 + Math.random() * 10.5;
      const up = 2.4 + Math.random() * 8.7;
      const long = 0.16 + Math.random() * longMax;
      const flat = 0.06 + Math.random() * 0.30;
      const other = 0.12 + Math.random() * 0.72;
      const color = palette[Math.floor(Math.random() * palette.length)];
      this.spawnDebris(
        ox,
        oy,
        oz,
        Math.cos(ang) * speed,
        up,
        Math.sin(ang) * speed,
        long,
        flat,
        other,
        color,
        4.5 + Math.random() * 4.5,
      );
    }
    this.spawnDustCloud(
      obs.x,
      Math.min(1.6, obs.h * 0.5 + 0.35),
      obs.z,
      Math.max(obs.w, obs.d) * 0.82,
      dustColor,
      12,
    );
    // Hot metal / wood splinter sparks in the destruction cloud
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 4 + Math.random() * 12;
      const col = i % 3 === 0 ? '#fff3b0' : palette[i % palette.length];
      this.spawnParticle(
        obs.x + (Math.random() - 0.5) * obs.w * 0.6,
        0.7 + Math.random() * Math.min(obs.h, 2),
        obs.z + (Math.random() - 0.5) * obs.d * 0.6,
        Math.cos(a) * sp,
        3 + Math.random() * 7,
        Math.sin(a) * sp,
        0.4 + Math.random() * 0.4,
        0.8 + Math.random() * 0.7,
        col,
        12,
      );
    }
  }

  private ensureFractured(obs: RectObstacle): void {
    if (!obs.destructible || obs.type === 'building' || obs.destroyed) return;
    if (obs.parts && obs.parts.length > 0) return;
    fractureObstacle(obs);
    const bundle = this.obstacleMeshes.get(obs.id);
    if (bundle) bundle.group.visible = false;
    const visual = createFractureVisual(obs);
    this.worldGroup.add(visual.group);
    this.fractureVisuals.set(obs.id, visual);
  }

  private damageObstacle(
    obs: RectObstacle,
    dmg: number,
    hitX: number,
    hitZ: number,
    owner: SoldierEntity | null,
    isExplosion = false,
    hitY = 0.9,
  ): void {
    if (!obs.destructible || obs.destroyed || dmg <= 0) return;
    const resistMult = isExplosion ? (obs.blastDmgMult ?? 1.0) : (obs.bulletDmgMult ?? 1.0);
    const effectiveDmg = dmg * resistMult;
    if (effectiveDmg <= 0) return;
    this.ensureFractured(obs);
    obs.hp -= effectiveDmg;
    if (obs.parts) {
      const chunk = damageFracturedObstacle(obs, effectiveDmg, hitX, hitY, hitZ, isExplosion);
      const visual = this.fractureVisuals.get(obs.id);
      if (visual) syncFractureVisual(obs, visual);
      if (chunk.broke > 0 || chunk.collapsed > 0) {
        this.spawnDestructionBurst(obs);
      }
    }

    const chipColor =
      obs.type === 'crate'
        ? '#b88f5c'
        : obs.type === 'barrier'
          ? '#a8b2bc'
          : obs.type === 'barrel'
            ? '#fb923c'
            : '#ffd166';
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 3 + Math.random() * 6;
      this.spawnParticle(hitX, 0.9, hitZ, Math.cos(a) * sp, 2 + Math.random() * 3.5, Math.sin(a) * sp, 0.25, 0.9, chipColor, 12);
    }

    // Visual cracked damage stages on barriers & containers
    if (obs.hp > 0 && obs.hp < obs.maxHp * 0.55) {
      const bundle = this.obstacleMeshes.get(obs.id);
      if (bundle) {
        if (obs.type === 'barrier' && bundle.primaryMat.map !== this.textures.concreteDamagedMap) {
          bundle.primaryMat.map = this.textures.concreteDamagedMap;
          bundle.primaryMat.needsUpdate = true;
        } else if (obs.type === 'container') {
          bundle.primaryMat.color.setHex(obs.hp < obs.maxHp * 0.25 ? 0x6b5c55 : 0x9f8f88);
        }
      }
    }

    if (obs.hp <= 0 || (obs.parts && obs.parts.every((part) => !part.alive))) {
      obs.destroyed = true;
      const bundle = this.obstacleMeshes.get(obs.id);
      if (bundle) {
        this.worldGroup.remove(bundle.group);
      }
      const visual = this.fractureVisuals.get(obs.id);
      if (visual) {
        disposeFractureVisual(visual);
        this.fractureVisuals.delete(obs.id);
      }

      // Battlefield-style particle burst: physical chunks, dust and sparks fly from the wreck.
      this.spawnDestructionBurst(obs);

      if (owner && owner.isPlayer) {
        this.destroyedCount++;
      }

      const dCam = dist2D(obs.x, obs.z, this.camFocusX, this.camFocusZ);

      if (obs.type === 'barrel' && obs.explosive) {
        this.explodeAt(obs.x, obs.z, 8.4, 98, owner, 'BARREL', true);
      } else if (obs.type === 'crate') {
        this.audio.playDestruction('wood', dCam);
        this.queueDecal(obs.x, obs.z, 2.8, 'rubble');
        // Defer loot mesh creation off the destruction frame (avoids hitch in blast chains)
        if (Math.random() < 0.8) {
          const dropList: LootType[] = ['medkit', 'armor', 'ammo', 'ammo', 'grenade', 'weapon', 'flashlight', 'stim'];
          const pick = dropList[Math.floor(Math.random() * dropList.length)];
          this.pendingDeathDrops.push({
            x: obs.x,
            z: obs.z,
            type: pick,
            id: 9000 + obs.id,
            weaponKey: pick === 'weapon' ? LOOT_WEAPONS[Math.floor(Math.random() * LOOT_WEAPONS.length)] : undefined,
            flashlightLevel: pick === 'flashlight' ? rollFlashlightLevel() : undefined,
          });
        }
      } else if (obs.type === 'barrier') {
        this.audio.playDestruction('concrete', dCam);
        this.queueDecal(obs.x, obs.z, 3.8, 'rubble');
        if (dCam < 26) this.spawnShockRing(obs.x, obs.z, 4.2, '#cbd5e1');
      } else if (obs.type === 'container') {
        this.audio.playDestruction('metal', dCam);
        this.queueDecal(obs.x, obs.z, Math.max(obs.w, obs.d) * 0.92, 'scorch');
        if (dCam < 32) this.spawnShockRing(obs.x, obs.z, 7.5, '#fb923c');
        if (owner && owner.isPlayer) {
          this.trauma = Math.min(1, this.trauma + 0.65);
          this.showToast('KONTEJNER ROZBITÝ DO PIČI!');
        }
      } else {
        this.audio.playDestruction('metal', dCam);
        this.spawnDecal(obs.x, obs.z, 2.2, 'scorch');
      }
    }
  }

  private explodeAt(
    x: number,
    z: number,
    radius: number,
    maxDmg: number,
    owner: SoldierEntity | null,
    label: string,
    spawnFire: boolean,
  ): void {
    // Cap chain reactions per frame — overflow runs on later ticks (fixes multi-barrel hitch)
    if (this.explosionsThisFrame >= this.MAX_EXPLOSIONS_PER_FRAME) {
      if (this.pendingExplosions.length < 12) {
        this.pendingExplosions.push({
          x,
          z,
          radius,
          maxDmg,
          ownerId: owner?.id ?? -1,
          label,
          spawnFire,
        });
      }
      return;
    }
    this.runExplosion(x, z, radius, maxDmg, owner, label, spawnFire);
  }

  private runExplosion(
    x: number,
    z: number,
    radius: number,
    maxDmg: number,
    owner: SoldierEntity | null,
    label: string,
    spawnFire: boolean,
  ): void {
    this.explosionsThisFrame++;
    const dCam = dist2D(x, z, this.camFocusX, this.camFocusZ);
    this.audio.playExplosion(dCam);

    if (dCam < 38) {
      const factor = 1 - dCam / 38;
      this.trauma = Math.min(0.72, this.trauma + 0.28 * factor);
      this.blastLight.position.set(x, 2.4, z);
      this.blastLightIntensity = Math.max(this.blastLightIntensity, 22 * factor);
      if (this.explosionsThisFrame === 1) triggerHaptic([22, 12, 22]);
    }

    this.queueDecal(x, z, radius * 0.85, 'scorch');
    if (dCam < 42) {
      this.spawnShockRing(x, z, radius, '#ff9f43');
      this.spawnSonarRipple(x, z, radius * 1.4, true);
    }
    this.spawnDustCloud(x, 1.35, z, radius * 0.72, '#5f5952', dCam > 34 ? 7 : 13);

    const sparkCount = dCam > 40 ? 4 : dCam > 24 ? 7 : 11;
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 5 + Math.random() * 14;
      const col = i % 3 === 0 ? '#fff3b0' : i % 2 === 0 ? '#ff9f43' : '#ef4444';
      this.spawnParticle(x, 0.8, z, Math.cos(a) * sp, 3 + Math.random() * 8, Math.sin(a) * sp, 0.45 + Math.random() * 0.35, 1.4 + Math.random() * 1.1, col, 11);
    }

    if (spawnFire && this.fires.length < 6) {
      const fireMesh = new THREE.Mesh(
        new THREE.CircleGeometry(2.6, 12),
        new THREE.MeshBasicMaterial({
          color: 0xff6b22,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      fireMesh.rotation.x = -Math.PI / 2;
      fireMesh.position.set(x, 0.06, z);
      this.fxGroup.add(fireMesh);
      this.fires.push({ x, z, r: 2.7, life: 7.5, maxLife: 7.5, ownerId: owner?.id ?? -1, mesh: fireMesh });
    }

    // Blast damage + knockback on soldiers
    for (const s of this.soldiers) {
      if (!s.alive) continue;
      const d = dist2D(x, z, s.x, s.z);
      if (d < radius) {
        const falloff = 1 - (d / radius) * 0.68;
        const a = Math.atan2(s.z - z, s.x - x);
        s.knockVx += Math.cos(a) * 18 * falloff;
        s.knockVz += Math.sin(a) * 18 * falloff;
        const closeBlast = maxDmg >= 80 && d < radius * 0.48;
        this.damageSoldier(s, maxDmg * falloff, owner, label, x, z, false, closeBlast ? { x, z } : undefined);
      }
    }

    // Blast destructible terrain & chain-detonate barrels (queued via explodeAt budget)
    for (const obs of this.obstacles) {
      if (!obs.destructible || obs.destroyed) continue;
      const nx = clamp(x, obs.minX, obs.maxX);
      const nz = clamp(z, obs.minZ, obs.maxZ);
      const d = dist2D(x, z, nx, nz);
      if (d < radius * 1.05) {
        const falloff = 1 - (d / (radius * 1.05)) * 0.5;
        this.damageObstacle(obs, maxDmg * 1.15 * falloff, nx, nz, owner, true);
      }
    }
  }

  private damageSoldier(
    target: SoldierEntity,
    amount: number,
    attacker: SoldierEntity | null,
    weaponName: string,
    srcX: number | null,
    srcZ: number | null,
    pierceArmor = false,
    blastOrigin?: { x: number; z: number },
  ): void {
    if (!target.alive) return;
    const isStormOrFire = weaponName === 'BOUŘE' || weaponName === 'OHEŇ' || weaponName === 'BOUŘE DO PIČI' || weaponName === 'OHEŇ KURVA';
    const shieldActive = isShieldClass(target.classKey) && target.abilityTimer > 0;
    const shieldReduction = shieldActive ? 0.55 : 0;

    target.hitFlash = 0.1;

    // Soft early-match incoming damage so the opening isn't a meat grinder.
    if (target.isPlayer && attacker && attacker.teamId !== 0 && !isStormOrFire) {
      amount *= 0.48 + 0.52 * this.earlyPressure();
    } else if (!target.isPlayer && attacker && !attacker.isPlayer && !isStormOrFire) {
      // Pace bot-vs-bot firefights so enemy squads survive into real storm-zone endgames
      amount *= 0.55;
    }

    if (target.isPlayer && srcX !== null && srcZ !== null && !isStormOrFire) {
      const worldAngle = Math.atan2(srcZ - target.z, srcX - target.x);
      // Screen-up is camera forward (camYaw) on both desktop and touch.
      this.hitIndicators.push({
        id: this.hitSeq++,
        angle: normalizeAngle(worldAngle - this.camYaw),
        alpha: 1,
        life: 0.65,
        maxLife: 0.65,
      });
      this.damageFlash = Math.min(0.8, this.damageFlash + 0.45);
      this.trauma = Math.min(1, this.trauma + 0.25);
      this.audio.playHurt();
      triggerHaptic(18);
    }

    if (attacker && attacker.isPlayer && target.teamId !== 0) {
      this.damageDealt += Math.round(amount);
    }

    if (!target.isPlayer && attacker && attacker.teamId !== target.teamId) {
      target.ai.alertX = attacker.x;
      target.ai.alertZ = attacker.z;
      target.ai.alertTimer = 4.5;
    }

    if (amount >= 16 && !isStormOrFire && !target.downed && target.hp > amount) {
      if (Math.random() < (target.isPlayer ? 0.12 : 0.18)) {
        this.emitSoldierQuip(target, 'hurt');
      }
    }

    if (target.downed) {
      if (target.selfRezing) {
        target.selfRezing = false;
        target.reviveProgress = 0;
        if (target.isPlayer) this.showToast('SELF-REZ PŘERUŠENEJ!');
      }
      target.bleedHp -= amount * 1.1;
      if (target.bleedHp <= 0) {
        this.eliminateSoldier(target, attacker, weaponName, blastOrigin);
      }
      return;
    }

    const armorBefore = target.armor;
    const res = calculateDamageImpact({
      hp: target.hp,
      armor: target.armor,
      incomingDamage: amount,
      shieldActive,
      shieldReduction,
      ignoreArmor: isStormOrFire || pierceArmor,
    });
    target.hp = res.hpAfter;
    target.armor = res.armorAfter;

    if (attacker && attacker.isPlayer && target.teamId !== 0) {
      this.audio.playHitmarker(res.downedOrEliminated);
      this.hitmarkerTimer = res.downedOrEliminated ? 0.34 : 0.22;
      this.hitmarkerKind = res.downedOrEliminated
        ? 'kill'
        : pierceArmor
          ? 'crit'
          : armorBefore > 0 && res.armorAfter < armorBefore
            ? 'armor'
            : 'hp';
      this.hudDirty = true;
    }

    if (res.downedOrEliminated) {
      if (blastOrigin) {
        this.eliminateSoldier(target, attacker, weaponName, blastOrigin);
        return;
      }
      // Solo BR: always go downed (self-rez 1× / life, otherwise bleed-out)
      target.downed = true;
      target.bleedHp = 100;
      target.reviveProgress = 0;
      target.selfRezing = false;
      target.reloading = false;
      this.syncSoldierWeaponMesh(target);
      if (target.isPlayer) {
        this.hitstopTimer = 0;
        this.trauma = Math.min(this.trauma, 0.55);
        this.hudDirty = true;
        // One deferred SFX — stacking downed sting + forced quip mid-frame hitch stuttered
        const audio = this.audio;
        queueMicrotask(() => {
          audio.playQuip('downed', true);
        });
        this.showToast(
          target.selfRezAvailable
            ? 'LEŽÍŠ V PIČI! F / MEZERNÍK = SELF-REZ'
            : 'LEŽÍŠ V PIČI! SELF-REZ UŽ NENÍ',
        );
      } else if (Math.random() < 0.45) {
        this.emitSoldierQuip(target, 'downed');
      }
    }
  }

  private sprayBlood(x: number, y: number, z: number, angle: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * 1.65;
      const speed = 1.5 + Math.random() * 5.5;
      this.spawnParticle(x, y, z, Math.cos(a) * speed, 0.7 + Math.random() * 2.4, Math.sin(a) * speed,
        0.24 + Math.random() * 0.27, 0.32 + Math.random() * 0.42, i % 3 === 0 ? '#951925' : '#630d17', 13);
    }
    this.queueDecal(x + Math.cos(angle) * 0.45, z + Math.sin(angle) * 0.45, 0.55 + count * 0.04, 'blood');
  }

  private scatterBlastFragments(target: SoldierEntity, origin: { x: number; z: number }): void {
    const facing = target.angle;
    const direction = Math.atan2(target.z - origin.z, target.x - origin.x);
    const cloth = `#${target.rig.torsoMat.color.getHexString()}`;
    const fragments = [
      [0, 1.43, 0.27, 0.27, 0.27], [0, 1.01, 0.46, 0.5, 0.28],
      [-0.29, 0.96, 0.17, 0.48, 0.17], [0.29, 0.96, 0.17, 0.48, 0.17],
      [-0.12, 0.50, 0.21, 0.57, 0.2], [0.12, 0.50, 0.21, 0.57, 0.2],
    ];
    for (const [offset, y, sx, sy, sz] of fragments) {
      const angle = direction + (Math.random() - 0.5) * 2.4;
      const speed = 3 + Math.random() * 6;
      this.spawnDebris(target.x - Math.sin(facing) * offset, y, target.z + Math.cos(facing) * offset,
        Math.cos(angle) * speed, 2.2 + Math.random() * 4.5, Math.sin(angle) * speed,
        sx, sy, sz, y > 1.4 ? '#96735d' : cloth, 5);
    }
    this.sprayBlood(target.x, 0.96, target.z, direction, 23);
    this.queueDecal(target.x, target.z, 3.2, 'blood');
  }

  private eliminateSoldier(
    target: SoldierEntity,
    attacker: SoldierEntity | null,
    weaponName: string,
    blastOrigin?: { x: number; z: number },
  ): void {
    if (!target.alive) return;
    target.alive = false;
    target.downed = false;
    target.koTimer = 0.5;
    target.rig.hpBarGroup.visible = false;
    target.rig.downedRing.visible = false;
    target.rig.reviveRing.visible = false;

    // Player elim: never freeze the transition frame with hitstop
    if (target.isPlayer) {
      this.hitstopTimer = 0;
      this.hudDirty = true;
      this.audio.playQuip('death', true);
    } else if (Math.random() < 0.5) {
      this.emitSoldierQuip(target, 'death');
    }

    if (blastOrigin) {
      target.rig.root.visible = false;
      this.scatterBlastFragments(target, blastOrigin);
    } else {
      this.queueDecal(target.x, target.z, 2.2, 'blood');
    }

    // Queue richer death loot burst (ammo + medkit/armor + chance of stim/grenade)
    const bonusDrop: LootType = Math.random() < 0.5 ? 'stim' : Math.random() < 0.5 ? 'armor' : 'grenade';
    const dropSpecs: [number, number, LootType][] = [
      [-0.85, 0.6, 'ammo'],
      [0.85, -0.5, 'medkit'],
      [0.0, 0.95, bonusDrop],
    ];
    for (const [dx, dz, t] of dropSpecs) {
      this.pendingDeathDrops.push({
        x: target.x + dx,
        z: target.z + dz,
        type: t,
        id: 20000 + target.id * 10 + (++this.deathDropSeq % 1000),
      });
    }

    this.killFeed.unshift({
      id: this.killFeedSeq++,
      killer: attacker ? attacker.name : 'BOUŘE DO PIČI',
      weapon: weaponName,
      victim: target.name,
      killerAlly: !!attacker && attacker.teamId === 0,
      victimAlly: target.teamId === 0,
    });
    if (this.killFeed.length > 4) this.killFeed.pop();
    this.hudDirty = true;

    // Kill Siphon: rewards aggressive play with instant HP, Armor & ability CD refund!
    if (attacker && attacker.alive && !attacker.downed && target.teamId !== attacker.teamId) {
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + 18);
      attacker.armor = Math.min(attacker.maxArmor, attacker.armor + 15);
      attacker.abilityCd = Math.max(0, attacker.abilityCd - 3.5);
    }

    if (attacker && attacker.isPlayer && target.teamId !== 0) {
      this.kills++;
      this.hitstopTimer = 0;
      this.trauma = Math.min(0.65, this.trauma + 0.18);
      for (let i = 0; i < 5; i++) {
        const a = Math.random() * Math.PI * 2;
        this.spawnParticle(attacker.x, 1.0, attacker.z, Math.cos(a) * 3.5, 2.8, Math.sin(a) * 3.5, 0.35, 0.85, '#facc15', -1);
      }
      const audio = this.audio;
      queueMicrotask(() => {
        audio.playQuip('kill');
      });
      this.showToast(
        this.kills >= 3
          ? `MASAKR PIČO (${this.kills})! +HP +VESTA`
          : `${target.name} DOSTAL DO PIČI (+18 HP)`,
      );
    } else if (attacker && !attacker.isPlayer && target.teamId !== attacker.teamId && Math.random() < 0.55) {
      this.emitSoldierQuip(attacker, 'kill');
    }

    this.checkMatchOutcome();
    // HUD flushes after render — sync emitHud here forced a React commit mid-frame
  }

  private checkMatchOutcome(): void {
    if (this.phase !== 'playing' || this.pendingEnd) return;
    const outcome = evaluateMatchOutcome(this.soldiers);
    if (outcome.finished) {
      this.pendingEnd = { victory: outcome.victory, place: outcome.place };
      this.endDelayTimer = outcome.victory ? 0.35 : 0.55;
    }
  }

  private finalizeMatch(victory: boolean, place: number): void {
    this.phase = 'gameover';
    document.body.dataset.state = 'gameover';
    this.keys.clear();
    this.mouse.down = false;
    this.exitPointerLock();
    this.resetTouchSticks();
    this.audio.setInStorm(false);

    const elapsedSec = Math.max(1, Math.round(this.elapsedTime - this.matchStartTime));
    this.endResult = {
      victory,
      place,
      kills: this.kills,
      damage: this.damageDealt,
      revives: this.revives,
      destroyed: this.destroyedCount,
      elapsedSec,
    };

    saveMatchRecord(victory, this.kills, this.damageDealt);
    this.onRecordsChange();
    if (victory) {
      this.audio.playVictory();
      this.audio.playQuip('win', true);
    } else {
      this.audio.playDefeat();
      this.audio.playQuip('lose', true);
    }
    this.emitHud();
  }

  private collectManualPickup(s: SoldierEntity, loot: LootEntity): void {
    if (loot.collected) return;
    if (loot.type === 'weapon' && loot.weaponKey) {
      const emptyIdx = s.slots.findIndex((sl) => sl.weaponKey === 'fists');
      const targetIdx: 0 | 1 = emptyIdx === 0 || emptyIdx === 1 ? (emptyIdx as 0 | 1) : s.activeSlot;
      const oldKey = s.slots[targetIdx].weaponKey;
      const newW = WEAPONS[loot.weaponKey];
      s.slots[targetIdx] = {
        weaponKey: loot.weaponKey,
        ammo: newW.mag,
        reserve: newW.isExplosive ? 4 : newW.mag * 4,
      };
      s.activeSlot = targetIdx;
      s.reloading = false;
      this.syncSoldierWeaponMesh(s);

      // Remove picked loot & drop old weapon if it was a real firearm
      loot.collected = true;
      this.worldGroup.remove(loot.bundle.group);
      if (oldKey !== 'fists' && oldKey !== 'g18') {
        const b = createLootMesh('weapon', oldKey);
        b.group.position.set(s.x + 0.6, 0, s.z + 0.6);
        this.worldGroup.add(b.group);
        this.loots.push({
          id: loot.id + 5000,
          x: s.x + 0.6,
          z: s.z + 0.6,
          type: 'weapon',
          weaponKey: oldKey,
          phase: 0,
          collected: false,
          bundle: b,
        });
      }
      this.audio.playPickup(true);
      this.audio.playQuip('pickup');
      this.showToast(`ČÓRNOUTO: ${newW.name}`);
      this.nearbyPickup = null;
      this.emitHud();
    }
  }

  private isDropping(): boolean {
    return this.dropStage === 'plane' || this.dropStage === 'freefall' || this.dropStage === 'chute';
  }

  private clearDropVisuals(): void {
    disposeDropObject(this.dropPlane);
    disposeDropObject(this.dropChute);
    this.dropPlane = null;
    this.dropChute = null;
  }

  private beginDrop(): void {
    this.clearDropVisuals();
    const p = this.player;
    if (!p) {
      this.dropStage = 'landed';
      return;
    }
    const ang = Math.random() * Math.PI * 2;
    this.dropDirX = Math.cos(ang);
    this.dropDirZ = Math.sin(ang);
    this.dropPlaneDist = -(this.halfWorld + 48);
    this.dropTimer = 0;
    this.dropStage = 'plane';
    this.dropActionLatched = false;
    this.dropPlane = createDropPlane();
    this.fxGroup.add(this.dropPlane);
    p.y = DROP_PLANE_ALT;
    p.vy = 0;
    p.vx = this.dropDirX * DROP_PLANE_SPEED;
    p.vz = this.dropDirZ * DROP_PLANE_SPEED;
    this.syncDropPlane(p);
    this.camPitch = 1.05;
    this.camYaw = Math.atan2(this.dropDirZ, this.dropDirX);
    p.angle = this.camYaw;
  }

  private syncDropPlane(p: SoldierEntity): void {
    if (!this.dropPlane) return;
    const x = this.dropDirX * this.dropPlaneDist;
    const z = this.dropDirZ * this.dropPlaneDist;
    this.dropPlane.position.set(x, DROP_PLANE_ALT, z);
    this.dropPlane.rotation.y = -Math.atan2(this.dropDirZ, this.dropDirX);
    if (this.dropStage === 'plane') {
      p.x = x;
      p.z = z;
      p.y = DROP_PLANE_ALT;
    }
  }

  private tryDropAction(): void {
    const p = this.player;
    if (!p || !this.isDropping()) return;
    if (this.dropStage === 'plane') {
      this.dropStage = 'freefall';
      p.vy = -2.5;
      p.vx = this.dropDirX * DROP_PLANE_SPEED * 0.55;
      p.vz = this.dropDirZ * DROP_PLANE_SPEED * 0.55;
      this.showToast('VOLNÝ PÁD · WASD ŘÍDÍ SMĚR · MEZERNÍK OTEVŘE PADÁK');
      return;
    }
    if (this.dropStage === 'freefall' && p.y >= DROP_CHUTE_MIN_ALT) {
      this.deployChute(p);
    }
  }

  private deployChute(p: SoldierEntity): void {
    if (this.dropStage !== 'freefall') return;
    this.dropStage = 'chute';
    if (!this.dropChute) {
      this.dropChute = createParachute();
      this.fxGroup.add(this.dropChute);
    }
    this.camPitch = 0.42;
    this.showToast('PADÁK OTEVŘENÝ · WASD NA PŘISTÁNÍ');
  }

  private updateDrop(dt: number, screenX: number, screenY: number): void {
    const p = this.player;
    if (!p) return;
    this.dropTimer += dt;
    p.angle = this.camYaw;
    p.targetAngle = p.angle;

    if (this.dropPlane) {
      this.dropPlaneDist += DROP_PLANE_SPEED * dt;
      this.syncDropPlane(p);
      if (this.dropPlaneDist > this.halfWorld + 70) {
        disposeDropObject(this.dropPlane);
        this.dropPlane = null;
      }
    }

    if (this.dropStage === 'plane') {
      if (this.dropTimer >= DROP_AUTO_JUMP_SEC) this.tryDropAction();
      return;
    }

    const steer = moveInputToWorldXZ(screenX, screenY, this.camYaw);
    const motion = { x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, vz: p.vz };
    if (this.dropStage === 'freefall') {
      stepFreefall(motion, dt, steer.x, steer.z);
      if (motion.y <= DROP_CHUTE_AUTO_ALT) this.deployChute(p);
    } else if (this.dropStage === 'chute') {
      stepChute(motion, dt, steer.x, steer.z);
    }
    p.x = clamp(motion.x, -this.halfWorld + 2, this.halfWorld - 2);
    p.y = motion.y;
    p.z = clamp(motion.z, -this.halfWorld + 2, this.halfWorld - 2);
    p.vx = motion.vx;
    p.vy = motion.vy;
    p.vz = motion.vz;

    if (this.dropChute) {
      this.dropChute.visible = this.dropStage === 'chute';
      this.dropChute.position.set(p.x, p.y + 0.2, p.z);
      this.dropChute.rotation.y = -p.angle;
    }

    if (p.y <= 0.05) this.landFromDrop(p);
  }

  private landFromDrop(p: SoldierEntity): void {
    let landX = p.x;
    let landZ = p.z;
    const zoneDist = dist2D(landX, landZ, this.zone.x, this.zone.z);
    if (zoneDist > this.zone.r - 4) {
      const pull = Math.max(0, this.zone.r - 8) / Math.max(zoneDist, 0.001);
      landX = this.zone.x + (landX - this.zone.x) * pull;
      landZ = this.zone.z + (landZ - this.zone.z) * pull;
    }
    const spot = this.findFreeSpotNear(landX, landZ, 4.5);
    p.x = spot.x;
    p.z = spot.z;
    p.y = 0;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    this.dropStage = 'landed';
    this.clearDropVisuals();
    this.matchStartTime = this.elapsedTime;
    this.camPitch = AIM_CAMERA_CONFIG.defaultPitchRad;
    this.showToast('PŘISTÁL JSI · LOOT A STŘELBA');
    this.hudDirty = true;
  }

  // =========================================================================
  // TACTICAL AI (4 DISTINCT POLICIES + ATTACK TOKEN POOL + REVIVE)
  // =========================================================================
  private matchAge(): number {
    return Math.max(0, this.elapsedTime - this.matchStartTime);
  }

  /** 0 at drop → 1 after ~55s. Scales how hard enemies press the player. */
  private earlyPressure(): number {
    return clamp(this.matchAge() / 55, 0, 1);
  }

  private updateAI(s: SoldierEntity, dt: number, attackTokens: { remaining: number }): void {
    const ai = s.ai;
    const cls = CLASSES[s.classKey];
    ai.thinkTimer -= dt;
    ai.grenadeCd -= dt;
    if (ai.alertTimer > 0) ai.alertTimer -= dt;

    if (s.downed) {
      if (s.selfRezAvailable && !s.selfRezing) this.beginSelfRez(s);
      return;
    }

    if (s.hp < s.maxHp * 0.52 && s.medkits > 0) this.useMedkit(s);
    if (s.hp < s.maxHp * 0.6 && s.abilityCd <= 0) this.activateAbility(s);

    // Find closest enemy in sight (tight Bullet Echo tactical engagement range — no off-screen sniping)
    const pressure = this.earlyPressure();
    let enemy: SoldierEntity | null = null;
    const baseSight = cls.aiPolicy === 'kiter' ? 19.5 : 15.5;
    let bestD = baseSight * (0.68 + 0.32 * pressure);
    for (const other of this.soldiers) {
      if (!other.alive || other.teamId === s.teamId) continue;
      const d = dist2D(s.x, s.z, other.x, other.z);
      // Stealth ambush: still or silencer-buffed targets are much harder to spot in the dark!
      const targetStealthed = other.stillTimer >= 0.8 || other.stealthTimer > 0;
      const effSight = targetStealthed ? bestD * 0.58 : bestD;
      if (d < effSight && hasLineOfSightXZ(s.x, s.z, other.x, other.z, this.obstacles, true)) {
        bestD = d;
        enemy = other;
      }
    }

    const outOfZone = dist2D(s.x, s.z, this.zone.x, this.zone.z) > this.zone.r - 5;
    let mx = 0;
    let mz = 0;

    if (outOfZone) {
      const a = Math.atan2(this.zone.z - s.z, this.zone.x - s.x);
      mx = Math.cos(a);
      mz = Math.sin(a);
      s.targetAngle = a;
    } else if (enemy) {
      const ang = Math.atan2(enemy.z - s.z, enemy.x - s.x);
      s.targetAngle = ang;
      const w = WEAPONS[s.slots[s.activeSlot].weaponKey];

      if (ai.thinkTimer <= 0) {
        ai.strafeDir = -ai.strafeDir;
        ai.thinkTimer = 1.2 + Math.random() * 1.1;
      }

      // 4 distinct movement policies (Flanker, Kiter, Suppressor, Medic) tuned for tight tactical range
      const strafeAng = ang + (Math.PI / 2) * ai.strafeDir;
      if (cls.aiPolicy === 'kiter') {
        const rad = bestD < 10 ? -0.85 : bestD > 15 ? 0.55 : 0;
        mx = Math.cos(strafeAng) * 0.55 + Math.cos(ang) * rad;
        mz = Math.sin(strafeAng) * 0.55 + Math.sin(ang) * rad;
      } else if (cls.aiPolicy === 'suppressor') {
        const rad = bestD > 6.5 ? 0.85 : -0.25;
        mx = Math.cos(strafeAng) * 0.4 + Math.cos(ang) * rad;
        mz = Math.sin(strafeAng) * 0.4 + Math.sin(ang) * rad;
      } else if (cls.aiPolicy === 'medic') {
        const rad = bestD < 8 ? -0.55 : bestD > 12 ? 0.45 : 0;
        mx = Math.cos(strafeAng) * 0.82 + Math.cos(ang) * rad;
        mz = Math.sin(strafeAng) * 0.82 + Math.sin(ang) * rad;
      } else {
        const rad = bestD > 10 ? 0.65 : bestD < 5.5 ? -0.45 : 0.15;
        mx = Math.cos(strafeAng) * 0.9 + Math.cos(ang) * rad;
        mz = Math.sin(strafeAng) * 0.9 + Math.sin(ang) * rad;
      }

      // Fair attack token pool: only N enemies shoot simultaneously at player, within visible range
      const targetingPlayer = enemy.isPlayer;
      const grace = targetingPlayer && this.matchAge() < 14;
      const aimTol = targetingPlayer ? 0.1 + 0.14 * pressure : 0.25;
      const canShoot =
        !grace && (!targetingPlayer || attackTokens.remaining > 0);
      const maxFireDist = Math.min(
        w.range * (targetingPlayer ? 0.85 + 0.1 * pressure : 0.95),
        targetingPlayer ? 17.5 : 19.5,
      );
      if (
        canShoot &&
        Math.abs(normalizeAngle(ang - s.angle)) < aimTol &&
        bestD <= maxFireDist
      ) {
        if (targetingPlayer) attackTokens.remaining--;
        this.fireWeapon(s);
        if (Math.random() < dt * 0.08) {
          this.emitSoldierQuip(s, 'taunt');
        }
      }

      if (
        !grace &&
        pressure > 0.35 &&
        s.grenades > 0 &&
        ai.grenadeCd <= 0 &&
        bestD > 6 &&
        bestD < 13.5
      ) {
        this.throwGrenade(s, enemy.x, enemy.z);
        ai.grenadeCd = 12 + Math.random() * 8;
      }
    } else {
      if (ai.alertTimer > 0) {
        ai.goalX = ai.alertX;
        ai.goalZ = ai.alertZ;
      } else if (ai.thinkTimer <= 0 || dist2D(s.x, s.z, ai.goalX, ai.goalZ) < 2.6) {
        const a = Math.random() * Math.PI * 2;
        const rr = Math.random() * Math.max(8, this.zone.r * 0.72);
        ai.goalX = clamp(this.zone.x + Math.cos(a) * rr, -this.halfWorld + 6, this.halfWorld - 6);
        ai.goalZ = clamp(this.zone.z + Math.sin(a) * rr, -this.halfWorld + 6, this.halfWorld - 6);
        ai.thinkTimer = 2.8 + Math.random() * 2.8;
      }
      const a = Math.atan2(ai.goalZ - s.z, ai.goalX - s.x);
      mx = Math.cos(a) * 0.8;
      mz = Math.sin(a) * 0.8;
      s.targetAngle = a;
    }

    const len = Math.hypot(mx, mz);
    if (len > 0.05) {
      mx /= len;
      mz /= len;
      // Multi-ray local obstacle steering avoidance (navigates corners & DOV buildings cleanly)
      const baseAng = Math.atan2(mz, mx);
      const ahead = raycastObstaclesXZ(s.x, s.z, s.x + mx * 2.4, s.z + mz * 2.4, this.obstacles, false);
      if (ahead) {
        const offsets = [
          0.65 * ai.strafeDir,
          -0.65 * ai.strafeDir,
          1.25 * ai.strafeDir,
          -1.25 * ai.strafeDir,
          Math.PI * 0.5 * ai.strafeDir,
        ];
        let steered = false;
        for (const off of offsets) {
          const testAng = baseAng + off;
          const tx = Math.cos(testAng);
          const tz = Math.sin(testAng);
          if (!raycastObstaclesXZ(s.x, s.z, s.x + tx * 2.3, s.z + tz * 2.3, this.obstacles, false)) {
            mx = tx;
            mz = tz;
            steered = true;
            break;
          }
        }
        if (!steered) {
          mx = -mz * ai.strafeDir;
          mz = mx * ai.strafeDir;
        }
      }
      const dojezdMult = s.classKey === 'tank' && s.abilityTimer > 0 ? 1.35 : 1.0;
      const spd = s.speed * (s.teamId === 0 ? 0.80 : 0.64) * dojezdMult;
      s.vx = damp(s.vx, mx * spd, 8, dt);
      s.vz = damp(s.vz, mz * spd, 8, dt);
    } else {
      s.vx *= 0.8;
      s.vz *= 0.8;
    }
    s.angle = dampAngle(s.angle, s.targetAngle, 4.5, dt);
  }

  // =========================================================================
  // MAIN SIMULATION TICK & RENDER
  // =========================================================================
  private scheduleNextFrame(): void {
    if (this.disposed || this.glContextLost || this.frameId !== 0) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed || this.glContextLost) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (sync) gl.flush();
    let polls = 0;
    const poll = () => {
      if (this.disposed || this.glContextLost) return;
      polls++;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED && polls < 35) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  /** EMA-driven adaptive resolution: drop below 45 FPS, recover slowly above 58 FPS. */
  private updateAdaptiveResolution(rawDt: number): void {
    if (this.isSoftwareGl || this.glContextLost) return;
    const cap = this.getQualityPixelRatioCap();
    if (cap <= 1.0001) {
      if (Math.abs(this.adaptivePixelRatio - cap) > 0.001) {
        this.adaptivePixelRatio = cap;
        this.applyRendererQuality();
        this.handleResize();
      }
      return;
    }
    const dt = clamp(rawDt, 0.001, 0.25);
    this.frameTimeEma =
      this.frameTimeEma <= 0 ? dt : this.frameTimeEma + (dt - this.frameTimeEma) * 0.05;
    this.adaptiveEvalTimer += dt;
    if (this.adaptiveEvalTimer < 1) return;
    this.adaptiveEvalTimer = 0;

    const fps = 1 / Math.max(0.0001, this.frameTimeEma);
    let next = this.adaptivePixelRatio;
    if (fps < 45) {
      next = Math.max(1, next - 0.1);
    } else if (fps > 58) {
      next = Math.min(cap, next + 0.05);
    } else {
      return; // hysteresis deadband
    }
    if (Math.abs(next - this.adaptivePixelRatio) < 0.001) return;
    this.adaptivePixelRatio = next;
    this.applyRendererQuality();
    this.handleResize();
  }

  private tick(): void {
    if (this.disposed || this.glContextLost) return;
    this.frameId = 0;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastPerfTime) / 1000);
    this.lastPerfTime = now;
    const dt = Math.min(rawDt, 0.05);

    this.elapsedTime += dt;

    if (this.phase === 'title') {
      this.updateTitleShowcase(dt);
    } else if (this.phase === 'playing') {
      this.updatePlaying(dt);
      this.updateAdaptiveResolution(rawDt);
    }

    this.updateVisualShadersAndCamera(dt);
    this.renderFrame(dt);

    // After paint: spread death loot/decal allocations so the downed/elim frame stays smooth
    if (
      this.phase === 'playing' ||
      this.pendingDeathDrops.length > 0 ||
      this.pendingDecals.length > 0
    ) {
      this.flushDeferredDeathFx(2);
    }

    if (this.phase === 'playing') {
      this.renderMinimap();
      this.hudTimer += dt;
      if (this.hudDirty || this.hudTimer >= 0.1) {
        this.hudTimer = 0;
        this.hudDirty = false;
        this.emitHud();
      }
    } else if (this.hudDirty) {
      this.hudDirty = false;
      this.emitHud();
    }

    this.scheduleNextFrame();
  }

  private updateTitleShowcase(dt: number): void {
    this.updateRainAndAmbient(dt);
    for (const s of this.soldiers) {
      if (!s.alive) continue;
      if (s.teamId === 0) {
        s.angle = -Math.PI * 0.25 + Math.sin(this.elapsedTime * 0.7 + s.id) * 0.45;
      }
      this.syncSoldierRigPose(s, dt);
    }
    for (const l of this.loots) {
      if (l.collected) continue;
      l.phase += dt * 3.0;
      const bob = Math.sin(l.phase) * 0.14;
      l.bundle.iconGroup.position.y = 0.65 + bob;
      l.bundle.iconGroup.rotation.y += dt * 1.4;
      l.bundle.label.position.y = 1.55 + bob;
    }
  }

  private updatePlaying(dt: number): void {
    // Feedback timers always tick; hitstop no longer freezes simulation.
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dt * 2.2);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    if (this.meleeCd > 0) this.meleeCd = Math.max(0, this.meleeCd - dt);
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
      this.hudDirty = true;
    }
    if (this.rightTapFireTimer > 0) {
      this.rightTapFireTimer = Math.max(0, this.rightTapFireTimer - dt);
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }
    for (let i = this.hitIndicators.length - 1; i >= 0; i--) {
      this.hitIndicators[i].life -= dt;
      this.hitIndicators[i].alpha = clamp(this.hitIndicators[i].life / this.hitIndicators[i].maxLife, 0, 1);
      if (this.hitIndicators[i].life <= 0) this.hitIndicators.splice(i, 1);
    }

    if (this.pendingEnd) {
      this.endDelayTimer -= dt;
      if (this.endDelayTimer <= 0) {
        this.finalizeMatch(this.pendingEnd.victory, this.pendingEnd.place);
        return;
      }
    }

    // Hitstop is visual-only (trauma/shake). Never freeze the sim — that felt like a hitch.
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
    }

    // Spread chain detonations across frames (barrel stacks no longer freeze one tick)
    this.explosionsThisFrame = 0;
    this.flushPendingExplosions();

    // 1. Storm Zone Shrinking (slow, deliberate tactical pace). Clock waits until the drop lands.
    if (!this.isDropping()) {
      this.zone.timer -= dt;
      if (!this.zone.shrinking) {
        if (this.zone.timer <= 0) {
          this.zone.shrinking = true;
          this.zone.timer = 38;
          this.audio.playZoneWarn();
          this.audio.playQuip('zone');
          this.showToast('BOUŘE SE ZAVÍRÁ TY PIČO — UTEČ!');
        }
      } else {
        const shrinkSpeed = (this.zone.startR - this.zone.targetR) / 38;
        this.zone.r = Math.max(this.zone.targetR, this.zone.r - shrinkSpeed * dt);
        this.zone.x = lerp(this.zone.x, this.zone.targetX, dt * 0.075);
        this.zone.z = lerp(this.zone.z, this.zone.targetZ, dt * 0.075);
        if (this.zone.timer <= 0) {
          this.zone.shrinking = false;
          this.zone.phase++;
          this.zone.startR = this.zone.r;
          this.zone.targetR = Math.max(7, this.zone.r * 0.58);
          this.zone.targetX = clamp(this.zone.x + (Math.random() - 0.5) * 14, -this.halfWorld + 16, this.halfWorld - 16);
          this.zone.targetZ = clamp(this.zone.z + (Math.random() - 0.5) * 14, -this.halfWorld + 16, this.halfWorld - 16);
          this.zone.timer = 36;
          this.zone.dps = Math.min(13, 3.8 + this.zone.phase * 1.8);
        }
      }
      this.updateStormLightning(dt);
    }

    // 2. Player input — lossless carry aim (touch drag + pointer-lock mouse)
    //    and camera-relative movement (floating left joystick with 16% deadzone / WASD).
    const p = this.player;
    if (p && p.alive) {
      // Drain aim carry buffer into the view yaw: mouse/touch turns the camera, the world
      // rotates around the player and the player always faces screen-up (forward).
      if (this.aimCarry.carryYaw !== 0 || this.aimCarry.carryPitch !== 0) {
        const stepped = stepAimCarry(this.aimCarry, this.camYaw, this.camPitch, dt);
        this.camYaw = normalizeAngle(stepped.yaw);
        this.camPitch = stepped.pitch;
      }
      p.angle = this.camYaw;
      p.targetAngle = p.angle;

      let screenX = 0;
      let screenY = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) screenY += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) screenY -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) screenX += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) screenX -= 1;

      let moveMag = Math.hypot(screenX, screenY);
      if (moveMag > 1) {
        screenX /= moveMag;
        screenY /= moveMag;
        moveMag = 1;
      }

      if (this.leftStick.active) {
        const dz = applyJoystickDeadzone(this.leftStick.dx, -this.leftStick.dy);
        screenX = dz.x;
        screenY = dz.y;
        moveMag = dz.mag;
      }

      if (this.isDropping()) {
        this.updateDrop(dt, screenX, screenY);
        const click = (!this.isTouchDevice && this.mouse.down) || this.hudFireHeld || this.rightTapFireTimer > 0;
        if (click && !this.dropActionLatched) this.tryDropAction();
        this.dropActionLatched = click;
        this.mouseWasDown = this.mouse.down;
        this.aimLockActive = false;
      } else {
      const backPedalMult = screenY < -0.25 ? 0.84 : 1.0;
      const abilitySpeedMult = p.abilityTimer > 0 && p.classKey === 'tank' ? 1.35 : 1.0;
      const stimSpeedMult = p.stimTimer > 0 ? 1.15 : 1.0;
      const spd =
        (p.downed ? 1.75 : p.speed * backPedalMult * abilitySpeedMult * stimSpeedMult) *
        (p.downed ? 1 : ARCADE_PLAYER_SPEED_MULT);

      if (moveMag > 0) {
        // Movement is always relative to camera yaw (forward = where camera looks).
        const worldMove = moveInputToWorldXZ(screenX, screenY, this.camYaw);
        p.vx = damp(p.vx, worldMove.x * spd, 11, dt);
        p.vz = damp(p.vz, worldMove.z * spd, 11, dt);
      } else {
        p.vx = damp(p.vx, 0, 11, dt);
        p.vz = damp(p.vz, 0, 11, dt);
      }

      if (!p.downed) {
        if (this.desktopGrenadeHeld && p.grenades > 0) {
          this.grenadeAimState.active = true;
          this.grenadeAimState.useWorldTarget = true;
          this.updateDesktopGrenadeTarget();
        }

        // Character/weapon always faces camera-forward (screen-up).
        p.angle = this.camYaw;
        p.targetAngle = p.angle;
        this.aimLockActive = false;

        // Pure manual fire (mouse button / HUD fire button) — no auto-aim, no auto-fire.
        const wantFire =
          this.hudFireHeld ||
          (!this.isTouchDevice && this.mouse.down) ||
          this.rightTapFireTimer > 0;
        if (wantFire) {
          this.fireWeapon(p);
        }
      } else {
        this.aimLockActive = false;
      }
      }
    } else {
      this.aimLockActive = false;
    }

    // 3. Update All Soldiers, AI, Revives, Storm & Loot
    // One shooter on the player early; opens up as the match settles.
    const attackTokens = { remaining: this.matchAge() < 40 ? 1 : 2 };
    this.nearbyPickup = null;

    for (const s of this.soldiers) {
      if (!s.alive) {
        if (s.isPlayer) this.audio.setInStorm(false);
        if (s.koTimer > 0) {
          s.koTimer = Math.max(0, s.koTimer - dt);
          s.rig.bodyPivot.rotation.z = lerp(Math.PI / 2, 0, s.koTimer / 0.5);
          s.rig.bodyPivot.position.y = lerp(-0.32, 0, s.koTimer / 0.5);
        }
        continue;
      }

      if (this.isDropping()) {
        this.syncSoldierRigPose(s, dt);
        continue;
      }

      if (!s.isPlayer) {
        this.updateAI(s, dt, attackTokens);
      }

      s.x = clamp(s.x + (s.vx + s.knockVx) * dt, -this.halfWorld + 1.5, this.halfWorld - 1.5);
      s.z = clamp(s.z + (s.vz + s.knockVz) * dt, -this.halfWorld + 1.5, this.halfWorld - 1.5);
      s.knockVx *= Math.pow(0.02, dt);
      s.knockVz *= Math.pow(0.02, dt);

      for (const o of this.obstacles) {
        resolveCircleRectXZ(s, s.radius, o);
      }

      const speedMag = Math.hypot(s.vx, s.vz);
      s.walkDist += speedMag * dt;

      const wDef = WEAPONS[s.slots[s.activeSlot].weaponKey];
      const targetSpread =
        (speedMag > 1.5 ? wDef.spreadMove : wDef.spreadStill) *
        (s.isPlayer ? ARCADE_PLAYER_SPREAD_MULT : 1.0);
      s.currentSpread = damp(s.currentSpread, targetSpread, 9, dt);

      // Stealth ambush tracker: standing still / creeping builds surprise ambush readiness
      if (!s.downed && speedMag <= 1.6) {
        s.stillTimer = Math.min(3.0, s.stillTimer + dt);
      } else {
        s.stillTimer = Math.max(0, s.stillTimer - dt * 2.5);
      }

      // Footstep sonar ripples & out-of-sight directional enemy bootprint tracks ONLY when actively moving!
      if (!s.downed && speedMag > 1.8 && s.stealthTimer <= 0) {
        s.footstepTimer -= dt;
        if (s.footstepTimer <= 0) {
          s.footstepTimer = 0.44;
          s.stepSide = s.stepSide === 1 ? -1 : 1;
          const stepDist = dist2D(s.x, s.z, this.camFocusX, this.camFocusZ);
          if (s.isPlayer || stepDist < 16) {
            this.audio.playFootstep(stepDist, s.isPlayer);
          }
          if (this.selectedTimeOfDay === 'night') {
            if (s.teamId === 0) {
              this.spawnSonarRipple(s.x, s.z, 2.0, false);
            } else if (this.player && this.player.alive) {
              const distToPl = dist2D(this.player.x, this.player.z, s.x, s.z);
              // Hostiles leave only glowing bootprints — no sonar circles while walking.
              // (Gunfire still emits its own sonar ring, so shooting enemies stay readable.)
              if (distToPl <= 34) {
                const spd = Math.hypot(s.vx, s.vz);
                const heading = spd > 0.35 ? Math.atan2(s.vz, s.vx) : s.angle;
                this.spawnEnemyTrack(s.x, s.z, heading, s.stepSide);
              }
            }
          }
        }
      }

      // Downed bleed-out & solo self-rez (1× per life)
      if (s.downed) {
        if (s.selfRezing && s.selfRezAvailable) {
          s.reviveProgress += dt / 4.0;
          if (s.reviveProgress >= 1) {
            s.downed = false;
            s.selfRezing = false;
            s.selfRezAvailable = false;
            s.hp = 30;
            s.armor = 0;
            s.reviveProgress = 0;
            this.syncSoldierWeaponMesh(s);
            this.revives++;
            if (s.isPlayer) {
              this.audio.playRevive();
              this.showToast('VSTÁVEJ CYPU — SELF-REZ HOTOVÝ!');
            }
            this.emitSoldierQuip(s, 'revive');
          }
        } else {
          s.reviveProgress = Math.max(0, s.reviveProgress - dt * 0.35);
          s.bleedHp -= 3.6 * dt;
          if (s.bleedHp <= 0) {
            this.eliminateSoldier(s, null, 'VYKRVÁCEL JAK CYP');
            continue;
          }
        }
      }

      // Cooldowns & Reload
      if (s.fireCooldown > 0) s.fireCooldown -= dt;
      if (s.muzzleTimer > 0) s.muzzleTimer -= dt;
      s.weaponRaiseTimer = Math.max(0, s.weaponRaiseTimer - dt);
      if (s.revealTimer > 0) s.revealTimer = Math.max(0, s.revealTimer - dt);
      if (s.recoil > 0) s.recoil = Math.max(0, s.recoil - dt * 2.2);
      if (s.hitFlash > 0) s.hitFlash -= dt;
      if (s.abilityTimer > 0) {
        s.abilityTimer = Math.max(0, s.abilityTimer - dt);
      }
      if (s.abilityCd > 0) s.abilityCd = Math.max(0, s.abilityCd - dt);
      if (s.stimTimer > 0) s.stimTimer = Math.max(0, s.stimTimer - dt);
      if (s.stealthTimer > 0) s.stealthTimer = Math.max(0, s.stealthTimer - dt);

      if (s.reloading && !s.downed) {
        s.reloadTimer -=
          dt * (s.stimTimer > 0 ? 1.3 : 1.0) * (s.isPlayer ? ARCADE_PLAYER_RELOAD_MULT : 1.0);
        if (s.reloadTimer <= 0) {
          const sl = s.slots[s.activeSlot];
          const take = Math.min(WEAPONS[sl.weaponKey].mag - sl.ammo, sl.reserve);
          sl.ammo += take;
          sl.reserve -= take;
          s.reloading = false;
        }
      }

      // Storm & Fire DoT
      const inStorm = dist2D(s.x, s.z, this.zone.x, this.zone.z) > this.zone.r;
      if (inStorm) {
        this.damageSoldier(s, this.zone.dps * dt, null, 'BOUŘE DO PIČI', null, null);
      }
      if (s.isPlayer) this.audio.setInStorm(inStorm);
      for (const f of this.fires) {
        if (dist2D(s.x, s.z, f.x, f.z) < f.r) {
          const fOwner = this.soldiers.find((u) => u.id === f.ownerId) ?? null;
          this.damageSoldier(s, 17 * dt, fOwner, 'OHEŇ KURVA', f.x, f.z);
        }
      }

      // Loot Collection
      if (!s.downed) {
        for (const l of this.loots) {
          if (l.collected) continue;
          if (distSq2D(s.x, s.z, l.x, l.z) < 2.85 * 2.85) {
            if (s.isPlayer && !this.isLootVisibleToPlayer(l)) continue;
            if (l.type === 'weapon' && l.weaponKey) {
              if (s.isPlayer) {
                const owned = s.slots.find((sl) => sl.weaponKey === l.weaponKey);
                if (owned) {
                  owned.reserve += WEAPONS[owned.weaponKey].mag * 2;
                  l.collected = true;
                  this.worldGroup.remove(l.bundle.group);
                  this.audio.playPickup(false);
                  this.showToast(`+NÁBOJE DO ${WEAPONS[owned.weaponKey].name}`);
                } else {
                  // Autoloot into an empty fist slot; prompt only when a swap is required.
                  const emptyIdx = s.slots.findIndex((sl) => sl.weaponKey === 'fists');
                  if (emptyIdx === 0 || emptyIdx === 1) {
                    this.collectManualPickup(s, l);
                  } else {
                    this.nearbyPickup = l;
                  }
                }
              } else if (l.weaponKey !== 'flamethrower' && Math.random() < 0.08) {
                const nw = WEAPONS[l.weaponKey];
                s.slots[0] = { weaponKey: l.weaponKey, ammo: nw.mag, reserve: nw.mag * 4 };
                this.syncSoldierWeaponMesh(s);
                l.collected = true;
                this.worldGroup.remove(l.bundle.group);
              }
            } else if (l.type === 'flashlight') {
              if (s.isPlayer && l.flashlightLevel && l.flashlightLevel > s.flashlightLevel) {
                s.flashlightLevel = l.flashlightLevel;
                l.collected = true;
                this.worldGroup.remove(l.bundle.group);
                this.audio.playPickup(true);
                this.showToast(`SILNĚJŠÍ BATERKA · ÚROVEŇ ${s.flashlightLevel}`);
                this.hudDirty = true;
              }
            } else if (l.type === 'supply') {
              // Contested golden Kontraband supply crate: huge dopamine reward + top-tier weapon drop!
              s.armor = Math.min(s.maxArmor, s.armor + 60);
              s.medkits = Math.min(5, s.medkits + 1);
              s.grenades = Math.min(5, s.grenades + 2);
              s.slots[0].reserve += WEAPONS[s.slots[0].weaponKey].isExplosive
                ? 3
                : WEAPONS[s.slots[0].weaponKey].mag * 3;
              l.collected = true;
              this.worldGroup.remove(l.bundle.group);

              // Pop a top-tier weapon right beside the opened Kontraband crate
              const rewardWpn = PREMIUM_WEAPONS[Math.floor(Math.random() * PREMIUM_WEAPONS.length)];
              const wBundle = createLootMesh('weapon', rewardWpn);
              const wx = l.x + 1.1;
              const wz = l.z + 0.8;
              wBundle.group.position.set(wx, 0, wz);
              this.worldGroup.add(wBundle.group);
              this.loots.push({
                id: ++this.lootSeq,
                x: wx,
                z: wz,
                type: 'weapon',
                weaponKey: rewardWpn,
                phase: 0,
                collected: false,
                bundle: wBundle,
              });

              this.spawnShockRing(l.x, l.z, 5.5, '#f59e0b');
              for (let k = 0; k < 14; k++) {
                const a = Math.random() * Math.PI * 2;
                this.spawnParticle(l.x, 0.8, l.z, Math.cos(a) * 4.5, 3.2, Math.sin(a) * 4.5, 0.45, 1.0, '#fbbf24', 2);
              }
              if (s.isPlayer) {
                this.audio.playPickup(true, true);
                this.showToast(`KONTRABAND! +60 VESTA, +2 GRANÁTY & ${WEAPONS[rewardWpn].name}`);
              }
            } else {
              let taken = false;
              if (l.type === 'medkit' && s.medkits < 5) {
                s.medkits++;
                taken = true;
                if (s.isPlayer) this.showToast('+1 LÉKÁRNA TY VOLE');
              } else if (l.type === 'armor' && s.armor < s.maxArmor) {
                s.armor = Math.min(s.maxArmor, s.armor + 45);
                taken = true;
                if (s.isPlayer) this.showToast('+45 VESTA DO PIČI');
              } else if (l.type === 'ammo') {
                s.slots[0].reserve += WEAPONS[s.slots[0].weaponKey].isExplosive ? 2 : WEAPONS[s.slots[0].weaponKey].mag * 2;
                s.slots[1].reserve += WEAPONS[s.slots[1].weaponKey].mag;
                taken = true;
                if (s.isPlayer) this.showToast('+BEDNA NÁBOJŮ PIČO');
              } else if (l.type === 'grenade' && s.grenades < 5) {
                s.grenades++;
                taken = true;
                if (s.isPlayer) this.showToast('+1 GRANÁT DO HÁJE');
              } else if (l.type === 'stim') {
                s.hp = Math.min(s.maxHp, s.hp + 22);
                s.stimTimer = 6.0;
                s.abilityCd = Math.max(0, s.abilityCd - 5.0);
                taken = true;
                for (let k = 0; k < 8; k++) {
                  const a = Math.random() * Math.PI * 2;
                  this.spawnParticle(s.x, 0.9, s.z, Math.cos(a) * 3, 2.5, Math.sin(a) * 3, 0.38, 0.85, '#a3e635', -1);
                }
                if (s.isPlayer) this.showToast('ENERGEŤÁK! +22 HP, RYCHLOST & -5s CD');
              } else if (l.type === 'overcharge') {
                s.abilityCd = 0;
                s.armor = Math.min(s.maxArmor, s.armor + 30);
                taken = true;
                this.spawnShockRing(s.x, s.z, 3.8, '#22d3ee');
                if (s.isPlayer) this.showToast('TURBO BATERKA! SCHOPNOST NABITÁ + 30 VESTY');
              } else if (l.type === 'silencer') {
                s.stealthTimer = 18.0;
                taken = true;
                this.spawnShockRing(s.x, s.z, 3.5, '#c084fc');
                if (s.isPlayer) this.showToast('TLUMIČ (18s) — TICHÉ KROKY & PŘEPAD!');
              }
              if (taken) {
                l.collected = true;
                this.worldGroup.remove(l.bundle.group);
                if (s.isPlayer) this.audio.playPickup(l.type === 'stim' || l.type === 'overcharge' || l.type === 'silencer', l.type === 'armor');
              }
            }
          }
        }
      }

      this.syncSoldierRigPose(s, dt);
    }

    // 4. Bullets & Rockets
    for (let i = 0; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      if (!b.active) {
        _mat4.makeScale(0, 0, 0);
        this.tracerInst.setMatrixAt(i, _mat4);
        continue;
      }

      b.prevX = b.x;
      b.prevY = b.y;
      b.prevZ = b.z;
      const grav = b.isMolotov ? 14 : b.isFlame ? 1.6 : b.isRocket ? 3.2 : 9.81;
      const drag = b.isFlame ? 2.4 : b.isRocket ? 0.12 : b.isMolotov ? 0.35 : 0.045;
      const dampVel = Math.exp(-drag * dt);
      b.vx *= dampVel;
      b.vz *= dampVel;
      b.vy = b.vy * dampVel - grav * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.angle = Math.atan2(b.vz, b.vx);
      b.elev = Math.atan2(b.vy, Math.hypot(b.vx, b.vz));
      b.life -= dt;

      if (b.isRocket) {
        this.spawnParticle(b.x, b.y, b.z, -b.vx * 0.08, 0.5, -b.vz * 0.08, 0.25, 1.15, '#ffae42', -1.5);
      } else if (b.isFlame && Math.random() < dt * 20) {
        this.spawnParticle(b.x, b.y, b.z, b.vx * 0.15, 0.8, b.vz * 0.15, 0.24, 1.05, '#ff762f', -1.2);
      }

      let remove =
        b.life <= 0 ||
        b.y < (b.isMolotov ? 0.12 : 0.04) ||
        b.y > 220 ||
        Math.abs(b.x) > this.halfWorld + 12 ||
        Math.abs(b.z) > this.halfWorld + 12;
      let rocketDetonate = b.isRocket && remove;
      if (remove && b.y < 0.2 && !b.isMolotov && !b.isFlame) {
        b.y = 0.08;
        for (let k = 0; k < 3; k++) {
          this.spawnParticle(b.x, 0.1, b.z, (Math.random() - 0.5) * 2, 1.2, (Math.random() - 0.5) * 2, 0.28, 0.7, '#c4b49a', 6);
        }
      }
      const owner = this.soldiers.find((u) => u.id === b.ownerId) ?? null;

      if (!remove) {
        const hit = raycastObstaclesFlight(b.prevX, b.prevZ, b.prevY, b.x, b.z, b.y, this.obstacles);
        // Height-aware: bullets clear cover shorter than the flight height, including broken chunks.
        if (hit) {
          remove = true;
          b.x = hit.x;
          b.z = hit.z;
          b.y = hit.y;
          if (b.isRocket) {
            rocketDetonate = true;
          } else {
            const dCam = dist2D(hit.x, hit.z, this.camFocusX, this.camFocusZ);
            this.audio.playRicochet(dCam);
            for (let k = 0; k < 6; k++) {
              const a = Math.atan2(hit.nz, hit.nx) + (Math.random() - 0.5) * 1.4;
              const sp = 5 + Math.random() * 9;
              this.spawnParticle(hit.x, b.y, hit.z, Math.cos(a) * sp, 1.5 + Math.random() * 3.5, Math.sin(a) * sp, 0.22, 0.85, '#ffe082', 12);
            }
            const chipMult = hit.obs.type === 'crate' ? 1.1 : hit.obs.type === 'barrier' ? 0.72 : 0.32;
            const traveled = Math.hypot(b.x - b.originX, b.y - b.originY, b.z - b.originZ);
            const falloff = ballisticDamageScale(traveled, b.effectiveRange, b.steepFalloff);
            this.damageObstacle(hit.obs, b.dmg * falloff * b.structDmgMult * chipMult, hit.x, hit.z, owner, false, hit.y);
          }
        }
      }

      if (!remove) {
        for (const s of this.soldiers) {
          if (!s.alive || s.teamId === b.teamId) continue;
          const swept = bulletSegmentHitsSoldierCapsule(
            b.prevX,
            b.prevY,
            b.prevZ,
            b.x,
            b.y,
            b.z,
            s.x,
            s.z,
            s.radius,
            b.isFlame ? 0.16 : 0.08,
            s.y,
          );
          if (swept) {
            b.x = swept.x;
            b.y = swept.y;
            b.z = swept.z;
            remove = true;
            if (b.isRocket) {
              rocketDetonate = true;
            } else {
              s.knockVx += Math.cos(b.angle) * b.knock;
              s.knockVz += Math.sin(b.angle) * b.knock;
              const hpBefore = s.hp;
              const bleedBefore = s.bleedHp;
              const traveled = Math.hypot(b.x - b.originX, b.y - b.originY, b.z - b.originZ);
              const falloff = ballisticDamageScale(traveled, b.effectiveRange, b.steepFalloff);
              this.damageSoldier(s, b.dmg * falloff, owner, b.weaponName, owner?.x ?? b.prevX, owner?.z ?? b.prevZ, b.pierceArmor);
              if (!b.isFlame && (s.hp < hpBefore || s.bleedHp < bleedBefore)) {
                this.sprayBlood(b.x, b.y, b.z, b.angle, Math.ceil(clamp(b.dmg / 4, 2, 10)));
              } else if (!b.isFlame) {
                this.spawnParticle(b.x, b.y, b.z, -b.vx * 0.12, 1.8, -b.vz * 0.12, 0.18, 0.7, '#93c5fd', 10);
              }
            }
            break;
          }
        }
      }

      if (rocketDetonate) {
        this.explodeAt(b.x, b.z, b.blastRadius, b.dmg, owner, b.weaponName, true);
      }

      if (remove) {
        b.active = false;
        _mat4.makeScale(0, 0, 0);
        this.tracerInst.setMatrixAt(i, _mat4);
      } else {
        const spdNow = Math.hypot(b.vx, b.vy, b.vz);
        const streak = b.isRocket ? 1.8 : b.isFlame ? 0.5 : clamp(spdNow * 0.07, 2.4, 5.6);
        const back = streak * 0.42;
        const invSpd = spdNow > 0.001 ? 1 / spdNow : 0;
        _pos.set(b.x - b.vx * invSpd * back, b.y - b.vy * invSpd * back, b.z - b.vz * invSpd * back);
        // Tracer points along flight: yaw around Y, then pitch around local Z/X.
        _euler.set(0, -b.angle, b.elev);
        _quat.setFromEuler(_euler);
        const distCam = this.player
          ? Math.hypot(b.x - this.player.x, b.y - (this.player.y + 1.45), b.z - this.player.z)
          : 8;
        const thick = b.isRocket ? 1.8 : b.isFlame ? 2.4 : clamp(1.7 + distCam * 0.07, 1.7, 4.4);
        _scale.set(streak, thick, thick);
        _mat4.compose(_pos, _quat, _scale);
        this.tracerInst.setMatrixAt(i, _mat4);
        this.tracerInst.setColorAt(i, _color.set(b.isRocket || b.isFlame ? b.colorHex : '#fff6d8'));
      }
    }
    this.tracerInst.instanceMatrix.needsUpdate = true;
    if (this.tracerInst.instanceColor) this.tracerInst.instanceColor.needsUpdate = true;

    // 5. Grenades — ballistic lob toward aim ring, sticky land, short post-bounce fuse
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      if (!g.grounded) {
        const nx = g.x + g.vx * dt;
        const nz = g.z + g.vz * dt;
        if (raycastObstaclesXZ(g.x, g.z, nx, nz, this.obstacles, true)) {
          g.vx *= -0.35;
          g.vz *= -0.35;
        } else {
          g.x = nx;
          g.z = nz;
        }
        g.vy -= 18 * dt;
        g.y += g.vy * dt;
        if (g.y <= 0.22) {
          g.y = 0.22;
          g.grounded = true;
          g.vx = 0;
          g.vy = 0;
          g.vz = 0;
          g.x = g.targetX;
          g.z = g.targetZ;
          g.fuse = Math.min(g.fuse, 0.22);
        }
      }
      g.mesh.position.set(g.x, g.y, g.z);
      g.mesh.rotation.x += dt * (g.grounded ? 2 : 9);
      // Keep telegraph on the intended impact point so the lob reads clearly.
      g.ringMesh.position.set(g.targetX, 0.07, g.targetZ);
      const pulse = 1 + Math.sin(this.elapsedTime * 14) * 0.08;
      g.ringMesh.scale.setScalar(pulse);
      (g.ringMesh.material as THREE.MeshBasicMaterial).opacity = g.grounded
        ? 0.85
        : 0.4 + (1 - clamp(g.fuse / 1.4, 0, 1)) * 0.4;

      if (g.fuse <= 0) {
        const owner = this.soldiers.find((u) => u.id === g.ownerId) ?? null;
        this.explodeAt(g.x, g.z, 7.8, 96, owner, 'GRANÁT DO PIČI', false);
        this.fxGroup.remove(g.mesh, g.ringMesh);
        this.grenades.splice(i, 1);
      }
    }

    // 6. Fires, Loot bob, Particles, Debris, Ripples, Rain
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      f.life -= dt;
      const flk = 0.88 + Math.sin(this.elapsedTime * 18 + f.x) * 0.12;
      f.mesh.scale.setScalar(flk * clamp(f.life / 1.5, 0, 1));
      if (Math.random() < 0.5) {
        const a = Math.random() * Math.PI * 2;
        const rr = Math.random() * f.r * 0.7;
        this.spawnParticle(f.x + Math.cos(a) * rr, 0.2, f.z + Math.sin(a) * rr, (Math.random() - 0.5) * 1.4, 2.5 + Math.random() * 2.5, (Math.random() - 0.5) * 1.4, 0.42, 1.1, Math.random() > 0.4 ? '#ff9f43' : '#ef4444', -1.2);
      }
      if (f.life <= 0) {
        this.fxGroup.remove(f.mesh);
        this.fires.splice(i, 1);
      }
    }

    if (this.phase === 'playing') {
      const remaining = this.nextSupplyDropSec - (this.elapsedTime - this.matchStartTime);
      if (!this.incomingSupply && remaining <= 12) {
        const angle = Math.random() * Math.PI * 2;
        const radius = this.zone.r * (0.15 + Math.random() * 0.4);
        const spot = this.findFreeSpotNear(
          this.zone.x + Math.cos(angle) * radius,
          this.zone.z + Math.sin(angle) * radius,
          Math.min(6, this.zone.r * 0.25),
        );
        const marker = new THREE.Mesh(
          new THREE.RingGeometry(2.35, 2.65, 36),
          new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, depthWrite: false }),
        );
        marker.rotation.x = -Math.PI / 2;
        marker.position.set(spot.x, 0.12, spot.z);
        this.fxGroup.add(marker);
        this.incomingSupply = { ...spot, marker };
        this.showToast('ZÁSILKA NA CESTĚ — MÍSTO DOPADU JE NA RADARU');
      }

      const drop = this.incomingSupply;
      if (drop) drop.marker.material.opacity = 0.65 + Math.sin(this.elapsedTime * 5) * 0.25;
      if (drop && remaining <= 3) {
        if (!drop.bundle) {
          drop.bundle = createLootMesh('supply');
          this.worldGroup.add(drop.bundle.group);
        }
        drop.bundle.group.position.set(drop.x, Math.max(0, remaining) * 7, drop.z);
        if (remaining <= 0) {
          this.loots.push({
            id: ++this.lootSeq,
            x: drop.x,
            z: drop.z,
            type: 'supply',
            phase: 0,
            collected: false,
            bundle: drop.bundle,
          });
          this.clearIncomingSupply();
          this.nextSupplyDropSec = this.elapsedTime - this.matchStartTime + 34;
          this.spawnShockRing(drop.x, drop.z, 9.0, '#f59e0b');
          this.showToast('ZÁSILKA DOPADLA — KONTRABAND JE NA ZEMI!');
        }
      }
    }

    for (const l of this.loots) {
      if (l.collected) continue;
      // Hide loot unless the player has line of sight (and, at night, is within their lit vision).
      l.bundle.group.visible = this.isLootVisibleToPlayer(l);
      if (!l.bundle.group.visible) continue;
      l.phase += dt * 3.0;
      const bob = Math.sin(l.phase) * 0.14;
      l.bundle.iconGroup.position.y = 0.65 + bob;
      l.bundle.iconGroup.rotation.y += dt * 1.4;
      // Label is a Sprite (camera-facing) — bob with the loot, never spin with the icon.
      l.bundle.label.position.y = 1.55 + bob;
      // FPS puts the camera close to loot, so keep world labels from covering the view.
      const labelDist = this.player ? dist2D(l.x, l.z, this.player.x, this.player.z) : 8;
      const labelScale = clamp(0.28 + labelDist * 0.045, 0.48, 1.15);
      l.bundle.label.scale.set(labelScale, labelScale * 0.25, 1);
      const labelMat = l.bundle.label.material as THREE.SpriteMaterial;
      labelMat.opacity = l === this.nearbyPickup ? 1 : 0.92;
    }

    // Visual damage readability on destructible cover: emit occasional smoke/sparks below 45% HP
    for (const o of this.obstacles) {
      if (o.destroyed || !o.destructible || o.hp > o.maxHp * 0.45) continue;
      if (Math.random() < dt * 2.2 && distSq2D(o.x, o.z, this.camFocusX, this.camFocusZ) < 28 * 28) {
        this.spawnParticle(
          o.x + (Math.random() - 0.5) * o.w * 0.6,
          o.h * 0.65,
          o.z + (Math.random() - 0.5) * o.d * 0.6,
          (Math.random() - 0.5) * 0.7,
          1.4 + Math.random() * 1.2,
          (Math.random() - 0.5) * 0.7,
          0.55,
          1.2,
          o.hp < o.maxHp * 0.22 ? '#fb923c' : '#94a3b8',
          -0.6,
        );
      }
    }

    this.updateRainAndAmbient(dt);
  }

  private findAutoAimTarget(
    s: SoldierEntity,
    aimAngle: number,
    halfCone: number,
    range: number,
  ): number | null {
    let bestAngle: number | null = null;
    let bestScore = Infinity;
    for (const e of this.soldiers) {
      if (!e.alive || e.teamId === s.teamId) continue;
      const d = dist2D(s.x, s.z, e.x, e.z);
      if (d > range) continue;
      const ang = Math.atan2(e.z - s.z, e.x - s.x);
      const diff = Math.abs(normalizeAngle(ang - aimAngle));
      if (diff <= halfCone && hasLineOfSightXZ(s.x, s.z, e.x, e.z, this.obstacles, false)) {
        const score = d + diff * 12;
        if (score < bestScore) {
          bestScore = score;
          bestAngle = ang;
        }
      }
    }
    return bestAngle;
  }

  private syncSoldierRigPose(s: SoldierEntity, dt: number): void {
    const rig = s.rig;
    rig.root.position.set(s.x, s.y, s.z);

    // Early-out visibility culling for 60 FPS: skip skinning/animation updates on enemies hidden in darkness
    if (!s.isPlayer && s.teamId !== 0 && this.player && this.phase === 'playing') {
      if (this.player.alive) {
        rig.root.visible = this.isEnemyVisibleToPlayer(s);
      }
      if (!rig.root.visible) {
        rig.hpBarGroup.visible = false;
        return;
      }
    } else {
      rig.root.visible = !(s.isPlayer && this.phase !== 'title');
    }
    // Quaternius bodyPivot already has +90° face-fix (+Z → +X); keep facing on the outer yaw only.
    const faceBase = rig.quaternius ? Math.PI / 2 : 0;
    if (rig.quaternius) {
      // Facing is applied on root so the model's built-in +90° offset stays intact.
      rig.root.rotation.y = -s.angle;
      rig.bodyPivot.rotation.y = faceBase;
    } else {
      rig.bodyPivot.rotation.y = -s.angle;
    }

    const speedMag = Math.hypot(s.vx, s.vz);
    if (rig.quaternius) {
      this.resetAimArms(rig);
      updateQuaterniusLocomotion(rig.quaternius, s.downed ? 0 : speedMag, dt);
    } else {
      const strideAmp = clamp(speedMag / 8, 0, 1) * (s.downed ? 0.25 : 0.65);
      const stride = Math.sin(s.walkDist * 2.4) * strideAmp;
      rig.leftLeg.rotation.z = stride;
      rig.rightLeg.rotation.z = -stride;
    }

    // Subtle body lean & recoil recovery
    if (s.downed) {
      rig.bodyPivot.rotation.z = damp(rig.bodyPivot.rotation.z, 1.08, 10, dt);
      rig.bodyPivot.position.y = damp(rig.bodyPivot.position.y, -0.35, 10, dt);
    } else if (!rig.quaternius) {
      rig.bodyPivot.rotation.z = damp(rig.bodyPivot.rotation.z, -clamp(speedMag / 45, 0, 0.16), 12, dt);
      rig.bodyPivot.position.y = Math.abs(Math.sin(s.walkDist * 2.4)) * 0.06 * clamp(speedMag / 8, 0, 1);
    }

    const activeWeapon = s.slots[s.activeSlot].weaponKey;
    const raised = !s.downed && !s.reloading && s.weaponRaiseTimer > 0;
    s.weaponLift = damp(s.weaponLift, raised ? 1 : 0, raised ? 22 : 9, dt);
    this.poseSoldierWeapon(s, s.weaponRaiseTimer > 0 && !s.isPlayer ? s.shotYaw : s.angle);
    rig.muzzleFlash.visible = s.muzzleTimer > 0 && !s.downed && activeWeapon !== 'molotov' && activeWeapon !== 'fists';
    if (rig.muzzleFlash.visible) {
      rig.muzzleFlash.rotation.x = Math.random() * Math.PI * 2;
      rig.muzzleFlash.scale.setScalar(0.85 + Math.random() * 0.45);
    }

    // Hit flash feedback
    if (s.hitFlash > 0) {
      rig.torsoMat.emissive.setHex(0xef4444);
      rig.torsoMat.emissiveIntensity = 0.9;
    } else {
      rig.torsoMat.emissive.setHex(0x000000);
      rig.torsoMat.emissiveIntensity = 0;
    }

    // Ability VFX: More shield dome / Dojezd pulse / Kotel ring
    const showAbilityFx =
      s.abilityTimer > 0 && (isShieldClass(s.classKey) || s.classKey === 'tank' || s.classKey === 'sniper');
    rig.shieldDome.visible = showAbilityFx;
    if (rig.shieldDome.visible) {
      const spin = s.classKey === 'tank' ? 4.2 : s.classKey === 'sniper' ? 2.6 : 1.8;
      rig.shieldDome.rotation.y += dt * spin;
      rig.shieldDome.scale.setScalar(1 + Math.sin(this.elapsedTime * (s.classKey === 'tank' ? 20 : 10)) * 0.05);
    }

    // Downed / Revive rings
    rig.downedRing.visible = s.downed;
    rig.reviveRing.visible = s.downed && s.reviveProgress > 0;
    if (rig.reviveRing.visible) {
      rig.reviveRing.scale.setScalar(0.6 + s.reviveProgress * 0.55);
    }

    // Wallhack UAV removed — hide scan ring
    rig.uavRing.visible = false;

    if (!s.isPlayer && s.teamId !== 0 && this.player && this.phase === 'playing') {
      if (this.player.alive) {
        rig.root.visible = this.isEnemyVisibleToPlayer(s);
      }
    } else {
      rig.root.visible = !(s.isPlayer && this.phase !== 'title');
    }

    // Floating HP bar billboard (parent may be inside the spinning arena)
    if (this.phase === 'playing' && !s.isPlayer && rig.root.visible) {
      rig.hpBarGroup.visible = true;
      const barParent = rig.hpBarGroup.parent;
      if (barParent) {
        barParent.updateWorldMatrix(true, false);
        barParent.getWorldQuaternion(_invParentQuat);
        _invParentQuat.invert();
        rig.hpBarGroup.quaternion.copy(_invParentQuat).multiply(this.camera.quaternion);
      }
      const pct = clamp(s.downed ? s.bleedHp / 100 : s.hp / s.maxHp, 0.01, 1);
      rig.hpBarFill.scale.x = pct;
      rig.hpBarFill.position.x = -(1 - pct) * 0.59;
      const hasArmor = !s.downed && s.maxArmor > 0 && s.armor > 0.5;
      rig.armorBarBg.visible = hasArmor;
      rig.armorBarFill.visible = hasArmor;
      if (hasArmor) {
        const armorPct = clamp(s.armor / s.maxArmor, 0.02, 1);
        rig.armorBarFill.scale.x = armorPct;
        rig.armorBarFill.position.x = -(1 - armorPct) * 0.59;
      }
    } else {
      rig.hpBarGroup.visible = false;
    }
  }

  private updateRainAndAmbient(dt: number): void {
    // Particles pool
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) {
        _mat4.makeScale(0, 0, 0);
        this.particleInst.setMatrixAt(i, _mat4);
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleInst.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.06) {
        p.y = 0.06;
        p.vy *= -0.35;
        p.vx *= 0.6;
        p.vz *= 0.6;
      }
      const s = p.size * (p.life / p.maxLife);
      _pos.set(p.x, p.y, p.z);
      _quat.identity();
      _scale.set(s, s, s);
      _mat4.compose(_pos, _quat, _scale);
      this.particleInst.setMatrixAt(i, _mat4);
      this.particleInst.setColorAt(i, p.color);
    }
    this.particleInst.instanceMatrix.needsUpdate = true;
    if (this.particleInst.instanceColor) this.particleInst.instanceColor.needsUpdate = true;

    // 3D Physics Debris pool
    for (let i = 0; i < this.MAX_DEBRIS; i++) {
      const d = this.debrisList[i];
      if (!d.active) {
        _mat4.makeScale(0, 0, 0);
        this.debrisInst.setMatrixAt(i, _mat4);
        continue;
      }
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        _mat4.makeScale(0, 0, 0);
        this.debrisInst.setMatrixAt(i, _mat4);
        continue;
      }
      d.vy -= 18 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      // Slight air drag so chunks arc instead of flying perfectly straight.
      d.vx *= Math.pow(0.92, dt);
      d.vz *= Math.pow(0.92, dt);
      if (d.y < d.sy * 0.5) {
        d.y = d.sy * 0.5;
        if (d.vy < -0.65) {
          d.vy *= -0.30;
          d.vx *= 0.56;
          d.vz *= 0.56;
        } else {
          d.vy = 0;
          d.vx *= 0.82;
          d.vz *= 0.82;
        }
        d.vrx *= 0.45;
        d.vry *= 0.45;
        d.vrz *= 0.45;
      }
      d.rx += d.vrx * dt;
      d.ry += d.vry * dt;
      d.rz += d.vrz * dt;

      const fade = clamp(d.life, 0, 1);
      _pos.set(d.x, d.y, d.z);
      _euler.set(d.rx, d.ry, d.rz);
      _quat.setFromEuler(_euler);
      _scale.set(d.sx * fade, d.sy * fade, d.sz * fade);
      _mat4.compose(_pos, _quat, _scale);
      this.debrisInst.setMatrixAt(i, _mat4);
      this.debrisInst.setColorAt(i, d.color);
    }
    this.debrisInst.instanceMatrix.needsUpdate = true;
    if (this.debrisInst.instanceColor) this.debrisInst.instanceColor.needsUpdate = true;

    // Pooled dust/smoke clouds expand, drift and fade
    for (const dust of this.dustClouds) {
      if (!dust.active) continue;
      dust.life -= dt;
      if (dust.life <= 0) {
        dust.active = false;
        dust.sprite.visible = false;
        continue;
      }
      const t = 1 - dust.life / dust.maxLife;
      dust.sprite.position.x += dust.vx * dt;
      dust.sprite.position.y += dust.vy * dt;
      dust.sprite.position.z += dust.vz * dt;
      dust.vx *= Math.pow(0.32, dt);
      dust.vz *= Math.pow(0.32, dt);
      dust.vy += 0.22 * dt;
      const mat = dust.sprite.material as THREE.SpriteMaterial;
      mat.opacity = dust.baseOpacity * Math.pow(1 - t, 1.25);
      mat.rotation += dust.spin * dt;
      dust.sprite.scale.setScalar(dust.startScale * (0.75 + t * dust.growth * 1.9));
    }

    // Sonar ripples pool
    for (const r of this.ripples) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      r.mat.uniforms.uProgress.value = prog;
      r.mesh.scale.setScalar(lerp(0.8, r.maxR * 2, prog));
    }

    // Out-of-sight directional enemy bootprint tracks — glow stronger when swept by your light
    const trackVis = this.getPlayerVisionParams();
    const plForTracks = this.player;
    for (const tr of this.enemyTracks) {
      if (!tr.active) continue;
      tr.life -= dt;
      if (tr.life <= 0) {
        tr.active = false;
        tr.mesh.visible = false;
        continue;
      }
      const age = clamp(tr.life / tr.maxLife, 0, 1);
      // Hold bright, then soft fade (easier to read a short trail)
      const ageFade = age > 0.55 ? 1 : Math.pow(age / 0.55, 0.85);
      let litBoost = 0.42;
      if (plForTracks && plForTracks.alive && trackVis && this.selectedTimeOfDay === 'night') {
        litBoost =
          0.28 +
          0.72 *
            darknessLightFactor({
              ox: plForTracks.x,
              oz: plForTracks.z,
              aimAngle: plForTracks.angle,
              tx: tr.x,
              tz: tr.z,
              nearRadius: trackVis.nearRadius,
              coneRange: trackVis.visRange,
              halfConeAngle: trackVis.halfCone,
            });
      }
      tr.mat.opacity = ageFade * litBoost;
      tr.mat.color.setHex(litBoost > 0.72 ? 0xff9a5c : 0xff6a42);
    }

    // Shockwave rings
    for (const sr of this.shockRings) {
      if (!sr.active) continue;
      sr.life -= dt;
      if (sr.life <= 0) {
        sr.active = false;
        sr.mesh.visible = false;
        continue;
      }
      const prog = 1 - sr.life / sr.maxLife;
      sr.mesh.scale.setScalar(lerp(0.6, sr.maxR, prog));
      (sr.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.9;
    }

    // Dynamic lights decay
    this.muzzleLight.intensity = damp(this.muzzleLight.intensity, 0, 26, dt);
    this.blastLightIntensity = damp(this.blastLightIntensity, 0, 12, dt);
    this.blastLight.intensity = this.blastLightIntensity;
  }

  private updateStormLightning(dt: number): void {
    if (Math.random() < 0.34 && this.lightningBolts.length < 8) {
      const ang = Math.random() * Math.PI * 2;
      const sx = this.zone.x + Math.cos(ang) * this.zone.r;
      const sz = this.zone.z + Math.sin(ang) * this.zone.r;
      if (dist2D(sx, sz, this.camFocusX, this.camFocusZ) < 52) {
        const pts: THREE.Vector3[] = [new THREE.Vector3(sx, 0.25, sz)];
        let px = sx;
        let py = 0.25;
        let pz = sz;
        for (let k = 0; k < 6; k++) {
          const tang = ang + (Math.random() > 0.5 ? 1.4 : -1.4);
          px += Math.cos(tang) * (1.2 + Math.random() * 1.8) + (Math.random() - 0.5) * 1.1;
          py += 0.6 + Math.random() * 1.3;
          pz += Math.sin(tang) * (1.2 + Math.random() * 1.8) + (Math.random() - 0.5) * 1.1;
          pts.push(new THREE.Vector3(px, py, pz));
        }
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineBasicMaterial({
          color: 0xff9e7d,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const line = new THREE.Line(geo, mat);
        this.fxGroup.add(line);
        this.lightningBolts.push({ life: 0.16, maxLife: 0.16, line });
      }
    }

    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      const bolt = this.lightningBolts[i];
      bolt.life -= dt;
      (bolt.line.material as THREE.LineBasicMaterial).opacity = clamp(bolt.life / bolt.maxLife, 0, 1);
      if (bolt.life <= 0) {
        this.fxGroup.remove(bolt.line);
        bolt.line.geometry.dispose();
        (bolt.line.material as THREE.Material).dispose();
        this.lightningBolts.splice(i, 1);
      }
    }
  }

  /** Spin the arena under a fixed +Z camera so facing lands on screen-up (-Z). */
  private applyTouchArenaLock(p: { x: number; z: number; angle: number }): void {
    const pose = arenaPivotForPlayer(p.x, p.z, p.angle);
    this.arenaPivot.rotation.y = pose.yaw;
    this.arenaPivot.position.set(pose.x, 0, pose.z);
    this.arenaPivot.updateMatrix();
    this.touchViewLocked = true;
  }

  private clearArenaLock(): void {
    this.arenaPivot.rotation.y = 0;
    this.arenaPivot.position.set(0, 0, 0);
    this.arenaPivot.updateMatrix();
    this.touchViewLocked = false;
  }

  /** Ground shader reads world XZ; arena children are stored in sim XZ. */
  private simXZToWorld(x: number, z: number, out: THREE.Vector2): void {
    const spun = yawRotateXZ(x, z, this.arenaPivot.rotation.y);
    out.set(spun.x + this.arenaPivot.position.x, spun.z + this.arenaPivot.position.z);
  }

  /**
   * Force the player mesh so its gun (+X) matches the camera's screen-up
   * this frame. Facing is not left as an independent world yaw.
   */
  private lockPlayerVisualToScreenUp(): void {
    const p = this.player;
    if (!p || !this.touchViewLocked) return;
    this.camera.updateMatrixWorld(true);
    this.camera.getWorldDirection(_camForward);
    _camForward.y = 0;
    if (_camForward.lengthSq() < 1e-8) _camForward.set(0, 0, -1);
    else _camForward.normalize();

    const parent = p.rig.bodyPivot.parent;
    if (!parent) return;
    parent.updateWorldMatrix(true, false);
    parent.getWorldQuaternion(_invParentQuat);
    _invParentQuat.invert();
    _vFacing.copy(_camForward).applyQuaternion(_invParentQuat);
    const yaw = Math.atan2(-_vFacing.z, _vFacing.x);
    if (p.rig.quaternius) {
      p.rig.root.rotation.y = yaw;
      p.rig.bodyPivot.rotation.y = Math.PI / 2;
    } else {
      p.rig.bodyPivot.rotation.y = yaw;
    }
  }

  /** Title keeps the camera on the lobby stage; matches parent it to the world so the viewmodel draws. */
  private syncCameraParent(): void {
    const host = this.phase === 'title' ? this.titleStage : this.scene;
    if (this.camera.parent !== host) host.add(this.camera);
  }

  private updateVisualShadersAndCamera(dt: number): void {
    this.syncCameraParent();
    if (this.phase !== 'title') {
      this.titleAnchor.visible = false;
      this.titleWeaponAnchor.visible = false;
    }
    const p = this.player;
    // Never glue the player to screen-up — character must visibly yaw with aim.
    // Follow-cam + mesh rotation from `s.angle` handles both touch and desktop.
    this.clearArenaLock();

    const isDay = this.selectedTimeOfDay === 'day';
    const isPlayingNight = this.phase !== 'title' && !isDay;
    const isPlayingDay = this.phase !== 'title' && isDay;
    const isLobby = this.phase === 'title';
    const isLobbyDay = isLobby && isDay;
    const isLobbyNight = isLobby && !isDay;
    // Disable global IBL in night match so ONLY player aura & flashlight illuminate; keep IBL in daytime match & lobby
    const desiredEnv = this.desiredEnvironment(isPlayingDay || isLobby || this.isDropping());
    if (this.scene.environment !== desiredEnv) {
      this.scene.environment = desiredEnv;
    }
    if (this.titleStage.environment !== desiredEnv) {
      this.titleStage.environment = desiredEnv;
    }

    // Sky & fog color/density: bright daylight in day match, moody night in night lobby, pitch-dark in night match
    const dropNight = this.isDropping() && this.phase !== 'title' && !isDay;
      const targetSkyHex = isPlayingDay
      ? 0x8d969c
      : isLobbyDay
        ? 0x63839c
        : isLobbyNight || dropNight
          ? 0x142030
          : 0x020509;
    this.tmpSkyColor.setHex(targetSkyHex);
    this.skyDome?.setMood(isPlayingDay || isLobbyDay, isLobby || dropNight);
    this.skyDome?.follow(this.camera);
    this.postFx?.setQuality(this.qualityLevel, this.phase !== 'title');
    const skyLerp = 1 - Math.exp(-5 * dt);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(this.tmpSkyColor, skyLerp);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.lerp(this.tmpSkyColor, skyLerp);
      const wideMap = this.selectedMap === 'svinov' || this.selectedMap === 'dov';
      const targetFogDensity = isPlayingDay
        ? wideMap
          ? 0.0026
          : 0.0092
        : isLobbyDay
          ? wideMap
            ? 0.0032
            : 0.005
          : isLobbyNight || dropNight
            ? wideMap
              ? 0.0048
              : 0.0075
            : wideMap
              ? 0.012
              : 0.024;
      const dropFog = this.isDropping() ? 0.42 : 1;
      this.scene.fog.density = damp(this.scene.fog.density, targetFogDensity * this.qualityFogScale() * dropFog, 5, dt);
    }

    // Atmosphere lighting balance: full daylight in day match, day/night lobby preview, pitch-dark in night match
    this.hemiLight.color.setHex(isPlayingDay || isLobbyDay ? 0xcce4ff : isLobbyNight ? 0x6e95c4 : 0x4a6f9c);
    this.hemiLight.groundColor.setHex(isPlayingDay || isLobbyDay ? 0x485460 : isLobbyNight ? 0x1a2634 : 0x060a10);
    this.keyLight.color.setHex(isPlayingDay || isLobbyDay ? 0xfff3dd : 0x9bc0ea);
    this.rimLight.color.setHex(isPlayingDay || isLobbyDay ? 0x9ec5e8 : 0x5c8dc4);

    const dropLit = this.isDropping() && this.phase !== 'title';
    const targetHemi = isPlayingDay ? 0.72 : isLobbyDay ? 0.78 : isLobbyNight ? 0.44 : dropLit ? 0.34 : 0.045;
    const targetKey = isPlayingDay ? 1.22 : isLobbyDay ? 1.28 : isLobbyNight ? 0.68 : dropLit ? 0.42 : 0.065;
    const targetRim = isPlayingDay ? 0.28 : isLobbyDay ? 0.32 : isLobbyNight ? 0.30 : dropLit ? 0.16 : 0.04;
    this.hemiLight.intensity = damp(this.hemiLight.intensity, targetHemi, 5, dt);
    this.keyLight.intensity = damp(this.keyLight.intensity, targetKey, 5, dt);
    this.rimLight.intensity = damp(this.rimLight.intensity, targetRim, 5, dt);

    // Update GLSL shader uniforms: full darkness at night, zero fog-of-war in day match & daytime lobby
    this.wetGroundUniforms.uTime.value = this.elapsedTime;
    this.wetGroundUniforms.uCameraPos.value.copy(this.camera.position);
    this.simXZToWorld(this.zone.x, this.zone.z, this.wetGroundUniforms.uStormCenter.value);
    this.wetGroundUniforms.uStormRadius.value = this.zone.r;
    this.wetGroundUniforms.uDarknessStrength.value = damp(
      this.wetGroundUniforms.uDarknessStrength.value,
      isPlayingNight && !this.isDropping() ? 1.0 : 0.0,
      6,
      dt,
    );
    this.wetGroundUniforms.uUavActive.value = 0.0;
    this.wetGroundUniforms.uNearRadius.value = this.NEAR_VISION_RADIUS;
    this.wetGroundUniforms.uWetBoost.value = damp(
      this.wetGroundUniforms.uWetBoost.value,
      this.selectedMap === 'svinov' ? 1.35 : this.selectedMap === 'dov' ? 0.28 : 0.72,
      4,
      dt,
    );
    if (this.selectedMap === 'svinov') {
      this.groundMat.roughness = damp(this.groundMat.roughness, isPlayingDay || isLobbyDay ? 0.42 : 0.55, 4, dt);
      this.groundMat.metalness = damp(this.groundMat.metalness, 0.28, 4, dt);
    } else {
      this.groundMat.roughness = damp(
        this.groundMat.roughness,
        this.selectedMap === 'dov' ? 0.82 : isPlayingDay ? 0.66 : 0.74,
        4,
        dt,
      );
      this.groundMat.metalness = damp(this.groundMat.metalness, isPlayingDay ? 0.06 : 0.1, 4, dt);
    }
    this.stormWallMat.uniforms.uTime.value = this.elapsedTime;

    this.stormWallMesh.visible = !isLobby;
    this.nextZoneRing.visible = !isLobby;
    this.stormWallMesh.position.set(this.zone.x, 0, this.zone.z);
    this.stormWallMesh.scale.set(this.zone.r, 1, this.zone.r);

    this.nextZoneRing.position.set(this.zone.targetX, 0.04, this.zone.targetZ);
    this.nextZoneRing.scale.set(this.zone.targetR, 1, this.zone.targetR);

    if (p && p.alive && !p.downed) {
      const wDef = WEAPONS[p.slots[p.activeSlot].weaponKey];
      const vis = this.getPlayerVisionParams()!;
      const visRange = vis.visRange;
      const halfCone = vis.halfCone;

      // Fog-of-war & 360° raytracing uniforms (world XZ, arena spin included)
      this.simXZToWorld(p.x, p.z, this.wetGroundUniforms.uPlayerPos.value);
      const worldAimAngle = p.angle - this.arenaPivot.rotation.y;
      this.wetGroundUniforms.uAimDir.value.set(Math.cos(worldAimAngle), Math.sin(worldAimAngle));
      this.wetGroundUniforms.uNearRadius.value = vis.nearRadius;
      this.wetGroundUniforms.uBeamRange.value = visRange;
      this.wetGroundUniforms.uHalfCone.value = halfCone;

      // Real 3D weapon flashlight, 360° raytraced ground occlusion & close awareness glow (night mode)
      if (isPlayingDay) {
        this.flashlightSpot.visible = false;
        this.playerNearLight.visible = false;
        this.wetGroundUniforms.uBeamStrength.value = 0;
      } else {
        const rayTex = this.wetGroundUniforms.uRayDistTex.value;
        const rayRgba = rayTex.image.data as Uint8Array;
        fillRaytraced360DistancesXZ(
          p.x,
          p.z,
          p.angle,
          visRange,
          this.obstacles,
          this.ray360Distances,
          rayRgba,
          true,
        );
        rayTex.needsUpdate = true;

        this.wetGroundUniforms.uBeamStrength.value = isPlayingNight
          ? p.flashlightLevel === 3
            ? 1.32
            : p.flashlightLevel === 2
              ? 1.15
              : 1.0
          : 0.45;

        this.flashlightSpot.visible = true;
        this.flashlightSpot.angle = Math.min(Math.PI * 0.44, halfCone * 1.15);
        this.flashlightSpot.penumbra = 0.58;
        this.flashlightSpot.decay = 1.15;
        const wall = !this.renderer.shadowMap.enabled && raycastObstaclesXZ(
          p.x, p.z, p.x + Math.cos(p.angle) * visRange, p.z + Math.sin(p.angle) * visRange, this.obstacles, true,
        );
        const spotReach = wall && wall.obs.h > 0.9
          ? Math.min(visRange * 1.18, dist2D(p.x, p.z, wall.x, wall.z) + 1.8)
          : visRange * 1.18;
        this.flashlightSpot.distance = spotReach;
        this.flashlightSpot.shadow.camera.far = Math.max(24, visRange * 1.25);
        this.flashlightSpot.intensity = isPlayingNight ? FLASHLIGHTS[p.flashlightLevel].intensity : 45;
        const flashReach = visRange * 0.58;
        const flashElev = -this.camPitch;
        this.flashlightSpot.position.set(
          p.x + Math.cos(p.angle) * 0.28,
          p.y + (p.downed ? FPS_DOWNED_EYE : FPS_EYE_HEIGHT) - 0.08,
          p.z + Math.sin(p.angle) * 0.28,
        );
        this.flashlightSpot.target.position.set(
          p.x + Math.cos(p.angle) * Math.cos(flashElev) * flashReach,
          p.y + (p.downed ? FPS_DOWNED_EYE : FPS_EYE_HEIGHT) + Math.sin(flashElev) * flashReach,
          p.z + Math.sin(p.angle) * Math.cos(flashElev) * flashReach,
        );
        this.flashlightSpot.target.updateMatrixWorld();

        // Generous close-awareness fill around operator (raytraced on ground)
        this.playerNearLight.visible = true;
        this.playerNearLight.distance = vis.nearRadius * 2.15;
        this.playerNearLight.decay = 1.45;
        this.playerNearLight.intensity = isPlayingNight ? 8.5 : 5.0;
        this.playerNearLight.position.set(p.x, p.y + 2.55, p.z);
      }

      // Raytraced weapon range arc + center sightline + impact/target reticle
      if (this.phase === 'playing') {
        let ox = p.x;
        let oz = p.z;
        if (wDef.key !== 'fists') {
          p.rig.muzzleFlash.getWorldPosition(muzzlePoint);
          this.arenaPivot.worldToLocal(muzzlePoint);
          const muzzleBlock = raycastObstaclesXZ(p.x, p.z, muzzlePoint.x, muzzlePoint.z, this.obstacles, false);
          if (!muzzleBlock) {
            ox = muzzlePoint.x;
            oz = muzzlePoint.z;
          }
        }
        const arcHalf = clamp(wDef.coneAngle * 0.48, 0.20, 0.46);
        this.rangeArcHalfAngle = arcHalf;
        this.rangeArcOriginX = ox;
        this.rangeArcOriginZ = oz;
        fillRaytracedSectorDistancesXZ(
          ox,
          oz,
          p.angle,
          arcHalf,
          wDef.range,
          this.obstacles,
          this.rangeArcDistances,
          false,
        );

        // Check center aim ray against obstacles AND visible enemies within weapon range
        const aimDx = Math.cos(p.angle);
        const aimDz = Math.sin(p.angle);
        const centerIdx = this.RANGE_ARC_STEPS >> 1;
        const obsCenterDist = this.rangeArcDistances[centerIdx];
        let endDist = obsCenterDist;
        let enemyOnRay = false;
        const wallBlocked = obsCenterDist < wDef.range - 0.25;
        for (const e of this.soldiers) {
          if (!e.alive || e.teamId === p.teamId) continue;
          if (!this.isEnemyVisibleToPlayer(e)) continue;
          const ex = e.x - ox;
          const ez = e.z - oz;
          const proj = ex * aimDx + ez * aimDz;
          if (proj <= 0.4 || proj > obsCenterDist) continue;
          const perpSq = ex * ex + ez * ez - proj * proj;
          if (perpSq <= 0.68 * 0.68 && proj < endDist) {
            endDist = proj;
            enemyOnRay = true;
          }
        }

        // Update raytraced range ribbon vertices & vertex colors
        const arcPos = this.weaponRangeArc.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arcCol = this.weaponRangeArc.geometry.getAttribute('color') as THREE.BufferAttribute;
        const count = this.RANGE_ARC_STEPS + 1;
        const bandHalf = wDef.key === 'fists' ? 0.11 : 0.14;
        for (let i = 0; i < count; i++) {
          const frac = i / this.RANGE_ARC_STEPS;
          const a = p.angle - arcHalf + arcHalf * 2 * frac;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const r = clamp(this.rangeArcDistances[i], 0.4, wDef.range);
          const rIn = Math.max(0.25, r - bandHalf);
          const rOut = r + bandHalf;
          const vi = i * 2;
          arcPos.setXYZ(vi, ox + ca * rIn, 0.085, oz + sa * rIn);
          arcPos.setXYZ(vi + 1, ox + ca * rOut, 0.085, oz + sa * rOut);

          const tipFade = Math.pow(Math.sin(frac * Math.PI), 0.55);
          const segBlocked = r < wDef.range - 0.25;
          let cr: number;
          let cg: number;
          let cb: number;
          if (enemyOnRay) {
            cr = 1.0 * tipFade;
            cg = 0.44 * tipFade;
            cb = 0.52 * tipFade;
          } else if (segBlocked) {
            cr = 0.98 * tipFade;
            cg = 0.75 * tipFade;
            cb = 0.26 * tipFade;
          } else {
            cr = 0.40 * tipFade;
            cg = 0.91 * tipFade;
            cb = 0.98 * tipFade;
          }
          arcCol.setXYZ(vi, cr, cg, cb);
          arcCol.setXYZ(vi + 1, cr, cg, cb);
        }
        arcPos.needsUpdate = true;
        arcCol.needsUpdate = true;
        this.weaponRangeArc.visible = true;

        // Update center sightline & end-of-range marker (non-melee weapons)
        if (wDef.key !== 'fists' && endDist > 1.05) {
          const startD = 0.85;
          const px = -aimDz * 0.032;
          const pz = aimDx * 0.032;
          const sx = ox + aimDx * startD;
          const sz = oz + aimDz * startD;
          const ex = ox + aimDx * endDist;
          const ez = oz + aimDz * endDist;
          const linePos = this.weaponAimLine.geometry.getAttribute('position') as THREE.BufferAttribute;
          const lineCol = this.weaponAimLine.geometry.getAttribute('color') as THREE.BufferAttribute;
          linePos.setXYZ(0, sx - px, 0.085, sz - pz);
          linePos.setXYZ(1, sx + px, 0.085, sz + pz);
          linePos.setXYZ(2, ex - px, 0.085, ez - pz);
          linePos.setXYZ(3, ex + px, 0.085, ez + pz);

          const baseR = enemyOnRay ? 1.0 : wallBlocked ? 0.98 : 0.40;
          const baseG = enemyOnRay ? 0.42 : wallBlocked ? 0.74 : 0.91;
          const baseB = enemyOnRay ? 0.50 : wallBlocked ? 0.24 : 0.98;
          const nearA = enemyOnRay ? 0.28 : 0.14;
          const farA = enemyOnRay ? 0.92 : wallBlocked ? 0.58 : 0.48;
          lineCol.setXYZ(0, baseR * nearA, baseG * nearA, baseB * nearA);
          lineCol.setXYZ(1, baseR * nearA, baseG * nearA, baseB * nearA);
          lineCol.setXYZ(2, baseR * farA, baseG * farA, baseB * farA);
          lineCol.setXYZ(3, baseR * farA, baseG * farA, baseB * farA);
          linePos.needsUpdate = true;
          lineCol.needsUpdate = true;
          this.weaponAimLine.visible = true;

          this.weaponRangeMarker.position.set(ex, 0.09, ez);
          this.weaponRangeMarker.material.color.setHex(
            enemyOnRay ? 0xfb7185 : wallBlocked ? 0xfbbf24 : 0x67e8f9,
          );
          const markerScale = enemyOnRay ? 1.15 + Math.sin(this.elapsedTime * 14) * 0.16 : wallBlocked ? 0.85 : 1.0;
          this.weaponRangeMarker.scale.setScalar(markerScale);
          this.weaponRangeMarker.visible = true;
        } else {
          this.weaponAimLine.visible = false;
          this.weaponRangeMarker.visible = false;
        }
        // First-person aim is the HUD crosshair; keep the ground cone off the eye view.
        this.weaponRangeArc.visible = false;
        this.weaponAimLine.visible = false;
        this.weaponRangeMarker.visible = false;
      } else {
        this.weaponRangeArc.visible = false;
        this.weaponAimLine.visible = false;
        this.weaponRangeMarker.visible = false;
      }

      // Live grenade drag-to-aim (touch) or G-hold cursor-aim (desktop) 3D preview arc & landing ring
      if (this.grenadeAimState.active && p.grenades > 0) {
        let tx: number;
        let tz: number;
        let dist: number;
        if (this.grenadeAimState.useWorldTarget) {
          tx = this.grenadeAimState.worldX;
          tz = this.grenadeAimState.worldZ;
          dist = dist2D(p.x, p.z, tx, tz);
        } else {
          const sLen = Math.hypot(this.grenadeAimState.screenX, this.grenadeAimState.screenY);
          const worldDir =
            sLen >= 0.05
              ? this.screenDirToWorldXZ(this.grenadeAimState.screenX / sLen, this.grenadeAimState.screenY / sLen)
              : { x: Math.cos(p.angle), z: Math.sin(p.angle) };
          const wLen = Math.hypot(worldDir.x, worldDir.z) || 1;
          dist = 3.5 + this.grenadeAimState.power * 18.0;
          tx = p.x + (worldDir.x / wLen) * dist;
          tz = p.z + (worldDir.z / wLen) * dist;
        }

        this.grenadeAimRing.position.set(tx, 0.08, tz);
        const pulse = 1 + Math.sin(this.elapsedTime * 10) * 0.06;
        // Match blast telegraph scale (~7.8m radius feel via larger ring).
        this.grenadeAimRing.scale.setScalar(1.85 * pulse);
        this.grenadeAimRing.visible = true;

        const gPos = this.grenadeAimLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        const flight = clamp(0.55 + dist * 0.032, 0.7, 1.25);
        for (let i = 0; i <= 16; i++) {
          const t = i / 16;
          const gx = lerp(p.x, tx, t);
          const gz = lerp(p.z, tz, t);
          const gy = 1.15 * (1 - t) + 0.22 * t + Math.sin(t * Math.PI) * (1.4 + flight * 1.6);
          gPos.setXYZ(i, gx, gy, gz);
        }
        gPos.needsUpdate = true;
        this.grenadeAimLine.visible = true;
      } else {
        this.grenadeAimRing.visible = false;
        this.grenadeAimLine.visible = false;
      }
    } else {
      this.flashlightSpot.visible = false;
      this.wetGroundUniforms.uBeamStrength.value = 0;
      this.playerNearLight.visible = !!p && p.alive;
      if (p) {
        this.playerNearLight.intensity = this.phase === 'title' ? 6.4 : this.playerNearLight.intensity;
        this.playerNearLight.position.set(p.x, 2.0, p.z);
        this.simXZToWorld(p.x, p.z, this.wetGroundUniforms.uPlayerPos.value);
      }
      this.weaponRangeArc.visible = false;
      this.weaponAimLine.visible = false;
      this.weaponRangeMarker.visible = false;
      this.grenadeAimRing.visible = false;
      this.grenadeAimLine.visible = false;
    }

    // Camera choreography:
    // - Title: atmospheric orbit / map preview
    // - Match: first-person eye camera (yaw + pitch).
    const rect = this.mountEl.getBoundingClientRect();
    const aspect = Math.max(0.45, (rect.width || 1) / Math.max(1, rect.height || 1));
    const portraitPad = aspect < 1 ? clamp(1.32 / aspect, 1.0, 1.48) : 1.0;

    if (this.phase === 'title') this.viewmodel.root.visible = false;

    if (this.phase === 'title' && (this.titleStep === 'map' || this.titleStep === 'mode')) {
      if (this.mapPreviewAutoSpin) {
        this.mapPreviewYaw += dt * 0.09;
      }
      const cosP = Math.cos(this.mapPreviewPitch);
      const sinP = Math.sin(this.mapPreviewPitch);
      const dist = this.mapPreviewDist * portraitPad;
      const camX = this.mapPreviewTargetX + Math.cos(this.mapPreviewYaw) * cosP * dist;
      const camY = 1.5 + sinP * dist;
      const camZ = this.mapPreviewTargetZ + Math.sin(this.mapPreviewYaw) * cosP * dist;
      this.camFocusX = this.mapPreviewTargetX;
      this.camFocusZ = this.mapPreviewTargetZ;
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(this.mapPreviewTargetX, 1.5, this.mapPreviewTargetZ);
    } else if (this.phase === 'title') {
      // Multi-trajectory slow cinematic flythrough reel across Dolní oblast Vítkovice (DOV)
      const shots: {
        from: [number, number, number];
        to: [number, number, number];
        lookFrom: [number, number, number];
        lookTo: [number, number, number];
      }[] = [
        // 1. Slow aerial glide framing Vysoká pec č. 1 + Bolt Tower
        {
          from: [-40, 42, 110],
          to: [-90, 58, 90],
          lookFrom: [-150, 28, 48],
          lookTo: [-162, 46, 44],
        },
        // 2. Sweep across central courtyard & overhead pipelines toward Aula Gong
        {
          from: [-70, 36, 20],
          to: [10, 40, 10],
          lookFrom: [-20, 12, 40],
          lookTo: [26, 16, 70],
        },
        // 3. Eastern skyline pass over Aula Gong, U6 and the water tower
        {
          from: [70, 40, 150],
          to: [150, 46, 40],
          lookFrom: [30, 16, 72],
          lookTo: [158, 12, 84],
        },
        // 4. High panoramic drift from the Hlubina headframe across the furnaces
        {
          from: [40, 78, -40],
          to: [-80, 72, -150],
          lookFrom: [-40, 18, -40],
          lookTo: [-64, 28, -162],
        },
        // 5. East side: Velký svět techniky and the southern hotel block
        {
          from: [180, 48, 80],
          to: [240, 42, -20],
          lookFrom: [270, 14, 20],
          lookTo: [276, 12, 18],
        },
      ];
      const shotDur = 12.0;
      const idx = Math.floor(this.elapsedTime / shotDur) % shots.length;
      const rawT = (this.elapsedTime % shotDur) / shotDur;
      // Smooth sine ease-in-out for gentle drone acceleration & deceleration
      const t = 0.5 - 0.5 * Math.cos(rawT * Math.PI);
      const s = shots[idx];
      const px = lerp(s.from[0], s.to[0], t);
      const py = lerp(s.from[1], s.to[1], t) * portraitPad;
      const pz = lerp(s.from[2], s.to[2], t);
      this.camFocusX = lerp(s.lookFrom[0], s.lookTo[0], t);
      const lookY = lerp(s.lookFrom[1], s.lookTo[1], t);
      this.camFocusZ = lerp(s.lookFrom[2], s.lookTo[2], t);
      this.camera.position.set(px, py, pz);
      this.camera.lookAt(this.camFocusX, lookY, this.camFocusZ);
    } else if (p) {
      const shakeAmt = this.trauma * this.trauma * 0.42;
      const sx = (Math.random() - 0.5) * shakeAmt;
      const sy = (Math.random() - 0.5) * shakeAmt * 0.45;
      const sz = (Math.random() - 0.5) * shakeAmt;
      const speed = Math.hypot(p.vx, p.vz);
      const bob = p.downed ? 0 : Math.sin(p.walkDist * 2.6) * 0.028 * clamp(speed / 7, 0, 1);
      const eye = (p.downed ? FPS_DOWNED_EYE : FPS_EYE_HEIGHT) + bob;
      this.camFocusX = p.x;
      this.camFocusZ = p.z;
      if (this.dropStage === 'plane') {
        const sideX = -this.dropDirZ;
        const sideZ = this.dropDirX;
        this.camera.position.set(
          p.x - this.dropDirX * 11 + sideX * 2.4 + sx,
          p.y + 3.6 + sy,
          p.z - this.dropDirZ * 11 + sideZ * 2.4 + sz,
        );
      } else {
        this.camera.position.set(p.x + sx, p.y + eye + sy, p.z + sz);
      }
      this.camera.rotation.order = 'YXZ';
      // Yaw 0 faces +X; Three.js cameras look down -Z.
      this.camera.rotation.y = -this.camYaw - Math.PI / 2;
      this.camera.rotation.x = -this.camPitch;
      this.camera.rotation.z = 0;
      if (this.camera.fov !== FPS_CAMERA_FOV || this.camera.near !== FPS_CAMERA_NEAR) {
        this.camera.fov = FPS_CAMERA_FOV;
        this.camera.near = FPS_CAMERA_NEAR;
        this.camera.updateProjectionMatrix();
      }
      const weaponKey = p.slots[p.activeSlot].weaponKey;
      this.viewmodel.setWeapon(weaponKey);
      this.viewmodel.update(dt, {
        visible: (this.phase === 'playing' || this.phase === 'paused') && !this.isDropping(),
        moving: clamp(speed / 7, 0, 1),
        reloading: p.reloading,
        pitch: this.camPitch,
        muzzleHot: p.muzzleTimer > 0,
      });
    } else {
      this.viewmodel.root.visible = false;
    }

    // Shadow frustum: keep keyLight completely static in lobby so DOV shadows never swim/jitter!
    if (this.phase === 'title') {
      this.keyLight.position.set(26, 62, 32);
      this.keyLight.target.position.set(-8, 0, -4);
    } else if (this.touchViewLocked) {
      this.keyLight.position.set(20, 34, 16);
      this.keyLight.target.position.set(0, 0, -1.6);
    } else {
      this.keyLight.position.set(this.camFocusX + 20, 34, this.camFocusZ + 16);
      this.keyLight.target.position.set(this.camFocusX, 0, this.camFocusZ);
    }
    this.keyLight.target.updateMatrixWorld();
  }

  // =========================================================================
  // CIRCULAR TACTICAL RADAR MINIMAP (ROTATES WITH CAMERA YAW SO UP = FORWARD)
  // =========================================================================
  private renderMinimap(): void {
    const cv = this.minimapCanvas;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const w = cv.width;
    const h = cv.height;
    const cx = w / 2;
    const cy = h / 2;
    const sc = w / 76; // Local tactical zoom (~76m radar diameter centered on player!)
    const p = this.player;
    const originX = p ? p.x : 0;
    const originZ = p ? p.z : 0;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#070c14';
    ctx.fillRect(0, 0, w, h);

    // Subtle concentric radar range rings
    ctx.strokeStyle = 'rgba(110, 152, 195, 0.14)';
    ctx.lineWidth = 1;
    for (const r of [w * 0.18, w * 0.34, w * 0.48]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Rotate world layer around player so camera forward (camYaw) always points UP (-PI/2) on radar!
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-(this.camYaw + Math.PI / 2));

    // On Dolní Vítkovice, render OSM roads & real building polygons cleanly on radar
    if (this.selectedMap === 'dov') {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 2;
      for (const road of DOV_MAP_DATA.roads) {
        if (road.kind === 'footway' || road.points.length < 2) continue;
        ctx.beginPath();
        road.points.forEach(([rx, rz], idx) => {
          const px = (rx - originX) * sc;
          const pz = (rz - originZ) * sc;
          if (idx === 0) ctx.moveTo(px, pz);
          else ctx.lineTo(px, pz);
        });
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(217, 119, 6, 0.34)';
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
      ctx.lineWidth = 1;
      for (const b of DOV_MAP_DATA.buildings) {
        if (b.polygon.length < 3) continue;
        ctx.beginPath();
        b.polygon.forEach(([bx, bz], idx) => {
          const px = (bx - originX) * sc;
          const pz = (bz - originZ) * sc;
          if (idx === 0) ctx.moveTo(px, pz);
          else ctx.lineTo(px, pz);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // On Stodolní, render cobblestone street, tram avenue & neon-accented tenement blocks on radar
    if (this.selectedMap === 'stodolni') {
      for (const r of STODOLNI_MAP_DATA.roads) {
        ctx.strokeStyle = r.kind === 'stodolni' ? 'rgba(236, 72, 153, 0.22)' : 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = Math.max(2, r.width * sc * 0.6);
        ctx.beginPath();
        r.points.forEach(([rx, rz], idx) => {
          const px = (rx - originX) * sc;
          const pz = (rz - originZ) * sc;
          if (idx === 0) ctx.moveTo(px, pz);
          else ctx.lineTo(px, pz);
        });
        ctx.stroke();
      }
      for (const b of STODOLNI_MAP_DATA.buildings) {
        const bx = (b.cx - b.w * 0.5 - originX) * sc;
        const bz = (b.cz - b.d * 0.5 - originZ) * sc;
        ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
        ctx.strokeStyle = b.neonColor;
        ctx.lineWidth = 1.1;
        ctx.fillRect(bx, bz, b.w * sc, b.d * sc);
        ctx.strokeRect(bx, bz, b.w * sc, b.d * sc);
      }
    }

    // On Bazaly, render green football pitch, white markings & blue-bordered stands on radar
    if (this.selectedMap === 'bazaly') {
      const pt = BAZALY_MAP_DATA.pitch;
      const px1 = (pt.minX - originX) * sc;
      const pz1 = (pt.minZ - originZ) * sc;
      const pw = (pt.maxX - pt.minX) * sc;
      const pd = (pt.maxZ - pt.minZ) * sc;
      ctx.fillStyle = 'rgba(22, 101, 52, 0.34)';
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = 1;
      ctx.fillRect(px1, pz1, pw, pd);
      ctx.strokeRect(px1, pz1, pw, pd);
      ctx.beginPath();
      ctx.moveTo((0 - originX) * sc, pz1);
      ctx.lineTo((0 - originX) * sc, pz1 + pd);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc((0 - originX) * sc, (0 - originZ) * sc, 7.8 * sc, 0, Math.PI * 2);
      ctx.stroke();
      for (const st of BAZALY_MAP_DATA.stands) {
        const bx = (st.cx - st.w * 0.5 - originX) * sc;
        const bz = (st.cz - st.d * 0.5 - originZ) * sc;
        ctx.fillStyle = 'rgba(30, 58, 138, 0.55)';
        ctx.strokeStyle = '#60a5fa';
        ctx.lineWidth = 1.1;
        ctx.fillRect(bx, bz, st.w * sc, st.d * sc);
        ctx.strokeRect(bx, bz, st.w * sc, st.d * sc);
      }
    }

    // On Svinov, draw the E–W passages and their openings over the rail corridor.
    if (this.selectedMap === 'svinov') {
      for (const r of SVINOV_MAP_DATA.roads) {
        ctx.strokeStyle =
          r.kind === 'plaza'
            ? 'rgba(234, 88, 12, 0.18)'
            : r.kind === 'buslane'
              ? 'rgba(56, 189, 248, 0.2)'
              : 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = Math.max(2, r.width * sc * 0.55);
        ctx.beginPath();
        r.points.forEach(([rx, rz], idx) => {
          const px = (rx - originX) * sc;
          const pz = (rz - originZ) * sc;
          if (idx === 0) ctx.moveTo(px, pz);
          else ctx.lineTo(px, pz);
        });
        ctx.stroke();
      }
      for (const t of SVINOV_MAP_DATA.tracks) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo((t.x - originX) * sc, (t.z0 - originZ) * sc);
        ctx.lineTo((t.x - originX) * sc, (t.z1 - originZ) * sc);
        ctx.stroke();
      }
      for (const rb of SVINOV_MAP_DATA.roundabouts) {
        ctx.strokeStyle = 'rgba(234, 88, 12, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc((rb.x - originX) * sc, (rb.z - originZ) * sc, rb.r * sc, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(31, 77, 54, 0.5)';
        ctx.beginPath();
        ctx.arc((rb.x - originX) * sc, (rb.z - originZ) * sc, rb.r * 0.35 * sc, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const hb of SVINOV_MAP_DATA.highwayBridges) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.4)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.2;
        const bx = (hb.x0 - originX) * sc;
        const bz = (hb.cz - hb.deckW * 0.5 - originZ) * sc;
        ctx.fillRect(bx, bz, (hb.x1 - hb.x0) * sc, hb.deckW * sc);
        ctx.strokeRect(bx, bz, (hb.x1 - hb.x0) * sc, hb.deckW * sc);
      }
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      for (const up of SVINOV_MAP_DATA.underpasses) {
        ctx.fillRect((up.minX - originX) * sc, (up.minZ - originZ) * sc, (up.maxX - up.minX) * sc, (up.maxZ - up.minZ) * sc);
      }
      for (const o of this.obstacles) {
        if (o.type !== 'building' || !o.blocksVision) continue;
        const bx = (o.minX - originX) * sc;
        const bz = (o.minZ - originZ) * sc;
        ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 1.1;
        ctx.fillRect(bx, bz, o.w * sc, o.d * sc);
        ctx.strokeRect(bx, bz, o.w * sc, o.d * sc);
      }
    }

    // Live destructible obstacles relative to player
    ctx.fillStyle = 'rgba(120, 156, 190, 0.34)';
    for (const o of this.obstacles) {
      if (o.destroyed || o.type === 'building') continue;
      ctx.fillRect((o.minX - originX) * sc, (o.minZ - originZ) * sc, Math.max(2, o.w * sc), Math.max(2, o.d * sc));
    }

    // Storm ring + dashed next safe zone preview
    const zx = (this.zone.x - originX) * sc;
    const zz = (this.zone.z - originZ) * sc;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-w * 2, -h * 2, w * 4, h * 4);
    ctx.arc(zx, zz, this.zone.r * sc, 0, Math.PI * 2, true);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.28)';
    ctx.fill('evenodd');
    ctx.strokeStyle = '#ff4b4b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(zx, zz, this.zone.r * sc, 0, Math.PI * 2);
    ctx.stroke();

    // Next safe zone circle (dashed amber/white so player can plan rotation early)
    const nzx = (this.zone.targetX - originX) * sc;
    const nzz = (this.zone.targetZ - originZ) * sc;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(nzx, nzz, this.zone.targetR * sc, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Out-of-sight enemy footstep clue trails on radar (night mode only)
    if (this.selectedTimeOfDay === 'night') {
      for (const tr of this.enemyTracks) {
        if (!tr.active) continue;
        const alpha = clamp(tr.life / tr.maxLife, 0, 1) * 0.85;
        ctx.fillStyle = `rgba(255, 110, 68, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc((tr.x - originX) * sc, (tr.z - originZ) * sc, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Hostile gunfire blips
    ctx.fillStyle = '#ff5252';
    for (const r of this.ripples) {
      if (!r.active || !r.isEnemy || r.maxR < 4.5) continue;
      ctx.beginPath();
      ctx.arc((r.x - originX) * sc, (r.z - originZ) * sc, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hollow diamond before landing, solid diamonds for loot on the ground.
    if (this.incomingSupply) {
      const { x, z } = this.incomingSupply;
      ctx.save();
      ctx.translate((x - originX) * sc, (z - originZ) * sc);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = '#fef08a';
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 7;
      ctx.lineWidth = 2;
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();
    }
    for (const l of this.loots) {
      if (l.collected || l.type !== 'supply') continue;
      const lx = (l.x - originX) * sc;
      const lz = (l.z - originZ) * sc;
      ctx.save();
      ctx.translate(lx, lz);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-3.6, -3.6, 7.2, 7.2);
      ctx.strokeRect(-3.6, -3.6, 7.2, 7.2);
      ctx.restore();
    }

    // Units (allies + visible enemies)
    for (const s of this.soldiers) {
      if (!s.alive) continue;
      if (s.teamId !== 0 && !this.isEnemyVisibleToPlayer(s)) continue;
      const ux = (s.x - originX) * sc;
      const uz = (s.z - originZ) * sc;
      if (s.isPlayer) {
        // Raytraced night flashlight visibility wedge on radar
        const vis = this.getPlayerVisionParams();
        if (this.selectedTimeOfDay === 'night' && vis && this.phase === 'playing') {
          const rayN = this.ray360Distances.length;
          const twoPi = Math.PI * 2;
          const wedgeHalf = vis.halfCone * 1.15;
          ctx.fillStyle = 'rgba(255, 244, 210, 0.14)';
          ctx.strokeStyle = 'rgba(255, 244, 210, 0.30)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(ux, uz);
          for (let i = 0; i < rayN; i++) {
            const relAng = -Math.PI + (twoPi * (i + 0.5)) / rayN;
            if (Math.abs(relAng) > wedgeHalf) continue;
            const d = this.ray360Distances[i];
            const a = s.angle + relAng;
            ctx.lineTo((s.x + Math.cos(a) * d - originX) * sc, (s.z + Math.sin(a) * d - originZ) * sc);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Raytraced weapon range arc on radar (clipped against walls)
        if (this.weaponRangeArc.visible) {
          const count = this.rangeArcDistances.length;
          ctx.strokeStyle = '#67e8f9';
          ctx.lineWidth = 1.65;
          ctx.beginPath();
          for (let i = 0; i < count; i++) {
            const frac = i / Math.max(1, count - 1);
            const a = s.angle - this.rangeArcHalfAngle + this.rangeArcHalfAngle * 2 * frac;
            const d = this.rangeArcDistances[i];
            const rx = (this.rangeArcOriginX + Math.cos(a) * d - originX) * sc;
            const rz = (this.rangeArcOriginZ + Math.sin(a) * d - originZ) * sc;
            if (i === 0) ctx.moveTo(rx, rz);
            else ctx.lineTo(rx, rz);
          }
          ctx.stroke();
        }

        // Personal close awareness radius ring
        ctx.strokeStyle = 'rgba(148, 214, 252, 0.42)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(ux, uz, this.NEAR_VISION_RADIUS * sc, 0, Math.PI * 2);
        ctx.stroke();

        ctx.save();
        ctx.translate(ux, uz);
        ctx.rotate(s.angle);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-4, -4);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (s.teamId === 0 && s.downed) {
        // Distinct pulsing white/amber '+' revive cross for downed ally (never blends with red enemies)
        const pulse = 0.78 + 0.22 * Math.sin(this.elapsedTime * 9);
        ctx.save();
        ctx.translate(ux, uz);
        ctx.strokeStyle = `rgba(254, 240, 138, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-4.5, 0);
        ctx.lineTo(4.5, 0);
        ctx.moveTo(0, -4.5);
        ctx.lineTo(0, 4.5);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = s.teamId === 0 ? '#38bdf8' : '#ef4444';
        ctx.beginPath();
        ctx.arc(ux, uz, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  // =========================================================================
  // HUD SNAPSHOT & INPUT HANDLERS
  // =========================================================================
  private showToast(msg: string): void {
    this.toastText = msg;
    this.toastTimer = 1.9;
  }

  private emitHud(): void {
    const aliveUnits = this.soldiers.filter((s) => s.alive);
    const teamsSet = new Set(aliveUnits.map((s) => s.teamId));
    const p = this.player;
    const cls = p ? CLASSES[p.classKey] : CLASSES[this.selectedClass];
    const activeW = p ? WEAPONS[p.slots[p.activeSlot].weaponKey] : WEAPONS.m4a1;

    const squad: SquadMateHud[] = [];
    if (p) {
      for (const m of this.soldiers) {
        if (m === p || m.teamId !== 0) continue;
        squad.push({
          id: m.id,
          name: m.name,
          classKey: m.classKey,
          hp: m.hp,
          maxHp: m.maxHp,
          bleedHp: m.bleedHp,
          alive: m.alive,
          downed: m.downed,
          reviveProgress: m.reviveProgress,
        });
      }
    }

    let nearbyPickup: HudSnapshot['nearbyPickup'] = null;
    if (this.nearbyPickup && this.nearbyPickup.type === 'weapon' && this.nearbyPickup.weaponKey) {
      const nw = WEAPONS[this.nearbyPickup.weaponKey];
      const dmgStr = nw.pellets > 1 ? `${Math.round(nw.dmg)}×${nw.pellets}` : `${Math.round(nw.dmg)}`;
      nearbyPickup = {
        label: nw.name,
        kind: 'weapon',
        key: this.nearbyPickup.weaponKey,
        detail: `DMG ${dmgStr} · ${Math.round(nw.range)}m · ${nw.role}`,
        replaces: p ? WEAPONS[p.slots[p.activeSlot].weaponKey].name : undefined,
      };
    }

    const inStorm = !!p && p.alive && !this.isDropping() && dist2D(p.x, p.z, this.zone.x, this.zone.z) > this.zone.r;

    // Off-screen tactical edge markers (downed allies, Kontraband drops, safe zone when in storm)
    const offscreenMarkers: OffscreenMarkerHud[] = [];
    if (p && p.alive && this.phase === 'playing') {
      if (this.incomingSupply) {
        const { x, z } = this.incomingSupply;
        offscreenMarkers.push({
          id: 'supply-incoming',
          kind: 'supply-incoming',
          angle: normalizeAngle(Math.atan2(z - p.z, x - p.x) - this.camYaw),
          distM: Math.round(dist2D(p.x, p.z, x, z)),
          label: 'DOPAD ZÁSILKY',
          etaSec: Math.max(0, Math.ceil(this.nextSupplyDropSec - (this.elapsedTime - this.matchStartTime))),
        });
      }
      for (const m of this.soldiers) {
        if (m === p || !m.alive || !m.downed || m.teamId !== 0) continue;
        const d = dist2D(p.x, p.z, m.x, m.z);
        if (d > 9.5) {
          const wAng = Math.atan2(m.z - p.z, m.x - p.x);
          offscreenMarkers.push({
            id: `down-${m.id}`,
            kind: 'downed',
            angle: normalizeAngle(wAng - this.camYaw),
            distM: Math.round(d),
            label: m.name,
          });
        }
      }
      for (const l of this.loots) {
        if (l.collected || l.type !== 'supply') continue;
        const d = dist2D(p.x, p.z, l.x, l.z);
        if (d > 11.5) {
          const wAng = Math.atan2(l.z - p.z, l.x - p.x);
          offscreenMarkers.push({
            id: `sup-${l.id}`,
            kind: 'supply',
            angle: normalizeAngle(wAng - this.camYaw),
            distM: Math.round(d),
            label: 'KONTRABAND',
          });
        }
      }
      if (inStorm) {
        const d = dist2D(p.x, p.z, this.zone.x, this.zone.z);
        const wAng = Math.atan2(this.zone.z - p.z, this.zone.x - p.x);
        offscreenMarkers.push({
          id: 'safe-zone',
          kind: 'zone',
          angle: normalizeAngle(wAng - this.camYaw),
          distM: Math.max(1, Math.round(d - this.zone.r)),
          label: 'BEZPEČÍ',
        });
      }
    }

    const leftStick: StickVisualState = {
      active: this.leftStick.active,
      originX: this.leftStick.originX,
      originY: this.leftStick.originY,
      knobX: this.leftStick.originX + this.leftStick.knobX,
      knobY: this.leftStick.originY + this.leftStick.knobY,
    };
    const rightStick: StickVisualState = {
      active: false,
      originX: 0,
      originY: 0,
      knobX: 0,
      knobY: 0,
      firing: this.hudFireHeld || this.rightTapFireTimer > 0,
      pushUpRatio: 0,
    };

    const hitmarker: HitmarkerHud | null =
      this.hitmarkerTimer > 0
        ? {
            alpha: clamp(this.hitmarkerTimer / (this.hitmarkerKind === 'kill' ? 0.34 : 0.22), 0, 1),
            kind: this.hitmarkerKind,
          }
        : null;

    this.onHudUpdate({
      phase: this.phase,
      aliveCount: aliveUnits.length,
      teamsCount: teamsSet.size,
      zoneTimer: Math.max(0, Math.ceil(this.zone.timer)),
      zoneShrinking: this.zone.shrinking,
      inStorm,
      hp: p ? Math.ceil(p.hp) : 100,
      maxHp: p ? p.maxHp : 100,
      armor: p ? Math.ceil(p.armor) : 85,
      maxArmor: p ? p.maxArmor : 85,
      downed: !!p && p.downed,
      bleedHp: p ? Math.ceil(p.bleedHp) : 100,
      reviveProgress: p ? p.reviveProgress : 0,
      selfRezAvailable: !!p && p.selfRezAvailable,
      reloading: !!p && p.reloading,
      reloadProgress: p && p.reloading ? clamp(1 - p.reloadTimer / activeW.reload, 0, 1) : 0,
      slots: p
        ? [{ ...p.slots[0] }, { ...p.slots[1] }]
        : [
            { weaponKey: 'fists', ammo: 0, reserve: 0 },
            { weaponKey: 'fists', ammo: 0, reserve: 0 },
          ],
      activeSlot: p ? p.activeSlot : 0,
      medkits: p ? p.medkits : 2,
      grenades: p ? p.grenades : 2,
      abilityName: cls.abilityName,
      abilityTimer: p ? p.abilityTimer : 0,
      abilityCd: p ? p.abilityCd : 0,
      abilityMaxCd: cls.abilityCd,
      meleeCd: this.meleeCd,
      meleeMaxCd: this.MELEE_MAX_CD,
      ambushReady: !!p && p.alive && !p.downed && p.stillTimer >= 0.8,
      stimTimer: p ? p.stimTimer : 0,
      stealthTimer: p ? p.stealthTimer : 0,
      classKey: p ? p.classKey : this.selectedClass,
      mapKey: this.selectedMap,
      timeOfDay: this.selectedTimeOfDay,
      flashlightLevel: p?.flashlightLevel ?? 1,
      dropStage: this.dropStage,
      dropAlt: p ? Math.max(0, Math.round(p.y)) : 0,
      lookYaw: this.camYaw,
      aimLock: this.aimLockActive,
      kills: this.kills,
      damage: this.damageDealt,
      revives: this.revives,
      destroyedCount: this.destroyedCount,
      elapsedSec: Math.max(0, Math.floor(this.elapsedTime - this.matchStartTime)),
      squad,
      killFeed: [...this.killFeed],
      nearbyPickup,
      toast: this.toastText,
      muted: this.audio.isMuted(),
      damageFlash: this.damageFlash,
      hitIndicators: this.hitIndicators.map((h) => ({ id: h.id, angle: h.angle, alpha: h.alpha })),
      hitmarker,
      offscreenMarkers,
      leftStick,
      rightStick,
      isTouchDevice: this.isTouchDevice,
      endResult: this.endResult,
    });
  }

  private exitPointerLock(): void {
    if (typeof document !== 'undefined' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.pointerLocked = false;
    resetMouseDeadzone(this.mouseDeadzone);
  }

  private resetTouchSticks(): void {
    this.leftStick.active = false;
    this.leftStick.id = -1;
    this.leftStick.dx = 0;
    this.leftStick.dy = 0;
    this.leftStick.knobX = 0;
    this.leftStick.knobY = 0;

    resetTouchLook(this.lookTouch);
    resetTouchLook(this.hudFireAimTouch);
    resetAimCarry(this.aimCarry);
    resetMouseDeadzone(this.mouseDeadzone);
    this.hudFireHeld = false;
  }

  private handleResize(): void {
    const logical = getLogicalViewportSize();
    const w = Math.max(1, this.mountEl.clientWidth || logical.width);
    const h = Math.max(1, this.mountEl.clientHeight || logical.height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    const draw = new THREE.Vector2();
    this.renderer.getDrawingBufferSize(draw);
    this.postFx?.resize(draw.x || w, draw.y || h);
    if (this.titleBgTarget && this.titleBackdropMat) {
      const size = new THREE.Vector2();
      this.renderer.getDrawingBufferSize(size);
      const rw = Math.max(256, Math.round(size.x || w));
      const rh = Math.max(256, Math.round(size.y || h));
      this.titleBgTarget.setSize(rw, rh);
      this.titleBackdropMat.uniforms.uTexelSize.value.set(1 / rw, 1 / rh);
    }
    this.isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || w < 768;
  }

  private attachEvents(): void {
    const dom = this.renderer.domElement;
    const on = <K extends keyof WindowEventMap>(
      target: EventTarget,
      type: K | string,
      handler: EventListenerOrEventListenerObject,
      options?: AddEventListenerOptions,
    ) => {
      target.addEventListener(type, handler, options);
      this.boundCleanup.push(() => target.removeEventListener(type, handler, options));
    };

    on(window, 'keydown', (ev: Event) => {
      const e = ev as KeyboardEvent;
      // Title-screen Enter/Space start is owned by React (TitleScreen → App)
      // so the loading overlay can paint before the sync arena rebuild.
      if (this.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        return;
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.phase === 'playing' || this.phase === 'paused') {
          e.preventDefault();
          this.togglePause();
        }
        return;
      }
      this.keys.add(e.code);
      if (this.phase !== 'playing' || !this.player || !this.player.alive) return;

      if (e.code === 'KeyQ') {
        this.switchWeapon(this.player, this.player.activeSlot === 0 ? 1 : 0);
      } else if (e.code === 'KeyE') {
        this.triggerPickup();
      } else if (e.code === 'KeyR') {
        this.startReload(this.player);
      } else if (e.code === 'KeyF' || e.code === 'Space') {
        e.preventDefault();
        if (this.isDropping()) {
          if (!e.repeat) this.tryDropAction();
        } else {
          this.triggerAbility();
        }
      } else if (e.code === 'KeyG' && !e.repeat) {
        if (this.player.grenades > 0) {
          this.desktopGrenadeHeld = true;
          this.grenadeAimState.active = true;
          this.grenadeAimState.useWorldTarget = true;
          this.updateDesktopGrenadeTarget();
        }
      } else if (e.code === 'KeyH') {
        this.useMedkit(this.player);
      } else if (e.code === 'KeyV') {
        this.triggerMelee();
      } else if (e.code === 'KeyM') {
        this.toggleMute();
      } else if (e.code === 'Digit1') {
        this.switchWeapon(this.player, 0);
      } else if (e.code === 'Digit2') {
        this.switchWeapon(this.player, 1);
      } else if (e.code === 'Tab') {
        e.preventDefault();
        this.switchWeapon(this.player, this.player.activeSlot === 0 ? 1 : 0);
      }
    });

    on(window, 'keyup', (ev: Event) => {
      const e = ev as KeyboardEvent;
      this.keys.delete(e.code);
      if (e.code === 'KeyG' && this.desktopGrenadeHeld) {
        this.desktopGrenadeHeld = false;
        this.triggerGrenade();
      }
    });

    on(window, 'blur', () => {
      this.keys.clear();
      this.mouse.down = false;
      this.desktopGrenadeHeld = false;
      this.grenadeAimState.active = false;
      this.resetTouchSticks();
    });

    on(document, 'visibilitychange', () => {
      if (document.hidden) {
        this.keys.clear();
        this.mouse.down = false;
        this.desktopGrenadeHeld = false;
        this.grenadeAimState.active = false;
        this.resetTouchSticks();
        if (this.phase === 'playing') this.togglePause();
      }
    });

    on(document, 'pointerlockchange', () => {
      const locked = document.pointerLockElement === dom;
      this.pointerLocked = locked;
      resetMouseDeadzone(this.mouseDeadzone);
      if (!locked) {
        resetAimCarry(this.aimCarry);
        this.mouse.down = false;
      }
    });

    on(document, 'mousemove', (ev: Event) => {
      const e = ev as MouseEvent;
      const pt = toLogicalPoint(e.clientX, e.clientY);
      this.mouse.x = pt.x;
      this.mouse.y = pt.y;
      if (this.phase !== 'playing') return;
      if (this.pointerLocked) {
        this.isTouchDevice = false;
        this.mouse.active = true;
        this.lastMouseMoveTime = this.elapsedTime;
        const delta = processMouseDelta(
          this.mouseDeadzone,
          e.movementX || 0,
          e.movementY || 0,
          performance.now(),
        );
        if (delta) {
          const vp = getLogicalViewportSize();
          accumulateAimDelta(
            this.aimCarry,
            'mouse',
            delta.dx * this.lookSensitivity,
            delta.dy * this.lookSensitivity,
            delta.dtSec,
            vp.width,
            vp.height,
          );
        }
      } else if (!this.lookTouch.active) {
        this.mouse.active = true;
        this.lastMouseMoveTime = this.elapsedTime;
      }
    });

    on(dom, 'mousedown', (ev: Event) => {
      const e = ev as MouseEvent;
      if (this.phase !== 'playing') return;
      if (e.button === 0) {
        this.audio.init();
        this.isTouchDevice = false;
        this.mouse.active = true;
        if (!this.pointerLocked && typeof dom.requestPointerLock === 'function') {
          try {
            const res = dom.requestPointerLock() as unknown as Promise<void> | undefined;
            if (res && typeof res.catch === 'function') res.catch(() => {});
          } catch {
            // Pointer lock may be blocked in restricted contexts.
          }
        }
        this.mouse.down = true;
      }
    });

    on(dom, 'contextmenu', (ev: Event) => {
      if (this.phase === 'playing') ev.preventDefault();
    });

    on(window, 'mouseup', (ev: Event) => {
      const e = ev as MouseEvent;
      if (e.button === 0) this.mouse.down = false;
    });

    on(
      dom,
      'wheel',
      (ev: Event) => {
        const e = ev as WheelEvent;
        if (this.phase !== 'playing' || !this.player) return;
        e.preventDefault();
        this.switchWeapon(this.player, this.player.activeSlot === 0 ? 1 : 0);
      },
      { passive: false },
    );

    // Split-screen Multi-Touch:
    // Left half = floating movement joystick; Right half (outside HUD buttons) = relative drag camera aim.
    const MAX_STICK_R = AIM_CAMERA_CONFIG.joystickMaxRadiusPx;

    const resetLeftStick = (): boolean => {
      if (!this.leftStick.active) return false;
      this.leftStick.active = false;
      this.leftStick.id = -1;
      this.leftStick.dx = 0;
      this.leftStick.dy = 0;
      this.leftStick.knobX = 0;
      this.leftStick.knobY = 0;
      return true;
    };

    const reconcileActiveTouches = (touches: TouchList): boolean => {
      let changed = false;
      if (this.leftStick.active && !hasTouchIdentifier(touches, this.leftStick.id)) {
        if (resetLeftStick()) changed = true;
      }
      if (this.lookTouch.active && !hasTouchIdentifier(touches, this.lookTouch.id)) {
        resetTouchLook(this.lookTouch);
        resetAimCarry(this.aimCarry);
        changed = true;
      }
      return changed;
    };

    on(
      dom,
      'touchstart',
      (ev: Event) => {
        if (this.phase !== 'playing') return;
        const e = ev as TouchEvent;
        e.preventDefault();
        this.audio.init();
        this.isTouchDevice = true;
        this.mouse.active = false;
        reconcileActiveTouches(e.touches);
        const { width: w } = getLogicalViewportSize();
        const splitX = w * AIM_CAMERA_CONFIG.screenSplitRatio;
        const now = performance.now();

        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          const pt = toLogicalPoint(t.clientX, t.clientY);
          if (pt.x < splitX && !this.leftStick.active) {
            this.leftStick.active = true;
            this.leftStick.id = t.identifier;
            this.leftStick.originX = pt.x;
            this.leftStick.originY = pt.y;
            this.leftStick.knobX = 0;
            this.leftStick.knobY = 0;
            this.leftStick.dx = 0;
            this.leftStick.dy = 0;
          } else if (pt.x >= splitX && !this.lookTouch.active) {
            beginTouchLook(this.lookTouch, t.identifier, pt.x, pt.y, now);
          }
        }
        this.emitHud();
      },
      { passive: false },
    );

    on(
      window,
      'touchmove',
      (ev: Event) => {
        if (this.phase !== 'playing') return;
        if (!this.leftStick.active && !this.lookTouch.active) return;
        const e = ev as TouchEvent;
        let handled = false;
        const now = performance.now();
        const { width: w, height: h } = getLogicalViewportSize();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          const pt = toLogicalPoint(t.clientX, t.clientY);
          if (this.leftStick.active && t.identifier === this.leftStick.id) {
            handled = true;
            let dx = pt.x - this.leftStick.originX;
            let dy = pt.y - this.leftStick.originY;
            const d = Math.hypot(dx, dy);
            if (d > MAX_STICK_R) {
              dx = (dx / d) * MAX_STICK_R;
              dy = (dy / d) * MAX_STICK_R;
            }
            this.leftStick.knobX = dx;
            this.leftStick.knobY = dy;
            this.leftStick.dx = dx / MAX_STICK_R;
            this.leftStick.dy = dy / MAX_STICK_R;
            this.hudDirty = true;
          } else if (this.lookTouch.active && t.identifier === this.lookTouch.id) {
            handled = true;
            const delta = moveTouchLook(this.lookTouch, pt.x, pt.y, now);
            if (delta) {
              accumulateAimDelta(
                this.aimCarry,
                'touch',
                delta.dx * this.lookSensitivity,
                delta.dy * this.lookSensitivity,
                delta.dtSec,
                w,
                h,
              );
            }
          }
        }
        if (handled && e.cancelable) {
          e.preventDefault();
        }
      },
      { passive: false },
    );

    const endTouch = (ev: Event) => {
      const e = ev as TouchEvent;
      let changed = false;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (this.leftStick.active && t.identifier === this.leftStick.id) {
          if (resetLeftStick()) changed = true;
        } else if (this.lookTouch.active && t.identifier === this.lookTouch.id) {
          resetTouchLook(this.lookTouch);
          resetAimCarry(this.aimCarry);
          changed = true;
        }
      }
      if (reconcileActiveTouches(e.touches)) {
        changed = true;
      }
      if (changed) this.emitHud();
    };

    on(window, 'touchend', endTouch);
    on(window, 'touchcancel', endTouch);

    on(dom, 'webglcontextlost', (e: Event) => {
      e.preventDefault();
      this.glContextLost = true;
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.frameId = 0;
    });

    on(dom, 'webglcontextrestored', (e: Event) => {
      e.preventDefault();
      this.glContextLost = false;
      this.lastPerfTime = performance.now();
      this.frameTimeEma = 0;
      this.adaptiveEvalTimer = 0;
      this.applyRendererQuality();
      this.handleResize();
      this.renderFrame(0.016);
      if (this.phase === 'playing') {
        this.showToast('GRAFIKA OBNOVENA');
        this.emitHud();
      }
      // frameId is 0 after context loss; guard inside scheduleNextFrame prevents parallel loops.
      this.scheduleNextFrame();
    });
  }
}
