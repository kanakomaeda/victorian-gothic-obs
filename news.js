(() => {
  'use strict';
  const params = new URLSearchParams(window.location.search);
  const ticker = document.getElementById('tickerTrack');
  const tickerOverride = params.get('ticker');
  // Only a non-empty custom value or the explicit "off" value overrides RSS.
  // An empty ?ticker= is treated like no override, so the default news feed loads.
  if (!ticker || tickerOverride === 'off' ||
      (tickerOverride !== null && tickerOverride !== '')) return;

  // Public RSS feeds are converted to JSON by rss2json.com because browser
  // pages cannot reliably read third-party RSS XML directly across origins.
  const feeds = [
    { label: 'IGN GAMING', url: 'https://feeds.feedburner.com/ign/games-all' },
    { label: 'THE VERGE TECH', url: 'https://www.theverge.com/rss/tech/index.xml' }
  ];
  const validSources = new Set(feeds.map(feed => feed.label));
  const cacheKey = 'victorian-gothic-news-cache-v1';
  const boundedNumber = (name, fallback, min, max) => {
    const raw = params.get(name);
    if (raw === null || raw.trim() === '') return fallback;
    const value = Number(raw);
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  };
  const refreshMinutes = boundedNumber('newsRefreshMinutes', 5, 1, 60);
  const maxItems = 12;
  const requestTimeoutMs = 12000;
  let refreshInProgress = false;
  const tickerSpeedSeconds = boundedNumber('tickerSpeedSeconds', 34, 10, 180);

  const readCache = () => {
    try {
      const value = JSON.parse(window.localStorage.getItem(cacheKey) || '[]');
      return Array.isArray(value) ? value.filter(item =>
        item && typeof item.title === 'string' && typeof item.source === 'string' &&
        validSources.has(item.source)
      ).slice(0, maxItems).map(item => ({ title: cleanTitle(item.title), source: item.source }))
        .filter(item => item.title) : [];
    } catch (_) { return []; }
  };
  const writeCache = items => {
    try { window.localStorage.setItem(cacheKey, JSON.stringify(items)); } catch (_) {}
  };
  const decodeEntities = value => value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (_, entity) => {
    const key = entity.toLowerCase();
    if (key[0] === '#') {
      const codePoint = key.startsWith('#x') ? Number.parseInt(key.slice(2), 16) : Number.parseInt(key.slice(1), 10);
      if (!Number.isInteger(codePoint) || codePoint < 1 || codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) return ' ';
      return String.fromCodePoint(codePoint);
    }
    return ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[key] || '';
  });
  const cleanTitle = value => decodeEntities(String(value || '').replace(/<[^>]*>/g, '')).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
  const render = items => {
    if (!items.length) return;
    const line = items.map(item => item.title + '  —  ' + item.source).join('     ✦     ');
    // Keep two equal text segments in the track so the scroll can loop seamlessly.
    ticker.replaceChildren();
    for (let index = 0; index < 2; index += 1) {
      const segment = document.createElement('span');
      segment.textContent = line;
      ticker.append(segment);
    }
    ticker.style.animationDuration = tickerSpeedSeconds + 's';
  };

  let cached = readCache();
  render(cached);

  const fetchFeed = async feed => {
    const endpoint = new URL('https://api.rss2json.com/v1/api.json');
    endpoint.searchParams.set('rss_url', feed.url);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), requestTimeoutMs);
    try {
      // Keep the abort timer active through body download and JSON parsing, not
      // just until response headers arrive. This bounds the complete request.
      const response = await fetch(endpoint.href, { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('RSS converter HTTP ' + response.status);
      const data = await response.json();
      if (data.status !== 'ok' || !Array.isArray(data.items)) throw new Error('RSS feed unavailable');
      return data.items.filter(item => item && typeof item === 'object' && typeof item.title === 'string').slice(0, 32).map(item => ({
        title: cleanTitle(item.title),
        source: feed.label
      })).filter(item => item.title).slice(0, 8);
    } finally {
      window.clearTimeout(timeout);
    }
  };

  const refresh = async () => {
    // Do not let a slow RSS request overlap the next scheduled refresh.
    if (refreshInProgress) return;
    refreshInProgress = true;
    try {
      const results = await Promise.allSettled(feeds.map(fetchFeed));
      // Preserve the last known headlines for an individual feed that fails,
      // while still refreshing any other feed that responds successfully.
      const fresh = results.flatMap((result, index) => result.status === 'fulfilled'
        ? result.value
        : cached.filter(item => item.source === feeds[index].label));
      if (fresh.length) {
        const seen = new Set();
        cached = fresh.filter(item => {
          const key = item.title.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }).slice(0, maxItems);
        writeCache(cached);
        render(cached);
      } else {
        // Keep the last cached headlines visible when offline or a feed fails.
        render(cached);
      }
    } finally {
      refreshInProgress = false;
    }
  };

  refresh();
  window.setInterval(refresh, refreshMinutes * 60 * 1000);
})();