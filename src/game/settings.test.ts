import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SETTINGS, loadSettings, resetSettings, saveSettings } from './settings';

function withStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
  });
  return store;
}

test('loadSettings returns defaults when storage is empty', (t) => {
  withStorage();
  t.after(() => Reflect.deleteProperty(globalThis, 'localStorage'));
  assert.deepEqual(loadSettings(), DEFAULT_SETTINGS);
});

test('saveSettings clamps volume, sensitivity and invalid quality', (t) => {
  withStorage();
  t.after(() => Reflect.deleteProperty(globalThis, 'localStorage'));

  saveSettings({ masterVolume: 2.4, lookSensitivity: -5, quality: 'ultra' as never });
  const loaded = loadSettings();
  assert.equal(loaded.masterVolume, 1);
  assert.equal(loaded.lookSensitivity, 0.25);
  assert.equal(loaded.quality, 'medium');

  saveSettings({ masterVolume: Number.NaN, lookSensitivity: 99, quality: 'high' });
  const again = loadSettings();
  assert.equal(again.masterVolume, DEFAULT_SETTINGS.masterVolume);
  assert.equal(again.lookSensitivity, 3);
  assert.equal(again.quality, 'high');

  assert.deepEqual(resetSettings(), DEFAULT_SETTINGS);
});

test('loadSettings survives corrupted JSON', (t) => {
  withStorage({ ova_bg_settings_v1: '{not json' });
  t.after(() => Reflect.deleteProperty(globalThis, 'localStorage'));
  assert.deepEqual(loadSettings(), DEFAULT_SETTINGS);
});
