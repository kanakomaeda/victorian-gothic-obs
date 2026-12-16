from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]

class YouTubeAIAutoResponseTests(unittest.TestCase):
    def test_control_panel_exposes_opt_in_controls_and_default_reply(self):
        html = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        for element_id in ("ytAutoResponseEnabled", "ytGoogleClientId", "ytAutoResponseText",
                           "ytAutoResponseCooldown", "ytConnectButton", "ytStartButton",
                           "ytStopButton", "ytAutoResponseStatus"):
            self.assertIn(f'id="{element_id}"', html)
        self.assertIn('(hmmm😖)', html)
        self.assertIn('youtube-auto-response.js?v=20261216-ai-personal-info-v1', html)

    def test_browser_code_uses_google_oauth_and_youtube_live_chat_api(self):
        source = (ROOT / "youtube-auto-response.js").read_text(encoding="utf-8")
        self.assertIn("youtube.force-ssl", source)
        self.assertIn("liveBroadcasts?part=snippet%2Cstatus&mine=true&broadcastStatus=active", source)
        self.assertIn("liveChat/messages?part=snippet%2CauthorDetails%2Cid", source)
        self.assertIn("youtube-auto-response-classify", source)
        self.assertIn("liveChat/messages?part=snippet", source)
        self.assertIn("authorDetails.channelId", source)
        self.assertIn("viewerCooldowns", source)
        self.assertIn("seenMessageIds", source)
        self.assertNotIn("OPENAI_API_KEY", source)

    def test_edge_function_authenticates_admin_and_fails_closed(self):
        source = (ROOT / "supabase/functions/youtube-auto-response-classify/index.ts").read_text(encoding="utf-8")
        self.assertIn('ADMIN_EMAIL = "kanak0.ma3da@gmail.com"', source)
        self.assertIn('Deno.env.get("OPENAI_API_KEY")', source)
        self.assertIn('model: "gpt-4o-mini"', source)
        self.assertIn('type: "json_schema"', source)
        self.assertIn('When uncertain, return false.', source)
        self.assertIn('is_personal_information_question: false', source)
        self.assertNotIn('console.log(message)', source)

    def test_setup_and_runtime_constraints_are_documented(self):
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        unresolved = (ROOT / "docs/UNRESOLVED.md").read_text(encoding="utf-8")
        self.assertIn("OPENAI_API_KEY", readme)
        self.assertIn("Control Panel tab must remain open", readme)
        self.assertIn("Not deployed or runtime-verified", unresolved)

if __name__ == "__main__":
    unittest.main()
