import { describe, expect, it } from 'vitest';
import { installAction, isIos } from './install';

describe('isIos', () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';

  it('detects iPhones, and iPads that report themselves as a Mac', () => {
    expect(isIos({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', maxTouchPoints: 5 })).toBe(true);
    expect(isIos({ userAgent: mac, maxTouchPoints: 5 })).toBe(true);
  });

  it('does not match Macs or Android', () => {
    expect(isIos({ userAgent: mac, maxTouchPoints: 0 })).toBe(false);
    expect(isIos({ userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel 9) Chrome/140.0', maxTouchPoints: 5 })).toBe(false);
  });
});

describe('installAction', () => {
  it('prompts when the browser offers it', () => {
    expect(installAction({ standalone: false, canPrompt: true, ios: false })).toBe('prompt');
  });

  it('explains the manual steps on iOS', () => {
    expect(installAction({ standalone: false, canPrompt: false, ios: true })).toBe('ios-steps');
  });

  it('offers nothing when installed or not installable', () => {
    expect(installAction({ standalone: true, canPrompt: true, ios: true })).toBeNull();
    expect(installAction({ standalone: false, canPrompt: false, ios: false })).toBeNull();
  });
});
