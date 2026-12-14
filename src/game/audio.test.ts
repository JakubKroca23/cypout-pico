import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import test, { type TestContext } from 'node:test';
import { TacticalAudio } from './audio';
import { TacticalGameEngine } from './engine';

function fakeBrowserAudio(t: TestContext) {
  const started: number[] = [];
  const requests: string[] = [];
  const activation = { hasBeenActive: false };
  let contextState: AudioContextState = 'suspended';
  let deliverMusic: ((response: Response) => void) | undefined;

  class FakeAudioContext {
    sampleRate = 8;
    currentTime = 0;
    destination = {};
    get state() { return contextState; }
    async resume() { contextState = 'running'; }
    createBuffer() { return { getChannelData: () => new Float32Array(16) }; }
    async decodeAudioData(data: ArrayBuffer) { return new Uint8Array(data)[0]; }
    createGain() { return { gain: { value: 0, setTargetAtTime() {} }, connect() {} }; }
    createBufferSource() {
      return {
        buffer: 0,
        connect() {},
        stop() {},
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
