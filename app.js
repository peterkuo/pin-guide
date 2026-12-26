'use strict';

// Defensive error escape hatch (never leave a blank/stuck screen)
window.addEventListener('error', () => {
  const bar = document.getElementById('crashBar');
  if (bar) bar.hidden = false;
});
window.addEventListener('unhandledrejection', () => {
  const bar = document.getElementById('crashBar');
  if (bar) bar.hidden = false;
});

const LANG_KEY = 'pin-guide:lang';
let count = 0; // kept for template compatibility guard in site.js canApplyUpdate

const state = {
  lang: 'en',
  mode: 'mark',            // 'mark' | 'reassemble'
  phase: 'remove',         // 'remove' | 'restore'
  title: '',
  zoom: 3,
  cardLayout: 'standard',  // 'standard' | 'reverse'
  isSample: false,
  masterCanvas: null,
  imageBlob: null,
  imageDataUrl: null,
  pins: [],
  selectedPinId: null,
  openPalettePinId: null,
  undoStack: [],
  cameraStream: null,
  facingMode: 'environment',
  exportBlob: null,
  exportUrl: null,
  toastTimer: null,
  drag: null,
  stageZoom: 1,
  stagePanX: 0,
  stagePanY: 0,
  confirmTimers: {},
  stageMetrics: { drawX: 0, drawY: 0, drawW: 1, drawH: 1, availW: 1, availH: 1, pinRadius: 16 }
};

function t() {
  return messages[state.lang] || messages.en;
}

function showToast(text) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = text;
  el.hidden = false;
  if (typeof el.showPopover === 'function') {
    try {
      if (!el.matches(':popover-open')) el.showPopover();
    } catch { /* ignore if popover unsupported */ }
  }
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    if (typeof el.hidePopover === 'function') {
      try {
        if (el.matches(':popover-open')) el.hidePopover();
      } catch { /* ignore */ }
    }
    el.hidden = true;
  }, 2100);
}

function resolveInitialLang() {
  const params = new URLSearchParams(location.search);
  const urlLang = matchLanguage(params.get('lang'));
  if (urlLang) return urlLang;
  let saved = null;
  try { saved = localStorage.getItem(LANG_KEY); } catch { /* ignore */ }
  const matchedSaved = matchLanguage(saved);
  if (matchedSaved) return matchedSaved;
  return detectLanguage(navigator.languages, navigator.language);
}

function populateLanguageSelect() {
  const sel = document.getElementById('language');
  if (!sel) return;
  sel.replaceChildren();
  let saved = null;
  try { saved = localStorage.getItem(LANG_KEY); } catch { /* ignore */ }
  const autoOpt = document.createElement('option');
  autoOpt.value = 'auto';
  autoOpt.textContent = t().auto;
  sel.append(autoOpt);
  for (const [code, pack] of Object.entries(messages)) {
    const opt = document.createElement('option');
    opt.value = code;
    opt.textContent = pack.name;
    sel.append(opt);
  }
  sel.value = saved && Object.hasOwn(messages, saved) ? saved : 'auto';
}

function applyLanguage(code, persist = false) {
  const next = Object.hasOwn(messages, code) ? code : 'en';
  state.lang = next;
  document.documentElement.lang = next;
  document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
  document.title = t().appName;
  const ver = document.getElementById('version');
  if (ver && typeof RELEASE === 'string') {
    ver.textContent = `${RELEASE} by TaiOne`;
  }
  const activeVer = document.getElementById('activeVersion');
  if (activeVer && typeof RELEASE === 'string') activeVer.textContent = RELEASE;

  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (key && typeof t()[key] === 'string') {
      if (key.startsWith('guide')) {
        node.innerHTML = t()[key];
      } else {
        node.textContent = t()[key];
      }
    }
  }
  const helpBtn = document.getElementById('help');
  if (helpBtn) helpBtn.setAttribute('aria-label', t().help);
  const langSel = document.getElementById('language');
  if (langSel) langSel.setAttribute('aria-label', t().language);
  const closeIds = ['close', 'cameraClose', 'exportClose'];
  for (const id of closeIds) {
    const el = document.getElementById(id);
    if (el) el.setAttribute('aria-label', t().close);
  }
  const zoomInBtn = document.getElementById('btnZoomIn');
  if (zoomInBtn) zoomInBtn.setAttribute('aria-label', t().zoomIn);
  const zoomOutBtn = document.getElementById('btnZoomOut');
  if (zoomOutBtn) zoomOutBtn.setAttribute('aria-label', t().zoomOut);
  const zoomResetBtn = document.getElementById('btnZoomReset');
  if (zoomResetBtn) zoomResetBtn.setAttribute('aria-label', t().zoomReset);
  const titleInput = document.getElementById('cardTitleInput');
  if (titleInput && !state.title) titleInput.placeholder = t().cardDefaultTitle;

  if (persist) {
    try { localStorage.setItem(LANG_KEY, next); } catch { /* ignore */ }
  }
  populateLanguageSelect();
  renderAll();
}

function pushUndoSnapshot() {
  state.undoStack.push(JSON.parse(JSON.stringify(state.pins)));
  if (state.undoStack.length > 25) state.undoStack.shift();
  const btn = document.getElementById('btnUndo');
  if (btn) btn.disabled = state.undoStack.length === 0;
}

