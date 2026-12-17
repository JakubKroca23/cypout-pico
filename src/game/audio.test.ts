import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setImmediate } from 'node:timers/promises';
import test, { type TestContext } from 'node:test';
import { TacticalAudio } from './audio';
import { TacticalGameEngine } from './engine';
import { CLASSES, CLASS_ORDER, isShieldClass } from './types';

type FakeGain = {
  gain: { value: number; targets: number[]; setTargetAtTime(value: number): void };
  connections: unknown[];
  connect(destination: unknown): void;
};

type AudioInternals = {
  rawSamples: Map<string, ArrayBuffer>;
  samples: Map<string, unknown>;
  fetchAndDecode(key: string, url: string): Promise<unknown>;
};

function fakeBrowserAudio(
  t: TestContext,
  respond?: (url: string) => Response | Promise<Response> | null,
) {
  const started: unknown[] = [];
  const stopped: unknown[] = [];
  const requests: string[] = [];
  const gainNodes: FakeGain[] = [];
  const activation = { hasBeenActive: false };
  let contextState: AudioContextState = 'suspended';
  let closeCount = 0;
  let currentContext: FakeAudioContext | undefined;
  let deliverMusic: ((response: Response) => void) | undefined;

  class FakeAudioContext {
    sampleRate = 8;
    currentTime = 0;
    destination = {};
    constructor() {
      currentContext = this;
    }
    get state() { return contextState; }
    async resume() { contextState = 'running'; }
    async close() {
      closeCount++;
      contextState = 'closed';
    }
    createBuffer() { return { getChannelData: () => new Float32Array(16) }; }
    async decodeAudioData(data: ArrayBuffer) { return new Uint8Array(data)[0]; }
    createGain(): FakeGain {
      const node: FakeGain = {
        gain: {
          value: 0,
          targets: [],
          setTargetAtTime(value: number) {
            this.value = value;
            this.targets.push(value);
          },
        },
        connections: [],
        connect(destination: unknown) {
          this.connections.push(destination);
        },
      };
      gainNodes.push(node);
      return node;
    }
    createBufferSource() {
      return {
        buffer: 0,
        connect() {},
        stop() { stopped.push(this.buffer); },
        start() { started.push(this.buffer); },
      };
    }
  }

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { AudioContext: FakeAudioContext, setTimeout },
  });
  Object.defineProperty(navigator, 'userActivation', { configurable: true, value: activation });
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'window');
    Reflect.deleteProperty(navigator, 'userActivation');
  });
  t.mock.method(globalThis, 'fetch', (url: string) => {
    requests.push(url);
    const custom = respond?.(url);
    if (custom) return custom;
    if (url === '/music/lobby.mp3') {
      return new Promise<Response>((resolve) => { deliverMusic = resolve; });
    }
    if (url === '/sfx/storm-wind.mp3' || url === '/sfx/lobby-hum.mp3') {
      return new Promise<Response>(() => {});
    }
    return Promise.resolve(new Response(null, { status: 404 }));
  });

  return {
    activation,
    requests,
    started,
    stopped,
    gainNodes,
    destination: () => currentContext?.destination,
    closeCount: () => closeCount,
    contextState: () => contextState,
    finishMusic() {
      assert.ok(deliverMusic, 'the lobby music should have been requested');
      deliverMusic(new Response(new Uint8Array([1])));
    },
  };
}

for (const mode of ['solo', 'squad'] as const) {
  test(`selecting ${mode} in the lobby requests music and resumes Web Audio`, async (t) => {
    const browser = fakeBrowserAudio(t);
    const engine = Object.assign(Object.create(TacticalGameEngine.prototype), {
      phase: 'title',
      audio: new TacticalAudio(),
    }) as Pick<TacticalGameEngine, 'setMatchMode'>;

    engine.setMatchMode(mode);
    assert.equal(browser.requests.length, 0, 'loading must wait for a user gesture');

    browser.activation.hasBeenActive = true;
    engine.setMatchMode(mode);
    assert.ok(browser.requests.includes('/music/lobby.mp3'));
    assert.equal(browser.contextState(), 'running');

    browser.finishMusic();
    await setImmediate();
    assert.deepEqual(browser.started, [1]);
  });
}

test('starts the soundtrack as soon as it decodes, even with other sounds pending', async (t) => {
  const browser = fakeBrowserAudio(t);
  const audio = new TacticalAudio();
  browser.activation.hasBeenActive = true;
  audio.init();
  audio.setLobby(true);

  browser.finishMusic();
  await setImmediate();
  assert.deepEqual(browser.started, [1]);

  audio.setLobby(true);
  assert.deepEqual(browser.started, [1], 'reentering an active lobby should not duplicate the music');
});

test('does not start late lobby music once a match has started', async (t) => {
  const browser = fakeBrowserAudio(t);
  const audio = new TacticalAudio();
  browser.activation.hasBeenActive = true;
  audio.init();
  audio.setLobby(true);
  audio.setLobby(false);

  browser.finishMusic();
  await setImmediate();
  assert.deepEqual(browser.started, []);

  audio.setLobby(true);
  assert.deepEqual(browser.started, [1], 'the decoded music should play on returning to the lobby');
});

