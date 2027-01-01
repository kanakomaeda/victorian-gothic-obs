(() => {
'use strict';
const $ = id => document.getElementById(id);
const OWNER_EMAIL = 'kanak0.ma3da@gmail.com';
const SUPABASE_URL = 'https://sszhcggkfiofktjpncyy.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_YaYdu9q4ug1f4THOqzpKlA_G7H9KkQt';
const CONTROL_PANEL_URL = window.location.origin + window.location.pathname;
const ids = ['tickerLabel','tickerMessage','tickerPixelsPerSecond','message1','message2','message3','cameraLabel','camera','ticker','status','cameraWidth','cameraHeight','effect','effectIntensity','effectOpacity','effectSpeed','kanakoBannerEnabled','kanakoBannerPosition','kanakoBannerWidth','kanakoBannerHeight','kanakoBannerBottom','vsBattleEnabled','vsBattleLeftText','vsBattleRightText','vsBattleDuration'];
const MAX_MEDIA_BYTES = 40 * 1024 * 1024;
const MAX_KANAKO_BANNER_BYTES = 10 * 1024 * 1024;
const GITHUB_OWNER = 'kanakomaeda';
const GITHUB_REPO = 'vampiric-media-library';
const GITHUB_BRANCH = 'main';
const GITHUB_PAGES_BASE = 'https://kanakomaeda.github.io/vampiric-media-library/';
const GITHUB_TOKEN_KEY = 'victorianGothicGitHubMediaToken';
let githubToken = '';
let videoPlaylist = [];
let audioPlaylist = [];
let activeMediaType = 'video';
let scheduledEvents = [];
let editingScheduledIndex = -1;
const defaults = {scheduledEvents:[],scene:'broadcast',tickerLabel:'THE GOTHIC GAZETTE',tickerMessage:'',tickerPixelsPerSecond:60,message1:'',message2:'',message3:'',cameraLabel:'LIVE FROM SAPPHIRE 1',camera:true,ticker:true,status:true,cameraWidth:330,cameraHeight:270,effect:'none',effectIntensity:65,effectOpacity:70,effectSpeed:100,kanakoBannerEnabled:true,kanakoBannerImageUrl:'',kanakoBannerPosition:'bottom-center',kanakoBannerWidth:540,kanakoBannerHeight:220,kanakoBannerBottom:118,vsBattleEnabled:false,vsBattleLeftText:'HOALOHA',vsBattleRightText:'シバクヅ',vsBattleDuration:10,vsBattleUntil:0};
let client = null;
let activeUser = null;
let kanakoBannerImageUrl = '';
let defaultKanakoBannerPreview = null;
let kanakoBannerPreviewRequest = 0;
let pendingKanakoBannerFile = null;
let pendingKanakoBannerPreviewUrl = '';
let cloudWriteTimer = null;
let cloudWriteQueue = Promise.resolve();

function read() {
  const data = { scene: 'broadcast' };
  ids.forEach(id => {
    const el = $(id);
    data[id] = el.type === 'checkbox' ? el.checked : (el.type === 'number' || el.type === 'range') ? Number(el.value) : el.value;
  });
  data.videoPlaylist = videoPlaylist.slice();
  data.audioPlaylist = audioPlaylist.slice();
  data.activeMediaType = activeMediaType;
  data.scheduledEvents = scheduledEvents.slice();
  data.kanakoBannerImageUrl = kanakoBannerImageUrl;
  data.vsBattleUntil = Number(window.vsBattleUntil || 0);
  return data;
}
function apply(data) {
  ids.forEach(id => {
    const el = $(id);
    if (!(id in data)) return;
    if (el.type === 'checkbox') el.checked = !!data[id];
    else el.value = data[id];
  });
  if (Array.isArray(data.videoPlaylist) || Array.isArray(data.audioPlaylist)) {
    videoPlaylist = (data.videoPlaylist || []).filter(item => item && typeof item.url === 'string').slice(0, 50);
    audioPlaylist = (data.audioPlaylist || []).filter(item => item && typeof item.url === 'string').slice(0, 50);
  } else if (Array.isArray(data.mediaPlaylist)) {
    videoPlaylist = data.mediaPlaylist.filter(item => item && item.mediaKind !== 'audio' && typeof item.url === 'string').slice(0, 50);
    audioPlaylist = data.mediaPlaylist.filter(item => item && item.mediaKind === 'audio' && typeof item.url === 'string').slice(0, 50);
  }
  activeMediaType = data.activeMediaType === 'audio' ? 'audio' : 'video';
  kanakoBannerImageUrl = typeof data.kanakoBannerImageUrl === 'string' ? data.kanakoBannerImageUrl : '';
  window.vsBattleUntil = Number(data.vsBattleUntil || 0);
  updateVsBattleStatus();
  renderKanakoBannerImagePreview();
  if (Array.isArray(data.scheduledEvents)) scheduledEvents = data.scheduledEvents.filter(item => item && /^([01]\d|2[0-3]):[0-5]\d$/.test(String(item.time || '')) && typeof item.message === 'string' && item.message.trim()).slice(0,30).map(({ repeatInterval, ...item }) => item);
  renderMediaPlaylist();
  renderScheduledEvents();
}
function paramsFor(d) {
  const p = new URLSearchParams();
  p.set('scene', 'broadcast');
  p.set('kanakoBanner', d.kanakoBannerEnabled ? '1' : '0');
  p.set('kanakoBannerPosition', ['bottom-center','bottom-left','bottom-right'].includes(d.kanakoBannerPosition) ? d.kanakoBannerPosition : 'bottom-center');
  p.set('kanakoBannerWidth', Math.max(280, Math.min(1600, Number(d.kanakoBannerWidth) || 540)));
  p.set('kanakoBannerHeight', Math.max(80, Math.min(700, Number(d.kanakoBannerHeight) || 220)));
  p.set('kanakoBannerBottom', Math.max(0, Math.min(300, Number(d.kanakoBannerBottom) || 0)));
  if (d.kanakoBannerImageUrl) p.set('kanakoBannerImage', d.kanakoBannerImageUrl);
  p.set('tickerLabel', d.tickerLabel);
  if (d.tickerMessage.trim() && d.ticker) p.set('ticker', d.tickerMessage.trim().slice(0, 1000));
  p.set('tickerPixelsPerSecond', d.tickerPixelsPerSecond);
  ['message1','message2','message3'].forEach(id => {
    const message = String(d[id] || '').trim().slice(0, 140);
    if (message) p.set(id, message);
  });
  p.set('cameraLabel', d.cameraLabel);
  p.set('cameraWidth', d.cameraWidth);
  p.set('cameraHeight', d.cameraHeight);
  if (!d.status) p.set('status', 'off');
  if (!d.camera) p.set('camera', 'off');
  if (!d.ticker) p.set('ticker', 'off');
  if (Array.isArray(d.scheduledEvents) && d.scheduledEvents.length) p.set('scheduledEvents', JSON.stringify(d.scheduledEvents));
  p.set('vsBattleEnabled', d.vsBattleEnabled ? '1' : '0');
  p.set('vsBattleLeftText', String(d.vsBattleLeftText || '').slice(0,32));
  p.set('vsBattleRightText', String(d.vsBattleRightText || '').slice(0,32));
  p.set('vsBattleDuration', Math.max(3,Math.min(120,Number(d.vsBattleDuration)||10)));
  p.set('vsBattleUntil', Number(d.vsBattleUntil || 0));
  p.set('effect', d.effect);
  p.set('effectIntensity', d.effectIntensity);
  p.set('effectOpacity', d.effectOpacity);
  p.set('effectSpeed', d.effectSpeed);
  return p;
}
function overlayUrl(d) {
  const u = new URL('broadcast.html', location.href);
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
  $('kanakoBannerWidthOut').textContent = d.kanakoBannerWidth;
  $('kanakoBannerHeightOut').textContent = d.kanakoBannerHeight;
  $('kanakoBannerBottomOut').textContent = d.kanakoBannerBottom;
  const url = overlayUrl(d);
  $('generatedUrl').textContent = url;
  const preview = new URL(url);
  preview.searchParams.set('preview', '1');
  preview.searchParams.set('mediaPlaylist', JSON.stringify(d.activeMediaType === 'audio' ? d.audioPlaylist : d.videoPlaylist));
  preview.searchParams.set('mediaType', d.activeMediaType);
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
  renderMediaPlaylist();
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
  if (!client || !activeUser) return false;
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
    return true;
  } catch (error) {
    setSaveStatus('Cloud save failed: ' + (error.message || 'Please sign in again.'));
    return false;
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

async function loadDefaultKanakoBannerPreview() {
  if (defaultKanakoBannerPreview) return defaultKanakoBannerPreview;
  const response = await fetch('./assets/images/kanako-crimson-moon-banner.webp.b64', { cache: 'force-cache' });
  if (!response.ok) throw new Error('Could not load the original banner preview.');
  const encoded = (await response.text()).trim();
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('The original banner image is invalid.');
  defaultKanakoBannerPreview = 'data:image/webp;base64,' + encoded;
  return defaultKanakoBannerPreview;
}
async function renderKanakoBannerImagePreview() {
  const image = $('kanakoBannerImagePreview');
  if (!image) return;
  const request = ++kanakoBannerPreviewRequest;
  try {
    const source = kanakoBannerImageUrl || await loadDefaultKanakoBannerPreview();
    if (request !== kanakoBannerPreviewRequest) return;
    image.src = source;
    image.alt = kanakoBannerImageUrl ? 'Uploaded Kanako Banner preview' : 'Original Kanako Banner preview';
  } catch (error) {
    if (request === kanakoBannerPreviewRequest) setKanakoBannerUploadStatus(error.message);
  }
}
function setKanakoBannerUploadStatus(message) {
  const status = $('kanakoBannerUploadStatus');
  if (status) status.textContent = message;
}
function kanakoBannerFileType(file) {
  const extension = String(file.name.split('.').pop() || '').toLowerCase();
  const mimeByExtension = { png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', webp:'image/webp', gif:'image/gif' };
  const allowed = ['image/png','image/jpeg','image/webp','image/gif'];
  if (file.type) return allowed.includes(file.type) ? file.type : '';
  return mimeByExtension[extension] || '';
}
function prepareKanakoBannerFile(file) {
  if (!file) return;
  const contentType = kanakoBannerFileType(file);
  if (!contentType) {
    pendingKanakoBannerFile = null;
    if (pendingKanakoBannerPreviewUrl) URL.revokeObjectURL(pendingKanakoBannerPreviewUrl);
    pendingKanakoBannerPreviewUrl = '';
    $('saveKanakoBanner').disabled = true;
    renderKanakoBannerImagePreview();
    setKanakoBannerUploadStatus('Unsupported image. Use PNG, JPG, WEBP, or GIF.');
    return;
  }
  if (!file.size || file.size > MAX_KANAKO_BANNER_BYTES) {
    pendingKanakoBannerFile = null;
    if (pendingKanakoBannerPreviewUrl) URL.revokeObjectURL(pendingKanakoBannerPreviewUrl);
    pendingKanakoBannerPreviewUrl = '';
    $('saveKanakoBanner').disabled = true;
    renderKanakoBannerImagePreview();
    setKanakoBannerUploadStatus('Choose a valid image up to 10 MB.');
    return;
  }
  if (pendingKanakoBannerPreviewUrl) URL.revokeObjectURL(pendingKanakoBannerPreviewUrl);
  pendingKanakoBannerFile = file;
  pendingKanakoBannerPreviewUrl = URL.createObjectURL(file);
  const preview = $('kanakoBannerImagePreview');
  preview.src = pendingKanakoBannerPreviewUrl;
  preview.alt = 'Selected replacement Kanako Banner preview';
  $('saveKanakoBanner').disabled = false;
  setKanakoBannerUploadStatus('Preview ready: ' + file.name + '. Review the image, then click Save New Banner.');
}
async function uploadKanakoBanner() {
  const file = pendingKanakoBannerFile;
  if (!file) {
    setKanakoBannerUploadStatus('Choose an image and review its preview first.');
    return;
  }
  if (!activeUser || !client) {
    setKanakoBannerUploadStatus('Sign in to the Control Panel before uploading a shared banner.');
    return;
  }
  const contentType = kanakoBannerFileType(file);
  if (!contentType) {
    setKanakoBannerUploadStatus('Unsupported image. Use PNG, JPG, WEBP, or GIF.');
    return;
  }
  $('saveKanakoBanner').disabled = true;
  const extensionForType = { 'image/png':'png', 'image/jpeg':'jpg', 'image/webp':'webp', 'image/gif':'gif' }[contentType];
  const path = 'kanako-banner/' + Date.now() + '-' + crypto.randomUUID() + '.' + extensionForType;
  const previousUrl = kanakoBannerImageUrl;
  setKanakoBannerUploadStatus('Uploading ' + file.name + ' to shared cloud storage…');
  try {
    const { data, error } = await client.storage.from('overlay-media').upload(path, file, {
      cacheControl: '3600',
      contentType,
      upsert: false
    });
    if (error) throw error;
    const { data: publicData } = client.storage.from('overlay-media').getPublicUrl(data.path);
    if (!publicData || !publicData.publicUrl) throw new Error('Cloud storage did not return a public image URL.');
    kanakoBannerImageUrl = publicData.publicUrl;
    update();
    const saved = await saveCloudNow();
    if (!saved) {
      kanakoBannerImageUrl = previousUrl;
      update();
      throw new Error('The image uploaded, but its shared setting could not be saved. The previous banner remains active.');
    }
    saveLocal();
    pendingKanakoBannerFile = null;
    if (pendingKanakoBannerPreviewUrl) URL.revokeObjectURL(pendingKanakoBannerPreviewUrl);
    pendingKanakoBannerPreviewUrl = '';
    await renderKanakoBannerImagePreview();
    setKanakoBannerUploadStatus('✓ Banner uploaded and saved. The Control Panel, OBS, and other signed-in devices will use this image.');
  } catch (error) {
    $('saveKanakoBanner').disabled = false;
    setKanakoBannerUploadStatus('Banner upload failed: ' + (error.message || 'Unknown error'));
  } finally {
    $('kanakoBannerFile').value = '';
  }
}
async function restoreKanakoBannerDefault() {
  if (!activeUser) {
    setKanakoBannerUploadStatus('Sign in before changing the shared banner.');
    return;
  }
  const previousUrl = kanakoBannerImageUrl;
  pendingKanakoBannerFile = null;
  if (pendingKanakoBannerPreviewUrl) URL.revokeObjectURL(pendingKanakoBannerPreviewUrl);
  pendingKanakoBannerPreviewUrl = '';
  $('kanakoBannerFile').value = '';
  $('saveKanakoBanner').disabled = true;
  kanakoBannerImageUrl = '';
  update();
  const saved = await saveCloudNow();
  if (!saved) {
    kanakoBannerImageUrl = previousUrl;
    update();
    await renderKanakoBannerImagePreview();
    setKanakoBannerUploadStatus('Could not restore the original banner because cloud save failed.');
    return;
  }
  saveLocal();
  await renderKanakoBannerImagePreview();
  setKanakoBannerUploadStatus('✓ Original Kanako Banner restored for the Control Panel and OBS.');
}

function mediaStatus(message) {
  setSaveStatus(message);
}
function setGitHubStatus(message) {
  const el = $('githubStatus');
  if (el) el.textContent = message;
}
function githubApiUrl(path) {
  return 'https://api.github.com/repos/' + GITHUB_OWNER + '/' + GITHUB_REPO + path;
}
async function githubRequest(path, options = {}) {
  if (!githubToken) throw new Error('Connect GitHub before uploading or deleting media.');
  const response = await fetch(githubApiUrl(path), {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: 'Bearer ' + githubToken,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.headers || {})
    }
  });
  let payload = {};
  try { payload = await response.json(); } catch (_) {}
  if (!response.ok) throw new Error(payload.message || ('GitHub returned HTTP ' + response.status));
  return payload;
}
async function connectGitHub() {
  const input = $('githubTokenInput');
  const candidate = input.value.trim();
  const token = candidate || githubToken;
  if (!token) { setGitHubStatus('Paste your fine-grained GitHub token first.'); return; }
  $('saveGithubToken').disabled = true;
  setGitHubStatus('Checking access to the media repository…');
  try {
    const response = await fetch('https://api.github.com/repos/' + GITHUB_OWNER + '/' + GITHUB_REPO, {
      headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28' }
    });
    const repository = await response.json();
    if (!response.ok) throw new Error(repository.message || 'GitHub could not verify this token.');
    if (repository.permissions && repository.permissions.push === false) throw new Error('This token does not have write access. Enable Contents: Read and write.');
    githubToken = token;
    localStorage.setItem(GITHUB_TOKEN_KEY, githubToken);
    input.value = '';
    setGitHubStatus('✓ Connected to ' + GITHUB_OWNER + '/' + GITHUB_REPO + '. You can upload videos and MP3 audio from this panel.');
  } catch (error) { setGitHubStatus('GitHub connection failed: ' + (error.message || 'Check the token and repository permission.')); }
  finally { $('saveGithubToken').disabled = false; }
}
function disconnectGitHub() {
  githubToken = '';
  try { localStorage.removeItem(GITHUB_TOKEN_KEY); } catch (_) {}
  $('githubTokenInput').value = '';
  setGitHubStatus('GitHub disconnected. The saved token was removed from this browser.');
}
function encodeBytesBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  return btoa(binary);
}
function encodedGitHubPath(path) { return path.split('/').map(segment => encodeURIComponent(segment)).join('/'); }
function renderOnePlaylist(hostId, playlist, kind) {
  const host = $(hostId);
  if (!host) return;
  host.replaceChildren();
  if (!playlist.length) {
    const empty = document.createElement('p'); empty.className = 'hint';
    empty.textContent = kind === 'audio' ? 'No MP3 files added yet.' : 'No videos added yet.';
    host.append(empty); return;
  }
  playlist.forEach((item, index) => {
    const row = document.createElement('div'); row.className = 'media-item';
    const title = document.createElement('div'); title.className = 'media-item-title';
    title.textContent = (index + 1) + '. ' + (item.title || (kind === 'audio' ? 'Untitled MP3' : 'Untitled video')) + ' · ' + (item.type === 'upload' ? 'Uploaded to GitHub' : 'Link');
    const actions = document.createElement('div'); actions.className = 'media-item-actions';
    const makeButton = (label, action, disabled = false, requiresAuth = true) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'secondary'; button.textContent = label;
      button.disabled = disabled || (requiresAuth && !activeUser); button.addEventListener('click', action); return button;
    };
    actions.append(makeButton(item.loop === true ? 'Loop: ON' : 'Loop: OFF', () => toggleMediaLoop(kind, index), false));
    actions.append(makeButton('↑', () => moveMedia(kind, index, -1), index === 0));
    actions.append(makeButton('↓', () => moveMedia(kind, index, 1), index === playlist.length - 1));
    actions.append(makeButton('Remove', () => removeMedia(kind, index), false, Boolean(item.githubPath)));
    row.append(title, actions); host.append(row);
  });
}
function renderMediaPlaylist() {
  renderOnePlaylist('videoPlaylist', videoPlaylist, 'video');
  renderOnePlaylist('audioPlaylist', audioPlaylist, 'audio');
}
function playlistFor(kind) { return kind === 'audio' ? audioPlaylist : videoPlaylist; }
function toggleMediaLoop(kind, index) {
  const playlist = playlistFor(kind);
  const item = playlist[index];
  if (!item || !activeUser) return;
  item.loop = item.loop !== true;
  renderMediaPlaylist();
  update();
  save();
  mediaStatus((item.loop ? 'Loop enabled for ' : 'Loop disabled for ') + (item.title || (kind === 'audio' ? 'MP3 file' : 'video')) + '.');
}
function moveMedia(kind, index, delta) {
  const playlist = playlistFor(kind);
  const next = index + delta; if (next < 0 || next >= playlist.length) return;
  [playlist[index], playlist[next]] = [playlist[next], playlist[index]];
  renderMediaPlaylist(); update(); save();
}
async function removeMedia(kind, index) {
  const playlist = playlistFor(kind);
  const item = playlist[index];
  if (!item) return;
  if (item.githubPath && !activeUser) {
    mediaStatus('Sign in as the administrator before deleting uploaded media.');
    return;
  }
  if (item.githubPath && !githubToken) {
    mediaStatus('Connect GitHub with Contents: Read and write permission before deleting this uploaded file.');
    return;
  }
  playlist.splice(index, 1);
  renderMediaPlaylist();
  update();
  saveLocal();
  if (activeUser) {
    const cloudSaved = await saveCloudNow();
    if (!cloudSaved) {
      playlist.splice(index, 0, item);
      renderMediaPlaylist();
      update();
      saveLocal();
      mediaStatus('Removal was not synced to OBS. The playlist item has been restored; check your sign-in and cloud connection.');
      return;
    }
  } else {
    mediaStatus('Link removed from this browser only. Sign in to sync the change to OBS.');
    return;
  }
  if (item.githubPath) {
    try {
      const path = encodedGitHubPath(item.githubPath);
      const current = await githubRequest('/contents/' + path);
      await githubRequest('/contents/' + path, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Remove media: ' + (item.title || item.githubPath), sha: current.sha, branch: GITHUB_BRANCH })
      });
    } catch (error) {
      playlist.splice(index, 0, item);
      renderMediaPlaylist();
      update();
      saveLocal();
      const restored = await saveCloudNow();
      mediaStatus('GitHub deletion failed: ' + (error.message || 'Unknown error') +
        (restored ? ' The playlist item was restored.' : ' Cloud rollback also failed; reload and check the playlist.'));
      return;
    }
  }
  mediaStatus(item.githubPath
    ? 'Uploaded video removed from the playlist and GitHub repository.'
    : 'Video link removed from the playlist and synced to OBS.');
}
function selectMediaPlaylist(kind) {
  const playlist = playlistFor(kind);
  if (!playlist.length) { mediaStatus(kind === 'audio' ? 'Add an MP3 file first.' : 'Add a video first.'); return; }
  activeMediaType = kind;
  renderMediaPlaylist(); update(); save();
  mediaStatus(kind === 'audio' ? 'MP3 playlist selected. OBS will stop the video and play MP3 audio.' : 'Video playlist selected. OBS will stop MP3 audio and play video.');
}
function safeMediaTitle(value, fallback) { return String(value || fallback || 'Untitled media').trim().slice(0, 100); }
async function uploadMediaFiles(fileList, mediaKind = 'video', inputId = 'mediaFiles') {
  const isAudio = mediaKind === 'audio';
  if (!activeUser) { mediaStatus('Sign in first to save the shared OBS playlist.'); return; }
  if (!githubToken) { mediaStatus('Connect GitHub in the panel before uploading media.'); return; }
  const files = Array.from(fileList || []);
  for (const file of files) {
    if (playlistFor(mediaKind).length >= 50) { mediaStatus('The playlist limit is 50 media items. Remove one before adding another.'); break; }
    const supported = isAudio
      ? (file.type === 'audio/mpeg' || /\.mp3$/i.test(file.name))
      : ['video/mp4','video/webm','video/ogg'].includes(file.type);
    if (!supported) { mediaStatus(isAudio ? 'Unsupported audio format: ' + file.name + '. Use MP3 files only.' : 'Unsupported video format: ' + file.name + '. Use MP4, WebM, or OGG.'); continue; }
    if (file.size === 0) { mediaStatus(file.name + ' is empty (0 bytes). Choose a valid MP3 or video file.'); continue; }
    if (file.size > MAX_MEDIA_BYTES) { mediaStatus(file.name + ' is over the 40 MB upload limit.'); continue; }
    const safeName = file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-').slice(-110) || (isAudio ? 'audio.mp3' : 'video.mp4');
    const filename = Date.now() + '-' + crypto.randomUUID().slice(0, 8) + '-' + safeName;
    const githubPath = (isAudio ? 'audio/' : 'videos/') + filename;
    mediaStatus('Uploading ' + file.name + ' to GitHub…');
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const content = encodeBytesBase64(bytes);
      const result = await githubRequest('/contents/' + encodedGitHubPath(githubPath), {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Add media ' + (isAudio ? 'audio: ' : 'video: ') + filename, content, branch: GITHUB_BRANCH })
      });
      playlistFor(isAudio ? 'audio' : 'video').push({ id: crypto.randomUUID(), type: 'upload', mediaKind: isAudio ? 'audio' : 'video', title: safeMediaTitle(file.name.replace(/\.[^.]+$/, ''), file.name), url: GITHUB_PAGES_BASE + encodedGitHubPath(githubPath), githubPath, githubSha: result.content && result.content.sha });
      renderMediaPlaylist(); update(); await saveCloudNow();
      mediaStatus('Uploaded to GitHub: ' + file.name + '. GitHub Pages may need a short time to publish it.');
    } catch (error) { mediaStatus('GitHub upload failed for ' + file.name + ': ' + (error.message || 'Unknown error')); }
  }
  $(inputId).value = '';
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
  if (videoPlaylist.length >= 50) {
    mediaStatus('The video playlist limit is 50 items.');
    return;
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const isYoutubeHost = host === 'youtu.be' || host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com';
  let youtubeId = '';
  if (host === 'youtu.be') {
    youtubeId = url.pathname.split('/').filter(Boolean)[0] || '';
  } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') youtubeId = url.searchParams.get('v') || '';
    else {
      const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
      if (match) youtubeId = match[1];
    }
  }
  if (isYoutubeHost && !/^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) {
    mediaStatus('That YouTube link does not contain a valid video ID.');
    return;
  }
  let fallback = youtubeId ? 'YouTube video' : 'Linked video';
  try { fallback = decodeURIComponent(url.pathname.split('/').filter(Boolean).pop() || fallback); } catch (_) {}
  videoPlaylist.push({
    id: crypto.randomUUID(),
    type: youtubeId ? 'youtube' : 'link',
    mediaKind: 'video',
    title: safeMediaTitle(youtubeId ? 'YouTube video' : fallback.replace(/\.[^.]+$/, ''), youtubeId ? 'YouTube video' : 'Linked video'),
    url: url.href,
    ...(youtubeId ? { youtubeId } : {})
  });
  $('mediaLink').value = '';
  renderMediaPlaylist();
  update();
  save();
  mediaStatus(youtubeId ? 'YouTube video added to the playlist.' : 'Direct video link added to the playlist.');
}

