(() => {
  'use strict';
  const banner = document.getElementById('kanakoBanner');
  if (!banner) return;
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
