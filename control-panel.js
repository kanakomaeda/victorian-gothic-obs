(() => {
  'use strict';
  const form = document.getElementById('settingsForm');
  const preview = document.getElementById('overlayPreview');
  const urlOutput = document.getElementById('obsUrl');
  const status = document.getElementById('statusMessage');
  const byName = name => form.elements.namedItem(name);
  const defaults = {
    scene:'broadcast',brand:'GHIEL',cameraLabel:'LIVE FROM SAPPHIRE 1',
    tickerLabel:'THE GOTHIC GAZETTE',gameLabel:'THE MAIN ATTRACTION',
    cameraVisible:true,youtubeVisible:true,facebookVisible:true,statusVisible:true,
    cameraWidth:330,cameraHeight:270,chatWidth:300,tickerMode:'rss',
    customTicker:'',tickerPixelsPerSecond:60,newsRefreshMinutes:5,
    breakingEnabled:false,headline:'',breakingSeconds:15,
    alertEnabled:false,alert:'',alertType:'info',alertSeconds:10,
    ssnSession:'',ssnPassword:'',flashesEnabled:false,images:'',
    flashMinSeconds:120,flashMaxSeconds:300,flashEffects:'fade,flash,glitch',
    youtubeStatsEnabled:true,subscriberAlertsEnabled:true,likeAlertsEnabled:true,
    japaneseVoiceEnabled:true,youtubeAlertSeconds:6,
    scheduledEventsEnabled:false,scheduledEvents:[{time:'20:00',message:'',duration:30,sound:true}],
    overlayEffect:'none',effectIntensity:65,effectSpeed:100,effectOpacity:70
  };
  const names = Object.keys(defaults);
  let previewTimer = null;
  let lastPreviewUrl = '';
  const setStatus = message => { status.textContent = message; };
  const showStartupError = error => {
    const detail = error && error.message ? error.message : String(error || 'Unknown startup error');
    urlOutput.value = '';
    setStatus('Control Panel could not generate the local OBS URL: ' + detail + '. Check that control-panel.js and all project files are together in the same extracted folder.');
  };
  window.addEventListener('error', event => {
    if (event && event.message) showStartupError(event.message);
  });
  window.addEventListener('unhandledrejection', event => {
    showStartupError(event.reason);
  });
  const readConfig = () => {
    const config = {};
    names.forEach(name => {
      if (name === 'scheduledEvents') { config[name] = readScheduledEvents(); return; }
      const field = byName(name);
      config[name] = field.type === 'checkbox' ? field.checked : field.value;
    });
    return config;
  };
  const applyConfig = config => {
    names.forEach(name => {
      if (!Object.prototype.hasOwnProperty.call(config,name)) return;
      if (name === 'scheduledEvents') { renderScheduledEvents(Array.isArray(config[name]) ? config[name] : defaults.scheduledEvents); return; }
      const field = byName(name);
      if (field.type === 'checkbox') field.checked = Boolean(config[name]);
      else field.value = String(config[name]);
    });
    updateOutputs();
    updateUrl();
  };
  const scheduledEventsList = document.getElementById('scheduledEventsList');
  const scheduledEventTemplate = document.getElementById('scheduledEventTemplate');
  const readScheduledEvents = () => Array.from(scheduledEventsList.querySelectorAll('.scheduled-event-item')).map(item => ({
    time: item.querySelector('[data-field="time"]').value,
    message: item.querySelector('[data-field="message"]').value,
    duration: Math.min(120, Math.max(5, Number(item.querySelector('[data-field="duration"]').value) || 30)),
    sound: item.querySelector('[data-field="sound"]').checked
  }));
  const renderScheduledEvents = events => {
    scheduledEventsList.replaceChildren();
    const safeEvents = Array.isArray(events) ? events.slice(0, 30) : [];
    safeEvents.forEach((event, index) => {
      const item = scheduledEventTemplate.content.firstElementChild.cloneNode(true);
      item.querySelector('.scheduled-event-number').textContent = 'Event ' + (index + 1);
      item.querySelector('[data-field="time"]').value = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(event.time || '')) ? event.time : '20:00';
      item.querySelector('[data-field="message"]').value = String(event.message || '').slice(0,180);
      item.querySelector('[data-field="duration"]').value = String(Math.min(120,Math.max(5,Number(event.duration)||30)));
      item.querySelector('[data-field="sound"]').checked = event.sound !== false;
      item.querySelector('.remove-scheduled-event').addEventListener('click', () => {
        item.remove(); renumberScheduledEvents(); schedulePreviewUpdate();
      });
      scheduledEventsList.append(item);
    });
    renumberScheduledEvents();
  };
  const renumberScheduledEvents = () => scheduledEventsList.querySelectorAll('.scheduled-event-number').forEach((node,index) => { node.textContent = 'Event ' + (index + 1); });
  document.getElementById('addScheduledEventButton').addEventListener('click', () => {
    const current = readScheduledEvents();
    if (current.length >= 30) { setStatus('You can add up to 30 scheduled events.'); return; }
    current.push({time:'20:00',message:'',duration:30,sound:true});
    renderScheduledEvents(current);
    schedulePreviewUpdate();
    setStatus('New scheduled event added.');
  });
  scheduledEventsList.addEventListener('input', schedulePreviewUpdate);
  scheduledEventsList.addEventListener('change', schedulePreviewUpdate);
  const add = (params,key,value) => {
    if (value !== '' && value !== null && value !== undefined) params.set(key,String(value));
  };
  const buildUrl = config => {
    const file = config.scene === 'gaming' ? 'index.html' : 'broadcast.html';
    const url = new URL(file,window.location.href);
    const p = url.searchParams;
    p.set('scene',config.scene);
    add(p,'brand',config.brand.trim());
    add(p,'cameraLabel',config.cameraLabel.trim());
    add(p,'tickerLabel',config.tickerLabel.trim());
    add(p,'gameLabel',config.gameLabel.trim());
    if (!config.cameraVisible) p.set('camera','off');
    if (!config.statusVisible) p.set('status','off');
    if (!config.youtubeVisible && !config.facebookVisible) p.set('chat','off');
    else {
      if (!config.youtubeVisible) p.set('youtube','off');
      if (!config.facebookVisible) p.set('facebook','off');
    }
    p.set('cameraWidth',String(config.cameraWidth));
    p.set('cameraHeight',String(config.cameraHeight));
    p.set('chatWidth',String(config.chatWidth));
    p.set('tickerPixelsPerSecond',String(config.tickerPixelsPerSecond));
    p.set('newsRefreshMinutes',String(config.newsRefreshMinutes));
    p.set('youtubeAlertSeconds',String(config.youtubeAlertSeconds));
    p.set('effect',config.overlayEffect);
    p.set('effectIntensity',String(config.effectIntensity));
    p.set('effectSpeed',String(config.effectSpeed));
    p.set('effectOpacity',String(config.effectOpacity));
    const scheduledEvents = config.scheduledEventsEnabled
      ? config.scheduledEvents.filter(event => event.time && event.message.trim()).map(event => ({
          time:event.time, message:event.message.trim().slice(0,180),
          duration:Math.min(120,Math.max(5,Number(event.duration)||30)), sound:Boolean(event.sound)
        }))
      : [];
    if (scheduledEvents.length) p.set('scheduledEvents',JSON.stringify(scheduledEvents));
    if (!config.youtubeStatsEnabled) p.set('youtubeStats','off');
    if (!config.subscriberAlertsEnabled) p.set('subscriberAlerts','off');
    if (!config.likeAlertsEnabled) p.set('likeAlerts','off');
    if (!config.japaneseVoiceEnabled) p.set('japaneseVoice','off');
    if (config.tickerMode === 'off') p.set('ticker','off');
    else if (config.tickerMode === 'custom' && config.customTicker.trim()) add(p,'ticker',config.customTicker.trim());
    if (config.breakingEnabled && config.headline.trim()) {
      p.set('breaking','1');
      p.set('headline',config.headline.trim());
      p.set('breakingSeconds',String(config.breakingSeconds));
    }
    if (config.alertEnabled && config.alert.trim()) {
      p.set('alert',config.alert.trim());
      p.set('alertType',config.alertType);
      p.set('alertSeconds',String(config.alertSeconds));
    }
    add(p,'ssnSession',config.ssnSession.trim());
    add(p,'ssnPassword',config.ssnPassword);
    const imagePaths = config.images.split(',').map(x=>x.trim()).filter(Boolean).join(',');
    if (config.flashesEnabled && imagePaths) {
      p.set('images',imagePaths);
      p.set('flashMinSeconds',String(config.flashMinSeconds));
      p.set('flashMaxSeconds',String(config.flashMaxSeconds));
      p.set('flashEffects',config.flashEffects);
    } else p.set('flashes','off');
    return url.href;
  };
  const updateUrl = () => {
    const url = buildUrl(readConfig());
    urlOutput.value = url;
    return url;
  };
  const updateOutputs = () => {
    form.querySelectorAll('input[type="range"]').forEach(field => {
      const output = form.querySelector('output[data-for="'+field.name+'"]');
      if (!output) return;
      const suffix = field.name === 'tickerPixelsPerSecond' ? ' px/sec' :
        field.name === 'newsRefreshMinutes' ? ' min' :
        ['effectIntensity','effectSpeed','effectOpacity'].includes(field.name) ? '%' : ' px';
      output.textContent = field.value + suffix;
    });
  };
  const resizePreview = () => {
    const frame = document.querySelector('.preview-frame');
    const scale = frame.clientWidth / 1920;
    preview.style.transform = 'scale('+scale+')';
  };
  const refreshPreview = (announce = true) => {
    const url = updateUrl();
    if (url !== lastPreviewUrl) {
      preview.src = url;
      lastPreviewUrl = url;
    }
    resizePreview();
    if (announce) setStatus('Live preview is showing your current settings.');
  };
  const schedulePreviewUpdate = () => {
    updateOutputs();
    updateUrl();
    if (previewTimer !== null) window.clearTimeout(previewTimer);
    previewTimer = window.setTimeout(() => {
      previewTimer = null;
      refreshPreview(false);
      setStatus('Live preview updated. Your latest changes are visible.');
    }, 180);
  };
  const copyText = async value => {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(value);
      else {
        urlOutput.focus();
        urlOutput.select();
        if (!document.execCommand('copy')) throw new Error('Clipboard unavailable');
      }
      setStatus('OBS URL copied to clipboard.');
    } catch (_) {
      urlOutput.focus(); urlOutput.select();
      setStatus('Automatic copy was blocked. Press Ctrl+C to copy the selected URL.');
    }
  };
  const exportConfig = () => {
    const data = JSON.stringify(readConfig(),null,2);
    const blob = new Blob([data],{type:'application/json'});
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl; link.download = 'victorian-gothic-settings.json';
    document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(objectUrl);
    setStatus('Settings exported as JSON. Keep the file private if it contains a session password.');
  };
  const importConfig = file => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid settings file');
        const clean = {};
        names.forEach(name => {
          if (Object.prototype.hasOwnProperty.call(parsed,name) &&
              (typeof defaults[name] === 'boolean' ? typeof parsed[name] === 'boolean' : typeof parsed[name] === 'string' || typeof parsed[name] === 'number')) {
            clean[name] = parsed[name];
          }
        });
        applyConfig(clean);
        refreshPreview(false);
        setStatus('Settings imported and shown in the live preview.');
      } catch (_) { setStatus('Could not import that file. Choose a valid Victorian Gothic settings JSON.'); }
    };
    reader.readAsText(file);
  };
  form.addEventListener('input',schedulePreviewUpdate);
  form.addEventListener('change',schedulePreviewUpdate);
  document.getElementById('previewButton').addEventListener('click',refreshPreview);
  document.getElementById('testSubscriberAlertButton').addEventListener('click',() => {
    if (preview.contentWindow) preview.contentWindow.postMessage({victorianGothicTestAlert:'subscriber'},'*');
    setStatus('Japanese subscriber alert preview requested.');
  });
  document.getElementById('testLikeAlertButton').addEventListener('click',() => {
    if (preview.contentWindow) preview.contentWindow.postMessage({victorianGothicTestAlert:'like'},'*');
    setStatus('Japanese like alert preview requested.');
  });
  document.getElementById('copyUrlButton').addEventListener('click',() => copyText(updateUrl()));
  document.getElementById('exportButton').addEventListener('click',exportConfig);
  document.getElementById('importFile').addEventListener('change',event => importConfig(event.target.files[0]));
  document.getElementById('resetButton').addEventListener('click',() => {
    applyConfig(defaults); refreshPreview(); setStatus('Default settings restored.');
  });
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(resizePreview).observe(document.querySelector('.preview-frame'));
  } else window.addEventListener('resize',resizePreview);
  try {
    const missingControls = names.filter(name => name !== 'scheduledEvents' && !byName(name));
    if (missingControls.length) throw new Error('Missing settings controls: ' + missingControls.join(', '));
    applyConfig(defaults);
    refreshPreview();
    setStatus(window.location.protocol === 'file:'
      ? 'Ready. Local OBS URL generated. Keep the project files together; paste the URL into OBS with Local file unchecked.'
      : 'Ready. OBS URL generated from this page address. For the intended offline setup, open control-panel.html from the extracted project folder.');
  } catch (error) {
    showStartupError(error);
  }
})();
