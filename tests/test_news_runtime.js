const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const newsSource = fs.readFileSync(path.join(__dirname, '..', 'news.js'), 'utf8');

class MockAbortController {
  constructor() { this.signal = { aborted: false }; }
  abort() { this.signal.aborted = true; }
}

class MockElement {
  constructor() {
    this.textContent = '';
    this.children = [];
    this.style = {};
  }
  replaceChildren(...items) { this.children = [...items]; }
  append(item) { this.children.push(item); }
}

async function runNews(search, cachedItems = [], fetchImpl = async () => { throw new Error('Unexpected fetch'); }) {
  const ticker = new MockElement();
  const storage = new Map([['victorian-gothic-news-cache-v1', JSON.stringify(cachedItems)]]);
  const fetchCalls = [];
  const timers = [];
  const intervals = [];
  const clearedTimers = [];
  const requestSignals = [];
  const document = {
    getElementById(id) { assert.equal(id, 'tickerTrack'); return ticker; },
    createElement(tag) { assert.equal(tag, 'span'); return new MockElement(); }
  };
  const window = {
    location: { search },
    localStorage: {
      getItem(key) { return storage.get(key) ?? null; },
      setItem(key, value) { storage.set(key, value); }
    },
    setTimeout(callback, delay) { timers.push({ callback, delay }); return timers.length; },
    clearTimeout(id) { clearedTimers.push(id); },
    setInterval(callback, delay) { intervals.push({ callback, delay }); return intervals.length; }
  };
  const fetch = (...args) => {
    fetchCalls.push(args[0]);
    if (args[1] && args[1].signal) requestSignals.push(args[1].signal);
    return fetchImpl(...args);
  };
  const context = {
    document, window, URL, URLSearchParams, AbortController: MockAbortController, fetch,
    Promise, Number, String, Array, Set, Math, JSON
  };
  vm.runInNewContext(newsSource, context, { filename: 'news.js' });
  await new Promise(resolve => setImmediate(resolve));
  return { ticker, storage, fetchCalls, timers, intervals, clearedTimers, requestSignals };
}