function updateUndoBtn() {
  const btn = document.getElementById('btnUndo');
  if (btn) btn.disabled = state.undoStack.length === 0;
}

function renumberPins() {
  state.pins.forEach((p, idx) => { p.num = idx + 1; });
}

function persistState() {
  count = state.masterCanvas ? state.pins.length : 0;
  PinStorage.save({
    title: state.title,
    zoom: state.zoom,
    cardLayout: state.cardLayout,
    isSample: state.isSample,
    imageWidth: state.masterCanvas ? state.masterCanvas.width : 0,
    imageHeight: state.masterCanvas ? state.masterCanvas.height : 0,
    imageBlob: state.imageBlob,
    imageDataUrl: state.imageDataUrl,
    pins: state.pins
  }).catch(() => {});
}

function renderProgress() {
  const total = state.pins.length;
  const restored = state.pins.filter(p => p.restored).length;
  const removed = state.pins.filter(p => p.removed).length;
  const badge = document.getElementById('progressBadge');
  if (badge) badge.textContent = state.phase === 'remove' ? `${removed}/${total}` : `${restored}/${total}`;
  const fill = document.getElementById('progressFill');
  const summary = document.getElementById('progressSummary');
  if (state.phase === 'remove') {
    if (fill) fill.style.width = total ? `${Math.round((removed / total) * 100)}%` : '0%';
    if (summary) summary.textContent = `${t().removedCountLabel}: ${removed} / ${total}`;
  } else {
    if (fill) fill.style.width = total ? `${Math.round((restored / total) * 100)}%` : '0%';
    if (summary) summary.textContent = `${t().restoredCountLabel}: ${restored} / ${total}`;
  }
}

function setStageZoom(nextZoom, focalLx = null, focalLy = null) {
  const clamped = Math.max(1, Math.min(4, Math.round(nextZoom * 100) / 100));
  if (clamped === 1) {
    state.stageZoom = 1;
    state.stagePanX = 0;
    state.stagePanY = 0;
    renderStage();
    return;
  }
  const prevZoom = state.stageZoom;
  const { availW, availH } = state.stageMetrics;
  if (focalLx !== null && focalLy !== null && availW > 1 && availH > 1) {
    const cx = focalLx - availW / 2;
    const cy = focalLy - availH / 2;
    const ratio = clamped / prevZoom;
    state.stagePanX = cx - (cx - state.stagePanX) * ratio;
    state.stagePanY = cy - (cy - state.stagePanY) * ratio;
  }
  state.stageZoom = clamped;
  renderStage();
}

function renderStage() {
  const canvas = document.getElementById('stageCanvas');
  if (!canvas || !state.masterCanvas) return;
  const wrap = document.getElementById('stageWrap');
  const availW = Math.max(260, wrap.clientWidth || 640);
  const aspect = state.masterCanvas.height / state.masterCanvas.width;
  const maxH = Math.max(240, Math.round(window.innerHeight * 0.62));
  let baseW = availW;
  let baseH = Math.round(baseW * aspect);
  if (baseH > maxH) {
    baseH = maxH;
    baseW = Math.round(baseH / aspect);
  }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(availW * dpr);
  canvas.height = Math.round(baseH * dpr);
  canvas.style.width = `${availW}px`;
  canvas.style.height = `${baseH}px`;

  const zoom = Math.max(1, Math.min(4, state.stageZoom || 1));
  const drawW = baseW * zoom;
  const drawH = baseH * zoom;
  const maxPanX = Math.max(0, (drawW - availW) / 2);
  const maxPanY = Math.max(0, (drawH - baseH) / 2);
  state.stagePanX = Math.max(-maxPanX, Math.min(maxPanX, state.stagePanX));
  state.stagePanY = Math.max(-maxPanY, Math.min(maxPanY, state.stagePanY));

  const drawX = (availW - drawW) / 2 + state.stagePanX;
  const drawY = (baseH - drawH) / 2 + state.stagePanY;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#202623';
  ctx.fillRect(0, 0, availW, baseH);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(state.masterCanvas, drawX, drawY, drawW, drawH);

  const pinRadius = Math.max(14, Math.min(20, Math.round(baseW / 32)));
  state.stageMetrics = { drawX, drawY, drawW, drawH, availW, availH: baseH, pinRadius };

  for (const p of state.pins) {
    const px = drawX + p.x * drawW;
    const py = drawY + p.y * drawH;
    CardEngine.renderPinBadge(ctx, px, py, p.num, pinRadius, p.id === state.selectedPinId, p.restored, p.colorHex);
  }

  const hint = document.getElementById('stageHint');
  if (hint) hint.hidden = state.pins.length >= 2 || Boolean(state.drag) || zoom > 1;

  const zoomOutBtn = document.getElementById('btnZoomOut');
  const zoomInBtn = document.getElementById('btnZoomIn');
  const zoomResetBtn = document.getElementById('btnZoomReset');
  if (zoomOutBtn) zoomOutBtn.disabled = zoom <= 1;
  if (zoomInBtn) zoomInBtn.disabled = zoom >= 4;
  if (zoomResetBtn) {
    zoomResetBtn.textContent = zoom === 1 ? '1×' : `${zoom.toFixed(1).replace(/\.0$/, '')}×`;
    zoomResetBtn.disabled = zoom === 1;
  }
}

