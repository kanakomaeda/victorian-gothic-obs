(() => {
  'use strict';
  const params = new URLSearchParams(window.location.search);
  const scene = params.get('scene') || document.getElementById('overlay').dataset.scene || 'gaming';
  const root = document.getElementById('overlay');
  root.dataset.scene = scene;

  const clock = document.getElementById('clock');
  const updateClock = () => {
    const now = new Date();
    clock.textContent = [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map(value => String(value).padStart(2, '0')).join(':');
  };
  updateClock();
  window.setInterval(updateClock, 1000);

  const headline = params.get('headline');
  if (headline) document.getElementById('breakingCopy').textContent = headline;

  const ticker = params.get('ticker');
  if (ticker) document.getElementById('tickerTrack').textContent = ticker;

  document.title = scene === 'gaming'
    ? 'Victorian Gothic — Gaming Scene'
    : 'Victorian Gothic — Broadcast Studio';
})();