import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "public", "icons");
mkdirSync(dir, { recursive: true });

function crc(buf) {
  let c = 0xffffffff;
  for (const byte of buf) {
    c ^= byte;
    for (let i = 0; i < 8; i += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), 8 + data.length);
  return out;
}

function png(size, paint) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x += 1) {
      const [r, g, b, a] = paint(x, y, size);
      const i = row + 1 + x * 4;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
      raw[i + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function cross(x, y, size, pad) {
  const nx = (x + 0.5) / size;
  const ny = (y + 0.5) / size;
  const vertical = nx > 0.46 && nx < 0.54 && ny > 0.1 && ny < 0.9;
  const upper = ny > 0.2 && ny < 0.26 && nx > 0.34 && nx < 0.66;
  const middle = ny > 0.36 && ny < 0.44 && nx > 0.18 && nx < 0.82;
  const footY = 0.7 + (nx - 0.5) * 0.18;
  const foot = Math.abs(ny - footY) < 0.03 && nx > 0.28 && nx < 0.72;
  const inside = vertical || upper || middle || foot;
  if (inside) return [224, 194, 122, 255];
  const margin = pad ? 0.1 : 0;
  if (nx < margin || ny < margin || nx > 1 - margin || ny > 1 - margin) return [0, 0, 0, 0];
  return [122, 28, 42, 255];
}

writeFileSync(join(dir, "icon-192.png"), png(192, (x, y, size) => cross(x, y, size, false)));
writeFileSync(join(dir, "icon-512.png"), png(512, (x, y, size) => cross(x, y, size, false)));
writeFileSync(join(dir, "icon-512-maskable.png"), png(512, (x, y, size) => cross(x, y, size, true)));
writeFileSync(join(dir, "apple-touch-icon.png"), png(180, (x, y, size) => cross(x, y, size, false)));
