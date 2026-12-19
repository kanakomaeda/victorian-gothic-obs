const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const panelHtml = read('control-panel.html');
const panelJs = read('control-panel.js');
const appJs = read('app.js');
const broadcastHtml = read('broadcast.html');
const newsJs = read('news.js');

assert.match(panelHtml, /@supabase\/supabase-js@2\.120\.0/);
assert.match(panelHtml, /id="loginButton"/);
assert.match(panelHtml, /id="logoutButton"/);
assert.match(panelHtml, /id="tickerPixelsPerSecond" type="range" min="10" max="120" step="5" value="60"/);
assert.match(panelJs, /tickerPixelsPerSecond:60/);
assert.match(panelJs, /p\.set\('tickerPixelsPerSecond', d\.tickerPixelsPerSecond\)/);
assert.match(panelJs, /tickerSpeedOut/);
assert.ok(appJs.includes('tickerPixelsPerSecond:settings.tickerPixelsPerSecond ?? 60'));
assert.match(newsJs, /boundedNumber\('tickerPixelsPerSecond', 60, 10, 120\)/);
assert.match(panelJs, /kanak0\.ma3da@gmail\.com/);
assert.match(panelJs, /signInWithOtp/);
assert.match(panelJs, /emailRedirectTo:\s*CONTROL_PANEL_URL/);
assert.match(panelJs, /from\('overlay_settings'\)\.upsert/);
assert.match(panelJs, /preview\.searchParams\.set\('preview', '1'\)/);
assert.ok(panelJs.includes("JSON.stringify(d.scheduledEvents)"), 'Scheduled messages must be encoded into the control-panel URL.');
assert.ok(!panelHtml.includes('scheduledRepeatInterval') && !panelHtml.includes('Repeat interval'), 'The Control Panel must not expose a repeat interval.');
assert.ok(panelJs.includes('repeatInterval'), 'Legacy repeat settings must be stripped when restoring saved scheduled events.');
assert.ok(!appJs.includes('repeatMinutes') && !appJs.includes('intervalMs'), 'The overlay must not repeat scheduled announcements.');
assert.ok(appJs.includes('const target = anchor'), 'The overlay must schedule each announcement once at its configured daily time.');
assert.ok(appJs.includes('JSON.stringify(settings.scheduledEvents)'), 'Scheduled messages must sync from cloud settings to the live OBS overlay.');
assert.match(appJs, /postgres_changes/);
assert.match(appJs, /victorian-gothic-overlay-settings/);
assert.match(appJs, /from\('overlay_settings'\)/);
assert.match(appJs, /get\('preview'\)\s*!==\s*'1'/);
for (const html of [broadcastHtml]) {
  assert.match(html, /@supabase\/supabase-js@2\.120\.0/);
}

const effectCss = read('styles.css');
for (const preset of ['embers','blood-rain','moonlight','arcane-runes','lightning','glitch','snow','cinematic']) {
  assert.ok(effectCss.includes('data-effect="' + preset + '"'), 'Missing visual treatment for ' + preset);
}
assert.ok(broadcastHtml.includes('styles.css?v=20261220-kanako-banner-v1'));
assert.ok(panelHtml.includes('id="kanakoBannerEnabled"'));
assert.ok(panelHtml.includes('id="kanakoBannerPosition"'));
assert.ok(panelHtml.includes('id="kanakoBannerWidth"'));
assert.ok(panelHtml.includes('id="kanakoBannerBottom"'));
assert.ok(panelJs.includes("p.set('kanakoBanner', d.kanakoBannerEnabled ? '1' : '0')"));
assert.ok(panelJs.includes("p.set('kanakoBannerPosition'"));
assert.ok(appJs.includes('window.victorianGothicSetKanakoBannerSettings(settings')));
assert.ok(appJs.includes("kanakoBanner:settings.kanakoBannerEnabled === false ? '0' : '1'"));

assert.ok(broadcastHtml.includes('styles.css?v=20261220-kanako-banner-v1'));
assert.ok(broadcastHtml.includes('app.js?v=20261213-rotating-message-display-v8'));
assert.ok(broadcastHtml.includes('id="mediaPlayerAudio"'), 'Broadcast overlay includes the MP3 audio player.');
assert.ok(broadcastHtml.includes('app.js?v=20261213-rotating-message-display-v8'));




