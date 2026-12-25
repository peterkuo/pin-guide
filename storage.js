'use strict';

// Local-only persistence with schemaVersion. Primary: IndexedDB (stores image Blob + pin state).
// Safe fallback: browser key-value storage for pin metadata when IndexedDB is unavailable or blocked.
const DB_NAME = 'pin-guide-v1';
const DB_VERSION = 1;
const STORE_NAME = 'workspace';
const RECORD_KEY = 'current';
const META_KEY = 'pin-guide:state:v1';
const SCHEMA_VERSION = 1;

const PinStorage = (() => {
  let dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      try {
        if (typeof window === 'undefined' || !window.indexedDB) {
          return reject(new Error('IDB_UNAVAILABLE'));
        }
        const req = window.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IDB_OPEN_FAILED'));
        req.onblocked = () => reject(new Error('IDB_BLOCKED'));
      } catch (err) {
        reject(err);
      }
    });
    return dbPromise;
  }

  function safeSetLocal(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* quota or privacy mode */ }
  }

  function safeGetLocal(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  function safeRemoveLocal(key) {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  }

  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const pins = Array.isArray(raw.pins)
      ? raw.pins
          .filter(p => p && typeof p.id === 'string' && Number.isFinite(p.x) && Number.isFinite(p.y))
          .map((p, i) => ({
            id: p.id,
            num: Number.isInteger(p.num) && p.num > 0 ? p.num : i + 1,
            x: Math.max(0, Math.min(1, p.x)),
            y: Math.max(0, Math.min(1, p.y)),
            colorId: typeof p.colorId === 'string' ? p.colorId : 'gray',
            colorHex: typeof p.colorHex === 'string' ? p.colorHex : '#7d8480',
            note: typeof p.note === 'string' ? p.note.slice(0, 120) : '',
            removed: Boolean(p.removed),
            removedOrder: Number.isInteger(p.removedOrder) ? p.removedOrder : null,
            restored: Boolean(p.restored),
            removedAt: typeof p.removedAt === 'number' ? p.removedAt : null,
            restoredAt: typeof p.restoredAt === 'number' ? p.restoredAt : null
          }))
      : [];
    return {
      schemaVersion: SCHEMA_VERSION,
      title: typeof raw.title === 'string' ? raw.title.slice(0, 80) : '',
      zoom: [2, 3, 4].includes(raw.zoom) ? raw.zoom : 3,
      cardLayout: raw.cardLayout === 'reverse' ? 'reverse' : 'standard',
      isSample: Boolean(raw.isSample),
      imageWidth: Number.isFinite(raw.imageWidth) ? raw.imageWidth : 0,
      imageHeight: Number.isFinite(raw.imageHeight) ? raw.imageHeight : 0,
      imageBlob: raw.imageBlob instanceof Blob ? raw.imageBlob : null,
      imageDataUrl: typeof raw.imageDataUrl === 'string' && raw.imageDataUrl.startsWith('data:image/') ? raw.imageDataUrl : null,
      pins,
      updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now()
    };
  }

  async function save(payload) {
    const clean = {
      schemaVersion: SCHEMA_VERSION,
      title: payload.title || '',
      zoom: [2, 3, 4].includes(payload.zoom) ? payload.zoom : 3,
      cardLayout: payload.cardLayout === 'reverse' ? 'reverse' : 'standard',
      isSample: Boolean(payload.isSample),
      imageWidth: payload.imageWidth || 0,
      imageHeight: payload.imageHeight || 0,
      pins: payload.pins || [],
      updatedAt: Date.now()
    };
    safeSetLocal(META_KEY, clean);
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({
          ...clean,
          imageBlob: payload.imageBlob instanceof Blob ? payload.imageBlob : null,
          imageDataUrl: payload.imageBlob instanceof Blob ? null : (payload.imageDataUrl || null)
        }, RECORD_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('IDB_WRITE_FAILED'));
      });
      return { ok: true, engine: 'idb' };
    } catch {
      return { ok: true, engine: 'local' };
    }
  }

  async function load() {
    try {
      const db = await openDb();
      const record = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error || new Error('IDB_READ_FAILED'));
      });
      if (record) return sanitizeState(record);
    } catch { /* fall back to key-value storage */ }
    return sanitizeState(safeGetLocal(META_KEY));
  }

  async function clear() {
    safeRemoveLocal(META_KEY);
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(RECORD_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch { /* ignore */ }
  }

  return { save, load, clear, safeGetLocal, safeSetLocal };
})();