function renderPinList() {
  const list = document.getElementById('pinList');
  const empty = document.getElementById('pinsEmpty');
  const countLabel = document.getElementById('pinCountLabel');
  if (!list || !empty || !countLabel) return;
  countLabel.textContent = String(state.pins.length);
  empty.hidden = state.pins.length > 0;
  list.replaceChildren();

  for (const p of state.pins) {
    const li = document.createElement('li');
    li.className = 'pin-item' + (p.id === state.selectedPinId ? ' selected' : '');
    li.dataset.pinId = p.id;

    const row = document.createElement('div');
    row.className = 'pin-row';

    const numBtn = document.createElement('button');
    numBtn.type = 'button';
    numBtn.className = 'pin-num-btn' + (p.restored ? ' done' : '');
    numBtn.textContent = String(p.num);
    numBtn.setAttribute('aria-label', `${t().selectPin} ${p.num}`);
    numBtn.onclick = () => {
      state.selectedPinId = p.id;
      renderStage();
      renderPinList();
    };

    const colorBtn = document.createElement('button');
    colorBtn.type = 'button';
    colorBtn.className = 'color-chip-btn';
    colorBtn.setAttribute('aria-expanded', String(state.openPalettePinId === p.id));
    const dot = document.createElement('span');
    dot.className = 'swatch-dot';
    dot.style.background = p.colorHex;
    const cname = document.createElement('span');
    cname.textContent = t()['color_' + p.colorId] || p.colorId;
    colorBtn.append(dot, cname);
    colorBtn.title = t().tapToCycleColor;
    colorBtn.onclick = () => {
      state.selectedPinId = p.id;
      state.openPalettePinId = state.openPalettePinId === p.id ? null : p.id;
      renderStage();
      renderPinList();
    };

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'pin-del-btn';
    delBtn.textContent = '×';
    delBtn.setAttribute('aria-label', `${t().deletePin} ${p.num}`);
    delBtn.onclick = () => {
      pushUndoSnapshot();
      state.pins = state.pins.filter(item => item.id !== p.id);
      if (state.selectedPinId === p.id) state.selectedPinId = null;
      if (state.openPalettePinId === p.id) state.openPalettePinId = null;
      renumberPins();
      persistState();
      renderAll();
      showToast(t().pinDeletedToast);
    };

    row.append(numBtn, colorBtn, delBtn);
    li.append(row);

    if (state.openPalettePinId === p.id) {
      const palette = document.createElement('div');
      palette.className = 'color-palette';
      palette.setAttribute('role', 'group');
      palette.setAttribute('aria-label', t().tapToCycleColor);
      for (const sw of WIRE_COLORS) {
        const opt = document.createElement('button');
        opt.type = 'button';
        opt.className = 'color-swatch-opt' + (p.colorId === sw.id ? ' active' : '');
        const colorName = t()['color_' + sw.id] || sw.id;
        opt.setAttribute('aria-label', colorName);
        opt.title = colorName;
        const sdot = document.createElement('span');
        sdot.className = 'swatch-dot';
        sdot.style.background = sw.hex;
        opt.append(sdot);
        opt.onclick = () => {
          if (p.colorId !== sw.id) {
            pushUndoSnapshot();
            p.colorId = sw.id;
            p.colorHex = sw.hex;
            persistState();
          }
          state.openPalettePinId = null;
          renderStage();
          renderPinList();
          renderChecklist();
        };
        palette.append(opt);
      }
      li.append(palette);
    }

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'pin-note-input';
    input.maxLength = 120;
    input.value = p.note || '';
    input.placeholder = t().notePlaceholder;
    input.setAttribute('aria-label', `${t().notePlaceholder} #${p.num}`);
    input.onfocus = () => {
      if (state.selectedPinId !== p.id) {
        state.selectedPinId = p.id;
        renderStage();
      }
    };
    input.oninput = () => {
      p.note = input.value;
      persistState();
    };

    li.append(input);
    list.append(li);
  }
}

function makeThumbCanvas(pin) {
  const c = document.createElement('canvas');
  c.width = 156;
  c.height = 156;
  c.className = 'check-thumb';
  if (state.masterCanvas) {
    const ctx = c.getContext('2d');
    CardEngine.drawMacroCrop(ctx, state.masterCanvas, pin.x, pin.y, 0, 0, 156, state.zoom, true);
  }
  return c;
}

