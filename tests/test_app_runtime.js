const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appSource = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

class MockClassList {
  constructor() { this.values = new Set(); }
  add(value) { this.values.add(value); }
  remove(value) { this.values.delete(value); }
  contains(value) { return this.values.has(value); }
}

class MockImage {
  set src(value) {
    this._src = value;
    if (this.onload) this.onload();
  }
  get src() { return this._src; }
}

class MockElement {
  constructor(text = '') {
    this._textContent = text;
    this.textContentWrites = 0;
    this.dataset = {};
    this.hidden = false;
    this.children = [];
    this.contentWindow = {};
    this.classList = new MockClassList();
    this.style = { setProperty(name, value) { this[name] = value; } };
  }
  get textContent() { return this._textContent; }
  set textContent(value) {
    this._textContent = value;
    this.textContentWrites += 1;
  }
  replaceChildren(...items) {
    this.children = [...items];
    this.textContent = '';
  }
  append(...items) { this.children.push(...items); }
}

function createEnvironment(search = '', reducedMotion = false, deferImageLoad = false) {
  const ids = [
    'overlay', 'youtubePanel', 'facebookPanel', 'streamAlert', 'streamAlertCopy',
    'clock', 'breakingNews', 'breakingCopy', 'ticker', 'tickerTrack',
    'youtubeChat', 'facebookChat', 'flashLayer', 'flashImage',
    'youtubeStats', 'youtubeSubscriberCount', 'youtubeLikeCount',
    'youtubeEventAlert', 'youtubeEventKicker', 'youtubeEventName', 'youtubeEventThanks',
    'scheduledHorrorAlert', 'scheduledHorrorCopy',
    'effectLayer'
  ];
  const elements = Object.fromEntries(ids.map(id => [id, new MockElement(
    id === 'tickerTrack' ? 'GAMING • TECHNOLOGY • LIVE UPDATES' : ''
  )]));
  elements.overlay.dataset.scene = 'gaming';
  elements.youtubeStats.hidden = true;
  elements.youtubeEventAlert.hidden = true;

  const selectors = {
    '.brand': new MockElement('GHIEL'),
    '.ticker-title': new MockElement('THE GOTHIC GAZETTE'),
    '.game-window-label': new MockElement('THE MAIN ATTRACTION'),
    '.stage': new MockElement(),
    '.status-panel': new MockElement(),
    '.camera-column': new MockElement(),
    '.camera-label': new MockElement()
  };

  const timers = [];
  const pendingImages = [];
  const ImageClass = deferImageLoad
    ? class extends MockImage {
      set src(value) {
        this._src = value;
        pendingImages.push(this);
      }
    }
    : MockImage;
  const intervals = [];
  let now = 0;
  const MockDate = class extends Date { static now() { return now; } };
  const listeners = [];
  const motionListeners = [];
  const motionPreference = {
    media: '(prefers-reduced-motion: reduce)',
    matches: reducedMotion,
    addEventListener(name, callback) {
      assert.equal(name, 'change');
      motionListeners.push(callback);
    },
    addListener(callback) { motionListeners.push(callback); }
  };
  const parentWindow = {};
  const spoken = [];
  class MockUtterance { constructor(text) { this.text = text; } }
  const speechSynthesis = {
    cancel() {},
    speak(utterance) { spoken.push(utterance); },
    getVoices() { return [{ name: 'Microsoft Nanami Online', lang: 'ja-JP' }]; }
  };
  const document = {
    baseURI: 'file:///C:/Victorian-Gothic-OBS/index.html',
    title: '',
    getElementById(id) {
      assert.ok(elements[id], 'Unexpected element id: ' + id);
      return elements[id];
    },
    querySelector(selector) {
      assert.ok(selectors[selector], 'Unexpected selector: ' + selector);
      return selectors[selector];
    },
    createElement(tag) { return new MockElement(tag); }
  };
  const window = {
    location: { search, origin: 'null' },
    parent: parentWindow,
    speechSynthesis,
    setTimeout(callback, delay) { timers.push({ callback, delay }); return timers.length; },
    clearTimeout(id) { if (timers[id - 1]) timers[id - 1].cancelled = true; },
    setInterval(callback, delay) { intervals.push({ callback, delay }); return intervals.length; },
    addEventListener(name, callback) { listeners.push({ name, callback }); },
    matchMedia(query) {
      assert.equal(query, '(prefers-reduced-motion: reduce)');
      return motionPreference;
    }
  };
  const context = {
    document, window, URL, URLSearchParams, Image: ImageClass,
    SpeechSynthesisUtterance: MockUtterance,
    Math, Date: MockDate, Number, String, Array, Object, Set, RegExp
  };
  vm.runInNewContext(appSource, context, { filename: 'app.js' });
  return { elements, selectors, timers, intervals, listeners, motionListeners, pendingImages, document, parentWindow, spoken, setNow(value) { now = value; } };
}

