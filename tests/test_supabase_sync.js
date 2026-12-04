const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const panelHtml = read('control-panel.html');
const panelJs = read('control-panel.js');
const appJs = read('app.js');
const gamingHtml = read('index.html');
const broadcastHtml = read('broadcast.html');

assert.match(panelHtml, /@supabase\/supabase-js@2\.120\.0/);
assert.match(panelHtml, /id="loginButton"/);
assert.match(panelHtml, /id="logoutButton"/);
assert.match(panelJs, /kanak0\.ma3da@gmail\.com/);
assert.match(panelJs, /signInWithOtp/);
assert.match(panelJs, /emailRedirectTo:\s*CONTROL_PANEL_URL/);
assert.match(panelJs, /from\('overlay_settings'\)\.upsert/);
assert.match(panelJs, /preview\.searchParams\.set\('preview', '1'\)/);
assert.match(read('styles.css'), /Layered, low-contrast fog banks/);
assert.match(read('styles.css'), /effect-mist-sweep/);
assert.match(appJs, /postgres_changes/);
assert.match(appJs, /victorian-gothic-overlay-settings/);
assert.match(appJs, /from\('overlay_settings'\)/);
assert.match(appJs, /get\('preview'\)\s*!==\s*'1'/);
for (const html of [gamingHtml, broadcastHtml]) {
  assert.match(html, /@supabase\/supabase-js@2\.120\.0/);
}

const effectCss = read('styles.css');
for (const preset of ['mist','embers','blood-rain','moonlight','arcane-runes','lightning','glitch','snow','cinematic']) {
  assert.match(effectCss, new RegExp('data-effect="\\\\?' + preset.replace('-', '\\\\-') + '"'));
}
assert.match(gamingHtml, /styles\\.css\\?v=20261205-effects/);
assert.match(broadcastHtml, /styles\\.css\\?v=20261205-effects/);
assert.match(effectCss, /data-effect="cinematic"\\] \\{\\s*mix-blend-mode:normal/);

console.log('Supabase control-panel, realtime sync, cache-busting, and all effect preset checks passed.');
