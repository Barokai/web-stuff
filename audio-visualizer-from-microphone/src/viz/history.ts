/** Keeps the last `rows` spectra (newest first), each reduced to `cols` values 0..1, for the 3D landscape. */
export class SpectrumHistory {
  readonly rows: Float32Array[] = [];

  constructor(
    private readonly maxRows = 40,
    readonly cols = 64,
  ) {}

  clear() {
    this.rows.length = 0;
  }

  /** Adds a spectrum (bytes, any length) by averaging bins into `cols` groups. */
  push(data: Uint8Array) {
    const row = new Float32Array(this.cols);
    for (let c = 0; c < this.cols; c++) {
      const start = Math.floor((c * data.length) / this.cols);
      const end = Math.max(start + 1, Math.floor(((c + 1) * data.length) / this.cols));
      let sum = 0;
      for (let i = start; i < end && i < data.length; i++) sum += data[i];
      row[c] = sum / (end - start) / 255;
    }
    this.rows.unshift(row);
    if (this.rows.length > this.maxRows) this.rows.pop();
  }
}
