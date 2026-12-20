// Writes simple PNG icons (board green background, white card) with no external dependencies.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(out, { recursive: true });

function chunk(type, data) {
  const t = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])) >>> 0);
  return Buffer.concat([len, t, data, crc]);
}

function png(size, scale) {
  const bg = [0x1f, 0x51, 0x40];
  const w = size * scale * 0.6; // card width
  const h = w * 0.7;
  const x0 = (size - w) / 2, y0 = (size - h) / 2, r = size * scale * 0.06;
  const inCard = (x, y) => {
    if (x < x0 || x >= x0 + w || y < y0 || y >= y0 + h) return false;
    const cx = Math.min(Math.max(x, x0 + r), x0 + w - r);
    const cy = Math.min(Math.max(y, y0 + r), y0 + h - r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  };
  const row = size * 3 + 1;
  const raw = Buffer.alloc(row * size);
  for (let y = 0; y < size; y++) {
    raw[y * row] = 0;
    for (let x = 0; x < size; x++) {
      let c = inCard(x, y) ? [255, 255, 255] : bg;
      // a yellow chalk line on the card, like a highlighted word
      if (inCard(x, y) && y > y0 + h * 0.4 && y < y0 + h * 0.5 && x > x0 + w * 0.15 && x < x0 + w * 0.85) c = [0xff, 0xd7, 0x5e];
      raw.set(c, y * row + 1 + x * 3);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const files = [
  ['icon-192.png', 192, 1],
  ['icon-512.png', 512, 1],
  ['maskable-512.png', 512, 0.8], // content inside the 80% safe zone
  ['apple-touch-icon.png', 180, 1],
];
for (const [name, size, scale] of files) writeFileSync(join(out, name), png(size, scale));
console.log('wrote', files.length, 'icons');
