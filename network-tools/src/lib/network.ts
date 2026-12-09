export interface NetworkInfo {
  version: 4 | 6;
  networkAddress: string;
  /** IPv4 only; IPv6 has no broadcast address. */
  broadcastAddress: string | null;
  firstHost: string;
  lastHost: string;
  /** All addresses in the block, including network and broadcast. */
  totalAddresses: bigint;
  /** Addresses that can be assigned to hosts. */
  usableHosts: bigint;
  /** Dotted mask for IPv4, the mask as an IPv6 address for IPv6. */
  subnetMask: string;
}

interface ParsedAddress {
  version: 4 | 6;
  value: bigint;
}

/** A CIDR block: `network` is the first address (host bits cleared). */
export interface Block {
  version: 4 | 6;
  network: bigint;
  prefix: number;
}

export const bitsOf = (version: 4 | 6) => (version === 4 ? 32 : 128);
const allOnes = (bits: number) => (1n << BigInt(bits)) - 1n;

export class NetworkCalculator {
  calculateCIDR(cidr: string): NetworkInfo {
    const { address, prefixLength } = this.parseCIDR(cidr);
    const { version } = address;
    const bits = bitsOf(version);
    const mask = this.createMask(prefixLength, bits);
    const network = address.value & mask;
    const last = network | (~mask & allOnes(bits));
    const totalAddresses = 1n << BigInt(bits - prefixLength);

    // IPv4: /31 (RFC 3021) and /32 have no separate network/broadcast address.
    // IPv6 has no broadcast; every address is usable (RFC 6164 allows /127 too).
    const hasNetworkAndBroadcast = version === 4 && prefixLength <= 30;

    return {
      version,
      networkAddress: this.format(network, version),
      broadcastAddress: version === 4 ? this.format(last, 4) : null,
      firstHost: this.format(hasNetworkAndBroadcast ? network + 1n : network, version),
      lastHost: this.format(hasNetworkAndBroadcast ? last - 1n : last, version),
      totalAddresses,
      usableHosts: hasNetworkAndBroadcast ? totalAddresses - 2n : totalAddresses,
      subnetMask: this.format(mask, version),
    };
  }

  /** Parses CIDR notation into a normalized block (host bits cleared). */
  parseBlock(cidr: string): Block {
    const { address, prefixLength } = this.parseCIDR(cidr);
    const mask = this.createMask(prefixLength, bitsOf(address.version));
    return { version: address.version, network: address.value & mask, prefix: prefixLength };
  }

  /** Formats a block as `address/prefix` (IPv6 in RFC 5952 form). */
  formatBlock(block: Block): string {
    return `${this.format(block.network, block.version)}/${block.prefix}`;
  }

  isIPInRange(ip: string, cidr: string): boolean {
    const address = this.parseAddress(ip.trim());
    if (!address) {
      throw new Error('Invalid IP address');
    }

    const { address: networkAddress, prefixLength } = this.parseCIDR(cidr);
    // An IPv4 address is never in an IPv6 block (and vice versa).
    if (address.version !== networkAddress.version) {
      return false;
    }

    const mask = this.createMask(prefixLength, bitsOf(address.version));
    return (address.value & mask) === (networkAddress.value & mask);
  }

  private parseCIDR(cidr: string): { address: ParsedAddress; prefixLength: number } {
    const [ip, prefix, ...rest] = cidr.trim().split('/');
    if (rest.length > 0 || prefix === undefined || !/^\d{1,3}$/.test(prefix)) {
      throw new Error('Invalid CIDR notation');
    }

    const address = this.parseAddress(ip);
    const prefixLength = Number(prefix);
    if (!address || prefixLength > bitsOf(address.version)) {
      throw new Error('Invalid CIDR notation');
    }

    return { address, prefixLength };
  }

  private parseAddress(ip: string): ParsedAddress | null {
    if (ip.includes(':')) {
      const value = this.parseIPv6(ip);
      return value === null ? null : { version: 6, value };
    }
    const value = this.parseIPv4(ip);
    return value === null ? null : { version: 4, value };
  }

  private parseIPv4(ip: string): bigint | null {
    if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) {
      return null;
    }
    const octets = ip.split('.').map(Number);
    if (octets.some((octet) => octet > 255)) {
      return null;
    }
    return octets.reduce((acc, octet) => (acc << 8n) | BigInt(octet), 0n);
  }

  private parseIPv6(ip: string): bigint | null {
    if (!/^[0-9a-fA-F:.]+$/.test(ip) || ip.split('::').length > 2) {
      return null;
    }

    // Convert an embedded IPv4 tail (::ffff:1.2.3.4) into two hextets.
    const groups = ip.split(':');
    const tail = groups[groups.length - 1];
    if (tail.includes('.')) {
      const v4 = this.parseIPv4(tail);
      if (v4 === null) {
        return null;
      }
      groups.splice(-1, 1, (v4 >> 16n).toString(16), (v4 & 0xffffn).toString(16));
    }

    const [head, rest] = groups.join(':').split('::');
    const parse = (part: string) => (part === '' ? [] : part.split(':'));
    const headGroups = parse(head);
    const restGroups = rest === undefined ? [] : parse(rest);
    const missing = 8 - headGroups.length - restGroups.length;
    // `::` must stand for at least one group; without it all 8 must be present.
    if (rest === undefined ? missing !== 0 : missing < 1) {
      return null;
    }

    const all = [...headGroups, ...Array<string>(rest === undefined ? 0 : missing).fill('0'), ...restGroups];
    if (!all.every((group) => /^[0-9a-fA-F]{1,4}$/.test(group))) {
      return null;
    }
    return all.reduce((acc, group) => (acc << 16n) | BigInt(parseInt(group, 16)), 0n);
  }

  private format(value: bigint, version: 4 | 6): string {
    if (version === 4) {
      return [24n, 16n, 8n, 0n].map((shift) => (value >> shift) & 255n).join('.');
    }

    const hextets = Array.from({ length: 8 }, (_, i) => Number((value >> BigInt((7 - i) * 16)) & 0xffffn));

    // RFC 5952: compress the longest run of zero groups (at least 2, first on ties).
    let bestStart = -1;
    let bestLength = 0;
    for (let i = 0; i < 8; ) {
      if (hextets[i] !== 0) {
        i++;
        continue;
      }
      let j = i;
      while (j < 8 && hextets[j] === 0) j++;
      if (j - i > bestLength) {
        bestStart = i;
        bestLength = j - i;
      }
      i = j;
    }

    const hex = (list: number[]) => list.map((h) => h.toString(16)).join(':');
    if (bestLength < 2) {
      return hex(hextets);
    }
    return `${hex(hextets.slice(0, bestStart))}::${hex(hextets.slice(bestStart + bestLength))}`;
  }

  private createMask(prefix: number, bits: number): bigint {
    return (allOnes(bits) << BigInt(bits - prefix)) & allOnes(bits);
  }
}
