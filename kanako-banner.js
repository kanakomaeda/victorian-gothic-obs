(() => {
  'use strict';
  const banner = document.getElementById('kanakoBanner');
  if (!banner) return;
  const params = new URLSearchParams(window.location.search);
  const enabled = params.get('kanakoBanner') !== '0';
  if (!enabled) {
    banner.hidden = true;
    return;
  }
  const allowedPositions = new Set(['bottom-center', 'bottom-left', 'bottom-right']);
  const position = params.get('kanakoBannerPosition');
  const width = Number(params.get('kanakoBannerWidth'));
  const bottom = Number(params.get('kanakoBannerBottom'));
  banner.dataset.position = allowedPositions.has(position) ? position : 'bottom-center';
  banner.style.setProperty('--kanako-banner-width', Math.max(280, Math.min(900, Number.isFinite(width) && width ? width : 540)) + 'px');
  banner.style.setProperty('--kanako-banner-bottom', Math.max(0, Math.min(300, Number.isFinite(bottom) ? bottom : 118)) + 'px');
  fetch('./assets/images/kanako-crimson-moon-banner.webp.b64', { cache: 'force-cache' })
    .then(response => {
      if (!response.ok) throw new Error('Banner asset unavailable');
      return response.text();
    })
    .then(encoded => {
      const data = encoded.trim();
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw new Error('Banner asset is invalid');
      banner.addEventListener('load', () => { banner.hidden = false; }, { once: true });
      banner.src = 'data:image/webp;base64,' + data;
    })
    .catch(error => console.error('[Kanako banner]', error));
})();
