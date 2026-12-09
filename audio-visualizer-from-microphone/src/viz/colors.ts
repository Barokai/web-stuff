export type ColorScheme = 'spectrum' | 'ocean' | 'fire' | 'mono';

export const COLOR_SCHEMES: Record<ColorScheme, string> = {
  spectrum: 'Spectrum',
  ocean: 'Ocean',
  fire: 'Fire',
  mono: 'Mono',
};

/** [hue 0..360, saturation %, lightness %] for a position `t` (0..1) in the given scheme. */
export function schemeHsl(scheme: ColorScheme, t: number): [number, number, number] {
  const x = Math.min(Math.max(t, 0), 1);
  switch (scheme) {
    case 'ocean':
      return [180 + x * 60, 90, 35 + x * 30];
    case 'fire':
      return [x * 60, 100, 35 + x * 25];
    case 'mono':
      return [0, 0, 30 + x * 70];
    default:
      return [x * 360, 100, 50];
  }
}

/** CSS color for a position `t` (0..1, e.g. amplitude or frequency index) in the given scheme. */
export function schemeColor(scheme: ColorScheme, t: number, alpha = 1): string {
  const [h, s, l] = schemeHsl(scheme, t);
  return `hsla(${h}, ${s}%, ${l}%, ${alpha})`;
}

/** Same color as [r, g, b] in 0..1 (for WebGL). */
export function schemeRgb(scheme: ColorScheme, t: number): [number, number, number] {
  const [h, s, l] = schemeHsl(scheme, t);
  const sat = s / 100;
  const light = l / 100;
  const a = sat * Math.min(light, 1 - light);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [channel(0), channel(8), channel(4)];
}

/** Scales byte frequency data in place by `gain` (clamped to 255). */
export function applyGain(data: Uint8Array, gain: number): void {
  if (gain === 1) return;
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.min(255, Math.round(data[i] * gain));
  }
}
