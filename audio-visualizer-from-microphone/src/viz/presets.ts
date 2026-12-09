import { COLOR_SCHEMES, type ColorScheme } from './colors';

export type Mode = 'bars' | 'waves' | 'circles' | 'fractal' | 'spectrum' | 'beat' | 'particles' | 'landscape';

export interface Settings {
  colorScheme: ColorScheme;
  gain: number;
  smoothing: number;
  fftSize: number;
  modes: Record<Mode, boolean>;
}

export const BUILT_IN_PRESETS: Record<string, Settings> = {
  Default: {
    colorScheme: 'spectrum',
    gain: 1,
    smoothing: 0.8,
    fftSize: 256,
    modes: { bars: true, waves: false, circles: false, fractal: false, spectrum: false, beat: false, particles: false, landscape: false },
  },
  'Calm ocean': {
    colorScheme: 'ocean',
    gain: 1.5,
    smoothing: 0.9,
    fftSize: 128,
    modes: { bars: false, waves: true, circles: true, fractal: false, spectrum: false, beat: false, particles: false, landscape: false },
  },
  'Fire dance': {
    colorScheme: 'fire',
    gain: 2,
    smoothing: 0.5,
    fftSize: 256,
    modes: { bars: true, waves: false, circles: false, fractal: true, spectrum: false, beat: false, particles: false, landscape: false },
  },
  'Beat pulse': {
    colorScheme: 'fire',
    gain: 1.5,
    smoothing: 0.5,
    fftSize: 256,
    modes: { bars: false, waves: false, circles: false, fractal: false, spectrum: true, beat: true, particles: false, landscape: false },
  },
  'Mono scope': {
    colorScheme: 'mono',
    gain: 1,
    smoothing: 0.3,
    fftSize: 512,
    modes: { bars: false, waves: true, circles: false, fractal: false, spectrum: false, beat: false, particles: false, landscape: false },
  },
};

const STORAGE_KEY = 'audio-visualizer-presets';
const FFT_SIZES = [64, 128, 256, 512];
const MODES: Mode[] = ['bars', 'waves', 'circles', 'fractal', 'spectrum', 'beat', 'particles', 'landscape'];

const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

/** Returns the settings if `value` is a valid, complete settings object, otherwise null. */
export function parseSettings(value: unknown): Settings | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const modes = v.modes as Record<string, unknown> | undefined;
  if (
    typeof v.colorScheme !== 'string' ||
    !(v.colorScheme in COLOR_SCHEMES) ||
    !inRange(v.gain, 0.5, 4) ||
    !inRange(v.smoothing, 0, 0.95) ||
    !FFT_SIZES.includes(v.fftSize as number) ||
    typeof modes !== 'object' ||
    modes === null ||
    // Modes added after a preset was saved are simply off.
    !MODES.every((mode) => modes[mode] === undefined || typeof modes[mode] === 'boolean')
  ) {
    return null;
  }
  return {
    colorScheme: v.colorScheme as ColorScheme,
    gain: v.gain,
    smoothing: v.smoothing,
    fftSize: v.fftSize as number,
    modes: Object.fromEntries(MODES.map((mode) => [mode, modes[mode] === true])) as Record<Mode, boolean>,
  };
}

/** Loads the user's saved presets; anything unreadable or invalid is ignored (never throws). */
export function loadUserPresets(storage: Pick<Storage, 'getItem'>): Record<string, Settings> {
  try {
    const raw = JSON.parse(storage.getItem(STORAGE_KEY) ?? '{}') as unknown;
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
    const presets: Record<string, Settings> = {};
    for (const [name, settings] of Object.entries(raw)) {
      const parsed = parseSettings(settings);
      if (parsed) presets[name] = parsed;
    }
    return presets;
  } catch {
    return {};
  }
}

/** Saves the presets; returns false if storage is unavailable or full. */
export function saveUserPresets(storage: Pick<Storage, 'setItem'>, presets: Record<string, Settings>): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(presets));
    return true;
  } catch {
    return false;
  }
}

/** Trims a preset name; empty names and names of built-in presets are not allowed. */
export function cleanPresetName(name: string): string | null {
  const trimmed = name.trim().slice(0, 40);
  return trimmed === '' || trimmed in BUILT_IN_PRESETS ? null : trimmed;
}
