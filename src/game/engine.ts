import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CALLSIGNS,
  CLASSES,
  HALF_WORLD,
  LOOT_WEAPONS,
  SCOPES,
  WEAPONS,
  WORLD_SIZE,
  type ClassKey,
  type GamePhase,
  type HitDirectionHud,
  type HudSnapshot,
  type KillFeedItem,
  type LootType,
  type RectObstacle,
  type ScopeLevel,
  type StickVisualState,
  type WeaponKey,
  type WeaponSlotState,
} from './types';
import {
  applyTouchLookDeltaYaw,
  arenaPivotForPlayer,
  calculateDamageImpact,
  clamp,
  computeConeRaycastPointsXZ,
  damp,
  dampAngle,
  dist2D,
  distSq2D,
  evaluateMatchOutcome,
  hasLineOfSightXZ,
  isPointVisibleInDarkness,
  lerp,
  makeRectObstacle,
  moveInputToWorldXZ,
  normalizeAngle,
  raycastObstaclesXZ,
  resolveCircleRectXZ,
  touchCameraYawFromFacing,
  updateFollowCameraYaw,
  yawRotateXZ,
} from './math';
import { TacticalAudio, triggerHaptic } from './audio';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import {
  applyWetAsphaltShader,
  createFlashlightConeMaterial,
  createSonarRippleMaterial,
  createStormWallMaterial,
  type WetGroundUniforms,
} from './shaders';
import {
  createBarrelMesh,
  createBarrierMesh,
  createContainerMesh,
  createCrateMesh,
  createLootMesh,
  createPerimeterCompound,
  createSoldierModel,
  type LootMeshBundle,
  type ObstacleMeshBundle,
  type SoldierRig,
} from './models';
import { safeDisposeQuaterniusObject, updateQuaterniusLocomotion } from './quaterniusAssets';
import { saveMatchRecord } from './records';

// Pre-allocated zero-GC scratch objects
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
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

interface SoldierEntity {
  id: number;
  name: string;
  teamId: number;
  isPlayer: boolean;
  classKey: ClassKey;
  x: number;
  z: number;
  vx: number;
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
  koTimer: number;
  slots: [WeaponSlotState, WeaponSlotState];
  activeSlot: 0 | 1;
  ownedScopes: ScopeLevel[];
  activeScope: ScopeLevel;
  reloading: boolean;
  reloadTimer: number;
  fireCooldown: number;
  medkits: number;
  grenades: number;
  abilityTimer: number;
  abilityCd: number;
  muzzleTimer: number;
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
  prevZ: number;
  vx: number;
  vz: number;
  angle: number;
  dmg: number;
  knock: number;
  structDmgMult: number;
  isRocket: boolean;
  blastRadius: number;
  teamId: number;
  ownerId: number;
  weaponName: string;
  life: number;
  colorHex: string;
}

interface GrenadeEntity {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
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
  scopeLevel?: ScopeLevel;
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
  sx: number;
  sy: number;
  sz: number;
  life: number;
  color: THREE.Color;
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

/** Touch look: radians of yaw per horizontal pixel of finger movement. */
const TOUCH_LOOK_RAD_PER_PX = 0.0048;

export class TacticalGameEngine {
  private mountEl: HTMLElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onRecordsChange: () => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private titleStage = new THREE.Scene();
  private titleAnchor = new THREE.Group();
  private titleRig: SoldierRig | null = null;
  /** Face camera, then a bit left (character sits on the right). */
  private static readonly TITLE_FACE_YAW = 0.32;
  private titleYaw = 0;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private audio = new TacticalAudio();

  private worldGroup = new THREE.Group();
  private decalGroup = new THREE.Group();
  private fxGroup = new THREE.Group();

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
  private flashlightMesh!: THREE.Mesh;
  private flashlightMat!: THREE.ShaderMaterial;
  private aimArcLine!: THREE.Line;
  private aimTickLine!: THREE.LineSegments;
  private laserLine!: THREE.Line;
  private readonly NEAR_VISION_RADIUS = 6.8;

  // Pooled GPU InstancedMeshes (zero-GC render loop!)
  private readonly MAX_PARTICLES = 320;
  private particleInst!: THREE.InstancedMesh;
  private particles: ParticleItem[] = [];
  private particleCursor = 0;

  private readonly MAX_DEBRIS = 140;
  private debrisInst!: THREE.InstancedMesh;
  private debrisList: DebrisItem[] = [];
  private debrisCursor = 0;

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
  private pendingDeathDrops: { x: number; z: number; type: LootType; id: number }[] = [];
  private pendingDecals: { x: number; z: number; size: number; kind: 'scorch' | 'blood' | 'rubble' }[] = [];
  private hudDirty = false;
  private deathDropSeq = 0;

  // Gameplay entities
  private obstacles: RectObstacle[] = [];
  private obstacleMeshes = new Map<number, ObstacleMeshBundle>();
  private soldiers: SoldierEntity[] = [];
  private player: SoldierEntity | null = null;
  private grenades: GrenadeEntity[] = [];
  private loots: LootEntity[] = [];
  private fires: FirePatch[] = [];

  // State machine & stats
  private phase: GamePhase = 'title';
  private selectedClass: ClassKey = 'assault';
  private autoFire = true;
  private isTouchDevice = false;
  private elapsedTime = 0;
  private matchStartTime = 0;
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

  // Smooth camera state. On touch, camYaw is facing for the minimap only —
  // the arena pivot spins the world and the camera stays on screen-up.
  private camFocusX = 0;
  private camFocusZ = 0;
  private camYaw = -Math.PI * 0.25;
  private camZoom = 1.0;
  /** World visuals parented here so a touch turn rotates the arena, not the character. */
  private arenaPivot = new THREE.Group();
  private touchViewLocked = false;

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
  private rightStick = {
    active: false,
    id: -1,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
    dx: 0,
    dy: 0,
    mag: 0,
    firing: false,
    /** Last touch sample for proportional look-delta (still finger = no turn). */
    lastX: 0,
    lastY: 0,
    /** Accumulated horizontal finger delta since last sim tick (px). */
    lookDeltaX: 0,
  };

  // Lifecycle handles
  private frameId = 0;
  private lastPerfTime = 0;
  private hudTimer = 0;
  private disposed = false;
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
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const rect = this.mountEl.getBoundingClientRect();
    const w = Math.max(1, rect.width || window.innerWidth);
    const h = Math.max(1, rect.height || window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.dataset.testid = 'game-canvas';
    this.mountEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020509);
    this.scene.fog = new THREE.FogExp2(0x020509, 0.019);

    // Studio PMREM reflection environment on hardware GPUs (skip on software WebGL for instant startup)
    if (!this.isSoftwareGl) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 220);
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

