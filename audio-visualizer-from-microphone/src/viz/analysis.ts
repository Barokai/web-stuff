/** Groups linear frequency bins into `bands` log-spaced bands (max of each group), low to high. */
export function logBands(data: Uint8Array, bands: number): number[] {
  const result: number[] = [];
  const bins = data.length;
  let start = 1;
  for (let b = 0; b < bands; b++) {
    // Bin 0 (DC) is skipped; band edges grow exponentially from 1 to `bins`.
    const end = Math.max(start + 1, Math.round(bins ** ((b + 1) / bands)));
    let max = 0;
    for (let i = start; i < Math.min(end, bins); i++) max = Math.max(max, data[i]);
    result.push(max);
    start = end;
  }
  return result;
}

/** Remembers the highest recent value per band and lets it fall slowly (for peak-hold caps). */
export class PeakHold {
  private peaks: number[] = [];

  constructor(private readonly fall = 2) {}

  update(values: number[]): number[] {
    if (this.peaks.length !== values.length) this.peaks = values.slice();
    this.peaks = this.peaks.map((peak, i) => Math.max(values[i], peak - this.fall));
    return this.peaks;
  }
}

export interface BeatState {
  beat: boolean;
  /** Estimated tempo, or null until enough beats were heard. */
  bpm: number | null;
}

/**
 * Simple energy-based beat detector: a beat is a bass-energy spike well above the recent average,
 * at least `minGapMs` after the previous one. The tempo is the median of the last inter-beat intervals.
 */
export class BeatDetector {
  private history: number[] = [];
  private beats: number[] = [];

  constructor(
    private readonly sensitivity = 1.35,
    private readonly minGapMs = 280,
    private readonly historySize = 45,
  ) {}

  reset() {
    this.history = [];
    this.beats = [];
  }

  update(data: Uint8Array, nowMs: number): BeatState {
    const bassBins = Math.max(1, Math.floor(data.length / 8));
    let energy = 0;
    for (let i = 0; i < bassBins; i++) energy += data[i];
    energy /= bassBins;

    const average = this.history.length ? this.history.reduce((a, b) => a + b, 0) / this.history.length : 0;
    this.history.push(energy);
    if (this.history.length > this.historySize) this.history.shift();

    const last = this.beats[this.beats.length - 1];
    const beat =
      this.history.length >= 10 &&
      energy > 60 &&
      energy > average * this.sensitivity &&
      (last === undefined || nowMs - last >= this.minGapMs);

    if (beat) {
      // A long silence means a new passage: don't mix old and new intervals.
      if (last !== undefined && nowMs - last > 2000) this.beats = [];
      this.beats.push(nowMs);
      if (this.beats.length > 9) this.beats.shift();
    }
    return { beat, bpm: this.bpm() };
  }

  private bpm(): number | null {
    if (this.beats.length < 5) return null;
    const intervals = this.beats.slice(1).map((t, i) => t - this.beats[i]).sort((a, b) => a - b);
    const median = intervals[Math.floor(intervals.length / 2)];
    let bpm = 60000 / median;
    while (bpm < 70) bpm *= 2;
    while (bpm > 180) bpm /= 2;
    return Math.round(bpm);
  }
}
