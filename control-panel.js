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
    customTicker:'',tickerPixelsPerSecond:10,newsRefreshMinutes:5,
    breakingEnabled:false,headline:'',breakingSeconds:15,
    alertEnabled:false,alert:'',alertType:'info',alertSeconds:10,
    ssnSession:'',ssnPassword:'',flashesEnabled:false,images:'',
    flashMinSeconds:120,flashMaxSeconds:300,flashEffects:'fade,flash,glitch',
    youtubeStatsEnabled:true,subscriberAlertsEnabled:true,likeAlertsEnabled:true,
    japaneseVoiceEnabled:true,youtubeAlertSeconds:6,
    scheduledHorrorEnabled:false,scheduledHorrorTime:'20:00',scheduledHorrorMessage:'',scheduledHorrorDuration:30,scheduledHorrorSound:true,\n    overlayEffect:'none',effectIntensity:65,effectSpeed:100,effectOpacity:70
  };
  const names = Object.keys(defaults);
  let previewTimer = null;
  let lastPreviewUrl = '';
  const setStatus = message => { status.textContent = message; };
  const readConfig = () => {
    const config = {};
    names.forEach(name => {
      const field = byName(name);
      config[name] = field.type === 'checkbox' ? field.checked : field.value;
    });
    return config;
  };
  const applyConfig = config => {
    names.forEach(name => {
      if (!Object.prototype.hasOwnProperty.call(config,name)) return;
      const field = byName(name);
      if (field.type === 'checkbox') field.checked = Boolean(config[name]);
      else field.value = String(config[name]);
    });
    updateOutputs();
    updateUrl();
  };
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
    p.set('effectOpacity',String(config.effectOpacity));\n    if (config.scheduledHorrorEnabled && config.scheduledHorrorTime && config.scheduledHorrorMessage.trim()) {\n      p.set('scheduledHorror','1');\n      p.set('scheduledTime',config.scheduledHorrorTime);\n      p.set('scheduledMessage',config.scheduledHorrorMessage.trim());\n      p.set('scheduledDuration',String(config.scheduledHorrorDuration));\n      if (config.scheduledHorrorSound) p.set('scheduledSound','1');\n      else p.set('scheduledSound','0');\n    }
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
  applyConfig(defaults);
  refreshPreview();
})();
