import { describe, expect, it } from "vitest";
import { ParticleSystem } from "./particles";

const loud = new Uint8Array(64).fill(255);
const quiet = new Uint8Array(64).fill(10);
const fixed = () => 0.99;

describe("ParticleSystem", () => {
  it("emits nothing for a quiet spectrum", () => {
    const system = new ParticleSystem(600, fixed);
    system.update(quiet, 800, 300);
    expect(system.particles).toHaveLength(0);
  });

  it("emits particles at the bottom, moving up, for a loud spectrum", () => {
    const system = new ParticleSystem(600, fixed);
    system.update(loud, 800, 300);
    expect(system.particles.length).toBeGreaterThan(0);
    expect(system.particles.every(p => p.y === 300 && p.vy < 0 && p.life === 1)).toBe(true);
  });

  it("never exceeds the maximum", () => {
    const system = new ParticleSystem(50, fixed);
    for (let i = 0; i < 20; i++) system.update(loud, 800, 300);
    expect(system.particles.length).toBeLessThanOrEqual(50);
  });

  it("fades particles out once the sound stops", () => {
    const system = new ParticleSystem(600, fixed);
    system.update(loud, 800, 300);
    for (let i = 0; i < 100; i++) system.update(quiet, 800, 300);
    expect(system.particles).toHaveLength(0);
  });

  it("clear removes everything", () => {
    const system = new ParticleSystem(600, fixed);
    system.update(loud, 800, 300);
    system.clear();
    expect(system.particles).toHaveLength(0);
  });
});
