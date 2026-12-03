from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class YouTubeWorkerSourceTests(unittest.TestCase):
    def test_worker_exposes_expected_authenticated_routes_and_durable_object(self):
        worker = (ROOT / "cloudflare" / "worker.js").read_text(encoding="utf-8")
        for marker in (
            'export class StateStore extends DurableObject',
            'url.pathname === "/health"',
            'url.pathname === "/oauth/start"',
            'url.pathname === "/oauth/callback"',
            'url.pathname === "/api/status"',
            'url.pathname === "/api/disconnect"',
            'url.pathname === "/ws"',
            'env.VIEWER_TOKEN',
            'env.ADMIN_TOKEN',
            'youtube.readonly',
            'youtube.googleapis.com/youtube/v3/liveChat/messages',
            'YOUTUBE_QUOTA_EXCEEDED',
            'YOUTUBE_RATE_LIMITED',
            'Math.max(15000, Number(chatData.pollingIntervalMillis) || 5000)',
            '60 * 60 * 1000',
        ):
            self.assertIn(marker, worker)

    def test_direct_youtube_connection_remains_and_legacy_relay_is_absent(self):
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        panel = (ROOT / "control-panel.js").read_text(encoding="utf-8")
        html = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        for marker in ("youtubeApiBase", "youtubeViewerToken", "connectYoutubeApi", "new WebSocket"):
            self.assertIn(marker, app)
        for marker in ("youtubeWorkerUrl", "youtubeAdminToken", "youtubeViewerToken", "youtubeConnect"):
            self.assertIn(marker, panel)
            self.assertIn(marker, html)
        for source in (app, panel, html):
            self.assertNotIn("socialstream.ninja", source.lower())
            self.assertNotIn("ssnSession", source)
            self.assertNotIn("ssnPassword", source)
            self.assertNotIn("overlayNinja", source)


if __name__ == "__main__":
    unittest.main(verbosity=2)
