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
assert.match(read('styles.css'), /data-effect="mist"/);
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
  assert.ok(effectCss.includes('data-effect="' + preset + '"'), 'Missing visual treatment for ' + preset);
}
assert.ok(gamingHtml.includes('styles.css?v=20261205-instanced-flames'));
assert.ok(broadcastHtml.includes('styles.css?v=20261205-instanced-flames'));
assert.ok(gamingHtml.includes('app.js?v=20261205-instanced-flames'));
assert.ok(broadcastHtml.includes('app.js?v=20261205-instanced-flames'));
assert.ok(panelHtml.includes('control-panel.js?v=20261205-empty-labels'));
assert.ok(effectCss.includes('.effect-layer[data-effect="cinematic"] {\n  mix-blend-mode:normal;'));


assert.match(appJs, /three@0\.180\.0\/build\/three\.module\.js/);
assert.match(appJs, /new THREE\.WebGLRenderer/);
assert.match(appJs, /new THREE\.PerspectiveCamera/);
assert.match(appJs, /ShaderMaterial/);
assert.match(appJs, /threejs-webgl/);
assert.doesNotMatch(appJs, /getContext\('2d'/);
assert.ok(gamingHtml.includes('app.js?v=20261205-instanced-flames'));
assert.ok(broadcastHtml.includes('app.js?v=20261205-instanced-flames'));
assert.ok(effectCss.includes('.webgl-effect-canvas'));
assert.ok(effectCss.includes('.effect-layer.depth-engine::before,\n.effect-layer.depth-engine::after { content: ""; display: block; }'),
  'The original CSS preset effects must remain visible beneath the WebGL canvas.');
assert.ok(effectCss.includes('mix-blend-mode: screen !important;'),
  'WebGL and CSS effects must retain the overlay screen blend.');

console.log('Supabase control-panel, realtime sync, cache-busting, and all effect preset checks passed.');

assert.match(appJs, /uPointScale:\{value:overlayEffect === 'embers' \? 42 : 34\}/);
assert.match(appJs, /overlayEffect === 'embers' \? random\(0\.18,0\.42\)/);
assert.match(appJs, /gl_PointSize = clamp\(aSize \* uPointScale \/ max\(1\.0, -mv\.z\), 1\.0, 58\.0\)/);
assert.ok(effectCss.includes('drop-shadow(0 0 18px rgba(255,130,58,.72))'));

assert.match(appJs, /uniform float uEmber;/);
assert.ok(appJs.includes('flameInstances = new THREE.InstancedMesh(flameGeometry, flameMaterial, flameCount);'));\nassert.ok(appJs.includes('float width = mix(0.27, 0.004, pow(y, 0.92));'));\nassert.ok(appJs.includes('float flicker = 0.84 + 0.16 * sin(uTime * 8.0 + vSeed * 19.0);'));\nassert.ok(appJs.includes('flameInstances.instanceMatrix.needsUpdate = true;'));
assert.match(appJs, /new THREE\.LineSegments/);
assert.match(appJs, /emberTrailGeometry\.attributes\.position\.needsUpdate=true/);
assert.match(appJs, /trailLength:random\(0\.22,0\.85\)/);
assert.ok(effectCss.includes('effect-embers-rise'));
