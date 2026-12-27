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
    this.animationCalls = [];
    this.eventListeners = {};
    this.playCalls = 0;
    this.style = { setProperty(name, value) { this[name] = value; } };
  }
  animate(keyframes, options) {
    this.animationCalls.push({ keyframes, options });
    return { cancel() {} };
  }
  getAnimations() { return this.animationCalls.map(() => ({ cancel() {} })); }
  addEventListener(name, callback) { (this.eventListeners[name] ||= []).push(callback); }
  play() { this.playCalls += 1; return Promise.resolve(); }
  pause() { this.paused = true; }
  load() { this.loadCalls = (this.loadCalls || 0) + 1; }
  removeAttribute(name) { delete this[name]; }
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
  querySelector() { return null; }
}

function createEnvironment(search = '', reducedMotion = false, deferImageLoad = false) {
  const ids = [
    'overlay', 'streamAlert', 'streamAlertCopy',
    'clock', 'breakingNews', 'breakingCopy', 'ticker', 'tickerTrack',
    'flashLayer', 'flashImage',
    'scheduledHorrorAlert', 'scheduledHorrorCopy', 'scheduledCountdown', 'scheduledCountdownTime', 'scheduledCountdownAt', 'rotatingMessageDisplay', 'rotatingMessageText',
    'effectLayer', 'mediaPlayerPanel', 'mediaPlayerVideo', 'mediaPlayerAudio', 'mediaPlayerYouTubeFrame', 'mediaPlayerYouTube', 'mediaPlayerCaption', 'mediaPlayerPrevious', 'mediaPlayerNext'
  ];
  const elements = Object.fromEntries(ids.map(id => [id, new MockElement(
    id === 'tickerTrack' ? 'GAMING • TECHNOLOGY • LIVE UPDATES' : ''
  )]));
  elements.overlay.dataset.scene = 'broadcast';
  elements.tickerTrack.parentElement = { clientWidth: 500 };

  const selectors = {
    '.brand': new MockElement(''),
    '.brand-text': new MockElement(''),
    '.brand-logo': new MockElement(''),
    '.brand-intro': new MockElement(''),
    '.brand-intro-bats': new MockElement(''),
    '.ticker-title': new MockElement('THE GOTHIC GAZETTE'),
    '.game-window-label': new MockElement(''),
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
  const document = {
    baseURI: 'file:///C:/Victorian-Gothic-OBS/broadcast.html',
    title: '',
    getElementById(id) {
      assert.ok(elements[id], 'Unexpected element id: ' + id);
      return elements[id];
    },
    querySelector(selector) {
      assert.ok(selectors[selector], 'Unexpected selector: ' + selector);
      return selectors[selector];
    },
    createElement(tag) { return new MockElement(tag); },
    head: { append() { window.onYouTubeIframeAPIReady(); } }
  };
  const window = {
    location: { search, origin: 'null' },
    YT: {
      PlayerState: { ENDED: 0 },
      Player: function (mount, options) {
        this.videoId = '';
        this.loadCalls = [];
        this.playCalls = 0;
        this.pauseCalls = 0;
        this.muted = false;
        this.getVideoData = () => ({ video_id: this.videoId });
        this.loadVideoById = data => { this.videoId = data.videoId; this.loadCalls.push(data); };
        this.playVideo = () => { this.playCalls += 1; };
        this.pauseVideo = () => { this.pauseCalls += 1; };
        this.mute = () => { this.muted = true; };
        this.unMute = () => { this.muted = false; };
        this.seekTo = () => {};
        this.events = options.events;
        window.youtubeMockPlayer = this;
      }
    },
    parent: parentWindow,
    setTimeout(callback, delay) { timers.push({ callback, delay }); return timers.length; },
    clearTimeout(id) { if (timers[id - 1]) timers[id - 1].cancelled = true; },
    clearInterval(id) { if (intervals[id - 1]) intervals[id - 1].cancelled = true; },
    setInterval(callback, delay) { intervals.push({ callback, delay }); return intervals.length; },
    addEventListener(name, callback) { listeners.push({ name, callback }); },
    matchMedia(query) {
      assert.equal(query, '(prefers-reduced-motion: reduce)');
      return motionPreference;
    }
  };
  const context = {
    document, window, URL, URLSearchParams, Image: ImageClass,
    Math, Date: MockDate, performance: { now: () => now }, Number, String, Array, Object, Set, RegExp
  };
  vm.runInNewContext(appSource, context, { filename: 'app.js' });
  return { elements, selectors, timers, intervals, listeners, motionListeners, pendingImages, document, window, parentWindow, setNow(value) { now = value; } };
}

{
  const rotating = createEnvironment('?message1=First%20message&message2=Second%20message&message3=Third%20message');
  assert.equal(rotating.elements.rotatingMessageDisplay.hidden, false, 'message frame appears when messages are configured');
  assert.equal(rotating.elements.rotatingMessageText.textContent, 'First message', 'first message is shown immediately');
  const rotationTimer = rotating.intervals.find(timer => timer.delay === 4000);
  assert.ok(rotationTimer, 'message rotation uses the four-second interval');
  rotationTimer.callback();
  assert.equal(rotating.elements.rotatingMessageText.textContent, 'First message', 'outgoing message remains during the first half of the crossfade');
  assert.ok(rotating.elements.rotatingMessageText.classList.contains('is-changing'), 'outgoing message fades out');
  const transitionTimer = rotating.timers.find(timer => timer.delay === 1500);
  assert.ok(transitionTimer, 'message swaps at the 1.5-second midpoint of a three-second transition');
  transitionTimer.callback();
  assert.equal(rotating.elements.rotatingMessageText.textContent, 'Second message', 'new message appears at the crossfade midpoint');
  assert.equal(rotating.elements.rotatingMessageText.classList.contains('is-changing'), false, 'new message fades in during the second half of the transition');
  rotationTimer.callback();
  rotating.timers.filter(timer => timer.delay === 1500).at(-1).callback();
  assert.equal(rotating.elements.rotatingMessageText.textContent, 'Third message', 'third message appears after two intervals');
  rotationTimer.callback();
  rotating.timers.filter(timer => timer.delay === 1500).at(-1).callback();
  assert.equal(rotating.elements.rotatingMessageText.textContent, 'First message', 'message rotation loops back to the first message');
  const noMessages = createEnvironment();
  assert.equal(noMessages.elements.rotatingMessageDisplay.hidden, true, 'message frame stays hidden when all three messages are blank');

  const env = createEnvironment();
  assert.equal(env.elements.overlay.dataset.scene, 'broadcast');
  assert.equal(env.document.title, 'Victorian Gothic — Broadcast Studio');
  assert.equal(env.selectors['.camera-column'].hidden, false);
  assert.equal(env.selectors['.status-panel'].hidden, false);
  assert.equal(env.elements.ticker.children.length, 0);
  assert.equal(env.elements.tickerTrack.children.length, 2);
  assert.equal(env.elements.tickerTrack.children[0].textContent, env.elements.tickerTrack.children[1].textContent);
  assert.equal(env.elements.overlay.style['--camera-width'], '330px');
  assert.equal(env.elements.overlay.style['--camera-height'], '270px');
  assert.equal(env.intervals.length, 2, 'the visible elapsed clock and idle scheduled-events watcher run by default');
  assert.equal(env.intervals[0].delay, 1000);
  assert.equal(env.elements.clock.textContent, '00:00:00');
  env.setNow(3661000);
  env.intervals[0].callback();
  assert.equal(env.elements.clock.textContent, '01:01:01', 'ON AIR timer displays elapsed time, not wall-clock time');
  env.setNow(360000000);
  env.intervals[0].callback();
  assert.equal(env.elements.clock.textContent, '100:00:00', 'elapsed timer supports streams longer than 99 hours');
  const media = createEnvironment('?preview=1&mediaPlaylist=' + encodeURIComponent(JSON.stringify([{id:'sample-1',title:'Sample loop',url:'https://media.example/video.mp4'}])));
  assert.equal(media.elements.mediaPlayerPanel.hidden, false, 'media panel is shown when the preview playlist has a video');
  assert.equal(media.elements.mediaPlayerVideo.src, 'https://media.example/video.mp4', 'the selected video URL is assigned to the player');
  assert.equal(media.elements.mediaPlayerVideo.muted, true, 'autoplay starts muted for browser/OBS autoplay policies');
  assert.equal(media.elements.mediaPlayerCaption.textContent, 'Sample loop', 'the media caption reflects the selected playlist item');
  assert.equal(media.elements.mediaPlayerVideo.playCalls, 1, 'the first playlist item is started automatically');
  media.elements.mediaPlayerVideo.eventListeners.ended[0]();
  assert.equal(media.elements.mediaPlayerVideo.playCalls, 2, 'the ended handler advances and starts the next loop item');
  const audioOnly = createEnvironment('?preview=1&mediaType=audio&mediaPlaylist=' + encodeURIComponent(JSON.stringify([{id:'sample-audio',title:'Sample MP3',url:'https://media.example/sample.mp3'}])));
  assert.equal(audioOnly.elements.mediaPlayerPanel.hidden, false, 'the media panel is shown for the selected MP3 playlist');
  assert.equal(audioOnly.elements.mediaPlayerAudio.hidden, false, 'the audio player is visible for MP3 playlist');
  assert.equal(audioOnly.elements.mediaPlayerVideo.hidden, true, 'the video player is hidden for MP3 playlist');
  assert.equal(audioOnly.elements.mediaPlayerAudio.src, 'https://media.example/sample.mp3', 'the MP3 URL is assigned to the audio player');
  assert.equal(audioOnly.elements.mediaPlayerAudio.muted, true, 'Control Panel preview keeps MP3 audio muted');
  assert.equal(audioOnly.elements.mediaPlayerAudio.playCalls, 1, 'the MP3 playlist starts automatically');
  assert.equal(audioOnly.elements.mediaPlayerVideo.paused, true, 'video remains paused while MP3 playlist is active');
  assert.equal(audioOnly.elements.mediaPlayerVideo.src, undefined, 'video source is cleared while MP3 playlist is active');
  const videoOnly = createEnvironment('?preview=1&mediaType=video&mediaPlaylist=' + encodeURIComponent(JSON.stringify([{id:'sample-video',title:'Sample video',url:'https://media.example/next.mp4'}])));
  assert.equal(videoOnly.elements.mediaPlayerVideo.hidden, false, 'the video player is visible for video playlist');
  assert.equal(videoOnly.elements.mediaPlayerAudio.hidden, true, 'the audio player is hidden for video playlist');
  assert.equal(videoOnly.elements.mediaPlayerAudio.paused, true, 'MP3 remains paused while video playlist is active');
  assert.equal(videoOnly.elements.mediaPlayerAudio.src, undefined, 'MP3 source is cleared while video playlist is active');
  const youtube = createEnvironment('?preview=1&mediaType=video&mediaPlaylist=' + encodeURIComponent(JSON.stringify([
    {id:'youtube-item',type:'youtube',youtubeId:'FL1VJLFYRbg',title:'YouTube test',url:'https://www.youtube.com/watch?v=FL1VJLFYRbg'}
  ])));
  assert.equal(youtube.elements.mediaPlayerPanel.hidden, false, 'YouTube playlist item is accepted by the preview player');
  assert.equal(youtube.elements.mediaPlayerCaption.textContent, 'YouTube test', 'YouTube item title is applied');
  assert.equal(youtube.elements.mediaPlayerYouTubeFrame.hidden, false, 'YouTube iframe frame is shown for a YouTube playlist item');
  assert.equal(youtube.elements.mediaPlayerVideo.hidden, true, 'native video player is hidden while YouTube is active');
  assert.equal(youtube.elements.mediaPlayerVideo.src, undefined, 'native video source is cleared while YouTube is active');
  youtube.window.youtubeMockPlayer.events.onReady();
  assert.equal(youtube.window.youtubeMockPlayer.muted, true, 'YouTube Control Panel preview is muted');
  assert.equal(youtube.window.youtubeMockPlayer.loadCalls[0].videoId, 'FL1VJLFYRbg', 'YouTube IFrame API receives the selected video ID');
  assert.equal(youtube.elements.mediaPlayerCaption.textContent, 'YouTube test');

  const brokenFirstMp3 = createEnvironment('?preview=1&mediaType=audio&mediaPlaylist=' + encodeURIComponent(JSON.stringify([
    {id:'empty-audio',mediaKind:'audio',title:'Empty MP3',url:'https://media.example/empty.mp3'},
    {id:'valid-audio',mediaKind:'audio',title:'Valid MP3',url:'https://media.example/valid.mp3'}
  ])));
  assert.equal(brokenFirstMp3.elements.mediaPlayerAudio.src, 'https://media.example/empty.mp3');
  brokenFirstMp3.elements.mediaPlayerAudio.eventListeners.error[0]();
  assert.equal(brokenFirstMp3.elements.mediaPlayerAudio.src, 'https://media.example/valid.mp3',
               'a failed empty MP3 is skipped so the next valid audio item can autoplay');
  assert.equal(brokenFirstMp3.elements.mediaPlayerAudio.playCalls, 2,
               'the next MP3 starts automatically after the empty file fails');
  assert.equal(brokenFirstMp3.elements.mediaPlayerCaption.textContent, 'Valid MP3');
  brokenFirstMp3.elements.mediaPlayerNext.eventListeners.click[0]();
  assert.equal(brokenFirstMp3.elements.mediaPlayerAudio.src, 'https://media.example/valid.mp3',
               'manual navigation skips a previously failed media item');
  assert.equal(env.elements.tickerTrack.style['--ticker-window-width'], '500px', 'ticker travel includes the visible ticker window width');
  assert.ok(Number.parseFloat(env.elements.tickerTrack.style['--ticker-animation-duration']) > 0,
            'ticker duration is a positive value derived from segment width and configured pixel velocity');
  const slowEnv = createEnvironment('?tickerPixelsPerSecond=10');
  const fastEnv = createEnvironment('?tickerPixelsPerSecond=120');
  assert.ok(Number.parseFloat(slowEnv.elements.tickerTrack.style['--ticker-animation-duration']) >
            Number.parseFloat(fastEnv.elements.tickerTrack.style['--ticker-animation-duration']),
            'lower pixel velocity means a longer duration');
}

{
  const env = createEnvironment(
    '?scene=broadcast&camera=off&status=off&ticker=off' +
    '&alert=%3Cscript%3Ebad%3C%2Fscript%3E&alertType=warning&alertSeconds=999' +
    '&breaking=1&headline=%3Cimg%20src%3Dx%3E&breakingSeconds=0' +
    '&cameraWidth=9999&cameraHeight=1&centerLabel=My%20Studio'
  );
  assert.equal(env.elements.overlay.dataset.scene, 'broadcast');
  assert.equal(env.document.title, 'Victorian Gothic — Broadcast Studio');
  assert.equal(env.selectors['.camera-column'].hidden, true);
  assert.equal(env.selectors['.status-panel'].hidden, true);
  assert.equal(env.intervals.length, 1,
               'a hidden status panel skips the clock but keeps the scheduled-events watcher active');
  assert.equal(env.elements.overlay.classList.contains('camera-hidden'), true);
  assert.equal(env.elements.overlay.classList.contains('has-stream-alert'), true);
  assert.equal(env.elements.ticker.hidden, true);
  assert.equal(env.elements.streamAlertCopy.textContent, '<script>bad</script>');
  assert.equal(env.elements.streamAlert.dataset.type, 'warning');
  assert.equal(env.elements.breakingCopy.textContent, '<img src=x>');
  assert.equal(env.elements.breakingNews.classList.contains('is-visible'), true);
  assert.equal(env.elements.overlay.style['--camera-width'], '520px');
  assert.equal(env.elements.overlay.style['--camera-height'], '120px');
  assert.equal(env.timers.length, 1);
  assert.equal(env.timers[0].delay, 60000);
}

{
  const env = createEnvironment('?camera=off');
  assert.equal(env.selectors['.camera-column'].hidden, true);
  assert.equal(env.selectors['.status-panel'].hidden, false);
  assert.equal(env.intervals.length, 1,
               'a hidden camera column skips the clock but keeps the scheduled-events watcher active');
}

{
  for (const scene of ['broadcast', 'gaming']) {
    for (const cameraOff of [false, true]) {
      const query = '?scene=' + scene + (cameraOff ? '&camera=off' : '');
      const env = createEnvironment(query);
      const root = env.elements.overlay;
      assert.equal(root.dataset.scene, 'broadcast', 'the retired Gaming scene cannot be selected');
      assert.equal(env.selectors['.camera-column'].hidden, cameraOff,
                   scene + ' camera visibility');
      assert.equal(root.classList.contains('camera-hidden'), cameraOff,
                   scene + ' camera layout class');
    }
  }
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
  const env = createEnvironment('?brand=GHIEL');
  const logo = env.selectors['.brand-logo'];
  assert.equal(logo.hidden, false, 'GHIEL logo remains visible as a static brand mark');
  assert.equal(env.selectors['.brand-text'].hidden, true, 'GHIEL uses the logo rather than text fallback');
  assert.equal(env.timers.length, 0, 'Static GHIEL branding must not schedule an intro or animation timer');
  assert.equal(logo.animationCalls.length, 0, 'Static GHIEL branding does not use the Web Animations API');
  assert.equal(env.elements.overlay.classList.contains('brand-intro-running'), false);
  assert.equal(env.elements.overlay.classList.contains('brand-loop-running'), false);
  assert.equal(env.elements.overlay.classList.contains('brand-reveal'), false);
}

{
  const env = createEnvironment(
    '?brand=%20%3Csvg%3EBrand%3C%2Fsvg%3E' +
    '&tickerLabel=%3Cb%3ENews%3C%2Fb%3E' +
    '&gameLabel=%3Cimg%3EGame' +
    '&cameraLabel=' + 'C'.repeat(60)
  );
  assert.equal(env.selectors['.brand-text'].textContent, '<svg>Brand</svg>',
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
  const env = createEnvironment();
  assert.equal(env.selectors['.brand-text'].textContent, '');
  assert.equal(env.selectors['.game-window-label'].textContent, '');
  assert.equal(env.selectors['.brand-text'].textContentWrites, 0,
               'an unset optional brand remains blank when no URL override is supplied');
  assert.equal(env.selectors['.game-window-label'].textContentWrites, 0,
               'an unset optional center label remains blank when no URL override is supplied');
}

{
  const env = createEnvironment('?brand=Custom%20Manor');
  assert.equal(env.selectors['.brand-text'].textContent, 'Custom Manor');
  assert.equal(env.selectors['.brand-text'].textContentWrites, 1,
               'a supplied brand override replaces the authored wordmark text once');
}



{
  const env = createEnvironment();
  assert.equal(env.elements.scheduledCountdown.hidden, true,
               'the countdown stays hidden when no Scheduled Event Messages are configured');
}

{
  const env = createEnvironment();
  const nextMinute = new Date();
  nextMinute.setMinutes(nextMinute.getMinutes() + 1);
  const time = [String(nextMinute.getHours()).padStart(2,'0'),String(nextMinute.getMinutes()).padStart(2,'0')].join(':');
  env.window.victorianGothicSetScheduledEvents([{time,message:'Countdown event',duration:5,sound:false}]);
  assert.equal(env.elements.scheduledCountdown.hidden, false,
               'the countdown appears when a scheduled event is configured');
  assert.equal(env.elements.scheduledCountdownAt.textContent, 'AT ' + time,
               'the countdown identifies the next scheduled event time');
  assert.match(env.elements.scheduledCountdownTime.textContent, /^\d{2}:\d{2}:\d{2}$/,
               'the countdown uses an HH:MM:SS display');
}

{
  const env = createEnvironment();
  const nextMinute = new Date();
  nextMinute.setMinutes(nextMinute.getMinutes() + 1);
  const time = [String(nextMinute.getHours()).padStart(2,'0'),String(nextMinute.getMinutes()).padStart(2,'0')].join(':');
  env.window.victorianGothicSetScheduledEvents([
    {time,message:'Live shared event update',duration:5,sound:false}
  ]);
  assert.equal(env.elements.scheduledHorrorCopy.textContent,'Live shared event update',
               'a scheduled event received from live shared settings is displayed without reloading the overlay');
  assert.equal(env.elements.scheduledHorrorAlert.hidden,false,
               'live shared event updates immediately run the scheduler');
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

{
  const env = createEnvironment('?brand=%20&gameLabel=');
  assert.equal(env.selectors['.brand-text'].textContent, '');
  assert.equal(env.selectors['.brand'].hidden, true,
               'whitespace-only brand overrides hide the brand element');
  assert.equal(env.selectors['.game-window-label'].textContent, '');
  assert.equal(env.selectors['.game-window-label'].hidden, true,
               'empty center-label overrides hide the label element');
}

{
  const env = createEnvironment('?brand=GHIEL');
  assert.equal(env.elements.overlay.classList.contains('brand-intro-running'), false,
               'the configured brand remains static without an intro animation');
  assert.equal(env.elements.overlay.classList.contains('brand-loop-running'), false,
               'the configured brand does not start a looping animation');
  assert.equal(env.elements.overlay.classList.contains('brand-reveal'), false,
               'the configured brand does not use an animated reveal');
  assert.equal(env.timers.some(timer => timer.delay === 4500), false,
               'no bat lead-in timer is scheduled for the static brand');
}

console.log('Overlay app runtime smoke tests passed.');

// Scheduled countdown regression coverage is included above.
