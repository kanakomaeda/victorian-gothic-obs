(() => {
  'use strict';
  const params = new URLSearchParams(window.location.search);
  const ticker = document.getElementById('tickerTrack');
  const tickerOverride = params.get('ticker');
  // A custom ticker or explicit off switch takes precedence over live news.
  if (!ticker || tickerOverride === 'off' ||
      (tickerOverride !== null && tickerOverride !== '')) return;

  // Search only the VAMPIR Global section of Netmarble's official forum.
  // Google News is used only as a discovery/RSS transport; every item must
  // identify forum.netmarble.com as its publisher before it can be displayed.
  const officialHost = 'forum.netmarble.com';
  const officialPath = '/vampir_gb/view/';
  const makeGoogleNewsFeed = query => {
    const url = new URL('https://news.google.com/rss/search');
    url.searchParams.set('q', 'site:forum.netmarble.com/vampir_gb/view/ ' + query);
    url.searchParams.set('hl', 'en-US');
    url.searchParams.set('gl', 'US');
    url.searchParams.set('ceid', 'US:en');
    return url.href;
  };
  const feeds = [
    { label: 'VAMPIR GLOBAL', category: 'CLAN WAR', priority: 3, url: makeGoogleNewsFeed('"Clan War" OR "War of Occupation"') },
    { label: 'VAMPIR GLOBAL', category: 'SKIRMISH', priority: 2, url: makeGoogleNewsFeed('Skirmish') },
    { label: 'VAMPIR GLOBAL', category: 'WORLD NEWS', priority: 1, url: makeGoogleNewsFeed('VAMPIR Global announcement update event') }
  ];
  const cacheKey = 'victorian-gothic-vampir-global-news-v1';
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

  const isOfficialGlobalArticle = item => {
    if (!item || typeof item !== 'object') return false;
    const sourceUrl = item.source && typeof item.source.url === 'string' ? item.source.url : '';
    const articleUrl = typeof item.link === 'string' ? item.link : '';
    try {
      const source = new URL(sourceUrl);
      const article = new URL(articleUrl);
      return source.hostname === officialHost &&
        article.hostname === officialHost &&
        article.pathname.startsWith(officialPath) &&
        article.protocol === 'https:';
    } catch (_) { return false; }
  };
  const decodeEntities = value => value.replace(/&(#x[0-9a-f]+|#\\d+|amp|lt|gt|quot|apos|nbsp);/gi, (_, entity) => {
    const key = entity.toLowerCase();
    if (key[0] === '#') {
      const codePoint = key.startsWith('#x') ? Number.parseInt(key.slice(2), 16) : Number.parseInt(key.slice(1), 10);
      if (!Number.isInteger(codePoint) || codePoint < 1 || codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) return ' ';
      return String.fromCodePoint(codePoint);
    }
    return ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[key] || '';
  });
  const cleanTitle = value => decodeEntities(String(value || '').replace(/<[^>]*>/g, ''))
    .replace(/\\s*[-|]\\s*The Vampire MMORPG,?\\s*VAMPIR!?\\s*$/i, '')
    .replace(/[\\u0000-\\u001f\\u007f]/g, ' ').replace(/\\s+/g, ' ').trim().slice(0, 160);
  const normalizeItem = (item, feed) => ({
    title: cleanTitle(item.title),
    url: item.link,
    source: 'VAMPIR GLOBAL',
    category: feed.category,
    priority: feed.priority,
    published: typeof item.pubDate === 'string' ? item.pubDate : ''
  });
  const validCachedItem = item => item && typeof item.title === 'string' &&
    typeof item.url === 'string' && item.source === 'VAMPIR GLOBAL' &&
    ['CLAN WAR', 'SKIRMISH', 'WORLD NEWS'].includes(item.category) &&
    isOfficialGlobalArticle({ link: item.url, source: { url: 'https://' + officialHost } });
  const readCache = () => {
    try {
      const value = JSON.parse(window.localStorage.getItem(cacheKey) || '[]');
      return Array.isArray(value) ? value.filter(validCachedItem).slice(0, maxItems) : [];
    } catch (_) { return []; }
  };
  const writeCache = items => {
    try { window.localStorage.setItem(cacheKey, JSON.stringify(items)); } catch (_) {}
  };
  const render = items => {
    if (!items.length) return;
    const sorted = [...items].sort((a, b) => b.priority - a.priority);
    ticker.replaceChildren();
    for (let index = 0; index < 2; index += 1) {
      const segment = document.createElement('span');
      sorted.forEach((item, itemIndex) => {
        if (itemIndex) segment.append(document.createTextNode('     ✦     '));
        const link = document.createElement('a');
        link.href = item.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = '[' + item.category + '] ' + item.title + ' — VAMPIR GLOBAL';
        link.title = 'Official VAMPIR Global announcement';
        segment.append(link);
      });
      ticker.append(segment);
    }
  };

  let cached = readCache();
  render(cached);

  const fetchFeed = async feed => {
    const endpoint = new URL('https://api.rss2json.com/v1/api.json');
    endpoint.searchParams.set('rss_url', feed.url);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), requestTimeoutMs);
    try {
      const response = await fetch(endpoint.href, { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('RSS converter HTTP ' + response.status);
      const data = await response.json();
      if (data.status !== 'ok' || !Array.isArray(data.items)) throw new Error('VAMPIR Global news search unavailable');
      return data.items.filter(isOfficialGlobalArticle)
        .filter(item => item && typeof item.title === 'string')
        .slice(0, 32)
        .map(item => normalizeItem(item, feed))
        .filter(item => item.title && item.url)
        .slice(0, 8);
    } finally {
      window.clearTimeout(timeout);
    }
  };

  const refresh = async () => {
    if (refreshInProgress) return;
    refreshInProgress = true;
    try {
      const results = await Promise.allSettled(feeds.map(fetchFeed));
      const fresh = results.flatMap((result, index) => result.status === 'fulfilled'
        ? result.value
        : cached.filter(item => item.category === feeds[index].category));
      if (fresh.length) {
        const seen = new Set();
        cached = fresh.filter(item => {
          const key = item.url;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }).sort((a, b) => b.priority - a.priority).slice(0, maxItems);
        writeCache(cached);
        render(cached);
      } else {
        // Keep verified VAMPIR Global headlines visible during a feed outage.
        render(cached);
      }
    } finally {
      refreshInProgress = false;
    }
  };

  refresh();
  window.setInterval(refresh, refreshMinutes * 60 * 1000);
})();
