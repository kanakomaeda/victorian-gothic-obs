(() => {
  'use strict';
  const banner = document.getElementById('kanakoBanner');
  if (!banner) return;

  const DEFAULT_ASSET = './assets/images/kanako-crimson-moon-banner.webp.b64';
  const STORAGE_ORIGIN = 'https://sszhcggkfiofktjpncyy.supabase.co';
  const STORAGE_PREFIX = '/storage/v1/object/public/overlay-media/kanako-banner/';
  let defaultImagePromise = null;
  let renderSequence = 0;

  function validUploadedImageUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    try {
      const url = new URL(value, window.location.href);
      if (url.protocol !== 'https:' || url.origin !== STORAGE_ORIGIN || !url.pathname.startsWith(STORAGE_PREFIX)) return '';
      return url.href;
    } catch (_) {
      return '';
    }
  }

  function loadDefaultImage() {
    if (!defaultImagePromise) {
      defaultImagePromise = fetch(DEFAULT_ASSET, { cache: 'force-cache' }).then(response => {
        if (!response.ok) throw new Error('Original Kanako banner asset unavailable');
        return response.text();
      }).then(encoded => {
        const data = encoded.trim();
        if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw new Error('Original Kanako banner asset is invalid');
        return 'data:image/webp;base64,' + data;
      }).catch(error => {
        defaultImagePromise = null;
        throw error;
      });
    }
    return defaultImagePromise;
  }

  function applySettings(settings = {}) {
    const sequence = ++renderSequence;
    if (settings.enabled === false) {
      banner.hidden = true;
      return;
    }

    const positions = new Set(['bottom-center', 'bottom-left', 'bottom-right']);
    banner.dataset.position = positions.has(settings.position) ? settings.position : 'bottom-center';
    const width = Number(settings.width);
    const height = Number(settings.height);
    const bottom = Number(settings.bottom);
    banner.style.setProperty('--kanako-banner-width', Math.max(280, Math.min(1600, Number.isFinite(width) && width ? width : 540)) + 'px');
    banner.style.setProperty('--kanako-banner-height', Math.max(80, Math.min(700, Number.isFinite(height) && height ? height : 220)) + 'px');
    banner.style.setProperty('--kanako-banner-bottom', Math.max(0, Math.min(300, Number.isFinite(bottom) ? bottom : 118)) + 'px');
    banner.hidden = true;

    const customUrl = validUploadedImageUrl(settings.imageUrl);
    const setSource = source => {
      if (sequence !== renderSequence) return;
      banner.onload = () => {
        if (sequence === renderSequence) banner.hidden = false;
      };
      banner.onerror = () => {
        if (sequence !== renderSequence) return;
        banner.hidden = true;
        if (customUrl) {
          loadDefaultImage().then(setSource).catch(error => console.error('[Kanako banner]', error));
        } else {
          console.error('[Kanako banner] Image could not be loaded.');
        }
      };
      banner.src = source;
      if (banner.complete && banner.naturalWidth > 0) banner.hidden = false;
    };

    if (customUrl) setSource(customUrl);
    else loadDefaultImage().then(setSource).catch(error => console.error('[Kanako banner]', error));
  }

  window.victorianGothicSetKanakoBannerSettings = applySettings;

  const params = new URLSearchParams(window.location.search);
  applySettings({
    enabled: params.get('kanakoBanner') !== '0',
    position: params.get('kanakoBannerPosition') || 'bottom-center',
    width: Number(params.get('kanakoBannerWidth') || 540),
    height: Number(params.get('kanakoBannerHeight') || 220),
    bottom: Number(params.get('kanakoBannerBottom') || 118),
    imageUrl: params.get('kanakoBannerImage') || ''
  });
})();