    // Generate initial live arena for the title screen camera flyover
    this.buildArenaAndSquads('assault');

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

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
    if (canvas && (this.phase === 'playing' || this.phase === 'paused')) {
      this.renderMinimap();
    }
  }

  public setSelectedClass(cls: ClassKey): void {
    this.selectedClass = cls;
    if (this.phase === 'title') {
      this.audio.init();
      this.audio.setLobby(true);
      this.audio.playSwitch();
      this.audio.playQuip('lobby');
      this.rebuildTitleOperator(cls);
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
    this.titleAnchor.position.set(1.55, -0.78, -3.45);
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

    const closeKey = new THREE.PointLight(0xfff3e0, 18, 12, 1.2);
    closeKey.position.set(0.55, 2.0, 1.6);
    const closeFill = new THREE.PointLight(0x9ad4ff, 9, 10, 1.3);
    closeFill.position.set(-1.1, 1.35, 1.0);
    const closeRim = new THREE.PointLight(0xffaa77, 6, 9, 1.4);
    closeRim.position.set(0.2, 1.6, -1.4);
    this.titleAnchor.add(closeKey, closeFill, closeRim);
    this.rebuildTitleOperator(this.selectedClass);
  }

  private rebuildTitleOperator(cls: ClassKey): void {
    if (this.titleRig) {
      this.titleAnchor.remove(this.titleRig.root);
      this.disposeObject3D(this.titleRig.root);
      this.titleRig = null;
    }

    const def = CLASSES[cls];
    const rig = createSoldierModel(0, cls, true, this.textures, false);
    rig.hpBarGroup.visible = false;
    rig.shieldDome.visible = false;
    rig.downedRing.visible = false;
    rig.reviveRing.visible = false;
    rig.uavRing.visible = false;
    (Object.keys(rig.weaponMeshes) as WeaponKey[]).forEach((k) => {
      rig.weaponMeshes[k].visible = k === def.primary;
    });
    this.titleAnchor.add(rig.root);
    this.titleRig = rig;
  }

  private disposeObject3D(root: THREE.Object3D): void {
    // Quaternius GLB clones share BufferGeometry with cached templates.
    // Disposing those (esp. React StrictMode remount) made every soldier invisible.
    safeDisposeQuaterniusObject(root);
  }

  private syncTitleOperator(dt = 0.016): void {
    if (this.phase !== 'title' || !this.titleRig) {
      this.titleAnchor.visible = false;
      return;
    }
    this.titleAnchor.visible = true;
    // Screen-space framing (titleAnchor is parented to the camera).
    this.titleAnchor.position.set(1.55, -0.78, -3.45);
    this.titleAnchor.rotation.set(0, TacticalGameEngine.TITLE_FACE_YAW + this.titleYaw, 0);
    this.titleAnchor.scale.setScalar(this.titleRig.quaternius ? 1.05 : 1.12);
    this.titleRig.root.position.set(0, 0, 0);
    this.titleRig.root.rotation.set(0, 0, 0);
    this.titleRig.bodyPivot.rotation.y = this.titleRig.quaternius ? -Math.PI / 2 : 0;
    this.titleRig.bodyPivot.position.y = Math.sin(this.elapsedTime * 1.55) * 0.03;
    if (this.titleRig.quaternius) {
      updateQuaterniusLocomotion(this.titleRig.quaternius, 0, dt);
    }
  }

  private renderFrame(dt = 0.016): void {
    if (this.phase === 'title') this.syncTitleOperator(dt);
    this.renderer.autoClear = true;
    this.renderer.render(this.scene, this.camera);
    if (this.phase === 'title' && this.titleRig) {
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.titleStage, this.camera);
      this.renderer.autoClear = true;
    }
  }

  public startMatch(classKey?: ClassKey): void {
    if (classKey) this.selectedClass = classKey;
    this.audio.init();
    this.audio.setLobby(false);
    this.audio.pauseAmbience(false);
    this.keys.clear();
    this.mouse.down = false;
    this.resetTouchSticks();

    this.phase = 'playing';
    document.body.dataset.state = 'playing';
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
    this.matchStartTime = this.elapsedTime;

    this.buildArenaAndSquads(this.selectedClass);
    if (this.player) {
      const rect = this.mountEl.getBoundingClientRect();
      const aspect = Math.max(0.45, (rect.width || 1) / Math.max(1, rect.height || 1));
      const portraitPad = aspect < 1 ? clamp(1.32 / aspect, 1.0, 1.48) : 1.0;
      this.camYaw = this.player.angle;
      this.camFocusX = this.player.x + Math.cos(this.camYaw) * 3.6;
      this.camFocusZ = this.player.z + Math.sin(this.camYaw) * 3.6;
      this.camZoom = portraitPad;
    }
    this.showToast(`JDEŠ DO PIČI JAKO ${CLASSES[this.selectedClass].name.toUpperCase()}`);
    this.audio.playMatchStart();
    this.audio.playQuip('start', true);
    this.emitHud();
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
      this.resetTouchSticks();
      this.audio.pauseAmbience(true);
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      document.body.dataset.state = 'playing';
      this.audio.pauseAmbience(false);
      this.lastPerfTime = performance.now();
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    document.body.dataset.state = 'title';
    this.keys.clear();
    this.mouse.down = false;
    this.resetTouchSticks();
    this.endResult = null;
    this.pendingEnd = null;
    this.audio.setInStorm(false);
    this.audio.pauseAmbience(false);
    this.audio.setLobby(true);
    this.audio.playQuip('lobby');
    this.buildArenaAndSquads(this.selectedClass);
    this.emitHud();
  }

  public toggleAutoFire(): void {
    this.autoFire = !this.autoFire;
    this.showToast(this.autoFire ? 'AUTOSTŘELBA ZAPNUTÁ TY VOLE' : 'AUTOSTŘELBA VYPNUTÁ');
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

  public triggerGrenade(): void {
    if (this.phase !== 'playing' || !this.player) return;
    const p = this.player;
    this.throwGrenade(p, p.x + Math.cos(p.angle) * 14.5, p.z + Math.sin(p.angle) * 14.5);
  }

  public triggerAbility(): void {
    if (this.phase !== 'playing' || !this.player) return;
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

  public setScope(level: ScopeLevel): void {
    if (this.phase !== 'playing' || !this.player) return;
    if (!this.player.ownedScopes.includes(level)) return;
    this.player.activeScope = level;
    this.audio.playSwitch();
    this.showToast(`OPTIKA ${level}x NASADĚNÁ PIČO`);
    this.emitHud();
  }

  public triggerFirePulse(): void {
    if (this.phase !== 'playing' || !this.player) return;
    this.audio.init();
    this.fireWeapon(this.player);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.boundCleanup.forEach((fn) => fn());
    this.audio.setMuted(true);
    if (this.titleRig) this.disposeObject3D(this.titleRig.root);
    this.textures.dispose();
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
    const d = 28;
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

    // Real tactical 3D weapon flashlight illuminating containers, barriers & enemies in beam
    this.flashlightSpot = new THREE.SpotLight(0xfff1d4, 58, 34, Math.PI * 0.22, 0.52, 1.35);
    this.flashlightSpot.position.set(0, 1.5, 0);
    this.flashlightSpot.castShadow = false;
    this.arenaPivot.add(this.flashlightSpot, this.flashlightSpot.target);

    // Personal close-awareness glow illuminating the immediate ~6.8m radius around the operator
    this.playerNearLight = new THREE.PointLight(0xaad4f5, 8.5, 11.5, 1.55);
    this.playerNearLight.position.set(0, 2.3, 0);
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
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.asphaltMap,
      roughnessMap: this.textures.asphaltRoughness,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.045,
      roughness: 0.92,
      metalness: 0.14,
    });
    this.wetGroundUniforms = applyWetAsphaltShader(groundMat);

    // Extended outdoor asphalt yard (200m x 200m) so edges dissolve naturally into fog
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE + 80, WORLD_SIZE + 80), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.arenaPivot.add(ground);

    const compound = createPerimeterCompound(WORLD_SIZE, this.textures);
    this.arenaPivot.add(compound);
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
    // Raycasted volumetric flashlight fan
    const coneVerts = new Float32Array((28 + 2) * 3);
    const coneIndices: number[] = [];
    for (let i = 1; i <= 28; i++) {
      coneIndices.push(0, i, i + 1);
    }
    const coneGeo = new THREE.BufferGeometry();
    coneGeo.setAttribute('position', new THREE.BufferAttribute(coneVerts, 3));
    coneGeo.setIndex(coneIndices);
    this.flashlightMat = createFlashlightConeMaterial();
    this.flashlightMesh = new THREE.Mesh(coneGeo, this.flashlightMat);
    this.flashlightMesh.position.y = 0.055;
    this.flashlightMesh.frustumCulled = false;
    this.arenaPivot.add(this.flashlightMesh);

    // Bullet Echo cyan glowing aiming arc
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(25 * 3), 3));
    this.aimArcLine = new THREE.Line(
      arcGeo,
      new THREE.LineBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.aimArcLine.frustumCulled = false;
    this.arenaPivot.add(this.aimArcLine);

    const tickGeo = new THREE.BufferGeometry();
    tickGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 3), 3));
    this.aimTickLine = new THREE.LineSegments(
      tickGeo,
      new THREE.LineBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.aimTickLine.frustumCulled = false;
    this.arenaPivot.add(this.aimTickLine);

    // Raycasted red laser sight
    const laserGeo = new THREE.BufferGeometry();
    laserGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    this.laserLine = new THREE.Line(
      laserGeo,
      new THREE.LineBasicMaterial({
        color: 0xff3b3b,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.laserLine.frustumCulled = false;
    this.arenaPivot.add(this.laserLine);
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

    // 3. Pooled incandescent bullet tracers
    const tGeo = new THREE.BoxGeometry(1.75, 0.075, 0.075);
    const tMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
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
        prevZ: 0,
        vx: 0,
        vz: 0,
        angle: 0,
        dmg: 0,
        knock: 0,
        structDmgMult: 1,
        isRocket: false,
        blastRadius: 0,
        teamId: 0,
        ownerId: -1,
        weaponName: '',
        life: 0,
        colorHex: '#ffe599',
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
    this.obstacles = [];
    this.soldiers = [];
    this.grenades = [];
    this.loots = [];
    this.fires = [];
    this.decals = [];
    this.lightningBolts = [];
    this.pendingDeathDrops = [];
    this.pendingDecals = [];
    this.hudDirty = false;
    this.deathDropSeq = 0;
    this.nearbyPickup = null;

    for (const b of this.bullets) b.active = false;
    for (const p of this.particles) p.active = false;
    for (const d of this.debrisList) d.active = false;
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

  private buildArenaAndSquads(playerClass: ClassKey): void {
    this.clearDynamicWorld();

    this.zone = {
      x: 0,
      z: 0,
      r: HALF_WORLD * 1.24,
      startR: HALF_WORLD * 1.24,
      targetX: (Math.random() - 0.5) * 20,
      targetZ: (Math.random() - 0.5) * 20,
      targetR: HALF_WORLD * 0.72,
      phase: 1,
      timer: 36,
      shrinking: false,
      dps: 4.5,
    };

    let obsId = 1;
    const canPlace = (x: number, z: number, w: number, d: number, pad = 2.8) => {
      if (Math.abs(x) + w / 2 > HALF_WORLD - 4 || Math.abs(z) + d / 2 > HALF_WORLD - 4) return false;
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
      opts: { blocksVision: boolean; destructible: boolean; hp: number; explosive?: boolean; styleIndex?: number },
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
      this.obstacleMeshes.set(obs.id, bundle);
      this.worldGroup.add(bundle.group);
    };

    // Heroic central container yard composition (echoing the reference mockup with wide tactical lanes!)
    addObs('container', -11.5, -8.5, 9.6, 3.6, 2.9, { blocksVision: true, destructible: true, hp: 340, styleIndex: 0 });
    addObs('container', 11.5, -6.5, 3.6, 9.6, 2.9, { blocksVision: true, destructible: true, hp: 340, styleIndex: 1 });
    addObs('container', -12.0, 9.5, 9.2, 3.6, 2.9, { blocksVision: true, destructible: true, hp: 340, styleIndex: 1 });
    addObs('container', 9.5, 11.0, 9.6, 3.6, 2.9, { blocksVision: true, destructible: true, hp: 340, styleIndex: 0 });
    addObs('barrier', -2.5, -6.0, 4.6, 1.0, 1.15, { blocksVision: false, destructible: true, hp: 155 });
    addObs('barrier', 5.2, 2.6, 1.0, 4.6, 1.15, { blocksVision: false, destructible: true, hp: 155 });
    addObs('crate', -5.4, 2.8, 1.9, 1.9, 1.45, { blocksVision: true, destructible: true, hp: 55 });
    addObs('barrel', -4.2, -2.6, 1.15, 1.15, 1.35, { blocksVision: false, destructible: true, hp: 38, explosive: true });
    addObs('barrel', 6.8, -1.8, 1.15, 1.15, 1.35, { blocksVision: false, destructible: true, hp: 38, explosive: true });

    // Scatter outer industrial containers (leaving guaranteed >= 3.2m wide tactical corridors!)
    let placed = 0;
    for (let tries = 0; tries < 550 && placed < 24; tries++) {
      const horiz = Math.random() > 0.5;
      const w = horiz ? 8.6 + Math.random() * 2.2 : 3.5;
      const d = horiz ? 3.5 : 8.6 + Math.random() * 2.2;
      const x = (Math.random() - 0.5) * (WORLD_SIZE - 18);
      const z = (Math.random() - 0.5) * (WORLD_SIZE - 18);
      if (canPlace(x, z, w, d, 4.4)) {
        addObs('container', x, z, w, d, 2.9, {
          blocksVision: true,
          destructible: true,
          hp: 340,
          styleIndex: placed % 3,
        });
        placed++;
      }
    }

    // Scatter destructible concrete barriers
    placed = 0;
    for (let tries = 0; tries < 400 && placed < 26; tries++) {
      const horiz = Math.random() > 0.5;
      const w = horiz ? 4.4 : 1.0;
      const d = horiz ? 1.0 : 4.4;
      const x = (Math.random() - 0.5) * (WORLD_SIZE - 14);
      const z = (Math.random() - 0.5) * (WORLD_SIZE - 14);
      if (canPlace(x, z, w, d, 2.4)) {
        addObs('barrier', x, z, w, d, 1.15, { blocksVision: false, destructible: true, hp: 155 });
        placed++;
      }
    }

    // Scatter destructible wooden crates & explosive barrels
    placed = 0;
    for (let tries = 0; tries < 360 && placed < 24; tries++) {
      const x = (Math.random() - 0.5) * (WORLD_SIZE - 14);
      const z = (Math.random() - 0.5) * (WORLD_SIZE - 14);
      if (canPlace(x, z, 1.85, 1.85, 1.8)) {
        addObs('crate', x, z, 1.85, 1.85, 1.4, { blocksVision: true, destructible: true, hp: 55 });
        placed++;
      }
    }

    placed = 0;
    for (let tries = 0; tries < 300 && placed < 24; tries++) {
      const x = (Math.random() - 0.5) * (WORLD_SIZE - 14);
      const z = (Math.random() - 0.5) * (WORLD_SIZE - 14);
      if (canPlace(x, z, 1.15, 1.15, 1.4)) {
        const explosive = Math.random() < 0.62;
        addObs('barrel', x, z, 1.15, 1.15, 1.35, {
          blocksVision: false,
          destructible: true,
          hp: explosive ? 38 : 75,
          explosive,
        });
        placed++;
      }
    }

    // ---- Loot: starter kit + cover hotspots + spaced world drops ----
    let lootId = 1;
    const lootPositions: { x: number; z: number }[] = [];
    const lootClearOf = (x: number, z: number, minDist: number) =>
      lootPositions.every((p) => dist2D(p.x, p.z, x, z) >= minDist);

    const spawnLoot = (x: number, z: number, type: LootType, weaponKey?: WeaponKey, scopeLevel?: ScopeLevel) => {
      if (!lootClearOf(x, z, 3.4)) return false;
      const bundle = createLootMesh(type, weaponKey);
      bundle.group.position.set(x, 0, z);
      this.worldGroup.add(bundle.group);
      this.loots.push({
        id: lootId++,
        x,
        z,
        type,
        weaponKey,
        scopeLevel,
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
      scopeLevel?: ScopeLevel,
    ) => {
      for (let attempt = 0; attempt < 10; attempt++) {
        const pt = this.findFreeSpotNear(cx, cz, radius);
        if (spawnLoot(pt.x, pt.z, type, weaponKey, scopeLevel)) return true;
      }
      return false;
    };

    // Player drop lane — useful kit within a short walk, not a random pile.
    const starterKit: [number, number, LootType, WeaponKey?, ScopeLevel?][] = [
      [-5.2, 5.4, 'medkit'],
      [-1.0, 7.0, 'armor'],
      [-4.0, 2.2, 'ammo'],
      [-7.0, 4.0, 'weapon', 'smg'],
      [1.2, 5.5, 'grenade'],
    ];
    for (const [lx, lz, lt, wk, sc] of starterKit) {
      trySpawnNear(lx, lz, 2.8, lt, wk, sc);
    }

    // Park loot against cover (crates / containers) so scavenging has a readable pattern.
    const coverAnchors = this.obstacles
      .filter((o) => o.type === 'crate' || o.type === 'container')
      .slice()
      .sort(() => Math.random() - 0.5);
    const coverLootCycle: LootType[] = ['ammo', 'medkit', 'armor', 'grenade', 'weapon', 'ammo', 'scope'];
    let coverLootI = 0;
    for (const obs of coverAnchors) {
      if (coverLootI >= 18) break;
      const side = coverLootI % 4;
      const ox = side === 0 ? obs.w * 0.55 + 1.2 : side === 1 ? -(obs.w * 0.55 + 1.2) : (Math.random() - 0.5) * obs.w;
      const oz = side === 2 ? obs.d * 0.55 + 1.2 : side === 3 ? -(obs.d * 0.55 + 1.2) : (Math.random() - 0.5) * obs.d;
      const t = coverLootCycle[coverLootI % coverLootCycle.length];
      const placed = trySpawnNear(
        obs.x + ox,
        obs.z + oz,
        1.8,
        t,
        t === 'weapon' ? LOOT_WEAPONS[coverLootI % LOOT_WEAPONS.length] : undefined,
        t === 'scope' ? (coverLootI % 3 === 0 ? 4 : 2) : undefined,
      );
      if (placed) coverLootI++;
    }

    // Mid/far rings — fewer, higher-value drops so the map isn't loot spam.
    const ringLoot: { r: number; count: number; table: LootType[] }[] = [
      { r: 18, count: 6, table: ['ammo', 'medkit', 'weapon', 'armor'] },
      { r: 32, count: 7, table: ['weapon', 'scope', 'ammo', 'grenade', 'armor'] },
      { r: 48, count: 5, table: ['weapon', 'scope', 'medkit', 'ammo'] },
    ];
    for (const ring of ringLoot) {
      for (let i = 0; i < ring.count; i++) {
        const ang = (i / ring.count) * Math.PI * 2 + Math.random() * 0.35;
        const rad = ring.r + (Math.random() - 0.5) * 6;
        const t = ring.table[Math.floor(Math.random() * ring.table.length)];
        trySpawnNear(
          Math.cos(ang) * rad,
          Math.sin(ang) * rad,
          4,
          t,
          t === 'weapon' ? LOOT_WEAPONS[Math.floor(Math.random() * LOOT_WEAPONS.length)] : undefined,
          t === 'scope' ? (Math.random() < 0.65 ? 2 : 4) : undefined,
        );
      }
    }

    // ---- Solo player vs bots (no ally squad) ----
    const clsKeys: ClassKey[] = ['assault', 'medic', 'tank', 'sniper'];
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
      const primaryDef = WEAPONS[cls.primary];
      const secDef = WEAPONS[cls.secondary];
      const aimAng = isPl ? -Math.PI * 0.25 : Math.atan2(-pos.z, -pos.x);
      const unit: SoldierEntity = {
        id: uid++,
        name,
        teamId,
        isPlayer: isPl,
        classKey: cKey,
        x: pos.x,
        z: pos.z,
        vx: 0,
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
        koTimer: 0,
        slots: [
          { weaponKey: cls.primary, ammo: primaryDef.mag, reserve: primaryDef.mag * 4 },
          { weaponKey: cls.secondary, ammo: secDef.mag, reserve: secDef.mag * 4 },
        ],
        activeSlot: 0,
        ownedScopes: [1],
        activeScope: 1,
        reloading: false,
        reloadTimer: 0,
        fireCooldown: 0,
        medkits: cls.medkits,
        grenades: cls.grenades,
        abilityTimer: 0,
        abilityCd: 0,
        muzzleTimer: 0,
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
        this.camFocusX = unit.x;
        this.camFocusZ = unit.z;
      }
    };

    spawnUnit(0, playerClass, -2.2, 4.2, true, 'YOU');

    // 5 bot teams × 2 = 10 bots around the yard (they also fight each other).
    const botTeams = 5;
    const botsPerTeam = 2;
    for (let teamId = 1; teamId <= botTeams; teamId++) {
      const ang = ((teamId - 1) / botTeams) * Math.PI * 2 - 0.35;
      const rad = 46 + (teamId % 2) * 8;
      const ax = Math.cos(ang) * rad;
      const az = Math.sin(ang) * rad;
      for (let m = 0; m < botsPerTeam; m++) {
        const cKey = clsKeys[(teamId + m) % clsKeys.length];
        spawnUnit(
          teamId,
          cKey,
          ax + (m === 0 ? -2.4 : 2.4),
          az + (m === 0 ? 0 : 2.2),
          false,
          CALLSIGNS[callIdx++ % CALLSIGNS.length],
        );
      }
    }
  }

  private findFreeSpotNear(cx: number, cz: number, radius: number): { x: number; z: number } {
    for (let i = 0; i < 64; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = i === 0 ? 0 : Math.random() * radius;
      const x = clamp(cx + Math.cos(ang) * r, -HALF_WORLD + 4, HALF_WORLD - 4);
      const z = clamp(cz + Math.sin(ang) * r, -HALF_WORLD + 4, HALF_WORLD - 4);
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
    d.sx = sx;
    d.sy = sy;
    d.sz = sz;
    d.life = life;
    d.color.set(colorHex);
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
    const ox = x + Math.cos(perp) * 0.28 * side;
    const oz = z + Math.sin(perp) * 0.28 * side;
    tr.active = true;
    tr.x = ox;
    tr.z = oz;
    tr.life = 5.5;
    tr.maxLife = 5.5;
    tr.mesh.position.set(ox, 0.075, oz);
    // Bootprint texture points along +X in UV; Plane rotated -PI/2 around X puts +X along +X and +Y along -Z -> rotation.y = -headingAngle
    tr.mesh.rotation.y = -headingAngle;
    tr.mat.opacity = 0.96;
    tr.mesh.visible = true;
  }

  private isEnemyVisibleToPlayer(enemy: SoldierEntity): boolean {
    const p = this.player;
    if (!p || this.phase !== 'playing') return true;
    // After player death, freeze FOW — forcing every culled enemy mesh visible hitches the GPU
    if (!p.alive) return enemy.rig.root.visible;
    const uavActive = p.classKey === 'sniper' && p.abilityTimer > 0;
    if (uavActive) return true;
    if (enemy.revealTimer > 0 && dist2D(p.x, p.z, enemy.x, enemy.z) < 34) {
      return true;
    }

    const wDef = WEAPONS[p.slots[p.activeSlot].weaponKey];
    const visRange = Math.max(18, wDef.range) * SCOPES[p.activeScope].visionMult;
    const halfCone = wDef.coneAngle * 0.58;

    if (
      isPointVisibleInDarkness({
        ox: p.x,
        oz: p.z,
        aimAngle: p.angle,
        tx: enemy.x,
        tz: enemy.z,
        nearRadius: this.NEAR_VISION_RADIUS,
        coneRange: visRange,
        halfConeAngle: halfCone,
        obstacles: this.obstacles,
        uavActive: false,
      })
    ) {
      return true;
    }

    // Living nearby squadmates also share close awareness sight
    for (const ally of this.soldiers) {
      if (ally === p || ally.teamId !== 0 || !ally.alive || ally.downed) continue;
      if (
        dist2D(ally.x, ally.z, enemy.x, enemy.z) <= 6.2 &&
        hasLineOfSightXZ(ally.x, ally.z, enemy.x, enemy.z, this.obstacles, true)
      ) {
        return true;
      }
    }
    return false;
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
      const b = createLootMesh(drop.type);
      b.group.position.set(drop.x, 0, drop.z);
      this.worldGroup.add(b.group);
      this.loots.push({
        id: drop.id,
        x: drop.x,
        z: drop.z,
        type: drop.type,
        phase: 0,
        collected: false,
        bundle: b,
      });
      spent++;
    }
  }

  private fireWeapon(s: SoldierEntity): void {
    if (!s.alive || s.downed || s.reloading || s.fireCooldown > 0) return;
    const slot = s.slots[s.activeSlot];
    const w = WEAPONS[slot.weaponKey];
    if (slot.ammo <= 0) {
      if (s.isPlayer && slot.reserve <= 0) this.audio.playDryFire();
      this.startReload(s);
      return;
    }

    slot.ammo--;
    s.fireCooldown = w.fireRate;
    s.muzzleTimer = 0.068;
    s.recoil = Math.min(0.45, w.recoil);

    const mx = s.x + Math.cos(s.angle) * 1.25;
    const mz = s.z + Math.sin(s.angle) * 1.25;
    const critMult = s.classKey === 'sniper' && s.abilityTimer > 0 ? 1.35 : 1.0;

    const aiMiss =
      !s.isPlayer && s.teamId !== 0
        ? 1.35 + (1 - this.earlyPressure()) * 1.1
        : 1;
    for (let p = 0; p < w.pellets; p++) {
      const b = this.bullets.find((item) => !item.active);
      if (!b) break;
      const spread = (Math.random() - 0.5) * s.currentSpread * aiMiss;
      const ang = s.angle + spread;
      b.active = true;
      b.x = mx;
      b.y = 1.06;
      b.z = mz;
      b.prevX = mx;
      b.prevZ = mz;
      b.vx = Math.cos(ang) * w.speed;
      b.vz = Math.sin(ang) * w.speed;
      b.angle = ang;
      b.dmg = w.dmg * critMult;
      b.knock = w.knock;
      b.structDmgMult = w.structDmgMult ?? 1.0;
      b.isRocket = !!w.isExplosive;
      b.blastRadius = w.blastRadius ?? 0;
      b.teamId = s.teamId;
      b.ownerId = s.id;
      b.weaponName = w.name;
      b.life = w.range / w.speed;
      b.colorHex = w.color;
    }

    // Muzzle flash sparks & spinning brass shell
    for (let k = 0; k < (w.isExplosive ? 10 : 4); k++) {
      const a = s.angle + (Math.random() - 0.5) * 0.7;
      const sp = 5 + Math.random() * 9;
      this.spawnParticle(mx, 1.08, mz, Math.cos(a) * sp, 0.8 + Math.random() * 2, Math.sin(a) * sp, 0.16, 0.85, '#ffe082', 4);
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
      s.revealTimer = Math.max(s.revealTimer, 0.32);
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

  private startReload(s: SoldierEntity): void {
    if (!s.alive || s.downed || s.reloading) return;
    const slot = s.slots[s.activeSlot];
    const w = WEAPONS[slot.weaponKey];
    if (slot.reserve <= 0 || slot.ammo >= w.mag) return;
    s.reloading = true;
    s.reloadTimer = w.reload;
    if (s.isPlayer) {
      this.audio.playReload();
      this.showToast('PŘEBÍJÍM TO DO PIČI...');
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
    if (!s.alive || s.downed || s.medkits <= 0 || s.hp >= s.maxHp) return;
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
  }

  private throwGrenade(s: SoldierEntity, tx: number, tz: number): void {
    if (!s.alive || s.downed || s.grenades <= 0) return;
    s.grenades--;
    const dx = tx - s.x;
    const dz = tz - s.z;
    const d = clamp(Math.hypot(dx, dz), 3, 19);
    const a = Math.atan2(dz, dx);

    const mesh = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b4d38, roughness: 0.55, metalness: 0.35 }),
    );
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3838 }));
    led.position.y = 0.22;
    mesh.add(body, led);
    mesh.position.set(s.x + Math.cos(a) * 0.8, 1.1, s.z + Math.sin(a) * 0.8);
    this.fxGroup.add(mesh);

    // Clear 0.65s+ visual telegraph ring on ground
    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(7.2, 7.6, 36),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(tx, 0.06, tz);
    this.fxGroup.add(ringMesh);

    this.grenades.push({
      x: mesh.position.x,
      y: 1.1,
      z: mesh.position.z,
      vx: Math.cos(a) * (d / 1.05),
      vy: 6.4,
      vz: Math.sin(a) * (d / 1.05),
      fuse: 1.75,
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

    if (s.classKey === 'medic') {
      this.spawnShockRing(s.x, s.z, 9.5, '#34d399');
      for (const ally of this.soldiers) {
        if (ally.alive && !ally.downed && ally.teamId === s.teamId && dist2D(s.x, s.z, ally.x, ally.z) < 9.5) {
          ally.hp = Math.min(ally.maxHp, ally.hp + 38);
          for (let i = 0; i < 8; i++) {
            const a = Math.random() * Math.PI * 2;
            this.spawnParticle(ally.x, 0.8, ally.z, Math.cos(a) * 2.5, 3, Math.sin(a) * 2.5, 0.45, 1.0, '#4ade80', -1);
          }
        }
      }
      if (s.isPlayer) this.showToast('LÉČIM VÁS KAMOŠI, NECHCIPITE!');
    } else if (s.classKey === 'tank') {
      s.armor = Math.min(s.maxArmor, s.armor + 45);
      this.spawnShockRing(s.x, s.z, 9.0, '#38bdf8');
      for (const e of this.soldiers) {
        if (!e.alive || e.teamId === s.teamId) continue;
        const d = dist2D(s.x, s.z, e.x, e.z);
        if (d < 9.0 && d > 0.1) {
          const a = Math.atan2(e.z - s.z, e.x - s.x);
          e.knockVx += Math.cos(a) * 22;
          e.knockVz += Math.sin(a) * 22;
          this.damageSoldier(e, 28, s, 'TLAKOVÁ VLNA DO PIČI', s.x, s.z);
        }
      }
      if (s.isPlayer) {
        this.trauma = Math.min(1, this.trauma + 0.55);
        this.showToast('TLAKOVÁ VLNA — TÁHNETE DO PIČI!');
      }
    } else if (s.classKey === 'sniper') {
      this.spawnShockRing(s.x, s.z, 26, '#f43f5e');
      if (s.isPlayer) this.showToast('VIDIM VÁS VŠECHNY CYPY (5.5s)');
    } else if (s.isPlayer) {
      this.spawnShockRing(s.x, s.z, 4.5, '#38bdf8');
      this.showToast('ŠTÍT NAROZENÝ — STŘÍLEJTE DO HÁJE!');
    }
    if (s.isPlayer) this.emitHud();
  }

  private damageObstacle(obs: RectObstacle, dmg: number, hitX: number, hitZ: number, owner: SoldierEntity | null): void {
    if (!obs.destructible || obs.destroyed || dmg <= 0) return;
    obs.hp -= dmg;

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

    // Visual cracked damage stage on barriers & containers
    if (obs.hp > 0 && obs.hp < obs.maxHp * 0.55) {
      const bundle = this.obstacleMeshes.get(obs.id);
      if (bundle) {
        if (obs.type === 'barrier' && bundle.primaryMat.map !== this.textures.concreteDamagedMap) {
          bundle.primaryMat.map = this.textures.concreteDamagedMap;
          bundle.primaryMat.needsUpdate = true;
        } else if (obs.type === 'container') {
          bundle.primaryMat.color.setHex(0xb8a69e);
        }
      }
    }

    if (obs.hp <= 0) {
      obs.destroyed = true;
      const bundle = this.obstacleMeshes.get(obs.id);
      if (bundle) {
        this.worldGroup.remove(bundle.group);
      }

      if (owner && owner.isPlayer) {
        this.destroyedCount++;
      }

      const dCam = dist2D(obs.x, obs.z, this.camFocusX, this.camFocusZ);

      if (obs.type === 'barrel' && obs.explosive) {
        this.explodeAt(obs.x, obs.z, 8.4, 98, owner, 'BARREL', true);
      } else if (obs.type === 'crate') {
        this.audio.playDestruction('wood', dCam);
        this.spawnDecal(obs.x, obs.z, 2.8, 'rubble');
        for (let i = 0; i < 14; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 3.2 + Math.random() * 6.5;
          this.spawnDebris(obs.x, 0.8, obs.z, Math.cos(a) * sp, 3 + Math.random() * 4.5, Math.sin(a) * sp, 0.55, 0.1, 0.16, '#7a5a3a', 5.0);
        }
        // Crates drop bonus tactical loot!
        if (Math.random() < 0.72) {
          const dropList: LootType[] = ['medkit', 'armor', 'ammo', 'grenade', 'weapon', 'scope'];
          const pick = dropList[Math.floor(Math.random() * dropList.length)];
          const b = createLootMesh(
            pick,
            pick === 'weapon' ? LOOT_WEAPONS[Math.floor(Math.random() * LOOT_WEAPONS.length)] : undefined,
          );
          b.group.position.set(obs.x, 0, obs.z);
          this.worldGroup.add(b.group);
          this.loots.push({
            id: 9000 + obs.id,
            x: obs.x,
            z: obs.z,
            type: pick,
            weaponKey: pick === 'weapon' ? LOOT_WEAPONS[Math.floor(Math.random() * LOOT_WEAPONS.length)] : undefined,
            scopeLevel: pick === 'scope' ? 2 : undefined,
            phase: 0,
            collected: false,
            bundle: b,
          });
        }
      } else if (obs.type === 'barrier') {
        this.audio.playDestruction('concrete', dCam);
        this.spawnDecal(obs.x, obs.z, 3.8, 'rubble');
        for (let i = 0; i < 16; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 2.8 + Math.random() * 6.2;
          this.spawnDebris(obs.x, 0.7, obs.z, Math.cos(a) * sp, 3 + Math.random() * 4, Math.sin(a) * sp, 0.34, 0.24, 0.28, '#8d96a0', 6.0);
        }
      } else if (obs.type === 'container') {
        this.audio.playDestruction('metal', dCam);
        this.spawnDecal(obs.x, obs.z, Math.max(obs.w, obs.d) * 0.92, 'scorch');
        this.spawnShockRing(obs.x, obs.z, 7.5, '#fb923c');
        for (let i = 0; i < 24; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 4 + Math.random() * 9;
          this.spawnDebris(
            obs.x + (Math.random() - 0.5) * obs.w * 0.5,
            1.2,
            obs.z + (Math.random() - 0.5) * obs.d * 0.5,
            Math.cos(a) * sp,
            4 + Math.random() * 6,
            Math.sin(a) * sp,
            0.75,
            0.14,
            0.48,
            obs.styleIndex === 0 ? '#7a3528' : '#2b495e',
            6.5,
          );
        }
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
    const dCam = dist2D(x, z, this.camFocusX, this.camFocusZ);
    this.audio.playExplosion(dCam);

    if (dCam < 38) {
      const factor = 1 - dCam / 38;
      this.trauma = Math.min(1, this.trauma + 0.85 * factor);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.045 * factor);
      this.blastLight.position.set(x, 2.4, z);
      this.blastLightIntensity = 36;
      triggerHaptic([35, 20, 45]);
    }

    this.spawnDecal(x, z, radius * 0.85, 'scorch');
    this.spawnShockRing(x, z, radius, '#ff9f43');
    this.spawnSonarRipple(x, z, radius * 1.4, true);

    for (let i = 0; i < 36; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 5 + Math.random() * 14;
      const col = i % 3 === 0 ? '#fff3b0' : i % 2 === 0 ? '#ff9f43' : '#ef4444';
      this.spawnParticle(x, 0.8, z, Math.cos(a) * sp, 3 + Math.random() * 8, Math.sin(a) * sp, 0.45 + Math.random() * 0.35, 1.4 + Math.random() * 1.1, col, 11);
    }

    if (spawnFire) {
      const fireMesh = new THREE.Mesh(
        new THREE.CircleGeometry(2.6, 20),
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
        this.damageSoldier(s, maxDmg * falloff, owner, label, x, z);
      }
    }

    // Blast destructible terrain & chain-detonate barrels
    for (const obs of this.obstacles) {
      if (!obs.destructible || obs.destroyed) continue;
      const nx = clamp(x, obs.minX, obs.maxX);
      const nz = clamp(z, obs.minZ, obs.maxZ);
      const d = dist2D(x, z, nx, nz);
      if (d < radius * 1.05) {
        const falloff = 1 - (d / (radius * 1.05)) * 0.5;
        this.damageObstacle(obs, maxDmg * 1.85 * falloff, nx, nz, owner);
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
  ): void {
    if (!target.alive) return;
    const isStormOrFire = weaponName === 'BOUŘE' || weaponName === 'OHEŇ' || weaponName === 'BOUŘE DO PIČI' || weaponName === 'OHEŇ KURVA';
    const shieldActive =
      (target.classKey === 'assault' || target.classKey === 'tank') && target.abilityTimer > 0;

    target.hitFlash = 0.1;

    // Soft early-match incoming damage so the opening isn't a meat grinder.
    if (target.isPlayer && attacker && attacker.teamId !== 0 && !isStormOrFire) {
      amount *= 0.48 + 0.52 * this.earlyPressure();
    }

    if (target.isPlayer && srcX !== null && srcZ !== null && !isStormOrFire) {
      const worldAngle = Math.atan2(srcZ - target.z, srcX - target.x);
      // Screen-up is the player's facing (arena is spun so facing stays up-screen).
      this.hitIndicators.push({
        id: this.hitSeq++,
        angle: normalizeAngle(worldAngle - target.angle),
        alpha: 1,
        life: 0.6,
        maxLife: 0.6,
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

    if (target.downed) {
      target.bleedHp -= amount * 1.1;
      if (target.bleedHp <= 0) {
        this.eliminateSoldier(target, attacker, weaponName);
      }
      return;
    }

    const res = calculateDamageImpact({
      hp: target.hp,
      armor: target.armor,
      incomingDamage: amount,
      shieldActive,
      ignoreArmor: isStormOrFire,
    });
    target.hp = res.hpAfter;
    target.armor = res.armorAfter;

    if (attacker && attacker.isPlayer && target.teamId !== 0) {
      this.audio.playHitmarker(res.downedOrEliminated);
    }

    if (res.downedOrEliminated) {
      const standingMate = this.soldiers.some(
        (m) => m !== target && m.alive && !m.downed && m.teamId === target.teamId,
      );
      if (standingMate) {
        target.downed = true;
        target.bleedHp = 100;
        target.reviveProgress = 0;
        target.reloading = false;
        this.syncSoldierWeaponMesh(target);
        // Keep sim/camera moving — hitstop on the downed frame feels like a freeze
        if (target.isPlayer) {
          this.hitstopTimer = 0;
          this.hudDirty = true;
          // Defer stinger so it doesn't stack with hurt SFX / React work on this frame
          const audio = this.audio;
          queueMicrotask(() => {
            audio.playDowned();
            audio.playQuip('downed', true);
          });
        } else if (target.teamId === 0) {
          this.hudDirty = true;
        }
        if (target.teamId === 0) {
          this.showToast(target.isPlayer ? 'LEŽÍŠ V PIČI! ČEKEJ NA KAMOŠE' : `${target.name} LEŽÍ JAKO CYP — OŽIV HO!`);
        }
      } else {
        this.eliminateSoldier(target, attacker, weaponName);
      }
    }
  }

  private eliminateSoldier(target: SoldierEntity, attacker: SoldierEntity | null, weaponName: string): void {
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
    }

    // Lightweight pooled particles only — decals + loot meshes are deferred off this frame
    this.queueDecal(target.x, target.z, 2.2, 'blood');
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 2.5 + Math.random() * 6.5;
      this.spawnParticle(target.x, 0.9, target.z, Math.cos(a) * sp, 2 + Math.random() * 4, Math.sin(a) * sp, 0.42, 1.0, '#ef4444', 12);
    }

    // Queue loot burst — createLootMesh allocates ShaderMaterials and hitches if sync on death
    const dropSpecs: [number, number, LootType][] = [
      [-0.8, 0.6, 'ammo'],
      [0.8, -0.5, 'medkit'],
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

    if (attacker && attacker.isPlayer && target.teamId !== 0) {
      this.kills++;
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
      this.trauma = Math.min(1, this.trauma + 0.35);
      this.audio.playQuip('kill');
      this.showToast(this.kills >= 3 ? `MASAKR PIČO (${this.kills})!` : `${target.name} DOSTAL DO PIČI`);
    }

    // Wipe remaining downed members if last standing member of squad fell (state only — no mesh/loot work)
    const anyStanding = this.soldiers.some((m) => m.alive && !m.downed && m.teamId === target.teamId);
    if (!anyStanding) {
      for (const m of this.soldiers) {
        if (m.alive && m.downed && m.teamId === target.teamId) {
          m.alive = false;
          m.downed = false;
          m.koTimer = 0.5;
          m.rig.hpBarGroup.visible = false;
          m.rig.downedRing.visible = false;
          m.rig.reviveRing.visible = false;
        }
      }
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
      const oldKey = s.slots[s.activeSlot].weaponKey;
      const newW = WEAPONS[loot.weaponKey];
      s.slots[s.activeSlot] = {
        weaponKey: loot.weaponKey,
        ammo: newW.mag,
        reserve: newW.isExplosive ? 4 : newW.mag * 4,
      };
      s.reloading = false;
      this.syncSoldierWeaponMesh(s);

      // Remove picked loot & drop old weapon if non-starter pistol
      loot.collected = true;
      this.worldGroup.remove(loot.bundle.group);
      if (oldKey !== 'g18') {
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
    } else if (loot.type === 'scope' && loot.scopeLevel) {
      if (!s.ownedScopes.includes(loot.scopeLevel)) {
        s.ownedScopes.push(loot.scopeLevel);
        s.ownedScopes.sort((a, b) => a - b);
      }
      s.activeScope = loot.scopeLevel;
      loot.collected = true;
      this.worldGroup.remove(loot.bundle.group);
      this.audio.playPickup(true);
      this.showToast(`OPTIKA ${loot.scopeLevel}x NASADĚNÁ TY VOLE`);
      this.nearbyPickup = null;
      this.emitHud();
    }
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
      const helper = this.soldiers.find((m) => m.alive && !m.downed && m.teamId === s.teamId);
      if (helper) {
        const a = Math.atan2(helper.z - s.z, helper.x - s.x);
        s.vx = Math.cos(a) * 2.2;
        s.vz = Math.sin(a) * 2.2;
      }
      return;
    }

    if (s.hp < s.maxHp * 0.52 && s.medkits > 0) this.useMedkit(s);
    if (s.hp < s.maxHp * 0.6 && s.abilityCd <= 0) this.activateAbility(s);

    // Priority 1: Revive downed squadmate
    let downedMate: SoldierEntity | null = null;
    for (const m of this.soldiers) {
      if (m.alive && m.downed && m.teamId === s.teamId) {
        if (!downedMate || dist2D(s.x, s.z, m.x, m.z) < dist2D(s.x, s.z, downedMate.x, downedMate.z)) {
          downedMate = m;
        }
      }
    }

    // Find closest enemy in sight (shorter leash early so the drop stays playable)
    const pressure = this.earlyPressure();
    let enemy: SoldierEntity | null = null;
    const baseSight = cls.aiPolicy === 'kiter' ? 32 : 25;
    let bestD = baseSight * (0.52 + 0.48 * pressure);
    for (const other of this.soldiers) {
      if (!other.alive || other.teamId === s.teamId) continue;
      const d = dist2D(s.x, s.z, other.x, other.z);
      if (d < bestD && hasLineOfSightXZ(s.x, s.z, other.x, other.z, this.obstacles, true)) {
        bestD = d;
        enemy = other;
      }
    }

    const outOfZone = dist2D(s.x, s.z, this.zone.x, this.zone.z) > this.zone.r - 5;
    let mx = 0;
    let mz = 0;

    if (downedMate && (!enemy || bestD > 11 || cls.aiPolicy === 'medic')) {
      const d = dist2D(s.x, s.z, downedMate.x, downedMate.z);
      if (d > 1.8) {
        const a = Math.atan2(downedMate.z - s.z, downedMate.x - s.x);
        mx = Math.cos(a);
        mz = Math.sin(a);
        s.targetAngle = a;
      }
    } else if (outOfZone) {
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

      // 4 distinct movement policies (Flanker, Kiter, Suppressor, Medic)
      const strafeAng = ang + (Math.PI / 2) * ai.strafeDir;
      if (cls.aiPolicy === 'kiter') {
        const rad = bestD < 16 ? -0.85 : bestD > 24 ? 0.55 : 0;
        mx = Math.cos(strafeAng) * 0.55 + Math.cos(ang) * rad;
        mz = Math.sin(strafeAng) * 0.55 + Math.sin(ang) * rad;
      } else if (cls.aiPolicy === 'suppressor') {
        const rad = bestD > 9 ? 0.85 : -0.25;
        mx = Math.cos(strafeAng) * 0.4 + Math.cos(ang) * rad;
        mz = Math.sin(strafeAng) * 0.4 + Math.sin(ang) * rad;
      } else if (cls.aiPolicy === 'medic') {
        const rad = bestD < 12 ? -0.55 : bestD > 17 ? 0.45 : 0;
        mx = Math.cos(strafeAng) * 0.82 + Math.cos(ang) * rad;
        mz = Math.sin(strafeAng) * 0.82 + Math.sin(ang) * rad;
      } else {
        const rad = bestD > 14 ? 0.65 : bestD < 8 ? -0.45 : 0.15;
        mx = Math.cos(strafeAng) * 0.9 + Math.cos(ang) * rad;
        mz = Math.sin(strafeAng) * 0.9 + Math.sin(ang) * rad;
      }

      // Fair attack token pool: only N enemies shoot simultaneously at player
      const targetingPlayer = enemy.isPlayer;
      const grace = targetingPlayer && this.matchAge() < 14;
      const aimTol = targetingPlayer ? 0.1 + 0.14 * pressure : 0.25;
      const canShoot =
        !grace && (!targetingPlayer || attackTokens.remaining > 0);
      if (
        canShoot &&
        Math.abs(normalizeAngle(ang - s.angle)) < aimTol &&
        bestD <= w.range * (targetingPlayer ? 0.82 + 0.18 * pressure : 1)
      ) {
        if (targetingPlayer) attackTokens.remaining--;
        this.fireWeapon(s);
      }

      if (
        !grace &&
        pressure > 0.35 &&
        s.grenades > 0 &&
        ai.grenadeCd <= 0 &&
        bestD > 8 &&
        bestD < 17
      ) {
        this.throwGrenade(s, enemy.x, enemy.z);
        ai.grenadeCd = 12 + Math.random() * 8;
      }
    } else if (s.teamId === 0 && this.player && this.player.alive) {
      // Friendly squad stays in crisp tactical formation around player
      const off = s.name.endsWith('2') ? this.player.angle + 2.2 : this.player.angle - 2.2;
      const gx = this.player.x + Math.cos(off) * 4.4;
      const gz = this.player.z + Math.sin(off) * 4.4;
      if (dist2D(s.x, s.z, gx, gz) > 2.2) {
        const a = Math.atan2(gz - s.z, gx - s.x);
        mx = Math.cos(a);
        mz = Math.sin(a);
        s.targetAngle = a;
      } else {
        s.targetAngle = this.player.angle;
      }
    } else {
      if (ai.alertTimer > 0) {
        ai.goalX = ai.alertX;
        ai.goalZ = ai.alertZ;
      } else if (ai.thinkTimer <= 0 || dist2D(s.x, s.z, ai.goalX, ai.goalZ) < 2.6) {
        const a = Math.random() * Math.PI * 2;
        const rr = Math.random() * Math.max(8, this.zone.r * 0.72);
        ai.goalX = clamp(this.zone.x + Math.cos(a) * rr, -HALF_WORLD + 6, HALF_WORLD - 6);
        ai.goalZ = clamp(this.zone.z + Math.sin(a) * rr, -HALF_WORLD + 6, HALF_WORLD - 6);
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
      // Local obstacle steering avoidance
      const ahead = raycastObstaclesXZ(s.x, s.z, s.x + mx * 2.2, s.z + mz * 2.2, this.obstacles, false);
      if (ahead) {
        const px = -mz * ai.strafeDir;
        const pz = mx * ai.strafeDir;
        mx = px;
        mz = pz;
      }
      const spd = s.speed * (s.teamId === 0 ? 0.88 : 0.74);
      s.vx = mx * spd;
      s.vz = mz * spd;
    } else {
      s.vx *= 0.8;
      s.vz *= 0.8;
    }
    s.angle = dampAngle(s.angle, s.targetAngle, 6.2, dt);
  }

  // =========================================================================
  // MAIN SIMULATION TICK & RENDER
  // =========================================================================
  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (sync) gl.flush();
    let polls = 0;
    const poll = () => {
      if (this.disposed) return;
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

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastPerfTime) / 1000);
    this.lastPerfTime = now;
    const dt = Math.min(rawDt, 0.05);

    this.elapsedTime += dt;

    if (this.phase === 'title') {
      this.updateTitleShowcase(dt);
    } else if (this.phase === 'playing') {
      this.updatePlaying(dt);
    }

    this.updateVisualShadersAndCamera(dt);
    this.renderFrame(dt);

    // After paint: spread death loot/decal allocations so the downed/elim frame stays smooth
    if (this.phase === 'playing' || this.pendingDeathDrops.length > 0 || this.pendingDecals.length > 0) {
      this.flushDeferredDeathFx(1);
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
      l.bundle.iconGroup.position.y = 0.65 + Math.sin(l.phase) * 0.14;
      l.bundle.iconGroup.rotation.y += dt * 1.4;
      l.bundle.beaconMat.uniforms.uTime.value = this.elapsedTime;
    }
    this.updateStormLightning(dt);
  }

  private updatePlaying(dt: number): void {
    // Real-time feedback timers tick even during hitstop freeze!
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dt * 2.2);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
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

    // Sim-level hitstop freeze frame
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    // 1. Storm Zone Shrinking (deliberate tactical pace)
    this.zone.timer -= dt;
    if (!this.zone.shrinking) {
      if (this.zone.timer <= 0) {
        this.zone.shrinking = true;
        this.zone.timer = 26;
        this.audio.playZoneWarn();
        this.audio.playQuip('zone', true);
        this.showToast('BOUŘE SE ZAVÍRÁ TY PIČO — UTEČ!');
      }
    } else {
      const shrinkSpeed = (this.zone.startR - this.zone.targetR) / 26;
      this.zone.r = Math.max(this.zone.targetR, this.zone.r - shrinkSpeed * dt);
      this.zone.x = lerp(this.zone.x, this.zone.targetX, dt * 0.1);
      this.zone.z = lerp(this.zone.z, this.zone.targetZ, dt * 0.1);
      if (this.zone.timer <= 0) {
        this.zone.shrinking = false;
        this.zone.phase++;
        this.zone.startR = this.zone.r;
        this.zone.targetR = Math.max(7, this.zone.r * 0.58);
        this.zone.targetX = clamp(this.zone.x + (Math.random() - 0.5) * 14, -HALF_WORLD + 16, HALF_WORLD - 16);
        this.zone.targetZ = clamp(this.zone.z + (Math.random() - 0.5) * 14, -HALF_WORLD + 16, HALF_WORLD - 16);
        this.zone.timer = 28;
        this.zone.dps = Math.min(15, 4.5 + this.zone.phase * 2.0);
      }
    }
    this.updateStormLightning(dt);

    // 2. Player input — battle-royale touch model:
    //    facing is world yaw; the arena pivot spins under a fixed screen-up camera;
    //    right stick yaws facing (world rotates); left stick moves screen-relative.
    const p = this.player;
    if (p && p.alive) {
      if (this.isTouchDevice) {
        // Right pad → proportional look from finger movement (hold still = no turn).
        if (this.rightStick.active || this.rightStick.lookDeltaX !== 0) {
          p.angle = applyTouchLookDeltaYaw(
            p.angle,
            this.rightStick.lookDeltaX,
            TOUCH_LOOK_RAD_PER_PX,
          );
          p.targetAngle = p.angle;
          this.rightStick.lookDeltaX = 0;
        }
        this.camYaw = touchCameraYawFromFacing(p.angle);
        _camForward.set(Math.cos(this.camYaw), 0, Math.sin(this.camYaw));
        _camRight.set(-_camForward.z, 0, _camForward.x);
      } else {
        this.camera.getWorldDirection(_camForward);
        _camForward.y = 0;
        _camForward.normalize();
        _camRight.set(-_camForward.z, 0, _camForward.x);
      }

      let screenX = 0;
      let screenY = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) screenY += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) screenY -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) screenX += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) screenX -= 1;

      if (this.leftStick.active) {
        screenX = this.leftStick.dx;
        screenY = -this.leftStick.dy;
      }

      const len = Math.hypot(screenX, screenY);
      if (len > 1) {
        screenX /= len;
        screenY /= len;
      }

      const backPedalMult = screenY < -0.25 ? 0.84 : 1.0;
      const spd = p.downed
        ? 2.1
        : p.speed * backPedalMult * (p.classKey === 'medic' && p.abilityTimer > 0 ? 1.15 : 1.0);

      if (len > 0.06) {
        // Touch: BR screen-relative move via facing. Desktop: camera-basis move.
        const moveFacing = this.isTouchDevice ? p.angle : Math.atan2(_camForward.z, _camForward.x);
        const worldMove = this.isTouchDevice
          ? moveInputToWorldXZ(screenX, screenY, moveFacing)
          : {
              x: _camRight.x * screenX + _camForward.x * screenY,
              z: _camRight.z * screenX + _camForward.z * screenY,
            };
        p.vx = damp(p.vx, worldMove.x * spd, 11, dt);
        p.vz = damp(p.vz, worldMove.z * spd, 11, dt);
      } else {
        p.vx = damp(p.vx, 0, 11, dt);
        p.vz = damp(p.vz, 0, 11, dt);
      }

      if (!p.downed) {
        const wDef = WEAPONS[p.slots[p.activeSlot].weaponKey];

        if (this.isTouchDevice) {
          // Hard lock: character + flashlight/aim cone always face screen-up.
          p.targetAngle = p.angle;
          this.camYaw = touchCameraYawFromFacing(p.angle);
        } else if (this.mouse.active) {
          const rect = this.renderer.domElement.getBoundingClientRect();
          _ndc.x = ((this.mouse.x - rect.left) / Math.max(1, rect.width)) * 2 - 1;
          _ndc.y = -((this.mouse.y - rect.top) / Math.max(1, rect.height)) * 2 + 1;
          _raycaster.setFromCamera(_ndc, this.camera);
          if (_raycaster.ray.intersectPlane(_groundPlane, _planeHit)) {
            p.targetAngle = Math.atan2(_planeHit.z - p.z, _planeHit.x - p.x);
            // Snappy aim — slow damp felt like the gun was stuck in mud.
            const aimDelta = Math.abs(normalizeAngle(p.targetAngle - p.angle));
            p.angle = dampAngle(p.angle, p.targetAngle, aimDelta > 0.7 ? 38 : 26, dt);
          }
        } else if (!this.isTouchDevice && len > 0.14) {
          // Keyboard-only: turn toward walk direction (touch never rotates from movement)
          const moveAng = Math.atan2(p.vz, p.vx);
          p.targetAngle = moveAng;
          p.angle = dampAngle(p.angle, p.targetAngle, 16, dt);
        }

        // Touch: fire only via auto when a hostile is inside the current aim cone + LOS.
        // Desktop: mouse click still fires manually; auto-fire remains optional.
        let wantFire = !this.isTouchDevice && this.mouse.down;
        if (!wantFire && this.autoFire) {
          const autoTarget = this.findAutoAimTarget(p, p.angle, wDef.coneAngle * 0.48, wDef.range);
          if (autoTarget !== null) wantFire = true;
        }
        if (wantFire) {
          this.fireWeapon(p);
        }
        // Drive right-stick visual "firing" from actual auto-fire, not stick pressure
        if (this.isTouchDevice) {
          this.rightStick.firing = wantFire && this.rightStick.active;
        }
      }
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

      if (!s.isPlayer) {
        this.updateAI(s, dt, attackTokens);
      }

      s.x = clamp(s.x + (s.vx + s.knockVx) * dt, -HALF_WORLD + 1.5, HALF_WORLD - 1.5);
      s.z = clamp(s.z + (s.vz + s.knockVz) * dt, -HALF_WORLD + 1.5, HALF_WORLD - 1.5);
      s.knockVx *= Math.pow(0.02, dt);
      s.knockVz *= Math.pow(0.02, dt);

      for (const o of this.obstacles) {
        resolveCircleRectXZ(s, s.radius, o);
      }

      const speedMag = Math.hypot(s.vx, s.vz);
      s.walkDist += speedMag * dt;

      const wDef = WEAPONS[s.slots[s.activeSlot].weaponKey];
      const targetSpread = speedMag > 1.5 ? wDef.spreadMove : wDef.spreadStill;
      s.currentSpread = damp(s.currentSpread, targetSpread, 9, dt);

      // Footstep sonar ripples & out-of-sight directional enemy bootprint tracks!
      if (!s.downed && speedMag > 1.2) {
        s.footstepTimer -= dt;
        if (s.footstepTimer <= 0) {
          s.footstepTimer = 0.46;
          s.stepSide = s.stepSide === 1 ? -1 : 1;
          const stepDist = dist2D(s.x, s.z, this.camFocusX, this.camFocusZ);
          if (s.isPlayer || stepDist < 18) {
            this.audio.playFootstep(stepDist, s.isPlayer);
          }
          if (s.teamId === 0) {
            this.spawnSonarRipple(s.x, s.z, 2.2, false);
          } else if (this.player && this.player.alive) {
            const distToPl = dist2D(this.player.x, this.player.z, s.x, s.z);
            const enemyVisible = this.isEnemyVisibleToPlayer(s);
            if (!enemyVisible && distToPl <= 32) {
              const heading = Math.atan2(s.vz, s.vx);
              this.spawnEnemyTrack(s.x, s.z, heading, s.stepSide);
              this.spawnSonarRipple(s.x, s.z, 2.8, true);
            } else if (enemyVisible) {
              this.spawnSonarRipple(s.x, s.z, 2.4, true);
            }
          }
        }
      }

      // Downed bleed-out & Squad Revive
      if (s.downed) {
        let reviver: SoldierEntity | null = null;
        for (const m of this.soldiers) {
          if (m !== s && m.alive && !m.downed && m.teamId === s.teamId && dist2D(s.x, s.z, m.x, m.z) < 3.0) {
            reviver = m;
            break;
          }
        }
        if (reviver) {
          s.reviveProgress += (dt / 2.8) * CLASSES[reviver.classKey].reviveMult;
          if (s.reviveProgress >= 1) {
            s.downed = false;
            s.hp = Math.round(s.maxHp * 0.58);
            s.reviveProgress = 0;
            this.syncSoldierWeaponMesh(s);
            if (reviver.isPlayer) {
              this.revives++;
              this.audio.playRevive();
              this.showToast(`${s.name} VSTAL Z PIČI!`);
            } else if (s.isPlayer) {
              this.audio.playRevive();
              this.showToast('VSTÁVEJ CYPU, ŽIJEŠ!');
            }
          }
        } else {
          s.reviveProgress = Math.max(0, s.reviveProgress - dt * 0.4);
          s.bleedHp -= 5.0 * dt;
          if (s.bleedHp <= 0) {
            this.eliminateSoldier(s, null, 'VYKRVÁCEL JAK CYP');
            continue;
          }
        }
      }

      // Cooldowns & Reload
      if (s.fireCooldown > 0) s.fireCooldown -= dt;
      if (s.muzzleTimer > 0) s.muzzleTimer -= dt;
      if (s.revealTimer > 0) s.revealTimer = Math.max(0, s.revealTimer - dt);
      if (s.recoil > 0) s.recoil = Math.max(0, s.recoil - dt * 2.2);
      if (s.hitFlash > 0) s.hitFlash -= dt;
      if (s.abilityTimer > 0) s.abilityTimer -= dt;
      if (s.abilityCd > 0) s.abilityCd = Math.max(0, s.abilityCd - dt);

      if (s.reloading && !s.downed) {
        s.reloadTimer -= dt;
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
          if (distSq2D(s.x, s.z, l.x, l.z) < 2.2 * 2.2) {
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
                  this.nearbyPickup = l;
                }
              } else if (Math.random() < 0.08) {
                const nw = WEAPONS[l.weaponKey];
                s.slots[0] = { weaponKey: l.weaponKey, ammo: nw.mag, reserve: nw.mag * 4 };
                this.syncSoldierWeaponMesh(s);
                l.collected = true;
                this.worldGroup.remove(l.bundle.group);
              }
            } else if (l.type === 'scope' && l.scopeLevel) {
              if (s.isPlayer) {
                if (!s.ownedScopes.includes(l.scopeLevel)) {
                  s.ownedScopes.push(l.scopeLevel);
                  s.ownedScopes.sort((a, b) => a - b);
                  s.activeScope = l.scopeLevel;
                  l.collected = true;
                  this.worldGroup.remove(l.bundle.group);
                  this.audio.playPickup(true);
                  this.showToast(`OPTIKA ${l.scopeLevel}x ČÓRNUTÁ!`);
                }
              } else {
                l.collected = true;
                this.worldGroup.remove(l.bundle.group);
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
              }
              if (taken) {
                l.collected = true;
                this.worldGroup.remove(l.bundle.group);
                if (s.isPlayer) this.audio.playPickup(false, l.type === 'armor');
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
      b.prevZ = b.z;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.life -= dt;

      if (b.isRocket) {
        this.spawnParticle(b.x, 1.05, b.z, -b.vx * 0.08, 0.5, -b.vz * 0.08, 0.25, 1.15, '#ffae42', -1.5);
      }

      let remove = b.life <= 0 || Math.abs(b.x) > HALF_WORLD || Math.abs(b.z) > HALF_WORLD;
      let rocketDetonate = b.isRocket && remove;
      const owner = this.soldiers.find((u) => u.id === b.ownerId) ?? null;

      if (!remove) {
        const hit = raycastObstaclesXZ(b.prevX, b.prevZ, b.x, b.z, this.obstacles, false);
        if (hit) {
          remove = true;
          b.x = hit.x;
          b.z = hit.z;
          if (b.isRocket) {
            rocketDetonate = true;
          } else {
            const dCam = dist2D(hit.x, hit.z, this.camFocusX, this.camFocusZ);
            this.audio.playRicochet(dCam);
            for (let k = 0; k < 6; k++) {
              const a = Math.atan2(hit.nz, hit.nx) + (Math.random() - 0.5) * 1.4;
              const sp = 5 + Math.random() * 9;
              this.spawnParticle(hit.x, 1.0, hit.z, Math.cos(a) * sp, 1.5 + Math.random() * 3.5, Math.sin(a) * sp, 0.22, 0.85, '#ffe082', 12);
            }
            const chipMult = hit.obs.type === 'crate' ? 1.1 : hit.obs.type === 'barrier' ? 0.72 : 0.32;
            this.damageObstacle(hit.obs, b.dmg * b.structDmgMult * chipMult, hit.x, hit.z, owner);
          }
        }
      }

      if (!remove) {
        for (const s of this.soldiers) {
          if (!s.alive || s.teamId === b.teamId) continue;
          if (distSq2D(b.x, b.z, s.x, s.z) < (s.radius + 0.26) ** 2) {
            remove = true;
            if (b.isRocket) {
              rocketDetonate = true;
            } else {
              s.knockVx += Math.cos(b.angle) * b.knock;
              s.knockVz += Math.sin(b.angle) * b.knock;
              this.damageSoldier(s, b.dmg, owner, b.weaponName, owner?.x ?? b.prevX, owner?.z ?? b.prevZ);
              for (let k = 0; k < 5; k++) {
                const a = b.angle + (Math.random() - 0.5) * 1.1;
                this.spawnParticle(b.x, 1.0, b.z, Math.cos(a) * 5, 1.8, Math.sin(a) * 5, 0.22, 0.85, s.armor > 0 ? '#38bdf8' : '#ef4444', 10);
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
        _pos.set(b.x, b.y, b.z);
        _euler.set(0, -b.angle, 0);
        _quat.setFromEuler(_euler);
        _scale.set(b.isRocket ? 1.45 : 1.0, b.isRocket ? 2.6 : 1.0, b.isRocket ? 2.6 : 1.0);
        _mat4.compose(_pos, _quat, _scale);
        this.tracerInst.setMatrixAt(i, _mat4);
        this.tracerInst.setColorAt(i, _color.set(b.colorHex));
      }
    }
    this.tracerInst.instanceMatrix.needsUpdate = true;
    if (this.tracerInst.instanceColor) this.tracerInst.instanceColor.needsUpdate = true;

    // 5. Grenades
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      const nx = g.x + g.vx * dt;
      const nz = g.z + g.vz * dt;
      if (raycastObstaclesXZ(g.x, g.z, nx, nz, this.obstacles, true)) {
        g.vx *= -0.45;
        g.vz *= -0.45;
      } else {
        g.x = nx;
        g.z = nz;
      }
      g.vy -= 18 * dt;
      g.y += g.vy * dt;
      if (g.y < 0.22) {
        g.y = 0.22;
        g.vy *= -0.42;
        g.vx *= 0.65;
        g.vz *= 0.65;
      }
      g.mesh.position.set(g.x, g.y, g.z);
      g.mesh.rotation.x += dt * 7;
      g.ringMesh.position.set(g.x, 0.06, g.z);
      (g.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.25 + (1 - clamp(g.fuse / 1.45, 0, 1)) * 0.45;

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

    const pl = this.player;
    const plW = pl ? WEAPONS[pl.slots[pl.activeSlot].weaponKey] : WEAPONS.m4a1;
    const plVisRange = pl ? Math.max(18, plW.range) * SCOPES[pl.activeScope].visionMult : 26;
    const plHalfCone = plW.coneAngle * 0.58;
    const plUav = !!pl && pl.alive && pl.classKey === 'sniper' && pl.abilityTimer > 0;

    for (const l of this.loots) {
      if (l.collected) continue;
      l.phase += dt * 3.0;
      l.bundle.iconGroup.position.y = 0.65 + Math.sin(l.phase) * 0.14;
      l.bundle.iconGroup.rotation.y += dt * 1.4;
      l.bundle.beaconMat.uniforms.uTime.value = this.elapsedTime;
      l.bundle.beaconMat.uniforms.uHighlight.value = l === this.nearbyPickup ? 1 : 0;

      // Only reveal loot within close awareness radius or flashlight beam
      if (pl && pl.alive) {
        l.bundle.group.visible = isPointVisibleInDarkness({
          ox: pl.x,
          oz: pl.z,
          aimAngle: pl.angle,
          tx: l.x,
          tz: l.z,
          nearRadius: this.NEAR_VISION_RADIUS + 1.4,
          coneRange: plVisRange,
          halfConeAngle: plHalfCone + 0.08,
          obstacles: this.obstacles,
          uavActive: plUav,
        });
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
    rig.root.position.set(s.x, 0, s.z);
    // Quaternius bodyPivot already has -90° face-fix; keep facing on the outer yaw only.
    const faceBase = rig.quaternius ? -Math.PI / 2 : 0;
    if (rig.quaternius) {
      // Facing is applied on root so the model's built-in -90° offset stays intact.
      rig.root.rotation.y = -s.angle;
      rig.bodyPivot.rotation.y = faceBase;
    } else {
      rig.bodyPivot.rotation.y = -s.angle;
    }

    const speedMag = Math.hypot(s.vx, s.vz);
    if (rig.quaternius) {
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

    if (!rig.quaternius) {
      rig.weaponPivot.position.x = 0.16 - s.recoil * 0.45;
    }
    rig.muzzleFlash.visible = s.muzzleTimer > 0 && !s.downed;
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

    // Ability shield / aura dome
    rig.shieldDome.visible = s.abilityTimer > 0 && (s.classKey === 'assault' || s.classKey === 'tank' || s.classKey === 'medic');
    if (rig.shieldDome.visible) {
      rig.shieldDome.rotation.y += dt * 1.8;
      rig.shieldDome.scale.setScalar(1 + Math.sin(this.elapsedTime * 10) * 0.04);
    }

    // Downed / Revive rings
    rig.downedRing.visible = s.downed;
    rig.reviveRing.visible = s.downed && s.reviveProgress > 0;
    if (rig.reviveRing.visible) {
      rig.reviveRing.scale.setScalar(0.6 + s.reviveProgress * 0.55);
    }

    // UAV sniper scan ring on enemies
    const uavActive = !!this.player && this.player.alive && this.player.classKey === 'sniper' && this.player.abilityTimer > 0;
    rig.uavRing.visible = uavActive && s.teamId !== 0;

    if (!s.isPlayer && s.teamId !== 0 && this.player && this.phase === 'playing') {
      if (this.player.alive) {
        rig.root.visible = this.isEnemyVisibleToPlayer(s);
      }
    } else {
      rig.root.visible = true;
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
      if (d.y < d.sy * 0.5) {
        d.y = d.sy * 0.5;
        d.vy *= -0.32;
        d.vx *= 0.58;
        d.vz *= 0.58;
        d.vrx *= 0.5;
        d.vry *= 0.5;
      }
      d.rx += d.vrx * dt;
      d.ry += d.vry * dt;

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

    // Out-of-sight directional enemy bootprint tracks pool
    for (const tr of this.enemyTracks) {
      if (!tr.active) continue;
      tr.life -= dt;
      if (tr.life <= 0) {
        tr.active = false;
        tr.mesh.visible = false;
        continue;
      }
      const t = clamp(tr.life / tr.maxLife, 0, 1);
      tr.mat.opacity = Math.pow(t, 0.7) * 0.96;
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
      p.rig.bodyPivot.rotation.y = -Math.PI / 2;
    } else {
      p.rig.bodyPivot.rotation.y = yaw;
    }
  }

  private updateVisualShadersAndCamera(dt: number): void {
    const p = this.player;
    if (this.isTouchDevice && this.phase !== 'title' && p) this.applyTouchArenaLock(p);
    else this.clearArenaLock();

    const isPlayingNight = this.phase !== 'title';
    const uavActive = !!p && p.alive && p.classKey === 'sniper' && p.abilityTimer > 0;

    // Atmosphere lighting balance: atmospheric twilight on title screen, deep night darkness in match
    const targetHemi = isPlayingNight ? 0.16 : 0.48;
    const targetKey = isPlayingNight ? 0.24 : 0.85;
    const targetRim = isPlayingNight ? 0.16 : 0.42;
    this.hemiLight.intensity = damp(this.hemiLight.intensity, targetHemi, 5, dt);
    this.keyLight.intensity = damp(this.keyLight.intensity, targetKey, 5, dt);
    this.rimLight.intensity = damp(this.rimLight.intensity, targetRim, 5, dt);

    // Update GLSL shader uniforms
    this.wetGroundUniforms.uTime.value = this.elapsedTime;
    this.simXZToWorld(this.zone.x, this.zone.z, this.wetGroundUniforms.uStormCenter.value);
    this.wetGroundUniforms.uStormRadius.value = this.zone.r;
    this.wetGroundUniforms.uDarknessStrength.value = damp(
      this.wetGroundUniforms.uDarknessStrength.value,
      isPlayingNight ? 1.0 : 0.45,
      5,
      dt,
    );
    this.wetGroundUniforms.uUavActive.value = uavActive ? 1.0 : 0.0;
    this.wetGroundUniforms.uNearRadius.value = this.NEAR_VISION_RADIUS;
    this.stormWallMat.uniforms.uTime.value = this.elapsedTime;
    this.flashlightMat.uniforms.uTime.value = this.elapsedTime;

    this.stormWallMesh.position.set(this.zone.x, 0, this.zone.z);
    this.stormWallMesh.scale.set(this.zone.r, 1, this.zone.r);

    this.nextZoneRing.position.set(this.zone.targetX, 0.04, this.zone.targetZ);
    this.nextZoneRing.scale.set(this.zone.targetR, 1, this.zone.targetR);

    // Update raycasted flashlight cone, real 3D flashlight SpotLight, close radius light & red laser
    if (p && p.alive && !p.downed) {
      const wDef = WEAPONS[p.slots[p.activeSlot].weaponKey];
      const visRange = Math.max(18, wDef.range) * SCOPES[p.activeScope].visionMult;
      const halfCone = wDef.coneAngle * 0.56;
      const pts = computeConeRaycastPointsXZ(p.x, p.z, p.angle, halfCone, visRange, this.obstacles, 28);

      // Fog-of-war samples world XZ (arena spin included), not raw sim coords.
      this.simXZToWorld(p.x, p.z, this.wetGroundUniforms.uPlayerPos.value);
      const aimWorld = yawRotateXZ(Math.cos(p.angle), Math.sin(p.angle), this.arenaPivot.rotation.y);
      this.wetGroundUniforms.uAimDir.value.set(aimWorld.x, aimWorld.z);
      this.wetGroundUniforms.uConeCos.value = Math.cos(halfCone);
      this.wetGroundUniforms.uConeRange.value = visRange;

      // Real 3D weapon flashlight illuminating obstacles & enemies inside beam
      this.flashlightSpot.visible = true;
      this.flashlightSpot.angle = clamp(halfCone * 1.1, 0.3, 0.74);
      this.flashlightSpot.distance = visRange * 1.2;
      this.flashlightSpot.intensity = isPlayingNight ? 78 : 32;
      this.flashlightSpot.position.set(
        p.x + Math.cos(p.angle) * 0.45,
        2.45,
        p.z + Math.sin(p.angle) * 0.45,
      );
      this.flashlightSpot.target.position.set(
        p.x + Math.cos(p.angle) * 14,
        0.85,
        p.z + Math.sin(p.angle) * 14,
      );
      this.flashlightSpot.target.updateMatrixWorld();

      // Close personal awareness light around operator
      this.playerNearLight.visible = true;
      this.playerNearLight.intensity = isPlayingNight ? 9.2 : 4.0;
      this.playerNearLight.position.set(p.x, 2.35, p.z);

      const posAttr = this.flashlightMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      posAttr.setXYZ(0, 0, 0, 0);
      for (let i = 0; i < pts.length; i++) {
        posAttr.setXYZ(i + 1, pts[i].x - p.x, 0, pts[i].z - p.z);
      }
      posAttr.needsUpdate = true;
      this.flashlightMesh.position.set(p.x, 0.055, p.z);
      this.flashlightMat.uniforms.uRange.value = visRange;
      this.flashlightMesh.visible = true;

      // Glowing Cyan Aiming Arc
      const arcR = Math.min(wDef.range * 0.45, 9.8);
      const halfArc = Math.max(0.24, wDef.coneAngle * 0.46 + p.currentSpread * 1.4);
      const arcPos = this.aimArcLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i <= 24; i++) {
        const a = p.angle - halfArc + (halfArc * 2 * i) / 24;
        arcPos.setXYZ(i, p.x + Math.cos(a) * arcR, 0.09, p.z + Math.sin(a) * arcR);
      }
      arcPos.needsUpdate = true;
      this.aimArcLine.visible = true;

      const tickPos = this.aimTickLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      const a1 = p.angle - halfArc;
      const a2 = p.angle + halfArc;
      tickPos.setXYZ(0, p.x + Math.cos(a1) * (arcR - 2.6), 0.09, p.z + Math.sin(a1) * (arcR - 2.6));
      tickPos.setXYZ(1, p.x + Math.cos(a1) * (arcR + 0.55), 0.09, p.z + Math.sin(a1) * (arcR + 0.55));
      tickPos.setXYZ(2, p.x + Math.cos(a2) * (arcR - 2.6), 0.09, p.z + Math.sin(a2) * (arcR - 2.6));
      tickPos.setXYZ(3, p.x + Math.cos(a2) * (arcR + 0.55), 0.09, p.z + Math.sin(a2) * (arcR + 0.55));
      tickPos.needsUpdate = true;
      this.aimTickLine.visible = true;

      // Raycasted red laser beam
      const lx1 = p.x + Math.cos(p.angle) * 1.1;
      const lz1 = p.z + Math.sin(p.angle) * 1.1;
      const lx2 = p.x + Math.cos(p.angle) * wDef.range;
      const lz2 = p.z + Math.sin(p.angle) * wDef.range;
      const lHit = raycastObstaclesXZ(lx1, lz1, lx2, lz2, this.obstacles, false);
      const lPos = this.laserLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      lPos.setXYZ(0, lx1, 1.06, lz1);
      lPos.setXYZ(1, lHit ? lHit.x : lx2, 1.06, lHit ? lHit.z : lz2);
      lPos.needsUpdate = true;
      this.laserLine.visible = true;
    } else {
      this.flashlightSpot.visible = false;
      this.playerNearLight.visible = !!p && p.alive;
      if (p) {
        this.playerNearLight.intensity = this.phase === 'title' ? 6.4 : this.playerNearLight.intensity;
        this.playerNearLight.position.set(p.x, 2.0, p.z);
        this.simXZToWorld(p.x, p.z, this.wetGroundUniforms.uPlayerPos.value);
        this.wetGroundUniforms.uConeRange.value = 0.1;
      }
      this.flashlightMesh.visible = false;
      this.aimArcLine.visible = false;
      this.aimTickLine.visible = false;
      this.laserLine.visible = false;
    }

    // Camera choreography:
    // - Title: atmospheric orbit (arena pivot is identity)
    // - Touch: camera glued behind the player on +Z, looking toward -Z (screen-up).
    //   Right-stick yaw spins arenaPivot, so the yard turns and the body does not.
    // - Desktop: follow camera with a forward deadzone so mouse aim can peek.
    const rect = this.mountEl.getBoundingClientRect();
    const aspect = Math.max(0.45, (rect.width || 1) / Math.max(1, rect.height || 1));
    const portraitPad = aspect < 1 ? clamp(1.32 / aspect, 1.0, 1.48) : 1.0;

    if (this.phase === 'title') {
      const orbitA = this.elapsedTime * 0.12 + 0.72;
      const rad = 22 * portraitPad;
      this.camFocusX = Math.sin(this.elapsedTime * 0.15) * 3.5;
      this.camFocusZ = Math.cos(this.elapsedTime * 0.13) * 3.5;
      this.camera.position.set(
        this.camFocusX + Math.cos(orbitA) * rad,
        22 * portraitPad,
        this.camFocusZ + Math.sin(orbitA) * rad,
      );
      this.camera.lookAt(this.camFocusX, 0.8, this.camFocusZ);
    } else if (p) {
      const scopeMult = SCOPES[p.activeScope].zoomMult;
      this.camZoom = damp(this.camZoom, scopeMult * portraitPad, 5.5, dt);

      const shakeAmt = this.trauma * this.trauma * 0.75;
      const sx = (Math.random() - 0.5) * shakeAmt;
      const sz = (Math.random() - 0.5) * shakeAmt;
      const camDist = 17.5 * this.camZoom;
      const camHeight = 20.5 * this.camZoom;

      if (this.touchViewLocked) {
        this.camYaw = touchCameraYawFromFacing(p.angle);
        this.camFocusX = p.x;
        this.camFocusZ = p.z;
        const lead = p.alive && !p.downed ? 2.2 * scopeMult : 0;
        // Player is held at the scene origin. Screen-up is -Z.
        this.camera.position.set(sx, camHeight, camDist + sz);
        this.camera.lookAt(sx * 0.35, 0.7, -lead);
        this.lockPlayerVisualToScreenUp();
      } else {
        this.camYaw = updateFollowCameraYaw(this.camYaw, p.angle, 0.30, 2.3, 1.55, dt);
        const lead = p.alive && !p.downed ? 4.4 * scopeMult : 0;
        const targetX = p.x + Math.cos(this.camYaw) * lead;
        const targetZ = p.z + Math.sin(this.camYaw) * lead;
        this.camFocusX = damp(this.camFocusX, targetX, 6.5, dt);
        this.camFocusZ = damp(this.camFocusZ, targetZ, 6.5, dt);
        this.camera.position.set(
          this.camFocusX - Math.cos(this.camYaw) * camDist + sx,
          camHeight,
          this.camFocusZ - Math.sin(this.camYaw) * camDist + sz,
        );
        this.camera.lookAt(this.camFocusX + sx * 0.35, 0.7, this.camFocusZ + sz * 0.35);
      }
    }

    // Shadow frustum sits on the visible player. Touch player is at the scene origin.
    if (this.touchViewLocked) {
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

    // Live destructible obstacles relative to player
    ctx.fillStyle = 'rgba(120, 156, 190, 0.34)';
    for (const o of this.obstacles) {
      if (o.destroyed) continue;
      ctx.fillRect((o.minX - originX) * sc, (o.minZ - originZ) * sc, Math.max(2, o.w * sc), Math.max(2, o.d * sc));
    }

    // Storm ring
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
    ctx.restore();

    // Out-of-sight enemy footstep clue trails on radar (fading crimson-amber dots)
    for (const tr of this.enemyTracks) {
      if (!tr.active) continue;
      const alpha = clamp(tr.life / tr.maxLife, 0, 1) * 0.85;
      ctx.fillStyle = `rgba(255, 110, 68, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc((tr.x - originX) * sc, (tr.z - originZ) * sc, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hostile gunfire blips
    ctx.fillStyle = '#ff5252';
    for (const r of this.ripples) {
      if (!r.active || !r.isEnemy || r.maxR < 4.5) continue;
      ctx.beginPath();
      ctx.arc((r.x - originX) * sc, (r.z - originZ) * sc, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Units (only allies + enemies currently visible in flashlight/close radius or UAV!)
    for (const s of this.soldiers) {
      if (!s.alive) continue;
      if (s.teamId !== 0 && !this.isEnemyVisibleToPlayer(s)) continue;
      const ux = (s.x - originX) * sc;
      const uz = (s.z - originZ) * sc;
      if (s.isPlayer) {
        const wDef = WEAPONS[s.slots[s.activeSlot].weaponKey];
        ctx.fillStyle = 'rgba(103, 232, 249, 0.24)';
        ctx.beginPath();
        ctx.moveTo(ux, uz);
        ctx.arc(ux, uz, 28, s.angle - wDef.coneAngle * 0.56, s.angle + wDef.coneAngle * 0.56);
        ctx.closePath();
        ctx.fill();

        // Personal close awareness radius ring
        ctx.strokeStyle = 'rgba(148, 214, 252, 0.35)';
        ctx.lineWidth = 1;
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
      } else {
        ctx.fillStyle = s.teamId === 0 ? (s.downed ? '#ff5e57' : '#38bdf8') : '#ef4444';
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

    const squad = this.soldiers
      .filter((s) => s.teamId === 0 && !s.isPlayer)
      .map((m) => ({
        id: m.id,
        name: m.name,
        classKey: m.classKey,
        hp: Math.ceil(m.hp),
        maxHp: m.maxHp,
        bleedHp: Math.ceil(m.bleedHp),
        alive: m.alive,
        downed: m.downed,
        reviveProgress: m.reviveProgress,
      }));

    let nearbyPickup: HudSnapshot['nearbyPickup'] = null;
    if (this.nearbyPickup && this.nearbyPickup.type === 'weapon' && this.nearbyPickup.weaponKey) {
      nearbyPickup = {
        label: WEAPONS[this.nearbyPickup.weaponKey].name,
        kind: 'weapon',
        key: this.nearbyPickup.weaponKey,
      };
    }

    const leftStick: StickVisualState = {
      active: this.leftStick.active,
      originX: this.leftStick.originX,
      originY: this.leftStick.originY,
      knobX: this.leftStick.originX + this.leftStick.knobX,
      knobY: this.leftStick.originY + this.leftStick.knobY,
    };
    const rightStick: StickVisualState = {
      active: this.rightStick.active,
      originX: this.rightStick.originX,
      originY: this.rightStick.originY,
      knobX: this.rightStick.originX + this.rightStick.knobX,
      knobY: this.rightStick.originY + this.rightStick.knobY,
      firing: this.rightStick.firing,
    };

    this.onHudUpdate({
      phase: this.phase,
      aliveCount: aliveUnits.length,
      teamsCount: teamsSet.size,
      zoneTimer: Math.max(0, Math.ceil(this.zone.timer)),
      zoneShrinking: this.zone.shrinking,
      inStorm: !!p && p.alive && dist2D(p.x, p.z, this.zone.x, this.zone.z) > this.zone.r,
      hp: p ? Math.ceil(p.hp) : 100,
      maxHp: p ? p.maxHp : 100,
      armor: p ? Math.ceil(p.armor) : 85,
      maxArmor: p ? p.maxArmor : 85,
      downed: !!p && p.downed,
      bleedHp: p ? Math.ceil(p.bleedHp) : 100,
      reviveProgress: p ? p.reviveProgress : 0,
      reloading: !!p && p.reloading,
      reloadProgress: p && p.reloading ? clamp(1 - p.reloadTimer / activeW.reload, 0, 1) : 0,
      slots: p
        ? [{ ...p.slots[0] }, { ...p.slots[1] }]
        : [
            { weaponKey: 'm4a1', ammo: 30, reserve: 120 },
            { weaponKey: 'g18', ammo: 18, reserve: 72 },
          ],
      activeSlot: p ? p.activeSlot : 0,
      medkits: p ? p.medkits : 2,
      grenades: p ? p.grenades : 2,
      abilityName: cls.abilityName,
      abilityTimer: p ? p.abilityTimer : 0,
      abilityCd: p ? p.abilityCd : 0,
      abilityMaxCd: cls.abilityCd,
      classKey: p ? p.classKey : this.selectedClass,
      ownedScopes: p ? [...p.ownedScopes] : [1],
      activeScope: p ? p.activeScope : 1,
      kills: this.kills,
      damage: this.damageDealt,
      revives: this.revives,
      destroyedCount: this.destroyedCount,
      elapsedSec: Math.max(0, Math.floor(this.elapsedTime - this.matchStartTime)),
      squad,
      killFeed: [...this.killFeed],
      nearbyPickup,
      toast: this.toastText,
      autoFire: this.autoFire,
      muted: this.audio.isMuted(),
      damageFlash: this.damageFlash,
      hitIndicators: this.hitIndicators.map((h) => ({ id: h.id, angle: h.angle, alpha: h.alpha })),
      leftStick,
      rightStick,
      isTouchDevice: this.isTouchDevice,
      endResult: this.endResult,
    });
  }

  private resetTouchSticks(): void {
    this.leftStick.active = false;
    this.leftStick.id = -1;
    this.leftStick.dx = 0;
    this.leftStick.dy = 0;
    this.leftStick.knobX = 0;
    this.leftStick.knobY = 0;

    this.rightStick.active = false;
    this.rightStick.id = -1;
    this.rightStick.dx = 0;
    this.rightStick.dy = 0;
    this.rightStick.knobX = 0;
    this.rightStick.knobY = 0;
    this.rightStick.mag = 0;
    this.rightStick.firing = false;
    this.rightStick.lookDeltaX = 0;
  }

  private handleResize(): void {
    const rect = this.mountEl.getBoundingClientRect();
    const w = Math.max(1, rect.width || window.innerWidth);
    const h = Math.max(1, rect.height || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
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

      if (e.code === 'KeyR') this.startReload(this.player);
      else if (e.code === 'KeyH' || e.code === 'KeyQ') this.useMedkit(this.player);
      else if (e.code === 'KeyG') this.triggerGrenade();
      else if (e.code === 'KeyE') this.triggerPickup();
      else if (e.code === 'KeyF') this.toggleAutoFire();
      else if (e.code === 'KeyM') this.toggleMute();
      else if (e.code === 'Space') {
        e.preventDefault();
        this.activateAbility(this.player);
      } else if (e.code === 'Digit1') this.switchWeapon(this.player, 0);
      else if (e.code === 'Digit2') this.switchWeapon(this.player, 1);
      else if (e.code === 'Tab') {
        e.preventDefault();
        this.switchWeapon(this.player, this.player.activeSlot === 0 ? 1 : 0);
      }
    });

    on(window, 'keyup', (ev: Event) => {
      this.keys.delete((ev as KeyboardEvent).code);
    });

    on(window, 'blur', () => {
      this.keys.clear();
      this.mouse.down = false;
      this.resetTouchSticks();
    });

    on(document, 'visibilitychange', () => {
      if (document.hidden) {
        this.keys.clear();
        this.mouse.down = false;
        this.resetTouchSticks();
      }
    });

    on(dom, 'mousemove', (ev: Event) => {
      const e = ev as MouseEvent;
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.active = true;
    });

    on(dom, 'mousedown', (ev: Event) => {
      const e = ev as MouseEvent;
      if (e.button === 0 && this.phase === 'playing') {
        this.audio.init();
        this.mouse.down = true;
        this.mouse.active = true;
        this.isTouchDevice = false;
      }
    });

    on(window, 'mouseup', () => {
      this.mouse.down = false;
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

    // Floating Dual-Thumb Multi-Touch Controls
    // Larger throw radius = less twitchy aiming on phone screens
    const MAX_STICK_R = 104;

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
        const w = window.innerWidth;

        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.clientX < w * 0.5 && !this.leftStick.active) {
            this.leftStick.active = true;
            this.leftStick.id = t.identifier;
            this.leftStick.originX = t.clientX;
            this.leftStick.originY = t.clientY;
            this.leftStick.knobX = 0;
            this.leftStick.knobY = 0;
            this.leftStick.dx = 0;
            this.leftStick.dy = 0;
          } else if (t.clientX >= w * 0.5 && !this.rightStick.active) {
            this.rightStick.active = true;
            this.rightStick.id = t.identifier;
            this.rightStick.originX = t.clientX;
            this.rightStick.originY = t.clientY;
            this.rightStick.lastX = t.clientX;
            this.rightStick.lastY = t.clientY;
            this.rightStick.knobX = 0;
            this.rightStick.knobY = 0;
            this.rightStick.dx = 0;
            this.rightStick.dy = 0;
            this.rightStick.mag = 0;
            this.rightStick.lookDeltaX = 0;
            this.rightStick.firing = false;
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
        if (!this.leftStick.active && !this.rightStick.active) return;
        const e = ev as TouchEvent;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (this.leftStick.active && t.identifier === this.leftStick.id) {
            let dx = t.clientX - this.leftStick.originX;
            let dy = t.clientY - this.leftStick.originY;
            const d = Math.hypot(dx, dy);
            if (d > MAX_STICK_R) {
              dx = (dx / d) * MAX_STICK_R;
              dy = (dy / d) * MAX_STICK_R;
            }
            this.leftStick.knobX = dx;
            this.leftStick.knobY = dy;
            this.leftStick.dx = dx / MAX_STICK_R;
            this.leftStick.dy = dy / MAX_STICK_R;
          } else if (this.rightStick.active && t.identifier === this.rightStick.id) {
            // Proportional look: only finger motion turns; held still → delta 0.
            const moveX = t.clientX - this.rightStick.lastX;
            const moveY = t.clientY - this.rightStick.lastY;
            this.rightStick.lookDeltaX += moveX;
            this.rightStick.lastX = t.clientX;
            this.rightStick.lastY = t.clientY;

            // Floating origin so the knob shows motion, not a held absolute deflect.
            this.rightStick.originX = t.clientX - moveX * 0.35;
            this.rightStick.originY = t.clientY - moveY * 0.35;
            const visualX = clamp(moveX * 1.8, -MAX_STICK_R, MAX_STICK_R);
            const visualY = clamp(moveY * 1.8, -MAX_STICK_R, MAX_STICK_R);
            this.rightStick.knobX = visualX;
            this.rightStick.knobY = visualY;
            this.rightStick.dx = visualX / MAX_STICK_R;
            this.rightStick.dy = visualY / MAX_STICK_R;
            this.rightStick.mag = Math.min(1, Math.hypot(visualX, visualY) / MAX_STICK_R);
          }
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
          this.leftStick.active = false;
          this.leftStick.id = -1;
          this.leftStick.dx = 0;
          this.leftStick.dy = 0;
          this.leftStick.knobX = 0;
          this.leftStick.knobY = 0;
          changed = true;
        } else if (this.rightStick.active && t.identifier === this.rightStick.id) {
          this.rightStick.active = false;
          this.rightStick.id = -1;
          this.rightStick.dx = 0;
          this.rightStick.dy = 0;
          this.rightStick.knobX = 0;
          this.rightStick.knobY = 0;
          this.rightStick.mag = 0;
          this.rightStick.lookDeltaX = 0;
          this.rightStick.firing = false;
          changed = true;
        }
      }
      if (changed) this.emitHud();
    };

    on(window, 'touchend', endTouch);
    on(window, 'touchcancel', endTouch);

    on(dom, 'webglcontextlost', (e: Event) => {
      e.preventDefault();
    });
  }
}
