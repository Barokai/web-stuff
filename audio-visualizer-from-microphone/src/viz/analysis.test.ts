import { describe, expect, it } from 'vitest';
import { BeatDetector, PeakHold, logBands } from './analysis';

describe('logBands', () => {
  it('returns the requested number of bands and picks maxima', () => {
    const data = new Uint8Array(128);
    data[1] = 50;
    data[100] = 200;
    const bands = logBands(data, 16);
    expect(bands).toHaveLength(16);
    expect(bands[0]).toBe(50);
    expect(bands[15]).toBe(200);
  });

  it('gives low frequencies fewer bins than high ones', () => {
    const data = new Uint8Array(256).fill(1);
    data[2] = 9; // low bin shows up in an early band
    expect(logBands(data, 32).findIndex((v) => v === 9)).toBeLessThan(8);
  });
});

describe('PeakHold', () => {
  it('holds peaks and lets them fall', () => {
    const hold = new PeakHold(10);
    expect(hold.update([100, 0])).toEqual([100, 0]);
    expect(hold.update([20, 0])).toEqual([90, 0]);
    expect(hold.update([95, 0])).toEqual([95, 0]);
  });
});

describe('BeatDetector', () => {
  const frame = (bass: number) => {
    const data = new Uint8Array(64);
    data.fill(bass, 0, 8);
    return data;
  };

  /** 60 fps frames with a loud bass hit every `periodMs`. */
  function run(detector: BeatDetector, periodMs: number, seconds: number) {
    const beats: number[] = [];
    let state = { beat: false, bpm: null as number | null };
    for (let t = 0; t < seconds * 1000; t += 16) {
      const hit = t % periodMs < 48;
      state = detector.update(frame(hit ? 220 : 40), t);
      if (state.beat) beats.push(t);
    }
    return { beats, bpm: state.bpm };
  }

  it('finds beats and estimates the tempo (120 bpm = every 500 ms)', () => {
    const { beats, bpm } = run(new BeatDetector(), 500, 10);
    expect(beats.length).toBeGreaterThanOrEqual(15);
    expect(bpm).toBeGreaterThanOrEqual(118);
    expect(bpm).toBeLessThanOrEqual(122);
  });

  it('detects nothing in silence or constant noise', () => {
    const detector = new BeatDetector();
    for (let t = 0; t < 5000; t += 16) {
      expect(detector.update(frame(t % 2 ? 0 : 0), t).beat).toBe(false);
    }
    const steady = new BeatDetector();
    let beats = 0;
    for (let t = 0; t < 5000; t += 16) if (steady.update(frame(150), t).beat) beats++;
    expect(beats).toBe(0);
  });

  it('folds slow/fast intervals into a 70-180 bpm range and resets', () => {
    const slow = run(new BeatDetector(), 1000, 12).bpm; // 60 bpm -> 120
    expect(slow).toBeGreaterThanOrEqual(118);
    const detector = new BeatDetector();
    run(detector, 500, 5);
    detector.reset();
    expect(detector.update(frame(40), 0).bpm).toBeNull();
  });
});
