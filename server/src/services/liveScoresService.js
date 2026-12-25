const DEFAULT_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes (keeps daily usage <= 96 hits/day)
const DEFAULT_MANUAL_REFRESH_COOLDOWN_MS = 60 * 1000; // 60 seconds minimum between manual refreshes
const UPSTREAM_TIMEOUT_MS = 8_000;
const CRICKET_API_URL = 'https://api.cricapi.com/v1/currentMatches';

/**
 * Normalizes a raw CricketData.org match entry into the clean contract shape.
 */
export function normalizeMatch(raw) {
  const teams = Array.isArray(raw?.teams)
    ? raw.teams.map((t) => String(t))
    : [];

  const score = Array.isArray(raw?.score)
    ? raw.score.map((s) => ({
        inning: String(s?.inning ?? ''),
        r: Number(s?.r ?? 0),
        w: Number(s?.w ?? 0),
        o: Number(s?.o ?? 0),
      }))
    : [];

  return {
    id: String(raw?.id ?? ''),
    name: String(raw?.name ?? ''),
    status: String(raw?.status ?? ''),
    teams,
    score,
  };
}

/**
 * Filters matches where `teams` includes "India" (case-insensitive).
 * Falls back to all matches when no India match is present.
 */
export function filterAndHighlightMatches(rawMatches = []) {
  const normalized = (Array.isArray(rawMatches) ? rawMatches : [])
    .filter((m) => m && typeof m === 'object')
    .map(normalizeMatch);

  const indiaMatches = normalized.filter((m) =>
    m.teams.some((t) => t.toLowerCase().includes('india'))
  );

  if (indiaMatches.length > 0) {
    return {
      matches: indiaMatches,
      highlightedTeam: 'India',
      totalUpstreamMatches: normalized.length,
    };
  }

  return {
    matches: normalized,
    highlightedTeam: null,
    totalUpstreamMatches: normalized.length,
  };
}

/**
 * Stateful in-memory cached CricketData.org client + SSE broadcaster.
 * Designed so all browser tabs and SSE subscribers share one upstream call per TTL window.
 */