assert.ok(broadcastHtml.includes('news.js?v=20261206-gazette-full-width-v1'));
assert.ok(broadcastHtml.includes('news.js?v=20261206-gazette-full-width-v1'));
assert.ok(effectCss.includes('.effect-layer[data-effect="cinematic"] {\n  mix-blend-mode:normal;'));


assert.match(appJs, /three@0\.180\.0\/build\/three\.module\.js/);
assert.match(appJs, /new THREE\.WebGLRenderer/);
assert.match(appJs, /new THREE\.PerspectiveCamera/);
assert.match(appJs, /ShaderMaterial/);
assert.match(appJs, /threejs-webgl/);
assert.match(appJs, /moonCanvas\.getContext\('2d'\)/, 'The 2D canvas is used only to generate the lunar surface texture; scene rendering remains WebGL.');
assert.ok(broadcastHtml.includes('app.js?v=20261213-rotating-message-display-v8'));
assert.ok(broadcastHtml.includes('app.js?v=20261213-rotating-message-display-v8'));
assert.ok(effectCss.includes('.webgl-effect-canvas'));
assert.ok(effectCss.includes('.effect-layer.depth-engine::before,\n.effect-layer.depth-engine::after { content: ""; display: block; }'),
  'The original CSS preset effects must remain visible beneath the WebGL canvas.');
assert.ok(effectCss.includes('mix-blend-mode: screen !important;'),
  'WebGL and CSS effects must retain the overlay screen blend.');


assert.ok(!panelHtml.includes('Japanese Voice'));
assert.ok(!panelJs.includes('Japanese Voice'));
assert.ok(!appJs.includes('SpeechSynthesisUtterance'));

console.log('Control-panel authentication, settings sync, cache-busting, and all effect preset checks passed.');

assert.ok(appJs.includes("particles.visible = overlayEffect !== 'blood-rain';"), 'Blood Rain should not render the old point sprites.');
assert.match(appJs, /overlayEffect === 'embers' \? random\(0\.18,0\.42\)/);
assert.match(appJs, /gl_PointSize = clamp\(aSize \* uPointScale \/ max\(1\.0, -mv\.z\), 2\.0, 108\.0\)/);
assert.ok(effectCss.includes('drop-shadow(0 0 18px rgba(255,130,58,.72))'));

assert.match(appJs, /uniform float uEmber;/);
assert.ok(appJs.includes('flameInstances = new THREE.InstancedMesh(flameGeometry, flameMaterial, flameCount);'));
assert.ok(appJs.includes('float width = mix(0.27, 0.004, pow(y, 0.92));'));
assert.ok(appJs.includes('float flicker = 0.84 + 0.16 * sin(uTime * 8.0 + vSeed * 19.0);'));
assert.ok(appJs.includes('flameInstances.instanceMatrix.needsUpdate = true;'));
assert.match(appJs, /new THREE\.LineSegments/);
assert.match(appJs, /emberTrailGeometry\.attributes\.position\.needsUpdate=true/);
assert.match(appJs, /trailLength:random\(0\.22,0\.85\)/);
assert.ok(effectCss.includes('effect-embers-rise'));

assert.ok(appJs.includes('rainInstances = new THREE.InstancedMesh(rainGeometry, rainMaterial, rainCount);'), 'Blood Rain should use individual 3D droplet meshes.');
assert.ok(appJs.includes('const rainDrops = [];'), 'Blood Rain should keep independent droplet motion and depth.');
assert.ok(appJs.includes('rainMaterial.uniforms.uTime.value = t;'), 'Blood Rain droplets should animate naturally.');
assert.ok(appJs.includes('drop.y -= drop.fall * dt * speed;'), 'Blood Rain droplets should fall independently.');
assert.ok(appJs.includes('float roundedHead = exp(-pow((y - 0.105) * 11.0, 2.0))'), 'Blood Rain droplets should have a rounded leading edge.');
assert.ok(!effectCss.includes('rgba(246,35,70,.72)'), 'Remove the old bright red CSS line effect.');
assert.ok(!effectCss.includes('rgba(194,24,53,.16)'), 'Remove the old repeated red streak overlay.');

