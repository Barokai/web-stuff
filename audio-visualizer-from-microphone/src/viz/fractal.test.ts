import { describe, expect, it } from "vitest";
import { FractalVisualizer } from "./fractal";

describe("FractalVisualizer.render", () => {
  it("returns an RGBA buffer of the requested size without touching the DOM", () => {
    const pixels = new FractalVisualizer().render(new Uint8Array(64).fill(180), 40, 30);
    expect(pixels).toHaveLength(40 * 30 * 4);
    expect(pixels.some(v => v > 0)).toBe(true);
  });
  it("is audio reactive: different spectra give different frames", () => {
    const quiet = new FractalVisualizer().render(new Uint8Array(64).fill(5), 40, 30);
    const loud = new FractalVisualizer().render(new Uint8Array(64).fill(250), 40, 30);
    expect(Array.from(quiet)).not.toEqual(Array.from(loud));
  });
});
