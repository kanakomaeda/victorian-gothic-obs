(() => {
'use strict';
const $ = id => document.getElementById(id);
const OWNER_EMAIL = 'kanak0.ma3da@gmail.com';
const SUPABASE_URL = 'https://sszhcggkfiofktjpncyy.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_YaYdu9q4ug1f4THOqzpKlA_G7H9KkQt';
const CONTROL_PANEL_URL = window.location.origin + window.location.pathname;
const ids = ['scene','brand','gameLabel','tickerLabel','tickerMessage','tickerPixelsPerSecond','cameraLabel','camera','ticker','status','cameraWidth','cameraHeight','effect','effectIntensity','effectOpacity','effectSpeed'];
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
let mediaPlaylist = [];
const defaults = {scene:'gaming',brand:'',gameLabel:'',tickerLabel:'THE GOTHIC GAZETTE',tickerMessage:'',tickerPixelsPerSecond:60,cameraLabel:'LIVE FROM SAPPHIRE 1',camera:true,ticker:true,status:true,cameraWidth:330,cameraHeight:270,effect:'none',effectIntensity:65,effectOpacity:70,effectSpeed:100};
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
  data.mediaPlaylist = mediaPlaylist.slice();
  return data;
}
function apply(data) {
  ids.forEach(id => {
    const el = $(id);
    if (!(id in data)) return;
    if (el.type === 'checkbox') el.checked = !!data[id];
    else el.value = data[id];
  });
  if (Array.isArray(data.mediaPlaylist)) mediaPlaylist = data.mediaPlaylist.filter(item => item && typeof item.url === 'string').slice(0, 50);
  renderMediaPlaylist();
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
  preview.searchParams.set('mediaPlaylist', JSON.stringify(d.mediaPlaylist || []));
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

function mediaStatus(message) {
  setSaveStatus(message);
}
function renderMediaPlaylist() {
  const host = $('mediaPlaylist');
  if (!host) return;
  host.replaceChildren();
  if (!mediaPlaylist.length) {
    const empty = document.createElement('p');
    empty.className = 'hint';
    empty.textContent = 'No videos added yet.';
    host.append(empty);
    return;
  }
  mediaPlaylist.forEach((item, index) => {
    const row = document.createElement('div');
    row.className = 'media-item';
    const title = document.createElement('div');
    title.className = 'media-item-title';
    title.textContent = (index + 1) + '. ' + (item.title || 'Untitled video') + ' · ' + (item.type === 'upload' ? 'Uploaded' : 'Link');
    const actions = document.createElement('div');
    actions.className = 'media-item-actions';
    const makeButton = (label, action, disabled = false) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = label;
      button.disabled = disabled || !activeUser;
      button.addEventListener('click', action);
      return button;
    };
    actions.append(makeButton('↑', () => moveMedia(index, -1), index === 0));
    actions.append(makeButton('↓', () => moveMedia(index, 1), index === mediaPlaylist.length - 1));
    actions.append(makeButton('Remove', () => removeMedia(index)));
    row.append(title, actions);
    host.append(row);
  });
}
function moveMedia(index, delta) {
  const next = index + delta;
  if (next < 0 || next >= mediaPlaylist.length) return;
  [mediaPlaylist[index], mediaPlaylist[next]] = [mediaPlaylist[next], mediaPlaylist[index]];
  renderMediaPlaylist();
  update();
  save();
}
async function removeMedia(index) {
  const item = mediaPlaylist[index];
  if (!item || !activeUser) return;
  if (item.storagePath) {
    const { error } = await client.storage.from('overlay-media').remove([item.storagePath]);
    if (error) {
      mediaStatus('Could not delete uploaded video: ' + error.message);
      return;
    }
  }
  mediaPlaylist.splice(index, 1);
  renderMediaPlaylist();
  update();
  await saveCloudNow();
  mediaStatus('Video removed from the playlist.');
}
function safeMediaTitle(value, fallback) {
  return String(value || fallback || 'Untitled video').trim().slice(0, 100);
}
async function uploadMediaFiles(fileList) {
  if (!activeUser) {
    mediaStatus('Sign in first to upload videos.');
    return;
  }
  const files = Array.from(fileList || []);
  for (const file of files) {
    if (!['video/mp4','video/webm','video/ogg'].includes(file.type)) {
      mediaStatus('Unsupported video format: ' + file.name + '. Use MP4, WebM, or OGG.');
      continue;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      mediaStatus(file.name + ' is over the 50 MB upload limit.');
      continue;
    }
    const extension = file.name.includes('.') ? file.name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') : 'mp4';
    const storagePath = 'playlist/' + crypto.randomUUID() + '.' + extension;
    mediaStatus('Uploading ' + file.name + '…');
    const { error } = await client.storage.from('overlay-media').upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type
    });
    if (error) {
      mediaStatus('Upload failed for ' + file.name + ': ' + error.message);
      continue;
    }
    const { data } = client.storage.from('overlay-media').getPublicUrl(storagePath);
    if (mediaPlaylist.length >= 50) {
      mediaStatus('The playlist limit is 50 videos. Remove one before adding another.');
      break;
    }
    mediaPlaylist.push({
      id: crypto.randomUUID(),
      type: 'upload',
      title: safeMediaTitle(file.name.replace(/\.[^.]+$/, ''), file.name),
      url: data.publicUrl,
      storagePath
    });
    renderMediaPlaylist();
    update();
    await saveCloudNow();
    mediaStatus('Uploaded and added: ' + file.name);
  }
  $('mediaFiles').value = '';
}
function addMediaLink() {
  if (!activeUser) {
    mediaStatus('Sign in first to add video links.');
    return;
  }
  const raw = $('mediaLink').value.trim();
  let url;
  try { url = new URL(raw); } catch (_) {
    mediaStatus('Enter a valid direct video URL.');
    return;
  }
  if (!['http:','https:'].includes(url.protocol)) {
    mediaStatus('Only HTTP or HTTPS video links are supported.');
    return;
  }
  if (mediaPlaylist.length >= 50) {
    mediaStatus('The playlist limit is 50 videos.');
    return;
  }
  let fallback = 'Linked video';
  try { fallback = decodeURIComponent(url.pathname.split('/').pop() || 'Linked video'); } catch (_) {}
  mediaPlaylist.push({
    id: crypto.randomUUID(),
    type: 'link',
    title: safeMediaTitle(fallback.replace(/\.[^.]+$/, ''), 'Linked video'),
    url: url.href
  });
  $('mediaLink').value = '';
  renderMediaPlaylist();
  update();
  save();
  mediaStatus('Video link added to the playlist.');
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
$('chooseMediaFiles').addEventListener('click', () => $('mediaFiles').click());
$('mediaFiles').addEventListener('change', event => uploadMediaFiles(event.target.files));
$('addMediaLink').addEventListener('click', addMediaLink);
$('mediaLink').addEventListener('keydown', event => { if (event.key === 'Enter') addMediaLink(); });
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