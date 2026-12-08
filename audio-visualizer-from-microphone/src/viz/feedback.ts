/** Overall loudness 0..1 of byte frequency data (mean, boosted so quiet music still moves the bar). */
export function audioLevel(data: Uint8Array): number {
  if (data.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < data.length; i++) total += data[i];
  return Math.min(1, (total / data.length / 255) * 2);
}

/** A user-facing message for a failed getUserMedia / play() call. */
export function describeAudioError(err: unknown, source: 'microphone' | 'file'): string {
  const name = err instanceof DOMException || err instanceof Error ? err.name : '';
  if (source === 'file') {
    return name === 'NotSupportedError'
      ? 'This audio file could not be played: unsupported or damaged file. Try MP3, WAV, OGG or M4A.'
      : name === 'NotAllowedError'
        ? 'The browser blocked playback. Click "Play Audio File" again or press play on the player.'
        : 'This audio file could not be played.';
  }
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Microphone access was denied. Allow it in your browser\'s site settings and try again.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No matching microphone found. Plug one in or pick another one under "Change Microphone".';
    case 'NotReadableError':
    case 'AbortError':
      return 'The microphone is in use by another app or could not be started. Close the other app and try again.';
    default:
      return 'Could not access the microphone.';
  }
}
