import { bitsOf, type Block } from './network';

export const DEFAULT_SPLIT_LIMIT = 1024;

/** Splits a block into equally sized subnets with prefix `newPrefix`, in address order. */
export function splitBlock(block: Block, newPrefix: number, limit = DEFAULT_SPLIT_LIMIT): Block[] {
  const bits = bitsOf(block.version);
  if (!Number.isInteger(newPrefix) || newPrefix < block.prefix || newPrefix > bits) {
    throw new Error(`New prefix must be between /${block.prefix} and /${bits}`);
  }
  const count = 1n << BigInt(newPrefix - block.prefix);
  if (count > BigInt(limit)) {
    throw new Error(`That would produce ${count.toLocaleString('en-US')} subnets (limit ${limit.toLocaleString('en-US')})`);
  }
  const size = 1n << BigInt(bits - newPrefix);
  return Array.from({ length: Number(count) }, (_, i) => ({
    version: block.version,
    network: block.network + BigInt(i) * size,
    prefix: newPrefix,
  }));
}

export type Relation = 'equal' | 'contains' | 'contained' | 'disjoint' | 'different-family';

/** How block `a` relates to `b`. CIDR blocks are either nested or disjoint, they never partially overlap. */
export function compareBlocks(a: Block, b: Block): Relation {
  if (a.version !== b.version) return 'different-family';
  if (a.prefix === b.prefix) return a.network === b.network ? 'equal' : 'disjoint';
  const [outer, inner] = a.prefix < b.prefix ? [a, b] : [b, a];
  const shift = BigInt(bitsOf(a.version) - outer.prefix);
  const nested = inner.network >> shift === outer.network >> shift;
  if (!nested) return 'disjoint';
  return a.prefix < b.prefix ? 'contains' : 'contained';
}

/** Human-readable sentence for the relation of `a` to `b` (both already formatted). */
export function describeRelation(relation: Relation, a: string, b: string): string {
  switch (relation) {
    case 'equal':
      return `${a} and ${b} are the same block`;
    case 'contains':
      return `${a} contains ${b}`;
    case 'contained':
      return `${a} is inside ${b}`;
    case 'disjoint':
      return `${a} and ${b} do not overlap`;
    case 'different-family':
      return `${a} and ${b} are different address families (IPv4 vs IPv6)`;
  }
}