function renderChecklist() {
  const list = document.getElementById('checklistList');
  const empty = document.getElementById('checklistEmpty');
  const btnRemove = document.getElementById('btnPhaseRemove');
  const btnRestore = document.getElementById('btnPhaseRestore');
  if (!list || !empty) return;

  btnRemove.classList.toggle('active', state.phase === 'remove');
  btnRestore.classList.toggle('active', state.phase === 'restore');

  empty.hidden = state.pins.length > 0;
  list.replaceChildren();
  if (!state.pins.length) {
    renderProgress();
    return;
  }

  const ordered = state.phase === 'restore'
    ? [...state.pins].sort((a, b) => (b.removedOrder || b.num) - (a.removedOrder || a.num))
    : [...state.pins].sort((a, b) => a.num - b.num);

  let nextMarked = false;
  for (const p of ordered) {
    const isChecked = state.phase === 'remove' ? p.removed : p.restored;
    const isNext = !isChecked && !nextMarked;
    if (isNext) nextMarked = true;

    const li = document.createElement('li');
    li.className = 'check-card' + (isNext ? ' is-next' : '') + (isChecked ? ' is-done' : '');

    const thumb = makeThumbCanvas(p);
    const body = document.createElement('div');
    body.className = 'check-body';

    const meta = document.createElement('div');
    meta.className = 'check-meta';
    const numPill = document.createElement('strong');
    numPill.textContent = `#${p.num}`;
    const dot = document.createElement('span');
    dot.className = 'swatch-dot';
    dot.style.background = p.colorHex;
    const colorLbl = document.createElement('span');
    colorLbl.textContent = t()['color_' + p.colorId] || p.colorId;
    meta.append(numPill, dot, colorLbl);
    if (isNext) {
      const nextTag = document.createElement('span');
      nextTag.style.color = '#2f5c4a';
      nextTag.style.fontWeight = '700';
      nextTag.textContent = state.phase === 'remove' ? `· ${t().nextRemoveTag}` : `· ${t().nextRestoreTag}`;
      meta.append(nextTag);
    }

    const note = document.createElement('div');
    note.className = 'check-note';
    note.textContent = (p.note || '').trim() || `${colorLbl.textContent} · ${t().defaultPointLabel}`;

    body.append(meta, note);

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'check-toggle' + (isChecked ? ' checked' : '');
    toggle.textContent = isChecked ? '✓' : '○';
    toggle.setAttribute('aria-label', `${state.phase === 'remove' ? t().phaseRemove : t().phaseRestore} #${p.num}`);
    toggle.setAttribute('aria-pressed', String(isChecked));
    toggle.onclick = () => {
      if (state.phase === 'remove') {
        p.removed = !p.removed;
        if (p.removed) {
          const maxOrd = state.pins.reduce((m, item) => Math.max(m, item.removedOrder || 0), 0);
          p.removedOrder = maxOrd + 1;
          p.removedAt = Date.now();
        } else {
          p.removedOrder = null;
          p.removedAt = null;
        }
      } else {
        p.restored = !p.restored;
        p.restoredAt = p.restored ? Date.now() : null;
        if (p.restored && !p.removed) {
          p.removed = true;
          p.removedOrder = p.removedOrder || p.num;
        }
      }
      persistState();
      renderStage();
      renderPinList();
      renderChecklist();
    };

    li.append(thumb, body, toggle);
    list.append(li);
  }
  renderProgress();
}

function renderAll() {
  const hasPhoto = Boolean(state.masterCanvas);
  document.getElementById('emptyState').hidden = hasPhoto;
  document.getElementById('workspaceMark').hidden = !hasPhoto || state.mode !== 'mark';
  document.getElementById('workspaceReassemble').hidden = !hasPhoto || state.mode !== 'reassemble';

  const tabMark = document.getElementById('tabMark');
  const tabRe = document.getElementById('tabReassemble');
  tabMark.classList.toggle('active', state.mode === 'mark');
  tabMark.setAttribute('aria-selected', String(state.mode === 'mark'));
  tabRe.classList.toggle('active', state.mode === 'reassemble');
  tabRe.setAttribute('aria-selected', String(state.mode === 'reassemble'));

  updateUndoBtn();
  renderProgress();
  if (hasPhoto) {
    if (state.mode === 'mark') {
      renderStage();
      renderPinList();
    } else {
      renderChecklist();
    }
  }
}

function setMasterCanvas(canvas, { blob = null, dataUrl = null, isSample = false, pins = [] } = {}) {
  state.masterCanvas = canvas;
  state.imageBlob = blob;
  state.imageDataUrl = dataUrl;
  state.isSample = isSample;
  state.pins = pins;
  state.selectedPinId = pins[0]?.id || null;
  state.openPalettePinId = null;
  state.stageZoom = 1;
  state.stagePanX = 0;
  state.stagePanY = 0;
  state.undoStack = [];
  state.mode = 'mark';
  persistState();
  renderAll();
}

async function loadSamplePanel() {
  const sample = CardEngine.createSampleCanvas();
  const samplePins = [
    { id: 'sample-1', nx: 0.167, ny: 0.425, noteKey: 'sampleNote1' },
    { id: 'sample-2', nx: 0.279, ny: 0.425, noteKey: 'sampleNote2' },
    { id: 'sample-3', nx: 0.753, ny: 0.355, noteKey: 'sampleNote3' }
  ];
  const sCtx = sample.getContext('2d');
  const pins = samplePins.map((sp, i) => {
    const rgb = sampleRegionAverageRgb(sCtx, sp.nx * sample.width, sp.ny * sample.height, 4);
    const det = classifyWireColor(rgb[0], rgb[1], rgb[2]);
    return {
      id: sp.id,
      num: i + 1,
      x: sp.nx,
      y: sp.ny,
      colorId: det.id,
      colorHex: det.hex,
      note: t()[sp.noteKey] || '',
      removed: false,
      removedOrder: null,
      restored: false,
      removedAt: null,
      restoredAt: null
    };
  });
  const blob = await CardEngine.canvasToBlob(sample, 'image/jpeg', 0.88);
  setMasterCanvas(sample, { blob, isSample: true, pins });
  showToast(t().sampleLoadedToast);
}

