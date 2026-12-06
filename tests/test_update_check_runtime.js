const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'update-check.js'), 'utf8');
let remoteVersion = '20261207-release-v3';
const messages = [];
const intervals = [];
let reloadCalls = 0;
const window = {
  fetch: async () => ({ ok: true, async json() { return { version: remoteVersion }; } }),
  setInterval(callback, delay) { intervals.push({ callback, delay }); return intervals.length; },
  location: {
    replace() { reloadCalls += 1; },
    reload() { reloadCalls += 1; }
  }
};
const context = {
  window,
  URL,
  Date,
  console: { info(...args) { messages.push(args); }, warn() {} }
};

(async () => {
  vm.runInNewContext(source, context, { filename: 'update-check.js' });
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(intervals.length, 1, 'the update checker schedules one recurring check');
  assert.equal(intervals[0].delay, 60 * 1000, 'updates are checked every 60 seconds');
  assert.equal(messages.length, 1, 'a detected update is announced');
  assert.equal(reloadCalls, 0, 'detecting an update never reloads OBS automatically');

  await intervals[0].callback();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(messages.length, 1, 'the same available version is not announced repeatedly');
  assert.equal(reloadCalls, 0, 'repeated checks never reload OBS');

  remoteVersion = '20261208-release-v4';
  await intervals[0].callback();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(messages.length, 2, 'a different release is announced once');
  assert.equal(reloadCalls, 0, 'a newer release still cannot trigger an automatic reload');

  console.log('Safe overlay update checker runtime tests passed.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
