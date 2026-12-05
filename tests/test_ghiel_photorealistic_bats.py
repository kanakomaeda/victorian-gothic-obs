from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class GhielPhotorealisticBatIntroTests(unittest.TestCase):
    def test_photographic_bat_asset_is_animated_gif(self):
        asset = ROOT / "assets" / "images" / "ghiel-bat-flight.gif"
        self.assertTrue(asset.exists())
        data = asset.read_bytes()
        self.assertTrue(data.startswith((b"GIF87a", b"GIF89a")))
        self.assertGreater(len(data), 1000)

    def test_both_scenes_load_bat_layer_before_overlay_runtime(self):
        for page in ("index.html", "broadcast.html"):
            html = (ROOT / page).read_text(encoding="utf-8")
            self.assertIn('src="./ghiel-bats.js?v=20261205-ghiel-smoke-seven-second-loop-v1"', html)
            self.assertLess(html.index("ghiel-bats.js"), html.index("./app.js"))

    def test_bat_layer_replaces_webgl_and_starts_with_smoke_intro(self):
        script = (ROOT / "ghiel-bats.js").read_text(encoding="utf-8")
        self.assertIn("oldCanvas.remove()", script)
        self.assertIn("ghiel-bat-flight.gif", script)
        self.assertIn("brand-intro-running", script)
        self.assertIn("new MutationObserver(syncIntro)", script)
        self.assertIn("brand-photo-bat", script)
        self.assertIn("3.85s", script)

    def test_ghiel_bats_have_a_continuous_loop_after_the_intro(self):
        script = (ROOT / "ghiel-bats.js").read_text(encoding="utf-8")
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertIn("brand-loop-running", script)
        self.assertIn("animation-play-state: running", script)
        self.assertIn("animation-iteration-count: infinite", script)
        self.assertIn("playBrandIntro(root, true, useGhielLogo)", app)
        self.assertIn("overlayRoot.classList.add('brand-reveal')", app)
        self.assertNotIn("element.animate(", app)
        self.assertIn("if (loop) overlayRoot.classList.add('brand-loop-running')", app)
        self.assertIn(".brand-loop-running .brand-intro-smoke {", css)
        self.assertIn("display:block !important;", css)
        self.assertIn("visibility:visible !important;", css)
        self.assertIn("animation:ghiel-smoke-atmosphere 7s ease-in-out infinite", css)
        self.assertIn("animation:ghiel-smoke-billow 7s cubic-bezier(.18,.62,.28,1) infinite", css)
        self.assertIn(".brand-loop-running .brand-intro-bats { opacity:1; animation:none; }", css)
        self.assertNotIn(".brand-loop-running .brand-intro-smoke {\n  display:none", css)
        self.assertIn("brand-loop-running .brand-photo-bat", script)
        self.assertIn("animation-duration: 7s", script)
        self.assertIn(".brand-loop-running .brand-logo,.brand-loop-running .brand-text", css)
        self.assertIn("animation:ghiel-brand-loop 7s", css)
        self.assertIn("@keyframes ghiel-brand-loop", css)
        self.assertIn("16%,100% { opacity:1; transform:scale(1);", css)
        self.assertIn(".brand-reveal .brand-logo,.brand-reveal .brand-text", css)
        self.assertIn("@keyframes ghiel-brand-zoom-in { 0%{opacity:0;transform:scale(.18)", css)
        self.assertNotIn("ghiel-brand-zoom-out", css)
        self.assertIn(".brand-intro-running .brand-logo,.brand-intro-running .brand-text { opacity:0 !important; visibility:hidden !important;", css)
        self.assertIn(".brand-reveal .brand-logo,.brand-reveal .brand-text { visibility:visible !important;", css)
        self.assertIn("}, 4500);", app)
        self.assertNotRegex(css, r"@media\(prefers-reduced-motion:reduce\)\s*\{[^}]*brand-intro-running")


if __name__ == "__main__":
    unittest.main()