{
  const env = createEnvironment();
  assert.equal(env.elements.overlay.dataset.scene, 'gaming');
  assert.equal(env.document.title, 'Victorian Gothic — Gaming Scene');
  assert.equal(env.elements.youtubePanel.hidden, false);
  assert.equal(env.elements.facebookPanel.hidden, false);
  assert.equal(env.selectors['.camera-column'].hidden, false);
  assert.equal(env.selectors['.status-panel'].hidden, false);
  assert.equal(env.elements.ticker.children.length, 0);
  assert.equal(env.elements.tickerTrack.children.length, 2);
  assert.equal(env.elements.tickerTrack.children[0].textContent, env.elements.tickerTrack.children[1].textContent);
  assert.equal(env.elements.overlay.style['--camera-width'], '330px');
  assert.equal(env.elements.overlay.style['--chat-width'], '300px');
  assert.equal(env.elements.overlay.style['--camera-height'], '270px');
  assert.equal(env.intervals.length, 1, 'only the visible elapsed clock interval runs when scheduled horror is disabled by default');
  assert.equal(env.intervals[0].delay, 1000);
  assert.equal(env.elements.clock.textContent, '00:00:00');
  env.setNow(3661000);
  env.intervals[0].callback();
  assert.equal(env.elements.clock.textContent, '01:01:01', 'ON AIR timer displays elapsed time, not wall-clock time');
  env.setNow(360000000);
  env.intervals[0].callback();
  assert.equal(env.elements.clock.textContent, '100:00:00', 'elapsed timer supports streams longer than 99 hours');
  assert.ok(Number.parseFloat(env.elements.tickerTrack.style.animationDuration) > 0,
            'ticker duration is a positive value derived from segment width and configured pixel velocity');
  const slowEnv = createEnvironment('?tickerPixelsPerSecond=10');
  const fastEnv = createEnvironment('?tickerPixelsPerSecond=120');
  assert.ok(Number.parseFloat(slowEnv.elements.tickerTrack.style.animationDuration) >
            Number.parseFloat(fastEnv.elements.tickerTrack.style.animationDuration),
            'lower pixel velocity means a longer duration');
}

{
  const env = createEnvironment(
    '?scene=broadcast&camera=off&chat=off&status=off&ticker=off' +
    '&alert=%3Cscript%3Ebad%3C%2Fscript%3E&alertType=warning&alertSeconds=999' +
    '&breaking=1&headline=%3Cimg%20src%3Dx%3E&breakingSeconds=0' +
    '&cameraWidth=9999&chatWidth=bad&cameraHeight=1&centerLabel=My%20Studio'
  );
  assert.equal(env.elements.overlay.dataset.scene, 'broadcast');
  assert.equal(env.document.title, 'Victorian Gothic — Broadcast Studio');
  assert.equal(env.selectors['.camera-column'].hidden, true);
  assert.equal(env.selectors['.status-panel'].hidden, true);
  assert.equal(env.intervals.length, 0,
               'a hidden status panel should not keep an unnecessary clock interval running');
  assert.equal(env.elements.youtubePanel.hidden, true);
  assert.equal(env.elements.facebookPanel.hidden, true);
  assert.equal(env.elements.overlay.classList.contains('camera-hidden'), true);
  assert.equal(env.elements.overlay.classList.contains('chat-hidden'), true);
  assert.equal(env.elements.overlay.classList.contains('has-stream-alert'), true);
  assert.equal(env.elements.ticker.hidden, true);
  assert.equal(env.elements.streamAlertCopy.textContent, '<script>bad</script>');
  assert.equal(env.elements.streamAlert.dataset.type, 'warning');
  assert.equal(env.elements.breakingCopy.textContent, '<img src=x>');
  assert.equal(env.elements.breakingNews.classList.contains('is-visible'), true);
  assert.equal(env.elements.overlay.style['--camera-width'], '520px');
  assert.equal(env.elements.overlay.style['--chat-width'], '300px');
  assert.equal(env.elements.overlay.style['--camera-height'], '120px');
  assert.equal(env.timers.length, 1);
  assert.equal(env.timers[0].delay, 60000);
}

