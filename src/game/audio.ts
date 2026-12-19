import type { ClassKey, WeaponDef } from './types';

const SAMPLE_URLS: Record<string, string> = {
  wind: '/sfx/storm-wind.mp3',
  rifle: '/sfx/rifle.mp3',
  shotgun: '/sfx/shotgun.mp3',
  pistol: '/sfx/pistol.mp3',
  suppressed: '/sfx/suppressed.mp3',
  dmr: '/sfx/dmr.mp3',
  lmg: '/sfx/lmg.mp3',
  rpg: '/sfx/rpg.mp3',
  explosion: '/sfx/explosion.mp3',
  ricochet: '/sfx/ricochet.mp3',
  wood: '/sfx/break-wood.mp3',
  concrete: '/sfx/break-concrete.mp3',
  metal: '/sfx/break-metal.mp3',
  reload: '/sfx/reload.mp3',
  footstep: '/sfx/footstep.mp3',
  footstep2: '/sfx/footstep-2.mp3',
  pickup: '/sfx/pickup.mp3',
  pickupWeapon: '/sfx/pickup-weapon.mp3',
  armorPickup: '/sfx/armor-pickup.mp3',
  heal: '/sfx/heal.mp3',
  hit: '/sfx/hit.mp3',
  kill: '/sfx/kill.mp3',
  ability: '/sfx/ability.mp3',
  revive: '/sfx/revive.mp3',
  switch: '/sfx/switch.mp3',
  win: '/sfx/win.mp3',
  lose: '/sfx/lose.mp3',
  grenadeThrow: '/sfx/grenade-throw.mp3',
  hurt: '/sfx/hurt.mp3',
  zoneWarn: '/sfx/zone-warn.mp3',
  dryFire: '/sfx/dry-fire.mp3',
  downed: '/sfx/downed.mp3',
  matchStart: '/sfx/match-start.mp3',
};

const LOBBY_SAMPLE_URLS = {
  lobbyMusic: '/music/lobby.mp3',
  lobbyHum: '/sfx/lobby-hum.mp3',
};

export type QuipKind =
  | 'lobby'
  | 'start'
  | 'kill'
  | 'ability'
  | 'grenade'
  | 'heal'
  | 'reload'
  | 'revive'
  | 'hurt'
  | 'taunt'
  | 'downed'
  | 'death'
  | 'win'
  | 'lose'
  | 'zone'
  | 'pickup';

const QUIP_COUNTS: Record<QuipKind, number> = {
  lobby: 3,
  start: 2,
  kill: 3,
  ability: 2,
  grenade: 2,
  heal: 2,
  reload: 2,
  revive: 2,
  hurt: 2,
  taunt: 2,
  downed: 1,
  death: 1,
  win: 1,
  lose: 1,
  zone: 1,
  pickup: 1,
};

function quipSampleKey(cls: ClassKey, kind: QuipKind, index: number): string {
  return `quip:${cls}:${kind}:${index}`;
}

const BASE_URL = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
function assetUrl(p: string): string {
  return `${BASE_URL}${p.replace(/^\/+/, '')}`;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 1;
  return Math.min(1, Math.max(0, v));
}

function quipSampleUrl(cls: ClassKey, kind: QuipKind, index: number): string {
  return assetUrl(`voice/${cls}/${kind}-${index + 1}.mp3`);
}

/**
 * Havíř's takes are mastered louder (about 1.6–2× the RMS of the others).
 * These makeup gains bring the quieter voices up to that level. Each value is
 * capped so the loudest sample of that character still stays under full scale
 * at the hottest playback gain (0.94).
 */
const VOICE_LOUDNESS: Record<ClassKey, number> = {
  assault: 0.62,
  medic: 0.64,
  tank: 0.66,
  sniper: 0.62,
  havir: 0.56,
};

function voiceLoudness(cls: ClassKey): number {
  return VOICE_LOUDNESS[cls] ?? 1;
}

