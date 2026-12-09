export interface EffectSettings {
  /** Low shelf gain in dB (-12..12). */
  bass: number;
  /** High shelf gain in dB (-12..12). */
  treble: number;
  /** Echo amount 0..1. */
  echo: number;
  /** Reverb amount 0..1. */
  reverb: number;
}

export const NO_EFFECTS: EffectSettings = { bass: 0, treble: 0, echo: 0, reverb: 0 };

const clamp = (value: number, min: number, max: number) => (Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : 0);

export function clampEffects(settings: EffectSettings): EffectSettings {
  return {
    bass: clamp(settings.bass, -12, 12),
    treble: clamp(settings.treble, -12, 12),
    echo: clamp(settings.echo, 0, 1),
    reverb: clamp(settings.reverb, 0, 1),
  };
}

/** One channel of a synthetic reverb tail: decaying noise. `random` returns values in 0..1. */
export function impulseResponse(sampleRate: number, seconds = 1.8, decay = 3, random: () => number = Math.random): Float32Array {
  const length = Math.max(1, Math.floor(sampleRate * seconds));
  const data = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    data[i] = (random() * 2 - 1) * (1 - i / length) ** decay;
  }
  return data;
}

/**
 * Effects chain for the audio file source: bass/treble shelves, then a dry path plus an echo (feedback delay)
 * and a reverb (convolution) in parallel. Connect `input` to the source and `output` to the analyser.
 */
export class EffectsChain {
  readonly input: GainNode;
  readonly output: GainNode;
  private readonly bass: BiquadFilterNode;
  private readonly treble: BiquadFilterNode;
  private readonly echoSend: GainNode;
  private readonly reverbSend: GainNode;

  constructor(context: BaseAudioContext) {
    this.input = context.createGain();
    this.output = context.createGain();
    this.bass = context.createBiquadFilter();
    this.bass.type = 'lowshelf';
    this.bass.frequency.value = 200;
    this.treble = context.createBiquadFilter();
    this.treble.type = 'highshelf';
    this.treble.frequency.value = 3000;
    this.input.connect(this.bass).connect(this.treble);

    this.treble.connect(this.output); // dry

    const delay = context.createDelay(1);
    delay.delayTime.value = 0.32;
    const feedback = context.createGain();
    feedback.gain.value = 0.4;
    this.echoSend = context.createGain();
    this.treble.connect(this.echoSend).connect(delay);
    delay.connect(feedback).connect(delay);
    delay.connect(this.output);

    const buffer = context.createBuffer(2, Math.floor(context.sampleRate * 1.8), context.sampleRate);
    buffer.copyToChannel(impulseResponse(context.sampleRate) as Float32Array<ArrayBuffer>, 0);
    buffer.copyToChannel(impulseResponse(context.sampleRate) as Float32Array<ArrayBuffer>, 1);
    const convolver = context.createConvolver();
    convolver.buffer = buffer;
    this.reverbSend = context.createGain();
    this.treble.connect(this.reverbSend).connect(convolver).connect(this.output);

    this.apply(NO_EFFECTS);
  }

  apply(settings: EffectSettings) {
    const s = clampEffects(settings);
    this.bass.gain.value = s.bass;
    this.treble.gain.value = s.treble;
    this.echoSend.gain.value = s.echo;
    this.reverbSend.gain.value = s.reverb * 0.8;
  }
}
