import { describe, expect, it } from 'vitest';

describe('app version', () => {
  it('is injected from package.json as a semver string', () => {
    expect(__APP_VERSION__).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
