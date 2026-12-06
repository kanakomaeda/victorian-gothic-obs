(() => {
  'use strict';

  // Keep this value in sync with version.json for each published overlay release.
  const BUILD_VERSION = '20261206-auto-update-check-v1';
  const CHECK_INTERVAL_MS = 60 * 1000;
  const IDLE_BEFORE_RELOAD_MS = 15 * 1000;
  let updateAvailable = false;
  let idleSince = 0;
  let reloadStarted = false;

  function overlayIsIdle() {
    const video = document.getElementById('mediaPlayerVideo');
    const audio = document.getElementById('mediaPlayerAudio');
    const streamAlert = document.getElementById('streamAlert');
    const breakingNews = document.getElementById('breakingNews');
    const scheduledAlert = document.getElementById('scheduledHorrorAlert');

    const mediaPlaying = (video && !video.paused) || (audio && !audio.paused);
    const alertVisible = (streamAlert && streamAlert.classList.contains('is-visible')) ||
      (breakingNews && breakingNews.classList.contains('is-visible')) ||
      (scheduledAlert && !scheduledAlert.hidden);

    return !mediaPlaying && !alertVisible;
  }

  function reloadWithFreshDocument() {
    if (reloadStarted) return;
    reloadStarted = true;
    const target = new URL(window.location.href);
    target.searchParams.set('_vg_update', updateAvailable);
    window.location.replace(target.toString());
  }

  async function checkForOverlayUpdate() {
    try {
      const response = await window.fetch('./version.json?check=' + Date.now(), {
        cache: 'no-store'
      });
      if (!response.ok) return;
      const release = await response.json();
      const remoteVersion = String(release && release.version || '').trim();
      if (!remoteVersion || remoteVersion === BUILD_VERSION) {
        updateAvailable = false;
        idleSince = 0;
        return;
      }

      updateAvailable = remoteVersion;
      if (!overlayIsIdle()) {
        idleSince = 0;
        return;
      }

      if (!idleSince) idleSince = Date.now();
      if (Date.now() - idleSince >= IDLE_BEFORE_RELOAD_MS) {
        reloadWithFreshDocument();
      }
    } catch (error) {
      // A temporary network or Pages deployment issue must not interrupt the overlay.
      console.warn('[Victorian Gothic] Automatic update check failed:', error);
    }
  }

  checkForOverlayUpdate();
  window.setInterval(checkForOverlayUpdate, CHECK_INTERVAL_MS);
})();
