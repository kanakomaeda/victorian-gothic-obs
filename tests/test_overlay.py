from html.parser import HTMLParser
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]

class OverlayParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.duplicate_ids = set()
        self.inline_event_handlers = []
        self.javascript_urls = []
        self.assets = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            element_id = attrs["id"]
            if element_id in self.ids:
                self.duplicate_ids.add(element_id)
            self.ids.add(element_id)
        for key, value in attrs.items():
            if key.lower().startswith("on"):
                self.inline_event_handlers.append((tag, key))
            if key.lower() in ("src", "href") and value.strip().lower().startswith("javascript:"):
                self.javascript_urls.append((tag, key))
        for key in ("src", "href"):
            value = attrs.get(key, "")
            if value and not value.startswith(("http://", "https://", "#", "data:")):
                self.assets.append(value.split("?")[0])

class OverlayFoundationTests(unittest.TestCase):
    def test_both_scene_documents_exist_and_are_transparent(self):
        for filename, scene in (("index.html", "gaming"), ("broadcast.html", "broadcast")):
            source = (ROOT / filename).read_text(encoding="utf-8")
            parser = OverlayParser()
            parser.feed(source)
            self.assertIn(f'data-scene="{scene}"', source)
            self.assertIn('id="overlay"', source)
            self.assertIn("./styles.css", parser.assets)
            self.assertIn("./app.js", parser.assets)

    def test_local_assets_exist(self):
        for filename in ("index.html", "broadcast.html"):
            parser = OverlayParser()
            parser.feed((ROOT / filename).read_text(encoding="utf-8"))
            for asset in parser.assets:
                self.assertTrue((ROOT / asset).is_file(), f"{filename} references missing asset: {asset}")

    def test_vampiric_theme_uses_deep_black_blood_wine_and_gothic_accents(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertIn("VAMPIRIC NIGHT THEME", css)
        self.assertIn("--ink: #050306", css)
        self.assertIn("--wine: #18040b", css)
        self.assertIn("--crimson: #8f102d", css)
        self.assertIn("vampiric-breaking-glow", css)
        self.assertIn("background: transparent", css)

    def test_overlay_canvas_is_1920_by_1080_and_transparent(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertRegex(css, r"\.overlay\s*\{[^}]*width:\s*1920px")
        self.assertRegex(css, r"\.overlay\s*\{[^}]*height:\s*1080px")
        self.assertRegex(css, r"html, body\s*\{[^}]*background:\s*transparent")
        self.assertRegex(css, r"\.camera-frame\s*\{[^}]*background:\s*transparent")
        self.assertIn(".overlay.has-stream-alert .stage", css)
        self.assertIn(".chat-panel[hidden]", css)
        self.assertIn(".overlay.chat-hidden .stage", css)

    def test_required_visual_components_exist(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        for element_id in ("breakingNews", "streamAlert", "streamAlertCopy", "youtubeChat", "facebookChat", "gameWindow", "cameraFrame", "ticker", "clock", "flashLayer"):
            self.assertIn(f'id="{element_id}"', html)

    def test_social_chat_and_image_flash_hooks_exist(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        self.assertIn('id="flashImage"', html)
        self.assertIn("ssnSession", app)
        self.assertIn("cameraHeight", app)
        self.assertIn("params.get('chat') === 'off'", app)
        self.assertIn("params.get('youtube') === 'off'", app)
        self.assertIn("params.get('facebook') === 'off'", app)
        self.assertIn("chat-hidden", app)
        self.assertIn("cameraWidth", app)
        self.assertIn("cameraColumn.hidden", app)
        self.assertIn("camera-hidden", app)
        self.assertIn("alertSeconds", app)
        self.assertIn("streamAlert", app)
        self.assertIn("has-stream-alert", app)
        self.assertIn("root.classList.remove('has-stream-alert')", app)
        self.assertIn("onlyfrom", app)
        self.assertIn("flashMinSeconds * 1000", app)
        self.assertIn("rangeMs + 1", app)
        self.assertIn("flashMinSeconds", app)
        self.assertIn("flashMaxSeconds", app)
        self.assertIn("flashEffects", app)
        self.assertIn("breakingSeconds", app)
        self.assertIn("tickerPixelsPerSecond", app)
        self.assertIn("ticker === 'off'", app)
        self.assertIn("params.get('status') === 'off'", app)
        self.assertIn(".status-panel[hidden]", (ROOT / "styles.css").read_text(encoding="utf-8"))
        self.assertIn(".ticker[hidden]", (ROOT / "styles.css").read_text(encoding="utf-8"))
        self.assertIn("tickerLabel", app)
        self.assertIn("gameLabel", app)
        self.assertIn("params.get('breakingSeconds') !== '0'", app)
        self.assertIn("Alt+Shift+F", app)
        self.assertIn("new Image()", app)
        self.assertIn("flashRequestId", app)
        self.assertIn("flashResetTimer", app)
        self.assertIn("Preload with a fresh Image instance", app)
        news = (ROOT / "news.js").read_text(encoding="utf-8")
        self.assertNotIn("IGN GAMING", news)
        self.assertNotIn("THE VERGE TECH", news)
        self.assertIn("forum.netmarble.com", news)
        self.assertIn("/vampir_gb/view/", news)
        self.assertIn("news.google.com/rss/search", news)
        self.assertIn("api.rss2json.com", news)
        self.assertIn("CLAN WAR", news)
        self.assertIn("SKIRMISH", news)
        self.assertIn("WORLD NEWS", news)
        self.assertIn("priority: 3", news)
        self.assertIn("priority: 2", news)
        self.assertIn("isOfficialGlobalArticle", news)
        self.assertIn("source.hostname === officialHost", news)
        self.assertIn("article.hostname === 'news.google.com'", news)
        self.assertIn("getPublisherUrl", news)
        self.assertIn("renderEmptyState", news)
        self.assertIn("forum.netmarble.com/vampir_gb/list/6", news)
        self.assertIn("refreshMinutes", news)
        self.assertIn("localStorage", news)
        self.assertIn("requestTimeoutMs = 12000", news)
        self.assertIn("controller.abort()", news)
        self.assertIn("if (refreshInProgress) return", news)
        self.assertIn("refreshInProgress = false", news)
        self.assertIn(".slice(0, 160)", news)
        self.assertIn("typeof item.title === 'string'", news)
        self.assertIn("victorian-gothic-vampir-global-news-v1", news)

    def test_scene_documents_do_not_expose_inline_script_execution_hooks(self):
        for filename in ("index.html", "broadcast.html"):
            parser = OverlayParser()
            parser.feed((ROOT / filename).read_text(encoding="utf-8"))
            self.assertFalse(parser.inline_event_handlers,
                             f"{filename} contains inline event handlers: {parser.inline_event_handlers}")
            self.assertFalse(parser.javascript_urls,
                             f"{filename} contains javascript: URLs: {parser.javascript_urls}")

    def test_scene_documents_do_not_duplicate_dom_ids(self):
        for filename in ("index.html", "broadcast.html"):
            parser = OverlayParser()
            parser.feed((ROOT / filename).read_text(encoding="utf-8"))
            self.assertFalse(parser.duplicate_ids,
                             f"{filename} contains duplicate DOM ids: {sorted(parser.duplicate_ids)}")

    def test_gaming_and_broadcast_scenes_keep_matching_dom_ids(self):
        scene_ids = {}
        for filename in ("index.html", "broadcast.html"):
            parser = OverlayParser()
            parser.feed((ROOT / filename).read_text(encoding="utf-8"))
            scene_ids[filename] = parser.ids
        self.assertEqual(scene_ids["index.html"], scene_ids["broadcast.html"],
                         "Gaming and Broadcast documents should expose the same script/UI targets")

    def test_app_dom_id_references_exist_in_both_scenes(self):
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        referenced_ids = set(re.findall(r"getElementById\(['\"]([^'\"]+)['\"]\)", app))
        self.assertTrue(referenced_ids)
        for filename in ("index.html", "broadcast.html"):
            parser = OverlayParser()
            parser.feed((ROOT / filename).read_text(encoding="utf-8"))
            missing = referenced_ids - parser.ids
            self.assertFalse(missing, f"{filename} is missing app.js targets: {sorted(missing)}")


    def test_github_actions_are_sha_pinned_and_read_only(self):
        workflow = (ROOT / ".github/workflows/overlay-checks.yml").read_text(encoding="utf-8")
        self.assertIn("actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1", workflow)
        self.assertIn("actions/setup-python@6d4fd22b20465ccc0f7354476588e8df7c9ca0e0 # v7.1.0", workflow)
        self.assertIn("permissions:\n  contents: read", workflow)
        self.assertIn("persist-credentials: false", workflow)

    def test_no_installer_or_launcher_in_repository_source(self):
        forbidden = ("electron", "electron-builder", "nsis", "installer.exe")
        for filename in ("index.html", "broadcast.html", "app.js", "news.js", "styles.css"):
            source = (ROOT / filename).read_text(encoding="utf-8").lower()
            for term in forbidden:
                self.assertNotIn(term, source)

    def test_user_supplied_text_is_rendered_without_html_injection(self):
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        self.assertNotIn("innerHTML", app)
        self.assertNotIn("insertAdjacentHTML", app)
        for selector in ("streamAlertCopy", "breakingCopy", "tickerTrack"):
            self.assertIn(f"getElementById('{selector}')", app)
        self.assertIn(".textContent = alertText.slice(0, 180)", app)
        self.assertIn(".textContent = headline.slice(0, 180)", app)
        self.assertIn("setTickerLine(ticker.slice(0, 500))", app)
        self.assertIn("tickerTrack.replaceChildren()", app)
        self.assertIn("segment.textContent = value", app)

    def test_social_stream_session_is_validated_and_query_encoded(self):
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        self.assertIn("/^[a-zA-Z0-9_-]{3,128}$/.test(session)", app)
        self.assertIn("url.searchParams.set('session', session)", app)
        self.assertIn("url.searchParams.set('password', password)", app)
        self.assertIn("url.searchParams.set('onlyfrom', platform)", app)

    def test_layout_visibility_combinations_have_explicit_css_rules(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        required_rules = (
            ".overlay.camera-hidden .stage",
            ".overlay.chat-hidden.camera-hidden .stage",
            ".overlay[data-scene=\"broadcast\"].chat-hidden .stage",
            ".overlay[data-scene=\"broadcast\"].chat-hidden.camera-hidden .stage",
            ".overlay.youtube-chat-hidden .social-column",
            ".overlay.facebook-chat-hidden .social-column",
            ".camera-column[hidden]",
            ".chat-panel[hidden]",
            ".status-panel[hidden]",
            ".ticker[hidden]",
        )
        for rule in required_rules:
            self.assertIn(rule, css, f"Missing layout visibility rule: {rule}")

    def test_readme_documents_breaking_news_trigger_correctly(self):
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        self.assertIn("breaking=1&headline=YOUR%20HEADLINE", readme)
        self.assertIn("`headline` alone does not trigger it", readme)

    def test_readme_warns_about_password_in_browser_source_url(self):
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        self.assertIn("Treat the complete URL containing `ssnPassword` as sensitive", readme)
        self.assertIn("visible in OBS Browser Source properties", readme)

    def test_rss_headlines_decode_common_entities_as_plain_text(self):
        news = (ROOT / "news.js").read_text(encoding="utf-8")
        self.assertIn("const decodeEntities = value =>", news)
        self.assertIn("String.fromCodePoint(codePoint)", news)
        self.assertIn("amp: '&', lt: '<', gt: '>'", news)
        self.assertIn("decodeEntities(String(value || '')", news)
        self.assertIn("link.textContent = '[' + item.category", news)
        self.assertIn("segment.append(link)", news)

    def test_rss_refresh_preserves_cached_items_for_a_failed_feed(self):
        news = (ROOT / "news.js").read_text(encoding="utf-8")
        self.assertIn("const results = await Promise.allSettled(feeds.map(fetchFeed));", news)
        self.assertIn("results.flatMap((result, index) =>", news)
        self.assertIn("cached.filter(item => item.category === feeds[index].category)", news)
        self.assertIn("if (fresh.length)", news)

    def test_ticker_uses_duplicate_segments_for_seamless_loop(self):
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        news = (ROOT / "news.js").read_text(encoding="utf-8")
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertIn("for (let index = 0; index < 2; index += 1)", app)
        self.assertIn("ticker.append(segment)", news)
        self.assertIn("translateX(-50%)", css)
        self.assertIn(".ticker-track span", css)

    def test_broadcast_brand_ticker_readability_and_elapsed_timer(self):
        html = (ROOT / "broadcast.html").read_text(encoding="utf-8")
        gaming_html = (ROOT / "index.html").read_text(encoding="utf-8")
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertIn('<span class="brand">GHIEL</span>', html)
        self.assertIn('<span>VAMPIR</span>', html)
        self.assertNotIn("EST. IN SHADOW", html)
        self.assertIn('<span class="camera-label">LIVE FROM SAPPHIRE 1</span>', html)
        self.assertIn('<span class="brand">GHIEL</span>', gaming_html)
        self.assertIn('<span>VAMPIR</span>', gaming_html)
        self.assertNotIn("EST. IN SHADOW", gaming_html)
        self.assertIn("const streamStartedAt = Date.now()", app)
        self.assertIn("Date.now() - streamStartedAt", app)
        self.assertIn("tickerPixelsPerSecond', 60, 10, 120", app)
        self.assertIn("font-size: 30px", css)
        self.assertIn("font-size: 20px", css)
        self.assertNotIn("THE BROADCAST SALON", html)
        self.assertNotIn("content: '✥'", css)
        self.assertNotIn("data-center-label", css)
        self.assertIn("height: 58px", css)
        self.assertIn("animation: ticker-scroll 3600s linear infinite", css)

    def test_camera_caption_is_clipped_inside_resizable_frame(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        camera_label = re.search(r"\.camera-label\s*\{([^}]*)\}", css)
        self.assertIsNotNone(camera_label)
        for declaration in ("width: calc(100% - 16px)", "max-width:", "overflow: hidden", "text-overflow: ellipsis", "white-space: nowrap"):
            self.assertIn(declaration, camera_label.group(1))


    def test_breaking_news_and_live_alert_have_a_bounded_non_overlapping_stack(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")

        def declarations(selector):
            match = re.search(re.escape(selector) + r"\s*\{([^}]*)\}", css)
            self.assertIsNotNone(match, f"Missing CSS rule: {selector}")
            return match.group(1)

        breaking = declarations(".breaking-news")
        alert = declarations(".stream-alert")
        alert_stage = declarations(".overlay.has-stream-alert .stage")
        breaking_top = int(re.search(r"top:\s*(\d+)px", breaking).group(1))
        breaking_height = int(re.search(r"height:\s*(\d+)px", breaking).group(1))
        alert_top = int(re.search(r"top:\s*(\d+)px", alert).group(1))
        alert_height = int(re.search(r"height:\s*(\d+)px", alert).group(1))
        stage_top = int(re.search(r"top:\s*(\d+)px", alert_stage).group(1))

        self.assertLessEqual(breaking_top + breaking_height, alert_top)
        self.assertLess(alert_top + alert_height, stage_top)
        self.assertIn("max-height: 66px", alert)
        self.assertIn("overflow: hidden", alert)

        alert_copy = declarations(".stream-alert-copy")
        self.assertIn("-webkit-line-clamp: 2", alert_copy)
        self.assertIn("overflow: hidden", alert_copy)


    def test_chat_panels_have_high_contrast_headers_and_contained_embeds(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")

        def declarations(selector):
            match = re.search(re.escape(selector) + r"\s*\{([^}]*)\}", css)
            self.assertIsNotNone(match, f"Missing CSS rule: {selector}")
            return match.group(1)

        header = declarations(".chat-panel h2")
        for declaration in ("flex: 0 0 48px", "min-height: 48px", "background:", "color: #eee5e7", "font-size: 13px", "text-shadow:"):
            self.assertIn(declaration, header)
        inner = declarations(".panel-inner")
        for declaration in ("min-width: 0", "min-height: 0", "overflow: hidden", "background:"):
            self.assertIn(declaration, inner)
        iframe = declarations(".chat-embed iframe")
        self.assertIn("width: 100%", iframe)
        self.assertIn("height: 100%", iframe)
        self.assertIn("border: 0", iframe)
        self.assertIn("minmax(0, 1fr)", declarations(".stage"))


    def test_scene_columns_and_camera_stack_cannot_force_grid_overflow(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")

        def declarations(selector):
            match = re.search(re.escape(selector) + r"\s*\{([^}]*)\}", css)
            self.assertIsNotNone(match, f"Missing CSS rule: {selector}")
            return match.group(1)

        stage = declarations(".stage")
        self.assertIn("minmax(0, var(--chat-width))", stage)
        self.assertIn("minmax(0, 1fr)", stage)
        camera_column = declarations(".camera-column")
        self.assertIn("min-width: 0", camera_column)
        self.assertIn("min-height: 0", camera_column)
        camera_frame = declarations(".camera-frame")
        self.assertIn("flex: 0 0 var(--camera-height)", camera_frame)
        self.assertIn("min-width: 0", camera_frame)
        status = declarations(".status-panel")
        self.assertIn("flex: 0 0 48px", status)
        self.assertIn("overflow: hidden", status)
        for selector in (".overlay.camera-hidden .stage", ".overlay.chat-hidden .stage", '.overlay[data-scene="broadcast"].chat-hidden .stage'):
            self.assertIn("minmax(0,", declarations(selector))

    def test_stylesheet_braces_are_balanced_and_remote_fonts_are_not_imported(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertEqual(css.count("{"), css.count("}"), "CSS block braces must balance")
        self.assertNotRegex(css, r"@import\s+url\(['\"]?https?://")

    def test_reduced_motion_preference_disables_motion_and_flashing(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertIn("@media (prefers-reduced-motion: reduce)", css)
        self.assertIn("animation: none !important", css)
        self.assertIn("transition: none !important", css)
        self.assertIn(".ticker-track {", css)
        self.assertIn("animation: none !important;", css)
        self.assertIn(".ticker-track span:not(:first-child) { display: none; }", css)
        reduced_motion = css[css.rfind("@media (prefers-reduced-motion: reduce)"):]
        self.assertIn(".breaking-news.is-visible", reduced_motion)
        self.assertIn("opacity: 1", re.search(r"\.breaking-news\.is-visible\s*\{([^}]*)\}", reduced_motion).group(1))
        self.assertIn(".stream-alert.is-visible", reduced_motion)
        flash_rule = re.search(r"\.flash-layer\.is-active\s*\{([^}]*)\}", reduced_motion)
        self.assertIsNotNone(flash_rule)
        self.assertIn("animation: none !important", flash_rule.group(1))
        self.assertIn("opacity: 0 !important", flash_rule.group(1))
        self.assertIn("visibility: hidden !important", flash_rule.group(1))
        self.assertNotIn("animation: image-fade 2.8s", reduced_motion)

    def test_reduced_motion_keeps_ticker_text_static_and_readable(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        reduced_motion = css[css.rfind("@media (prefers-reduced-motion: reduce)"):]
        track = re.search(r"\.ticker-track\s*\{([^}]*)\}", reduced_motion)
        self.assertIsNotNone(track)
        self.assertIn("width: 100%", track.group(1))
        self.assertIn("animation: none !important", track.group(1))
        first_segment = re.search(r"\.ticker-track span:first-child\s*\{([^}]*)\}", reduced_motion)
        self.assertIsNotNone(first_segment)
        self.assertIn("text-overflow: ellipsis", first_segment.group(1))
        self.assertIn("overflow: hidden", first_segment.group(1))
        self.assertRegex(reduced_motion, r"\.ticker-track span:not\(:first-child\)\s*\{\s*display:\s*none")

    def test_camera_caption_parameter_is_trimmed_and_bounded(self):
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        self.assertIn("if (cameraLabel && cameraLabel.trim())", app)
        self.assertIn("cameraLabel.trim().slice(0, 48)", app)


    def test_alerts_use_a_reserved_band_without_covering_scene_or_each_other(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")

        def declarations(selector):
            match = re.search(re.escape(selector) + r"\s*\{([^}]*)\}", css)
            self.assertIsNotNone(match, f"Missing CSS rule: {selector}")
            return match.group(1)

        breaking = declarations(".breaking-news")
        self.assertIn("top: 78px", breaking)
        self.assertIn("height: 44px", breaking)

        alert = declarations(".stream-alert")
        self.assertIn("top: 140px", alert)
        self.assertIn("height: 66px", alert)
        self.assertIn("overflow: hidden", alert)

        base_stage = declarations(".stage")
        self.assertIn("inset: 150px 68px 130px", base_stage)
        reserved_stage = declarations(".overlay.has-stream-alert .stage")
        self.assertIn("top: 225px", reserved_stage)


    def test_youtube_stats_and_japanese_alert_markup_and_runtime_hooks_exist(self):
        for filename in ("index.html", "broadcast.html"):
            source = (ROOT / filename).read_text(encoding="utf-8")
            for element_id in (
                "youtubeStats", "youtubeSubscriberCount", "youtubeLikeCount",
                "youtubeEventAlert", "youtubeEventKicker", "youtubeEventName", "youtubeEventThanks"
            ):
                self.assertIn(f'id="{element_id}"', source)

        app = (ROOT / "app.js").read_text(encoding="utf-8")
        for feature in (
            "subscriber_update", "likes_update", "new_follower",
            "dataReceived.overlayNinja", "https://socialstream.ninja",
            "SpeechSynthesisUtterance", "ja-JP", "チャンネル登録ありがとうございます！",
            "いいねをありがとうございます！", "seenSubscriberEvents"
        ):
            self.assertIn(feature, app)
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertIn(".youtube-stats", css)
        self.assertIn(".youtube-event-alert", css)
        self.assertEqual(css.count("{"), css.count("}"), "Overlay CSS block braces must balance")

    def test_overlay_effect_presets_are_available_and_safely_configured(self):
        for filename in ("index.html", "broadcast.html"):
            source = (ROOT / filename).read_text(encoding="utf-8")
            self.assertIn('id="effectLayer"', source)

        app = (ROOT / "app.js").read_text(encoding="utf-8")
        for effect in ("none", "mist", "embers", "blood-rain", "moonlight",
                       "arcane-runes", "lightning", "glitch", "snow", "cinematic"):
            self.assertIn(f"'{effect}'", app)
        self.assertIn("boundedEffectNumber", app)
        self.assertIn("effectLayer.dataset.effect", app)

        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        for selector in (
            '.effect-layer[data-effect="mist"]',
            '.effect-layer[data-effect="embers"]',
            '.effect-layer[data-effect="blood-rain"]',
            '.effect-layer[data-effect="moonlight"]',
            '.effect-layer[data-effect="arcane-runes"]',
            '.effect-layer[data-effect="lightning"]',
            '.effect-layer[data-effect="glitch"]',
            '.effect-layer[data-effect="snow"]',
            '.effect-layer[data-effect="cinematic"]',
        ):
            self.assertIn(selector, css)
        self.assertIn("@media (prefers-reduced-motion:reduce)", css)
        self.assertEqual(css.count("{"), css.count("}"), "Overlay CSS block braces must balance")

    def test_bundled_control_panel_has_local_assets_and_customization_controls(self):
        panel = ROOT / "control-panel.html"
        self.assertTrue(panel.is_file())
        parser = OverlayParser()
        source = panel.read_text(encoding="utf-8")
        parser.feed(source)
        for asset in parser.assets:
            self.assertTrue((ROOT / asset).is_file(), f"Control panel references missing asset: {asset}")
        self.assertIn("./control-panel.css", parser.assets)
        self.assertIn("./control-panel.js", parser.assets)

        for control in (
            'name="scene"', 'name="brand"', 'name="cameraVisible"',
            'name="youtubeVisible"', 'name="facebookVisible"',
            'name="tickerMode"', 'name="tickerPixelsPerSecond"',
            'name="breakingEnabled"', 'name="alertEnabled"',
            'name="ssnSession"', 'name="ssnPassword"',
            'name="flashesEnabled"', 'name="youtubeStatsEnabled"',
            'name="subscriberAlertsEnabled"', 'name="likeAlertsEnabled"',
            'name="japaneseVoiceEnabled"', 'name="youtubeAlertSeconds"',
            'id="testSubscriberAlertButton"', 'id="testLikeAlertButton"',
            'name="overlayEffect"', 'name="effectIntensity"',
            'name="effectSpeed"', 'name="effectOpacity"', 'id="overlayPreview"',
            'id="copyUrlButton"', 'id="exportButton"', 'id="importFile"'
        ):
            self.assertIn(control, source)

        script = (ROOT / "control-panel.js").read_text(encoding="utf-8")
        self.assertIn("new URL(file,window.location.href)", script)
        self.assertIn("if (!field) { config[name] = defaults[name]; return; }", script)
        self.assertIn("form.addEventListener('input',schedulePreviewUpdate)", script)
        self.assertIn("form.addEventListener('change',schedulePreviewUpdate)", script)
        self.assertIn("window.setTimeout(() =>", script)
        self.assertIn("refreshPreview(false)", script)
        self.assertIn("if (url !== lastPreviewUrl)", script)
        self.assertIn("p.set('tickerPixelsPerSecond'", script)
        self.assertIn("add(p,'ssnPassword'", script)
        self.assertIn("victorianGothicTestAlert", script)
        self.assertIn("youtubeStatsEnabled", script)
        self.assertIn("japaneseVoiceEnabled", script)
        self.assertIn("p.set('effect',config.overlayEffect)", script)
        self.assertIn("effectIntensity", script)
        self.assertIn("effectSpeed", script)
        self.assertIn("effectOpacity", script)
        self.assertIn("JSON.stringify(readConfig()", script)
        self.assertNotIn(".innerHTML", script)
        self.assertNotRegex(script, r"\beval\s*\(")
        css = (ROOT / "control-panel.css").read_text(encoding="utf-8")
        self.assertEqual(css.count("{"), css.count("}"), "Control panel CSS block braces must balance")

    def test_multiple_scheduled_event_messages_and_overlay(self):
        control = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        config = (ROOT / "control-panel.js").read_text(encoding="utf-8")
        overlay_css = (ROOT / "styles.css").read_text(encoding="utf-8")
        panel_css = (ROOT / "control-panel.css").read_text(encoding="utf-8")
        self.assertIn("<h2>Scheduled Event Message</h2>", control)
        self.assertIn('name="scheduledEventsEnabled"', control)
        self.assertIn('id="addScheduledEventButton"', control)
        self.assertIn('id="scheduledEventsList"', control)
        self.assertIn('id="scheduledEventTemplate"', control)
        self.assertIn("scheduledEvents", config)
        self.assertIn("JSON.stringify(scheduledEvents)", config)
        self.assertIn("scheduledEvents.forEach", app)
        self.assertIn("180000", app)
        self.assertIn("AudioContext", app)
        for filename in ("index.html", "broadcast.html"):
            html = (ROOT / filename).read_text(encoding="utf-8")
            self.assertIn('id="scheduledHorrorAlert"', html)
            self.assertIn('id="scheduledHorrorCopy"', html)
            self.assertIn('class="horror-bats"', html)
        self.assertIn("horror-bat-flight", overlay_css)
        self.assertIn("horror-screen-flash", overlay_css)
        self.assertIn(".scheduled-events-list", panel_css)
        self.assertNotIn("scheduledHorrorTime", config)

if __name__ == "__main__":
    unittest.main(verbosity=2)
