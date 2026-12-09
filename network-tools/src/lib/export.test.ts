import { describe, expect, it } from 'vitest';
import { NetworkCalculator } from './network';
import { blockRows, toCsv, toJson, toText } from './export';

const calc = new NetworkCalculator();
const rows = blockRows(calc, [calc.parseBlock('192.168.1.0/30'), calc.parseBlock('2001:db8::/32')]);

describe('blockRows', () => {
  it('describes IPv4 and IPv6 blocks as strings', () => {
    expect(rows[0]).toEqual({
      cidr: '192.168.1.0/30',
      networkAddress: '192.168.1.0',
      broadcastAddress: '192.168.1.3',
      firstHost: '192.168.1.1',
      lastHost: '192.168.1.2',
      usableHosts: '2',
      totalAddresses: '4',
      subnetMask: '255.255.255.252',
    });
    expect(rows[1].broadcastAddress).toBe('');
    expect(rows[1].totalAddresses).toBe((2n ** 96n).toString());
  });
});

describe('toCsv', () => {
  it('writes a header and one CRLF-terminated line per row', () => {
    const lines = toCsv(rows).split('\r\n');
    expect(lines[0]).toBe('cidr,networkAddress,broadcastAddress,firstHost,lastHost,usableHosts,totalAddresses,subnetMask');
    expect(lines[1]).toBe('192.168.1.0/30,192.168.1.0,192.168.1.3,192.168.1.1,192.168.1.2,2,4,255.255.255.252');
    expect(lines).toHaveLength(4);
    expect(lines[3]).toBe('');
  });
  it('quotes fields that need it', () => {
    const odd = [{ ...rows[0], cidr: 'a,"b"' }];
    expect(toCsv(odd).split('\r\n')[1].startsWith('"a,""b""",')).toBe(true);
  });
});

describe('toJson / toText', () => {
  it('round-trips the rows without losing big numbers', () => {
    expect(JSON.parse(toJson(rows))).toEqual(rows);
  });
  it('lists one CIDR per line', () => {
    expect(toText(rows)).toBe('192.168.1.0/30\n2001:db8::/32');
  });
});
