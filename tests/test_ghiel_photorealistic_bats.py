from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class StaticBrandTests(unittest.TestCase):
    def test_broadcast_does_not_load_bat_animation_script(self):
        html = (ROOT / "broadcast.html").read_text(encoding="utf-8")
        self.assertNotIn("ghiel-bats.js", html)
        self.assertNotIn("brand-intro-bats", html)
        self.assertNotIn("horror-bats", html)

    def test_top_brand_and_center_label_are_permanently_removed(self):
        html = (ROOT / "broadcast.html").read_text(encoding="utf-8")
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        panel = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        panel_js = (ROOT / "control-panel.js").read_text(encoding="utf-8")
        self.assertNotIn('class="brand"', html)
        self.assertNotIn('class="game-window-label"', html)
        self.assertNotIn('id="brand"', panel)
        self.assertNotIn('id="gameLabel"', panel)
        self.assertNotIn("settings.brand", app)
        self.assertNotIn("gameLabel", app)
        self.assertNotIn("'brand'", panel_js)
        self.assertNotIn("'gameLabel'", panel_js)

    def test_no_bat_flight_or_ghiel_intro_animation_is_active(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertIn(".horror-bats { display:none !important;", css)
        self.assertIn(".brand-intro,", css)
        self.assertIn(".brand-photo-bat", css)
        self.assertIn("animation:none !important", css)


if __name__ == "__main__":
    unittest.main()
