import { NetworkCalculator, type Block } from './network';

export interface Row {
  cidr: string;
  networkAddress: string;
  broadcastAddress: string;
  firstHost: string;
  lastHost: string;
  usableHosts: string;
  totalAddresses: string;
  subnetMask: string;
}

export const COLUMNS: (keyof Row)[] = ['cidr', 'networkAddress', 'broadcastAddress', 'firstHost', 'lastHost', 'usableHosts', 'totalAddresses', 'subnetMask'];

/** One row of plain strings per block (big numbers as strings so nothing is lost in JSON). */
export function blockRows(calculator: NetworkCalculator, blocks: Block[]): Row[] {
  return blocks.map((block) => {
    const cidr = calculator.formatBlock(block);
    const info = calculator.calculateCIDR(cidr);
    return {
      cidr,
      networkAddress: info.networkAddress,
      broadcastAddress: info.broadcastAddress ?? '',
      firstHost: info.firstHost,
      lastHost: info.lastHost,
      usableHosts: info.usableHosts.toString(),
      totalAddresses: info.totalAddresses.toString(),
      subnetMask: info.subnetMask,
    };
  });
}

const csvField = (value: string) => (/[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

export function toCsv(rows: Row[]): string {
  return [COLUMNS.join(','), ...rows.map((row) => COLUMNS.map((column) => csvField(row[column])).join(','))].join('\r\n') + '\r\n';
}

export function toJson(rows: Row[]): string {
  return JSON.stringify(rows, null, 2) + '\n';
}

/** One CIDR per line, for copying. */
export function toText(rows: Row[]): string {
  return rows.map((row) => row.cidr).join('\n');
}
