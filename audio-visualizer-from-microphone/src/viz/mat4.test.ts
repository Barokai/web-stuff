import { describe, expect, it } from "vitest";
import { identity, multiply, perspective, rotationY, transformPoint, translation } from "./mat4";

describe("mat4", () => {
  it("identity leaves points alone", () => {
    expect(transformPoint(identity(), 1, 2, 3)).toEqual([1, 2, 3, 1]);
  });
  it("translates", () => {
    expect(transformPoint(translation(1, 2, 3), 1, 1, 1)).toEqual([2, 3, 4, 1]);
  });
  it("multiplies right-to-left", () => {
    const m = multiply(translation(10, 0, 0), rotationY(Math.PI / 2));
    const [x, , z] = transformPoint(m, 0, 0, 1);
    expect(x).toBeCloseTo(11);
    expect(z).toBeCloseTo(0);
  });
  it("perspective puts the near/far planes at -1/+1 after the divide", () => {
    const p = perspective(Math.PI / 2, 1, 1, 10);
    const near = transformPoint(p, 0, 0, -1);
    const far = transformPoint(p, 0, 0, -10);
    expect(near[2] / near[3]).toBeCloseTo(-1);
    expect(far[2] / far[3]).toBeCloseTo(1);
  });
});
