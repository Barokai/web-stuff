import { describe, expect, it } from 'vitest';
import { BUILT_IN_PRESETS, cleanPresetName, loadUserPresets, parseSettings, saveUserPresets } from './presets';

const memory = (initial?: string) => {
  const data = new Map<string, string>(initial === undefined ? [] : [['audio-visualizer-presets', initial]]);
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe('presets', () => {
  it('all built-in presets are valid', () => {
    for (const settings of Object.values(BUILT_IN_PRESETS)) {
      expect(parseSettings(settings)).toEqual(settings);
    }
  });

  it('round-trips user presets through storage', () => {
    const storage = memory();
    expect(saveUserPresets(storage, { Mine: BUILT_IN_PRESETS['Calm ocean'] })).toBe(true);
    expect(loadUserPresets(storage)).toEqual({ Mine: BUILT_IN_PRESETS['Calm ocean'] });
  });

  it('ignores corrupt storage and invalid entries', () => {
    expect(loadUserPresets(memory('{not json'))).toEqual({});
    expect(loadUserPresets(memory('[1,2]'))).toEqual({});
    const mixed = JSON.stringify({ Good: BUILT_IN_PRESETS.Default, Bad: { ...BUILT_IN_PRESETS.Default, gain: 99 } });
    expect(Object.keys(loadUserPresets(memory(mixed)))).toEqual(['Good']);
  });

  it('treats modes missing from an older saved preset as off', () => {
    const { spectrum, beat, particles, landscape, ...old } = BUILT_IN_PRESETS.Default.modes;
    const parsed = parseSettings({ ...BUILT_IN_PRESETS.Default, modes: old });
    expect(parsed?.modes).toEqual({ ...old, spectrum: false, beat: false, particles: false, landscape: false });
  });

  it.each([
    { colorScheme: 'nope' },
    { fftSize: 100 },
    { smoothing: 1 },
    { modes: { bars: 'yes' } },
  ])('rejects invalid settings %j', (patch) => {
    expect(parseSettings({ ...BUILT_IN_PRESETS.Default, ...patch })).toBeNull();
  });

  it('reports a failing storage instead of throwing', () => {
    const failing = { setItem: () => { throw new Error('quota'); } };
    expect(saveUserPresets(failing, {})).toBe(false);
    expect(loadUserPresets({ getItem: () => { throw new Error('denied'); } })).toEqual({});
  });

  it('cleans names', () => {
    expect(cleanPresetName('  My look ')).toBe('My look');
    expect(cleanPresetName('   ')).toBeNull();
    expect(cleanPresetName('Default')).toBeNull();
  });
});
