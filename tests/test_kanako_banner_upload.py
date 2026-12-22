import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]


class KanakoBannerUploadTests(unittest.TestCase):
    def test_control_panel_exposes_upload_preview_and_restore(self):
        html = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        for element_id in (
            "kanakoBannerFile",
            "uploadKanakoBanner",
            "saveKanakoBanner",
            "restoreKanakoBannerDefault",
            "kanakoBannerImagePreview",
            "kanakoBannerUploadStatus",
        ):
            self.assertIn(f'id="{element_id}"', html)
        self.assertIn("image/png,image/jpeg,image/webp,image/gif", html)

    def test_upload_uses_existing_owner_protected_supabase_bucket(self):
        panel = (ROOT / "control-panel.js").read_text(encoding="utf-8")
        self.assertIn("client.storage.from('overlay-media').upload", panel)
        self.assertIn("upsert: false", panel)
        self.assertIn("Review the image, then click Save New Banner", panel)
        self.assertIn("function prepareKanakoBannerFile(file)", panel)
        self.assertIn("MAX_KANAKO_BANNER_BYTES = 10 * 1024 * 1024", panel)
        self.assertIn("kanakoBannerImageUrl = publicData.publicUrl", panel)
        self.assertIn("await saveCloudNow()", panel)
        upload_code = panel[panel.index("async function uploadKanakoBanner"):panel.index("async function restoreKanakoBannerDefault")]
        self.assertNotIn("githubToken", upload_code)

    def test_image_url_is_shared_with_overlay_and_realtime(self):
        panel = (ROOT / "control-panel.js").read_text(encoding="utf-8")
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        loader = (ROOT / "kanako-banner.js").read_text(encoding="utf-8")
        self.assertIn("data.kanakoBannerImageUrl = kanakoBannerImageUrl", panel)
        self.assertIn("p.set('kanakoBannerImage', d.kanakoBannerImageUrl)", panel)
        self.assertIn("imageUrl: settings.kanakoBannerImageUrl || ''", app)
        self.assertIn("window.victorianGothicSetKanakoBannerSettings = applySettings", loader)
        self.assertIn("validUploadedImageUrl(settings.imageUrl)", loader)
        self.assertIn("loadDefaultImage()", loader)


if __name__ == "__main__":
    unittest.main()
