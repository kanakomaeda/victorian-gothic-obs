(() => {
  'use strict';

  // Keep this value in sync with version.json for each published overlay release.
  const BUILD_VERSION = '20261213-youtube-url-support-v1';
  const CHECK_INTERVAL_MS = 60 * 1000;
  const SAFE_STATE_CHECK_INTERVAL_MS = 5 * 1000;
  const IDLE_BEFORE_RELOAD_MS = 15 * 1000;
  let updateAvailable = '';
  let idleSince = 0;
  let reloadStarted = false;
  let permissionWarningShown = false;

  function overlayIsIdle() {
    const video = document.getElementById('mediaPlayerVideo');
    const audio = document.getElementById('mediaPlayerAudio');
    const streamAlert = document.getElementById('streamAlert');
    const breakingNews = document.getElementById('breakingNews');
    const scheduledAlert = document.getElementById('scheduledHorrorAlert');

    const youtubeFrame = document.getElementById('mediaPlayerYouTubeFrame');
    const mediaPlaying = (video && !video.paused) || (audio && !audio.paused) || (youtubeFrame && !youtubeFrame.hidden);
    const alertVisible = (streamAlert && streamAlert.classList.contains('is-visible')) ||
      (breakingNews && breakingNews.classList.contains('is-visible')) ||
      (scheduledAlert && !scheduledAlert.hidden);

    return !mediaPlaying && !alertVisible;
  }

  function getObsOutputStatus() {
    const obs = window.obsstudio;
    if (!obs || typeof obs.getStatus !== 'function') return Promise.resolve(null);

    return new Promise(resolve => {
      let settled = false;
      const finish = status => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        if (!status ||
            typeof status.streaming !== 'boolean' ||
            typeof status.recording !== 'boolean' ||
            typeof status.replaybuffer !== 'boolean' ||
            typeof status.virtualcam !== 'boolean') {
          resolve(null);
          return;
        }
        resolve(status);
      };
      const timeoutId = window.setTimeout(() => finish(null), 1500);
      try {
        obs.getStatus(finish);
      } catch (_) {
        finish(null);
      }
    });
  }

  function obsOutputsAreStopped(status) {
    return Boolean(status &&
      status.streaming === false &&
      status.recording === false &&
      status.replaybuffer === false &&
      status.virtualcam === false);
  }

  function reloadWithFreshDocument() {
    if (reloadStarted || !updateAvailable) return;
    reloadStarted = true;
    const target = new URL(window.location.href);
    target.searchParams.set('_vg_update', updateAvailable);
    window.location.replace(target.toString());
  }

  async function reloadOnlyWhenObsIsSafe() {
    if (!updateAvailable || reloadStarted) return;

    const status = await getObsOutputStatus();
    if (!obsOutputsAreStopped(status)) {
      idleSince = 0;
      if (!permissionWarningShown) {
        permissionWarningShown = true;
        console.warn(
          '[Victorian Gothic] OBS status is unavailable or an output is active. ' +
          'Automatic update reload is disabled until OBS status can be confirmed. ' +
          'Check Browser Source Page Permissions for Read access to OBS status information.'
        );
      }
      return;
    }

    permissionWarningShown = false;
    if (!overlayIsIdle()) {
      idleSince = 0;
      return;
    }

    if (!idleSince) idleSince = Date.now() || 1;
    if (Date.now() - idleSince < IDLE_BEFORE_RELOAD_MS) return;

    // Re-check immediately before navigation to avoid reloading after an output starts.
    const confirmedStatus = await getObsOutputStatus();
    if (!obsOutputsAreStopped(confirmedStatus) || !overlayIsIdle() || !idleSince || reloadStarted) {
      idleSince = 0;
      return;
    }

    reloadWithFreshDocument();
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
        updateAvailable = '';
        idleSince = 0;
        return;
      }

      if (updateAvailable !== remoteVersion) {
        updateAvailable = remoteVersion;
        idleSince = 0;
        console.info(
          '[Victorian Gothic] Overlay update available:',
          remoteVersion,
          'Waiting until OBS outputs and overlay media/alerts are idle before refreshing.'
        );
      }
    } catch (error) {
      // A temporary network or Pages deployment issue must not interrupt the overlay.
      console.warn('[Victorian Gothic] Automatic update check failed:', error);
    }
  }

  // Reset the idle countdown immediately when OBS reports that an output is starting.
  [
    'obsStreamingStarting', 'obsStreamingStarted', 'obsStreamingStopping',
    'obsRecordingStarting', 'obsRecordingStarted', 'obsRecordingPaused',
    'obsRecordingUnpaused', 'obsRecordingStopping',
    'obsReplaybufferStarting', 'obsReplaybufferStarted', 'obsReplaybufferStopping',
    'obsVirtualcamStarted'
  ].forEach(eventName => {
    window.addEventListener(eventName, () => { idleSince = 0; });
  });

  checkForOverlayUpdate();
  window.setInterval(checkForOverlayUpdate, CHECK_INTERVAL_MS);
  window.setInterval(reloadOnlyWhenObsIsSafe, SAFE_STATE_CHECK_INTERVAL_MS);
})();
