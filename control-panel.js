(() => {
'use strict';
const $ = id => document.getElementById(id);
const OWNER_EMAIL = 'kanak0.ma3da@gmail.com';
const SUPABASE_URL = 'https://sszhcggkfiofktjpncyy.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_YaYdu9q4ug1f4THOqzpKlA_G7H9KkQt';
const CONTROL_PANEL_URL = window.location.origin + window.location.pathname;
const ids = ['scene','brand','gameLabel','tickerLabel','tickerMessage','tickerPixelsPerSecond','cameraLabel','camera','ticker','status','cameraWidth','cameraHeight','effect','effectIntensity','effectOpacity','effectSpeed','japaneseVoice'];
const defaults = {scene:'gaming',brand:'',gameLabel:'',tickerLabel:'THE GOTHIC GAZETTE',tickerMessage:'',tickerPixelsPerSecond:60,cameraLabel:'LIVE FROM SAPPHIRE 1',camera:true,ticker:true,status:true,cameraWidth:330,cameraHeight:270,effect:'none',effectIntensity:65,effectOpacity:70,effectSpeed:100,japaneseVoice:true};
let client = null;
let activeUser = null;
let cloudWriteTimer = null;
let cloudWriteQueue = Promise.resolve();

function read() {
  const data = {};
  ids.forEach(id => {
    const el = $(id);
    data[id] = el.type === 'checkbox' ? el.checked : (el.type === 'number' || el.type === 'range') ? Number(el.value) : el.value;
  });
  return data;
}
function apply(data) {
  ids.forEach(id => {
    const el = $(id);
    if (!(id in data)) return;
    if (el.type === 'checkbox') el.checked = !!data[id];
    else el.value = data[id];
  });
}
function paramsFor(d) {
  const p = new URLSearchParams();
  p.set('scene', d.scene);
  p.set('brand', d.brand);
  p.set('gameLabel', d.gameLabel);
  p.set('tickerLabel', d.tickerLabel);
  if (d.tickerMessage.trim() && d.ticker) p.set('ticker', d.tickerMessage.trim().slice(0, 1000));
  p.set('tickerPixelsPerSecond', d.tickerPixelsPerSecond);
  p.set('cameraLabel', d.cameraLabel);
  p.set('cameraWidth', d.cameraWidth);
  p.set('cameraHeight', d.cameraHeight);
  if (!d.status) p.set('status', 'off');
  if (!d.camera) p.set('camera', 'off');
  if (!d.ticker) p.set('ticker', 'off');
  p.set('effect', d.effect);
  p.set('effectIntensity', d.effectIntensity);
  p.set('effectOpacity', d.effectOpacity);
  p.set('effectSpeed', d.effectSpeed);
  return p;
}
function overlayUrl(d) {
  const u = new URL(d.scene === 'broadcast' ? 'broadcast.html' : 'index.html', location.href);
  u.search = paramsFor(d).toString();
  return u.href;
}
function fitPreview() {
  const viewport = $('previewViewport'), frame = $('previewFrame');
  if (!viewport || !frame) return;
  const scale = Math.min(1, viewport.clientWidth / 1920);
  frame.style.width = '1920px';
  frame.style.height = '1080px';
  frame.style.transform = 'none';
  frame.style.zoom = String(scale);
  viewport.style.height = (1080 * scale) + 'px';
}
$('previewFrame').addEventListener('load', fitPreview);
function update() {
  const d = read();
  $('intensityOut').textContent = d.effectIntensity;
  $('opacityOut').textContent = d.effectOpacity;
  $('speedOut').textContent = d.effectSpeed;
  $('tickerSpeedOut').textContent = d.tickerPixelsPerSecond;
  const url = overlayUrl(d);
  $('generatedUrl').textContent = url;
  const preview = new URL(url);
  preview.searchParams.set('preview', '1');
  $('previewFrame').src = preview.href;
  fitPreview();
  return url;
}
function setSaveStatus(message) {
  ['saveStatus', 'saveStatusTop'].forEach(id => {
    const el = $(id);
    if (el) el.textContent = message;
  });
}
function setAuthStatus(message) {
  const el = $('authStatus');
  if (el) el.textContent = message;
}
function updateAuthUI() {
  const signedIn = Boolean(activeUser);
  $('loginButton').hidden = signedIn;
  $('logoutButton').hidden = !signedIn;
  $('loginButton').disabled = false;
  if (signedIn) {
    setAuthStatus('Signed in as ' + OWNER_EMAIL + '. Changes are synced to OBS automatically.');
    setSaveStatus('✓ Secure cloud sync connected.');
  } else {
    setAuthStatus('Sign in to sync Control Panel changes with OBS in real time. Preview remains available without signing in.');
    setSaveStatus('Preview only — sign in to sync settings with OBS.');
  }
}
function saveLocal() {
  try {
    localStorage.setItem('victorianGothicControlPanel', JSON.stringify(read()));
    return true;
  } catch (_) {
    setSaveStatus('Could not save a local backup in this browser.');
    return false;
  }
}
async function saveCloudNow() {
  if (!client || !activeUser) return;
  const settings = read();
  cloudWriteQueue = cloudWriteQueue.catch(() => {}).then(async () => {
    const { error } = await client.from('overlay_settings').upsert(
      { id: 'main', settings },
      { onConflict: 'id' }
    );
    if (error) throw error;
  });
  try {
    await cloudWriteQueue;
    setSaveStatus('✓ Saved to Supabase. OBS is receiving the update.');
  } catch (error) {
    setSaveStatus('Cloud save failed: ' + (error.message || 'Please sign in again.'));
  }
}
function scheduleCloudSave() {
  if (!activeUser) return;
  if (cloudWriteTimer) window.clearTimeout(cloudWriteTimer);
  cloudWriteTimer = window.setTimeout(() => {
    cloudWriteTimer = null;
    saveCloudNow();
  }, 550);
}
function save() {
  saveLocal();
  if (activeUser) saveCloudNow();
  else setSaveStatus('Saved only in this browser. Sign in to send changes to OBS.');
}
async function loadCloudSettings() {
  const { data, error } = await client
    .from('overlay_settings')
    .select('settings, updated_at')
    .eq('id', 'main')
    .maybeSingle();
  if (error) {
    setAuthStatus('Signed in, but settings could not be loaded: ' + error.message);
    return;
  }
  if (data && data.settings && typeof data.settings === 'object') {
    apply({ ...defaults, ...data.settings });
    saveLocal();
    update();
    setSaveStatus('✓ Loaded the latest shared settings from Supabase.');
  } else {
    setSaveStatus('Signed in. Save your settings once to initialize cloud sync.');
  }
}
async function handleSession(session) {
  const user = session && session.user;
  const email = user && String(user.email || '').toLowerCase();
  if (user && email !== OWNER_EMAIL) {
    activeUser = null;
    updateAuthUI();
    setAuthStatus('This account is not authorized to edit the Victorian Gothic overlay.');
    await client.auth.signOut();
    return;
  }
  activeUser = user || null;
  updateAuthUI();
  if (activeUser) await loadCloudSettings();
}
async function requestLogin() {
  const button = $('loginButton');
  button.disabled = true;
  setAuthStatus('Sending a secure one-time login link to ' + OWNER_EMAIL + '…');
  const { error } = await client.auth.signInWithOtp({
    email: OWNER_EMAIL,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: CONTROL_PANEL_URL
    }
  });
  button.disabled = false;
  if (error) {
    setAuthStatus('Could not send the login link: ' + error.message);
    return;
  }
  setAuthStatus('Login link sent. Open the email for ' + OWNER_EMAIL + ' and click the link on this computer.');
}
function restore() {
  try {
    const data = JSON.parse(localStorage.getItem('victorianGothicControlPanel') || 'null');
    apply({ ...defaults, ...(data || {}) });
  } catch (_) {
    apply(defaults);
  }
}
ids.forEach(id => $(id).addEventListener('input', () => {
  update();
  if (activeUser) scheduleCloudSave();
}));
function speakJapaneseVoiceTest(message) {
  const synth = window.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance !== 'function') {
    setSaveStatus('Japanese speech synthesis is unavailable in this browser.');
    return false;
  }
  const utterance = new SpeechSynthesisUtterance(String(message).slice(0, 300));
  utterance.lang = 'ja-JP';
  utterance.pitch = 1.12;
  utterance.rate = 0.9;
  const voices = typeof synth.getVoices === 'function' ? synth.getVoices() : [];
  const japaneseVoices = voices.filter(voice => /^ja(?:-|$)/i.test(voice.lang || ''));
  const preferredVoice = japaneseVoices.find(voice =>
    /nanami|haruka|kyoko|mizuki|sayaka|female|女性/i.test(voice.name || '')
  ) || japaneseVoices[0] || null;
  if (preferredVoice) utterance.voice = preferredVoice;
  utterance.onstart = () => setSaveStatus('Japanese voice is playing from the Control Panel. OBS should capture it through Desktop Audio.');
  utterance.onend = () => setSaveStatus('Japanese voice test finished. Check the Desktop Audio meter or an OBS recording.');
  utterance.onerror = event => setSaveStatus('Japanese voice playback failed: ' + (event.error || 'unknown browser speech error'));
  try {
    synth.cancel();
    if (typeof synth.resume === 'function') synth.resume();
    // This function is called directly by the test button's click handler.
    // Keeping speak() in the user gesture avoids the OBS Browser Source
    // Interact requirement for asynchronous SpeechSynthesis playback.
    synth.speak(utterance);
    return true;
  } catch (error) {
    setSaveStatus('Could not start Japanese voice: ' + (error.message || 'browser speech error'));
    return false;
  }
}
function sendJapaneseVoiceTest() {
  if (!$('japaneseVoice').checked) {
    setSaveStatus('Enable Japanese voice before sending the test.');
    return;
  }
  const message = String($('voiceTestText').value || '').trim().slice(0, 300);
  if (!message) {
    setSaveStatus('Enter a Japanese test message first.');
    return;
  }
  if (speakJapaneseVoiceTest(message)) {
    setSaveStatus('Japanese voice test started from the Control Panel. Keep this browser open; OBS captures it through Desktop Audio.');
  }
}
$('testJapaneseVoice').addEventListener('click', sendJapaneseVoiceTest);
$('save').addEventListener('click', save);
$('saveTop').addEventListener('click', save);
$('loginButton').addEventListener('click', requestLogin);
$('logoutButton').addEventListener('click', async () => {
  await client.auth.signOut();
  activeUser = null;
  updateAuthUI();
  setSaveStatus('Signed out. The live preview remains available.');
});
$('copy').addEventListener('click', async () => {
  const url = update();
  try {
    await navigator.clipboard.writeText(url);
    setSaveStatus('OBS Browser Source URL copied.');
  } catch (_) {
    setSaveStatus('Copy unavailable. Select and copy the URL shown above.');
  }
});
$('reset').addEventListener('click', () => {
  apply(defaults);
  update();
  save();
});
restore();
update();
window.addEventListener('resize', fitPreview);
if ('ResizeObserver' in window) new ResizeObserver(fitPreview).observe($('previewViewport'));

if (!window.supabase || typeof window.supabase.createClient !== 'function') {
  setAuthStatus('Supabase client could not load. Check the internet connection and reload this page.');
  $('loginButton').disabled = true;
} else {
  client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  client.auth.onAuthStateChange((_event, session) => {
    window.setTimeout(() => handleSession(session), 0);
  });
  client.auth.getSession().then(({ data, error }) => {
    if (error) setAuthStatus('Could not check sign-in status: ' + error.message);
    else handleSession(data.session);
  });
}
})();