export function createLiveScoresService(options = {}) {
  const getApiKey = () =>
    options.apiKey !== undefined ? options.apiKey : process.env.CRICKET_API_KEY || '';
  const getCacheTtlMs = () => {
    if (options.cacheTtlMs !== undefined) return options.cacheTtlMs;
    const parsed = Number(process.env.CACHE_TTL_MS);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_CACHE_TTL_MS;
  };
  const manualCooldownMs =
    options.manualRefreshCooldownMs ?? DEFAULT_MANUAL_REFRESH_COOLDOWN_MS;
  const fetchFn = options.fetchFn || globalThis.fetch;
  const nowFn = options.nowFn || (() => Date.now());

  let cache = null; // { matches, highlightedTeam, totalUpstreamMatches, cachedAt, cachedAtMs, hitsToday, hitsLimit }
  let inFlightPromise = null;
  let lastManualRefreshMs = 0;
  let upstreamCalls = 0;
  let refreshTimer = null;
  const sseClients = new Set();

  function buildPayload(overrides = {}) {
    const ttl = getCacheTtlMs();
    if (!cache) {
      return {
        matches: [],
        highlightedTeam: null,
        totalUpstreamMatches: 0,
        stale: true,
        cachedAt: null,
        cacheTtlMs: ttl,
        nextRefreshAt: null,
        upstreamCalls,
        configured: Boolean(getApiKey() && getApiKey() !== 'your_key_here'),
        ...overrides,
      };
    }

    const nextRefreshAt = new Date(cache.cachedAtMs + ttl).toISOString();
    return {
      matches: cache.matches,
      highlightedTeam: cache.highlightedTeam,
      totalUpstreamMatches: cache.totalUpstreamMatches,
      stale: false,
      cachedAt: cache.cachedAt,
      cacheTtlMs: ttl,
      nextRefreshAt,
      upstreamCalls,
      quota:
        cache.hitsLimit !== null
          ? { hitsToday: cache.hitsToday, hitsLimit: cache.hitsLimit }
          : null,
      configured: true,
      ...overrides,
    };
  }

  function broadcast(payload) {
    if (sseClients.size === 0) return;
    const serialized = `event: scores\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of sseClients) {
      try {
        res.write(serialized);
      } catch {
        sseClients.delete(res);
      }
    }
  }

  async function fetchUpstream() {
    const apiKey = getApiKey();
    if (!apiKey || apiKey === 'your_key_here') {
      const err = new Error('CRICKET_API_KEY is not configured');
      err.code = 'MISSING_API_KEY';
      throw err;
    }

    upstreamCalls += 1;
    const url = `${CRICKET_API_URL}?apikey=${encodeURIComponent(apiKey)}&offset=0`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

    let res;
    try {
      res = await fetchFn(url, { signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      const err = new Error(`Upstream API returned HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }

    const json = await res.json();

    // CricketData.org reports errors and daily limit exhaustion inside JSON status/reason
    if (json?.status === 'failure') {
      const err = new Error(json?.reason || 'Upstream API reported failure');
      err.code = 'UPSTREAM_FAILURE';
      throw err;
    }

    const hitsToday = Number.isFinite(Number(json?.info?.hitsToday))
      ? Number(json.info.hitsToday)
      : null;
    const hitsLimit = Number.isFinite(Number(json?.info?.hitsLimit))
      ? Number(json.info.hitsLimit)
      : null;

    if (hitsToday !== null && hitsLimit !== null && hitsToday >= hitsLimit && !Array.isArray(json?.data)) {
      const err = new Error('Daily CricketData.org API quota reached');
      err.code = 'QUOTA_EXCEEDED';
      throw err;
    }

    const filtered = filterAndHighlightMatches(json?.data);
    const nowMs = nowFn();

    cache = {
      ...filtered,
      cachedAtMs: nowMs,
      cachedAt: new Date(nowMs).toISOString(),
      hitsToday,
      hitsLimit,
    };

    const payload = buildPayload({ stale: false });
    broadcast(payload);
    return payload;
  }

  /**
   * Returns cached live scores, fetching upstream only when cache is expired
   * or when a guarded manual refresh is allowed.
   * Multiple concurrent callers share a single in-flight upstream promise.
   */
  async function getLiveScores({ refresh = false } = {}) {
    const nowMs = nowFn();
    const ttl = getCacheTtlMs();
    const isFresh = cache && nowMs - cache.cachedAtMs < ttl;

    if (isFresh && !refresh) {
      return buildPayload({ stale: false, cacheHit: true });
    }

    if (refresh && cache && nowMs - lastManualRefreshMs < manualCooldownMs) {
      const retryAfterSec = Math.ceil(
        (manualCooldownMs - (nowMs - lastManualRefreshMs)) / 1000
      );
      return buildPayload({
        stale: false,
        cacheHit: true,
        refreshThrottled: true,
        retryAfterSec,
      });
    }

    if (inFlightPromise) {
      return inFlightPromise;
    }

    if (refresh) {
      lastManualRefreshMs = nowMs;
    }

    inFlightPromise = fetchUpstream()
      .then((payload) => ({ ...payload, cacheHit: false }))
      .catch((err) => {
        const stalePayload = buildPayload({
          stale: true,
          cacheHit: Boolean(cache),
          error: err?.message || 'Upstream live scores unavailable',
        });
        // Notify SSE listeners of stale status if we already had cached data
        if (cache) broadcast(stalePayload);
        return stalePayload;
      })
      .finally(() => {
        inFlightPromise = null;
      });

    return inFlightPromise;
  }

  function ensureBackgroundRefresh() {
    if (refreshTimer || sseClients.size === 0) return;
    const ttl = getCacheTtlMs();
    refreshTimer = setInterval(() => {
      if (sseClients.size === 0) {
        clearInterval(refreshTimer);
        refreshTimer = null;
        return;
      }
      getLiveScores({ refresh: false }).catch(() => {});
    }, ttl);
    refreshTimer.unref?.();
  }

  function subscribeSSE(res) {
    sseClients.add(res);
    ensureBackgroundRefresh();
    return () => {
      sseClients.delete(res);
      if (sseClients.size === 0 && refreshTimer) {
        clearInterval(refreshTimer);
        refreshTimer = null;
      }
    };
  }

  function getStats() {
    return {
      upstreamCalls,
      hasCache: Boolean(cache),
      cachedAt: cache?.cachedAt || null,
      sseClients: sseClients.size,
      cacheTtlMs: getCacheTtlMs(),
    };
  }

  function reset() {
    cache = null;
    inFlightPromise = null;
    lastManualRefreshMs = 0;
    upstreamCalls = 0;
    if (refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }
    sseClients.clear();
  }

  return {
    getLiveScores,
    subscribeSSE,
    getStats,
    reset,
  };
}

export const liveScoresService = createLiveScoresService();
