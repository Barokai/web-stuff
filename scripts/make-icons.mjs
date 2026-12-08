// Renders public/icon-192.png and icon-512.png (same artwork as public/icon.svg). Run: node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const BG = [0x12, 0x12, 0x12];
const FG = [0x4e, 0xcc, 0xa3];
// Bars in the 512x512 space of icon.svg: [x, y, width, height]
const BARS = [[120, 260, 40, 120], [190, 180, 40, 200], [260, 120, 40, 260], [330, 210, 40, 170]];
const RADIUS = 12;

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => (buf.reduce((c, b) => crcTable[(c ^ b) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/** Coverage (0..1) of a rounded rect at a point, 4x4 supersampled for smooth edges. */
function coverage(px, py, [x, y, w, h]) {
  let hits = 0;
  for (let sy = 0; sy < 4; sy++) {
    for (let sx = 0; sx < 4; sx++) {
      const u = px + (sx + 0.5) / 4;
      const v = py + (sy + 0.5) / 4;
      const cx = Math.min(Math.max(u, x + RADIUS), x + w - RADIUS);
      const cy = Math.min(Math.max(v, y + RADIUS), y + h - RADIUS);
      if (u >= x && u <= x + w && v >= y && v <= y + h && (u - cx) ** 2 + (v - cy) ** 2 <= RADIUS ** 2) hits++;
    }
  }
  return hits / 16;
}

function png(size) {
  const scale = 512 / size;
  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3);
    for (let x = 0; x < size; x++) {
      const c = Math.max(...BARS.map((bar) => coverage(x * scale, y * scale, bar)));
      for (let i = 0; i < 3; i++) row[1 + x * 3 + i] = Math.round(BG[i] + (FG[i] - BG[i]) * c);
    }
    rows.push(row);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const size of [192, 512]) writeFileSync(new URL(`../public/icon-${size}.png`, import.meta.url), png(size));