test('setMasterVolume clamps to 0..1 and drives the master gain smoothly', (t) => {
  const browser = fakeBrowserAudio(t);
  const audio = new TacticalAudio();
  browser.activation.hasBeenActive = true;
  audio.init();

  const master = browser.gainNodes.find((node) =>
    node.connections.includes(browser.destination()),
  );
  assert.ok(master, 'init should create a master gain connected to the destination');
  assert.equal(master.gain.value, 0.8);

  audio.setMasterVolume(0.35);
  assert.equal(audio.getMasterVolume(), 0.35);
  assert.equal(master.gain.targets.at(-1), 0.35);

  audio.setMasterVolume(2);
  assert.equal(audio.getMasterVolume(), 1);
  assert.equal(master.gain.targets.at(-1), 1);

  audio.setMasterVolume(-0.5);
  assert.equal(audio.getMasterVolume(), 0);
  assert.equal(master.gain.targets.at(-1), 0);

  audio.setMasterVolume(Number.NaN);
  assert.equal(audio.getMasterVolume(), 1);
  assert.equal(master.gain.targets.at(-1), 1);

  audio.setMasterVolume(Number.POSITIVE_INFINITY);
  assert.equal(audio.getMasterVolume(), 1);
  assert.equal(master.gain.targets.at(-1), 1);

  audio.setMasterVolume(0.6);
  audio.setMuted(true);
  assert.equal(master.gain.targets.at(-1), 0);
  assert.equal(audio.getMasterVolume(), 0.6);
  audio.setMuted(false);
  assert.equal(master.gain.targets.at(-1), 0.6);
});

test('drops raw compressed bytes after successful decode', async (t) => {
  const browser = fakeBrowserAudio(t, (url) =>
    url === '/sfx/rifle.mp3' ? new Response(new Uint8Array([7])) : null,
  );
  const audio = new TacticalAudio();
  browser.activation.hasBeenActive = true;
  audio.init();

  const internals = audio as unknown as AudioInternals;
  const decoded = await internals.fetchAndDecode('rifle', '/sfx/rifle.mp3');
  assert.equal(decoded, 7);
  assert.equal(internals.samples.get('rifle'), 7);
  assert.equal(internals.rawSamples.has('rifle'), false);
});

test('preloadAllAssets loads quips only for the current class with monotonic progress', async (t) => {
  const browser = fakeBrowserAudio(t, () => new Response(null, { status: 404 }));
  const audio = new TacticalAudio();
  audio.setCharacter('medic');

  const progress: [number, number][] = [];
  await audio.preloadAllAssets((loaded, total) => progress.push([loaded, total]));

  const voiceRequests = browser.requests.filter((url) => url.startsWith('/voice/'));
  assert.equal(voiceRequests.length, 28);
  assert.ok(voiceRequests.every((url) => url.startsWith('/voice/medic/')));
  for (const other of ['assault', 'tank', 'sniper']) {
    assert.equal(
      browser.requests.some((url) => url.startsWith(`/voice/${other}/`)),
      false,
      `should not preload ${other} quips`,
    );
  }

  assert.equal(progress[0][0], 0);
  assert.equal(progress[0][1], 63);
  assert.equal(progress.length, 64);
  for (let i = 1; i < progress.length; i++) {
    assert.equal(progress[i][1], 63);
    assert.equal(progress[i][0], i);
  }
});

test('preloadAllClassQuips loads only the current class and deduplicates work', async (t) => {
  const browser = fakeBrowserAudio(t, () => new Response(null, { status: 404 }));
  const audio = new TacticalAudio();
  audio.setCharacter('tank');
  browser.activation.hasBeenActive = true;
  audio.init();
  audio.preloadAllClassQuips();
  audio.preloadAllClassQuips();
  await setImmediate();
  await setImmediate();

  const voiceRequests = browser.requests.filter((url) => url.startsWith('/voice/'));
  assert.equal(voiceRequests.length, 28);
  assert.ok(voiceRequests.every((url) => url.startsWith('/voice/tank/')));
  assert.equal(new Set(voiceRequests).size, voiceRequests.length);
  for (const other of ['assault', 'medic', 'sniper']) {
    assert.equal(
      browser.requests.some((url) => url.startsWith(`/voice/${other}/`)),
      false,
      `should not load ${other} quips`,
    );
  }
});

test('Havíř and Laco are separate shield operators with their own complete voice sets', async (t) => {
  const browser = fakeBrowserAudio(t, () => new Response(null, { status: 404 }));
  const audio = new TacticalAudio();
  for (const [key, name] of [['havir', 'Havíř'], ['assault', 'Laco Horváth']] as const) {
    assert.ok(CLASS_ORDER.includes(key));
    assert.equal(CLASSES[key].name, name);
    assert.ok(isShieldClass(key));
    browser.requests.length = 0;
    audio.setCharacter(key);
    await audio.preloadAllAssets(() => {});
    const voices = browser.requests.filter((url) => url.startsWith('/voice/'));
    assert.equal(new Set(voices).size, 28);
    assert.ok(voices.every((url) => url.startsWith(`/voice/${key}/`)));
    await Promise.all(voices.map(async (url) => {
      const clip = await readFile(new URL(`../../public${url}`, import.meta.url));
      assert.ok(clip.length > 0, url);
    }));
  }
  const havir = await readFile(new URL('../../public/voice/havir/lobby-1.mp3', import.meta.url));
  const laco = await readFile(new URL('../../public/voice/assault/lobby-1.mp3', import.meta.url));
  assert.notDeepEqual(havir, laco);
});

test('dispose stops playback, closes the context once, and is idempotent', async (t) => {
  const browser = fakeBrowserAudio(t);
  const audio = new TacticalAudio();

  audio.dispose();

  browser.activation.hasBeenActive = true;
  audio.init();
  audio.setLobby(true);
  browser.finishMusic();
  await setImmediate();
  assert.deepEqual(browser.started, [1]);

  audio.dispose();
  audio.dispose();
  await setImmediate();

  assert.ok(browser.stopped.includes(1), 'playing sources should be stopped');
  assert.equal(browser.closeCount(), 1);
  assert.equal(browser.contextState(), 'closed');
});
