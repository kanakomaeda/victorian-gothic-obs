(() => {
  'use strict';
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
      const target = new URL(window.location.href);
      const query = target.searchParams;
      const set = (key, value) => {
        if (value === undefined || value === null || value === '') query.delete(key);
        else query.set(key, String(value));
      };
      const scene = settings.scene === 'broadcast' ? 'broadcast' : 'gaming';
      target.pathname = new URL(scene === 'broadcast' ? 'broadcast.html' : 'index.html', target).pathname;
      set('scene', scene);
      set('brand', settings.brand || '');
      set('gameLabel', settings.gameLabel || '');
      set('tickerLabel', settings.tickerLabel || 'THE GOTHIC GAZETTE');
      set('ticker', settings.ticker === false ? 'off' : (String(settings.tickerMessage || '').trim().slice(0, 1000) || null));
      set('cameraLabel', settings.cameraLabel || 'LIVE FROM SAPPHIRE 1');
      set('camera', settings.camera === false ? 'off' : null);
      set('status', settings.status === false ? 'off' : null);
      set('cameraWidth', settings.cameraWidth ?? 330);
      set('cameraHeight', settings.cameraHeight ?? 270);
      set('effect', settings.effect || 'none');
      set('effectIntensity', settings.effectIntensity ?? 65);
      set('effectOpacity', settings.effectOpacity ?? 70);
      set('effectSpeed', settings.effectSpeed ?? 100);
      const nextUrl = target.toString();
      if (nextUrl !== window.location.href) window.location.replace(nextUrl);
    };
    syncClient.from('overlay_settings')
      .select('settings, updated_at')
      .eq('id', 'main')
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) console.warn('[Victorian Gothic] Could not load shared settings:', error.message);
        else if (data) applySharedSettings(data);
      });
    syncClient.channel('victorian-gothic-overlay-settings')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'overlay_settings',
        filter: 'id=eq.main'
      }, payload => {
        if (payload.new) applySharedSettings(payload.new);
      })
      .subscribe(status => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('[Victorian Gothic] Realtime connection status:', status);
        }
      });
  }

  const params = new URLSearchParams(window.location.search);
  const root = document.getElementById('overlay');
  const scene = params.get('scene') || root.dataset.scene || 'gaming';
  root.dataset.scene = scene === 'broadcast' ? 'broadcast' : 'gaming';

  // Optional atmospheric visual preset. The layer sits behind stream panels
  // and UI so effects decorate the scene without obscuring alerts.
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
    if (element && value !== null) {
      const label = value.trim().slice(0, limit);
      element.textContent = label;
      element.hidden = !label;
    }
  };
  setLabel('.brand', 'brand', 32);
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


  // Perspective particle renderer: simulated depth comes from parallax, scale,
  // atmospheric blur, light falloff and different particle velocities.
  if (effectLayer && ['mist','embers','blood-rain','moonlight','lightning','snow'].includes(overlayEffect) &&
      effectIntensity > 0 && effectOpacity > 0) {
    effectLayer.classList.add('depth-engine');
    const canvas = document.createElement('canvas');
    canvas.className = 'depth-effect-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    effectLayer.appendChild(canvas);
    const ctx = canvas.getContext('2d', { alpha: true });
    if (ctx) {
      const W = 1920, H = 1080;
      let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const resize = () => {
        dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resize();
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const count = Math.round((overlayEffect === 'mist' ? 24 : overlayEffect === 'snow' ? 150 : overlayEffect === 'blood-rain' ? 115 : 90) * (0.55 + effectIntensity / 200));
      const random = (min,max) => min + Math.random() * (max-min);
      const particles = Array.from({length:count}, () => ({
        x:random(0,W), y:random(0,H), z:random(.12,1), drift:random(-.45,.45),
        phase:random(0,Math.PI*2), size:random(.7,2.4), speed:random(.45,1.35)
      }));
      let frame=0, last=0, lightningUntil=0, nextLightning=performance.now()+random(4500,10000);
      const drawBolt=(x,y,reach,branch=0)=>{
        let px=x, py=y;
        ctx.beginPath(); ctx.moveTo(px,py);
        const segments=branch?5:13;
        for(let i=0;i<segments;i++){
          px+=random(-reach*.09,reach*.09); py+=reach/segments;
          ctx.lineTo(px,py);
        }
        ctx.strokeStyle=branch?'rgba(188,211,255,.55)':'rgba(220,232,255,.94)';
        ctx.lineWidth=branch?1.2:2.2; ctx.shadowColor='#9ebdff'; ctx.shadowBlur=branch?9:22; ctx.stroke();
        ctx.shadowBlur=0;
        if(!branch && Math.random()<.85) drawBolt(px,py,reach*.42,1);
      };
      const render=(now)=>{
        if(reduced) return;
        const delta=Math.min(2,(now-last)/16.67||1); last=now;
        ctx.clearRect(0,0,W,H);
        const alpha=effectOpacity*(.35+effectIntensity/150);
        if(overlayEffect==='mist'){
          for(let i=0;i<particles.length;i++){
            const p=particles[i], depth=.35+p.z*.85;
            p.x+=p.drift*delta*effectSpeed*depth;
            p.y-=p.speed*.12*delta*effectSpeed*depth;
            if(p.x>W+260)p.x=-260;if(p.x<-260)p.x=W+260;
            if(p.y<-180)p.y=H+180;
            const radius=(95+p.z*190);
            const fog=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,radius);
            fog.addColorStop(0,'rgba(188,201,220,'+(alpha*.11*depth)+')');
            fog.addColorStop(.48,'rgba(153,171,197,'+(alpha*.055*depth)+')');
            fog.addColorStop(1,'rgba(130,148,174,0)');
            ctx.fillStyle=fog;ctx.filter='blur('+(12+p.z*20)+'px)';
            ctx.beginPath();ctx.ellipse(p.x,p.y,radius*1.7,radius*.42,p.phase*.08,0,Math.PI*2);ctx.fill();
          }
          ctx.filter='none';
        } else if(overlayEffect==='embers' || overlayEffect==='snow' || overlayEffect==='blood-rain'){
          for(const p of particles){
            const depth=.18+p.z*.95, size=p.size*(.45+p.z*1.7);
            p.phase+=.018*delta*effectSpeed;
            p.x+=(p.drift+(overlayEffect==='snow'?Math.sin(p.phase)*.35:Math.sin(p.phase)*.12))*delta*effectSpeed*depth;
            p.y+=(overlayEffect==='embers'?-p.speed*1.45:overlayEffect==='snow'?p.speed*.9:p.speed*4.5)*delta*effectSpeed*depth;
            if(p.y<-12)p.y=H+12;if(p.y>H+20)p.y=-10;
            if(p.x<-12)p.x=W+12;if(p.x>W+12)p.x=-10;
            if(overlayEffect==='embers'){
              const flicker=.45+Math.abs(Math.sin(p.phase*2))*.55;
              const glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,size*5);
              glow.addColorStop(0,'rgba(255,242,201,'+(alpha*.9*flicker)+')');
              glow.addColorStop(.22,'rgba(255,126,48,'+(alpha*.62*flicker)+')');
              glow.addColorStop(1,'rgba(190,26,16,0)');
              ctx.fillStyle=glow;ctx.beginPath();ctx.arc(p.x,p.y,size*5,0,Math.PI*2);ctx.fill();
              ctx.fillStyle='rgba(255,214,159,'+(alpha*flicker)+')';ctx.beginPath();ctx.arc(p.x,p.y,size*.7,0,Math.PI*2);ctx.fill();
            } else if(overlayEffect==='snow'){
              ctx.fillStyle='rgba(230,239,255,'+(alpha*(.35+p.z*.55))+')';
              ctx.shadowColor='#d8e7ff';ctx.shadowBlur=2+p.z*7;
              ctx.beginPath();ctx.arc(p.x,p.y,size,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
            } else {
              const len=8+p.z*28;
              const streak=ctx.createLinearGradient(p.x,p.y-len,p.x+2,p.y+len);
              streak.addColorStop(0,'rgba(110,0,22,0)');
              streak.addColorStop(.55,'rgba(198,20,51,'+(alpha*.52*p.z)+')');
              streak.addColorStop(1,'rgba(55,0,12,0)');
              ctx.strokeStyle=streak;ctx.lineWidth=.5+p.z*1.5;
              ctx.beginPath();ctx.moveTo(p.x,p.y-len);ctx.lineTo(p.x+2,p.y+len);ctx.stroke();
            }
          }
        } else if(overlayEffect==='moonlight'){
          const beam=ctx.createRadialGradient(1570,70,15,1570,70,920);
          beam.addColorStop(0,'rgba(197,216,255,'+(alpha*.22)+')');
          beam.addColorStop(.32,'rgba(151,180,236,'+(alpha*.10)+')');
          beam.addColorStop(1,'rgba(90,120,190,0)');
          ctx.fillStyle=beam;ctx.fillRect(0,0,W,H);
          for(let i=0;i<4;i++){
            ctx.save();ctx.translate(1570,70);ctx.rotate((i-1.5)*.12);
            const ray=ctx.createLinearGradient(0,0,0,1050);
            ray.addColorStop(0,'rgba(218,230,255,'+(alpha*.08)+')');ray.addColorStop(1,'rgba(170,198,255,0)');
            ctx.fillStyle=ray;ctx.beginPath();ctx.moveTo(-18,0);ctx.lineTo(18,0);ctx.lineTo(270,1050);ctx.lineTo(-230,1050);ctx.closePath();ctx.fill();ctx.restore();
          }
        } else if(overlayEffect==='lightning'){
          if(now>nextLightning){lightningUntil=now+180;nextLightning=now+random(5000,12000);}
          if(now<lightningUntil){
            const fade=Math.max(0,(lightningUntil-now)/180);
            ctx.fillStyle='rgba(178,202,255,'+(alpha*.11*fade)+')';ctx.fillRect(0,0,W,H);
            ctx.save();ctx.globalAlpha=fade;drawBolt(random(250,1650),-10,random(520,850));ctx.restore();
          }
        }
        frame=requestAnimationFrame(render);
      };
      if(!reduced) frame=requestAnimationFrame(render);
      window.addEventListener('resize',resize,{passive:true});
      window.addEventListener('pagehide',()=>cancelAnimationFrame(frame),{once:true});
    }
  }

  document.title = root.dataset.scene === 'gaming'
    ? 'Victorian Gothic — Gaming Scene'
    : 'Victorian Gothic — Broadcast Studio';
})();