{
  const env = createEnvironment('?youtube=off&facebook=off');
  assert.equal(env.elements.youtubePanel.hidden, true);
  assert.equal(env.elements.facebookPanel.hidden, true);
  assert.equal(env.elements.overlay.classList.contains('chat-hidden'), true);
}

{
  const env = createEnvironment('?camera=off');
  assert.equal(env.selectors['.camera-column'].hidden, true);
  assert.equal(env.selectors['.status-panel'].hidden, false);
  assert.equal(env.intervals.length, 0,
               'a hidden camera column must not keep its nested status clock interval running');
}

{
  const env = createEnvironment('?youtube=off');
  assert.equal(env.elements.youtubePanel.hidden, true);
  assert.equal(env.elements.facebookPanel.hidden, false);
  assert.equal(env.elements.overlay.classList.contains('youtube-chat-hidden'), true);
  assert.equal(env.elements.overlay.classList.contains('chat-hidden'), false);
}

{
  const chatModes = [
    { name: 'both', params: '', youtubeHidden: false, facebookHidden: false },
    { name: 'youtube-only', params: '&facebook=off', youtubeHidden: false, facebookHidden: true },
    { name: 'facebook-only', params: '&youtube=off', youtubeHidden: true, facebookHidden: false },
    { name: 'none', params: '&chat=off', youtubeHidden: true, facebookHidden: true }
  ];
  for (const scene of ['gaming', 'broadcast']) {
    for (const cameraOff of [false, true]) {
      for (const chat of chatModes) {
        const query = '?scene=' + scene + chat.params + (cameraOff ? '&camera=off' : '');
        const env = createEnvironment(query);
        const root = env.elements.overlay;
        assert.equal(root.dataset.scene, scene, scene + '/' + chat.name + ' scene');
        assert.equal(env.elements.youtubePanel.hidden, chat.youtubeHidden,
                     scene + '/' + chat.name + ' YouTube visibility');
        assert.equal(env.elements.facebookPanel.hidden, chat.facebookHidden,
                     scene + '/' + chat.name + ' Facebook visibility');
        assert.equal(env.selectors['.camera-column'].hidden, cameraOff,
                     scene + '/' + chat.name + ' camera visibility');
        assert.equal(root.classList.contains('camera-hidden'), cameraOff,
                     scene + '/' + chat.name + ' camera layout class');
        assert.equal(root.classList.contains('chat-hidden'), chat.name === 'none',
                     scene + '/' + chat.name + ' chat layout class');
        assert.equal(root.classList.contains('youtube-chat-hidden'), chat.name === 'facebook-only',
                     scene + '/' + chat.name + ' YouTube-only layout class');
        assert.equal(root.classList.contains('facebook-chat-hidden'), chat.name === 'youtube-only',
                     scene + '/' + chat.name + ' Facebook-only layout class');
      }
    }
  }
}

{
  const env = createEnvironment('?ssnSession=abc_123&ssnPassword=a%26b');
  const youtube = env.elements.youtubeChat.children[0];
  const facebook = env.elements.facebookChat.children[0];
  assert.equal(youtube.title, 'youtube live chat');
  assert.equal(facebook.title, 'facebook live chat');
  assert.equal(new URL(youtube.src).searchParams.get('onlyfrom'), 'youtube');
  assert.equal(new URL(facebook.src).searchParams.get('onlyfrom'), 'facebook');
  assert.equal(new URL(youtube.src).searchParams.get('password'), 'a&b');
  assert.equal(youtube.referrerPolicy, 'no-referrer');
}