assert.ok(appJs.includes('const moonBeams=[];'), 'Moonlight should track its reflection and dust layers.');
assert.ok(appJs.includes('new THREE.ShaderMaterial({'), 'Moonlight should use a volumetric shader material.');
assert.ok(appJs.includes('moonBeams.push(reflection)'), 'Moonlight should include the broken water reflection.');
assert.ok(!appJs.includes('const beamSpecs='), 'Moonlight should not add artificial cone-shaped light shafts.');
assert.ok(appJs.includes('new THREE.PlaneGeometry(4.8,7.8,1,1)'), 'Moonlight reflection should be narrow and vertically aligned below the moon.');
assert.ok(appJs.includes('reflection.position.set(13.6,-2.35,-7.4)'), 'Moonlight reflection should sit below the moon.');
assert.ok(!appJs.includes('const moonDustCount='), 'Moonlight should avoid decorative floating dust.');
assert.ok(appJs.includes('moonBeams.forEach((beam,i)=>'), 'Moonlight reflection should animate subtly.');
assert.ok(effectCss.includes('radial-gradient'), 'Moonlight CSS fallback should use a soft radial glow.');

assert.ok(broadcastHtml.includes('brand-intro-bats'));
assert.ok(broadcastHtml.includes('brand-intro-bats'));
assert.ok(appJs.includes("overlayRoot.classList.add('brand-intro-running')"));
assert.ok(appJs.includes("if (loop) overlayRoot.classList.add('brand-loop-running')"));
assert.ok(appJs.includes("overlayRoot.classList.add('brand-reveal')"));
assert.ok(!appJs.includes('element.animate('), 'GHIEL reveal must use the CSS class path consistently in OBS.');
assert.ok(appJs.includes("playBrandIntro(root, Boolean(brand), isGhielLogo)"));
assert.ok(appJs.includes("}, 4500);"));
assert.ok(appJs.includes("window.history.replaceState(null,'',target.toString())"));
assert.ok(effectCss.includes('@keyframes ghiel-brand-zoom-in'));
assert.ok(!effectCss.includes('@keyframes ghiel-brand-zoom-out'));
assert.ok(effectCss.includes('@keyframes ghiel-bat-atmosphere'));
assert.ok(!effectCss.includes('.brand-intro-smoke'), 'Header smoke layer must be removed.');
assert.ok(!effectCss.includes('data-effect=\"mist\"'), 'The retired fog preset must be removed.');
assert.ok(effectCss.includes('display:none !important;'));
assert.ok(effectCss.includes('.brand-loop-running .brand-intro-bats { opacity:1; animation:none; }'));
assert.ok(!effectCss.includes('brand-loop-running .brand-intro-smoke i { animation:'));
assert.ok(!effectCss.includes('@keyframes ghiel-bat-cross'), 'Obsolete span-based bat animation CSS must stay removed.');

assert.ok(broadcastHtml.includes('assets/images/ghiel-logo.png'));
assert.ok(broadcastHtml.includes('assets/images/ghiel-logo.png'));
assert.ok(broadcastHtml.includes('brand-intro-bats'));
assert.ok(broadcastHtml.includes('brand-intro-bats'));
assert.ok(appJs.includes("window.history.replaceState(null,'',target.toString())"));
assert.ok(!appJs.includes("window.location.replace(nextUrl)"));
assert.ok(appJs.includes("const isGhielLogo = brand.toUpperCase() === 'GHIEL';"));
assert.ok(!effectCss.includes('@keyframes ghiel-bat-cross'), 'Obsolete span-based bat animation CSS must stay removed.');
assert.ok(effectCss.includes('@keyframes ghiel-bat-atmosphere'));

assert.ok(effectCss.includes('@keyframes ghiel-bat-atmosphere'));
assert.ok(!effectCss.includes('@keyframes ghiel-smoke-billow'));
assert.ok(!effectCss.includes('@keyframes ghiel-smoke-curl'));
assert.ok(!broadcastHtml.includes('brand-intro-smoke'));
assert.ok(!broadcastHtml.includes('brand-intro-smoke'));
assert.ok(!broadcastHtml.includes('<i></i>'));
assert.ok(!broadcastHtml.includes('<i></i>'));

assert.ok(!appJs.includes('initGhielBats'), 'The unused legacy GHIEL WebGL renderer must stay removed.');
assert.ok(!broadcastHtml.includes('brand-bats-webgl') && !broadcastHtml.includes('brand-bats-webgl'), 'The obsolete GHIEL WebGL canvas must stay removed from both scenes.');
assert.ok(!effectCss.includes('brand-bats-webgl') && !effectCss.includes('ghiel-bats-cloud'), 'Unused GHIEL canvas and bat keyframe CSS must stay removed.');
assert.ok(broadcastHtml.includes('ghiel-bats.js?v=20261205-ghiel-dead-code-cleanup-v1') && broadcastHtml.includes('ghiel-bats.js?v=20261205-ghiel-dead-code-cleanup-v1'));





