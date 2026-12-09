export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Remaining life, 1 (new) to 0 (gone). */
  life: number;
  /** Position in the frequency range (0..1) the particle was emitted for; used for coloring. */
  hue: number;
  size: number;
}

/** Audio-reactive particles: each frequency region emits particles, louder bins emit more and faster ones. */
export class ParticleSystem {
  particles: Particle[] = [];

  constructor(
    private readonly maxParticles = 600,
    private readonly random: () => number = Math.random,
  ) {}

  clear() {
    this.particles = [];
  }

  /** Advances one frame: moves and fades existing particles, then emits new ones for the given spectrum. */
  update(data: Uint8Array, width: number, height: number) {
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.03; // slight gravity so the bursts arc
      p.life -= 0.012;
    }
    this.particles = this.particles.filter(p => p.life > 0 && p.y < height + 20 && p.x > -20 && p.x < width + 20);

    const bins = data.length;
    const step = Math.max(1, Math.floor(bins / 32)); // sample up to 32 regions
    for (let i = 0; i < bins; i += step) {
      const level = data[i] / 255;
      // Quiet regions emit nothing; loud ones up to 2 particles per frame.
      const count = level < 0.35 ? 0 : Math.round(level * 2 * this.random());
      for (let n = 0; n < count && this.particles.length < this.maxParticles; n++) {
        const t = i / bins;
        this.particles.push({
          x: (t + (this.random() - 0.5) / 32) * width,
          y: height,
          vx: (this.random() - 0.5) * 2,
          vy: -(2 + level * 6) * (0.6 + this.random() * 0.8),
          life: 1,
          hue: t,
          size: 1.5 + level * 3,
        });
      }
    }
  }
}
