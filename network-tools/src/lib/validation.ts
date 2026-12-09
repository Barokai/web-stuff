/**
 * A specific, helpful message for why `input` is not valid CIDR notation, or null if nothing obvious is wrong.
 * (The calculator stays the judge of validity; this only explains a rejection.)
 */
export function explainCidr(input: string): string | null {
  const text = input.trim();
  if (text === '') return 'Enter a range such as 192.168.1.0/24 or 2001:db8::/32';
  const parts = text.split('/');
  if (parts.length === 1) return 'Add a prefix length after a slash, for example /24';
  if (parts.length > 2) return 'Use only one "/" between the address and the prefix length';
  const [address, prefix] = parts;
  if (!/^\d+$/.test(prefix)) return 'The prefix length must be a number, for example /24';

  const isIPv6 = address.includes(':');
  const max = isIPv6 ? 128 : 32;
  if (isIPv6) {
    if (!/^[0-9a-fA-F:.]+$/.test(address)) return 'IPv6 addresses contain only hex digits and colons';
    if (address.split('::').length > 2) return 'An IPv6 address can contain "::" only once';
  } else {
    if (!/^[\d.]+$/.test(address)) return 'IPv4 addresses contain only digits and dots';
    const octets = address.split('.');
    if (octets.length !== 4 || octets.some((o) => o === '')) return 'An IPv4 address has four numbers separated by dots';
    if (octets.some((o) => Number(o) > 255)) return 'Each IPv4 number must be between 0 and 255';
  }
  if (Number(prefix) > max) return `The prefix length of ${isIPv6 ? 'an IPv6' : 'an IPv4'} address can be at most /${max}`;
  return isIPv6 ? 'Not a valid IPv6 address' : null;
}

/** Splits a pasted list (one range per line, or separated by commas/spaces/semicolons) into entries. */
export function parseList(text: string): string[] {
  return text.split(/[\s,;]+/).filter((entry) => entry !== '');
}
