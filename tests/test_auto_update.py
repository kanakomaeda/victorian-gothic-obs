from pathlib import Path
import json
import unittest

ROOT = Path(__file__).resolve().parents[1]


class AutomaticOverlayUpdateTests(unittest.TestCase):
    def test_broadcast_loads_the_obs_aware_update_checker(self):
        html = (ROOT / "broadcast.html").read_text(encoding="utf-8")
        self.assertIn('src="./update-check.js?v=20261207-per-file-media-loop-v1"', html)

    def test_update_checker_requires_confirmed_stopped_obs_outputs(self):
        source = (ROOT / "update-check.js").read_text(encoding="utf-8")
        self.assertIn("cache: 'no-store'", source)
        self.assertIn("CHECK_INTERVAL_MS = 60 * 1000", source)
        self.assertIn("SAFE_STATE_CHECK_INTERVAL_MS = 5 * 1000", source)
        self.assertIn("IDLE_BEFORE_RELOAD_MS = 15 * 1000", source)
        self.assertIn("window.obsstudio", source)
        self.assertIn("obs.getStatus(finish)", source)
        self.assertIn("status.streaming === false", source)
        self.assertIn("status.recording === false", source)
        self.assertIn("status.replaybuffer === false", source)
        self.assertIn("status.virtualcam === false", source)
        self.assertIn("obsStreamingStarted", source)
        self.assertIn("!overlayIsIdle()", source)
        self.assertIn("window.location.replace(target.toString())", source)
        self.assertNotIn("window.location.reload", source)

    def test_version_marker_matches_checker_build(self):
        marker = json.loads((ROOT / "version.json").read_text(encoding="utf-8"))
        source = (ROOT / "update-check.js").read_text(encoding="utf-8")
        self.assertEqual(marker["version"], "20261207-per-file-media-loop-v1")
        self.assertIn("BUILD_VERSION = '" + marker["version"] + "'", source)


if __name__ == "__main__":
    unittest.main()