function renderScheduledEvents() {
  const list = $('scheduledEventList');
  if (!list) return;
  list.replaceChildren();
  if (!scheduledEvents.length) {
    const empty = document.createElement('p'); empty.className = 'hint';
    empty.textContent = 'No scheduled messages added.'; list.append(empty); return;
  }
  scheduledEvents.forEach((event,index) => {
    const item = document.createElement('div'); item.className = 'media-item';
    const details = document.createElement('div'); details.className = 'media-item-title';
    details.textContent = event.time + ' · ' + event.message + ' (' + event.duration + 's)' + (event.sound === false ? ' · silent' : '');
    const actions = document.createElement('div'); actions.className = 'media-item-actions';
    const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'secondary'; edit.textContent = 'Edit';
    edit.addEventListener('click', () => {
      editingScheduledIndex = index;
      $('scheduledTime').value = event.time;
      $('scheduledMessage').value = event.message;
      $('scheduledDuration').value = event.duration || 30;
      $('scheduledSound').checked = event.sound !== false;
      $('addScheduledEvent').textContent = 'Save Scheduled Message';
      $('scheduledMessage').focus();
    });
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'secondary'; remove.textContent = 'Remove';
    remove.addEventListener('click', () => { scheduledEvents.splice(index,1); if (editingScheduledIndex === index) editingScheduledIndex = -1; renderScheduledEvents(); update(); save(); });
    actions.append(edit,remove); item.append(details,actions); list.append(item);
  });
}
function addScheduledEvent() {
  const time = $('scheduledTime').value;
  const message = $('scheduledMessage').value.trim();
  const duration = Math.max(5,Math.min(120,Number($('scheduledDuration').value) || 30));
  if (!time || !message) { setSaveStatus('Enter an event time and message first.'); return; }
  if (editingScheduledIndex < 0 && scheduledEvents.length >= 30) { setSaveStatus('The limit is 30 scheduled messages.'); return; }
  const eventData = {time,message:message.slice(0,180),duration,sound:$('scheduledSound').checked};
  if (editingScheduledIndex >= 0 && editingScheduledIndex < scheduledEvents.length) scheduledEvents[editingScheduledIndex] = eventData;
  else scheduledEvents.push(eventData);
  editingScheduledIndex = -1;
  scheduledEvents.sort((a,b) => a.time.localeCompare(b.time));
  $('scheduledMessage').value = '';
  $('addScheduledEvent').textContent = 'Add Scheduled Message';
  renderScheduledEvents();
  update();
  save();
  setSaveStatus('Scheduled message saved. OBS will display it once daily, 3 minutes before the set time.');
}
function updateVsBattleStatus(message) {
  const status = $('vsBattleStatus');
  if (status) status.textContent = message || (read().vsBattleEnabled ? 'Enabled. Press Show Now when you want the announcement to appear.' : 'VS announcement is OFF.');
}
function showVsBattleNow() {
  const data = read();
  if (!data.vsBattleEnabled) {
    setSaveStatus('Turn on Enable VS Battle Announcement first.');
    updateVsBattleStatus('Turn ON the feature before showing it.');
    return;
  }
  const duration = Math.max(3, Math.min(120, Number(data.vsBattleDuration) || 10));
  window.vsBattleUntil = Date.now() + duration * 1000;
  saveLocal();
  update();
  if (activeUser) saveCloudNow();
  updateVsBattleStatus('Showing now for ' + duration + ' seconds.');
}
function hideVsBattleNow() {
  window.vsBattleUntil = 0;
  saveLocal();
  update();
  if (activeUser) saveCloudNow();
  updateVsBattleStatus('Hidden.');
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
  if (id === 'vsBattleEnabled') { if (!$(id).checked) hideVsBattleNow(); else updateVsBattleStatus(); }
  if (activeUser) scheduleCloudSave();
}));
$('addScheduledEvent').addEventListener('click', addScheduledEvent);
$('vsBattleShowNow').addEventListener('click', showVsBattleNow);
$('vsBattleHideNow').addEventListener('click', hideVsBattleNow);
$('uploadKanakoBanner').addEventListener('click', () => $('kanakoBannerFile').click());
$('kanakoBannerFile').addEventListener('change', event => prepareKanakoBannerFile(event.target.files && event.target.files[0]));
$('saveKanakoBanner').addEventListener('click', uploadKanakoBanner);
$('restoreKanakoBannerDefault').addEventListener('click', restoreKanakoBannerDefault);
$('chooseMediaFiles').addEventListener('click', () => $('mediaFiles').click());
$('chooseAudioFiles').addEventListener('click', () => $('audioFiles').click());
$('playVideoPlaylist').addEventListener('click', () => selectMediaPlaylist('video'));
$('playAudioPlaylist').addEventListener('click', () => selectMediaPlaylist('audio'));
$('saveGithubToken').addEventListener('click', connectGitHub);
$('clearGithubToken').addEventListener('click', disconnectGitHub);
$('mediaFiles').addEventListener('change', event => uploadMediaFiles(event.target.files, 'video', 'mediaFiles'));
$('audioFiles').addEventListener('change', event => uploadMediaFiles(event.target.files, 'audio', 'audioFiles'));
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
try { githubToken = localStorage.getItem(GITHUB_TOKEN_KEY) || ''; } catch (_) { githubToken = ''; }
setGitHubStatus(githubToken ? 'GitHub token is saved in this browser. Checking connection…' : 'GitHub is not connected. Connect once to upload videos or MP3 audio.');
if (githubToken) connectGitHub();
update();
window.addEventListener('resize', fitPreview);
if ('ResizeObserver' in window) new ResizeObserver(fitPreview).observe($('previewViewport'));

if (!window.supabase || typeof window.supabase.createClient !== 'function') {
  setAuthStatus('Supabase client could not load. Check the internet connection and reload this page.');
  $('loginButton').disabled = true;
} else {
  client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  window.victorianGothicSupabaseClient = client;
  client.auth.onAuthStateChange((_event, session) => {
    window.setTimeout(() => handleSession(session), 0);
  });
  client.auth.getSession().then(({ data, error }) => {
    if (error) setAuthStatus('Could not check sign-in status: ' + error.message);
    else handleSession(data.session);
  });
}
})();