{
  const env = createEnvironment(
    '?ssnSession=' + 'A'.repeat(128) +
    '&ssnPassword=' + encodeURIComponent('a&b=c?#/%')
  );
  const youtube = env.elements.youtubeChat.children[0];
  const facebook = env.elements.facebookChat.children[0];
  assert.ok(youtube && facebook, 'a session ID at the 128-character upper boundary is accepted');
  assert.equal(new URL(youtube.src).origin, 'https://socialstream.ninja',
               'chat iframe origin must remain pinned to the trusted service');
  assert.equal(new URL(youtube.src).searchParams.get('session'), 'A'.repeat(128));
  assert.equal(new URL(youtube.src).searchParams.get('password'), 'a&b=c?#/%',
               'reserved password characters must remain a single encoded query value');
}

{
  for (const session of ['ab', 'A'.repeat(129), 'bad session', 'abc&session=attacker']) {
    const env = createEnvironment('?ssnSession=' + encodeURIComponent(session));
    assert.equal(env.elements.youtubeChat.children.length, 0,
                 'invalid session IDs must not create a YouTube iframe');
    assert.equal(env.elements.facebookChat.children.length, 0,
                 'invalid session IDs must not create a Facebook iframe');
  }
}

{
  const env = createEnvironment('?ssnSession=abc_123&chat=off');
  assert.equal(env.elements.youtubeChat.children.length, 0,
               'hidden YouTube panel must not load an external iframe');
  assert.equal(env.elements.facebookChat.children.length, 0,
               'hidden Facebook panel must not load an external iframe');
}

{
  const env = createEnvironment('?ssnSession=abc_123&youtube=off');
  assert.equal(env.elements.youtubeChat.children.length, 0,
               'disabled YouTube panel must not load an external iframe');
  assert.equal(env.elements.facebookChat.children.length, 1,
               'visible Facebook panel still loads its iframe');
}

{
  const env = createEnvironment('?ssnSession=bad%20session');
  assert.equal(env.elements.youtubeChat.children.length, 0);
  assert.equal(env.elements.facebookChat.children.length, 0);
}

{
  const env = createEnvironment('?alert=LIVE%20UPDATE&alertSeconds=4&breaking=1&headline=HEADLINE&breakingSeconds=5');
  assert.equal(env.elements.streamAlert.classList.contains('is-visible'), true);
  assert.equal(env.elements.breakingNews.classList.contains('is-visible'), true);
  assert.deepEqual(env.timers.map(timer => timer.delay), [4000, 5000]);
  env.timers[0].callback();
  assert.equal(env.elements.streamAlert.classList.contains('is-visible'), false);
  assert.equal(env.elements.overlay.classList.contains('has-stream-alert'), false);
  env.timers[1].callback();
  assert.equal(env.elements.breakingNews.classList.contains('is-visible'), false);
}

{
  const env = createEnvironment(
    '?images=assets/images/one.png' +
    '&flashMinSeconds=30&flashMaxSeconds=30&flashEffects=flash'
  );
  assert.equal(env.timers.length, 1);
  assert.equal(env.timers[0].delay, 30000);
  const keydown = env.listeners.find(listener => listener.name === 'keydown');
  assert.ok(keydown);
  let prevented = false;
  keydown.callback({
    altKey: true,
    shiftKey: true,
    code: 'KeyF',
    preventDefault() { prevented = true; }
  });
  assert.equal(prevented, true);
  assert.equal(env.elements.flashImage.src, 'file:///C:/Victorian-Gothic-OBS/assets/images/one.png');
  assert.equal(env.elements.flashLayer.dataset.effect, 'flash');
  assert.equal(env.elements.flashLayer.classList.contains('is-active'), true);
  assert.equal(env.timers[1].delay, 2800);
}

