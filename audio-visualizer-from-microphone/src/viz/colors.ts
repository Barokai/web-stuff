export type ColorScheme = 'spectrum' | 'ocean' | 'fire' | 'mono';

export const COLOR_SCHEMES: Record<ColorScheme, string> = {
  spectrum: 'Spectrum',
  ocean: 'Ocean',
  fire: 'Fire',
  mono: 'Mono',
};

/** CSS color for a position `t` (0..1, e.g. amplitude or frequency index) in the given scheme. */
export function schemeColor(scheme: ColorScheme, t: number, alpha = 1): string {
  const x = Math.min(Math.max(t, 0), 1);
  switch (scheme) {
    case 'ocean':
      return `hsla(${180 + x * 60}, 90%, ${35 + x * 30}%, ${alpha})`;
    case 'fire':
      return `hsla(${x * 60}, 100%, ${35 + x * 25}%, ${alpha})`;
    case 'mono':
      return `hsla(0, 0%, ${30 + x * 70}%, ${alpha})`;
    default:
      return `hsla(${x * 360}, 100%, 50%, ${alpha})`;
  }
}

/** Scales byte frequency data in place by `gain` (clamped to 255). */
export function applyGain(data: Uint8Array, gain: number): void {
  if (gain === 1) return;
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.min(255, Math.round(data[i] * gain));
  }
}
