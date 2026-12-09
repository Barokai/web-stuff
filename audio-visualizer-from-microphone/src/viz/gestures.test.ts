import { describe, expect, it } from "vitest";
import { classifyGesture, cycle, isDoubleTap } from "./gestures";

const p = (x: number, y: number, t: number) => ({ x, y, t });

describe("classifyGesture", () => {
  it("detects horizontal swipes", () => {
    expect(classifyGesture(p(200, 100, 0), p(100, 110, 200))).toBe("swipe-left");
    expect(classifyGesture(p(100, 100, 0), p(220, 90, 200))).toBe("swipe-right");
  });
  it("detects taps", () => {
    expect(classifyGesture(p(100, 100, 0), p(103, 102, 90))).toBe("tap");
  });
  it("ignores vertical, short and slow movements", () => {
    expect(classifyGesture(p(100, 100, 0), p(130, 300, 200))).toBeNull();
    expect(classifyGesture(p(100, 100, 0), p(130, 100, 200))).toBeNull();
    expect(classifyGesture(p(100, 100, 0), p(300, 100, 900))).toBeNull();
  });
});

describe("isDoubleTap", () => {
  it("requires a previous tap within the gap", () => {
    expect(isDoubleTap(null, 1000)).toBe(false);
    expect(isDoubleTap(800, 1000)).toBe(true);
    expect(isDoubleTap(500, 1000)).toBe(false);
  });
});

describe("cycle", () => {
  it("wraps in both directions", () => {
    const items = ["a", "b", "c"];
    expect(cycle(items, "c", 1)).toBe("a");
    expect(cycle(items, "a", -1)).toBe("c");
    expect(cycle(items, "b", 1)).toBe("c");
  });
  it("starts from the first item when current is unknown", () => {
    expect(cycle(["a", "b"], "x", 1)).toBe("b");
  });
});
