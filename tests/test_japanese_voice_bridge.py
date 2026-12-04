from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class JapaneseVoiceBridgeTests(unittest.TestCase):
    def test_overlay_connects_to_authenticated_worker_websocket(self):
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        for marker in (
            "youtubeApiBase",
            "youtubeViewerToken",
            "youtubeBridgeEnabled",
            "new WebSocket(socketUrl)",
            "data.type !== 'test-alert'",
            "showYoutubeEventAlert('subscriber'",
            "showYoutubeEventAlert('like'",
        ):
            self.assertIn(marker, app)

    def test_control_panel_sends_test_alerts_without_saving_admin_token(self):
        panel = (ROOT / "control-panel.js").read_text(encoding="utf-8")
        html = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        for marker in ("youtubeWorkerUrl", "youtubeAdminToken", "youtubeViewerToken", "/api/test-alert"):
            self.assertIn(marker, panel)
        self.assertIn("saved.youtubeAdminToken=''", panel)
        self.assertIn("audioBridge','off'", panel)
        for element_id in ("youtubeWorkerUrl", "youtubeAdminToken", "youtubeViewerToken"):
            self.assertIn(f'id="{element_id}"', html)

    def test_worker_authenticates_and_broadcasts_test_alerts(self):
        worker = (ROOT / "cloudflare" / "worker.js").read_text(encoding="utf-8")
        for marker in (
            'url.pathname === "/api/test-alert"',
            "if (!authorized(request, env))",
            'kind !== "subscriber" && kind !== "like"',
            'this.broadcast({ type: "test-alert", kind })',
            "connectedClients",
            'url.pathname === "/ws"',
        ):
            self.assertIn(marker, worker)


if __name__ == "__main__":
    unittest.main(verbosity=2)