{
  const env = createEnvironment('?images=assets/images/one.png&flashes=off');
  assert.equal(env.timers.length, 0, 'automatic image flashes are disabled');
  const keydown = env.listeners.find(listener => listener.name === 'keydown');
  keydown.callback({ altKey: true, shiftKey: true, code: 'KeyF', preventDefault() {} });
  assert.equal(env.elements.flashLayer.classList.contains('is-active'), true,
               'manual flash remains available when automatic flashes are disabled');
}

{
  const env = createEnvironment('?images=assets/images/one.png&flashMinSeconds=30&flashMaxSeconds=30', true);
  assert.equal(env.timers.length, 0, 'reduced-motion preference prevents automatic flash scheduling');
  const keydown = env.listeners.find(listener => listener.name === 'keydown');
  keydown.callback({ altKey: true, shiftKey: true, code: 'KeyF', preventDefault() {} });
  assert.equal(env.elements.flashLayer.classList.contains('is-active'), false,
               'reduced-motion preference also blocks manual image flashes');
  assert.equal(env.elements.flashImage.src, undefined, 'reduced-motion avoids loading flash images');
}

{
  const env = createEnvironment('?images=assets/images/one.png&flashes=off', false, true);
  const keydown = env.listeners.find(listener => listener.name === 'keydown');
  keydown.callback({ altKey: true, shiftKey: true, code: 'KeyF', preventDefault() {} });
  assert.equal(env.pendingImages.length, 1, 'manual trigger starts an image preload');
  env.motionListeners[0]({ matches: true });
  env.pendingImages[0].onload();
  assert.equal(env.elements.flashImage.src, undefined,
               'a preload completing after reduced motion is enabled must be ignored');
  assert.equal(env.elements.flashLayer.classList.contains('is-active'), false);
}

{
  const env = createEnvironment('?images=assets/images/one.png&flashMinSeconds=30&flashMaxSeconds=30');
  assert.equal(env.timers.length, 1, 'normal motion schedules an automatic image flash');
  env.motionListeners[0]({ matches: true });
  assert.equal(env.timers[0].cancelled, true, 'enabling reduced motion cancels the pending flash timer');
  assert.equal(env.elements.flashLayer.classList.contains('is-active'), false);
  env.motionListeners[0]({ matches: false });
  assert.equal(env.timers.length, 2, 'disabling reduced motion resumes the flash schedule');
  assert.equal(env.timers[1].delay, 30000);
}

{
  for (const imagePath of [
    '../../private.png',
    'https://example.com/remote.png',
    'file:///C:/private.png',
    'file://remote-host/C:/Victorian-Gothic-OBS/assets/images/remote.png',
    'assets/images/%2e%2e%2fprivate.png',
    'assets/images/sub%2f..%2f..%2fprivate.png',
    'assets/images/%5c..%5cprivate.png'
  ]) {
    const env = createEnvironment('?images=' + encodeURIComponent(imagePath) + '&flashes=off');
    const keydown = env.listeners.find(listener => listener.name === 'keydown');
    keydown.callback({ altKey: true, shiftKey: true, code: 'KeyF', preventDefault() {} });
    assert.equal(env.elements.flashImage.src, undefined,
                 'image flash loader rejects paths outside assets/images: ' + imagePath);
    assert.equal(env.elements.flashLayer.classList.contains('is-active'), false);
  }
}


{
  const env = createEnvironment(
    '?brand=%20%3Csvg%3EBrand%3C%2Fsvg%3E' +
    '&tickerLabel=%3Cb%3ENews%3C%2Fb%3E' +
    '&gameLabel=%3Cimg%3EGame' +
    '&cameraLabel=' + 'C'.repeat(60)
  );
  assert.equal(env.selectors['.brand'].textContent, '<svg>Brand</svg>',
               'brand labels remain literal text rather than HTML');
  assert.equal(env.selectors['.ticker-title'].textContent, '<b>News</b>',
               'ticker labels remain literal text rather than HTML');
  assert.equal(env.selectors['.game-window-label'].textContent, '<img>Game',
               'game labels remain literal text rather than HTML');
  assert.equal(env.selectors['.camera-label'].textContent, 'C'.repeat(48),
               'camera labels are bounded to 48 characters');
}


