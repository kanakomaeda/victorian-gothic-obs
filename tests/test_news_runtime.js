const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const newsSource = fs.readFileSync(path.join(__dirname, '..', 'news.js'), 'utf8');
const CACHE_KEY = 'victorian-gothic-vampir-global-news-v1';
const OFFICIAL = 'https://forum.netmarble.com/vampir_gb/view/';

class MockAbortController {
  constructor() { this.signal = { aborted: false }; }
  abort() { this.signal.aborted = true; }
}

class MockElement {
  constructor(tag = '') {
    this.tagName = tag;
    this.textContent = '';
    this.children = [];
    this.style = { setProperty(name, value) { this[name] = value; } };
    this.attributes = {};
  }
  replaceChildren(...items) { this.children = [...items]; }
  append(item) {
    this.children.push(item);
    if (item && typeof item.textContent === 'string') this.textContent += item.textContent;
  }
}

async function runNews(search = '', cachedItems = [], fetchImpl = async () => { throw new Error('Unexpected fetch'); }) {
  const ticker = new MockElement('div');
  ticker.parentElement = { clientWidth: 500 };
  const storage = new Map([[CACHE_KEY, JSON.stringify(cachedItems)]]);
  const fetchCalls = [];
  const timers = [];
  const intervals = [];
  const clearedTimers = [];
  const requestSignals = [];
  const document = {
    getElementById(id) { assert.equal(id, 'tickerTrack'); return ticker; },
    createElement(tag) { return new MockElement(tag); },
    createTextNode(value) { return { textContent: String(value) }; }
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

const rssResponse = items => ({
  ok: true,
  async json() { return { status: 'ok', items }; }
});

const officialItem = (title, id, publisher = 'https://forum.netmarble.com/vampir_gb') => ({
  title,
  link: OFFICIAL + id,
  source: { url: publisher },
  pubDate: 'Tue, 02 Dec 2026 00:00:00 GMT'
});

(async () => {
  const validCache = [
    { title: 'Cached Clan War result', url: OFFICIAL + 'cached-clan', source: 'VAMPIR GLOBAL', category: 'CLAN WAR', priority: 3 },
    { title: 'Cached Skirmish notice', url: OFFICIAL + 'cached-skirmish', source: 'VAMPIR GLOBAL', category: 'SKIRMISH', priority: 2 },
    { title: 'Old unrelated headline', url: 'https://example.com/story', source: 'IGN GAMING', category: 'WORLD NEWS', priority: 1 }
  ];

  const env = await runNews('', validCache, async url => {
    const feedUrl = new URL(url).searchParams.get('rss_url');
    const query = new URL(feedUrl).searchParams.get('q');
    assert.match(query, /site:forum\.netmarble\.com\/vampir_gb\/view\//);
    if (query.includes('Clan War')) {
      return rssResponse([
        officialItem('Clan War &amp; Occupation results &#8217;', 'clan-1'),
        { ...officialItem('Wrong region must be rejected', 'wrong-region'), source: { url: 'https://forum.netmarble.com/vampir_jp' } },
        { ...officialItem('Wrong publisher must be rejected', 'wrong-publisher'), source: { url: 'https://example.com' } }
      ]);
    }
    if (query.includes('Skirmish')) {
      return rssResponse([officialItem('Skirmish finals announcement', 'skirmish-1')]);
    }
    return rssResponse([officialItem('Official VAMPIR Global maintenance', 'global-1')]);
  });

  assert.equal(env.fetchCalls.length, 3, 'three priority-scoped VAMPIR Global feeds are requested');
  assert.equal(env.intervals[0].delay, 5 * 60 * 1000, 'news refresh defaults to five minutes');
  assert.equal(env.clearedTimers.length, 3, 'each completed feed request clears its timeout');
  assert.equal(env.ticker.children.length, 2, 'ticker renders duplicate segments for seamless scrolling');
  assert.ok(Number.parseFloat(env.ticker.style['--ticker-animation-duration']) > 0,
            'RSS ticker duration scales with headline width at the configured balanced velocity');
  const renderedLinks = env.ticker.children[0].children.filter(child => child.tagName === 'a');
  const titles = renderedLinks.map(link => link.textContent);
  assert.deepEqual(titles, [
    '[CLAN WAR] Clan War & Occupation results ’ — VAMPIR GLOBAL',
    '[SKIRMISH] Skirmish finals announcement — VAMPIR GLOBAL',
    '[WORLD NEWS] Official VAMPIR Global maintenance — VAMPIR GLOBAL'
  ], 'Clan War ranks first, Skirmish second, and other official news third');
  assert.ok(renderedLinks.every(link => link.href.startsWith(OFFICIAL)));
  assert.ok(renderedLinks.every(link => link.target === '_blank'));
  assert.ok(renderedLinks.every(link => link.rel === 'noopener noreferrer'));
  assert.ok(renderedLinks.every(link => link.title === 'Official VAMPIR Global announcement'));
  assert.equal(env.ticker.children[1].children.length, env.ticker.children[0].children.length);
  const saved = JSON.parse(env.storage.get(CACHE_KEY));
  assert.equal(saved.length, 3);
  assert.ok(saved.every(item => item.source === 'VAMPIR GLOBAL'));
  assert.ok(saved.every(item => item.url.startsWith(OFFICIAL)));
  assert.ok(saved.every(item => ['CLAN WAR', 'SKIRMISH', 'WORLD NEWS'].includes(item.category)));

  const directWithoutPublisherMetadata = await runNews('', [], async () => rssResponse([
    { title: 'Official direct article without publisher metadata', link: OFFICIAL + 'direct-no-source' }
  ]));
  assert.match(directWithoutPublisherMetadata.ticker.children[0].textContent, /Official direct article without publisher metadata/,
               'direct links on the official VAMPIR Global forum are sufficient proof of publisher');

  const wrappedOfficial = await runNews('', [], async () => rssResponse([
    {
      title: 'Google News wrapper for official post',
      link: 'https://news.google.com/rss/articles/CBMiExample',
      source: { name: 'VAMPIR' }
    },
    {
      title: 'Wrapper from wrong publisher',
      link: 'https://news.google.com/rss/articles/CBMiWrong',
      source: { url: 'https://example.com' }
    }
  ]));
  assert.match(wrappedOfficial.ticker.children[0].children[0].textContent, /Google News wrapper for official post/);
  assert.doesNotMatch(wrappedOfficial.ticker.children[0].textContent, /Wrapper from wrong publisher/);
  assert.equal(wrappedOfficial.ticker.children[0].children.filter(child => child.tagName === 'a').length, 1,
               'a VAMPIR publisher label is accepted for a query scoped to the official forum');

  const offline = await runNews('', validCache, async () => { throw new Error('Network unavailable'); });
  assert.match(offline.ticker.children[0].textContent, /Cached Clan War result/);
  assert.match(offline.ticker.children[0].textContent, /Cached Skirmish notice/);
  assert.doesNotMatch(offline.ticker.children[0].textContent, /Old unrelated headline|IGN GAMING/);

  const malformed = await runNews('', [], async url => {
    const query = new URL(new URL(url).searchParams.get('rss_url')).searchParams.get('q');
    if (query.includes('Clan War')) {
      return rssResponse([null, 'not-an-object', { ...officialItem('Valid after malformed items', 'valid-1') }, { ...officialItem({ text: 'not a string' }, 'bad-title') }]);
    }
    throw new Error('Feed unavailable');
  });
  assert.match(malformed.ticker.children[0].textContent, /Valid after malformed items/);
  assert.doesNotMatch(malformed.ticker.children[0].textContent, /not-an-object|\[object Object\]|undefined|null/);

  const duplicate = await runNews('', [], async () => rssResponse([
    officialItem('Same story', 'duplicate'),
    officialItem('Same story repeated', 'duplicate')
  ]));
  assert.equal(duplicate.ticker.children[0].children.filter(child => child.tagName === 'a').length, 1,
               'duplicate article URLs are removed');

  const invalidCache = await runNews('', [
    null,
    { title: 'Unrelated publisher', url: 'https://example.com/a', source: 'VAMPIR GLOBAL', category: 'CLAN WAR', priority: 3 },
    { title: 'Wrong category', url: OFFICIAL + 'bad-category', source: 'VAMPIR GLOBAL', category: 'GENERAL', priority: 1 },
    { title: 'Wrong region', url: 'https://forum.netmarble.com/vampir_jp/view/1', source: 'VAMPIR GLOBAL', category: 'SKIRMISH', priority: 2 }
  ], async () => { throw new Error('Network unavailable'); });
  assert.equal(invalidCache.ticker.children.length, 2, 'empty verified results show a useful official-forum fallback instead of a blank ticker');
  assert.match(invalidCache.ticker.children[0].textContent, /No verified headlines available right now/);

  const stalled = await runNews('', [], async () => new Promise(() => {}));
  assert.equal(stalled.requestSignals.length, 3);
  assert.ok(stalled.requestSignals.every(signal => signal.aborted === false));
  stalled.intervals[0].callback();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(stalled.fetchCalls.length, 3, 'refresh does not overlap an in-progress feed batch');
  stalled.timers[0].callback();
  assert.equal(stalled.requestSignals[0].aborted, true, 'request timeout aborts a stalled request');

  const bounded = await runNews('?newsRefreshMinutes=999', []);
  assert.equal(bounded.intervals[0].delay, 60 * 60 * 1000, 'refresh interval is capped at 60 minutes');
  const minimum = await runNews('?newsRefreshMinutes=0', []);
  assert.equal(minimum.intervals[0].delay, 60 * 1000, 'refresh interval is clamped to one minute');

  const hidden = await runNews('?ticker=off');
  assert.equal(hidden.fetchCalls.length, 0);
  assert.equal(hidden.ticker.children.length, 0);

  const manual = await runNews('?ticker=Custom%20headline');
  assert.equal(manual.fetchCalls.length, 0);
  assert.equal(manual.ticker.children.length, 0);

  const emptyOverride = await runNews('?ticker=', [], async () => rssResponse([
    officialItem('RSS restored for empty ticker', 'empty-override')
  ]));
  assert.equal(emptyOverride.fetchCalls.length, 3, 'empty ticker override keeps the default news feeds active');
  assert.match(emptyOverride.ticker.children[0].textContent, /RSS restored for empty ticker/);

  const speedFeed = async () => rssResponse([officialItem('Ticker speed verification headline', 'speed-check')]);
  const defaultSpeed = await runNews('?tickerPixelsPerSecond=60', [], speedFeed);
  const defaultWidth = defaultSpeed.ticker.children[0].scrollWidth || defaultSpeed.ticker.children[0].textContent.length * 15 + 560;
  assert.equal(Number.parseFloat(defaultSpeed.ticker.style['--ticker-animation-duration']), Math.max(1, defaultWidth) / 60, 'RSS ticker uses the shared 60 px/sec default');
  const minimumSpeed = await runNews('?tickerPixelsPerSecond=1', [], speedFeed);
  const minimumWidth = minimumSpeed.ticker.children[0].scrollWidth || minimumSpeed.ticker.children[0].textContent.length * 15 + 560;
  assert.equal(Number.parseFloat(minimumSpeed.ticker.style['--ticker-animation-duration']), Math.max(1, minimumWidth) / 10, 'RSS ticker speed is clamped to 10 px/sec minimum');
  const maximumSpeed = await runNews('?tickerPixelsPerSecond=999', [], speedFeed);
  const maximumWidth = maximumSpeed.ticker.children[0].scrollWidth || maximumSpeed.ticker.children[0].textContent.length * 15 + 560;
  assert.equal(Number.parseFloat(maximumSpeed.ticker.style['--ticker-animation-duration']), Math.max(1, maximumWidth) / 120, 'RSS ticker speed is clamped to 120 px/sec maximum');

  console.log('VAMPIR Global RSS ticker runtime smoke tests passed.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
