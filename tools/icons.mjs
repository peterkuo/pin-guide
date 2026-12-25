// Original PinGuide icon generator (overview frame + precision pin + loupe crosshair).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function blend(bg, fg, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    Math.round(bg[0] * (1 - a) + fg[0] * a),
    Math.round(bg[1] * (1 - a) + fg[1] * a),
    Math.round(bg[2] * (1 - a) + fg[2] * a)
  ];
}

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const wx = px - ax, wy = py - ay;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const t = c1 / c2;
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function roundedRectSDF(x, y, cx, cy, hw, hh, r) {
  const dx = Math.abs(x - cx) - hw + r;
  const dy = Math.abs(y - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

const BG = [47, 92, 74];         // #2f5c4a forest sage
const CARD = [245, 242, 234];    // #f5f2ea warm paper
const SUB_CARD = [225, 222, 212];// #e1ded4 subtle line
const PIN = [200, 70, 48];       // #c84630 vermilion pin
const INK = [38, 46, 41];        // #262e29 deep ink
const WHITE = [255, 253, 248];   // #fffdf8

function samplePixel(u, v, n) {
  const aa = 1.4 / n;
  let col = BG;

  // Main overview frame (slightly left-top)
  const cardDist = roundedRectSDF(u, v, 0.43, 0.48, 0.25, 0.25, 0.055);
  if (cardDist < aa) {
    col = blend(col, CARD, 0.5 - cardDist / (2 * aa));
  }
  // Subtle blueprint lines inside overview frame
  const lineH = Math.abs(v - 0.56);
  const lineV = Math.abs(u - 0.34);
  if (cardDist < -0.03) {
    if (lineH < 0.012 && u > 0.22 && u < 0.64) col = blend(col, SUB_CARD, 0.9);
    if (lineV < 0.012 && v > 0.27 && v < 0.69) col = blend(col, SUB_CARD, 0.9);
  }

  // Red numbered pin on overview frame
  const pinCenterDist = Math.hypot(u - 0.36, v - 0.39);
  const pinRing = pinCenterDist - 0.095;
  if (pinRing < aa) {
    col = blend(col, WHITE, 0.5 - (pinCenterDist - 0.118) / (2 * aa));
    if (pinCenterDist - 0.088 < aa) {
      col = blend(col, PIN, 0.5 - (pinCenterDist - 0.088) / (2 * aa));
    }
    if (pinCenterDist - 0.028 < aa) {
      col = blend(col, WHITE, 0.5 - (pinCenterDist - 0.028) / (2 * aa));
    }
  }

  // Connector leader line from pin to loupe
  const lead = distToSegment(u, v, 0.42, 0.46, 0.56, 0.56) - 0.014;
  if (lead < aa) {
    col = blend(col, PIN, 0.5 - lead / (2 * aa));
  }

  // Inset 3x loupe ring (bottom-right)
  const lx = 0.64, ly = 0.64, lr = 0.205;
  const ld = Math.hypot(u - lx, v - ly);
  if (ld - (lr + 0.022) < aa) {
    col = blend(col, WHITE, 0.5 - (ld - (lr + 0.022)) / (2 * aa));
  }
  if (ld - lr < aa) {
    col = blend(col, INK, 0.5 - (ld - lr) / (2 * aa));
  }
  if (ld - (lr - 0.028) < aa) {
    col = blend(col, CARD, 0.5 - (ld - (lr - 0.028)) / (2 * aa));
  }
  // Loupe crosshair
  const chH = Math.abs(v - ly);
  const chV = Math.abs(u - lx);
  if (ld < lr - 0.045) {
    if (chH < 0.011 && Math.abs(u - lx) > 0.032) {
      col = blend(col, INK, 0.85);
    }
    if (chV < 0.011 && Math.abs(v - ly) > 0.032) {
      col = blend(col, INK, 0.85);
    }
    // Pin target dot inside loupe
    if (ld - 0.034 < aa) {
      col = blend(col, PIN, 0.5 - (ld - 0.034) / (2 * aa));
    }
  }

  return col;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    const rowOffset = y * (n * 3 + 1);
    data[rowOffset] = 0;
    for (let x = 0; x < n; x++) {
      const [r, g, b] = samplePixel((x + 0.5) / n, (y + 0.5) / n, n);
      const p = rowOffset + 1 + x * 3;
      data[p] = r;
      data[p + 1] = g;
      data[p + 2] = b;
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync(`icons/app-${n}.png`, png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