async function handleImageFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    showToast(t().invalidImageToast);
    return;
  }
  try {
    const canvas = await CardEngine.loadImageToCanvas(file);
    const blob = await CardEngine.canvasToBlob(canvas, 'image/jpeg', 0.9);
    setMasterCanvas(canvas, { blob, isSample: false, pins: [] });
    showToast(t().photoLoadedToast);
  } catch {
    showToast(t().invalidImageToast);
  }
}

// Pointer helpers & Touch Offset Loupe
function pointerToNormalized(ev) {
  const canvas = document.getElementById('stageCanvas');
  const rect = canvas.getBoundingClientRect();
  const lx = ev.clientX - rect.left;
  const ly = ev.clientY - rect.top;
  const { drawX, drawY, drawW, drawH } = state.stageMetrics;
  const nx = Math.max(0, Math.min(1, (lx - drawX) / drawW));
  const ny = Math.max(0, Math.min(1, (ly - drawY) / drawH));
  return { lx, ly, nx, ny };
}

function findPinNear(lx, ly) {
  const { drawX, drawY, drawW, drawH, pinRadius } = state.stageMetrics;
  const hitR = Math.max(14, Math.min(22, (pinRadius || 16) + 2));
  for (let i = state.pins.length - 1; i >= 0; i--) {
    const p = state.pins[i];
    const px = drawX + p.x * drawW;
    const py = drawY + p.y * drawH;
    if (Math.hypot(lx - px, ly - py) <= hitR) return p;
  }
  return null;
}

function detectColorAt(nx, ny) {
  if (!state.masterCanvas) return { id: 'gray', hex: '#7d8480' };
  const ctx = state.masterCanvas.getContext('2d');
  const rgb = sampleRegionAverageRgb(ctx, nx * state.masterCanvas.width, ny * state.masterCanvas.height, 4);
  return classifyWireColor(rgb[0], rgb[1], rgb[2]);
}

function updateLoupe(lx, ly, nx, ny) {
  const loupe = document.getElementById('loupe');
  const loupeCanvas = document.getElementById('loupeCanvas');
  const wrap = document.getElementById('stageWrap');
  if (!loupe || !loupeCanvas || !state.masterCanvas) return;

  loupe.hidden = false;
  const lCtx = loupeCanvas.getContext('2d');
  lCtx.clearRect(0, 0, 136, 136);
  CardEngine.drawMacroCrop(lCtx, state.masterCanvas, nx, ny, 0, 0, 136, 3, true);

  const det = detectColorAt(nx, ny);
  document.getElementById('loupeSwatch').style.background = det.hex;
  document.getElementById('loupeColor').textContent = t()['color_' + det.id] || det.id;

  // Anti-thumb offset: float ABOVE pointer; flip BELOW if too close to top edge.
  const wrapW = wrap.clientWidth || 320;
  const wrapH = wrap.clientHeight || 240;
  const left = Math.max(78, Math.min(wrapW - 78, lx));
  const preferTop = ly - 178;
  const top = preferTop < 6 ? Math.min(wrapH - 166, ly + 40) : preferTop;
  loupe.style.left = `${left}px`;
  loupe.style.top = `${Math.max(6, top)}px`;
  return det;
}

function hideLoupe() {
  const loupe = document.getElementById('loupe');
  if (loupe) loupe.hidden = true;
}

