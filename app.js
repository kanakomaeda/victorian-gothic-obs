(() => {
  'use strict';
  let activeMediaPlaylist = [];
  let activeMediaIndex = 0;
  let activeMediaSignature = '';
  let activeMediaType = 'video';
  let failedMediaIds = new Set();
  let youtubePlayer = null;
  let youtubeApiLoading = false;
  let youtubeApiReady = false;
  let pendingYoutubeItem = null;
  let activeYoutubeId = '';
  const isPreviewMode = new URLSearchParams(window.location.search).get('preview') === '1';

  function ensureYoutubePlayer() {
    if (youtubePlayer || youtubeApiLoading) return;
    youtubeApiLoading = true;
    window.onYouTubeIframeAPIReady = () => {
      youtubeApiReady = true;
      const mount = document.getElementById('mediaPlayerYouTube');
      if (!mount || !window.YT || !window.YT.Player) return;
      youtubePlayer = new window.YT.Player(mount, {
        width: '100%',
        height: '100%',
        videoId: '',
        playerVars: { autoplay: 0, controls: 1, playsinline: 1, rel: 0, origin: window.location.origin },
        events: {
          onReady: () => {
            if (pendingYoutubeItem) playYoutubeItem(pendingYoutubeItem);
          },
          onStateChange: event => {
            if (!window.YT || !event || event.data !== window.YT.PlayerState.ENDED) return;
            const item = activeMediaPlaylist[activeMediaIndex];
            if (!item || !item.youtubeId) return;
            if (item.loop === true) {
              youtubePlayer.seekTo(0, true);
              youtubePlayer.playVideo();
            } else {
              advanceMediaPlaylist();
            }
          },
          onError: () => {
            const item = activeMediaPlaylist[activeMediaIndex];
            if (item && item.youtubeId) failActiveMediaItem(String(item.id || item.url));
          }
        }
      });
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      youtubeApiLoading = false;
      const caption = document.getElementById('mediaPlayerCaption');
      if (caption) caption.textContent = 'YOUTUBE PLAYER UNAVAILABLE · CHECK INTERNET ACCESS';
    };
    document.head.append(script);
  }

  function playYoutubeItem(item) {
    pendingYoutubeItem = item;
    if (!youtubePlayer || !youtubeApiReady) {
      ensureYoutubePlayer();
      return;
    }
    const youtubeId = String(item.youtubeId || '');
    if (!/^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) {
      failActiveMediaItem(String(item.id || item.url));
      return;
    }
    activeYoutubeId = youtubeId;
    const frame = document.getElementById('mediaPlayerYouTubeFrame');
    if (frame) frame.hidden = false;
    if (isPreviewMode) youtubePlayer.mute();
    else youtubePlayer.unMute();
    if (youtubePlayer.getVideoData && youtubePlayer.getVideoData().video_id === youtubeId) {
      youtubePlayer.playVideo();
    } else {
      youtubePlayer.loadVideoById({ videoId: youtubeId, suggestedQuality: 'large' });
    }
  }

  function stopYoutubePlayer() {
    pendingYoutubeItem = null;
    if (youtubePlayer && typeof youtubePlayer.pauseVideo === 'function') youtubePlayer.pauseVideo();
    const frame = document.getElementById('mediaPlayerYouTubeFrame');
    if (frame) frame.hidden = true;
  }

  function startMediaItem(index) {
    const panel = document.getElementById('mediaPlayerPanel');
    const video = document.getElementById('mediaPlayerVideo');
    const audio = document.getElementById('mediaPlayerAudio');
    const youtubeFrame = document.getElementById('mediaPlayerYouTubeFrame');
    const caption = document.getElementById('mediaPlayerCaption');
    if (!panel || !video || !audio || !caption || !activeMediaPlaylist.length) return;
    const requestedIndex = (index + activeMediaPlaylist.length) % activeMediaPlaylist.length;
    let selectedIndex = -1;
    for (let offset = 0; offset < activeMediaPlaylist.length; offset += 1) {
      const candidateIndex = (requestedIndex + offset) % activeMediaPlaylist.length;
      const candidate = activeMediaPlaylist[candidateIndex];
      if (!failedMediaIds.has(String(candidate.id || candidate.url))) {
        selectedIndex = candidateIndex;
        break;
      }
    }
    if (selectedIndex < 0) {
      stopYoutubePlayer();
      [video, audio].forEach(element => element.pause());
      caption.textContent = 'NO PLAYABLE MEDIA · REMOVE EMPTY OR INVALID FILES';
      return;
    }
    activeMediaIndex = selectedIndex;
    const item = activeMediaPlaylist[activeMediaIndex];
    const isAudio = activeMediaType === 'audio';
    const isYoutube = !isAudio && Boolean(item.youtubeId || item.type === 'youtube');
    const player = isAudio ? audio : video;
    const otherPlayer = isAudio ? video : audio;
    const mediaId = String(item.id || item.url);
    [video, audio].forEach(element => element.pause());
    player.loop = !isYoutube && item.loop === true;
    otherPlayer.loop = false;
    video.hidden = isAudio || isYoutube;
    audio.hidden = !isAudio;
    if (youtubeFrame) youtubeFrame.hidden = !isYoutube;
    caption.textContent = item.title || (isAudio ? 'MP3 AUDIO' : isYoutube ? 'YOUTUBE VIDEO' : 'MEDIA PLAYER');
    if (isYoutube) {
      [video, audio].forEach(element => {
        element.removeAttribute('src');
        element.dataset.mediaId = '';
        element.load();
      });
      playYoutubeItem(item);
    } else {
      stopYoutubePlayer();
      if (player.dataset.mediaId !== mediaId) {
        player.removeAttribute('src');
        player.dataset.mediaId = mediaId;
        player.src = item.url;
        player.muted = isPreviewMode;
        player.load();
      }
      otherPlayer.removeAttribute('src');
      otherPlayer.dataset.mediaId = '';
      otherPlayer.load();
      player.play().catch(error => {
        if (error && error.name === 'NotSupportedError') {
          failActiveMediaItem(mediaId);
          return;
        }
        caption.textContent = (item.title || 'MEDIA') + ' · PLAYBACK BLOCKED';
      });
    }
    const previous = document.getElementById('mediaPlayerPrevious');
    const next = document.getElementById('mediaPlayerNext');
    if (previous) previous.disabled = activeMediaPlaylist.length < 2;
    if (next) next.disabled = activeMediaPlaylist.length < 2;
  }

  function setMediaPlaylist(value, mediaType = 'video') {
    const list = Array.isArray(value) ? value.filter(item => {
      if (!item || typeof item.url !== 'string') return false;
      try { const url = new URL(item.url); return url.protocol === 'http:' || url.protocol === 'https:'; }
      catch (_) { return false; }
    }).slice(0, 50) : [];
    const signature = mediaType + ':' + JSON.stringify(list.map(item => [item.id || '', item.url, item.youtubeId || '', item.mediaKind || mediaType]));
    const panel = document.getElementById('mediaPlayerPanel');
    const video = document.getElementById('mediaPlayerVideo');
    const audio = document.getElementById('mediaPlayerAudio');
    if (!panel || !video || !audio) return;
    if (signature === activeMediaSignature) {
      activeMediaPlaylist = list.map(item => ({ ...item, mediaKind: mediaType }));
      activeMediaType = mediaType === 'audio' ? 'audio' : 'video';
      const currentItem = activeMediaPlaylist[activeMediaIndex];
      const currentPlayer = activeMediaType === 'audio' ? audio : video;
      if (currentItem && !currentItem.youtubeId) currentPlayer.loop = currentItem.loop === true;
      return;
    }
    activeMediaSignature = signature;
    activeMediaPlaylist = list.map(item => ({ ...item, mediaKind: mediaType }));
    activeMediaType = mediaType === 'audio' ? 'audio' : 'video';
    failedMediaIds = new Set();
    if (!list.length) {
      panel.hidden = true;
      stopYoutubePlayer();
      [video, audio].forEach(player => {
        player.pause();
        player.removeAttribute('src');
        player.dataset.mediaId = '';
        player.load();
      });
      return;
    }
    panel.hidden = false;
    startMediaItem(0);
  }

  function advanceMediaPlaylist() {
    if (activeMediaPlaylist.length) startMediaItem((activeMediaIndex + 1) % activeMediaPlaylist.length);
  }
  function goToPreviousMedia() {
    if (activeMediaPlaylist.length) startMediaItem((activeMediaIndex - 1 + activeMediaPlaylist.length) % activeMediaPlaylist.length);
  }
  const previousMediaButton = document.getElementById('mediaPlayerPrevious');
  const nextMediaButton = document.getElementById('mediaPlayerNext');
  if (previousMediaButton) previousMediaButton.addEventListener('click', goToPreviousMedia);
  if (nextMediaButton) nextMediaButton.addEventListener('click', advanceMediaPlaylist);
  const mediaVideo = document.getElementById('mediaPlayerVideo');
  const mediaAudio = document.getElementById('mediaPlayerAudio');
  [mediaVideo, mediaAudio].forEach(player => {
    if (!player) return;
    player.addEventListener('ended', () => {
      const currentItem = activeMediaPlaylist[activeMediaIndex];
      if (!currentItem || currentItem.youtubeId || currentItem.mediaKind !== (player === mediaAudio ? 'audio' : 'video')) return;
      if (currentItem.loop === true) return;
      advanceMediaPlaylist();
    });
    player.addEventListener('error', () => {
      const currentItem = activeMediaPlaylist[activeMediaIndex];
      if (!currentItem || currentItem.youtubeId) return;
      const expectedPlayer = currentItem.mediaKind === 'audio' ? mediaAudio : mediaVideo;
      if (player !== expectedPlayer) return;
      failActiveMediaItem(String(currentItem.id || currentItem.url));
    });
  });

  function failActiveMediaItem(mediaId) {
    const currentItem = activeMediaPlaylist[activeMediaIndex];
    if (!currentItem) return;
    const currentId = String(currentItem.id || currentItem.url);
    if (mediaId && mediaId !== currentId) return;
    failedMediaIds.add(currentId);
    if (failedMediaIds.size >= activeMediaPlaylist.length) {
      const video = document.getElementById('mediaPlayerVideo');
      const audio = document.getElementById('mediaPlayerAudio');
      [video, audio].forEach(player => player && player.pause());
      stopYoutubePlayer();
      const caption = document.getElementById('mediaPlayerCaption');
      if (caption) caption.textContent = 'NO PLAYABLE MEDIA · REMOVE EMPTY OR INVALID FILES';
      return;
    }
    startMediaItem(activeMediaIndex + 1);
  }

  const previewQuery = new URLSearchParams(window.location.search);
  if (previewQuery.get('preview') === '1') {
    try { setMediaPlaylist(JSON.parse(previewQuery.get('mediaPlaylist') || '[]'), previewQuery.get('mediaType') || 'video'); }
    catch (_) { setMediaPlaylist([]); }
  }

  // Supabase-backed shared settings. The public overlay only reads; only the
  // designated owner can write through the authenticated Control Panel.
  if (window.supabase && typeof window.supabase.createClient === 'function' &&
      new URLSearchParams(window.location.search).get('preview') !== '1') {
    const syncClient = window.supabase.createClient(
      'https://sszhcggkfiofktjpncyy.supabase.co',
      'sb_publishable_YaYdu9q4ug1f4THOqzpKlA_G7H9KkQt',
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
    );
    let newestSettingsTimestamp = 0;
    const applySharedSettings = row => {
      if (!row || !row.settings || typeof row.settings !== 'object') return;
      const timestamp = Date.parse(row.updated_at || '') || 0;
      if (timestamp && timestamp < newestSettingsTimestamp) return;
      if (timestamp) newestSettingsTimestamp = timestamp;
      const settings = row.settings;
      if (typeof window.victorianGothicSetRotatingMessages === 'function') {
        window.victorianGothicSetRotatingMessages([settings.message1, settings.message2, settings.message3]);
      }
      if (typeof window.victorianGothicSetScheduledEvents === 'function') {
        window.victorianGothicSetScheduledEvents(settings.scheduledEvents);
      }
      if (typeof window.victorianGothicSetKanakoBannerSettings === 'function') {
        window.victorianGothicSetKanakoBannerSettings({
          enabled: settings.kanakoBannerEnabled !== false,
          position: settings.kanakoBannerPosition || 'bottom-center',
          width: settings.kanakoBannerWidth ?? 540,
          bottom: settings.kanakoBannerBottom ?? 118,
          imageUrl: settings.kanakoBannerImageUrl || ''
        });
      }
      const root = document.getElementById('overlay');
      if (!root) return;
      const setText = (selector, value, limit = 48) => {
        const el = document.querySelector(selector);
        if (!el) return;
        const text = String(value ?? '').trim().slice(0, limit);
        el.textContent = text;
        el.hidden = !text;
      };
      const brand = String(settings.brand || '').trim().slice(0, 32);
      const brandContainer = document.querySelector('.brand');
      const brandText = document.querySelector('.brand-text');
      const brandLogo = document.querySelector('.brand-logo');
      const isGhielLogo = brand.toUpperCase() === 'GHIEL';
      if (brandContainer) brandContainer.hidden = !brand;
      if (brandText) {
        brandText.textContent = brand;
        brandText.hidden = !brand || isGhielLogo;
      }
      if (brandLogo) brandLogo.hidden = !isGhielLogo;
      if (brand !== lastRealtimeBrand) {
        lastRealtimeBrand = brand;
        playBrandIntro(root, Boolean(brand), isGhielLogo);
      }
      setText('.game-window-label', settings.gameLabel, 40);
      setText('.ticker-title', settings.tickerLabel || 'THE GOTHIC GAZETTE', 32);
      setText('.camera-label', settings.cameraLabel || 'LIVE FROM SAPPHIRE 1', 48);
      const scene = 'broadcast';
      root.dataset.scene = scene;
      document.title = 'Victorian Gothic — Broadcast Studio';
      const selectedType = settings.activeMediaType === 'audio' ? 'audio' : 'video';
      const selectedList = selectedType === 'audio' ? (settings.audioPlaylist || []) : (settings.videoPlaylist || settings.mediaPlaylist || []);
      setMediaPlaylist(selectedList, selectedType);
      const cameraColumn = document.querySelector('.camera-column');
      const statusPanel = document.querySelector('.status-panel');
      const tickerPanel = document.getElementById('ticker');
      if (cameraColumn) cameraColumn.hidden = settings.camera === false;
      if (statusPanel) statusPanel.hidden = settings.status === false;
      if (tickerPanel) tickerPanel.hidden = settings.ticker === false;
      root.style.setProperty('--camera-width', Math.max(220, Math.min(520, Number(settings.cameraWidth) || 330)) + 'px');
      root.style.setProperty('--camera-height', Math.max(120, Math.min(520, Number(settings.cameraHeight) || 270)) + 'px');
      const tickerTrack = document.getElementById('tickerTrack');
      if (tickerTrack) {
        const message = String(settings.tickerMessage || '').trim().slice(0,1000);
        if (message) {
          tickerTrack.replaceChildren();
          for (let index=0; index<2; index++) {
            const segment = document.createElement('span');
            segment.textContent = message;
            tickerTrack.append(segment);
          }
        }
        const tickerWindowWidth = tickerTrack.parentElement?.clientWidth || 0;
        tickerTrack.style.setProperty('--ticker-window-width', tickerWindowWidth + 'px');
        const firstSegment = tickerTrack.children[0];
        const pixelsPerSecond = Math.max(10,Math.min(120,Number(settings.tickerPixelsPerSecond ?? 60)));
        if (firstSegment) {
          const width = firstSegment.scrollWidth || (firstSegment.textContent.length * 15 + tickerWindowWidth + 60);
          if (width > 0) tickerTrack.style.setProperty('--ticker-animation-duration', Math.max(1,width/pixelsPerSecond) + 's');
        }
      }
      const effectLayer = document.getElementById('effectLayer');
      if (effectLayer) {
        const allowed = ['none','embers','blood-rain','moonlight','arcane-runes','lightning','glitch','snow','cinematic'];
        const effect = allowed.includes(settings.effect) ? settings.effect : 'none';
        const oldEffect = effectLayer.dataset.effect;
        effectLayer.dataset.effect = effect;
        effectLayer.style.setProperty('--effect-intensity', String(Math.max(0,Math.min(100,Number(settings.effectIntensity ?? 65)))/100));
        effectLayer.style.setProperty('--effect-opacity', String(Math.max(0,Math.min(100,Number(settings.effectOpacity ?? 70)))/100));
        const liveSpeed = Math.max(25,Math.min(300,Number(settings.effectSpeed ?? 100)))/100;
        effectLayer.style.setProperty('--effect-speed', String(liveSpeed));
        const effectDurations = {embers:[16,16],'blood-rain':[2.7,2.7],moonlight:[12,12],'arcane-runes':[48,6],lightning:[7,7],glitch:[4,5],snow:[18,18],cinematic:[9,9]};
        const duration = effectDurations[effect] || [16,16];
        effectLayer.style.setProperty('--effect-duration',(duration[0]/liveSpeed)+'s');
        effectLayer.style.setProperty('--effect-secondary-duration',(duration[1]/liveSpeed)+'s');
        if (oldEffect !== effect) {
          // A running WebGL scene is initialized for its original preset.
          // Switch the live preset immediately using the built-in CSS fallback;
          // a later full scene load can restore the richer WebGL renderer.
          const canvas = effectLayer.querySelector && effectLayer.querySelector('.webgl-effect-canvas');
          if (canvas) canvas.style.display = 'none';
        }
        effectLayer.hidden = effect === 'none' || Number(settings.effectIntensity ?? 65) === 0 || Number(settings.effectOpacity ?? 70) === 0;
      }
      const target = new URL(window.location.href);
      target.pathname = new URL('broadcast.html', target).pathname;
      const values = {
        scene, brand, gameLabel:settings.gameLabel || '', tickerLabel:settings.tickerLabel || 'THE GOTHIC GAZETTE',
        ticker:settings.ticker === false ? 'off' : (String(settings.tickerMessage || '').trim().slice(0,1000) || null),
        tickerPixelsPerSecond:settings.tickerPixelsPerSecond ?? 60,
        cameraLabel:settings.cameraLabel || 'LIVE FROM SAPPHIRE 1',
        camera:settings.camera === false ? 'off' : null, status:settings.status === false ? 'off' : null,
        cameraWidth:settings.cameraWidth ?? 330, cameraHeight:settings.cameraHeight ?? 270,
        effect:settings.effect || 'none', effectIntensity:settings.effectIntensity ?? 65,
        effectOpacity:settings.effectOpacity ?? 70, effectSpeed:settings.effectSpeed ?? 100,
        kanakoBanner:settings.kanakoBannerEnabled === false ? '0' : '1',
        kanakoBannerPosition:settings.kanakoBannerPosition || 'bottom-center',
        kanakoBannerWidth:Math.max(280,Math.min(900,Number(settings.kanakoBannerWidth) || 540)),
        kanakoBannerBottom:Math.max(0,Math.min(300,Number(settings.kanakoBannerBottom ?? 118))),
        scheduledEvents:Array.isArray(settings.scheduledEvents) && settings.scheduledEvents.length ? JSON.stringify(settings.scheduledEvents) : null
      };
      Object.entries(values).forEach(([key,value]) => {
        if (value === null || value === undefined || value === '') target.searchParams.delete(key);
        else target.searchParams.set(key,String(value));
      });
      if (target.toString() !== window.location.href) window.history.replaceState(null,'',target.toString());
    };
    let lastRealtimeBrand = new URLSearchParams(window.location.search).get('brand') || '';
    syncClient.from('overlay_settings')
      .select('settings, updated_at')
      .eq('id', 'main')
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) console.warn('[Victorian Gothic] Could not load shared settings:', error.message);
        else if (data) {
          applySharedSettings(data);
        }
      });
    syncClient.channel('victorian-gothic-overlay-settings')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'overlay_settings',
        filter: 'id=eq.main'
      }, payload => {
        if (payload.new) {
          applySharedSettings(payload.new);
        }
      })
      .subscribe((status, error) => {
        const overlayRoot = document.getElementById('overlay');
        if (overlayRoot) overlayRoot.dataset.realtimeStatus = status.toLowerCase();
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          console.warn('[Victorian Gothic] Realtime connection status:', status, error || '');
        }
      });
  }

  const params = new URLSearchParams(window.location.search);
  const root = document.getElementById('overlay');
  const scene = 'broadcast';
  root.dataset.scene = 'broadcast';

  // Three editable Control Panel messages rotate in the animated upper-right frame.
  const rotatingMessageDisplay = document.getElementById('rotatingMessageDisplay');
  const rotatingMessageText = document.getElementById('rotatingMessageText');
  let rotatingMessages = [];
  let rotatingMessageIndex = 0;
  let rotatingMessageTimer = null;
  const setRotatingMessages = values => {
    rotatingMessages = (Array.isArray(values) ? values : [])
      .map(value => String(value || '').trim().slice(0, 140))
      .filter(Boolean)
      .slice(0, 3);
    rotatingMessageIndex = 0;
    if (rotatingMessageDisplay && rotatingMessageText) {
      rotatingMessageDisplay.hidden = rotatingMessages.length === 0;
      rotatingMessageText.textContent = rotatingMessages[0] || '';
      rotatingMessageText.classList.remove('is-changing');
    }
    if (rotatingMessages.length > 1 && rotatingMessageTimer === null) {
      rotatingMessageTimer = window.setInterval(() => {
        rotatingMessageIndex = (rotatingMessageIndex + 1) % rotatingMessages.length;
        if (!rotatingMessageText) return;
        rotatingMessageText.classList.add('is-changing');
        // Fade the outgoing message for 1.5s, swap while hidden, then fade in for 1.5s.
        window.setTimeout(() => {
          rotatingMessageText.textContent = rotatingMessages[rotatingMessageIndex];
          rotatingMessageText.classList.remove('is-changing');
        }, 1500);
      }, 4000);
    } else if (rotatingMessages.length <= 1 && rotatingMessageTimer !== null) {
      window.clearInterval(rotatingMessageTimer);
      rotatingMessageTimer = null;
    }
  };
  window.victorianGothicSetRotatingMessages = setRotatingMessages;
  setRotatingMessages(['message1', 'message2', 'message3'].map(id => params.get(id)));

  // Optional atmospheric visual preset. The layer sits behind stream panels
  // and UI so effects decorate the scene without obscuring alerts.
  const effectLayer = document.getElementById('effectLayer');
  const allowedOverlayEffects = [
    'none', 'embers', 'blood-rain', 'moonlight',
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
      embers:[16,16], 'blood-rain':[2.7,2.7],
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
  const setLabel = (selector, parameter, limit = 48) => {
    const value = params.get(parameter);
    const element = document.querySelector(selector);
    if (element && value !== null) {
      const label = value.trim().slice(0, limit);
      element.textContent = label;
      element.hidden = !label;
    }
  };
  const brandParam = params.get('brand');
  const brandValue = (brandParam || '').trim().slice(0,32);
  const brandContainer = document.querySelector('.brand');
  const brandText = document.querySelector('.brand-text');
  const brandLogo = document.querySelector('.brand-logo');
  const useGhielLogo = brandValue.toUpperCase() === 'GHIEL';
  if (brandParam !== null) {
    if (brandContainer) brandContainer.hidden = !brandValue;
    if (brandText) {
      brandText.textContent = brandValue;
      brandText.hidden = !brandValue || useGhielLogo;
    }
    if (brandLogo) brandLogo.hidden = !useGhielLogo;
  }

  let brandIntroTimer = 0;
  let brandRevealTimer = 0;
  const playBrandIntro = (overlayRoot, enabled, loop = false) => {
    if (!overlayRoot) return;
    window.clearTimeout(brandIntroTimer);
    window.clearTimeout(brandRevealTimer);
    overlayRoot.classList.remove('brand-intro-running');
    overlayRoot.classList.remove('brand-loop-running');
    overlayRoot.classList.remove('brand-reveal');
    if (!enabled || !document.querySelector('.brand-intro')) return;
    // Use a CSS class for the reveal instead of the Web Animations API.
    // The CSS class path is more reliable in OBS Browser Source for this logo.
    void overlayRoot.offsetWidth;
    overlayRoot.classList.add('brand-intro-running');
    brandIntroTimer = window.setTimeout(() => {
      overlayRoot.classList.remove('brand-intro-running');
      if (loop) overlayRoot.classList.add('brand-loop-running');
      void overlayRoot.offsetWidth;
      overlayRoot.classList.add('brand-reveal');
      brandRevealTimer = window.setTimeout(() => {
        overlayRoot.classList.remove('brand-reveal');
      }, 1200);
    }, 4500);
  };
  if (brandValue) playBrandIntro(root, true, useGhielLogo);
  setLabel('.ticker-title', 'tickerLabel', 32);
  setLabel('.game-window-label', 'gameLabel', 40);
  const statusPanel = document.querySelector('.status-panel');
  if (params.get('status') === 'off') statusPanel.hidden = true;

  const cameraColumn = document.querySelector('.camera-column');
  if (params.get('camera') === 'off') {
    cameraColumn.hidden = true;
    root.classList.add('camera-hidden');
  }
  root.style.setProperty('--camera-width', boundedNumber('cameraWidth', 330, 220, 520) + 'px');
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
  // before its configured computer-local time; a custom repeat interval schedules
  // additional occurrences from that anchor time through the local day.
  const scheduledEventsRaw = params.get('scheduledEvents');
  const scheduledHorrorAlert = document.getElementById('scheduledHorrorAlert');
  const scheduledHorrorCopy = document.getElementById('scheduledHorrorCopy');
  let scheduledEvents = [];
  const normalizeScheduledEvents = value => Array.isArray(value) ? value.slice(0,30).filter(event =>
    event && typeof event === 'object' &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(String(event.time || '')) &&
    typeof event.message === 'string' && event.message.trim()
  ) : [];
  if (scheduledEventsRaw) {
    try { scheduledEvents = normalizeScheduledEvents(JSON.parse(scheduledEventsRaw)); }
    catch (_) { scheduledEvents = []; }
  }
  if (scheduledHorrorAlert && scheduledHorrorCopy) {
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
    const countdownPanel = document.getElementById('scheduledCountdown');
    const countdownTime = document.getElementById('scheduledCountdownTime');
    const countdownAt = document.getElementById('scheduledCountdownAt');
    const updateScheduledCountdown = () => {
      if (!countdownPanel || !countdownTime || !countdownAt) return;
      if (!scheduledEvents.length) {
        countdownPanel.hidden = true;
        return;
      }
      const now = new Date();
      const nextEvents = scheduledEvents.map(event => {
        const [hours,minutes] = event.time.split(':').map(Number);
        const target = new Date(now.getFullYear(),now.getMonth(),now.getDate(),hours,minutes,0,0);
        if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
        return { event, target };
      }).sort((a,b) => a.target.getTime() - b.target.getTime());
      const next = nextEvents[0];
      const remaining = Math.max(0,Math.ceil((next.target.getTime() - now.getTime()) / 1000));
      const hours = Math.floor(remaining / 3600);
      const minutes = Math.floor((remaining % 3600) / 60);
      const seconds = remaining % 60;
      countdownTime.textContent = [hours,minutes,seconds]
        .map(value => String(value).padStart(2,'0')).join(':');
      countdownAt.textContent = 'AT ' + next.event.time;
      countdownPanel.hidden = false;
    };
    const checkScheduledEvents = () => {
      const now = new Date();
      const dateKey = [now.getFullYear(),now.getMonth()+1,now.getDate()].join('-');
      scheduledEvents.forEach((event,index) => {
        const [hours,minutes] = event.time.split(':').map(Number);
        const anchor = new Date(now.getFullYear(),now.getMonth(),now.getDate(),hours,minutes,0,0);
        const target = anchor;
        const triggerAt = target.getTime() - 180000;
        const eventKey = dateKey + ':' + index + ':' + target.getTime();
        if (now.getTime() >= triggerAt && now.getTime() < target.getTime() && !triggeredToday.has(eventKey)) {
          triggeredToday.add(eventKey);
          displayQueue.push(event);
        }
      });
      showNextScheduledEvent();
      updateScheduledCountdown();
    };
    // Shared settings can arrive after OBS has already loaded. Update the live
    // scheduler immediately instead of relying on the URLSearchParams snapshot.
    window.victorianGothicSetScheduledEvents = value => {
      scheduledEvents = normalizeScheduledEvents(value);
      triggeredToday.clear();
      checkScheduledEvents();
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
    const tickerWindowWidth = tickerTrack.parentElement?.clientWidth || 0;
    tickerTrack.style.setProperty('--ticker-window-width', tickerWindowWidth + 'px');
    const firstSegment = tickerTrack.children[0];
    const segmentWidth = firstSegment
      ? (firstSegment.scrollWidth || (firstSegment.textContent.length * 15 + tickerWindowWidth + 60))
      : 0;
    if (segmentWidth > 0) {
      tickerTrack.style.setProperty('--ticker-animation-duration', Math.max(1, segmentWidth / pixelsPerSecond) + 's');
    }
  };
  updateTickerScrollSpeed();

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



  // True 3D atmospheric renderer powered by Three.js/WebGL.
  // Loaded dynamically so the rest of the overlay still works if WebGL is unavailable.
  if (effectLayer && overlayEffect !== 'none' && effectIntensity > 0 && effectOpacity > 0) {
    effectLayer.classList.add('depth-engine');
    effectLayer.hidden = false;
    const startThreeRenderer = async () => {
      try {
        const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js');
        if (!effectLayer.isConnected) return;
        const renderer = new THREE.WebGLRenderer({
          alpha: true, antialias: true, powerPreference: 'high-performance',
          premultipliedAlpha: false
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setSize(effectLayer.clientWidth || 1920, effectLayer.clientHeight || 1080, false);
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.domElement.className = 'webgl-effect-canvas';
        renderer.domElement.setAttribute('aria-hidden', 'true');
        effectLayer.appendChild(renderer.domElement);

        const scene3D = new THREE.Scene();
        const camera3D = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 120);
        camera3D.position.set(0, 0, 27);
        const ambient = new THREE.AmbientLight(0x6f6278, 0.45);
        scene3D.add(ambient);
        const moonLight = new THREE.DirectionalLight(0x9baedc, overlayEffect === 'moonlight' ? 1.8 : 0.28);
        moonLight.position.set(8, 12, 10);
        scene3D.add(moonLight);
        const emberLight = new THREE.PointLight(0xff5428, overlayEffect === 'embers' ? 2.2 : 0.15, 32);
        emberLight.position.set(-7, -3, 5);
        scene3D.add(emberLight);

        const random = (a,b) => a + Math.random() * (b-a);
        const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const intensity = effectIntensity / 100;
        const opacity = effectOpacity;
        const speed = effectSpeed;
        const particleCount = Math.round((overlayEffect === 'snow' ? 520 : overlayEffect === 'blood-rain' ? 420 : overlayEffect === 'embers' ? 180 : 190) * (0.5 + intensity));
        const world = { width: 48, height: 27, depth: 34 };

        // Custom point shader gives each real 3D particle a soft, lit volume.
        const particleVertex = `
          attribute float aSize;
          attribute float aAlpha;
          attribute float aPhase;
          uniform float uPointScale;
          varying float vAlpha;
          varying float vPhase;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(aSize * uPointScale / max(1.0, -mv.z), 2.0, 108.0);
            vAlpha = aAlpha;
            vPhase = aPhase;
          }
        `;
        const particleFragment = `
          uniform vec3 uColor;
          uniform float uOpacity;
          uniform float uRain;
          uniform float uEmber;
          varying float vAlpha;
          varying float vPhase;
          void main() {
            vec2 p = gl_PointCoord - vec2(0.5);
            float d = length(vec2(p.x * (uRain > 0.5 ? 0.22 : 1.0), p.y));
            float flicker = 0.78 + 0.22 * sin(vPhase * 7.0);
            float core = 1.0 - smoothstep(uRain > 0.5 ? 0.12 : 0.08, 0.5, d);
            float glow = exp(-d * (uRain > 0.5 ? 8.0 : 5.5));
            vec3 color = uColor * (0.72 + glow * 0.9);
            float alpha = (core * 0.72 + glow * 0.34) * vAlpha * uOpacity;
            if (uRain > 0.5) {
              float rainWidth = mix(0.035, 0.095, smoothstep(-0.5, 0.5, p.y));
              float rainBody = 1.0 - smoothstep(rainWidth, rainWidth + 0.055, abs(p.x));
              float rainLength = smoothstep(-0.5, -0.43, p.y) * (1.0 - smoothstep(0.34, 0.5, p.y));
              float rainHead = exp(-((p.y - 0.29) * (p.y - 0.29)) * 34.0) * (1.0 - smoothstep(0.06, 0.18, abs(p.x)));
              float rainShape = max(rainBody * rainLength, rainHead * 0.9);
              vec3 deepRed = vec3(0.19, 0.002, 0.025);
              vec3 bloodRed = vec3(0.72, 0.018, 0.09);
              vec3 hotEdge = vec3(1.0, 0.12, 0.22);
              color = mix(deepRed, bloodRed, smoothstep(-0.5, 0.38, p.y));
              color = mix(color, hotEdge, clamp(rainHead * 0.65, 0.0, 1.0));
              alpha = rainShape * vAlpha * uOpacity * 0.88;
            } else if (uEmber > 0.5) {
              float flameHeight = smoothstep(-0.5, -0.40, p.y) * (1.0 - smoothstep(0.34, 0.5, p.y));
              float height01 = clamp(p.y + 0.5, 0.0, 1.0);
              float flameWidth = mix(0.34, 0.012, pow(height01, 0.78));
              float flameBody = 1.0 - smoothstep(flameWidth, flameWidth + 0.055, abs(p.x));
              float emberShape = flameBody * flameHeight;
              float innerWidth = mix(0.15, 0.004, pow(height01, 0.82));
              float innerCore = (1.0 - smoothstep(innerWidth, innerWidth + 0.035, abs(p.x))) * flameHeight;
              float hotCore = exp(-length(vec2(p.x * 3.8, (p.y + 0.18) * 3.0)) * 4.6);
              float outerGlow = exp(-length(vec2(p.x * 1.35, p.y * 0.72)) * 5.2);
              color = mix(vec3(0.30,0.018,0.004), vec3(0.95,0.12,0.012), clamp(outerGlow,0.0,1.0));
              color = mix(color, vec3(1.0,0.30,0.025), clamp(emberShape,0.0,1.0));
              color = mix(color, vec3(1.0,0.88,0.52), clamp(max(hotCore,innerCore),0.0,1.0));
              alpha = (emberShape * 1.08 + outerGlow * 0.12 + innerCore * 0.42) * vAlpha * uOpacity * flicker;
            }
            if (alpha < 0.012) discard;
            gl_FragColor = vec4(color, alpha);
          }
        `;
        const particlePositions = new Float32Array(particleCount * 3);
        const particleSizes = new Float32Array(particleCount);
        const particleAlphas = new Float32Array(particleCount);
        const particlePhases = new Float32Array(particleCount);
        const particleData = [];
        for (let i=0;i<particleCount;i++) {
          const z = random(-18, 12);
          particlePositions[i*3] = random(-world.width/2, world.width/2);
          particlePositions[i*3+1] = random(-world.height/2, world.height/2);
          particlePositions[i*3+2] = z;
          particleSizes[i] = (overlayEffect === 'blood-rain' ? random(0.72,1.42) : overlayEffect === 'embers' ? random(0.18,0.42) : random(0.08,0.32)) * (1.2 + (z+18)/30);
          particleAlphas[i] = random(0.48,1.0);
          particlePhases[i] = random(0,6.28);
          particleData.push({ drift:random(-0.35,0.35), fall:random(0.45,1.5), phase:random(0,6.28), trailLength:random(0.22,0.85), z });
        }
        const particleGeometry = new THREE.BufferGeometry();
        particleGeometry.setAttribute('position',new THREE.BufferAttribute(particlePositions,3));
        particleGeometry.setAttribute('aSize',new THREE.BufferAttribute(particleSizes,1));
        particleGeometry.setAttribute('aAlpha',new THREE.BufferAttribute(particleAlphas,1));
        particleGeometry.setAttribute('aPhase',new THREE.BufferAttribute(particlePhases,1));
        const particleColor = overlayEffect === 'embers' ? new THREE.Color(0xff9a52)
          : overlayEffect === 'snow' ? new THREE.Color(0xdce8ff)
          : overlayEffect === 'blood-rain' ? new THREE.Color(0xa80e31)
          : overlayEffect === 'glitch' ? new THREE.Color(0x9d75ff)
          : new THREE.Color(0xb9c7df);
        const particleMaterial = new THREE.ShaderMaterial({
          uniforms: { uColor:{value:particleColor}, uOpacity:{value:opacity}, uPointScale:{value:overlayEffect === 'blood-rain' ? 460 : overlayEffect === 'embers' ? 42 : 34}, uRain:{value:overlayEffect === 'blood-rain' ? 1 : 0}, uEmber:{value:0} },
          vertexShader:particleVertex, fragmentShader:particleFragment,
          transparent:true, depthWrite:false, blending:overlayEffect === 'blood-rain' ? THREE.NormalBlending : THREE.AdditiveBlending
        });
        const particles = new THREE.Points(particleGeometry,particleMaterial);
        particles.frustumCulled = false;
        particles.visible = overlayEffect !== 'blood-rain';
        scene3D.add(particles);

        // Blood Rain uses separate translucent 3D droplet meshes, not bright point-sprite lines.
        let rainInstances = null;
        let rainMaterial = null;
        const rainDrops = [];
        if (overlayEffect === 'blood-rain') {
          const rainCount = Math.round(250 * (0.55 + intensity));
          const rainGeometry = new THREE.PlaneGeometry(1, 1, 1, 1);
          rainMaterial = new THREE.ShaderMaterial({
            uniforms: { uTime: { value: 0 }, uOpacity: { value: opacity } },
            vertexShader: `
              varying vec2 vUv;
              varying float vSeed;
              void main() {
                vUv = uv;
                vec4 origin = instanceMatrix[3];
                vSeed = fract(sin(dot(origin.xyz, vec3(12.9898,78.233,37.719))) * 43758.5453);
                vec4 worldPosition = modelMatrix * instanceMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * viewMatrix * worldPosition;
              }
            `,
            fragmentShader: `
              uniform float uTime;
              uniform float uOpacity;
              varying vec2 vUv;
              varying float vSeed;
              void main() {
                float y = clamp(vUv.y, 0.0, 1.0);
                float sway = sin(y * 10.0 + uTime * 1.35 + vSeed * 6.2831) * 0.012;
                float side = abs(vUv.x - 0.5 - sway);
                float width = mix(0.17, 0.095, smoothstep(0.0, 1.0, y));
                float body = 1.0 - smoothstep(width, width + 0.065, side);
                float ends = smoothstep(0.015, 0.12, y) * (1.0 - smoothstep(0.84, 1.0, y));
                float roundedHead = exp(-pow((y - 0.105) * 11.0, 2.0)) *
                  (1.0 - smoothstep(0.10, 0.25, side));
                float silhouette = max(body * ends, roundedHead * 0.72);
                float edgeShade = 1.0 - smoothstep(width - 0.035, width + 0.025, side);
                vec3 deepCrimson = vec3(0.105, 0.003, 0.018);
                vec3 mutedBlood = vec3(0.39, 0.012, 0.052);
                vec3 color = mix(deepCrimson, mutedBlood, 0.32 + 0.28 * (1.0 - y) + vSeed * 0.12);
                color *= 0.72 + edgeShade * 0.28;
                float alpha = silhouette * (0.26 + vSeed * 0.16) * uOpacity;
                if (alpha < 0.012) discard;
                gl_FragColor = vec4(color, alpha);
              }
            `,
            transparent: true, depthWrite: false, side: THREE.DoubleSide,
            blending: THREE.NormalBlending
          });
          rainInstances = new THREE.InstancedMesh(rainGeometry, rainMaterial, rainCount);
          rainInstances.frustumCulled = false;
          const rainDummy = new THREE.Object3D();
          for (let i = 0; i < rainCount; i++) {
            const drop = {
              x: random(-world.width / 2, world.width / 2),
              y: random(-world.height / 2, world.height / 2),
              z: random(-18, 10),
              fall: random(7.5, 13.5), wind: random(-0.42, -0.08),
              width: random(0.18, 0.42), length: random(0.85, 2.0),
              tilt: random(-0.10, -0.035), seed: random(0, 6.28)
            };
            rainDrops.push(drop);
            rainDummy.position.set(drop.x, drop.y, drop.z);
            rainDummy.rotation.set(0, 0, drop.tilt);
            rainDummy.scale.set(drop.width, drop.length, 1);
            rainDummy.updateMatrix();
            rainInstances.setMatrixAt(i, rainDummy.matrix);
          }
          rainInstances.instanceMatrix.needsUpdate = true;
          scene3D.add(rainInstances);
        }

        // Embers are rendered as tapered, animated flame meshes rather than enlarged point sprites.
        let flameInstances = null;
        let flameMaterial = null;
        let flameCount = 0;
        if (overlayEffect === 'embers') {
          flameCount = Math.min(110, particleCount);
          const flameGeometry = new THREE.PlaneGeometry(1, 1, 1, 1);
          flameMaterial = new THREE.ShaderMaterial({
            uniforms: { uTime: { value: 0 }, uOpacity: { value: opacity } },
            vertexShader: `
              varying vec2 vUv;
              varying float vSeed;
              void main() {
                vUv = uv;
                vec4 instancePosition = instanceMatrix[3];
                vSeed = fract(sin(dot(instancePosition.xy, vec2(12.9898,78.233))) * 43758.5453);
                vec4 worldPosition = modelMatrix * instanceMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * viewMatrix * worldPosition;
              }
            `,
            fragmentShader: `
              uniform float uTime;
              uniform float uOpacity;
              varying vec2 vUv;
              varying float vSeed;
              float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
              float noise(vec2 p) {
                vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
                return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),
                           mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x),f.y);
              }
              void main() {
                float y = clamp(vUv.y, 0.0, 1.0);
                float sway = sin(uTime * (2.1 + vSeed * 2.8) + y * 7.0 + vSeed * 6.2831) * 0.075 * y;
                float turbulence = (noise(vec2(vUv.y * 8.0 - uTime * 1.8, vSeed * 13.0)) - 0.5) * 0.075 * y;
                float center = 0.5 + sway + turbulence;
                float width = mix(0.27, 0.004, pow(y, 0.92));
                float side = abs(vUv.x - center);
                float body = 1.0 - smoothstep(width * 0.72, width + 0.025, side);
                float baseRound = smoothstep(0.0, 0.13, y);
                float tip = 1.0 - smoothstep(0.82, 1.0, y) * smoothstep(width * 0.15, width * 1.8, side);
                float silhouette = body * baseRound * tip;
                float coreWidth = width * 0.34;
                float core = (1.0 - smoothstep(coreWidth * 0.55, coreWidth + 0.012, side)) * (1.0 - smoothstep(0.38, 0.96, y));
                float flicker = 0.84 + 0.16 * sin(uTime * 8.0 + vSeed * 19.0);
                vec3 color = mix(vec3(0.48,0.018,0.002), vec3(1.0,0.20,0.012), smoothstep(0.18,0.78,y));
                color = mix(color, vec3(1.0,0.53,0.055), 1.0 - smoothstep(0.0,0.55,y));
                color = mix(color, vec3(1.0,0.94,0.64), clamp(core * 1.3,0.0,1.0));
                float glow = exp(-side * 13.0 / max(width,0.025)) * 0.16;
                float alpha = (silhouette * 0.96 + glow) * uOpacity * flicker;
                if (alpha < 0.012) discard;
                gl_FragColor = vec4(color, alpha);
              }
            `,
            transparent: true, depthWrite: false, side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
          });
          flameInstances = new THREE.InstancedMesh(flameGeometry, flameMaterial, flameCount);
          flameInstances.frustumCulled = false;
          const dummy = new THREE.Object3D();
          for (let i=0; i<flameCount; i++) {
            const k=i*3, p=particleData[i];
            dummy.position.set(particlePositions[k], particlePositions[k+1], particlePositions[k+2]+0.08);
            dummy.rotation.set(0,0,random(-0.13,0.13));
            dummy.scale.set(random(0.48,0.88), random(0.95,1.8), 1);
            dummy.updateMatrix();
            flameInstances.setMatrixAt(i,dummy.matrix);
          }
          flameInstances.instanceMatrix.needsUpdate = true;
          scene3D.add(flameInstances);
        }

        // Fine glowing tails make embers read as drifting sparks rather than dots.
        let emberTrailGeometry = null;
        let emberTrailPositions = null;
        let emberTrails = null;
        if (overlayEffect === 'embers' && false) {
          emberTrailPositions = new Float32Array(particleCount * 6);
          emberTrailGeometry = new THREE.BufferGeometry();
          emberTrailGeometry.setAttribute('position', new THREE.BufferAttribute(emberTrailPositions, 3));
          const trailMaterial = new THREE.LineBasicMaterial({
            color: 0xff7136, transparent: true, opacity: Math.min(0.42, opacity * 0.48),
            blending: THREE.AdditiveBlending, depthWrite: false
          });
          emberTrails = new THREE.LineSegments(emberTrailGeometry, trailMaterial);
          emberTrails.frustumCulled = false;
          scene3D.add(emberTrails);
        }

        // Layered animated 3D fog volumes using a procedural shader on planes at different depths.
        const fogVertex = `
          varying vec2 vUv;
          varying vec3 vWorld;
          void main() {
            vUv = uv;
            vec4 worldPos = modelMatrix * vec4(position,1.0);
            vWorld = worldPos.xyz;
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `;
        const fogFragment = `
          uniform float uTime;
          uniform float uOpacity;
          uniform float uScale;
          uniform vec3 uTint;
          varying vec2 vUv;
          varying vec3 vWorld;
          float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
          float noise(vec2 p){
            vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
            return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                       mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
          }
          float fbm(vec2 p){
            float v=0.0,a=.55;
            for(int i=0;i<5;i++){v+=a*noise(p);p*=2.03;a*=.5;}
            return v;
          }
          void main(){
            vec2 p=vUv*vec2(3.2,1.25)*uScale;
            p.x += uTime*.012*(1.0+uScale*.12);
            p.y += sin(uTime*.09+p.x*2.0)*.035;
            float n=fbm(p+vec2(fbm(p*1.7)));
            float edge=smoothstep(0.0,.22,vUv.y)*smoothstep(0.0,.18,1.0-vUv.y);
            float cloud=smoothstep(.37,.79,n)*edge;
            float alpha=cloud*uOpacity*(.10+.18*uScale);
            gl_FragColor=vec4(uTint,alpha);
          }
        `;
        const fogMeshes=[];
        if (overlayEffect === 'cinematic') {
          for(let i=0;i<5;i++){
            const material=new THREE.ShaderMaterial({
              uniforms:{uTime:{value:0},uOpacity:{value:opacity*intensity},uScale:{value:0.65+i*.22},uTint:{value:new THREE.Color(i%2?0x9da8ba:0xc0c9d9)}},
              vertexShader:fogVertex,fragmentShader:fogFragment,transparent:true,depthWrite:false,side:THREE.DoubleSide
            });
            const mesh=new THREE.Mesh(new THREE.PlaneGeometry(54,30),material);
            mesh.position.set(random(-3,3),random(-5,2),-13+i*4);
            mesh.rotation.z=random(-.06,.06);
            scene3D.add(mesh);fogMeshes.push(mesh);
          }
        }

        // Natural Moonlight: NASA LRO lunar color and elevation maps.
        // A small canvas texture remains as an offline/CORS fallback.
        const moonBeams=[];
        if (overlayEffect === 'moonlight') {
          const moonCanvas=document.createElement('canvas');
          moonCanvas.width=moonCanvas.height=512;
          const moonCtx=moonCanvas.getContext('2d');
          const lunarBase=moonCtx.createRadialGradient(190,150,35,256,256,270);
          lunarBase.addColorStop(0,'#d9dce1');lunarBase.addColorStop(.7,'#9299a5');lunarBase.addColorStop(1,'#343944');
          moonCtx.fillStyle=lunarBase;moonCtx.fillRect(0,0,512,512);
          let craterSeed=7319;
          const craterRandom=()=>{craterSeed=(craterSeed*16807)%2147483647;return (craterSeed-1)/2147483646;};
          for(let i=0;i<110;i++){
            const x=craterRandom()*512,y=craterRandom()*512,r=2+Math.pow(craterRandom(),2)*25;
            const shade=moonCtx.createRadialGradient(x-r*.2,y-r*.25,r*.08,x,y,r);
            shade.addColorStop(0,'rgba(235,238,244,.28)');shade.addColorStop(.48,'rgba(105,111,124,.14)');
            shade.addColorStop(.82,'rgba(28,32,41,.25)');shade.addColorStop(1,'rgba(220,224,232,.08)');
            moonCtx.fillStyle=shade;moonCtx.beginPath();moonCtx.arc(x,y,r,0,Math.PI*2);moonCtx.fill();
          }
          const fallbackLunarTexture=new THREE.CanvasTexture(moonCanvas);
          fallbackLunarTexture.colorSpace=THREE.SRGBColorSpace;
          const lunarMaterial=new THREE.MeshStandardMaterial({
            map:fallbackLunarTexture,bumpMap:fallbackLunarTexture,bumpScale:.035,
            color:0xffffff,emissive:0x000000,emissiveIntensity:0,roughness:1,metalness:0
          });
          const moon=new THREE.Mesh(new THREE.SphereGeometry(1.52,128,96),lunarMaterial);
          moon.position.set(13.6,7.6,-8);scene3D.add(moon);

          // NASA/Goddard/ASU LRO color mosaic and LOLA elevation map.
          const lunarLoader=new THREE.TextureLoader();
          lunarLoader.setCrossOrigin('anonymous');
          lunarLoader.load('https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_2k.jpg',texture=>{
            texture.colorSpace=THREE.SRGBColorSpace;
            texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
            lunarMaterial.map=texture;lunarMaterial.needsUpdate=true;
            fallbackLunarTexture.dispose();
          },undefined,error=>console.warn('[Victorian Gothic] NASA lunar color map unavailable; using local fallback texture.',error));
          lunarLoader.load('https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/ldem_3_8bit.jpg',texture=>{
            texture.colorSpace=THREE.NoColorSpace;
            texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
            lunarMaterial.bumpMap=texture;lunarMaterial.bumpScale=.065;lunarMaterial.needsUpdate=true;
          },undefined,error=>console.warn('[Victorian Gothic] NASA lunar elevation map unavailable; using color texture relief.',error));

          const halo=new THREE.PointLight(0xa9b8d2,.16,17);halo.position.copy(moon.position);scene3D.add(halo);

          // Broken, irregular water glints; no additive laser-like streaks.
          const reflectionVertex=`
            varying vec2 vUv;
            void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
          `;
          const reflectionFragment=`
            uniform float uTime;
            uniform float uOpacity;
            varying vec2 vUv;
            float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
            void main(){
              float x=(vUv.x-.5)*2.0;
              float y=vUv.y;
              float drift=sin(x*4.8+uTime*.22)*.34+sin(x*9.2-uTime*.13)*.12;
              float waveCoord=y*54.0+drift;
              float row=floor(waveCoord);
              float band=1.0-smoothstep(.025,.17,abs(fract(waveCoord)-.5));
              float cell=floor(vUv.x*34.0+sin(y*7.0+uTime*.12));
              float grain=hash(vec2(cell,row));
              float broken=smoothstep(.68,.94,grain);
              float edgeFade=1.0-smoothstep(.28,.98,abs(x));
              float vertical=smoothstep(.02,.12,y)*(1.0-smoothstep(.78,.99,y));
              float shimmer=.88+.12*sin(uTime*.38+row*.17+cell*.11);
              float glints=band*broken*.105;
              float alpha=glints*edgeFade*vertical*shimmer*uOpacity;
              vec3 color=mix(vec3(.28,.32,.39),vec3(.72,.75,.8),grain);
              gl_FragColor=vec4(color,alpha);
            }
          `;
          const reflectionMaterial=new THREE.ShaderMaterial({
            uniforms:{uTime:{value:0},uOpacity:{value:opacity*intensity*.42}},
            vertexShader:reflectionVertex,fragmentShader:reflectionFragment,
            transparent:true,depthWrite:false,side:THREE.DoubleSide
          });
          const reflection=new THREE.Mesh(new THREE.PlaneGeometry(4.8,7.8,1,1),reflectionMaterial);
          reflection.position.set(13.6,-2.35,-7.4);
          scene3D.add(reflection);moonBeams.push(reflection);

        }

        // Arcane runes use real 3D torus geometry and animated rotation.
        const runeGroup=new THREE.Group();
        if (overlayEffect === 'arcane-runes') {
          for(let i=0;i<3;i++){
            const ring=new THREE.Mesh(new THREE.TorusGeometry(5+i*1.15,.025,8,160),
              new THREE.MeshBasicMaterial({color:i===1?0xc58ce8:0x8f5ab9,transparent:true,opacity:.5-i*.1,blending:THREE.AdditiveBlending}));
            ring.rotation.x=.45+i*.18;ring.rotation.y=.3-i*.14;runeGroup.add(ring);
          }
          runeGroup.position.set(0,0,-5);scene3D.add(runeGroup);
        }

        let lightningNext=performance.now()+random(4200,9000), lightningOff=0;
        const lightningLight=new THREE.PointLight(0xc4d7ff,0,70);
        lightningLight.position.set(random(-8,8),10,4);scene3D.add(lightningLight);
        let bolt=null;
        const makeBolt=()=>{
          if(bolt){scene3D.remove(bolt);bolt.geometry.dispose();bolt.material.dispose();}
          const points=[];let x=random(-12,12),y=13,z=random(-5,5);points.push(new THREE.Vector3(x,y,z));
          for(let i=0;i<15;i++){x+=random(-1.8,1.8);y-=random(1.1,1.8);points.push(new THREE.Vector3(x,y,z+random(-.2,.2)));}
          const geometry=new THREE.BufferGeometry().setFromPoints(points);
          const material=new THREE.LineBasicMaterial({color:0xd9e6ff,transparent:true,opacity:.96});
          bolt=new THREE.Line(geometry,material);scene3D.add(bolt);
        };

        let previous=performance.now(),animationId=0,disposed=false;
        const resize=()=>{
          if(disposed)return;
          const w=Math.max(1,effectLayer.clientWidth||1920),h=Math.max(1,effectLayer.clientHeight||1080);
          renderer.setSize(w,h,false);camera3D.aspect=w/h;camera3D.updateProjectionMatrix();
        };
        const onResize=()=>resize();
        window.addEventListener('resize',onResize,{passive:true});
        const render=(now)=>{
          if(disposed)return;
          const dt=Math.min(.05,(now-previous)/1000||.016);previous=now;
          const t=now*.001;
          if(!reducedMotion){
            for(let i=0;i<particleCount;i++){
              const p=particleData[i],k=i*3;
              p.phase+=dt*speed;
              particlePositions[k]+=p.drift*dt*speed*(.35+p.z/22);
              if(overlayEffect==='embers')particlePositions[k+1]+=p.fall*dt*speed*(.7+p.z/24);
              else if(overlayEffect==='blood-rain'){particlePositions[k+1]-=p.fall*dt*speed*6.0;particlePositions[k]+=p.drift*dt*speed*0.8;}
              else particlePositions[k+1]-=p.fall*dt*speed*(overlayEffect==='snow'?.65:.15);
              if(overlayEffect==='snow')particlePositions[k]+=Math.sin(p.phase)*dt*.42;
              if(particlePositions[k+1]>world.height/2+1)particlePositions[k+1]=-world.height/2-1;
              if(particlePositions[k+1]<-world.height/2-1)particlePositions[k+1]=world.height/2+1;
              if(particlePositions[k]>world.width/2)particlePositions[k]=-world.width/2;
              if(particlePositions[k]<-world.width/2)particlePositions[k]=world.width/2;
            }
            particleGeometry.attributes.position.needsUpdate=true;
            if (rainInstances && rainMaterial) {
              const rainDummy = new THREE.Object3D();
              rainMaterial.uniforms.uTime.value = t;
              for (let i = 0; i < rainDrops.length; i++) {
                const drop = rainDrops[i];
                drop.y -= drop.fall * dt * speed;
                drop.x += drop.wind * dt * speed;
                if (drop.y < -world.height / 2 - drop.length) {
                  drop.y = world.height / 2 + drop.length * 0.5;
                  drop.x = random(-world.width / 2, world.width / 2);
                }
                if (drop.x < -world.width / 2 - 1) drop.x = world.width / 2 + 1;
                rainDummy.position.set(drop.x, drop.y, drop.z);
                rainDummy.rotation.set(0, 0, drop.tilt + Math.sin(t * 0.65 + drop.seed) * 0.012);
                rainDummy.scale.set(drop.width, drop.length, 1);
                rainDummy.updateMatrix();
                rainInstances.setMatrixAt(i, rainDummy.matrix);
              }
              rainInstances.instanceMatrix.needsUpdate = true;
            }
            if (flameInstances && flameMaterial) {
              flameMaterial.uniforms.uTime.value = t;
              const dummy = new THREE.Object3D();
              for (let i=0; i<flameCount; i++) {
                const k=i*3, p=particleData[i];
                const seed = p.phase;
                dummy.position.set(particlePositions[k],particlePositions[k+1],particlePositions[k+2]+0.08);
                dummy.rotation.set(0,0,Math.sin(t*1.7+seed)*0.10);
                dummy.scale.set(0.48+(Math.sin(seed*3.1)*0.5+0.5)*0.42,
                  1.0+(Math.sin(seed*5.7)*0.5+0.5)*0.85,1);
                dummy.updateMatrix();
                flameInstances.setMatrixAt(i,dummy.matrix);
              }
              flameInstances.instanceMatrix.needsUpdate = true;
            }
            if (emberTrailGeometry && emberTrailPositions) {
              for (let i=0;i<particleCount;i++) {
                const k=i*3, q=i*6, p=particleData[i];
                emberTrailPositions[q]=particlePositions[k];
                emberTrailPositions[q+1]=particlePositions[k+1];
                emberTrailPositions[q+2]=particlePositions[k+2];
                emberTrailPositions[q+3]=particlePositions[k]-p.drift*p.trailLength*.55;
                emberTrailPositions[q+4]=particlePositions[k+1]-p.fall*p.trailLength;
                emberTrailPositions[q+5]=particlePositions[k+2]-.015;
              }
              emberTrailGeometry.attributes.position.needsUpdate=true;
            }
            fogMeshes.forEach((mesh,i)=>{mesh.material.uniforms.uTime.value=t*(.55+i*.08);mesh.position.x=Math.sin(t*.08+i*1.7)*1.6;});
            moonBeams.forEach((beam,i)=>{if(beam.material.uniforms&&beam.material.uniforms.uTime){beam.material.uniforms.uTime.value=t*(.18+i*.025);beam.material.uniforms.uOpacity.value=opacity*intensity*(.42+.035*Math.sin(t*.24+i));}});
            runeGroup.rotation.z+=dt*.08*speed;runeGroup.rotation.y+=dt*.025*speed;
            if(overlayEffect==='lightning'){
              if(now>lightningNext){makeBolt();lightningLight.position.x=random(-10,10);lightningLight.intensity=3.8*opacity;lightningOff=now+150;lightningNext=now+random(5000,11000);}
              if(lightningOff && now>lightningOff){lightningLight.intensity=0;if(bolt){scene3D.remove(bolt);bolt.geometry.dispose();bolt.material.dispose();bolt=null;}lightningOff=0;}
            }
            if(overlayEffect==='embers')emberLight.intensity=1.3+Math.sin(t*5)*.55;
          }
          renderer.render(scene3D,camera3D);
          animationId=requestAnimationFrame(render);
        };
        resize();
        if(!reducedMotion)animationId=requestAnimationFrame(render);else renderer.render(scene3D,camera3D);
        window.addEventListener('pagehide',()=>{
          disposed=true;cancelAnimationFrame(animationId);window.removeEventListener('resize',onResize);
          particleGeometry.dispose();particleMaterial.dispose();
          if(rainInstances){rainInstances.geometry.dispose();rainMaterial.dispose();}
          if(flameInstances){flameInstances.geometry.dispose();flameMaterial.dispose();}
          if(emberTrailGeometry){emberTrailGeometry.dispose();emberTrails.material.dispose();}
          fogMeshes.forEach(m=>{m.geometry.dispose();m.material.dispose();});
          moonBeams.forEach(m=>{m.geometry.dispose();m.material.dispose();});
          renderer.dispose();
        },{once:true});
        effectLayer.dataset.renderer='threejs-webgl';
        effectLayer.dataset.rendererStatus='ready';
      } catch(error) {
        console.error('[Victorian Gothic] Three.js/WebGL renderer unavailable; retaining CSS fallback.',error);
        effectLayer.dataset.renderer='fallback';
        effectLayer.dataset.rendererStatus='css-fallback';
        effectLayer.classList.remove('depth-engine');
      }
    };
    startThreeRenderer();
  }

  document.title = 'Victorian Gothic — Broadcast Studio';
})();