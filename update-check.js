(() => {
  'use strict';

  // Keep this value in sync with version.json for each published overlay release.
  const BUILD_VERSION = '20261206-safe-update-notice-v2';
  const CHECK_INTERVAL_MS = 60 * 1000;
  let announcedVersion = '';

  async function checkForOverlayUpdate() {
    try {
      const response = await window.fetch('./version.json?check=' + Date.now(), {
        cache: 'no-store'
      });
      if (!response.ok) return;

      const release = await response.json();
      const remoteVersion = String(release && release.version || '').trim();
      if (!remoteVersion || remoteVersion === BUILD_VERSION) {
        announcedVersion = '';
        return;
      }

      if (announcedVersion === remoteVersion) return;
      announcedVersion = remoteVersion;

      // An OBS Browser Source cannot reliably read OBS streaming state. Never
      // reload automatically: the operator must refresh the source while offline.
      console.info(
        '[Victorian Gothic] Overlay update available:',
        remoteVersion,
        'Refresh the OBS Browser Source manually when the stream is offline.'
      );
    } catch (error) {
      // A temporary network or Pages deployment issue must not interrupt the overlay.
      console.warn('[Victorian Gothic] Automatic update check failed:', error);
    }
  }

  checkForOverlayUpdate();
  window.setInterval(checkForOverlayUpdate, CHECK_INTERVAL_MS);
})();
