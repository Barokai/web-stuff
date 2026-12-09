import { describe, expect, it } from "vitest";
import { clampEffects, impulseResponse } from "./effects";

describe("clampEffects", () => {
  it("limits every value to its range and ignores NaN", () => {
    expect(clampEffects({ bass: 50, treble: -50, echo: 3, reverb: -1 })).toEqual({ bass: 12, treble: -12, echo: 1, reverb: 0 });
    expect(clampEffects({ bass: NaN, treble: 3, echo: 0.5, reverb: 0.5 }).bass).toBe(0);
  });
});

describe("impulseResponse", () => {
  it("has the requested length and decays towards silence", () => {
    const ir = impulseResponse(1000, 1, 3, () => 1);
    expect(ir).toHaveLength(1000);
    expect(ir[0]).toBeCloseTo(1);
    expect(Math.abs(ir[999])).toBeLessThan(1e-6);
    expect(Math.abs(ir[100])).toBeGreaterThan(Math.abs(ir[500]));
  });
});
