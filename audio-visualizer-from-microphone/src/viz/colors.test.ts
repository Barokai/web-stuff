import { describe, expect, it } from 'vitest';
import { applyGain, schemeColor, schemeRgb } from './colors';

describe('schemeColor', () => {
  it('clamps the position to 0..1', () => {
    expect(schemeColor('fire', -5)).toBe(schemeColor('fire', 0));
    expect(schemeColor('fire', 5)).toBe(schemeColor('fire', 1));
  });

  it('differs between schemes and carries alpha', () => {
    expect(schemeColor('mono', 0.5)).toBe('hsla(0, 0%, 65%, 1)');
    expect(schemeColor('ocean', 0.5, 0.5)).toContain(', 0.5)');
    expect(schemeColor('spectrum', 0.5)).not.toBe(schemeColor('fire', 0.5));
  });
});

describe('applyGain', () => {
  it('scales and clamps to 255', () => {
    const data = Uint8Array.from([0, 100, 200]);
    applyGain(data, 2);
    expect([...data]).toEqual([0, 200, 255]);
  });

  it('leaves data untouched for gain 1', () => {
    const data = Uint8Array.from([1, 2, 3]);
    applyGain(data, 1);
    expect([...data]).toEqual([1, 2, 3]);
  });
});

describe('schemeRgb', () => {
  it('converts the scheme colors to 0..1 RGB', () => {
    const [r, g, b] = schemeRgb('spectrum', 0); // hsl(0, 100%, 50%) = red
    expect([r, g, b].map(v => Math.round(v * 100) / 100)).toEqual([1, 0, 0]);
    const grey = schemeRgb('mono', 0); // hsl(0, 0%, 30%)
    expect(grey[0]).toBeCloseTo(0.3);
    expect(grey[1]).toBeCloseTo(0.3);
    expect(grey[2]).toBeCloseTo(0.3);
  });
});
