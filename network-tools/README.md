# Network Tools

A collection of network-related tools and utilities.

## CIDR Calculator

Calculate IPv4 and IPv6 ranges from CIDR notation and check if IP addresses are within a specific range.

### Features

- Convert CIDR notation to IP range information
- Display network address, broadcast address (IPv4 only), and host range
- IPv6 support: compressed (`::`), expanded and IPv4-embedded (`::ffff:1.2.3.4`) input; output in RFC 5952 form; /127 and /128 handled; zone IDs (`%eth0`) are not accepted
- Calculate total number of usable hosts
- Check if a specific IP is within a CIDR range (an IPv4 address is never in an IPv6 range)
- Real-time validation of input
- **Split into subnets**: divide the range into equally sized subnets of a longer prefix (IPv4 and IPv6), listed with their host ranges; refuses to produce more than 1,024 subnets at once
- **Merge ranges**: paste a list of ranges (one per line or comma-separated, IPv4 and IPv6 mixed) and get the smallest set of CIDR blocks covering exactly the same addresses (duplicates and nested blocks are dropped, adjacent siblings joined)
- **Copy / CSV / JSON export** for split and merge results (CIDR, network, broadcast, host range, counts, mask)
- Specific validation messages (missing prefix, octet above 255, prefix too long for the address family, ...)
- **Compare two ranges**: tells whether they are the same block, one contains the other, they do not overlap, or they are different address families (CIDR blocks never partially overlap)

### Technologies

- TypeScript
- Modern JavaScript (ES6+)
- CSS3 with CSS Variables
- Modular code structure

### Usage

1. Enter a CIDR notation (e.g., 192.168.1.0/24 or 2001:db8::/32)

2. Click "Calculate Range" to see detailed network information

3. To split the range, enter the new prefix length under "Split into subnets" and click "Split"; to compare it with another range, use "Compare two ranges"

4. To merge a list of ranges, paste them under "Merge ranges" and click "Merge"; use "Copy", "Download CSV" or "Download JSON" below the split or merge results to take them with you

5. To check if an IP is in range:
   - Enter the IP address in the check field
   - Click "Check IP" to verify

### Setup

```bash
npm install
npm run watch
```

## Browser Support

Requires a modern browser supporting:

- ES Modules
- TypeScript
- CSS Custom Properties

## References

- [Understanding IP Addressing](https://www.rfc-editor.org/rfc/rfc1918)
- [CIDR Notation Explained](https://en.wikipedia.org/wiki/Classless_Inter-Domain_Routing)
- [IPv4 Subnetting](https://www.rfc-editor.org/rfc/rfc950)

## Disclaimer

This tool was developed with help from AI coding assistants (GitHub Copilot and Claude). While the calculations have been tested, please verify critical network configurations independently. The authors make no guarantees about the accuracy or reliability of the results.
