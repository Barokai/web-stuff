import { describe, expect, it } from 'vitest';
import { formatElapsed, pickRecordingMimeType, recordingFileName } from './recording';

describe('pickRecordingMimeType', () => {
  it('prefers vp9, falls back, and returns null when nothing is supported', () => {
    expect(pickRecordingMimeType(() => true)).toBe('video/webm;codecs=vp9,opus');
    expect(pickRecordingMimeType((t) => t === 'video/mp4')).toBe('video/mp4');
    expect(pickRecordingMimeType(() => false)).toBeNull();
  });
});

describe('recordingFileName', () => {
  it('uses a local timestamp and the container extension', () => {
    const date = new Date(2026, 11, 8, 18, 5, 9);
    expect(recordingFileName(date, 'video/webm;codecs=vp9,opus')).toBe('audio-visualizer-2026-12-08-18-05-09.webm');
    expect(recordingFileName(date, 'video/mp4')).toBe('audio-visualizer-2026-12-08-18-05-09.mp4');
  });
});

describe('formatElapsed', () => {
  it('formats m:ss', () => {
    expect(formatElapsed(0)).toBe('0:00');
    expect(formatElapsed(65_900)).toBe('1:05');
    expect(formatElapsed(-5)).toBe('0:00');
  });
});
