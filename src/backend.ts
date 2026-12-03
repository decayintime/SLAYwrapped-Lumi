/**
 * SLAYwrapped — Lumiverse Spindle Backend
 *
 * Bridges Lumiverse's backend Spindle APIs to the SLAYwrapped frontend.
 * All user-owned API calls explicitly forward `userId` and reply using
 * `frontendSessionId` so the extension works identically on both
 * user-scoped and operator-scoped Lumiverse installations.
 */

declare const spindle: any;

interface ConnectionInfo {
  id: string;
  name?: string;
  provider?: string;
  model?: string;
}

interface CharacterInfo {
  id: string;
  name: string;
  image_id: string | null;
}

interface PersonaInfo {
  id: string;
  name: string;
  image_id: string | null;
}

// Track active Joker generation controllers per user+session so Cancel works cleanly.
const activeGenerations = new Map<string, AbortController>();

/**
 * Simple concurrency pool helper.
 */
async function pool<T>(items: T[], concurrency: number, fn: (item: T) => Promise<void>) {
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      await fn(items[i]);
    }
  });
  await Promise.all(workers);
}

/**
 * Normalize unix seconds, unix milliseconds, or ISO strings into epoch milliseconds.
 */
function toMs(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value < 1e12 ? value * 1000 : value;
  }
  if (typeof value === 'string') {
    const s = value.trim();
    if (!s) return null;
    if (/^\d+$/.test(s)) {
      const n = Number(s);
      return n < 1e12 ? n * 1000 : n;
    }
    const parsed = Date.parse(s);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

/**
 * Paginate through any Lumiverse list({ limit, offset, userId? }) endpoint.
 */
async function listAll<T>(
  fn: (opts: Record<string, unknown>) => Promise<{ data?: T[]; total?: number }>,
  baseOpts: Record<string, unknown>,
): Promise<T[]> {
  const out: T[] = [];
  const limit = 200;
  let offset = 0;

  while (true) {
    const res = await fn({ ...baseOpts, limit, offset });
    const batch = Array.isArray(res?.data) ? res.data : [];
    out.push(...batch);
    const total = typeof res?.total === 'number' ? res.total : out.length;
    if (batch.length < limit || out.length >= total) break;
    offset += limit;
  }
  return out;
}

/**
 * Format provider + model (or connection profile name) the way Lumiverse displays it.
 */
function formatModelDisplay(
  providerRaw: string,
  modelRaw: string,
  connNameRaw: string,
  conn?: ConnectionInfo,
): string | null {
  const provider = providerRaw || String(conn?.provider || '').trim();
  const model = modelRaw || String(conn?.model || '').trim();
  const profileName = connNameRaw || String(conn?.name || '').trim();

  if (provider && model) {
    const prefixRe = new RegExp(`^${provider.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*/\\s*`, 'i');
    const cleanModel = model.replace(prefixRe, '');
    return `${provider} / ${cleanModel}`;
  }
  if (profileName) return profileName;
  if (model) return model;
  return null;
}

/**
 * Extract model info directly from message.extra / message.metadata (fast path).
 */
function resolveModelFromMessage(
  msg: Record<string, any>,
  connMap: Map<string, ConnectionInfo>,
): string | null {
  const extra = (msg.extra && typeof msg.extra === 'object') ? msg.extra : {};
  const meta = (msg.metadata && typeof msg.metadata === 'object') ? msg.metadata : {};
  const swipeId = typeof msg.swipe_id === 'number' && msg.swipe_id >= 0 ? msg.swipe_id : 0;

  const swipeInfoRaw = Array.isArray(extra.swipe_info) ? extra.swipe_info[swipeId] : null;
  const swipeInfo = (swipeInfoRaw && typeof swipeInfoRaw === 'object')
    ? (swipeInfoRaw.extra && typeof swipeInfoRaw.extra === 'object' ? swipeInfoRaw.extra : swipeInfoRaw)
    : {};
  const genSwipe = Array.isArray(extra.generationBySwipe) && extra.generationBySwipe[swipeId]
    ? extra.generationBySwipe[swipeId]
    : {};

  const modelRaw = String(
    extra.modelBySwipe?.[swipeId] ??
    genSwipe.model ??
    swipeInfo.model ??
    extra.model ??
    meta.model ??
    msg.model ??
    '',
  ).trim();

  const providerRaw = String(
    extra.providerBySwipe?.[swipeId] ??
    genSwipe.provider ??
    swipeInfo.provider ??
    extra.provider ??
    meta.provider ??
    msg.provider ??
    '',
  ).trim();

  const connId = String(
    extra.connectionIdBySwipe?.[swipeId] ??
    genSwipe.connection_id ??
    genSwipe.connectionId ??
    swipeInfo.connection_id ??
    extra.connection_id ??
    extra.connectionId ??
    meta.connection_id ??
    '',
  ).trim();

  const connNameRaw = String(
    extra.connectionNameBySwipe?.[swipeId] ??
    genSwipe.connection_name ??
    genSwipe.connectionName ??
    swipeInfo.connection_name ??
    extra.connection_name ??
    extra.connectionName ??
    extra.profile_name ??
    '',
  ).trim();

  const conn = connId ? connMap.get(connId) : undefined;
  return formatModelDisplay(providerRaw, modelRaw, connNameRaw, conn);
}

/**
 * Extract model info from Lumiverse's Saved Prompt Breakdown for native messages.
 */
async function resolveModelFromBreakdown(
  messageId: string,
  connMap: Map<string, ConnectionInfo>,
  userId?: string,
): Promise<string | null> {
  if (!messageId || typeof spindle.generate?.getBreakdown !== 'function') return null;
  try {
    const bd = await spindle.generate.getBreakdown(messageId, userId);
    if (!bd || typeof bd !== 'object') return null;

    const providerRaw = String(
      bd.provider ??
      bd.meta?.provider ??
      bd.generation?.provider ??
      '',
    ).trim();

    const modelRaw = String(
      bd.model ??
      bd.meta?.model ??
      bd.generation?.model ??
      '',
    ).trim();

    const connId = String(
      bd.connection_id ??
      bd.connectionId ??
      bd.meta?.connection_id ??
      bd.meta?.connectionId ??
      bd.generation?.connection_id ??
      '',
    ).trim();

    const connNameRaw = String(
      bd.connection_name ??
      bd.connectionName ??
      bd.profile_name ??
      bd.profileName ??
      bd.meta?.connection_name ??
      bd.meta?.connectionName ??
      '',
    ).trim();

    const conn = connId ? connMap.get(connId) : undefined;
    return formatModelDisplay(providerRaw, modelRaw, connNameRaw, conn);
  } catch {
    return null;
  }
}

/**
 * Fetch the user's connection profiles safely.
 */
async function loadConnections(userId?: string): Promise<Map<string, ConnectionInfo>> {
  const map = new Map<string, ConnectionInfo>();
  try {
    const list = await spindle.connections.list(userId);
    if (Array.isArray(list)) {
      for (const c of list) {
        if (c?.id) map.set(String(c.id), c);
      }
    }
  } catch (err) {
    spindle.log?.warn?.('[SLAYwrapped] Could not list connections:', err);
  }
  return map;
}

/**
 * Resolve full-resolution ImageDTO.url for a set of image IDs via spindle.images.get.
 */
async function resolveFullImageUrls(
  imageIds: Iterable<string>,
  userId?: string,
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const unique = [...new Set([...imageIds].filter(Boolean))];
  if (!unique.length || typeof spindle.images?.get !== 'function') return map;

  const opts = { specificity: 'full', ...(userId ? { userId } : {}) };
  await pool(unique, 12, async (id) => {
    try {
      const dto = await spindle.images.get(id, opts);
      if (dto?.url) map.set(id, String(dto.url));
    } catch {
      // Fallback to /api/v1/images/:id on frontend
    }
  });
  return map;
}

/**
 * Convert a Lumiverse ChatMessage into the SillyTavern-compatible shape expected by count.js.
 */
function mapMessage(
  msg: Record<string, any>,
  charName: string,
  charMap: Map<string, CharacterInfo>,
  personaById: Map<string, PersonaInfo>,
  personaByName: Map<string, PersonaInfo>,
  imageUrls: Map<string, string>,
  connMap: Map<string, ConnectionInfo>,
  fallbackMs: number | null,
) {
  const role = String(msg.role || '').toLowerCase();
  if (role === 'system') return null;

  const isUser = role === 'user';
  const extra = (msg.extra && typeof msg.extra === 'object') ? msg.extra : {};
  const swipeId = typeof msg.swipe_id === 'number' && msg.swipe_id >= 0 ? msg.swipe_id : 0;
  const swipes = Array.isArray(msg.swipes) ? msg.swipes : null;
  const mes = typeof msg.content === 'string'
    ? msg.content
    : (swipes && typeof swipes[swipeId] === 'string' ? swipes[swipeId] : '');

  const sendDate =
    toMs(Array.isArray(msg.swipe_dates) ? msg.swipe_dates[swipeId] : null) ??
    toMs(msg.created_at) ??
    toMs(msg.timestamp) ??
    toMs(extra.send_date) ??
    fallbackMs;

  if (!sendDate || !mes.trim()) return null;

  let name = typeof msg.name === 'string' ? msg.name.trim() : '';
  let forceAvatar = '';
  let originalAvatar = '';

  if (isUser) {
    const pId = extra.persona_id ?? extra.personaId ?? msg.persona_id;
    const persona =
      (pId && personaById.get(String(pId))) ||
      (name && personaByName.get(name.toLowerCase())) ||
      null;
    if (!name && persona?.name) name = persona.name;
    if (persona?.image_id) {
      const fullUrl = imageUrls.get(persona.image_id) || persona.image_id;
      forceAvatar = `User Avatars/${fullUrl}`;
    }
  } else {
    const msgCharId = extra.character_id ?? extra.characterId ?? msg.character_id;
    const msgChar = msgCharId ? charMap.get(String(msgCharId)) : null;
    if (msgChar) {
      if (!name) name = msgChar.name;
      if (msgChar.image_id) {
        originalAvatar = imageUrls.get(msgChar.image_id) || msgChar.image_id;
      }
    } else if (!name) {
      name = charName;
    }
  }

  const model = isUser ? null : resolveModelFromMessage(msg, connMap);
  const reasoning = typeof extra.reasoning === 'string'
    ? extra.reasoning
    : (typeof extra.thinking === 'string' ? extra.thinking : undefined);

  return {
    _id: msg.id ? String(msg.id) : '',
    mes,
    is_user: isUser,
    send_date: sendDate,
    name: name || (isUser ? 'User' : charName),
    force_avatar: forceAvatar || undefined,
    original_avatar: originalAvatar || undefined,
    swipes: swipes ? swipes.map((_: unknown, i: number) => (i === swipeId ? mes : '')) : [mes],
    extra: {
      ...(extra.type ? { type: extra.type } : {}),
      ...(reasoning ? { reasoning } : {}),
      ...(model ? { model } : {}),
    },
  };
}

/**
 * Helper to reply strictly to the requesting user + browser tab/session.
 */
function replyTo(
  payload: Record<string, unknown>,
  userId?: string,
  frontendSessionId?: string,
) {
  const opts = frontendSessionId ? { frontendSessionId } : undefined;
  spindle.sendToFrontend(payload, userId, opts);
}

interface CountSessionCache {
  charMap: Map<string, CharacterInfo>;
  personaById: Map<string, PersonaInfo>;
  personaByName: Map<string, PersonaInfo>;
  imageUrls: Map<string, string>;
  connMap: Map<string, ConnectionInfo>;
  expiresAt: number;
}
const sessionCaches = new Map<string, CountSessionCache>();

async function getSessionCache(userId?: string): Promise<CountSessionCache> {
  const key = userId || '__default__';
  const existing = sessionCaches.get(key);
  if (existing && existing.expiresAt > Date.now()) return existing;

  const uOpt = userId ? { userId } : {};
  const [chars, personas, connMap] = await Promise.all([
    listAll<CharacterInfo>((o) => spindle.characters.list(o), uOpt),
    listAll<PersonaInfo>((o) => spindle.personas.list(o), uOpt).catch(() => []),
    loadConnections(userId),
  ]);

  const charMap = new Map<string, CharacterInfo>();
  const allImageIds: string[] = [];
  for (const c of chars) {
    charMap.set(String(c.id), c);
    if (c.image_id) allImageIds.push(c.image_id);
  }

  const personaById = new Map<string, PersonaInfo>();
  const personaByName = new Map<string, PersonaInfo>();
  for (const p of personas) {
    personaById.set(String(p.id), p);
    if (p.name) personaByName.set(p.name.trim().toLowerCase(), p);
    if (p.image_id) allImageIds.push(p.image_id);
  }

  const imageUrls = await resolveFullImageUrls(allImageIds, userId);

  const cache: CountSessionCache = {
    charMap,
    personaById,
    personaByName,
    imageUrls,
    connMap,
    expiresAt: Date.now() + 5 * 60 * 1000,
  };
  sessionCaches.set(key, cache);
  return cache;
}

// Register frontend message handler
spindle.onFrontendMessage(async (payload: any, userId?: string, frontendSessionId?: string) => {
  if (!payload || typeof payload !== 'object' || !payload.type) return;
  const reqId = payload.reqId;
  const uOpt = userId ? { userId } : {};
  const genKey = `${userId || 'local'}:${frontendSessionId || 'tab'}`;

  const ok = (data: unknown) => replyTo({ type: 'swr_res', reqId, ok: true, data }, userId, frontendSessionId);
  const fail = (err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    spindle.log?.error?.(`[SLAYwrapped] ${payload.type} failed:`, err);
    replyTo({ type: 'swr_res', reqId, ok: false, error: message }, userId, frontendSessionId);
  };

  try {
    switch (payload.type) {
      case 'swr_init': {
        const [chars, settings] = await Promise.all([
          listAll<CharacterInfo>((o) => spindle.characters.list(o), uOpt),
          spindle.userStorage.getJson('settings.json', { fallback: {}, ...uOpt }).catch(() => ({})),
        ]);
        const cards = chars.map((c) => ({
          key: String(c.id),
          name: c.name || String(c.id),
          imageId: c.image_id || null,
        }));
        ok({ cards, settings: settings || {} });
        break;
      }

      case 'swr_save_settings': {
        await spindle.userStorage.setJson('settings.json', payload.settings || {}, { ...uOpt });
        ok(true);
        break;
      }

      case 'swr_cache_get': {
        const key = String(payload.key || '').replace(/[^\w.-]/g, '_');
        const data = await spindle.userStorage.getJson(`cache/${key}.json`, { fallback: null, ...uOpt }).catch(() => null);
        ok(data);
        break;
      }

      case 'swr_cache_set': {
        const key = String(payload.key || '').replace(/[^\w.-]/g, '_');
        await spindle.userStorage.setJson(`cache/${key}.json`, payload.value ?? null, { ...uOpt });
        ok(true);
        break;
      }

      case 'swr_cache_del': {
        const key = String(payload.key || '').replace(/[^\w.-]/g, '_');
        await spindle.userStorage.delete(`cache/${key}.json`, userId).catch(() => {});
        ok(true);
        break;
      }

      case 'swr_list_chats': {
        const year = Number(payload.year) || new Date().getFullYear();
        sessionCaches.delete(userId || '__default__');
        const cache = await getSessionCache(userId);
        const chats = await listAll<any>((o) => spindle.chats.list(o), uOpt);

        const entries = chats.map((chat) => {
          const charId = String(chat.character_id || '');
          const ch = cache.charMap.get(charId);
          const updatedMs = toMs(chat.updated_at) ?? toMs(chat.created_at);
          const isOld = updatedMs !== null && new Date(updatedMs).getFullYear() < year;
          const avatarUrl = ch?.image_id ? (cache.imageUrls.get(ch.image_id) || ch.image_id) : null;

          return {
            id: String(chat.id),
            dir: charId || `chat:${chat.id}`,
            avatar: avatarUrl,
            card: ch?.name || chat.name || 'Unknown',
            updatedMs,
            old: isOld ? { lastMs: updatedMs, items: Number(chat.message_count) || 0 } : null,
          };
        });

        ok({ entries, totalChars: cache.charMap.size });
        break;
      }

      case 'swr_get_chat': {
        const chatId = String(payload.chatId || '');
        const charName = String(payload.card || 'Character');
        const fallbackMs = typeof payload.updatedMs === 'number' ? payload.updatedMs : null;
        const targetYear = Number(payload.year) || new Date().getFullYear();
        const cache = await getSessionCache(userId);

        let rawMessages: any[] = [];
        try {
          rawMessages = await spindle.chat.getMessages(chatId, {
            light: true,
            includeExtra: true,
          });
        } catch {
          rawMessages = await spindle.chat.getMessages(chatId);
        }

        const mapped: any[] = [];
        for (const msg of Array.isArray(rawMessages) ? rawMessages : []) {
          const item = mapMessage(
            msg,
            charName,
            cache.charMap,
            cache.personaById,
            cache.personaByName,
            cache.imageUrls,
            cache.connMap,
            fallbackMs,
          );
          if (item) mapped.push(item);
        }

        // For native Lumiverse assistant replies in the target year that didn't have
        // model info in message.extra, look up their Saved Prompt Breakdowns.
        const needBreakdown = mapped.filter(
          (m) =>
            !m.is_user &&
            !m.extra?.model &&
            m._id &&
            new Date(m.send_date).getFullYear() === targetYear,
        );

        if (needBreakdown.length) {
          await pool(needBreakdown, 12, async (m) => {
            const label = await resolveModelFromBreakdown(m._id, cache.connMap, userId);
            if (label) {
              m.extra = { ...(m.extra || {}), model: label };
            }
          });
        }

        // Strip temporary _id before sending to frontend
        for (const m of mapped) delete m._id;

        ok(mapped);
        break;
      }

      case 'swr_count_tokens': {
        const text = String(payload.text || '');
        const res = await spindle.tokens.countText(text, {
          modelSource: 'main',
          ...uOpt,
        });
        ok(Number(res?.total_tokens) || 0);
        break;
      }

      case 'swr_generate': {
        const prompt = String(payload.prompt || '');
        const limit = Number(payload.limit) || 8000;

        activeGenerations.get(genKey)?.abort();
        const controller = new AbortController();
        activeGenerations.set(genKey, controller);

        try {
          const result = await spindle.generate.quiet({
            messages: [{ role: 'user', content: prompt }],
            parameters: { max_tokens: limit },
            signal: controller.signal,
            ...uOpt,
          });
          ok(String(result?.content || ''));
        } finally {
          if (activeGenerations.get(genKey) === controller) {
            activeGenerations.delete(genKey);
          }
        }
        break;
      }

      case 'swr_abort_generate': {
        const controller = activeGenerations.get(genKey);
        if (controller) {
          controller.abort();
          activeGenerations.delete(genKey);
        }
        ok(true);
        break;
      }

      default:
        break;
    }
  } catch (err) {
    fail(err);
  }
});
