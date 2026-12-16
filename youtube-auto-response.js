(() => {
'use strict';
const $ = id => document.getElementById(id);
const SUPABASE_URL = 'https://sszhcggkfiofktjpncyy.supabase.co';
const SUPABASE_KEY = 'sb_publishable_YaYdu9q4ug1f4THOqzpKlA_G7H9KkQt';
const ADMIN_EMAIL = 'kanak0.ma3da@gmail.com';
const YOUTUBE_SCOPE = 'https://www.googleapis.com/auth/youtube.force-ssl';
const CONFIG_KEY = 'victorianGothicYouTubeAutoResponse';
let supabase = null;
let googleTokenClient = null;
let accessToken = '';
let running = false;
let stopRequested = false;
let currentChatId = '';
let nextPageToken = '';
let pollingInterval = 5000;
let ownChannelId = '';
let seenMessageIds = new Set();
let viewerCooldowns = new Map();
let lastReplyAt = 0;

function setStatus(message) {
  const target = $('ytAutoResponseStatus');
  if (target) target.textContent = message;
}
function config() {
  return {
    enabled: Boolean($('ytAutoResponseEnabled')?.checked),
    clientId: String($('ytGoogleClientId')?.value || '').trim(),
    reply: String($('ytAutoResponseText')?.value || '(hmmm😖)').trim().slice(0,80) || '(hmmm😖)',
    cooldown: Math.max(30, Math.min(300, Number($('ytAutoResponseCooldown')?.value) || 60))
  };
}
function saveConfig() {
  try { localStorage.setItem(CONFIG_KEY, JSON.stringify(config())); } catch (_) {}
}
function restoreConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}');
    if ($('ytAutoResponseEnabled')) $('ytAutoResponseEnabled').checked = saved.enabled === true;
    if ($('ytGoogleClientId')) $('ytGoogleClientId').value = String(saved.clientId || '');
    if ($('ytAutoResponseText')) $('ytAutoResponseText').value = String(saved.reply || '(hmmm😖)').slice(0,80);
    if ($('ytAutoResponseCooldown')) $('ytAutoResponseCooldown').value = String([30,60,120,300].includes(Number(saved.cooldown)) ? Number(saved.cooldown) : 60);
  } catch (_) {}
}
function setButtons() {
  if ($('ytStartButton')) $('ytStartButton').disabled = running;
  if ($('ytStopButton')) $('ytStopButton').disabled = !running;
}
async function currentSession() {
  if (!supabase) throw new Error('Supabase client is unavailable. Reload the Control Panel.');
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const user = data.session?.user;
  if (!user || String(user.email || '').toLowerCase() !== ADMIN_EMAIL) {
    throw new Error('Sign in to the Victorian Gothic Control Panel administrator account first.');
  }
  return data.session;
}
function connectYouTube() {
  const cfg = config();
  if (!cfg.clientId || !cfg.clientId.includes('.apps.googleusercontent.com')) {
    setStatus('Enter a valid Google OAuth Web Client ID first.');
    return;
  }
  saveConfig();
  if (!window.google?.accounts?.oauth2) {
    setStatus('Google sign-in is still loading. Wait a moment, then click Connect YouTube again.');
    return;
  }
  googleTokenClient = google.accounts.oauth2.initTokenClient({
    client_id: cfg.clientId,
    scope: YOUTUBE_SCOPE,
    callback: response => {
      if (response.error || !response.access_token) {
        setStatus('Google authorization failed: ' + (response.error_description || response.error || 'No access token returned.'));
        return;
      }
      accessToken = response.access_token;
      setStatus('YouTube connected. Click Start Auto Response when your livestream is active.');
    },
    error_callback: error => setStatus('Google authorization window failed: ' + (error?.message || error?.type || 'unknown error'))
  });
  googleTokenClient.requestAccessToken({ prompt: 'consent' });
}
async function youtubeRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: 'Bearer ' + accessToken,
      ...(options.headers || {})
    }
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const reason = payload.error?.message || payload.error?.errors?.[0]?.reason || ('HTTP ' + response.status);
    throw new Error('YouTube API: ' + reason);
  }
  return payload;
}
async function findLiveChat() {
  const data = await youtubeRequest('https://youtube.googleapis.com/youtube/v3/liveBroadcasts?part=snippet%2Cstatus&mine=true&broadcastStatus=active&maxResults=10');
  const live = (data.items || []).find(item =>
    ['live','testing'].includes(item.status?.lifeCycleStatus) && item.snippet?.liveChatId
  );
  if (!live) throw new Error('No active YouTube livestream with an available live chat was found. Start your scheduled livestream first.');
  return live.snippet.liveChatId;
}
async function findOwnChannel() {
  const data = await youtubeRequest('https://youtube.googleapis.com/youtube/v3/channels?part=id&mine=true');
  return data.items?.[0]?.id || '';
}
async function classifyMessage(message) {
  const session = await currentSession();
  const { data, error } = await supabase.functions.invoke('youtube-auto-response-classify', {
    body: { message: String(message || '').slice(0,500) },
    headers: { Authorization: 'Bearer ' + session.access_token }
  });
  if (error) throw new Error('AI classification failed: ' + (error.message || 'Edge Function error'));
  return data?.is_personal_information_question === true;
}
async function postReply(message) {
  const body = {
    snippet: {
      liveChatId: currentChatId,
      type: 'textMessageEvent',
      textMessageDetails: { messageText: message }
    }
  };
  await youtubeRequest('https://youtube.googleapis.com/youtube/v3/liveChat/messages?part=snippet', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}
async function handleMessages(items) {
  for (const item of items || []) {
    if (stopRequested) return;
    if (!item?.id || seenMessageIds.has(item.id)) continue;
    seenMessageIds.add(item.id);
    if (seenMessageIds.size > 5000) seenMessageIds = new Set(Array.from(seenMessageIds).slice(-2500));
    const author = item.authorDetails || {};
    if (ownChannelId && author.channelId === ownChannelId) continue;
    const text = String(item.snippet?.textMessageDetails?.messageText || '').trim();
    const viewerId = String(author.channelId || author.displayName || 'unknown').slice(0,160);
    if (!text || text.length > 500 || !viewerId) continue;
    const now = Date.now();
    if (now - (viewerCooldowns.get(viewerId) || 0) < config().cooldown * 1000) continue;
    if (now - lastReplyAt < 8000) continue;
    try {
      const isPersonal = await classifyMessage(text);
      if (!isPersonal || stopRequested) continue;
      await postReply(config().reply);
      viewerCooldowns.set(viewerId, Date.now());
      lastReplyAt = Date.now();
      setStatus('Auto response sent. Monitoring YouTube live chat…');
    } catch (error) {
      setStatus(error.message || 'A message could not be processed. No reply was sent.');
      if (/invalid jwt|unauthorized|token has been expired|invalid credentials/i.test(error.message || '')) {
        stopRequested = true;
        break;
      }
    }
  }
}
function wait(ms) {
  return new Promise(resolve => window.setTimeout(resolve, ms));
}
async function pollChat() {
  const initial = await youtubeRequest('https://youtube.googleapis.com/youtube/v3/liveChat/messages?part=snippet%2CauthorDetails%2Cid&liveChatId=' + encodeURIComponent(currentChatId) + '&maxResults=2000');
  nextPageToken = initial.nextPageToken || '';
  pollingInterval = Math.max(1000, Number(initial.pollingIntervalMillis) || 5000);
  setStatus('Connected to live chat. Waiting for new messages…');
  while (!stopRequested && nextPageToken) {
    await wait(pollingInterval);
    if (stopRequested) break;
    const url = 'https://youtube.googleapis.com/youtube/v3/liveChat/messages?part=snippet%2CauthorDetails%2Cid&liveChatId=' +
      encodeURIComponent(currentChatId) + '&maxResults=2000&pageToken=' + encodeURIComponent(nextPageToken);
    const page = await youtubeRequest(url);
    nextPageToken = page.nextPageToken || '';
    pollingInterval = Math.max(1000, Number(page.pollingIntervalMillis) || pollingInterval);
    await handleMessages(page.items || []);
    if (page.offlineAt) break;
  }
}
async function start() {
  if (running) return;
  if (!config().enabled) {
    setStatus('Enable the AI personal-information auto response checkbox first.');
    return;
  }
  if (!accessToken) {
    setStatus('Connect your YouTube channel first.');
    return;
  }
  running = true;
  stopRequested = false;
  setButtons();
  try {
    await currentSession();
    currentChatId = await findLiveChat();
    ownChannelId = await findOwnChannel();
    nextPageToken = '';
    seenMessageIds = new Set();
    viewerCooldowns = new Map();
    lastReplyAt = 0;
    setStatus('Found your active livestream. Connecting to chat…');
    await pollChat();
    if (!stopRequested) setStatus('The livestream chat ended or is no longer available.');
  } catch (error) {
    setStatus(error.message || 'Auto response stopped because of an unexpected error.');
  } finally {
    running = false;
    stopRequested = false;
    currentChatId = '';
    setButtons();
  }
}
function stop() {
  stopRequested = true;
  setStatus('Stopping YouTube AI Auto Response…');
  if (!running) setButtons();
}
function init() {
  restoreConfig();
  if (!window.supabase?.createClient) {
    setStatus('Supabase client failed to load. Reload the Control Panel.');
    return;
  }
  supabase = window.victorianGothicSupabaseClient || window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  ['ytAutoResponseEnabled','ytGoogleClientId','ytAutoResponseText','ytAutoResponseCooldown'].forEach(id => {
    $(id)?.addEventListener('change', saveConfig);
    $(id)?.addEventListener('input', saveConfig);
  });
  $('ytConnectButton')?.addEventListener('click', connectYouTube);
  $('ytStartButton')?.addEventListener('click', start);
  $('ytStopButton')?.addEventListener('click', stop);
  setButtons();
  setStatus('Configure the Google OAuth Client ID and connect your YouTube channel. The Control Panel must stay open during the livestream.');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
})();