export class TacticalAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lifecycle = 0;
  private noiseBuf: AudioBuffer | null = null;
  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private noiseRain: AudioBufferSourceNode | null = null;
  private sampleRain: AudioBufferSourceNode | null = null;
  private sampleWind: AudioBufferSourceNode | null = null;
  private samples = new Map<string, AudioBuffer>();
  private rawSamples = new Map<string, ArrayBuffer>();
  private inFlightRaw = new Map<string, Promise<ArrayBuffer | null>>();
  private inFlightSamples = new Map<string, Promise<AudioBuffer | null>>();
  private classLoadPromises = new Map<ClassKey, Promise<void>>();
  private currentClass: ClassKey = 'assault';
  private lastQuipVariant = new Map<string, number>();
  private quipReqSeq = 0;
  private loading: Promise<void> | null = null;
  private muted = false;
  private masterVolume = 0.8;
  private ambiencePaused = false;
  private inStorm = false;
  private lobbyActive = false;
  private lobbyMusicGain: GainNode | null = null;
  private lobbyHumGain: GainNode | null = null;
  private lobbyMusicSrc: AudioBufferSourceNode | null = null;
  private lobbyHumSrc: AudioBufferSourceNode | null = null;
  private lastQuipAt = 0;
  private lastQuipEndsAt = 0;
  private quipCooldown = 9.2;
  private quipMinGap = 2.6;
  /** Strictly single-channel voice playback — never overlap two voice lines. */
  private activeQuip: { src: AudioBufferSourceNode; gain: GainNode; endsAt: number; priority: number } | null =
    null;
  private voiceAnalyser: AnalyserNode | null = null;
  private voiceTimeData = new Uint8Array(256);
  private pendingQuipTimer: number | null = null;
  /** Separate single-channel spatial voice bus for teammates & nearby enemies. */
  private activeWorldQuip: { src: AudioBufferSourceNode; gain: GainNode; endsAt: number; priority: number } | null =
    null;
  private lastWorldQuipAt = 0;
  private lastWorldQuipEndsAt = 0;
  private worldQuipCooldown = 2.4;
  private worldQuipMinGap = 0.7;
  /** Combat/SFX bus. Ducked while a voice line is playing so chatter stays intelligible. */
  private sfxGain: GainNode | null = null;
  private speechDucked = false;
  private static readonly SPEECH_DUCK = 0.4;

  public init(): void {
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (ua && !ua.hasBeenActive) {
      return;
    }
    if (!this.ctx) {
      try {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        const ctx = new AC();
        this.ctx = ctx;
        if (!this.masterGain) {
          this.masterGain = ctx.createGain();
          this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
          this.masterGain.connect(ctx.destination);
        }
        const sr = ctx.sampleRate;
        this.noiseBuf = ctx.createBuffer(1, sr * 2, sr);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      } catch {
        // Audio unavailable in headless or restricted context
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // A later gesture can retry if the browser blocks audio.
      });
    }
    this.loadSamples();
  }

  private output(): AudioNode | null {
    const ctx = this.ctx;
    if (!ctx) return null;
    if (!this.masterGain) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
      this.masterGain.connect(ctx.destination);
    }
    return this.masterGain;
  }

  /** Weapons, impacts and other non-voice one-shots. Voice lines bypass this bus. */
  private sfxOutput(): AudioNode | null {
    const master = this.output();
    if (!master || !this.ctx) return null;
    if (!this.sfxGain) {
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.speechDucked ? TacticalAudio.SPEECH_DUCK : 1;
      this.sfxGain.connect(master);
    }
    return this.sfxGain;
  }

  private syncSpeechDuck(): void {
    const now = performance.now() / 1000;
    const speaking =
      this.pendingQuipTimer !== null ||
      (!!this.activeQuip && now < this.activeQuip.endsAt + 0.08) ||
      (!!this.activeWorldQuip && now < this.activeWorldQuip.endsAt + 0.08);
    if (speaking === this.speechDucked) return;
    this.speechDucked = speaking;
    if (!this.ctx || !this.sfxGain) return;
    this.sfxGain.gain.setTargetAtTime(
      speaking ? TacticalAudio.SPEECH_DUCK : 1,
      this.ctx.currentTime,
      0.03,
    );
  }

  private applyMasterGain(timeConst = 0.05): void {
    if (!this.ctx || !this.masterGain) return;
    this.masterGain.gain.setTargetAtTime(
      this.muted ? 0 : this.masterVolume,
      this.ctx.currentTime,
      timeConst,
    );
  }

  private fetchRaw(key: string, url: string): Promise<ArrayBuffer | null> {
    const existing = this.rawSamples.get(key);
    if (existing) return Promise.resolve(existing);
    const pending = this.inFlightRaw.get(key);
    if (pending) return pending;

    const lifecycle = this.lifecycle;
    let p!: Promise<ArrayBuffer | null>;
    p = (async () => {
      try {
        const res = await fetch(url.startsWith(BASE_URL) ? url : assetUrl(url));
        if (!res.ok) return null;
        const raw = await res.arrayBuffer();
        if (this.lifecycle === lifecycle) this.rawSamples.set(key, raw);
        return raw;
      } catch {
        return null;
      } finally {
        if (this.inFlightRaw.get(key) === p) this.inFlightRaw.delete(key);
      }
    })();
    this.inFlightRaw.set(key, p);
    return p;
  }

  private fetchAndDecode(key: string, url: string): Promise<AudioBuffer | null> {
    const existing = this.samples.get(key);
    if (existing) return Promise.resolve(existing);
    if (!this.ctx) return Promise.resolve(null);
    const pending = this.inFlightSamples.get(key);
    if (pending) return pending;

    const ctx = this.ctx;
    const lifecycle = this.lifecycle;
    let p!: Promise<AudioBuffer | null>;
    p = (async () => {
      try {
        const raw = await this.fetchRaw(key, url);
        if (!raw) return null;
        const audio = await ctx.decodeAudioData(raw.slice(0));
        if (this.lifecycle !== lifecycle || this.ctx !== ctx) return null;
        this.samples.set(key, audio);
        // Drop the compressed source once decoded to avoid keeping both copies in memory.
        this.rawSamples.delete(key);
        return audio;
      } catch {
        // Missing sample keeps the synthesised fallback; keep raw bytes for a retry.
        return null;
      } finally {
        if (this.inFlightSamples.get(key) === p) this.inFlightSamples.delete(key);
      }
    })();
    this.inFlightSamples.set(key, p);
    return p;
  }

  /**
   * Preloads lobby, SFX, and the current character's voice lines into memory
   * (and decodes them if AudioContext is already unlocked). Other classes are
   * loaded lazily when selected.
   */
  public async preloadAllAssets(onProgress?: (loaded: number, total: number) => void): Promise<void> {
    const entries: [string, string][] = [
      ...Object.entries(LOBBY_SAMPLE_URLS),
      ...Object.entries(SAMPLE_URLS),
    ];
    const cls = this.currentClass;
    for (const [kind, count] of Object.entries(QUIP_COUNTS) as [QuipKind, number][]) {
      for (let i = 0; i < count; i++) {
        entries.push([quipSampleKey(cls, kind, i), quipSampleUrl(cls, kind, i)]);
      }
    }

    const total = entries.length;
    let loaded = 0;
    onProgress?.(0, total);

    await Promise.all(
      entries.map(async ([key, url]) => {
        if (this.ctx) {
          await this.fetchAndDecode(key, url);
        } else {
          await this.fetchRaw(key, url);
        }
        loaded++;
        onProgress?.(loaded, total);
      }),
    );
  }

  public setCharacter(cls: ClassKey): void {
    this.currentClass = cls;
    if (this.ctx) {
      void this.preloadClassQuips(cls);
    }
  }

  /**
   * Preloads voice lines for the currently selected class only. Other classes
   * are fetched lazily when selected or when a world quip needs them.
   */
  public preloadAllClassQuips(): void {
    if (!this.ctx) return;
    void this.preloadClassQuips(this.currentClass);
  }

  /** Stops playback, releases decoded samples, and closes the AudioContext. Idempotent. */
  public dispose(): void {
    const ctx = this.ctx;
    this.lifecycle++;
    if (this.pendingQuipTimer !== null) {
      if (typeof window !== 'undefined') window.clearTimeout(this.pendingQuipTimer);
      this.pendingQuipTimer = null;
    }
    const sources: Array<AudioBufferSourceNode | null> = [
      this.noiseRain,
      this.sampleRain,
      this.sampleWind,
      this.lobbyMusicSrc,
      this.lobbyHumSrc,
      this.activeQuip?.src ?? null,
      this.activeWorldQuip?.src ?? null,
    ];
    for (const src of sources) {
      if (!src) continue;
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    this.quipReqSeq++;
    this.noiseBuf = null;
    this.rainGain = null;
    this.windGain = null;
    this.noiseRain = null;
    this.sampleRain = null;
    this.sampleWind = null;
    this.lobbyMusicGain = null;
    this.lobbyHumGain = null;
    this.lobbyMusicSrc = null;
    this.lobbyHumSrc = null;
    this.activeQuip = null;
    this.activeWorldQuip = null;
    this.voiceAnalyser = null;
    this.samples.clear();
    this.rawSamples.clear();
    this.inFlightRaw.clear();
    this.inFlightSamples.clear();
    this.classLoadPromises.clear();
    this.lastQuipVariant.clear();
    this.loading = null;
    this.lobbyActive = false;
    this.ambiencePaused = false;
    this.inStorm = false;
    this.masterGain = null;
    this.ctx = null;
    if (ctx) {
      try {
        const closing = ctx.close() as unknown as Promise<void> | undefined;
        if (closing && typeof closing.catch === 'function') {
          void closing.catch(() => {
            // Context was already closing or unavailable.
          });
        }
      } catch {
        // Context already closed.
      }
    }
  }

  private preloadClassQuips(cls: ClassKey): Promise<void> {
    if (!this.ctx) return Promise.resolve();
    const existing = this.classLoadPromises.get(cls);
    if (existing) return existing;

    const entries: [string, string][] = [];
    for (const [kind, count] of Object.entries(QUIP_COUNTS) as [QuipKind, number][]) {
      for (let i = 0; i < count; i++) {
        entries.push([quipSampleKey(cls, kind, i), quipSampleUrl(cls, kind, i)]);
      }
    }

    const p = Promise.all(entries.map(([key, url]) => this.fetchAndDecode(key, url))).then(() => undefined);
    this.classLoadPromises.set(cls, p);
    return p;
  }

  private loadSamples(): void {
    if (this.loading || !this.ctx) return;
    this.loading = (async () => {
      // Start each lobby loop as soon as it decodes, independent of other samples.
      for (const [key, url] of Object.entries(LOBBY_SAMPLE_URLS)) {
        void this.fetchAndDecode(key, url).then((sample) => {
          if (sample) this.startLobbyBeds();
        });
      }
      const cls = this.currentClass;
      const lobbyEntries: [string, string][] = Array.from({ length: QUIP_COUNTS.lobby }, (_, i) => [
        quipSampleKey(cls, 'lobby', i),
        quipSampleUrl(cls, 'lobby', i),
      ]);
      await Promise.all([
        ...Object.entries(SAMPLE_URLS).map(([key, url]) => this.fetchAndDecode(key, url)),
        ...lobbyEntries.map(([key, url]) => this.fetchAndDecode(key, url)),
        this.preloadClassQuips(this.currentClass),
      ]);
      this.startSampleAmbience();
    })();
  }

  private startNoiseRain(): void {
    if (!this.ctx || !this.noiseBuf || this.noiseRain || this.sampleRain) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.6;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;

    src.connect(filter);
    filter.connect(this.rainGain);
    this.rainGain.connect(this.output()!);
    src.start();
    this.noiseRain = src;
    this.applyAmbience(0.05);
  }

  private startSampleAmbience(): void {
    if (!this.ctx) return;
    // Rain sound removed; keep only storm wind when standing in the storm
    const wind = this.samples.get('wind');
    if (wind && !this.sampleWind) {
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      const src = this.ctx.createBufferSource();
      src.buffer = wind;
      src.loop = true;
      src.connect(this.windGain);
      this.windGain.connect(this.output()!);
      src.start();
      this.sampleWind = src;
    }
    this.applyAmbience(0.15);
  }

  private applyAmbience(timeConst = 0.08): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const silent = this.muted || this.ambiencePaused;
    const windVol = silent || !this.inStorm ? 0 : 0.12;
    this.rainGain?.gain.setTargetAtTime(0, now, timeConst);
    this.windGain?.gain.setTargetAtTime(windVol, now, timeConst);
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    this.applyMasterGain();
    this.applyAmbience();
    this.applyLobby();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /** Master output volume, 0..1. Non-finite values fall back to 1. */
  public setMasterVolume(volume: number): void {
    this.masterVolume = clamp01(volume);
    this.applyMasterGain();
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public pauseAmbience(paused: boolean): void {
    this.ambiencePaused = paused;
    this.applyAmbience();
  }

  public setInStorm(active: boolean): void {
    if (this.inStorm === active) return;
    this.inStorm = active;
    this.applyAmbience(0.2);
  }

  private playBuffer(buf: AudioBuffer, vol: number, rate: number, lowpassHz = 0): void {
    if (!this.ctx || this.muted || vol <= 0.001) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    if (lowpassHz > 0) {
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(lowpassHz, now);
      src.connect(flt);
      flt.connect(gain);
    } else {
      src.connect(gain);
    }
    gain.connect(this.sfxOutput()!);
    src.start(now);
    src.stop(now + buf.duration / Math.max(0.5, rate) + 0.03);
  }

  /** Plays a sample with distance falloff. True when the sample handled the event, including when it is too far to hear. */
  private trySample(key: string, distMeters: number, maxDist: number, baseVol: number): boolean {
    const atten = Math.max(0, 1 - distMeters / maxDist);
    if (atten <= 0.03) return true;
    const buf = this.samples.get(key);
    if (!buf) return false;
    const rate = 0.96 + Math.random() * 0.08;
    const lowpass = distMeters < 4 ? 0 : Math.max(900, 12000 - distMeters * 170);
    this.playBuffer(buf, baseVol * atten, rate, lowpass);
    return true;
  }

  private tryClose(key: string, vol: number): boolean {
    const buf = this.samples.get(key);
    if (!buf) return false;
    this.playBuffer(buf, vol, 0.97 + Math.random() * 0.06);
    return true;
  }

  public playGunshot(sound: WeaponDef['sound'], distMeters: number, suppressed = false): void {
    if (this.muted || !this.ctx) return;
    const key =
      sound === 'rpg'
        ? 'rpg'
        : sound === 'shotgun'
          ? 'shotgun'
          : sound === 'dmr'
            ? 'dmr'
            : sound === 'lmg'
              ? 'lmg'
              : sound === 'smg'
                ? suppressed
                  ? 'suppressed'
                  : 'pistol'
                : 'rifle';
    const base =
      key === 'shotgun'
        ? 0.46
        : key === 'rpg'
          ? 0.5
          : key === 'suppressed'
            ? 0.22
            : key === 'dmr'
              ? 0.4
              : key === 'lmg'
                ? 0.34
                : key === 'pistol'
                  ? 0.3
                  : 0.35;
    const maxDist = key === 'suppressed' ? 26 : sound === 'rpg' ? 64 : 52;
    if (this.trySample(key, distMeters, maxDist, base)) return;
    this.synthGunshot(sound, distMeters, suppressed);
  }

  public playExplosion(distMeters: number): void {
    if (this.muted || !this.ctx) return;
    if (this.trySample('explosion', distMeters, 68, 0.55)) return;
    this.synthExplosion(distMeters);
  }

  public playRicochet(distMeters: number): void {
    if (this.muted || !this.ctx) return;
    if (this.trySample('ricochet', distMeters, 30, 0.3)) return;
    this.synthRicochet(distMeters);
  }

  public playDestruction(type: 'wood' | 'concrete' | 'metal', distMeters: number): void {
    if (this.muted || !this.ctx) return;
    if (this.trySample(type, distMeters, 48, 0.44)) return;
    this.synthDestruction(type, distMeters);
  }

  public playFootstep(distMeters: number, isPlayer: boolean): void {
    if (this.muted || !this.ctx) return;
    const key = Math.random() < 0.5 && this.samples.has('footstep2') ? 'footstep2' : 'footstep';
    const buf = this.samples.get(key) ?? this.samples.get('footstep');
    if (!buf) return;
    const atten = isPlayer ? 1 : Math.max(0, 1 - distMeters / 15);
    if (!isPlayer && atten <= 0.1) return;
    const vol = (isPlayer ? 0.075 : 0.045) * atten;
    const lowpass = isPlayer ? 2600 : Math.max(1200, 6200 - distMeters * 220);
    this.playBuffer(buf, vol, 0.92 + Math.random() * 0.16, lowpass);
  }

  public playHitmarker(isKill = false): void {
    if (this.tryClose(isKill ? 'kill' : 'hit', isKill ? 0.55 : 0.42)) return;
    this.tone(isKill ? 1380 : 960, isKill ? 2100 : 620, 0.065, 'triangle', 0.12);
  }

  public playPickup(highTier = false, isArmor = false): void {
    if (this.muted || !this.ctx) return;
    const key = isArmor ? 'armorPickup' : highTier ? 'pickupWeapon' : 'pickup';
    const vol = isArmor ? 0.5 : highTier ? 0.52 : 0.42;
    if (this.tryClose(key, vol)) return;
    const notes = highTier || isArmor ? [580, 860, 1180] : [520, 820];
    notes.forEach((f, idx) => {
      this.tone(f, f * 1.12, 0.11, 'sine', 0.1, idx * 0.055);
    });
  }

  public playReload(): void {
    if (this.tryClose('reload', 0.5)) return;
    this.tone(310, 470, 0.08, 'square', 0.05);
  }

  public playAbility(): void {
    if (this.tryClose('ability', 0.5)) return;
    this.tone(250, 780, 0.26, 'sawtooth', 0.09);
  }

  public playHeal(): void {
    if (this.tryClose('heal', 0.48)) return;
    this.tone(390, 780, 0.24, 'sine', 0.12);
  }

  public playRevive(): void {
    if (this.tryClose('revive', 0.52)) return;
    this.tone(440, 660, 0.14, 'sine', 0.12, 0);
    this.tone(660, 990, 0.22, 'sine', 0.12, 0.12);
  }

  public playSwitch(): void {
    if (this.tryClose('switch', 0.4)) return;
    this.tone(430, 310, 0.055, 'triangle', 0.055);
  }

  public playVictory(): void {
    if (this.tryClose('win', 0.55)) return;
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.22, 'triangle', 0.12, i * 0.11));
  }

  public playDefeat(): void {
    if (this.tryClose('lose', 0.5)) return;
    [320, 260, 196].forEach((f, i) => this.tone(f, f * 0.9, 0.26, 'sawtooth', 0.09, i * 0.14));
  }

  public playGrenadeThrow(): void {
    if (this.tryClose('grenadeThrow', 0.48)) return;
    this.tone(280, 160, 0.09, 'triangle', 0.06);
  }

  public playHurt(): void {
    if (this.tryClose('hurt', 0.45)) return;
    this.tone(180, 90, 0.12, 'sawtooth', 0.08);
  }

  public playZoneWarn(): void {
    if (this.tryClose('zoneWarn', 0.55)) return;
    this.tone(140, 90, 0.35, 'sawtooth', 0.1);
  }

  public playDryFire(): void {
    if (this.tryClose('dryFire', 0.38)) return;
    this.tone(520, 180, 0.05, 'square', 0.04);
  }

  public playDowned(): void {
    if (this.tryClose('downed', 0.55)) return;
    this.tone(220, 110, 0.28, 'sawtooth', 0.1);
  }

  public playMatchStart(): void {
    if (this.tryClose('matchStart', 0.52)) return;
    this.tone(480, 720, 0.18, 'triangle', 0.1);
  }

  public setLobby(active: boolean): void {
    this.lobbyActive = active;
    if (active) {
      if (this.activeWorldQuip) {
        this.fadeStopQuip(this.activeWorldQuip, 0.05);
        this.activeWorldQuip = null;
      }
      this.pauseAmbience(true);
      this.startLobbyBeds();
    } else {
      this.applyLobby(0.12);
      this.stopLobbyBedsSoon();
    }
  }

  private quipPriorityOf(kind: QuipKind): number {
    switch (kind) {
      case 'win':
      case 'lose':
      case 'death':
        return 100;
      case 'start':
      case 'downed':
        return 80;
      case 'ability':
        return 60;
      case 'zone':
        return 55;
      case 'grenade':
      case 'revive':
        return 48;
      case 'kill':
        return 42;
      case 'heal':
      case 'hurt':
        return 34;
      case 'reload':
      case 'taunt':
        return 26;
      case 'lobby':
        return 25;
      case 'pickup':
        return 15;
      default:
        return 10;
    }
  }

  private pruneQuips(wallNow: number): void {
    if (this.activeQuip && wallNow >= this.activeQuip.endsAt - 0.02) {
      this.activeQuip = null;
    }
    if (this.activeWorldQuip && wallNow >= this.activeWorldQuip.endsAt - 0.02) {
      this.activeWorldQuip = null;
    }
    this.syncSpeechDuck();
  }

  private fadeStopQuip(
    q: { src: AudioBufferSourceNode; gain: GainNode },
    fadeSec = 0.05,
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      q.gain.gain.cancelScheduledValues(now);
      q.gain.gain.setValueAtTime(Math.max(0.0001, q.gain.gain.value), now);
      q.gain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
    } catch {
      // ignore
    }
    window.setTimeout(() => {
      try {
        q.src.stop();
      } catch {
        // already stopped
      }
    }, fadeSec * 1000 + 15);
  }

  private pickQuipIndex(cls: ClassKey, kind: QuipKind): number {
    const count = QUIP_COUNTS[kind];
    if (count <= 1) return 0;
    const mapKey = `${cls}:${kind}`;
    const last = this.lastQuipVariant.get(mapKey);
    let idx = Math.floor(Math.random() * count);
    if (last !== undefined && idx === last) {
      idx = (idx + 1 + Math.floor(Math.random() * (count - 1))) % count;
    }
    this.lastQuipVariant.set(mapKey, idx);
    return idx;
  }

  public playQuip(kind: QuipKind, force = false, cls?: ClassKey): void {
    if (!this.ctx || this.muted) return;
    const charKey = cls ?? this.currentClass;
    const wallNow = performance.now() / 1000;
    this.pruneQuips(wallNow);
    const priority = this.quipPriorityOf(kind);

    if (!force) {
      if (wallNow - this.lastQuipAt < this.quipCooldown) return;
      if (wallNow < this.lastQuipEndsAt + this.quipMinGap) return;
    }

    let delayMs = 0;
    if (this.activeQuip) {
      // Strictly single-channel: only interrupt for forced or significantly higher priority lines
      if (!force && priority < this.activeQuip.priority + 25) return;
      this.fadeStopQuip(this.activeQuip, 0.05);
      this.activeQuip = null;
      delayMs = 65;
    }

    if (this.pendingQuipTimer !== null) {
      window.clearTimeout(this.pendingQuipTimer);
      this.pendingQuipTimer = null;
    }

    const reqId = ++this.quipReqSeq;
    const idx = this.pickQuipIndex(charKey, kind);
    const key = quipSampleKey(charKey, kind, idx);
    const url = quipSampleUrl(charKey, kind, idx);

    const schedulePlay = (buf: AudioBuffer) => {
      const startLine = () => {
        this.pendingQuipTimer = null;
        if (!this.ctx || this.muted || reqId !== this.quipReqSeq) return;
        if (kind === 'lobby' && !this.lobbyActive) return;
        const startWall = performance.now() / 1000;
        const rate = 0.98 + Math.random() * 0.04;
        const dur = buf.duration / Math.max(0.5, rate);

        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.setValueAtTime(rate, now);
        const gain = this.ctx.createGain();
        const vol = (kind === 'lobby' ? 0.3 : kind === 'pickup' ? 0.24 : 0.28) * voiceLoudness(charKey);
        gain.gain.setValueAtTime(vol, now);
        src.connect(gain);
        if (!this.voiceAnalyser) {
          this.voiceAnalyser = this.ctx.createAnalyser();
          this.voiceAnalyser.fftSize = 256;
          this.voiceAnalyser.smoothingTimeConstant = 0.5;
          this.voiceTimeData = new Uint8Array(this.voiceAnalyser.fftSize);
        }
        gain.connect(this.voiceAnalyser);
        gain.connect(this.output()!);
        src.start(now);
        src.stop(now + dur + 0.04);

        const entry = { src, gain, endsAt: startWall + dur, priority };
        this.activeQuip = entry;
        this.lastQuipAt = startWall;
        this.lastQuipEndsAt = startWall + dur;
        src.onended = () => {
          if (this.activeQuip === entry) {
            this.activeQuip = null;
            this.syncSpeechDuck();
          }
        };
        this.syncSpeechDuck();
      };

      if (delayMs > 0) {
        this.pendingQuipTimer = window.setTimeout(startLine, delayMs);
        this.syncSpeechDuck();
      } else {
        startLine();
      }
    };

    const cached = this.samples.get(key);
    if (cached) {
      schedulePlay(cached);
      return;
    }

    // First-gesture or uncached class: decode this clip on demand and play if still current
    void this.fetchAndDecode(key, url).then((buf) => {
      if (!buf || reqId !== this.quipReqSeq || this.muted) return;
      if (kind === 'lobby' && !this.lobbyActive) return;
      delayMs = 0;
      schedulePlay(buf);
    });
  }

  /** Returns whether the main character is currently speaking a voice line. */
  public isSpeaking(): boolean {
    if (!this.activeQuip || this.muted) return false;
    return performance.now() / 1000 < this.activeQuip.endsAt + 0.05;
  }

  /** Real-time normalized voice RMS amplitude (0..1) for lobby lip-sync & speech gestures. */
  public getVoiceLevel(): number {
    if (!this.isSpeaking() || !this.voiceAnalyser) return 0;
    this.voiceAnalyser.getByteTimeDomainData(this.voiceTimeData);
    let sumSq = 0;
    const len = this.voiceTimeData.length;
    for (let i = 0; i < len; i++) {
      const sample = (this.voiceTimeData[i] - 128) / 128;
      sumSq += sample * sample;
    }
    const rms = Math.sqrt(sumSq / len);
    if (rms < 0.012) return 0;
    return Math.min(1, (rms - 0.012) * 7.2);
  }

  /**
   * Plays a spatialized voice line for an NPC (squadmate or nearby enemy) on a
   * dedicated world channel so battlefield chatter stays intelligible and never
   * collides with the player's own voice line.
   */
  public playWorldQuip(
    cls: ClassKey,
    kind: QuipKind,
    distMeters: number,
    pan = 0,
    isAlly = false,
    force = false,
  ): void {
    if (!this.ctx || this.muted || this.lobbyActive) return;
    const maxDist = isAlly ? 48 : 34;
    const rawAtten = Math.max(0, 1 - distMeters / maxDist);
    const atten = isAlly ? Math.max(0.36, rawAtten) : rawAtten;
    if (atten <= 0.1) return;

    const wallNow = performance.now() / 1000;
    this.pruneQuips(wallNow);
    const priority = this.quipPriorityOf(kind) + (isAlly ? 8 : 0);

    if (!force) {
      if (wallNow - this.lastWorldQuipAt < this.worldQuipCooldown) return;
      if (wallNow < this.lastWorldQuipEndsAt + this.worldQuipMinGap) return;
      // Avoid talking right on top of the player's own voice unless it's high-priority ally/downed chatter
      if (this.activeQuip && priority < 55) return;
    }

    if (this.activeWorldQuip) {
      if (!force && priority < this.activeWorldQuip.priority + 20) return;
      this.fadeStopQuip(this.activeWorldQuip, 0.05);
      this.activeWorldQuip = null;
    }

    const idx = this.pickQuipIndex(cls, kind);
    const key = quipSampleKey(cls, kind, idx);
    const buf = this.samples.get(key);
    if (!buf) {
      // Trigger lazy load for next time without delaying this frame's combat event
      void this.preloadClassQuips(cls);
      return;
    }

    const rate = 0.96 + Math.random() * 0.08;
    const dur = buf.duration / Math.max(0.5, rate);
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, now);

    const duck = this.activeQuip ? 0.72 : 1.0;
    const baseVol = (isAlly ? 0.26 : 0.22) * voiceLoudness(cls);
    const vol = baseVol * atten * duck;
    if (vol <= 0.03) return;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);

    let tail: AudioNode = src;
    if (distMeters > 5) {
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      const cutoff = isAlly
        ? Math.max(2400, 9500 - distMeters * 130)
        : Math.max(1500, 9500 - distMeters * 210);
      flt.frequency.setValueAtTime(cutoff, now);
      tail.connect(flt);
      tail = flt;
    }

    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);
      tail.connect(panner);
      tail = panner;
    }

    tail.connect(gain);
    gain.connect(this.output()!);
    src.start(now);
    src.stop(now + dur + 0.04);

    const entry = { src, gain, endsAt: wallNow + dur, priority };
    this.activeWorldQuip = entry;
    this.lastWorldQuipAt = wallNow;
    this.lastWorldQuipEndsAt = wallNow + dur;
    this.syncSpeechDuck();
    src.onended = () => {
      if (this.activeWorldQuip === entry) {
        this.activeWorldQuip = null;
        this.syncSpeechDuck();
      }
    };
  }

  private startLobbyBeds(): void {
    if (!this.ctx || !this.lobbyActive || this.muted) return;
    const music = this.samples.get('lobbyMusic');
    if (music && !this.lobbyMusicSrc) {
      this.lobbyMusicGain = this.ctx.createGain();
      this.lobbyMusicGain.gain.value = 0;
      this.lobbyMusicGain.connect(this.output()!);
      const src = this.ctx.createBufferSource();
      src.buffer = music;
      src.loop = true;
      src.connect(this.lobbyMusicGain);
      src.start();
      this.lobbyMusicSrc = src;
    }
    const hum = this.samples.get('lobbyHum');
    if (hum && !this.lobbyHumSrc) {
      this.lobbyHumGain = this.ctx.createGain();
      this.lobbyHumGain.gain.value = 0;
      this.lobbyHumGain.connect(this.output()!);
      const src = this.ctx.createBufferSource();
      src.buffer = hum;
      src.loop = true;
      src.connect(this.lobbyHumGain);
      src.start();
      this.lobbyHumSrc = src;
    }
    this.applyLobby(0.35);
  }

  private stopLobbyBedsSoon(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    window.setTimeout(() => {
      if (this.lobbyActive) return;
      this.teardownLobbySrc();
    }, 500);
  }

  private teardownLobbySrc(): void {
    for (const src of [this.lobbyMusicSrc, this.lobbyHumSrc]) {
      if (!src) continue;
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    this.lobbyMusicSrc = null;
    this.lobbyHumSrc = null;
  }

  private applyLobby(timeConst = 0.18): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const on = this.lobbyActive && !this.muted;
    this.lobbyMusicGain?.gain.setTargetAtTime(on ? 0.11 : 0, now, timeConst);
    this.lobbyHumGain?.gain.setTargetAtTime(on ? 0.1 : 0, now, timeConst);
  }

  private synthGunshot(sound: WeaponDef['sound'], distMeters: number, suppressed = false): void {
    if (this.muted || !this.ctx || !this.noiseBuf) return;
    const atten = Math.max(0, 1 - distMeters / 52);
    if (atten <= 0.03) return;

    const now = this.ctx.currentTime;
    const pitchJitter = 0.92 + Math.random() * 0.16;

    if (sound === 'rpg') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(320 * pitchJitter, now);
      bp.frequency.exponentialRampToValueAtTime(1150, now + 0.34);
      bp.Q.value = 0.7;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.26 * atten, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxOutput()!);
      src.start(now);
      src.stop(now + 0.4);
      return;
    }

    const vol = atten * (suppressed ? 0.08 : 0.2);
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuf;

    const flt = this.ctx.createBiquadFilter();
    flt.type = suppressed ? 'highpass' : 'bandpass';
    const baseFreq =
      suppressed
        ? 1850
        : sound === 'shotgun'
          ? 520
          : sound === 'dmr'
            ? 840
            : sound === 'lmg'
              ? 960
              : sound === 'smg'
                ? 1520
                : 1180;
    flt.frequency.setValueAtTime(baseFreq * pitchJitter, now);
    flt.Q.value = 0.85;

    const decay = suppressed ? 0.065 : sound === 'shotgun' ? 0.22 : sound === 'dmr' ? 0.24 : 0.11;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(vol * (sound === 'shotgun' ? 1.35 : 1), now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + decay);

    noise.connect(flt);
    flt.connect(nGain);
    nGain.connect(this.sfxOutput()!);
    noise.start(now);
    noise.stop(now + decay + 0.02);

    if (!suppressed) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime((sound === 'shotgun' ? 128 : 176) * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.085);
      const oGain = this.ctx.createGain();
      oGain.gain.setValueAtTime(vol * 0.72, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(oGain);
      oGain.connect(this.sfxOutput()!);
      osc.start(now);
      osc.stop(now + 0.1);
    }
  }

  private synthExplosion(distMeters: number): void {
    if (this.muted || !this.ctx || !this.noiseBuf) return;
    const atten = Math.max(0.05, 1 - distMeters / 68);
    const now = this.ctx.currentTime;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, now);
    lp.frequency.exponentialRampToValueAtTime(48, now + 0.7);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.4 * atten, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    noise.connect(lp);
    lp.connect(g);
    g.connect(this.sfxOutput()!);
    noise.start(now);
    noise.stop(now + 0.8);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.36);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.24 * atten, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(sg);
    sg.connect(this.sfxOutput()!);
    sub.start(now);
    sub.stop(now + 0.4);
  }

  private synthRicochet(distMeters: number): void {
    if (this.muted || !this.ctx) return;
    const atten = Math.max(0, 1 - distMeters / 30);
    if (atten <= 0.08) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const base = 1700 + Math.random() * 1400;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.42, now + 0.075);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.045 * atten, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g);
    g.connect(this.sfxOutput()!);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  private synthDestruction(type: 'wood' | 'concrete' | 'metal', distMeters: number): void {
    if (this.muted || !this.ctx || !this.noiseBuf) return;
    const atten = Math.max(0.06, 1 - distMeters / 48);
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(type === 'wood' ? 1200 : type === 'concrete' ? 760 : 540, now);
    flt.frequency.exponentialRampToValueAtTime(75, now + 0.42);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24 * atten, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.sfxOutput()!);
    src.start(now);
    src.stop(now + 0.48);
  }

  private tone(
    f1: number,
    f2: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
  ): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.sfxOutput()!);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }
}

export function triggerHaptic(pattern: number | number[]): void {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    // Browsers block vibration until the user has interacted with the page; skip quietly instead of spamming console errors.
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (ua && !ua.hasBeenActive) return;
    navigator.vibrate(pattern);
  } catch {
    // Haptics not supported
  }
}