{
  const env = createEnvironment('?effect=embers&effectIntensity=80&effectSpeed=150&effectOpacity=55');
  const layer = env.elements.effectLayer;
  assert.equal(layer.dataset.effect, 'embers');
  assert.equal(layer.hidden, false);
  assert.equal(layer.style['--effect-intensity'], '0.8');
  assert.equal(layer.style['--effect-speed'], '1.5');
  assert.equal(layer.style['--effect-opacity'], '0.55');
}

{
  const env = createEnvironment('?effect=not-a-real-effect&effectIntensity=999&effectSpeed=1&effectOpacity=-2');
  const layer = env.elements.effectLayer;
  assert.equal(layer.dataset.effect, 'none', 'unknown effect presets must safely fall back to none');
  assert.equal(layer.hidden, true);
  assert.equal(layer.style['--effect-intensity'], '1');
  assert.equal(layer.style['--effect-speed'], '0.25');
  assert.equal(layer.style['--effect-opacity'], '0');
}

{
  const env = createEnvironment('?effect=lightning&effectIntensity=0');
  assert.equal(env.elements.effectLayer.hidden, true, 'zero intensity must disable the effect layer');
}

{
  const env = createEnvironment('?ssnSession=abc123');
  const youtubeFrame = env.elements.youtubeChat.children[0];
  assert.ok(youtubeFrame.src.includes('showlikecount'));
  assert.ok(youtubeFrame.src.includes('showsubscount'));
  const receive = env.listeners.find(listener => listener.name === 'message').callback;
  receive({
    source: youtubeFrame.contentWindow,
    origin: 'https://socialstream.ninja',
    data: { dataReceived: { overlayNinja: { type: 'youtube', event: 'subscriber_update', meta: 12345 } } }
  });
  assert.equal(env.elements.youtubeSubscriberCount.textContent, '12,345');
  assert.equal(env.elements.youtubeStats.hidden, false);

  receive({
    source: youtubeFrame.contentWindow,
    origin: 'https://socialstream.ninja',
    data: { dataReceived: { overlayNinja: { type: 'youtube', event: 'likes_update', meta: 200 } } }
  });
  assert.equal(env.elements.youtubeLikeCount.textContent, '200');
  assert.equal(env.elements.youtubeEventAlert.hidden, true, 'initial like total must not trigger a celebration');

  receive({
    source: youtubeFrame.contentWindow,
    origin: 'https://socialstream.ninja',
    data: { dataReceived: { overlayNinja: { type: 'youtube', event: 'likes_update', meta: 203 } } }
  });
  assert.equal(env.elements.youtubeEventAlert.hidden, false);
  assert.equal(env.elements.youtubeEventKicker.textContent, 'いいね！');
  assert.equal(env.elements.youtubeEventName.textContent, '+3  ·  203 LIKES');
  assert.ok(env.spoken.at(-1).text.includes('いいねをありがとうございます！'));

  receive({
    source: youtubeFrame.contentWindow,
    origin: 'https://socialstream.ninja',
    data: { dataReceived: { overlayNinja: { type: 'youtube', event: 'new_follower', chatname: 'Sakura', userid: 'channel-1', meta: { channelId: 'channel-1' } } } }
  });
  assert.equal(env.elements.youtubeEventKicker.textContent, '新しいチャンネル登録者！');
  assert.equal(env.elements.youtubeEventName.textContent, 'Sakura');
  assert.equal(env.elements.youtubeEventThanks.textContent, 'チャンネル登録ありがとうございます！');
  assert.ok(env.spoken.at(-1).text.includes('Sakuraさん'));

  receive({
    source: youtubeFrame.contentWindow,
    origin: 'https://socialstream.ninja',
    data: { dataReceived: { overlayNinja: { type: 'youtube', event: 'new_follower', chatname: 'Sakura', userid: 'channel-1', meta: { channelId: 'channel-1' } } } }
  });
  assert.equal(env.spoken.filter(item => item.text.includes('Sakuraさん')).length, 1,
               'duplicate subscriber event should not repeat the alert');

  receive({
    source: youtubeFrame.contentWindow,
    origin: 'https://socialstream.ninja',
    data: { dataReceived: { overlayNinja: { type: 'youtube', event: 'new_follower', chatname: '', meta: {} } } }
  });
  assert.equal(env.elements.youtubeEventName.textContent, 'Sakura',
               'anonymous/private subscriber event must not invent a name');

  receive({
    source: youtubeFrame.contentWindow,
    origin: 'https://evil.example',
    data: { dataReceived: { overlayNinja: { type: 'youtube', event: 'new_follower', chatname: 'Spoofed', meta: {} } } }
  });
  assert.notEqual(env.elements.youtubeEventName.textContent, 'Spoofed',
                  'events from an untrusted origin must be ignored');
}

