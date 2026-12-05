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
        playBrandIntro(root, Boolean(brand));
      }
      setText('.game-window-label', settings.gameLabel, 40);
      setText('.ticker-title', settings.tickerLabel || 'THE GOTHIC GAZETTE', 32);
      setText('.camera-label', settings.cameraLabel || 'LIVE FROM SAPPHIRE 1', 48);
      const scene = settings.scene === 'broadcast' ? 'broadcast' : 'gaming';
      root.dataset.scene = scene;
      document.title = scene === 'broadcast'
        ? 'Victorian Gothic — Broadcast Studio'
        : 'Victorian Gothic — Gaming Scene';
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
        const firstSegment = tickerTrack.children[0];
        const pixelsPerSecond = Math.max(10,Math.min(120,Number(settings.tickerPixelsPerSecond ?? 60)));
        if (firstSegment) {
          const width = firstSegment.scrollWidth || firstSegment.textContent.length * 15;
          if (width > 0) tickerTrack.style.animationDuration = Math.max(1,width/pixelsPerSecond) + 's';
        }
      }
      const effectLayer = document.getElementById('effectLayer');
      if (effectLayer) {
        const allowed = ['none','mist','embers','blood-rain','moonlight','arcane-runes','lightning','glitch','snow','cinematic'];
        const effect = allowed.includes(settings.effect) ? settings.effect : 'none';
        const oldEffect = effectLayer.dataset.effect;
        effectLayer.dataset.effect = effect;
        effectLayer.style.setProperty('--effect-intensity', String(Math.max(0,Math.min(100,Number(settings.effectIntensity ?? 65)))/100));
        effectLayer.style.setProperty('--effect-opacity', String(Math.max(0,Math.min(100,Number(settings.effectOpacity ?? 70)))/100));
        const liveSpeed = Math.max(25,Math.min(300,Number(settings.effectSpeed ?? 100)))/100;
        effectLayer.style.setProperty('--effect-speed', String(liveSpeed));
        const effectDurations = {mist:[32,24],embers:[16,16],'blood-rain':[2.7,2.7],moonlight:[12,12],'arcane-runes':[48,6],lightning:[7,7],glitch:[4,5],snow:[18,18],cinematic:[9,9]};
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
      target.pathname = new URL(scene === 'broadcast' ? 'broadcast.html' : 'index.html', target).pathname;
      const values = {
        scene, brand, gameLabel:settings.gameLabel || '', tickerLabel:settings.tickerLabel || 'THE GOTHIC GAZETTE',
        ticker:settings.ticker === false ? 'off' : (String(settings.tickerMessage || '').trim().slice(0,1000) || null),
        tickerPixelsPerSecond:settings.tickerPixelsPerSecond ?? 60,
        cameraLabel:settings.cameraLabel || 'LIVE FROM SAPPHIRE 1',
        camera:settings.camera === false ? 'off' : null, status:settings.status === false ? 'off' : null,
        cameraWidth:settings.cameraWidth ?? 330, cameraHeight:settings.cameraHeight ?? 270,
        effect:settings.effect || 'none', effectIntensity:settings.effectIntensity ?? 65,
        effectOpacity:settings.effectOpacity ?? 70, effectSpeed:settings.effectSpeed ?? 100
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
      mist:[32,24], embers:[16,16], 'blood-rain':[2.7,2.7],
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

  // True 3D GHIEL bats: sculpted body, head, ears and extruded wing membranes.
  let brandIntroStartedAt = 0;
  const initGhielBats = async () => {
    const holder = document.querySelector('.brand-intro-bats');
    const canvas = holder && holder.querySelector('.brand-bats-webgl');
    if (!holder || !canvas || holder.dataset.webglInit) return;
    holder.dataset.webglInit = 'loading';
    try {
      const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js');
      if (!holder.isConnected) return;
      const renderer = new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.5));
      renderer.setSize(holder.clientWidth || 900,holder.clientHeight || 120,false);
      renderer.setClearColor(0x000000,0);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38,(holder.clientWidth || 900)/(holder.clientHeight || 120),.1,80);
      camera.position.set(0,0,17);
      scene.add(new THREE.AmbientLight(0x8d8495,.82));
      const key = new THREE.DirectionalLight(0xd7d0df,2.15); key.position.set(-4,7,9); scene.add(key);
      const rim = new THREE.PointLight(0x9b1738,2.8,30); rim.position.set(0,1,5); scene.add(rim);
      const shape = new THREE.Shape();
      shape.moveTo(0,0); shape.quadraticCurveTo(-.18,.62,-.72,.82);
      shape.quadraticCurveTo(-.68,.48,-1.02,.34); shape.quadraticCurveTo(-1.2,.12,-1.02,-.08);
      shape.quadraticCurveTo(-.84,-.34,-.66,-.15); shape.quadraticCurveTo(-.48,-.48,-.3,-.22);
      shape.quadraticCurveTo(-.14,-.5,0,0);
      const wingGeo = new THREE.ExtrudeGeometry(shape,{depth:.055,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.025,bevelThickness:.025});
      const wingMat = new THREE.MeshStandardMaterial({color:0x100b13,roughness:.68,metalness:.12,side:THREE.DoubleSide});
      const bodyMat = new THREE.MeshStandardMaterial({color:0x21151d,roughness:.58,metalness:.08});
      const darkMat = new THREE.MeshStandardMaterial({color:0x09070c,roughness:.5});
      const bats=[];
      for(let i=0;i<5;i++){
        const bat=new THREE.Group();
        const body=new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),bodyMat); body.scale.set(.72,1.45,.72); bat.add(body);
        const chest=new THREE.Mesh(new THREE.SphereGeometry(.14,14,10),darkMat); chest.position.set(0,-.18,.025); chest.scale.set(.8,1.05,.8); bat.add(chest);
        const head=new THREE.Mesh(new THREE.SphereGeometry(.16,16,12),bodyMat); head.position.set(0,.27,.02); bat.add(head);
        const snout=new THREE.Mesh(new THREE.SphereGeometry(.075,12,8),darkMat); snout.position.set(0,.19,.14); snout.scale.set(.82,.58,.75); bat.add(snout);
        bat.userData.wings=[];
        for(const side of [-1,1]){
          const ear=new THREE.Mesh(new THREE.ConeGeometry(.075,.28,5),darkMat); ear.position.set(side*.105,.47,.01); ear.rotation.z=side*-.16; bat.add(ear);
          const pivot=new THREE.Group(); pivot.position.set(side*.13,.08,0);
          const wing=new THREE.Mesh(wingGeo,wingMat); wing.scale.x=side; wing.position.x=side*.03; pivot.add(wing); bat.add(pivot);
          bat.userData.wings.push({pivot,side});
        }
        const tail=new THREE.Mesh(new THREE.ConeGeometry(.075,.25,5),darkMat); tail.position.set(0,-.39,-.015); tail.rotation.x=Math.PI; bat.add(tail);
        bat.userData.phase=i*.9; scene.add(bat); bats.push(bat);
      }
      let frame=0,disposed=false;
      const resize=()=>{const w=holder.clientWidth||900,h=holder.clientHeight||120;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};
      const onResize=()=>resize(); window.addEventListener('resize',onResize);
      const animate=now=>{
        if(disposed)return;
        frame=requestAnimationFrame(animate);
        if(!root.classList.contains('brand-intro-running')){renderer.clear();return;}
        const t=Math.min(1,(now-brandIntroStartedAt)/4000);
        bats.forEach((bat,i)=>{
          const p=(t+i*.105)%1,phase=bat.userData.phase;
          bat.position.set((p-.5)*15,Math.sin(p*Math.PI*2+phase)*.8+(i-2)*.22,-i*.72);
          bat.rotation.set(Math.sin(p*6+phase)*.12,Math.sin(p*5+phase)*.22,Math.sin(p*7+phase)*.1);
          bat.scale.setScalar((.72+(i%3)*.18)*(.78+p*.5));
          const flap=Math.sin((now-brandIntroStartedAt)*.027+phase);
          bat.userData.wings.forEach(({pivot,side})=>{pivot.rotation.z=side*(.12+flap*.82);pivot.rotation.x=.16+Math.cos((now-brandIntroStartedAt)*.027+phase)*.22;});
        });
        renderer.render(scene,camera);
      };
      resize(); frame=requestAnimationFrame(animate); holder.dataset.webglInit='ready';
      window.addEventListener('pagehide',()=>{disposed=true;cancelAnimationFrame(frame);window.removeEventListener('resize',onResize);wingGeo.dispose();wingMat.dispose();bodyMat.dispose();darkMat.dispose();renderer.dispose();},{once:true});
    } catch(error) {
      holder.dataset.webglInit='fallback';
      console.error('[Victorian Gothic] 3D GHIEL bats unavailable; smoke intro remains active.',error);
    }
  };
  initGhielBats();
  let brandIntroTimer = 0;
  const playBrandIntro = (overlayRoot, enabled) => {
    if (!overlayRoot) return;
    window.clearTimeout(brandIntroTimer);
    overlayRoot.classList.remove('brand-intro-running');
    overlayRoot.classList.remove('brand-reveal');
    if (!enabled || !document.querySelector('.brand-intro')) return;
    void overlayRoot.offsetWidth;
    brandIntroStartedAt = performance.now();
    overlayRoot.classList.add('brand-intro-running');
    brandIntroTimer = window.setTimeout(() => {
      overlayRoot.classList.remove('brand-intro-running');
      overlayRoot.classList.add('brand-reveal');
      window.setTimeout(() => overlayRoot.classList.remove('brand-reveal'), 950);
    }, 4000);
  };
  if (brandValue) playBrandIntro(root, true);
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
        const particleCount = Math.round((overlayEffect === 'mist' ? 240 : overlayEffect === 'snow' ? 520 : overlayEffect === 'blood-rain' ? 420 : overlayEffect === 'embers' ? 180 : 190) * (0.5 + intensity));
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
        if (overlayEffect === 'mist' || overlayEffect === 'moonlight' || overlayEffect === 'cinematic') {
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

        // Photorealistic moon: cratered canvas albedo/bump texture, soft lunar glow,
        // and a broken, rippling reflection beneath it.
        const moonBeams=[];
        if (overlayEffect === 'moonlight') {
          const moonCanvas=document.createElement('canvas');
          moonCanvas.width=moonCanvas.height=1024;
          const moonCtx=moonCanvas.getContext('2d');
          const lunarBase=moonCtx.createRadialGradient(390,330,90,512,512,520);
          lunarBase.addColorStop(0,'#e9edf5');lunarBase.addColorStop(.62,'#aeb9ca');lunarBase.addColorStop(1,'#30394a');
          moonCtx.fillStyle=lunarBase;moonCtx.fillRect(0,0,1024,1024);
          let craterSeed=7319;
          const craterRandom=()=>{craterSeed=(craterSeed*16807)%2147483647;return (craterSeed-1)/2147483646;};
          for(let i=0;i<260;i++){
            const x=craterRandom()*1024,y=craterRandom()*1024,r=3+Math.pow(craterRandom(),2)*48;
            const shade=moonCtx.createRadialGradient(x-r*.22,y-r*.28,r*.08,x,y,r);
            shade.addColorStop(0,'rgba(248,250,255,.42)');shade.addColorStop(.42,'rgba(104,116,137,.18)');
            shade.addColorStop(.78,'rgba(35,44,60,.30)');shade.addColorStop(1,'rgba(225,232,245,.12)');
            moonCtx.fillStyle=shade;moonCtx.beginPath();moonCtx.arc(x,y,r,0,Math.PI*2);moonCtx.fill();
            moonCtx.strokeStyle='rgba(242,246,255,.16)';moonCtx.lineWidth=Math.max(1,r*.045);
            moonCtx.beginPath();moonCtx.arc(x-r*.08,y-r*.08,r*.82,Math.PI*1.08,Math.PI*1.88);moonCtx.stroke();
          }
          const lunarTexture=new THREE.CanvasTexture(moonCanvas);
          lunarTexture.colorSpace=THREE.SRGBColorSpace;
          lunarTexture.anisotropy=renderer.capabilities.getMaxAnisotropy();
          const moon=new THREE.Mesh(new THREE.SphereGeometry(1.48,96,64),
            new THREE.MeshStandardMaterial({map:lunarTexture,bumpMap:lunarTexture,bumpScale:.075,
              color:0xdce5f5,emissive:0x53688f,emissiveIntensity:.22,roughness:.96,metalness:0}));
          moon.position.set(15,9,-7);scene3D.add(moon);
          const halo=new THREE.PointLight(0xa9c1ff,2.1,44);halo.position.copy(moon.position);scene3D.add(halo);
          const lunarRim=new THREE.PointLight(0x829bc8,.75,18);lunarRim.position.set(13.8,9.5,-5);scene3D.add(lunarRim);
          const reflectionVertex=`
            varying vec2 vUv;
            void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
          `;
          const reflectionFragment=`
            uniform float uTime;
            uniform float uOpacity;
            varying vec2 vUv;
            void main(){
              float y=vUv.y;
              float x=vUv.x-.5;
              float rippleA=sin(y*118.0+uTime*.72+x*19.0);
              float rippleB=sin(y*247.0-uTime*.48+x*37.0);
              float rippleC=sin(y*53.0+uTime*.31+x*11.0);
              float broken=smoothstep(.12,.48,.5+.5*rippleA)*smoothstep(.08,.42,.5+.5*rippleB);
              float shimmer=.58+.42*(.5+.5*rippleC);
              float center=exp(-pow(abs(x)*8.5,1.55));
              float vertical=smoothstep(0.0,.12,y)*(1.0-smoothstep(.72,1.0,y));
              float taper=mix(.48,1.0,y);
              float streak=pow(max(0.0,center*broken),1.35);
              float alpha=streak*vertical*taper*shimmer*.48*uOpacity;
              vec3 silver=mix(vec3(.24,.34,.52),vec3(.82,.88,1.0),.55+.45*shimmer);
              gl_FragColor=vec4(silver,alpha);
            }
          `;
          const reflectionMaterial=new THREE.ShaderMaterial({
            uniforms:{uTime:{value:0},uOpacity:{value:opacity*intensity}},
            vertexShader:reflectionVertex,fragmentShader:reflectionFragment,
            transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending
          });
          const reflection=new THREE.Mesh(new THREE.PlaneGeometry(13.5,8.8,1,1),reflectionMaterial);
          reflection.position.set(15,-5.9,-6.4);
          scene3D.add(reflection);moonBeams.push(reflection);
          const beamVertex=`
            varying vec2 vUv;
            void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
          `;
          const beamFragment=`
            uniform float uTime;
            uniform float uOpacity;
            uniform float uSeed;
            varying vec2 vUv;
            float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
            void main(){
              float x=abs(vUv.x-.5)*2.0;
              float y=clamp(vUv.y,0.0,1.0);
              float edge=1.0-smoothstep(.12,.98,x);
              float topFade=smoothstep(.02,.2,y);
              float bottomFade=1.0-smoothstep(.78,1.0,y);
              float shafts=.68+.32*sin(vUv.x*37.0+uTime*.28+uSeed);
              float grain=hash(floor(vUv*vec2(34.0,52.0))+floor(uTime*.35));
              float haze=.72+.28*grain;
              float alpha=(.095+.075*shafts)*edge*topFade*bottomFade*haze*uOpacity;
              vec3 cool=vec3(.48,.61,.86);
              vec3 silver=vec3(.78,.84,1.0);
              vec3 light=mix(cool,silver,smoothstep(.15,.92,shafts));
              gl_FragColor=vec4(light,alpha);
            }
          `;
          const beamSpecs=[
            {x:10.8,y:-2.4,z:-10,r:5.4,h:27,angle:-.31,alpha:.88},
            {x:12.8,y:-3.0,z:-13,r:4.1,h:25,angle:-.22,alpha:.62},
            {x:8.9,y:-4.0,z:-7,r:3.1,h:22,angle:-.39,alpha:.48},
            {x:14.0,y:-1.0,z:-16,r:2.6,h:21,angle:-.14,alpha:.38}
          ];
          beamSpecs.forEach((spec,index)=>{
            const material=new THREE.ShaderMaterial({
              uniforms:{uTime:{value:0},uOpacity:{value:opacity*intensity*spec.alpha},uSeed:{value:index*13.7}},
              vertexShader:beamVertex,fragmentShader:beamFragment,
              transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending
            });
            const beam=new THREE.Mesh(new THREE.ConeGeometry(spec.r,spec.h,64,1,true),material);
            beam.position.set(spec.x,spec.y,spec.z);beam.rotation.z=spec.angle;
            scene3D.add(beam);moonBeams.push(beam);
          });
          const moonDustCount=90;
          const dustGeometry=new THREE.BufferGeometry();
          const dustPositions=new Float32Array(moonDustCount*3);
          for(let i=0;i<moonDustCount;i++){
            dustPositions[i*3]=random(3,17);
            dustPositions[i*3+1]=random(-11,8);
            dustPositions[i*3+2]=random(-5,7);
          }
          dustGeometry.setAttribute('position',new THREE.BufferAttribute(dustPositions,3));
          const dustMaterial=new THREE.PointsMaterial({color:0xcbd8ff,size:.075,transparent:true,opacity:.34*opacity*intensity,depthWrite:false,blending:THREE.AdditiveBlending});
          const moonDust=new THREE.Points(dustGeometry,dustMaterial);
          scene3D.add(moonDust);
          moonDust.userData.basePositions=dustPositions.slice();
          moonDust.userData.material=dustMaterial;
          moonDust.userData.geometry=dustGeometry;
          moonDust.userData.isMoonDust=true;
          moonBeams.push(moonDust);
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
            moonBeams.forEach((beam,i)=>{if(beam.material.uniforms&&beam.material.uniforms.uTime){beam.material.uniforms.uTime.value=t*(.18+i*.025);beam.material.uniforms.uOpacity.value=opacity*intensity*(.72+.18*Math.sin(t*.42+i));}else if(beam.userData.isMoonDust){const pos=beam.geometry.attributes.position;const base=beam.userData.basePositions;for(let n=0;n<pos.count;n++){pos.array[n*3]=base[n*3]+Math.sin(t*.22+n)*.12;pos.array[n*3+1]=base[n*3+1]+Math.sin(t*.18+n*1.7)*.18;}pos.needsUpdate=true;}});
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

  document.title = root.dataset.scene === 'gaming'
    ? 'Victorian Gothic — Gaming Scene'
    : 'Victorian Gothic — Broadcast Studio';
})();