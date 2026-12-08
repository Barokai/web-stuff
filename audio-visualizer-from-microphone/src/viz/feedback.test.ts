import { describe, expect, it } from 'vitest';
import { audioLevel, describeAudioError } from './feedback';

describe('audioLevel', () => {
  it('is 0 for silence and empty data, and caps at 1', () => {
    expect(audioLevel(new Uint8Array(8))).toBe(0);
    expect(audioLevel(new Uint8Array(0))).toBe(0);
    expect(audioLevel(new Uint8Array(8).fill(255))).toBe(1);
  });

  it('grows with loudness', () => {
    expect(audioLevel(new Uint8Array(4).fill(30))).toBeLessThan(audioLevel(new Uint8Array(4).fill(60)));
  });
});

describe('describeAudioError', () => {
  const named = (name: string) => Object.assign(new Error('x'), { name });

  it.each([
    ['NotAllowedError', 'denied'],
    ['NotFoundError', 'No matching microphone'],
    ['NotReadableError', 'in use'],
  ])('maps %s for the microphone', (name, text) => {
    expect(describeAudioError(named(name), 'microphone')).toContain(text);
  });

  it('has a fallback for unknown errors', () => {
    expect(describeAudioError('weird', 'microphone')).toBe('Could not access the microphone.');
  });

  it('describes file errors', () => {
    expect(describeAudioError(named('NotSupportedError'), 'file')).toContain('unsupported');
    expect(describeAudioError(named('NotAllowedError'), 'file')).toContain('blocked');
  });
});
