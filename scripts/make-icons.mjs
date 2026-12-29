// Generates the PWA icons in public/ (no image dependencies): a blueprint-navy tile with a marigold skyline.
// Usage: node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [11, 42, 66]; // --color-ink, matches theme_color
const FG = [245, 173, 39]; // --color-marigold
const BASE = [248, 250, 252]; // slate-50

// Glyph in a unit box: three buildings (with windows) on a ground line.
const buildings = [
  { x0: 0.22, y0: 0.5, x1: 0.38, y1: 0.78, c: FG },
  { x0: 0.42, y0: 0.26, x1: 0.58, y1: 0.78, c: FG },
  { x0: 0.62, y0: 0.4, x1: 0.78, y1: 0.78, c: FG },
];
const windows = buildings.flatMap((b) => {
  const out = [];
  for (let y = b.y0 + 0.05; y + 0.045 <= b.y1 - 0.07; y += 0.08)
    for (const x of [b.x0 + 0.035, b.x1 - 0.075]) out.push({ x0: x, y0: y, x1: x + 0.04, y1: y + 0.045, c: BG });
  return out;
});
// First match wins, so windows are listed before the buildings they sit on.
const shapes = [...windows, ...buildings, { x0: 0.16, y0: 0.8, x1: 0.84, y1: 0.86, c: BASE }];

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

/** @param {{ size: number, radius: number, glyphScale: number }} o */
function render({ size, radius, glyphScale }) {
  const SS = 4; // 4x4 supersampling for smooth edges
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const inRounded = (x, y) => {
    const r = radius;
    const cx = Math.min(Math.max(x, r), 1 - r);
    const cy = Math.min(Math.max(y, r), 1 - r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  };
  for (let py = 0; py < size; py++) {
    raw[py * (size * 4 + 1)] = 0;
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS) / size;
          const y = (py + (sy + 0.5) / SS) / size;
          if (!inRounded(x, y)) continue;
          const gx = 0.5 + (x - 0.5) / glyphScale;
          const gy = 0.5 + (y - 0.5) / glyphScale;
          const hit = shapes.find((s) => gx >= s.x0 && gx < s.x1 && gy >= s.y0 && gy < s.y1);
          const c = hit ? hit.c : BG;
          r += c[0]; g += c[1]; b += c[2]; a += 255;
        }
      const n = SS * SS;
      const o = py * (size * 4 + 1) + 1 + px * 4;
      // Premultiplied average -> straight alpha.
      const cov = a / 255;
      raw[o] = cov ? Math.round(r / cov) : 0;
      raw[o + 1] = cov ? Math.round(g / cov) : 0;
      raw[o + 2] = cov ? Math.round(b / cov) : 0;
      raw[o + 3] = Math.round(a / n);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = {
  'public/icon-192.png': { size: 192, radius: 0.2, glyphScale: 1 },
  'public/icon-512.png': { size: 512, radius: 0.2, glyphScale: 1 },
  // Maskable: full-bleed background, glyph inside the 80% safe zone.
  'public/icon-maskable-512.png': { size: 512, radius: 0, glyphScale: 0.78 },
  // iOS rounds the corners itself and dislikes transparency.
  'public/apple-touch-icon.png': { size: 180, radius: 0, glyphScale: 0.9 },
};
for (const [file, o] of Object.entries(out)) writeFileSync(file, render(o));

const rect = (s) =>
  `<rect x="${s.x0 * 64}" y="${s.y0 * 64}" width="${((s.x1 - s.x0) * 64).toFixed(2)}" height="${((s.y1 - s.y0) * 64).toFixed(2)}" fill="rgb(${s.c.join(',')})"/>`;
writeFileSync(
  'public/favicon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12.8" fill="rgb(${BG.join(',')})"/>${shapes.map(rect).join('')}</svg>\n`,
);
console.log('icons written:', Object.keys(out).join(', '), '+ public/favicon.svg');
