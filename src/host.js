/**
 * SLAYwrapped — Lumiverse Host Adapter
 *
 * Replaces SillyTavern's host.js so the rest of SLAYwrapped (count.js, slides.js,
 * joker.js, data.js, lang.js, index.js) runs natively inside Lumiverse.
 */

let spindleCtx = null;
let unsubBackend = null;
let reqSeq = 0;
const pending = new Map();

let cachedSettings = {};
let cachedCards = [];
let saveTimer = null;
let openCallback = null;

/**
 * Send an RPC request to src/backend.ts and await its correlated response.
 */
function rpc(type, payload = {}) {
  if (!spindleCtx) {
    return Promise.reject(new Error('Lumiverse Spindle context is not initialized'));
  }
  const reqId = `swr_${Date.now()}_${++reqSeq}`;
  return new Promise((resolve, reject) => {
    pending.set(reqId, { resolve, reject });
    spindleCtx.sendToBackend({ type, reqId, ...payload });
  });
}

/**
 * Resolve either a full ImageDTO.url (e.g. "/api/v1/images/...") or a raw imageId.
 */
function resolveImageUrl(val) {
  if (!val) return '';
  const s = String(val).trim();
  if (!s) return '';
  if (s.startsWith('/') || s.startsWith('http://') || s.startsWith('https://')) {
    return s.replace(/'/g, '%27');
  }
  return `/api/v1/images/${encodeURIComponent(s).replace(/'/g, '%27')}`;
}

/**
 * Bind Lumiverse's SpindleFrontendContext before mounting SLAYwrapped.
 */
export async function bindLumiverseContext(ctx) {
  spindleCtx = ctx;
  unsubBackend?.();
  unsubBackend = ctx.onBackendMessage((msg) => {
    if (!msg || msg.type !== 'swr_res' || !msg.reqId) return;
    const entry = pending.get(msg.reqId);
    if (!entry) return;
    pending.delete(msg.reqId);
    if (msg.ok) entry.resolve(msg.data);
    else entry.reject(new Error(msg.error || 'Backend request failed'));
  });

  try {
    const init = await rpc('swr_init');
    if (init?.settings && typeof init.settings === 'object') {
      Object.assign(cachedSettings, init.settings);
    }
    if (Array.isArray(init?.cards)) {
      cachedCards = init.cards;
    }
  } catch (err) {
    console.warn('[SLAYwrapped] Initial load warning:', err);
  }
}

/**
 * Open the SLAYwrapped modal programmatically (used by the Lumiverse Drawer Tab).
 */
export function openWrapped() {
  openCallback?.();
}

/**
 * Cleanup listeners and pending requests on extension teardown.
 */
export function unbindLumiverseContext() {
  clearTimeout(saveTimer);
  unsubBackend?.();
  unsubBackend = null;
  for (const [, entry] of pending) {
    entry.reject(new Error('Extension unloaded'));
  }
  pending.clear();
  spindleCtx = null;
}

export const HOST = {
  name: 'Lumiverse',
  place: ['в Lumiverse', 'in Lumiverse'],

  // Settings persisted via spindle.userStorage (operator-safe per user)
  settings: () => cachedSettings,
  save: () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      rpc('swr_save_settings', { settings: cachedSettings }).catch((e) =>
        console.warn('[SLAYwrapped] Failed to save settings:', e),
      );
    }, 350);
  },

  // Cache persisted per user via spindle.userStorage
  cache: {
    get: (k) => rpc('swr_cache_get', { key: k }).catch(() => null),
    set: (k, v) => rpc('swr_cache_set', { key: k, value: v }).catch(() => {}),
    del: (k) => rpc('swr_cache_del', { key: k }).catch(() => {}),
  },

  // Exact full-resolution Lumiverse image URLs
  face: resolveImageUrl,
  personaFace: resolveImageUrl,

  // List & fetch chats through the operator-scoped backend
  source: async (year, onList) => {
    const res = await rpc('swr_list_chats', { year });
    const entries = Array.isArray(res?.entries) ? res.entries : [];
    const total = Math.max(1, Number(res?.totalChars) || entries.length);
    onList?.(total, total);

    return entries.map((f) => ({
      id: f.id,
      dir: f.dir,
      avatar: f.avatar,
      card: f.card,
      old: f.old ? { last: new Date(f.old.lastMs), items: f.old.items } : null,
      get: async () => ({
        json: () => rpc('swr_get_chat', { chatId: f.id, card: f.card, updatedMs: f.updatedMs, year }),
      }),
    }));
  },

  // Token counting via Lumiverse's native tokenizer
  tokens: (text) => rpc('swr_count_tokens', { text }),

  // Character cards for the Helper Bot selector
  cards: () => cachedCards.map((c) => ({ key: c.key, name: c.name })),

  // Host (Joker) generation via Lumiverse's active connection profile
  generate: (prompt, limit) => rpc('swr_generate', { prompt, limit }),
  stop: () => {
    rpc('swr_abort_generate').catch(() => {});
  },
  amountGen: () => 0,

  lang: null,
  onLang: null,
  saveFile: null,
  onOpen: (fn) => {
    openCallback = fn;
  },
  noFab: false,
  noSwipes: false,
};
