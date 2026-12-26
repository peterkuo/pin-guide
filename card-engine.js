'use strict';

// High-resolution sample panel generator, touch-offset loupe renderer,
// and 1080px master-detail instruction card composer (100% Canvas 2D, offline).
const CardEngine = (() => {
  const MAX_SIDE = 2200;

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  // Generate a crisp 1600x1060 realistic router/breaker panel photo-like demo image.
  function createSampleCanvas() {
    const w = 1600;
    const h = 1060;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    // Warm industrial wall background
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#e3dfd5');
    bg.addColorStop(1, '#cbc5b8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle mounting plate shadow
    ctx.fillStyle = 'rgba(30, 35, 32, 0.16)';
    drawRoundedRect(ctx, 118, 128, 1384, 770, 34);
    ctx.fill();

    // Brushed aluminum/enclosure body
    const body = ctx.createLinearGradient(100, 110, 100, 880);
    body.addColorStop(0, '#3e4742');
    body.addColorStop(1, '#2a312d');
    ctx.fillStyle = body;
    drawRoundedRect(ctx, 104, 110, 1392, 770, 32);
    ctx.fill();

    // Inner recessed bezel
    ctx.fillStyle = '#202623';
    drawRoundedRect(ctx, 148, 224, 1304, 480, 18);
    ctx.fill();

    // Corner screws
    for (const [sx, sy] of [[146, 152], [1454, 152], [146, 836], [1454, 836]]) {
      ctx.fillStyle = '#9aa19c';
      ctx.beginPath();
      ctx.arc(sx, sy, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#474f4a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx - 9, sy - 6);
      ctx.lineTo(sx + 9, sy + 6);
      ctx.stroke();
    }

    // Header plate text
    ctx.fillStyle = '#d9ddd8';
    ctx.font = '700 38px ui-monospace, Consolas, monospace';
    ctx.fillText('MODEL NX-420  ·  PATCH & POWER PANEL', 190, 182);
    ctx.fillStyle = '#73c991';
    ctx.beginPath();
    ctx.arc(1335, 169, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b9c4bc';
    ctx.font = '600 22px ui-monospace, Consolas, monospace';
    ctx.fillText('24V OK', 1356, 177);

    // RJ45 ports row
    const ports = [
      { label: 'WAN',  x: 200, color: '#2b6fc2', cableName: 'BLUE' },
      { label: 'LAN1', x: 380, color: '#e0b322', cableName: 'YELLOW' },
      { label: 'LAN2', x: 560, color: '#2f8c57', cableName: 'GREEN' },
      { label: 'LAN3', x: 740, color: '#e07b2e', cableName: 'ORANGE' },
      { label: 'LAN4', x: 920, color: '#7d8480', cableName: 'GRAY' }
    ];

    for (const p of ports) {
      // Port metal shroud
      ctx.fillStyle = '#6c7570';
      drawRoundedRect(ctx, p.x, 300, 134, 150, 10);
      ctx.fill();
      ctx.fillStyle = '#121614';
      drawRoundedRect(ctx, p.x + 16, 326, 102, 92, 6);
      ctx.fill();
      // Gold pins
      ctx.fillStyle = '#d8b24c';
      for (let k = 0; k < 8; k++) {
        ctx.fillRect(p.x + 28 + k * 10, 332, 4, 24);
      }
      // Label above port
      ctx.fillStyle = '#e8ebe6';
      ctx.font = '700 28px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.label, p.x + 67, 282);
      // Colored plug + strain boot
      ctx.fillStyle = p.color;
      drawRoundedRect(ctx, p.x + 28, 378, 78, 128, 12);
      ctx.fill();
      // Cable dropping down to bottom edge
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 36;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x + 67, 496);
      ctx.bezierCurveTo(p.x + 67, 680, p.x + 48 + (p.x - 500) * 0.08, 790, p.x + 56 + (p.x - 500) * 0.14, 1040);
      ctx.stroke();
      // Subtle highlight along cable
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(p.x + 57, 498);
      ctx.bezierCurveTo(p.x + 57, 680, p.x + 38 + (p.x - 500) * 0.08, 790, p.x + 46 + (p.x - 500) * 0.14, 1040);
      ctx.stroke();
    }

    // Divider line before power section
    ctx.strokeStyle = '#4e5952';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(1108, 250);
    ctx.lineTo(1108, 678);
    ctx.stroke();
    ctx.setLineDash([]);

    // Fuse holder
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8ebe6';
    ctx.font = '700 24px ui-monospace, Consolas, monospace';
    ctx.fillText('FUSE 5A', 1205, 282);
    ctx.fillStyle = '#535b56';
    ctx.beginPath();
    ctx.arc(1205, 376, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d14338';
    ctx.beginPath();
    ctx.arc(1205, 376, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2ede4';
    ctx.fillRect(1182, 371, 46, 10);

    // Terminal block (PWR + / GND -)
    ctx.fillStyle = '#e8ebe6';
    ctx.fillText('DC IN', 1358, 282);
    ctx.fillStyle = '#2f8c57';
    drawRoundedRect(ctx, 1296, 314, 124, 132, 10);
    ctx.fill();
    for (const [tx, lbl, col] of [[1330, '+', '#d14338'], [1386, '-', '#202623']]) {
      ctx.fillStyle = '#d0d4cf';
      ctx.beginPath();
      ctx.arc(tx, 358, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5e6560';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(tx - 10, 358);
      ctx.lineTo(tx + 10, 358);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '700 22px ui-monospace, monospace';
      ctx.fillText(lbl, tx, 424);
      ctx.strokeStyle = col;
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(tx, 446);
      ctx.lineTo(tx, 1040);
      ctx.stroke();
    }

    // Fine serial number plate (proves 3x macro sharpness!)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#edeae1';
    drawRoundedRect(ctx, 190, 742, 620, 96, 10);
    ctx.fill();
    ctx.fillStyle = '#262e29';
    ctx.font = '700 24px ui-monospace, Consolas, monospace';
    ctx.fillText('TORQUE: 0.6 N·m   CAT6A-SFTP', 216, 782);
    ctx.font = '600 21px ui-monospace, Consolas, monospace';
    ctx.fillStyle = '#4e5952';
    ctx.fillText('SN: TW-2026-8841-R3  |  PINOUT: T568B', 216, 818);

    // Warning label
    ctx.fillStyle = '#f2d36b';
    drawRoundedRect(ctx, 1140, 742, 278, 96, 10);
    ctx.fill();
    ctx.fillStyle = '#262e29';
    ctx.textAlign = 'center';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('DISCONNECT PWR', 1279, 784);
    ctx.font = '700 18px ui-monospace, monospace';
    ctx.fillText('UNPLUG 1 → 4', 1279, 816);

    ctx.textAlign = 'left';
    return c;
  }

  function loadImageToCanvas(source) {
    return new Promise((resolve, reject) => {
      const apply = (img, w, h) => {
        const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
        const cw = Math.max(1, Math.round(w * scale));
        const ch = Math.max(1, Math.round(h * scale));
        const c = document.createElement('canvas');
        c.width = cw;
        c.height = ch;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, cw, ch);
        resolve(c);
      };
      if (source instanceof HTMLCanvasElement) {
        return apply(source, source.width, source.height);
      }
      if (source instanceof HTMLVideoElement) {
        return apply(source, source.videoWidth || 1280, source.videoHeight || 720);
      }
      const img = new Image();
      let objectUrl = null;
      img.onload = () => {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        apply(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
      };
      img.onerror = () => {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        reject(new Error('IMAGE_LOAD_FAILED'));
      };
      if (source instanceof Blob) {
        objectUrl = URL.createObjectURL(source);
        img.src = objectUrl;
      } else if (typeof source === 'string') {
        img.src = source;
      } else {
        reject(new Error('INVALID_SOURCE'));
      }
    });
  }

  function canvasToBlob(canvas, type = 'image/jpeg', quality = 0.88) {
    return new Promise(resolve => {
      if (canvas.toBlob) {
        canvas.toBlob(blob => resolve(blob), type, quality);
      } else {
        resolve(null);
      }
    });
  }

  // Extract a crisp square macro crop from the high-res master canvas.
  function drawMacroCrop(targetCtx, masterCanvas, nx, ny, dx, dy, size, zoom = 3, showCrosshair = true) {
    const sw = masterCanvas.width;
    const sh = masterCanvas.height;
    const baseSide = Math.max(80, Math.min(sw, sh) * 0.42);
    const cropSide = Math.max(48, Math.round(baseSide / zoom));
    const cx = nx * sw;
    const cy = ny * sh;
    let sx = Math.round(cx - cropSide / 2);
    let sy = Math.round(cy - cropSide / 2);
    // Keep crop clamped or filled cleanly at borders
    targetCtx.save();
    targetCtx.fillStyle = '#202623';
    targetCtx.fillRect(dx, dy, size, size);

    const srcX0 = Math.max(0, sx);
    const srcY0 = Math.max(0, sy);
    const srcX1 = Math.min(sw, sx + cropSide);
    const srcY1 = Math.min(sh, sy + cropSide);
    if (srcX1 > srcX0 && srcY1 > srcY0) {
      const dstX0 = dx + ((srcX0 - sx) / cropSide) * size;
      const dstY0 = dy + ((srcY0 - sy) / cropSide) * size;
      const dstW = ((srcX1 - srcX0) / cropSide) * size;
      const dstH = ((srcY1 - srcY0) / cropSide) * size;
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.imageSmoothingQuality = 'high';
      targetCtx.drawImage(masterCanvas, srcX0, srcY0, srcX1 - srcX0, srcY1 - srcY0, dstX0, dstY0, dstW, dstH);
    }

    if (showCrosshair) {
      const midX = dx + size / 2;
      const midY = dy + size / 2;
      const arm = size * 0.14;
      const gap = size * 0.045;
      targetCtx.strokeStyle = 'rgba(255,255,255,0.88)';
      targetCtx.lineWidth = Math.max(2, size * 0.014);
      targetCtx.beginPath();
      targetCtx.moveTo(midX - arm, midY); targetCtx.lineTo(midX - gap, midY);
      targetCtx.moveTo(midX + gap, midY); targetCtx.lineTo(midX + arm, midY);
      targetCtx.moveTo(midX, midY - arm); targetCtx.lineTo(midX, midY - gap);
      targetCtx.moveTo(midX, midY + gap); targetCtx.lineTo(midX, midY + arm);
      targetCtx.stroke();

      targetCtx.strokeStyle = '#c84630';
      targetCtx.lineWidth = Math.max(1.5, size * 0.008);
      targetCtx.beginPath();
      targetCtx.arc(midX, midY, gap * 1.15, 0, Math.PI * 2);
      targetCtx.stroke();
    }
    targetCtx.restore();
  }

  function renderPinBadge(ctx, x, y, num, radius, selected = false, done = false, colorHex = '#c84630') {
    ctx.save();
    // Soft shadow
    ctx.shadowColor = 'rgba(18, 24, 20, 0.36)';
    ctx.shadowBlur = radius * 0.45;
    ctx.shadowOffsetY = radius * 0.14;

    if (selected) {
      ctx.beginPath();
      ctx.arc(x, y, radius * 1.38, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(3, radius * 0.22);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = done ? '#2f8c57' : '#c84630';
    ctx.fill();
    ctx.lineWidth = Math.max(2.2, radius * 0.16);
    ctx.strokeStyle = '#fffdf8';
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#fffdf8';
    ctx.font = `800 ${Math.round(radius * 1.08)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), x, y + radius * 0.04);

    // Small detected wire-color dot at top-right rim
    ctx.beginPath();
    ctx.arc(x + radius * 0.72, y - radius * 0.72, Math.max(4, radius * 0.32), 0, Math.PI * 2);
    ctx.fillStyle = colorHex;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#fffdf8';
    ctx.stroke();
    ctx.restore();
  }

  function wrapLines(ctx, text, maxWidth, maxLines = 2) {
    const clean = (text || '').trim();
    if (!clean) return [];
    const chars = [...clean];
    const lines = [];
    let current = '';
    for (const ch of chars) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = ch;
        if (lines.length === maxLines - 1) break;
      } else {
        current = test;
      }
    }
    const used = lines.join('').length;
    const rest = clean.slice(used);
    if (rest) {
      let last = rest;
      while (last.length > 1 && ctx.measureText(last).width > maxWidth) {
        last = last.slice(0, -1);
      }
      if (last.length < rest.length) last = last.slice(0, -1) + '…';
      lines.push(last);
    }
    return lines.slice(0, maxLines);
  }

  // Compose a crisp 1080px-wide PNG master-detail card optimized for LINE / mobile viewing.
  function composeCardCanvas({ masterCanvas, pins, title, zoom = 3, layout = 'standard', t }) {
    const W = 1080;
    const PAD = 36;
    const GAP = 22;
    const INNER = W - PAD * 2;

    const ordered = layout === 'reverse'
      ? [...pins].sort((a, b) => (b.removedOrder || b.num) - (a.removedOrder || a.num))
      : [...pins].sort((a, b) => a.num - b.num);

    const headerH = 106;
    const aspect = masterCanvas.height / masterCanvas.width;
    const maxMasterH = 620;
    let masterDrawW = INNER;
    let masterDrawH = Math.round(masterDrawW * aspect);
    if (masterDrawH > maxMasterH) {
      masterDrawH = maxMasterH;
      masterDrawW = Math.round(masterDrawH / aspect);
    }

    const cols = ordered.length <= 2 ? Math.max(1, ordered.length) : (ordered.length <= 4 ? 2 : 3);
    const tileW = cols === 1 ? INNER : Math.floor((INNER - GAP * (cols - 1)) / cols);
    const cropSize = cols === 1 ? 300 : tileW;
    const captionH = cols === 1 ? 0 : (cols === 3 ? 132 : 108);
    const tileH = cols === 1 ? 300 : cropSize + captionH;
    const rows = ordered.length ? Math.ceil(ordered.length / cols) : 0;
    const sectionGap = 30;
    const gridH = rows ? rows * tileH + (rows - 1) * GAP + 46 : 70;
    const footerH = 62;
    const H = headerH + masterDrawH + sectionGap + gridH + footerH + PAD;

    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');

    // Warm paper background
    ctx.fillStyle = '#f4f1ea';
    ctx.fillRect(0, 0, W, H);

    // Top accent strip
    ctx.fillStyle = '#2f5c4a';
    ctx.fillRect(0, 0, W, 10);

    // Header
    ctx.fillStyle = '#262e29';
    ctx.font = '800 34px system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText((title || t.cardDefaultTitle).slice(0, 32), PAD, 30);

    const now = new Date();
    const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const subText = `${stamp}  ·  ${ordered.length} ${t.cardPinsUnit}  ·  ${zoom}× ${layout === 'reverse' ? t.cardReverseTag : t.cardStandardTag}`;
    ctx.fillStyle = '#5c665f';
    ctx.font = '500 20px ui-monospace, Consolas, monospace';
    ctx.fillText(subText, PAD, 74);

    // Master overview image card
    const masterX = PAD + Math.round((INNER - masterDrawW) / 2);
    const masterY = headerH;
    ctx.fillStyle = '#fffdf8';
    drawRoundedRect(ctx, PAD, masterY, INNER, masterDrawH, 16);
    ctx.fill();
    ctx.save();
    drawRoundedRect(ctx, masterX, masterY, masterDrawW, masterDrawH, 14);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(masterCanvas, masterX, masterY, masterDrawW, masterDrawH);
    ctx.restore();

    ctx.strokeStyle = '#d8d4c8';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, PAD, masterY, INNER, masterDrawH, 16);
    ctx.stroke();

    // Master pins
    const pinRadius = Math.max(18, Math.min(26, Math.round(masterDrawW / 42)));
    for (const p of pins) {
      const px = masterX + p.x * masterDrawW;
      const py = masterY + p.y * masterDrawH;
      renderPinBadge(ctx, px, py, p.num, pinRadius, false, p.restored, p.colorHex);
    }

    // Section heading
    const secY = masterY + masterDrawH + sectionGap;
    ctx.fillStyle = '#2f5c4a';
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(layout === 'reverse' ? t.cardReverseHeading : t.cardDetailHeading, PAD, secY);

    if (!ordered.length) {
      ctx.fillStyle = '#6c756f';
      ctx.font = '500 22px system-ui, sans-serif';
      ctx.fillText(t.noPinsHint, PAD, secY + 40);
    } else {
      ordered.forEach((p, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const tx = PAD + col * (tileW + GAP);
        const ty = secY + 40 + row * (tileH + GAP);

        ctx.fillStyle = '#fffdf8';
        drawRoundedRect(ctx, tx, ty, tileW, tileH, 14);
        ctx.fill();
        ctx.strokeStyle = p.restored ? '#2f8c57' : '#d8d4c8';
        ctx.lineWidth = p.restored ? 3 : 2;
        drawRoundedRect(ctx, tx, ty, tileW, tileH, 14);
        ctx.stroke();

        // Crop area
        ctx.save();
        if (cols === 1) {
          drawRoundedRect(ctx, tx, ty, cropSize, cropSize, 14);
        } else {
          drawRoundedRect(ctx, tx, ty, tileW, cropSize, 14);
        }
        ctx.clip();
        drawMacroCrop(ctx, masterCanvas, p.x, p.y, tx, ty, cropSize, zoom, true);
        ctx.restore();

        // Number badge at top-left of crop
        renderPinBadge(ctx, tx + 30, ty + 30, p.num, 20, false, p.restored, p.colorHex);

        // Color pill top-right
        const colorName = t['color_' + p.colorId] || p.colorId;
        ctx.font = '700 16px system-ui, sans-serif';
        const pillW = Math.ceil(ctx.measureText(colorName).width) + 38;
        const pillX = tx + cropSize - pillW - 12;
        const pillY = ty + 14;
        ctx.fillStyle = 'rgba(28, 34, 30, 0.78)';
        drawRoundedRect(ctx, pillX, pillY, pillW, 30, 15);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pillX + 16, pillY + 15, 7, 0, Math.PI * 2);
        ctx.fillStyle = p.colorHex;
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#fffdf8';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(colorName, pillX + 29, pillY + 15);
        ctx.textBaseline = 'top';

        // Caption block
        const capX = cols === 1 ? tx + cropSize + 24 : tx + 14;
        const capY = cols === 1 ? ty + 24 : ty + cropSize + 12;
        const capW = cols === 1 ? tileW - cropSize - 44 : tileW - 28;

        const stepPrefix = layout === 'reverse' ? `#${idx + 1} · ` : '';
        const statusTag = p.restored ? `✓ ${t.statusRestored}` : (p.removed ? `↗ ${t.statusRemoved}` : '');
        ctx.fillStyle = '#5c665f';
        ctx.font = '600 16px system-ui, -apple-system, sans-serif';
        const metaLabel = statusTag ? `${stepPrefix}#${p.num}  ${statusTag}` : `${stepPrefix}#${p.num}`;
        ctx.fillText(metaLabel, capX, capY);

        ctx.fillStyle = '#262e29';
        ctx.font = cols === 1 ? '700 28px system-ui, sans-serif' : '700 20px system-ui, sans-serif';
        const noteText = (p.note || '').trim() || `${colorName} · ${t.defaultPointLabel}`;
        const lines = wrapLines(ctx, noteText, capW, cols === 1 ? 5 : (cols === 3 ? 3 : 2));
        lines.forEach((line, li) => {
          ctx.fillText(line, capX, capY + (cols === 1 ? 38 : 28) + li * (cols === 1 ? 38 : 26));
        });
      });
    }

    // Footer
    const footY = H - footerH + 14;
    ctx.strokeStyle = '#dfdCD2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PAD, footY - 12);
    ctx.lineTo(W - PAD, footY - 12);
    ctx.stroke();
    ctx.fillStyle = '#6c756f';
    ctx.font = '500 18px ui-monospace, Consolas, monospace';
    ctx.fillText('PinGuide · 100% Local · Zero Upload', PAD, footY + 6);
    ctx.textAlign = 'right';
    ctx.fillText('by TaiOne', W - PAD, footY + 6);
    ctx.textAlign = 'left';

    return out;
  }

  return {
    createSampleCanvas,
    loadImageToCanvas,
    canvasToBlob,
    drawMacroCrop,
    renderPinBadge,
    composeCardCanvas
  };
})();
