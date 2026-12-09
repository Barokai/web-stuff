import { describe, expect, it } from 'vitest';
import { NetworkCalculator } from './network';
import { aggregateBlocks, compareBlocks, describeRelation, splitBlock } from './subnets';

const calc = new NetworkCalculator();
const block = (cidr: string) => calc.parseBlock(cidr);
const fmt = (blocks: ReturnType<typeof splitBlock>) => blocks.map((b) => calc.formatBlock(b));

describe('parseBlock / formatBlock', () => {
  it('normalizes host bits and round-trips', () => {
    expect(calc.formatBlock(block('192.168.1.77/24'))).toBe('192.168.1.0/24');
    expect(calc.formatBlock(block('2001:0db8:0:0:0:0:0:5/32'))).toBe('2001:db8::/32');
  });
  it('rejects invalid input', () => {
    expect(() => block('nope')).toThrow('Invalid CIDR notation');
  });
});

describe('splitBlock', () => {
  it('splits an IPv4 /24 into four /26', () => {
    expect(fmt(splitBlock(block('192.168.1.0/24'), 26))).toEqual([
      '192.168.1.0/26',
      '192.168.1.64/26',
      '192.168.1.128/26',
      '192.168.1.192/26',
    ]);
  });
  it('returns the block itself when the prefix is unchanged', () => {
    expect(fmt(splitBlock(block('10.0.0.0/8'), 8))).toEqual(['10.0.0.0/8']);
  });
  it('splits down to single addresses', () => {
    expect(fmt(splitBlock(block('10.0.0.0/30'), 32))).toEqual(['10.0.0.0/32', '10.0.0.1/32', '10.0.0.2/32', '10.0.0.3/32']);
  });
  it('splits IPv6 blocks', () => {
    expect(fmt(splitBlock(block('2001:db8::/32'), 34))).toEqual(['2001:db8::/34', '2001:db8:4000::/34', '2001:db8:8000::/34', '2001:db8:c000::/34']);
  });
  it('rejects a shorter prefix, one beyond the address size, and non-integers', () => {
    expect(() => splitBlock(block('10.0.0.0/24'), 16)).toThrow('between /24 and /32');
    expect(() => splitBlock(block('10.0.0.0/24'), 33)).toThrow('between /24 and /32');
    expect(() => splitBlock(block('10.0.0.0/24'), 25.5)).toThrow();
  });
  it('refuses to produce more than the limit (also for huge IPv6 splits)', () => {
    expect(() => splitBlock(block('10.0.0.0/8'), 24)).toThrow('65,536 subnets (limit 1,024)');
    expect(() => splitBlock(block('2001:db8::/32'), 128)).toThrow('limit 1,024');
    expect(splitBlock(block('10.0.0.0/8'), 24, 70000)).toHaveLength(65536);
  });
});

describe('compareBlocks', () => {
  it('detects equal, containing and contained blocks', () => {
    expect(compareBlocks(block('10.0.0.0/24'), block('10.0.0.99/24'))).toBe('equal');
    expect(compareBlocks(block('10.0.0.0/8'), block('10.1.2.0/24'))).toBe('contains');
    expect(compareBlocks(block('10.1.2.0/24'), block('10.0.0.0/8'))).toBe('contained');
  });
  it('detects disjoint blocks, also with the same prefix', () => {
    expect(compareBlocks(block('10.0.0.0/24'), block('10.0.1.0/24'))).toBe('disjoint');
    expect(compareBlocks(block('10.0.0.0/16'), block('11.0.0.0/24'))).toBe('disjoint');
  });
  it('handles /0 and /32 edges', () => {
    expect(compareBlocks(block('0.0.0.0/0'), block('255.255.255.255/32'))).toBe('contains');
    expect(compareBlocks(block('1.2.3.4/32'), block('1.2.3.5/32'))).toBe('disjoint');
  });
  it('works for IPv6 and reports mixed families', () => {
    expect(compareBlocks(block('2001:db8::/32'), block('2001:db8:1::/48'))).toBe('contains');
    expect(compareBlocks(block('2001:db8::/32'), block('2001:db9::/32'))).toBe('disjoint');
    expect(compareBlocks(block('10.0.0.0/8'), block('::/0'))).toBe('different-family');
  });
});

describe('describeRelation', () => {
  it('describes every relation', () => {
    expect(describeRelation('contains', 'a', 'b')).toBe('a contains b');
    expect(describeRelation('contained', 'a', 'b')).toBe('a is inside b');
    expect(describeRelation('equal', 'a', 'b')).toBe('a and b are the same block');
    expect(describeRelation('disjoint', 'a', 'b')).toBe('a and b do not overlap');
    expect(describeRelation('different-family', 'a', 'b')).toContain('different address families');
  });
});

describe('aggregateBlocks', () => {
  const agg = (...cidrs: string[]) => aggregateBlocks(cidrs.map(block)).map((b) => calc.formatBlock(b));

  it('joins sibling blocks and cascades upwards', () => {
    expect(agg('10.0.0.0/25', '10.0.0.128/26', '10.0.0.192/26')).toEqual(['10.0.0.0/24']);
    expect(agg('10.0.0.0/26', '10.0.0.64/26', '10.0.0.128/26', '10.0.0.192/26')).toEqual(['10.0.0.0/24']);
  });
  it('drops duplicates and blocks inside others', () => {
    expect(agg('10.0.0.0/8', '10.1.0.0/16', '10.0.0.0/8', '10.255.255.255/32')).toEqual(['10.0.0.0/8']);
  });
  it('does not join adjacent blocks that do not form a valid parent', () => {
    expect(agg('10.0.1.0/24', '10.0.2.0/24')).toEqual(['10.0.1.0/24', '10.0.2.0/24']);
    expect(agg('10.0.0.0/24', '10.0.2.0/24')).toEqual(['10.0.0.0/24', '10.0.2.0/24']);
  });
  it('sorts the result and keeps IPv4 before IPv6', () => {
    expect(agg('2001:db8:1::/48', '192.168.0.0/24', '10.0.0.0/24', '2001:db8::/48')).toEqual([
      '10.0.0.0/24',
      '192.168.0.0/24',
      '2001:db8::/47',
    ]);
  });
  it('handles /0 and /32 edges', () => {
    expect(agg('0.0.0.0/1', '128.0.0.0/1')).toEqual(['0.0.0.0/0']);
    expect(agg('1.2.3.4/32', '1.2.3.5/32')).toEqual(['1.2.3.4/31']);
    expect(agg('1.2.3.5/32', '1.2.3.6/32')).toEqual(['1.2.3.5/32', '1.2.3.6/32']);
  });
  it('returns nothing for an empty list', () => {
    expect(aggregateBlocks([])).toEqual([]);
  });
});
