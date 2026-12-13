import type { WeaponDef } from './types';

const SAMPLE_URLS: Record<string, string> = {
  rain: '/sfx/rain.mp3',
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

export class TacticalAudio {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private noiseRain: AudioBufferSourceNode | null = null;
  private sampleRain: AudioBufferSourceNode | null = null;
  private sampleWind: AudioBufferSourceNode | null = null;
  private samples = new Map<string, AudioBuffer>();
  private loading: Promise<void> | null = null;
  private muted = false;
  private ambiencePaused = false;
  private inStorm = false;

  public init(): void {
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (ua && !ua.hasBeenActive) {
      return;
    }
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      void this.loadSamples();
      return;
    }
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const sr = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, sr * 2, sr);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.startNoiseRain();
      void this.loadSamples();
    } catch {
      // Audio unavailable in headless or restricted context
    }
  }

  private loadSamples(): Promise<void> {
    if (this.loading || !this.ctx) return Promise.resolve();
    const ctx = this.ctx;
    this.loading = (async () => {
      await Promise.all(
        Object.entries(SAMPLE_URLS).map(async ([key, url]) => {
          try {
            const res = await fetch(url);
            if (!res.ok) return;
            const raw = await res.arrayBuffer();
            const audio = await ctx.decodeAudioData(raw.slice(0));
            this.samples.set(key, audio);
          } catch {
            // Missing sample keeps the synthesised fallback
          }
        }),
      );
      this.startSampleAmbience();
    })();
    return this.loading;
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
    this.rainGain.connect(this.ctx.destination);
    src.start();
    this.noiseRain = src;
    this.applyAmbience(0.05);
  }

  private startSampleAmbience(): void {
    if (!this.ctx) return;
    const rain = this.samples.get('rain');
    if (rain && !this.sampleRain) {
      if (!this.rainGain) {
        this.rainGain = this.ctx.createGain();
        this.rainGain.gain.value = 0;
        this.rainGain.connect(this.ctx.destination);
      }
      if (this.noiseRain) {
        try {
          this.noiseRain.stop();
        } catch {
          // Already stopped
        }
        this.noiseRain = null;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = rain;
      src.loop = true;
      src.connect(this.rainGain);
      src.start();
      this.sampleRain = src;
    }

    const wind = this.samples.get('wind');
    if (wind && !this.sampleWind) {
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      const src = this.ctx.createBufferSource();
      src.buffer = wind;
      src.loop = true;
      src.connect(this.windGain);
      this.windGain.connect(this.ctx.destination);
      src.start();
      this.sampleWind = src;
    }
    this.applyAmbience(0.15);
  }

  private applyAmbience(timeConst = 0.08): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const silent = this.muted || this.ambiencePaused;
    const rainVol = silent ? 0 : this.sampleRain ? 0.17 : 0.025;
    const windVol = silent || !this.inStorm ? 0 : 0.14;
    this.rainGain?.gain.setTargetAtTime(rainVol, now, timeConst);
    this.windGain?.gain.setTargetAtTime(windVol, now, timeConst);
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    this.applyAmbience();
  }

  public isMuted(): boolean {
    return this.muted;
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
    gain.connect(this.ctx.destination);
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
        ? 0.62
        : key === 'rpg'
          ? 0.68
          : key === 'suppressed'
            ? 0.3
            : key === 'dmr'
              ? 0.55
              : key === 'lmg'
                ? 0.46
                : key === 'pistol'
                  ? 0.42
                  : 0.48;
    const maxDist = key === 'suppressed' ? 26 : sound === 'rpg' ? 64 : 52;
    if (this.trySample(key, distMeters, maxDist, base)) return;
    this.synthGunshot(sound, distMeters, suppressed);
  }

  public playExplosion(distMeters: number): void {
    if (this.muted || !this.ctx) return;
    if (this.trySample('explosion', distMeters, 68, 0.75)) return;
    this.synthExplosion(distMeters);
  }

  public playRicochet(distMeters: number): void {
    if (this.muted || !this.ctx) return;
    if (this.trySample('ricochet', distMeters, 30, 0.4)) return;
    this.synthRicochet(distMeters);
  }

  public playDestruction(type: 'wood' | 'concrete' | 'metal', distMeters: number): void {
    if (this.muted || !this.ctx) return;
    if (this.trySample(type, distMeters, 48, 0.6)) return;
    this.synthDestruction(type, distMeters);
  }

  public playFootstep(distMeters: number, isPlayer: boolean): void {
    if (this.muted || !this.ctx) return;
    const key = Math.random() < 0.5 && this.samples.has('footstep2') ? 'footstep2' : 'footstep';
    const buf = this.samples.get(key) ?? this.samples.get('footstep');
    if (!buf) return;
    const atten = isPlayer ? 1 : Math.max(0, 1 - distMeters / 18);
    if (!isPlayer && atten <= 0.08) return;
    const vol = (isPlayer ? 0.28 : 0.18) * atten;
    const lowpass = isPlayer ? 0 : Math.max(1400, 9000 - distMeters * 220);
    this.playBuffer(buf, vol, 0.9 + Math.random() * 0.2, lowpass);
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
      g.gain.setValueAtTime(0.36 * atten, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.4);
      return;
    }

    const vol = atten * (suppressed ? 0.12 : 0.28);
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
    nGain.connect(this.ctx.destination);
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
      oGain.connect(this.ctx.destination);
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
    g.gain.setValueAtTime(0.55 * atten, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    noise.connect(lp);
    lp.connect(g);
    g.connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + 0.8);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.36);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.35 * atten, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(sg);
    sg.connect(this.ctx.destination);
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
    g.connect(this.ctx.destination);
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
    g.gain.setValueAtTime(0.34 * atten, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.ctx.destination);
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
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }
}

export function triggerHaptic(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Haptics not supported
  }
}