{
  const env = createEnvironment('?ssnSession=abc123&subscriberAlerts=off&japaneseVoice=off&youtubeStats=off');
  const youtubeFrame = env.elements.youtubeChat.children[0];
  const receive = env.listeners.find(listener => listener.name === 'message').callback;
  receive({
    source: youtubeFrame.contentWindow,
    origin: 'https://socialstream.ninja',
    data: { dataReceived: { overlayNinja: { type: 'youtube', event: 'subscriber_update', meta: 999 } } }
  });
  receive({
    source: youtubeFrame.contentWindow,
    origin: 'https://socialstream.ninja',
    data: { dataReceived: { overlayNinja: { type: 'youtube', event: 'new_follower', chatname: 'Hidden', meta: { channelId: 'hidden' } } } }
  });
  assert.equal(env.elements.youtubeStats.hidden, true);
  assert.equal(env.elements.youtubeEventAlert.hidden, true);
  assert.equal(env.spoken.length, 0);
}

{
  const env = createEnvironment();
  const receive = env.listeners.find(listener => listener.name === 'message').callback;
  receive({ source: env.parentWindow, data: { victorianGothicTestAlert: 'subscriber' } });
  assert.equal(env.elements.youtubeEventName.textContent, 'Kanako');
  assert.ok(env.spoken.at(-1).text.includes('Kanakoさん'));
}

{
  const env = createEnvironment();
  assert.equal(env.selectors['.brand'].textContent, 'GHIEL');
  assert.equal(env.selectors['.brand'].textContentWrites, 0,
               'the default brand markup must remain untouched when no URL override is supplied');
}

{
  const env = createEnvironment('?brand=Custom%20Manor');
  assert.equal(env.selectors['.brand'].textContent, 'Custom Manor');
  assert.equal(env.selectors['.brand'].textContentWrites, 1,
               'a supplied brand override replaces the authored wordmark text once');
}


{
  const nextMinute = new Date();
  nextMinute.setMinutes(nextMinute.getMinutes() + 1);
  const time = [String(nextMinute.getHours()).padStart(2,'0'),String(nextMinute.getMinutes()).padStart(2,'0')].join(':');
  const events = [
    {time,message:'First scheduled event',duration:5,sound:false},
    {time,message:'Second scheduled event',duration:7,sound:false}
  ];
  const query = '?scheduledEvents=' + encodeURIComponent(JSON.stringify(events));
  const env = createEnvironment(query);
  assert.equal(env.elements.scheduledHorrorCopy.textContent,'First scheduled event',
               'the first configured event is displayed when its three-minute warning window is already open');
  assert.equal(env.intervals.length,2,'the overlay keeps one clock interval and one scheduled-events interval');
  const firstDisplay = env.timers.find(timer => timer.delay === 5000);
  assert.ok(firstDisplay,'the first event uses its configured five-second duration');
  firstDisplay.callback();
  assert.equal(env.elements.scheduledHorrorCopy.textContent,'Second scheduled event',
               'overlapping event warnings are queued rather than replacing one another');
  assert.equal(env.elements.scheduledHorrorAlert.hidden,false);
  assert.ok(env.timers.some(timer => timer.delay === 7000),
            'the second event uses its own configured seven-second duration');
}

console.log('Overlay app runtime smoke tests passed.');