function wireCanvasInteractions() {
  const canvas = document.getElementById('stageCanvas');
  const activePointers = new Map();
  let pinch = null;

  const getPinchMetrics = () => {
    const pts = [...activePointers.values()];
    if (pts.length < 2) return null;
    const dx = pts[1].lx - pts[0].lx;
    const dy = pts[1].ly - pts[0].ly;
    return {
      dist: Math.max(10, Math.hypot(dx, dy)),
      midX: (pts[0].lx + pts[1].lx) / 2,
      midY: (pts[0].ly + pts[1].ly) / 2
    };
  };

  canvas.addEventListener('pointerdown', ev => {
    if (!state.masterCanvas || (ev.button !== 0 && ev.pointerType === 'mouse')) return;
    canvas.setPointerCapture(ev.pointerId);
    const pt = pointerToNormalized(ev);
    activePointers.set(ev.pointerId, { lx: pt.lx, ly: pt.ly });

    // Enter two-finger pinch-to-zoom & pan mode
    if (activePointers.size >= 2) {
      state.drag = null;
      hideLoupe();
      const m = getPinchMetrics();
      pinch = {
        startDist: m.dist,
        startZoom: state.stageZoom,
        lastMidX: m.midX,
        lastMidY: m.midY
      };
      renderStage();
      return;
    }

    const hit = findPinNear(pt.lx, pt.ly);
    state.drag = {
      pointerId: ev.pointerId,
      targetPinId: hit ? hit.id : null,
      startLx: pt.lx,
      startLy: pt.ly,
      startNx: pt.nx,
      startNy: pt.ny,
      moved: false,
      snapshotTaken: false
    };
    if (hit) {
      state.selectedPinId = hit.id;
    } else {
      updateLoupe(pt.lx, pt.ly, pt.nx, pt.ny);
    }
    renderStage();
  });

  canvas.addEventListener('pointermove', ev => {
    if (!state.masterCanvas) return;
    const pt = pointerToNormalized(ev);
    if (activePointers.has(ev.pointerId)) {
      activePointers.set(ev.pointerId, { lx: pt.lx, ly: pt.ly });
    }
    if (pinch && activePointers.size >= 2) {
      const m = getPinchMetrics();
      const nextZoom = pinch.startZoom * (m.dist / pinch.startDist);
      state.stagePanX += m.midX - pinch.lastMidX;
      state.stagePanY += m.midY - pinch.lastMidY;
      pinch.lastMidX = m.midX;
      pinch.lastMidY = m.midY;
      setStageZoom(nextZoom, m.midX, m.midY);
      return;
    }

    if (!state.drag || state.drag.pointerId !== ev.pointerId) return;
    const distPx = Math.hypot(pt.lx - state.drag.startLx, pt.ly - state.drag.startLy);
    if (distPx > 6) {
      state.drag.moved = true;
    }
    if (state.drag.targetPinId) {
      // Strictly ignore micro-jitter (< 6px) when tapping an existing pin so manual color/position stay intact.
      if (!state.drag.moved) return;
      const pin = state.pins.find(p => p.id === state.drag.targetPinId);
      if (pin) {
        if (!state.drag.snapshotTaken) {
          pushUndoSnapshot();
          state.drag.snapshotTaken = true;
        }
        pin.x = pt.nx;
        pin.y = pt.ny;
        const det = updateLoupe(pt.lx, pt.ly, pt.nx, pt.ny);
        if (det) {
          pin.colorId = det.id;
          pin.colorHex = det.hex;
        }
        renderStage();
        return;
      }
    }
    updateLoupe(pt.lx, pt.ly, pt.nx, pt.ny);
  });

  const finishDrag = ev => {
    activePointers.delete(ev.pointerId);
    if (pinch) {
      if (activePointers.size < 2) pinch = null;
      return;
    }
    if (!state.drag || state.drag.pointerId !== ev.pointerId) return;
    const drag = state.drag;
    state.drag = null;
    const pt = pointerToNormalized(ev);
    hideLoupe();

    if (drag.targetPinId) {
      if (drag.moved) {
        persistState();
        renderChecklist();
      }
      renderStage();
      renderPinList();
      if (!drag.moved) {
        const item = document.querySelector(`.pin-item[data-pin-id="${CSS.escape(drag.targetPinId)}"]`);
        item?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
      return;
    }

    pushUndoSnapshot();
    const det = detectColorAt(pt.nx, pt.ny);
    const id = 'pin-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    state.pins.push({
      id,
      num: state.pins.length + 1,
      x: pt.nx,
      y: pt.ny,
      colorId: det.id,
      colorHex: det.hex,
      note: '',
      removed: false,
      removedOrder: null,
      restored: false,
      removedAt: null,
      restoredAt: null
    });
    state.selectedPinId = id;
    state.openPalettePinId = null;
    persistState();
    renderAll();
    const colorName = t()['color_' + det.id] || det.id;
    showToast(`${t().pinAddedToast} #${state.pins.length} (${colorName})`);
  };

  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', ev => {
    activePointers.delete(ev.pointerId);
    if (activePointers.size < 2) pinch = null;
    state.drag = null;
    hideLoupe();
    renderStage();
  });

  canvas.addEventListener('wheel', ev => {
    if (!state.masterCanvas) return;
    if (!ev.ctrlKey && !ev.metaKey && state.stageZoom === 1) return;
    ev.preventDefault();
    const pt = pointerToNormalized(ev);
    const factor = ev.deltaY < 0 ? 1.25 : 0.8;
    setStageZoom(state.stageZoom * factor, pt.lx, pt.ly);
  }, { passive: false });

  // Drag & drop photo onto stage or empty state
  const onDrop = ev => {
    ev.preventDefault();
    document.getElementById('stageWrap')?.classList.remove('drag-over');
    const file = ev.dataTransfer?.files?.[0];
    if (file) handleImageFile(file);
  };
  for (const zone of [document.getElementById('emptyState'), document.getElementById('stageWrap')]) {
    zone.addEventListener('dragover', ev => { ev.preventDefault(); zone.classList.add('drag-over'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
    zone.addEventListener('drop', onDrop);
  }
}

// Camera modal (WebRTC with graceful fallback)
function stopCamera() {
  if (state.cameraStream) {
    for (const track of state.cameraStream.getTracks()) track.stop();
    state.cameraStream = null;
  }
  const video = document.getElementById('cameraVideo');
  if (video) video.srcObject = null;
}

async function openCameraDialog() {
  const dlg = document.getElementById('cameraDialog');
  const status = document.getElementById('cameraStatus');
  const video = document.getElementById('cameraVideo');
  const shutter = document.getElementById('btnShutter');
  status.hidden = true;
  shutter.disabled = true;
  if (!dlg.open) dlg.showModal();

  if (!navigator.mediaDevices?.getUserMedia) {
    status.textContent = t().cameraUnavailable;
    status.hidden = false;
    return;
  }
  try {
    stopCamera();
    state.cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: state.facingMode }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false
    });
    video.srcObject = state.cameraStream;
    await video.play().catch(() => {});
    shutter.disabled = false;
  } catch {
    status.textContent = t().cameraDenied;
    status.hidden = false;
  }
}

