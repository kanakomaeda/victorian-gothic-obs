from pathlib import Path
import json
import unittest

ROOT = Path(__file__).resolve().parents[1]


class AutomaticOverlayUpdateTests(unittest.TestCase):
    def test_broadcast_loads_the_update_checker(self):
        html = (ROOT / "broadcast.html").read_text(encoding="utf-8")
        self.assertIn('src="./update-check.js?v=20261206-safe-update-notice-v2"', html)

    def test_update_checker_never_reloads_the_obs_browser_source(self):
        source = (ROOT / "update-check.js").read_text(encoding="utf-8")
        self.assertIn("cache: 'no-store'", source)
        self.assertIn("CHECK_INTERVAL_MS = 60 * 1000", source)
        self.assertIn("window.fetch('./version.json?check=' + Date.now()", source)
        self.assertIn("announcedVersion === remoteVersion", source)
        self.assertIn("Overlay update available:", source)
        self.assertIn("when the stream is offline", source)
        self.assertNotIn("window.location.replace", source)
        self.assertNotIn("window.location.reload", source)
        self.assertNotIn("IDLE_BEFORE_RELOAD_MS", source)
        self.assertNotIn("overlayIsIdle", source)

    def test_version_marker_matches_checker_build(self):
        marker = json.loads((ROOT / "version.json").read_text(encoding="utf-8"))
        source = (ROOT / "update-check.js").read_text(encoding="utf-8")
        self.assertEqual(marker["version"], "20261206-safe-update-notice-v2")
        self.assertIn("BUILD_VERSION = '" + marker["version"] + "'", source)


if __name__ == "__main__":
    unittest.main()
