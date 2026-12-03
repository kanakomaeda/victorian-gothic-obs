(() => {
  'use strict';
  const params = new URLSearchParams(window.location.search);
  const root = document.getElementById('overlay');
  const scene = params.get('scene') || root.dataset.scene || 'gaming';
  root.dataset.scene = scene === 'broadcast' ? 'broadcast' : 'gaming';

  // Optional atmospheric visual preset. The layer sits behind stream panels
  // and UI so effects decorate the scene without obscuring chat or alerts.
  const effectLayer = document.getElementById('effectLayer');
  const allowedOverlayEffects = [
    'none', 'mist', 'embers', 'blood-rain', 'moonlight',
    'arcane-runes', 'lightning', 'glitch', 'snow', 'cinematic'
  ];
  const requestedEffect = params.get('effect') || 'none';
  const overlayEffect = allowedOverlayEffects.includes(requestedEffect) ? requestedEffect : 'none';
  const effectIntensity = boundedEffectNumber(params.get('effectIntensity'), 65, 0, 100);
  const effectSpeed = boundedEffectNumber(params.get('effectSpeed'), 100, 25, 300) / 100;
  const effectOpacity = boundedEffectNumber(params.get('effectOpacity'), 70, 0, 100) / 100;
  function boundedEffectNumber(raw, fallback, min, max) {
    if (raw === null || String(raw).trim() === '') return fallback;
    const value = Number(raw);
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  }
  if (effectLayer) {
    effectLayer.dataset.effect = overlayEffect;
    effectLayer.style.setProperty('--effect-intensity', String(effectIntensity / 100));
    effectLayer.style.setProperty('--effect-speed', String(effectSpeed));
    effectLayer.style.setProperty('--effect-opacity', String(effectOpacity));
    const effectDurations = {
      mist:[32,24], embers:[16,16], 'blood-rain':[3.5,3.5],
      moonlight:[12,12], 'arcane-runes':[48,6], lightning:[7,7],
      glitch:[4,5], snow:[18,18], cinematic:[9,9]
    };
    const durations = effectDurations[overlayEffect] || [16,16];
    effectLayer.style.setProperty('--effect-duration', (durations[0] / effectSpeed) + 's');
    effectLayer.style.setProperty('--effect-secondary-duration', (durations[1] / effectSpeed) + 's');
    if (overlayEffect === 'none' || effectIntensity === 0 || effectOpacity === 0) {
      effectLayer.hidden = true;
    }
  }

  // Optional layout controls. Clamp values to preserve a usable 1920x1080 composition.
  const boundedNumber = (name, fallback, min, max) => {
    const raw = params.get(name);
    if (raw === null || raw.trim() === '') return fallback;
    const value = Number(raw);
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  };
  // Text-only scene labels are configurable without changing HTML files.
  const setLabel = (selector, parameter, limit = 48) => {
    const value = params.get(parameter);
    const element = document.querySelector(selector);
    // Keep the authored HTML when no override is supplied. In particular, the
    // brand's nested <i> element provides its default Gothic wordmark styling.
    if (element && value !== null && value.trim()) element.textContent = value.trim().slice(0, limit);
  };
  setLabel('.brand', 'brand', 32);
  setLabel('.ticker-title', 'tickerLabel', 32);
  setLabel('.game-window-label', 'gameLabel', 40);
  // One combined chat column displays all connected Social Stream Ninja sources.
  const chatPanel = document.getElementById('chatPanel');
  if (params.get('chat') === 'off' ||
      (params.get('youtube') === 'off' && params.get('facebook') === 'off')) {
    chatPanel.hidden = true;
    root.classList.add('chat-hidden');
  }

  const statusPanel = document.querySelector('.status-panel');
  if (params.get('status') === 'off') statusPanel.hidden = true;

  const cameraColumn = document.querySelector('.camera-column');
  if (params.get('camera') === 'off') {
    cameraColumn.hidden = true;
    root.classList.add('camera-hidden');
  }
  root.style.setProperty('--camera-width', boundedNumber('cameraWidth', 330, 220, 520) + 'px');
  root.style.setProperty('--chat-width', boundedNumber('chatWidth', 300, 200, 460) + 'px');
  root.style.setProperty('--camera-height', boundedNumber('cameraHeight', 270, 120, 520) + 'px');
  const cameraLabel = params.get('cameraLabel');
  if (cameraLabel && cameraLabel.trim()) document.querySelector('.camera-label').textContent = cameraLabel.trim().slice(0, 48);

  // General-purpose live alert, separate from Breaking News.
  const alertText = params.get('alert');
  const streamAlert = document.getElementById('streamAlert');
  if (alertText) {
    document.getElementById('streamAlertCopy').textContent = alertText.slice(0, 180);
    const alertType = params.get('alertType');
    if (['info', 'success', 'warning'].includes(alertType)) streamAlert.dataset.type = alertType;
    root.classList.add('has-stream-alert');
    streamAlert.classList.add('is-visible');
    const alertSeconds = boundedNumber('alertSeconds', 10, 3, 60);
    window.setTimeout(() => {
      streamAlert.classList.remove('is-visible');
      root.classList.remove('has-stream-alert');
    }, alertSeconds * 1000);
  }

  const clock = document.getElementById('clock');
  // Browser Source cannot observe OBS's Start Streaming state by itself.
  // This elapsed timer starts when the overlay page loads and resets on reload.
  const streamStartedAt = Date.now();
  const updateClock = () => {
    const elapsedSeconds = Math.max(0, Math.floor((Date.now() - streamStartedAt) / 1000));
    const hours = Math.floor(elapsedSeconds / 3600);
    const minutes = Math.floor((elapsedSeconds % 3600) / 60);
    const seconds = elapsedSeconds % 60;
    clock.textContent = [hours, minutes, seconds]
      .map(value => String(value).padStart(2, '0'))
      .join(':');
  };
  // Do not run the elapsed timer when its containing camera column is hidden.
  if (!statusPanel.hidden && !cameraColumn.hidden) {
    updateClock();
    window.setInterval(updateClock, 1000);
  }

  const headline = params.get('headline');
  const breakingNews = document.getElementById('breakingNews');
  if (headline && params.get('breaking') === '1') {
    document.getElementById('breakingCopy').textContent = headline.slice(0, 180);
    breakingNews.classList.add('is-visible');
    // Use breakingSeconds=0 to keep the banner visible until the source reloads.
    if (params.get('breakingSeconds') !== '0') {
      const breakingSeconds = boundedNumber('breakingSeconds', 15, 3, 120);
      window.setTimeout(() => breakingNews.classList.remove('is-visible'), breakingSeconds * 1000);
    }
  }
  // Multiple daily scheduled event messages. Each event triggers three minutes
  // before its configured computer-local time and keeps its own daily trigger key.
  const scheduledEventsRaw = params.get('scheduledEvents');
  const scheduledHorrorAlert = document.getElementById('scheduledHorrorAlert');
  const scheduledHorrorCopy = document.getElementById('scheduledHorrorCopy');
  let scheduledEvents = [];
  if (scheduledEventsRaw) {
    try {
      const parsed = JSON.parse(scheduledEventsRaw);
      if (Array.isArray(parsed)) scheduledEvents = parsed.slice(0,30).filter(event =>
        event && typeof event === 'object' &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(String(event.time || '')) &&
        typeof event.message === 'string' && event.message.trim()
      );
    } catch (_) { scheduledEvents = []; }
  }
  if (scheduledEvents.length && scheduledHorrorAlert && scheduledHorrorCopy) {
    const triggeredToday = new Set();
    const displayQueue = [];
    let activeDisplayTimer = null;
    let displayingEvent = false;
    const playHorrorSound = () => {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      try {
        const audio = new AudioContextClass();
        const master = audio.createGain();
        master.gain.setValueAtTime(0.0001, audio.currentTime);
        master.gain.exponentialRampToValueAtTime(0.16, audio.currentTime + 0.12);
        master.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 3.2);
        master.connect(audio.destination);
        [[55,0],[82.41,0.04],[110,0.08]].forEach(([frequency, offset]) => {
          const oscillator = audio.createOscillator();
          const gain = audio.createGain();
          oscillator.type = 'sawtooth';
          oscillator.frequency.setValueAtTime(frequency, audio.currentTime + offset);
          oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.72, audio.currentTime + 2.8);
          gain.gain.setValueAtTime(0.0001, audio.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.32, audio.currentTime + 0.15);
          gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 3.1);
          oscillator.connect(gain); gain.connect(master);
          oscillator.start(audio.currentTime + offset);
          oscillator.stop(audio.currentTime + 3.25);
        });
        window.setTimeout(() => { if (audio.close) audio.close(); }, 3600);
      } catch (_) { /* Browser audio may be unavailable or blocked. */ }
    };
    const showNextScheduledEvent = () => {
      if (displayingEvent || !displayQueue.length) return;
      displayingEvent = true;
      const event = displayQueue.shift();
      scheduledHorrorCopy.textContent = String(event.message).slice(0,180);
      scheduledHorrorAlert.hidden = false;
      scheduledHorrorAlert.classList.add('is-visible');
      if (event.sound !== false) playHorrorSound();
      const duration = Math.min(120,Math.max(5,Number(event.duration)||30));
      activeDisplayTimer = window.setTimeout(() => {
        scheduledHorrorAlert.classList.remove('is-visible');
        scheduledHorrorAlert.hidden = true;
        activeDisplayTimer = null;
        displayingEvent = false;
        showNextScheduledEvent();
      }, duration * 1000);
    };
    const checkScheduledEvents = () => {
      const now = new Date();
      const dateKey = [now.getFullYear(),now.getMonth()+1,now.getDate()].join('-');
      scheduledEvents.forEach((event,index) => {
        const [hours,minutes] = event.time.split(':').map(Number);
        const target = new Date(now.getFullYear(),now.getMonth(),now.getDate(),hours,minutes,0,0);
        const triggerAt = target.getTime() - 180000;
        const eventKey = index + ':' + dateKey;
        if (now.getTime() >= triggerAt && now.getTime() < target.getTime() && !triggeredToday.has(eventKey)) {
          triggeredToday.add(eventKey);
          displayQueue.push(event);
        }
      });
      showNextScheduledEvent();
    };
    checkScheduledEvents();
    window.setInterval(checkScheduledEvents,1000);
  }

  const ticker = params.get('ticker');
  const tickerSection = document.getElementById('ticker');
  const tickerTrack = document.getElementById('tickerTrack');
  // Two identical text-only segments create a continuous, seamless marquee loop.
  const setTickerLine = value => {
    tickerTrack.replaceChildren();
    for (let index = 0; index < 2; index += 1) {
      const segment = document.createElement('span');
      segment.textContent = value;
      tickerTrack.append(segment);
    }
  };
  setTickerLine(tickerTrack.textContent);
  if (ticker === 'off') tickerSection.hidden = true;
  else if (ticker) setTickerLine(ticker.slice(0, 1000));
  // Keep the Gazette at a steady pixel velocity regardless of headline count.
  // The control-panel slider now offers a practical 10-120 px/sec range.
  const updateTickerScrollSpeed = () => {
    const pixelsPerSecond = boundedNumber('tickerPixelsPerSecond', 60, 10, 120);
    const firstSegment = tickerTrack.children[0];
    const segmentWidth = firstSegment
      ? (firstSegment.scrollWidth || firstSegment.textContent.length * 15)
      : 0;
    if (segmentWidth > 0) {
      tickerTrack.style.animationDuration = Math.max(1, segmentWidth / pixelsPerSecond) + 's';
    }
  };
  updateTickerScrollSpeed();

  // Legacy Social Stream Ninja fallback; YouTube API mode takes priority.
  // Its native source badges distinguish the platform on each message.
  const session = params.get('ssnSession');
  const password = params.get('ssnPassword');
  let youtubeEventsFrame = null;
  const youtubeApiBase = (params.get('youtubeApiBase') || '').replace(/\/$/, '');
  const youtubeViewerToken = params.get('youtubeViewerToken') || '';
  const youtubeApiEnabled = /^https:\/\//.test(youtubeApiBase) && /^[a-f0-9]{32,128}$/i.test(youtubeViewerToken);
  if (youtubeApiEnabled) root.classList.add('youtube-api-mode');
  if (!youtubeApiEnabled && session && /^[a-zA-Z0-9_-]{3,128}$/.test(session)) {
    const makeDockUrl = () => {
      const url = new URL('https://socialstream.ninja/dock.html');
      url.searchParams.set('session', session);
      url.searchParams.set('hidemenu', '');
      url.searchParams.set('darkmode', '');
      url.searchParams.set('showlikecount', '');
      url.searchParams.set('showsubscount', '');
      if (password) url.searchParams.set('password', password);
      return url.href;
    };
    const createChatFrame = () => {
      const frame = document.createElement('iframe');
      frame.title = 'Combined YouTube and Facebook live chat';
      frame.loading = 'eager';
      frame.referrerPolicy = 'no-referrer';
      frame.allow = 'autoplay';
      frame.src = makeDockUrl();
      return frame;
    };
    const combinedChat = document.getElementById('combinedChat');
  if (youtubeApiEnabled && combinedChat) combinedChat.classList.add('youtube-api-chat');
    combinedChat.replaceChildren();
    if (!chatPanel.hidden) {
      youtubeEventsFrame = createChatFrame();
      combinedChat.append(youtubeEventsFrame);
    } else {
      // Keep the YouTube event bridge alive even when the visible chat panel is hidden.
      youtubeEventsFrame = createChatFrame();
      youtubeEventsFrame.style.position = 'absolute';
      youtubeEventsFrame.style.width = '1px';
      youtubeEventsFrame.style.height = '1px';
      youtubeEventsFrame.style.opacity = '0';
      youtubeEventsFrame.style.pointerEvents = 'none';
      youtubeEventsFrame.style.left = '-10px';
      youtubeEventsFrame.style.top = '-10px';
      root.append(youtubeEventsFrame);
    }
  }

  // YouTube counters and named public-subscriber alerts arrive through the
  // Social Stream Ninja dock iframe's documented overlayNinja postMessage bridge.
  const youtubeStats = document.getElementById('youtubeStats');
  const youtubeStatsEnabled = params.get('youtubeStats') !== 'off';
  const subscriberAlertsEnabled = params.get('subscriberAlerts') !== 'off';
  const likeAlertsEnabled = params.get('likeAlerts') !== 'off';
  if (!youtubeStatsEnabled) youtubeStats.hidden = true;
  const youtubeSubscriberCount = document.getElementById('youtubeSubscriberCount');
  const youtubeLikeCount = document.getElementById('youtubeLikeCount');
  const youtubeEventAlert = document.getElementById('youtubeEventAlert');
  const youtubeEventKicker = document.getElementById('youtubeEventKicker');
  const youtubeEventName = document.getElementById('youtubeEventName');
  const youtubeEventThanks = document.getElementById('youtubeEventThanks');
  const japaneseVoiceEnabled = params.get('japaneseVoice') !== 'off';
  const subscriberThanks = (params.get('subscriberThanks') || 'チャンネル登録ありがとうございます！').slice(0, 180);
  const likeThanks = (params.get('likeThanks') || 'いいねをありがとうございます！').slice(0, 180);
  const subscriberSpeech = (params.get('subscriberSpeech') || '').slice(0, 180);
  const likeSpeech = (params.get('likeSpeech') || '').slice(0, 180);
  const voicePitch = boundedNumber('voicePitch', 1.12, 0.5, 2);
  const voiceRate = boundedNumber('voiceRate', 0.9, 0.5, 1.5);
  const alertSeconds = boundedNumber('youtubeAlertSeconds', 8, 3, 15);
  let previousYoutubeLikes = null;
  let youtubeAlertTimer = null;
  const seenSubscriberEvents = new Set();
  const formatCount = value => Number(value).toLocaleString('en-US');
  const speakJapanese = message => {
    if (!japaneseVoiceEnabled || !window.speechSynthesis ||
        typeof SpeechSynthesisUtterance !== 'function') return;
    try {
      const utterance = new SpeechSynthesisUtterance(message);
      utterance.lang = 'ja-JP';
      utterance.pitch = voicePitch;
      utterance.rate = voiceRate;
      const voices = window.speechSynthesis.getVoices();
      const japaneseVoices = voices.filter(voice => /^ja(?:-|$)/i.test(voice.lang || ''));
      const preferredVoice = japaneseVoices.find(voice =>
        /nanami|haruka|kyoko|mizuki|sayaka|female|女性/i.test(voice.name || '')
      ) || japaneseVoices[0];
      if (preferredVoice) utterance.voice = preferredVoice;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    } catch (_) {
      // Audio is optional; visual alerts and counters must keep working.
    }
  };
  const showYoutubeEventAlert = (kind, name, spokenMessage, countText = '') => {
    if (kind === 'subscriber') {
      youtubeEventKicker.textContent = '新しいチャンネル登録者！';
      youtubeEventName.textContent = name;
      youtubeEventThanks.textContent = subscriberThanks;
    } else {
      youtubeEventKicker.textContent = 'いいね！';
      youtubeEventName.textContent = countText;
      youtubeEventThanks.textContent = likeThanks;
    }
    youtubeEventAlert.hidden = false;
    youtubeEventAlert.classList.remove('is-visible');
    void youtubeEventAlert.offsetWidth;
    youtubeEventAlert.classList.add('is-visible');
    if (youtubeAlertTimer !== null) window.clearTimeout(youtubeAlertTimer);
    youtubeAlertTimer = window.setTimeout(() => {
      youtubeEventAlert.classList.remove('is-visible');
      youtubeEventAlert.hidden = true;
      youtubeAlertTimer = null;
    }, alertSeconds * 1000);
    const configuredSpeech = kind === 'subscriber' ? subscriberSpeech : likeSpeech;
    const speechText = (configuredSpeech || spokenMessage).replace(/\{name\}/g, name || '');
    speakJapanese(speechText);
  };

  // Direct YouTube Live Chat connection through the Cloudflare Worker.
  // The viewer token is read-only and intentionally separate from the admin token.
  let youtubeSocket = null;
  let youtubeReconnectTimer = null;
  const combinedChat = document.getElementById('combinedChat');
  const renderYoutubeChatMessage = message => {
    if (!combinedChat || !message || !message.id) return;
    if (Array.from(combinedChat.querySelectorAll('.youtube-chat-message')).some(node => node.dataset.messageId === String(message.id))) return;
    const row = document.createElement('article');
    row.className = 'youtube-chat-message';
    row.dataset.messageId = String(message.id).slice(0, 160);
    const photo = document.createElement('img');
    photo.className = 'youtube-chat-avatar';
    photo.alt = '';
    photo.loading = 'lazy';
    const photoUrl = String(message.authorPhoto || '');
    if (/^https:\/\//i.test(photoUrl)) photo.src = photoUrl;
    const body = document.createElement('div');
    body.className = 'youtube-chat-body';
    const authorLine = document.createElement('div');
    authorLine.className = 'youtube-chat-author-line';
    const author = document.createElement('div');
    author.className = 'youtube-chat-author';
    author.textContent = String(message.authorName || 'YouTube viewer').slice(0, 100);
    const platform = document.createElement('span');
    platform.className = 'youtube-chat-platform';
    platform.textContent = '▶ YouTube';
    const text = document.createElement('div');
    text.className = 'youtube-chat-text';
    text.textContent = String(message.text || '').slice(0, 2000);
    authorLine.append(author, platform);
    body.append(authorLine, text);
    row.append(photo, body);
    combinedChat.append(row);
    while (combinedChat.children.length > 60) combinedChat.firstElementChild.remove();
    combinedChat.scrollTop = combinedChat.scrollHeight;
  };
  const connectYoutubeApi = () => {
    if (!youtubeApiEnabled || youtubeSocket && [WebSocket.OPEN, WebSocket.CONNECTING].includes(youtubeSocket.readyState)) return;
    const socketUrl = youtubeApiBase.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:') +
      '/ws?token=' + encodeURIComponent(youtubeViewerToken);
    try {
      youtubeSocket = new WebSocket(socketUrl);
      youtubeSocket.addEventListener('open', () => {
        if (combinedChat && !combinedChat.querySelector('.youtube-chat-message')) {
          const note = combinedChat.querySelector('.setup-note');
          if (note) note.textContent = 'Connected to YouTube. Waiting for an active livestream…';
        }
      });
      youtubeSocket.addEventListener('message', event => {
        let data;
        try { data = JSON.parse(event.data); } catch (_) { return; }
        if (data.type === 'chat') {
          const note = combinedChat && combinedChat.querySelector('.setup-note');
          if (note) note.remove();
          renderYoutubeChatMessage(data.message);
        } else if (data.type === 'channel' && data.channel) {
          if (data.channel.subscriberCount !== null && data.channel.subscriberCount !== undefined) {
            youtubeSubscriberCount.textContent = formatCount(data.channel.subscriberCount);
            if (youtubeStatsEnabled) youtubeStats.hidden = false;
          }
          if (combinedChat) {
            const note = combinedChat.querySelector('.setup-note');
            if (note) note.textContent = 'YouTube channel connected: ' + String(data.channel.title || '').slice(0, 100) + '. Waiting for live chat…';
          }
        } else if (data.type === 'stats' && data.likeCount !== null && data.likeCount !== undefined) {
          const likes = Number(data.likeCount);
          if (!Number.isFinite(likes)) return;
          youtubeLikeCount.textContent = formatCount(likes);
          if (youtubeStatsEnabled) youtubeStats.hidden = false;
          if (likeAlertsEnabled && previousYoutubeLikes !== null && likes > previousYoutubeLikes) {
            const increase = likes - previousYoutubeLikes;
            showYoutubeEventAlert('like', '', 'いいねをありがとうございます！', '+' + formatCount(increase) + '  ·  ' + formatCount(likes) + ' LIKES');
          }
          previousYoutubeLikes = likes;
        } else if (data.type === 'status' && combinedChat) {
          const note = combinedChat.querySelector('.setup-note');
          if (note) note.textContent = data.live ? 'YouTube livestream connected.' : (data.message || 'Connected to YouTube. Waiting for an active livestream…');
        } else if (data.type === 'error' && combinedChat) {
          const note = combinedChat.querySelector('.setup-note');
          if (note) note.textContent = 'YouTube connection issue: ' + String(data.message || 'Unknown error').slice(0, 160);
        }
      });
      youtubeSocket.addEventListener('close', () => {
        youtubeReconnectTimer = window.setTimeout(connectYoutubeApi, 5000);
      });
      youtubeSocket.addEventListener('error', () => {
        try { youtubeSocket.close(); } catch (_) {}
      });
    } catch (_) {
      youtubeReconnectTimer = window.setTimeout(connectYoutubeApi, 8000);
    }
  };
  if (youtubeApiEnabled) {
    const legacyNote = combinedChat && combinedChat.querySelector('.setup-note');
    if (legacyNote) legacyNote.textContent = 'Connecting securely to YouTube Live Chat…';
    connectYoutubeApi();
  }

  const handleYoutubeEvent = data => {
    if (!data || data.type !== 'youtube') return;
    if (data.event === 'subscriber_update' && Number.isFinite(Number(data.meta))) {
      youtubeSubscriberCount.textContent = formatCount(Number(data.meta));
      if (youtubeStatsEnabled) youtubeStats.hidden = false;
      return;
    }
    if (data.event === 'likes_update' && Number.isFinite(Number(data.meta))) {
      const likes = Number(data.meta);
      youtubeLikeCount.textContent = formatCount(likes);
      if (youtubeStatsEnabled) youtubeStats.hidden = false;
      if (likeAlertsEnabled && previousYoutubeLikes !== null && likes > previousYoutubeLikes) {
        const increase = likes - previousYoutubeLikes;
        showYoutubeEventAlert(
          'like',
          '',
          'いいねをありがとうございます！',
          '+' + formatCount(increase) + '  ·  ' + formatCount(likes) + ' LIKES'
        );
      }
      previousYoutubeLikes = likes;
      return;
    }
    if (data.event === 'new_follower' && subscriberAlertsEnabled) {
      const name = typeof data.chatname === 'string' ? data.chatname.trim().slice(0, 80) : '';
      if (!name) return; // Private/anonymous subscriptions cannot produce named alerts.
      const meta = data.meta && typeof data.meta === 'object' ? data.meta : {};
      const eventKey = String(meta.channelId || data.userid || data.id || (name + ':' + (meta.subscribedAt || '')));
      if (seenSubscriberEvents.has(eventKey)) return;
      seenSubscriberEvents.add(eventKey);
      if (seenSubscriberEvents.size > 100) seenSubscriberEvents.delete(seenSubscriberEvents.values().next().value);
      const groupedCount = Number(meta.count) > 1 ? Number(meta.count) : 1;
      const shownName = groupedCount > 1 ? name + ' さん +' + (groupedCount - 1) : name;
      const spokenMessage = groupedCount > 1
        ? '新しいチャンネル登録ありがとうございます！'
        : name + 'さん、チャンネル登録ありがとうございます！';
      showYoutubeEventAlert('subscriber', shownName, spokenMessage);
    }
  };
  window.addEventListener('message', event => {
    if (event.source === window.parent && event.data &&
        event.data.victorianGothicTestAlert === 'subscriber') {
      showYoutubeEventAlert('subscriber', 'Kanako', 'Kanakoさん、チャンネル登録ありがとうございます！');
      return;
    }
    if (event.source === window.parent && event.data &&
        event.data.victorianGothicTestAlert === 'like') {
      showYoutubeEventAlert('like', '', 'いいねをありがとうございます！', '+1  ·  1 LIKES');
      return;
    }
    if (youtubeApiEnabled || !youtubeEventsFrame || event.source !== youtubeEventsFrame.contentWindow ||
        event.origin !== 'https://socialstream.ninja') return;
    const data = event.data && event.data.dataReceived && event.data.dataReceived.overlayNinja;
    if (data) handleYoutubeEvent(data);
  });

  // Local image library. Pass a comma-separated list of relative image paths in ?images=...
  const imageParam = params.get('images');
  const imageList = imageParam ? imageParam.split(',').map(v => v.trim()).filter(Boolean).slice(0, 40) : [];
  const flashLayer = document.getElementById('flashLayer');
  const flashImage = document.getElementById('flashImage');
  let lastImage = -1;
  // Respect the operating-system preference before scheduling or loading visual flashes.
  const motionPreference = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  let reduceMotion = Boolean(motionPreference && motionPreference.matches);
  const flashConfigured = imageList.length > 0 && params.get('flashes') !== 'off';
  const flashMinSeconds = boundedNumber('flashMinSeconds', 120, 30, 1800);
  const flashMaxSeconds = Math.max(
    flashMinSeconds,
    boundedNumber('flashMaxSeconds', 300, 30, 1800)
  );
  const flashEffectsParam = params.get('flashEffects');
  const allowedFlashEffects = ['fade', 'flash', 'glitch'];
  const flashEffects = flashEffectsParam
    ? flashEffectsParam.split(',').map(value => value.trim()).filter(value => allowedFlashEffects.includes(value))
    : allowedFlashEffects;
  const pickImage = () => {
    if (imageList.length === 1) return 0;
    let next = Math.floor(Math.random() * imageList.length);
    if (next === lastImage) next = (next + 1) % imageList.length;
    lastImage = next;
    return next;
  };
  let flashRequestId = 0;
  let flashScheduleTimer = null;
  let flashResetTimer = null;
  const triggerFlash = () => {
    if (!imageList.length || reduceMotion) return;
    const source = imageList[pickImage()];
    let resolved;
    try { resolved = new URL(source, document.baseURI); } catch (_) { return; }
    // Image flashes are a local library feature: never let a URL parameter
    // make the Browser Source load arbitrary local files or third-party URLs.
    const imageLibrary = new URL('assets/images/', document.baseURI);
    let decodedPath;
    let decodedLibraryPath;
    try {
      decodedPath = decodeURIComponent(resolved.pathname);
      decodedLibraryPath = decodeURIComponent(imageLibrary.pathname);
    } catch (_) { return; }
    // Reject encoded path separators and traversal even when the URL parser
    // leaves them percent-encoded in pathname (notably file:// URLs).
    if (/%2f|%5c/i.test(resolved.pathname) ||
        decodedPath.includes('\\') ||
        decodedPath.split('/').includes('..') ||
        resolved.origin !== imageLibrary.origin ||
        resolved.protocol !== imageLibrary.protocol ||
        resolved.host !== imageLibrary.host ||
        !decodedPath.startsWith(decodedLibraryPath) ||
        !['file:', 'http:', 'https:'].includes(resolved.protocol)) return;

    // Preload with a fresh Image instance so cached/repeated paths still trigger
    // a new effect reliably in OBS's Chromium Browser Source.
    const requestId = ++flashRequestId;
    const preload = new Image();
    preload.onload = () => {
      if (requestId !== flashRequestId) return;
      flashImage.src = resolved.href;
      const effects = flashEffects.length ? flashEffects : ['fade'];
      const effect = effects[Math.floor(Math.random() * effects.length)];
      flashLayer.dataset.effect = effect;
      flashLayer.classList.remove('is-active');
      void flashLayer.offsetWidth;
      flashLayer.classList.add('is-active');
      if (flashResetTimer !== null) window.clearTimeout(flashResetTimer);
      flashResetTimer = window.setTimeout(() => {
        flashLayer.classList.remove('is-active');
        flashResetTimer = null;
      }, 2800);
    };
    preload.onerror = () => {
      if (requestId === flashRequestId) flashLayer.classList.remove('is-active');
    };
    preload.src = resolved.href;
  };
  const scheduleFlash = () => {
    if (!flashConfigured || reduceMotion) return;
    const rangeMs = (flashMaxSeconds - flashMinSeconds) * 1000;
    const delay = flashMinSeconds * 1000 + Math.floor(Math.random() * (rangeMs + 1));
    flashScheduleTimer = window.setTimeout(() => {
      flashScheduleTimer = null;
      if (reduceMotion) return;
      triggerFlash();
      scheduleFlash();
    }, delay);
  };
  const handleMotionPreferenceChange = event => {
    const nextPreference = Boolean(event.matches);
    if (nextPreference === reduceMotion) return;
    reduceMotion = nextPreference;
    if (reduceMotion) {
      if (flashScheduleTimer !== null) window.clearTimeout(flashScheduleTimer);
      flashScheduleTimer = null;
      if (flashResetTimer !== null) window.clearTimeout(flashResetTimer);
      flashResetTimer = null;
      // Ignore an image preload that completes after reduced motion is enabled.
      flashRequestId += 1;
      flashLayer.classList.remove('is-active');
    } else if (flashConfigured) {
      scheduleFlash();
    }
  };
  if (motionPreference) {
    if (typeof motionPreference.addEventListener === 'function') {
      motionPreference.addEventListener('change', handleMotionPreferenceChange);
    } else if (typeof motionPreference.addListener === 'function') {
      motionPreference.addListener(handleMotionPreferenceChange);
    }
  }
  if (flashConfigured && !reduceMotion) scheduleFlash();

  // In OBS, use Sources > right-click Browser Source > Interact, then Alt+Shift+F.
  window.addEventListener('keydown', event => {
    if (event.altKey && event.shiftKey && event.code === 'KeyF') {
      event.preventDefault();
      triggerFlash();
    }
  });

  document.title = root.dataset.scene === 'gaming'
    ? 'Victorian Gothic — Gaming Scene'
    : 'Victorian Gothic — Broadcast Studio';
})();