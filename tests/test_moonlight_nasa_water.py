import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]


class MoonlightNaturalRenderingTests(unittest.TestCase):
    def test_uses_nasa_lunar_color_and_elevation_maps(self):
        source = (ROOT / "app.js").read_text(encoding="utf-8")
        self.assertIn("lroc_color_2k.jpg", source)
        self.assertIn("ldem_3_8bit.jpg", source)
        self.assertIn("TextureLoader", source)
        self.assertIn("bumpMap=texture", source)

    def test_water_reflection_uses_broken_glints_without_additive_blending(self):
        source = (ROOT / "app.js").read_text(encoding="utf-8")
        self.assertIn("float broken=smoothstep(.68,.94,grain)", source)
        self.assertIn("float waveCoord=y*54.0+drift", source)
        self.assertIn("new THREE.PlaneGeometry(4.8,7.8,1,1)", source)
        start = source.index("// Broken, irregular water glints")
        end = source.index("// Arcane runes use real 3D torus geometry", start)
        self.assertNotIn("blending:THREE.AdditiveBlending", source[start:end])

    def test_css_fallback_has_no_hard_diagonal_light_beams(self):
        source = (ROOT / "styles.css").read_text(encoding="utf-8")
        start = source.index('.effect-layer[data-effect="moonlight"]::before')
        end = source.index('.effect-layer[data-effect="arcane-runes"]::before', start)
        moon_css = source[start:end]
        self.assertIn("radial-gradient", moon_css)
        self.assertNotIn("linear-gradient(118deg", moon_css)
        self.assertNotIn("linear-gradient(112deg", moon_css)


if __name__ == "__main__":
    unittest.main()
