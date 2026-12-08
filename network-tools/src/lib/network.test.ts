import { describe, expect, it } from 'vitest';
import { NetworkCalculator } from './network';

const calc = new NetworkCalculator();

describe('calculateCIDR', () => {
  it('excludes network and broadcast from the host range of a /24', () => {
    expect(calc.calculateCIDR('192.168.1.0/24')).toEqual({
      networkAddress: '192.168.1.0',
      broadcastAddress: '192.168.1.255',
      firstHost: '192.168.1.1',
      lastHost: '192.168.1.254',
      version: 4,
      totalAddresses: 256n,
      usableHosts: 254n,
      subnetMask: '255.255.255.0',
    });
  });

  it('normalizes a host address to its network', () => {
    const info = calc.calculateCIDR('10.1.2.3/8');
    expect(info.networkAddress).toBe('10.0.0.0');
    expect(info.broadcastAddress).toBe('10.255.255.255');
    expect(info.usableHosts).toBe(16_777_214n);
  });

  it('handles /30 as the smallest block with network and broadcast', () => {
    const info = calc.calculateCIDR('172.16.0.4/30');
    expect([info.firstHost, info.lastHost, info.usableHosts]).toEqual(['172.16.0.5', '172.16.0.6', 2n]);
  });

  it('treats both addresses of a /31 as usable', () => {
    const info = calc.calculateCIDR('10.0.0.0/31');
    expect([info.firstHost, info.lastHost, info.usableHosts]).toEqual(['10.0.0.0', '10.0.0.1', 2n]);
  });

  it('treats a /32 as a single host', () => {
    const info = calc.calculateCIDR('8.8.8.8/32');
    expect([info.firstHost, info.lastHost, info.usableHosts]).toEqual(['8.8.8.8', '8.8.8.8', 1n]);
    expect(info.subnetMask).toBe('255.255.255.255');
  });

  it('handles /0', () => {
    const info = calc.calculateCIDR('1.2.3.4/0');
    expect(info.networkAddress).toBe('0.0.0.0');
    expect(info.broadcastAddress).toBe('255.255.255.255');
    expect(info.subnetMask).toBe('0.0.0.0');
    expect(info.totalAddresses).toBe(2n ** 32n);
  });

  it.each(['192.168.1.0', '192.168.1.0/', '192.168.1.0/33', '192.168.1.0/abc', '256.1.1.1/24', '1.2.3/24', '1.2.3.4/24/1'])(
    'rejects %s',
    (input) => {
      expect(() => calc.calculateCIDR(input)).toThrow('Invalid CIDR notation');
    },
  );
});

describe('isIPInRange', () => {
  it('matches addresses inside the block', () => {
    expect(calc.isIPInRange('192.168.1.42', '192.168.1.0/24')).toBe(true);
    expect(calc.isIPInRange('192.168.2.1', '192.168.1.0/24')).toBe(false);
  });

  it('matches across the sign bit', () => {
    expect(calc.isIPInRange('200.1.2.3', '200.0.0.0/8')).toBe(true);
    expect(calc.isIPInRange('10.0.0.1', '200.0.0.0/8')).toBe(false);
  });

  it('matches everything for /0', () => {
    expect(calc.isIPInRange('8.8.8.8', '0.0.0.0/0')).toBe(true);
  });

  it('rejects an invalid IP', () => {
    expect(() => calc.isIPInRange('300.1.1.1', '10.0.0.0/8')).toThrow('Invalid IP address');
  });
});

describe('calculateCIDR (IPv6)', () => {
  it('computes a /64', () => {
    expect(calc.calculateCIDR('2001:db8:1:2:3:4:5:6/64')).toEqual({
      version: 6,
      networkAddress: '2001:db8:1:2::',
      broadcastAddress: null,
      firstHost: '2001:db8:1:2::',
      lastHost: '2001:db8:1:2:ffff:ffff:ffff:ffff',
      totalAddresses: 2n ** 64n,
      usableHosts: 2n ** 64n,
      subnetMask: 'ffff:ffff:ffff:ffff::',
    });
  });

  it('handles /0, /127 and /128', () => {
    const all = calc.calculateCIDR('::/0');
    expect(all.networkAddress).toBe('::');
    expect(all.lastHost).toBe('ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff');
    expect(all.totalAddresses).toBe(2n ** 128n);
    expect(calc.calculateCIDR('2001:db8::1/127').usableHosts).toBe(2n);
    const single = calc.calculateCIDR('2001:db8::1/128');
    expect([single.firstHost, single.lastHost, single.usableHosts]).toEqual(['2001:db8::1', '2001:db8::1', 1n]);
  });

  it('accepts expanded, compressed and IPv4-embedded input and prints RFC 5952 form', () => {
    expect(calc.calculateCIDR('2001:0DB8:0000:0000:0000:0000:0000:0001/32').networkAddress).toBe('2001:db8::');
    expect(calc.calculateCIDR('::ffff:192.168.1.1/128').networkAddress).toBe('::ffff:c0a8:101');
    // a single zero group is not compressed
    expect(calc.calculateCIDR('2001:db8:0:1:1:1:1:1/128').networkAddress).toBe('2001:db8:0:1:1:1:1:1');
  });

  it.each([
    '2001:db8::/129',
    '2001:db8::1::2/64',
    '1:2:3:4:5:6:7/64',
    '1:2:3:4:5:6:7:8:9/64',
    '12345::/16',
    'g::/16',
    'fe80::1%eth0/64',
    '::1.2.3/64',
    '1:2:3:4:5:6:7::8/64',
  ])('rejects %s', (input) => {
    expect(() => calc.calculateCIDR(input)).toThrow('Invalid CIDR notation');
  });
});

describe('isIPInRange (IPv6)', () => {
  it('matches IPv6 addresses', () => {
    expect(calc.isIPInRange('2001:db8::1', '2001:db8::/32')).toBe(true);
    expect(calc.isIPInRange('2001:db9::1', '2001:db8::/32')).toBe(false);
    expect(calc.isIPInRange('fe80::1', '::/0')).toBe(true);
  });

  it('never matches across address families', () => {
    expect(calc.isIPInRange('1.2.3.4', '::/0')).toBe(false);
    expect(calc.isIPInRange('::1', '0.0.0.0/0')).toBe(false);
  });

  it('rejects an invalid IPv6 address', () => {
    expect(() => calc.isIPInRange('2001:db8:::1', '2001:db8::/32')).toThrow('Invalid IP address');
  });
});