(async () => {
  const cached = [
    { title: 'Cached IGN title', source: 'IGN GAMING' },
    { title: 'Cached Verge &amp; update &#8217;', source: 'THE VERGE TECH' }
  ];
  const env = await runNews('', cached, async url => {
    const feedUrl = new URL(url).searchParams.get('rss_url');
    if (feedUrl.includes('ign')) {
      return {
        ok: true,
        async json() {
          return {
            status: 'ok',
            items: [{ title: 'Fresh &amp; improved &#8217; headline' }]
          };
        }
      };
    }
    throw new Error('The Verge feed is temporarily unavailable');
  });

  assert.equal(env.fetchCalls.length, 2);
  assert.equal(env.clearedTimers.length, 2, 'successful feed responses clear their request timeouts');
  assert.equal(env.ticker.children.length, 2);
  const line = env.ticker.children[0].textContent;
  assert.equal(env.ticker.children[1].textContent, line);
  assert.match(line, /Fresh & improved ’ headline/);
  assert.match(line, /Cached Verge & update ’/);
  assert.doesNotMatch(line, /Cached IGN title/);
  assert.equal(env.ticker.style.animationDuration, '34s');
  const saved = JSON.parse(env.storage.get('victorian-gothic-news-cache-v1'));
  assert.ok(saved.some(item => item.source === 'THE VERGE TECH' && item.title === 'Cached Verge & update ’'));

  const malformedFeedItems = await runNews('', cached, async url => {
    const feedUrl = new URL(url).searchParams.get('rss_url');
    if (feedUrl.includes('ign')) {
      return {
        ok: true,
        async json() {
          return {
            status: 'ok',
            items: [null, 'not-an-object', { title: 'Valid after malformed entries' }, {}, { title: 'Second valid headline' }]
          };
        }
      };
    }
    throw new Error('The Verge feed is temporarily unavailable');
  });
  const malformedLine = malformedFeedItems.ticker.children[0].textContent;
  assert.match(malformedLine, /Valid after malformed entries/);
  assert.match(malformedLine, /Second valid headline/);
  assert.match(malformedLine, /Cached Verge & update ’/);
  assert.doesNotMatch(malformedLine, /undefined|null|not-an-object/);

  const malformedTitles = await runNews('', cached, async url => {
    const feedUrl = new URL(url).searchParams.get('rss_url');
    if (!feedUrl.includes('ign')) throw new Error('The Verge feed is temporarily unavailable');
    return {
      ok: true,
      async json() {
        return {
          status: 'ok',
          items: [
            { title: { text: 'Object title must be rejected' } },
            { title: 123 },
            { title: null },
            { title: 'Valid string title after malformed titles' }
          ]
        };
      }
    };
  });
  const malformedTitlesLine = malformedTitles.ticker.children[0].textContent;
  assert.match(malformedTitlesLine, /Valid string title after malformed titles/);
  assert.match(malformedTitlesLine, /Cached Verge & update ’/);
  assert.doesNotMatch(malformedTitlesLine, /Object title must be rejected|123|null|\[object Object\]/,
                      'RSS items with non-string titles must be ignored');

  const oversizedFeed = await runNews('', [], async url => {
    const feedUrl = new URL(url).searchParams.get('rss_url');
    if (!feedUrl.includes('ign')) throw new Error('The Verge feed is temporarily unavailable');
    return {
      ok: true,
      async json() {
        return {
          status: 'ok',
          items: Array.from({ length: 40 }, (_, index) => ({ title: 'Bounded headline ' + index }))
        };
      }
    };
  });
  const oversizedLine = oversizedFeed.ticker.children[0].textContent;
  assert.match(oversizedLine, /Bounded headline 0/);
  assert.match(oversizedLine, /Bounded headline 7/);
  assert.doesNotMatch(oversizedLine, /Bounded headline 8/,
                       'each feed contributes at most eight headlines');

  const offline = await runNews('', cached, async () => { throw new Error('Network unavailable'); });
  assert.equal(offline.ticker.children.length, 2);
  assert.match(offline.ticker.children[0].textContent, /Cached IGN title/);
  assert.match(offline.ticker.children[0].textContent, /Cached Verge & update ’/);

  const httpFailure = await runNews('', cached, async () => ({
    ok: false,
    status: 503,
    async json() { throw new Error('HTTP error responses must not be parsed'); }
  }));
  assert.match(httpFailure.ticker.children[0].textContent, /Cached IGN title/);
  assert.match(httpFailure.ticker.children[0].textContent, /Cached Verge & update ’/);
  assert.equal(httpFailure.clearedTimers.length, 2,
               'HTTP failures must clear both request timeout timers');

  const converterFailure = await runNews('', cached, async () => ({
    ok: true,
    async json() { return { status: 'error', items: [] }; }
  }));
  assert.match(converterFailure.ticker.children[0].textContent, /Cached IGN title/);
  assert.match(converterFailure.ticker.children[0].textContent, /Cached Verge & update ’/);
  assert.equal(converterFailure.clearedTimers.length, 2,
               'converter-level failures must clear both request timeout timers');

  const invalidJson = await runNews('', cached, async () => ({
    ok: true,
    async json() { throw new SyntaxError('Invalid JSON'); }
  }));
  assert.match(invalidJson.ticker.children[0].textContent, /Cached IGN title/);
  assert.match(invalidJson.ticker.children[0].textContent, /Cached Verge & update ’/);
  assert.equal(invalidJson.clearedTimers.length, 2,
               'JSON parse failures must clear both request timeout timers');

  const invalidCache = await runNews('', [
    null,
    { title: '<b>Cached &amp; safe</b>', source: 'IGN GAMING' },
    { title: 123, source: 'THE VERGE TECH' },
    { title: 'Ignored source type', source: 99 },
    { title: 'Ignored unknown source', source: 'UNVERIFIED FEED' }
  ], async () => { throw new Error('Network unavailable'); });
  assert.match(invalidCache.ticker.children[0].textContent, /Cached & safe/);
  assert.doesNotMatch(invalidCache.ticker.children[0].textContent, /Ignored source type|Ignored unknown source|UNVERIFIED FEED|123/);

  const cleanedEmptyCache = await runNews('', [
    { title: '  <b></b>  ', source: 'IGN GAMING' },
    { title: '&nbsp; &#0; ', source: 'THE VERGE TECH' },
    { title: '<b>Cached headline survives</b>', source: 'IGN GAMING' }
  ], async () => { throw new Error('Network unavailable'); });
  const cleanedEmptyLine = cleanedEmptyCache.ticker.children[0].textContent;
  assert.match(cleanedEmptyLine, /Cached headline survives/);
  assert.doesNotMatch(cleanedEmptyLine, /IGN GAMING.*THE VERGE TECH|THE VERGE TECH.*IGN GAMING/,
                      'cache entries that clean to empty text must be discarded');

  const stalled = await runNews('', [], async () => new Promise(() => {}));
  assert.equal(stalled.requestSignals.length, 2);
  assert.equal(stalled.requestSignals[0].aborted, false);
  stalled.intervals[0].callback();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(stalled.fetchCalls.length, 2,
               'scheduled refresh must not start overlapping feed requests');
  stalled.timers[0].callback();
  assert.equal(stalled.requestSignals[0].aborted, true, 'the request timeout aborts a stalled fetch');

  const boundedSettings = await runNews('?newsRefreshMinutes=999&tickerSpeedSeconds=1', cached);
  assert.equal(boundedSettings.ticker.style.animationDuration, '10s');
  assert.equal(boundedSettings.intervals[0].delay, 60 * 60 * 1000);

  const defaultSettings = await runNews('?newsRefreshMinutes=invalid&tickerSpeedSeconds=999', cached);
  assert.equal(defaultSettings.ticker.style.animationDuration, '180s');
  assert.equal(defaultSettings.intervals[0].delay, 5 * 60 * 1000);

  const minimumSettings = await runNews('?newsRefreshMinutes=0&tickerSpeedSeconds=0', cached);
  assert.equal(minimumSettings.ticker.style.animationDuration, '10s',
               'zero ticker speed is clamped to the documented minimum');
  assert.equal(minimumSettings.intervals[0].delay, 60 * 1000,
               'zero refresh interval is clamped to the documented minimum');

  const hidden = await runNews('?ticker=off');
  assert.equal(hidden.fetchCalls.length, 0);
  assert.equal(hidden.ticker.children.length, 0);

  const manual = await runNews('?ticker=Custom%20headline');
  assert.equal(manual.fetchCalls.length, 0);
  assert.equal(manual.ticker.children.length, 0);

  const emptyOverride = await runNews('?ticker=', [], async () => ({
    ok: true,
    async json() {
      return { status: 'ok', items: [{ title: 'RSS restored for empty ticker' }] };
    }
  }));
  assert.equal(emptyOverride.fetchCalls.length, 2,
               'an empty ticker parameter must not suppress the default RSS feeds');
  assert.match(emptyOverride.ticker.children[0].textContent, /RSS restored for empty ticker/);

  console.log('RSS ticker runtime smoke tests passed.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
