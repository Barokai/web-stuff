import { describe, expect, it } from "vitest";
import { SpectrumHistory } from "./history";

describe("SpectrumHistory", () => {
  it("averages bins into columns, scaled to 0..1", () => {
    const h = new SpectrumHistory(5, 2);
    h.push(new Uint8Array([0, 0, 255, 255]));
    expect(Array.from(h.rows[0])).toEqual([0, 1]);
  });
  it("keeps newest first and drops the oldest beyond the limit", () => {
    const h = new SpectrumHistory(2, 1);
    h.push(new Uint8Array([51]));
    h.push(new Uint8Array([102]));
    h.push(new Uint8Array([255]));
    expect(h.rows).toHaveLength(2);
    expect(h.rows[0][0]).toBe(1);
    expect(h.rows[1][0]).toBeCloseTo(0.4);
  });
  it("handles fewer bins than columns", () => {
    const h = new SpectrumHistory(1, 4);
    h.push(new Uint8Array([255, 0]));
    expect(h.rows[0]).toHaveLength(4);
  });
});
