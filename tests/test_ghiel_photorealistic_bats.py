from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class StaticBrandTests(unittest.TestCase):
    def test_broadcast_does_not_load_bat_animation_script(self):
        html = (ROOT / "broadcast.html").read_text(encoding="utf-8")
        self.assertNotIn("ghiel-bats.js", html)
        self.assertNotIn("brand-intro-bats", html)
        self.assertNotIn("horror-bats", html)

    def test_ghiel_brand_is_static(self):
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertIn("GHIEL brand is intentionally static", app)
        self.assertIn("overlayRoot.classList.remove('brand-intro-running', 'brand-loop-running', 'brand-reveal')", app)
        self.assertIn(".brand-logo", css)
        self.assertIn("animation:none !important", css)
        self.assertIn("transform:none !important", css)
        self.assertNotIn("animation:ghiel-brand-loop", css)

    def test_no_bat_flight_or_ghiel_intro_animation_is_active(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertIn(".horror-bats { display:none !important;", css)
        self.assertIn(".brand-intro,", css)
        self.assertIn(".brand-photo-bat", css)
        self.assertIn("animation:none !important", css)


if __name__ == "__main__":
    unittest.main()