// Export card composer
async function refreshExportPreview() {
  if (!state.masterCanvas) return;
  const out = CardEngine.composeCardCanvas({
    masterCanvas: state.masterCanvas,
    pins: state.pins,
    title: document.getElementById('cardTitleInput').value.trim() || t().cardDefaultTitle,
    zoom: Number(document.getElementById('cardZoomSelect').value) || 3,
    layout: document.getElementById('cardLayoutSelect').value === 'reverse' ? 'reverse' : 'standard',
    t: t()
  });
  const blob = await CardEngine.canvasToBlob(out, 'image/png', 1);
  if (state.exportUrl) URL.revokeObjectURL(state.exportUrl);
  state.exportBlob = blob;
  if (blob) {
    state.exportUrl = URL.createObjectURL(blob);
    document.getElementById('exportPreviewImg').src = state.exportUrl;
  } else {
    document.getElementById('exportPreviewImg').src = out.toDataURL('image/png');
  }
}

function downloadExportBlob(toastMessage = null) {
  if (!state.exportUrl && !document.getElementById('exportPreviewImg').src) return;
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  const a = document.createElement('a');
  a.href = state.exportUrl || document.getElementById('exportPreviewImg').src;
  a.download = `pin-guide-${RELEASE}-${stamp}.png`;
  document.body.append(a);
  a.click();
  a.remove();
  showToast(toastMessage || t().downloadedToast);
}

async function openExportDialog() {
  if (!state.masterCanvas) return;
  document.getElementById('cardTitleInput').value = state.title || t().cardDefaultTitle;
  document.getElementById('cardLayoutSelect').value = state.mode === 'reassemble' ? 'reverse' : state.cardLayout;
  document.getElementById('cardZoomSelect').value = String(state.zoom);
  const dlg = document.getElementById('exportDialog');
  if (!dlg.open) dlg.showModal();
  await refreshExportPreview();
}

