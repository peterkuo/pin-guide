'use strict';

// Pure RGB -> HSL wire/mark color classifier. Zero DOM dependencies.
const WIRE_COLORS = Object.freeze([
  { id: 'red',    hex: '#d14338' },
  { id: 'orange', hex: '#e07b2e' },
  { id: 'yellow', hex: '#e0b322' },
  { id: 'green',  hex: '#2f8c57' },
  { id: 'blue',   hex: '#2b6fc2' },
  { id: 'purple', hex: '#7e53b8' },
  { id: 'pink',   hex: '#d65a8a' },
  { id: 'brown',  hex: '#7d5233' },
  { id: 'black',  hex: '#262b28' },
  { id: 'gray',   hex: '#7d8480' },
  { id: 'white',  hex: '#f2f0ea' }
]);

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn: h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6; break;
      case gn: h = ((bn - rn) / d + 2) / 6; break;
      default: h = ((rn - gn) / d + 4) / 6; break;
    }
  }
  return { h: h * 360, s, l };
}

function classifyWireColor(r, g, b) {
  const { h, s, l } = rgbToHsl(r, g, b);
  let id = 'gray';
  if (l <= 0.16) id = 'black';
  else if (l >= 0.87 && s < 0.25) id = 'white';
  else if (s < 0.14) id = 'gray';
  else if (h < 18 || h >= 344) id = 'red';
  else if (h < 44) id = l < 0.36 ? 'brown' : 'orange';
  else if (h < 68) id = l < 0.33 ? 'brown' : 'yellow';
  else if (h < 168) id = 'green';
  else if (h < 252) id = 'blue';
  else if (h < 312) id = 'purple';
  else id = 'pink';
  const swatch = WIRE_COLORS.find(c => c.id === id) || WIRE_COLORS[9];
  return {
    id: swatch.id,
    hex: swatch.hex,
    rgb: [Math.round(r), Math.round(g), Math.round(b)],
    hsl: { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) }
  };
}

function sampleRegionAverageRgb(ctx, x, y, radius = 3) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  if (!w || !h) return [128, 128, 128];
  const ix = Math.max(0, Math.min(w - 1, Math.round(x)));
  const iy = Math.max(0, Math.min(h - 1, Math.round(y)));
  const sx = Math.max(0, ix - radius);
  const sy = Math.max(0, iy - radius);
  const sw = Math.min(w - sx, radius * 2 + 1);
  const sh = Math.min(h - sy, radius * 2 + 1);
  const data = ctx.getImageData(sx, sy, sw, sh).data;
  let rs = 0, gs = 0, bs = 0, count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 20) continue;
    rs += data[i];
    gs += data[i + 1];
    bs += data[i + 2];
    count++;
  }
  if (!count) return [128, 128, 128];
  return [Math.round(rs / count), Math.round(gs / count), Math.round(bs / count)];
}

function getWireSwatch(id) {
  return WIRE_COLORS.find(c => c.id === id) || WIRE_COLORS[9];
}

function nextWireColorId(currentId) {
  const idx = WIRE_COLORS.findIndex(c => c.id === currentId);
  return WIRE_COLORS[(idx + 1) % WIRE_COLORS.length].id;
}

if (typeof module !== 'undefined') {
  module.exports = { WIRE_COLORS, rgbToHsl, classifyWireColor, getWireSwatch, nextWireColorId };
}
