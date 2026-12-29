const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'update-check.js'), 'utf8');

function createEnvironment({ withObs = true, mediaPlaying = false } = {}) {
  let now = 100000;
  let remoteVersion = '20261207-release-v4';
  let status = { streaming: true, recording: false, replaybuffer: false, virtualcam: false };
  const messages = [];
  const warnings = [];
  const intervals = [];
  const listeners = {};
  let reloadCalls = 0;
  let reloadUrl = '';
  let timerId = 0;
  const elements = {
    mediaPlayerVideo: { paused: !mediaPlaying },
    mediaPlayerAudio: { paused: true },
    streamAlert: { classList: { contains: () => false } },
    breakingNews: { classList: { contains: () => false } },
    scheduledHorrorAlert: { hidden: true }
  };
  const window = {
    fetch: async () => ({ ok: true, async json() { return { version: remoteVersion }; } }),
    setInterval(callback, delay) { intervals.push({ callback, delay }); return intervals.length; },
    setTimeout(callback) { timerId += 1; return timerId; },
    clearTimeout() {},
    addEventListener(name, callback) {
      (listeners[name] ||= []).push(callback);
    },
    location: {
      href: 'https://kanakomaeda.github.io/victorian-gothic-obs/broadcast.html',
      replace(url) { reloadCalls += 1; reloadUrl = url; }
    }
  };
  if (withObs) {
    window.obsstudio = {
      getStatus(callback) { callback({ ...status }); }
    };
  }
  const context = {
    window,
    document: { getElementById(id) { return elements[id] || null; } },
    URL,
    Date: { now: () => now },
    console: {
      info(...args) { messages.push(args); },
      warn(...args) { warnings.push(args); }
    }
  };
  vm.runInNewContext(source, context, { filename: 'update-check.js' });

  return {
    window, intervals, listeners, messages, warnings, elements,
    setStatus(value) { status = value; },
    setNow(value) { now = value; },
    setRemoteVersion(value) { remoteVersion = value; },
    get reloadCalls() { return reloadCalls; },
    get reloadUrl() { return reloadUrl; }
  };
}

const tick = () => new Promise(resolve => setImmediate(resolve));

(async () => {
  const live = createEnvironment();
  await tick();
  assert.equal(live.intervals.length, 2, 'version polling and safe-state polling are scheduled');
  assert.equal(live.intervals[0].delay, 60 * 1000);
  assert.equal(live.intervals[1].delay, 5 * 1000);
  assert.equal(live.messages.length, 1, 'new version is announced once');

  await live.intervals[1].callback();
  assert.equal(live.reloadCalls, 0, 'active stream blocks automatic reload');

  live.listeners.obsStreamingStarted[0]();
  live.setStatus({ streaming: false, recording: false, replaybuffer: false, virtualcam: false });
  await live.intervals[1].callback();
  assert.equal(live.reloadCalls, 0, 'first confirmed idle check starts the safety countdown');
  live.setNow(115000);
  await live.intervals[1].callback();
  assert.equal(live.reloadCalls, 1, 'reload occurs only after 15 seconds of confirmed idle OBS outputs');
  assert.match(live.reloadUrl, /_vg_update=20261207-release-v4/);

  const recording = createEnvironment();
  await tick();
  recording.setStatus({ streaming: false, recording: true, replaybuffer: false, virtualcam: false });
  await recording.intervals[1].callback();
  assert.equal(recording.reloadCalls, 0, 'active recording blocks automatic reload');

  const playingMedia = createEnvironment({ mediaPlaying: true });
  await tick();
  playingMedia.setStatus({ streaming: false, recording: false, replaybuffer: false, virtualcam: false });
  await playingMedia.intervals[1].callback();
  assert.equal(playingMedia.reloadCalls, 0, 'playing overlay media blocks automatic reload');

  const unknownObsState = createEnvironment({ withObs: false });
  await tick();
  await unknownObsState.intervals[1].callback();
  assert.equal(unknownObsState.reloadCalls, 0, 'missing OBS status API fails closed');
  assert.equal(unknownObsState.warnings.length, 1, 'missing OBS status is explained once');

  console.log('OBS-aware safe update checker runtime tests passed.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
