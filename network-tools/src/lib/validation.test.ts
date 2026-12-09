import { describe, expect, it } from 'vitest';
import { NetworkCalculator } from './network';
import { explainCidr, parseList } from './validation';

describe('explainCidr', () => {
  it.each([
    ['', 'Enter a range'],
    ['   ', 'Enter a range'],
    ['10.0.0.0', 'Add a prefix length'],
    ['10.0.0.0/8/9', 'only one "/"'],
    ['10.0.0.0/abc', 'must be a number'],
    ['10.0.0.0/', 'must be a number'],
    ['10.0.0/24', 'four numbers'],
    ['10.0.0.0.1/24', 'four numbers'],
    ['10..0.1/24', 'four numbers'],
    ['10.0.0.256/24', 'between 0 and 255'],
    ['10.a.0.1/24', 'only digits and dots'],
    ['10.0.0.0/33', 'at most /32'],
    ['2001:db8::/129', 'at most /128'],
    ['2001:db8::1::2/64', 'only once'],
    ['2001:xyz::/64', 'hex digits'],
  ])('explains %j', (input, fragment) => {
    expect(explainCidr(input)).toContain(fragment);
  });

  it('falls back to a generic IPv6 message for other malformed addresses', () => {
    expect(explainCidr('1:2:3/64')).toBe('Not a valid IPv6 address');
  });

  it('returns null for IPv4 input that looks fine', () => {
    expect(explainCidr('10.0.0.0/8')).toBeNull();
  });

  it('agrees with the calculator: every rejected sample gets an explanation (or a generic fallback)', () => {
    const calc = new NetworkCalculator();
    for (const input of ['10.0.0.0', '10.0.0.0/33', '300.1.1.1/8', '::/129', 'x/8', '1.2.3/8']) {
      expect(() => calc.parseBlock(input)).toThrow();
      expect(explainCidr(input)).not.toBeNull();
    }
  });
});

describe('parseList', () => {
  it('splits on lines, commas, semicolons and spaces', () => {
    expect(parseList('10.0.0.0/24\n10.0.1.0/24, 10.0.2.0/24;10.0.3.0/24  \n')).toEqual([
      '10.0.0.0/24',
      '10.0.1.0/24',
      '10.0.2.0/24',
      '10.0.3.0/24',
    ]);
    expect(parseList('  \n ')).toEqual([]);
  });
});