;

assert.match(panelHtml, /id="mediaFiles"/);
assert.match(panelHtml, /id="audioFiles"/);
assert.match(panelHtml, /id="chooseAudioFiles"/);
assert.match(panelHtml, /id="mediaLink"/);
assert.match(panelHtml, /id="videoPlaylist"/);
assert.match(panelHtml, /id="audioPlaylist"/);
assert.match(panelHtml, /id="playVideoPlaylist"/);
assert.match(panelHtml, /id="playAudioPlaylist"/);
assert.match(panelHtml, /id="githubTokenInput"/);
assert.match(panelHtml, /id="saveGithubToken"/);
assert.match(panelJs, /GITHUB_REPO = 'vampiric-media-library'/);
assert.match(panelJs, /GITHUB_PAGES_BASE/);
assert.match(panelJs, /api\.github\.com\/repos/);
assert.match(panelJs, /Authorization: 'Bearer ' \+ githubToken/);
assert.match(panelJs, /method: 'PUT'/);
assert.match(panelJs, /method: 'DELETE'/);
assert.match(panelJs, /encodeBytesBase64/);
assert.match(panelJs, /MAX_MEDIA_BYTES = 40 \* 1024 \* 1024/);
assert.match(panelJs, /mediaKind: isAudio \? 'audio' : 'video'/);
assert.match(panelJs, /\(isAudio \? 'audio\/' : 'videos\/'\)/);
assert.match(panelJs, /playlistFor\(isAudio \? 'audio' : 'video'\)\.push/);
assert.match(panelJs, /videoPlaylist = \(data\.videoPlaylist/);
assert.match(panelJs, /audioPlaylist = \(data\.audioPlaylist/);
assert.match(panelJs, /moveMedia/);
assert.match(panelJs, /removeMedia/);
for (const html of [broadcastHtml, broadcastHtml]) {
  assert.match(html, /id="mediaPlayerPanel"/);
  assert.match(html, /id="mediaPlayerVideo"/);
  assert.match(html, /id="mediaPlayerAudio"/);
}
assert.match(appJs, /settings\.activeMediaType === 'audio'/);
assert.match(appJs, /setMediaPlaylist\(selectedList, selectedType\)/);
assert.match(appJs, /addEventListener\('ended'/);
assert.match(appJs, /player\.muted = isPreviewMode/);
assert.match(effectCss, /\.media-player video/);
console.log('Media upload/link playlist, autoplay loop, and overlay integration checks passed.');

assert.match(panelJs, /youtubeId/);
assert.match(panelJs, /const isYoutubeHost =/);
assert.match(panelJs, /youtube-nocookie\.com/);
assert.match(panelJs, /shorts|live/);
assert.match(panelJs, /type: youtubeId \? 'youtube' : 'link'/);
assert.match(appJs, /function ensureYoutubePlayer\(\)/);
assert.match(appJs, /loadVideoById/);
assert.match(appJs, /youtubePlayer\.seekTo\(0, true\)/);
assert.match(appJs, /stopYoutubePlayer\(\)/);
assert.match(broadcastHtml, /id="mediaPlayerYouTubeFrame"/);
assert.match(broadcastHtml, /app\.js\?v=20261213-rotating-message-display-v8/);


assert.match(panelHtml, /id="ytAutoResponseEnabled"/);
assert.match(panelHtml, /id="ytGoogleClientId"/);
assert.match(panelHtml, /id="ytAutoResponseText"/);
assert.match(panelHtml, /value="\(hmmm😖\)"/);
assert.match(panelHtml, /youtube-auto-response\.js\?v=20261216-ai-personal-info-v1/);
const youtubeResponder = read('youtube-auto-response.js');
assert.match(youtubeResponder, /youtube\.force-ssl/);
assert.match(youtubeResponder, /liveBroadcasts\?part=snippet%2Cstatus&mine=true&maxResults=50/);
assert.match(youtubeResponder, /liveChat\/messages\?part=snippet%2CauthorDetails%2Cid/);
assert.match(youtubeResponder, /youtube-auto-response-classify/);
assert.match(youtubeResponder, /liveChat\/messages\?part=snippet/);
assert.match(youtubeResponder, /author\.channelId/);
assert.match(youtubeResponder, /localStorage/);
assert.ok(!youtubeResponder.includes('OPENAI_API_KEY'), 'OpenAI API key must never appear in browser code.');
