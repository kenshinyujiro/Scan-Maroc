import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILTIN_SIGNATURE_PRESETS,
  deleteSignaturePreset,
  loadSignatureLibrary,
  saveSignaturePreset,
} from './signatureLibrary.ts';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

test('loadSignatureLibrary returns built-in presets when storage is empty', () => {
  const storage = createMemoryStorage();
  const list = loadSignatureLibrary(storage);
  assert.equal(list.length, BUILTIN_SIGNATURE_PRESETS.length);
  assert.ok(list.every((p) => p.builtIn === true && p.pointsCount > 0));
});

test('saveSignaturePreset persists custom ground-truth preset and deleteSignaturePreset removes it', () => {
  const storage = createMemoryStorage();
  const { preset, library } = saveSignaturePreset(
    'بصمة تجويف تافيلالت',
    '31.2812, -4.2768\n31.2804, -4.2775',
    'مطمورة معروفة في تافيلالت',
    storage,
  );
  assert.ok(preset);
  assert.equal(preset.pointsCount, 2);
  assert.equal(preset.builtIn, false);
  assert.equal(library.length, BUILTIN_SIGNATURE_PRESETS.length + 1);

  const reloaded = loadSignatureLibrary(storage);
  assert.equal(reloaded[0].id, preset.id);
  assert.equal(reloaded[0].name, 'بصمة تجويف تافيلالت');

  const afterDelete = deleteSignaturePreset(preset.id, storage);
  assert.equal(afterDelete.length, BUILTIN_SIGNATURE_PRESETS.length);
  assert.ok(afterDelete.every((p) => p.id !== preset.id));
});

test('saveSignaturePreset rejects invalid coordinates or empty name', () => {
  const storage = createMemoryStorage();
  const badCoords = saveSignaturePreset('Test', 'not coordinates at all', undefined, storage);
  assert.equal(badCoords.preset, null);
  const badName = saveSignaturePreset('   ', '31.21, -7.87', undefined, storage);
  assert.equal(badName.preset, null);
});