function wireControls() {
  document.getElementById('crashReload').onclick = () => {
    const bar = document.getElementById('crashBar');
    if (bar) bar.hidden = true;
    location.replace(location.href.split('#')[0]);
  };

  document.getElementById('language').addEventListener('change', ev => {
    const val = ev.target.value;
    if (val === 'auto') {
      try { localStorage.removeItem(LANG_KEY); } catch { /* ignore */ }
      applyLanguage(detectLanguage(navigator.languages, navigator.language), false);
    } else {
      applyLanguage(val, true);
    }
  });

  document.getElementById('help').onclick = () => {
    const dlg = document.getElementById('helpDialog');
    if (dlg && !dlg.open) dlg.showModal();
  };

  document.getElementById('tabMark').onclick = () => {
    state.mode = 'mark';
    renderAll();
  };
  document.getElementById('tabReassemble').onclick = () => {
    state.mode = 'reassemble';
    renderAll();
  };

  const resetConfirm = (btn, normalKey) => {
    if (!btn) return;
    clearTimeout(state.confirmTimers[btn.id]);
    delete state.confirmTimers[btn.id];
    btn.dataset.armed = '';
    btn.classList.remove('danger-confirm');
    btn.textContent = t()[normalKey];
  };

  const runWithConfirm = (btn, needsConfirm, confirmKey, normalKey, action) => {
    if (!needsConfirm) {
      resetConfirm(btn, normalKey);
      action();
      return;
    }
    if (btn.dataset.armed === '1') {
      resetConfirm(btn, normalKey);
      action();
      return;
    }
    btn.dataset.armed = '1';
    btn.classList.add('danger-confirm');
    btn.textContent = t()[confirmKey];
    showToast(t()[confirmKey]);
    clearTimeout(state.confirmTimers[btn.id]);
    state.confirmTimers[btn.id] = setTimeout(() => resetConfirm(btn, normalKey), 4000);
  };

  document.getElementById('btnCamera').onclick = () => {
    // On mobile touch devices, invoke native rear camera (<input capture="environment">) for full-res autofocus & flash.
    const isCoarseTouch = window.matchMedia?.('(pointer: coarse)').matches;
    if (isCoarseTouch) {
      document.getElementById('captureInput').click();
    } else {
      openCameraDialog();
    }
  };
  document.getElementById('btnCaptureFile').onclick = () => document.getElementById('fileInput').click();
  document.getElementById('btnLoadSample').onclick = loadSamplePanel;

  document.getElementById('btnZoomIn').onclick = () => setStageZoom(state.stageZoom + 0.5);
  document.getElementById('btnZoomOut').onclick = () => setStageZoom(state.stageZoom - 0.5);
  document.getElementById('btnZoomReset').onclick = () => setStageZoom(1);

  document.getElementById('fileInput').addEventListener('change', ev => {
    const file = ev.target.files?.[0];
    if (file) handleImageFile(file);
    ev.target.value = '';
  });
  document.getElementById('captureInput').addEventListener('change', ev => {
    const file = ev.target.files?.[0];
    if (file) handleImageFile(file);
    ev.target.value = '';
  });

  document.getElementById('btnReplacePhoto').onclick = () => {
    const btn = document.getElementById('btnReplacePhoto');
    runWithConfirm(btn, state.pins.length > 0, 'confirmReplacePhoto', 'replacePhoto', () => {
      document.getElementById('fileInput').click();
    });
  };

  document.getElementById('btnUndo').onclick = () => {
    if (!state.undoStack.length) return;
    state.pins = state.undoStack.pop();
    state.openPalettePinId = null;
    renumberPins();
    persistState();
    renderAll();
    showToast(t().undoneToast);
  };

  document.getElementById('btnClearPins').onclick = () => {
    if (!state.pins.length) return;
    const btn = document.getElementById('btnClearPins');
    runWithConfirm(btn, true, 'confirmClearPins', 'clearPins', () => {
      pushUndoSnapshot();
      state.pins = [];
      state.selectedPinId = null;
      state.openPalettePinId = null;
      persistState();
      renderAll();
      showToast(t().clearedToast);
    });
  };

  document.getElementById('btnExportCard').onclick = openExportDialog;
  document.getElementById('btnExportFromChecklist').onclick = openExportDialog;

  document.getElementById('btnPhaseRemove').onclick = () => {
    state.phase = 'remove';
    renderChecklist();
  };
  document.getElementById('btnPhaseRestore').onclick = () => {
    state.phase = 'restore';
    renderChecklist();
  };
  document.getElementById('btnResetChecklist').onclick = () => {
    if (!state.pins.length) return;
    const hasChecks = state.pins.some(p => p.removed || p.restored);
    const btn = document.getElementById('btnResetChecklist');
    runWithConfirm(btn, hasChecks, 'confirmResetChecklist', 'resetChecklist', () => {
      pushUndoSnapshot();
      for (const p of state.pins) {
        p.removed = false;
        p.removedOrder = null;
        p.restored = false;
        p.removedAt = null;
        p.restoredAt = null;
      }
      persistState();
      renderAll();
      showToast(t().checklistResetToast);
    });
  };

  // Camera modal
  document.getElementById('cameraDialog').addEventListener('close', stopCamera);
  document.getElementById('btnFlipCamera').onclick = () => {
    state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment';
    openCameraDialog();
  };
  document.getElementById('btnShutter').onclick = async () => {
    const video = document.getElementById('cameraVideo');
    if (!video.videoWidth) return;
    const canvas = await CardEngine.loadImageToCanvas(video);
    const blob = await CardEngine.canvasToBlob(canvas, 'image/jpeg', 0.9);
    stopCamera();
    document.getElementById('cameraDialog').close();
    setMasterCanvas(canvas, { blob, isSample: false, pins: [] });
    showToast(t().photoLoadedToast);
  };
  document.getElementById('btnCameraFallback').onclick = () => {
    stopCamera();
    document.getElementById('cameraDialog').close();
    document.getElementById('fileInput').click();
  };

  // Export modal
  document.getElementById('cardTitleInput').addEventListener('input', ev => {
    state.title = ev.target.value;
    persistState();
    refreshExportPreview();
  });
  document.getElementById('cardLayoutSelect').addEventListener('change', ev => {
    state.cardLayout = ev.target.value === 'reverse' ? 'reverse' : 'standard';
    persistState();
    refreshExportPreview();
  });
  document.getElementById('cardZoomSelect').addEventListener('change', ev => {
    const z = Number(ev.target.value);
    state.zoom = [2, 3, 4].includes(z) ? z : 3;
    persistState();
    refreshExportPreview();
  });
  document.getElementById('btnDownloadCard').onclick = downloadExportBlob;
  document.getElementById('btnShareCard').onclick = async () => {
    if (!state.exportBlob) {
      downloadExportBlob(t().shareFallbackToast);
      return;
    }
    const file = new File([state.exportBlob], `pin-guide-${RELEASE}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ title: state.title || t().cardDefaultTitle, files: [file] });
        showToast(t().sharedToast);
      } catch (err) {
        if (err?.name !== 'AbortError') downloadExportBlob(t().shareFallbackToast);
      }
      return;
    }
    downloadExportBlob(t().shareFallbackToast);
  };
  document.getElementById('btnCopyCard').onclick = async () => {
    if (!state.exportBlob || !navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
      downloadExportBlob(t().copyFallbackToast);
      return;
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': state.exportBlob })]);
      showToast(t().copiedToast);
    } catch {
      downloadExportBlob(t().copyFallbackToast);
    }
  };

  // Global keyboard shortcuts (?, Esc, Ctrl/Cmd+Z)
  document.addEventListener('keydown', ev => {
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (ev.key === '?' && !typing) {
      const dlg = document.getElementById('helpDialog');
      if (dlg && !dlg.open) dlg.showModal();
    } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && !typing && !ev.shiftKey) {
      if (state.undoStack.length) {
        ev.preventDefault();
        document.getElementById('btnUndo').click();
      }
    }
  });

  window.addEventListener('resize', () => {
    if (state.masterCanvas && state.mode === 'mark') renderStage();
  });
}

async function restoreWorkspace() {
  try {
    const saved = await PinStorage.load();
    if (!saved) return;
    state.title = saved.title || '';
    state.zoom = saved.zoom || 3;
    state.cardLayout = saved.cardLayout || 'standard';
    state.isSample = Boolean(saved.isSample);
    const source = saved.imageBlob || saved.imageDataUrl;
    if (source) {
      const canvas = await CardEngine.loadImageToCanvas(source);
      state.masterCanvas = canvas;
      state.imageBlob = saved.imageBlob || null;
      state.imageDataUrl = saved.imageDataUrl || null;
      state.pins = saved.pins || [];
      state.selectedPinId = state.pins[0]?.id || null;
      count = state.pins.length;
    }
  } catch { /* ignore corrupted storage */ }
}

async function init() {
  wireControls();
  wireCanvasInteractions();
  applyLanguage(resolveInitialLang(), false);
  await restoreWorkspace();
  renderAll();
}

init();
