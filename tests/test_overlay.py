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
    def test_broadcast_document_is_the_only_overlay_scene(self):
        source = (ROOT / "broadcast.html").read_text(encoding="utf-8")
        parser = OverlayParser()
        parser.feed(source)
        self.assertIn('data-scene="broadcast"', source)
        self.assertIn('id="overlay"', source)
        self.assertIn("./styles.css", parser.assets)
        self.assertIn("./app.js", parser.assets)
        root_page = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn("broadcast.html", root_page)
        self.assertNotIn('data-scene="gaming"', root_page)
        panel = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        self.assertIn("Active scene:", panel)
        self.assertNotIn('<option value="gaming">', panel)

    def test_local_assets_exist(self):
        parser = OverlayParser()
        parser.feed((ROOT / "broadcast.html").read_text(encoding="utf-8"))
        for asset in parser.assets:
            self.assertTrue((ROOT / asset).is_file(), f"broadcast.html references missing asset: {asset}")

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
        self.assertNotIn(".chat-panel", css)
        self.assertNotIn(".chat-hidden", css)
    def test_required_visual_components_exist(self):
        for filename in ("broadcast.html",):
            html = (ROOT / filename).read_text(encoding="utf-8")
            for element_id in ("breakingNews", "streamAlert", "streamAlertCopy", "gameWindow", "cameraFrame", "ticker", "clock", "flashLayer", "rotatingMessageDisplay", "rotatingMessageText"):
                self.assertIn(f'id="{element_id}"', html)
            for removed_id in ("chatPanel", "combinedChat"):
                self.assertNotIn(f'id="{removed_id}"', html)
    def test_three_editable_rotating_messages_are_wired_to_the_overlay(self):
        panel = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        panel_js = (ROOT / "control-panel.js").read_text(encoding="utf-8")
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        for message_id in ("message1", "message2", "message3"):
            self.assertIn(f'id="{message_id}"', panel)
            self.assertIn(f"'{message_id}'", panel_js)
        self.assertIn("['message1', 'message2', 'message3'].map(id => params.get(id))", app)
        self.assertIn("setRotatingMessages", app)
        self.assertIn("window.victorianGothicSetRotatingMessages", app)
        self.assertIn("}, 4000);", app)
        self.assertIn("window.setTimeout", app)
        self.assertIn("}, 1500);", app)
        self.assertIn("transition:opacity 1.5s ease,transform 1.5s ease;", css)
        self.assertIn(".rotating-message-display", css)
        self.assertIn("rotating-message-frame-glow", css)
        self.assertRegex(css, r"\.rotating-message-display\s*\{[^}]*top:\s*128px; right:\s*68px; left:\s*auto;")
        self.assertIn(".camera-column { padding-top: 156px; }", css)

    def test_kanako_banner_is_controlled_by_panel_and_overlay_url(self):
        panel = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        panel_js = (ROOT / "control-panel.js").read_text(encoding="utf-8")
        overlay = (ROOT / "broadcast.html").read_text(encoding="utf-8")
        loader = (ROOT / "kanako-banner.js").read_text(encoding="utf-8")
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        for element_id in ("kanakoBannerEnabled", "kanakoBannerPosition", "kanakoBannerWidth", "kanakoBannerHeight", "kanakoBannerBottom"):
            self.assertIn(f'id="{element_id}"', panel)
            self.assertIn("'" + element_id + "'", panel_js)
        self.assertIn("kanakoBannerEnabled:true", panel_js)
        self.assertIn("p.set('kanakoBanner', d.kanakoBannerEnabled ? '1' : '0')", panel_js)
        self.assertIn("p.set('kanakoBannerPosition'", panel_js)
        self.assertIn("p.set('kanakoBannerWidth'", panel_js)
        self.assertIn("p.set('kanakoBannerHeight'", panel_js)
        self.assertIn("p.set('kanakoBannerBottom'", panel_js)
        self.assertIn('id="kanakoBanner"', overlay)
        self.assertIn("params.get('kanakoBanner') !== '0'", loader)
        self.assertIn("bottom-center", loader)
        self.assertIn("bottom-left", loader)
        self.assertIn("bottom-right", loader)
        self.assertIn("--kanako-banner-width", css)
        self.assertIn("--kanako-banner-bottom", css)
        self.assertIn('.kanako-banner[data-position="bottom-center"]', css)
        self.assertIn("pointer-events: none", css)

    def test_social_chat_and_image_flash_hooks_exist(self):
        html = (ROOT / "broadcast.html").read_text(encoding="utf-8")
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        self.assertIn('id="flashImage"', html)
        self.assertIn("cameraHeight", app)
        self.assertIn("cameraWidth", app)
        self.assertIn("cameraColumn.hidden", app)
        self.assertIn("camera-hidden", app)
        self.assertIn("alertSeconds", app)
        self.assertIn("streamAlert", app)
        self.assertIn("has-stream-alert", app)
        self.assertIn("root.classList.remove('has-stream-alert')", app)
        self.assertNotIn("onlyfrom", app)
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
        self.assertIn("params.get('breakingSeconds') !== '0'", app)
        self.assertIn("Alt+Shift+F", app)
        self.assertIn("new Image()", app)
        self.assertIn("flashRequestId", app)
        self.assertIn("flashResetTimer", app)
        self.assertIn("Preload with a fresh Image instance", app)
        for filename in ("broadcast.html",):
            scene = (ROOT / filename).read_text(encoding="utf-8")
            self.assertNotIn("chatPanel", scene)
            self.assertNotIn("combinedChat", scene)
    def test_scene_documents_do_not_expose_inline_script_execution_hooks(self):
        for filename in ("broadcast.html",):
            parser = OverlayParser()
            parser.feed((ROOT / filename).read_text(encoding="utf-8"))
            self.assertFalse(parser.inline_event_handlers,
                             f"{filename} contains inline event handlers: {parser.inline_event_handlers}")
            self.assertFalse(parser.javascript_urls,
                             f"{filename} contains javascript: URLs: {parser.javascript_urls}")

    def test_scene_documents_do_not_duplicate_dom_ids(self):
        for filename in ("broadcast.html",):
            parser = OverlayParser()
            parser.feed((ROOT / filename).read_text(encoding="utf-8"))
            self.assertFalse(parser.duplicate_ids,
                             f"{filename} contains duplicate DOM ids: {sorted(parser.duplicate_ids)}")

    def test_app_dom_id_references_exist_in_broadcast_scene(self):
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        referenced_ids = set(re.findall(r"getElementById\(['\"]([^'\"]+)['\"]\)", app))
        self.assertTrue(referenced_ids)
        parser = OverlayParser()
        parser.feed((ROOT / "broadcast.html").read_text(encoding="utf-8"))
        missing = referenced_ids - parser.ids
        self.assertFalse(missing, f"broadcast.html is missing app.js targets: {sorted(missing)}")

    def test_github_actions_are_sha_pinned_and_read_only(self):
        workflow = (ROOT / ".github/workflows/overlay-checks.yml").read_text(encoding="utf-8")
        self.assertIn("actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1", workflow)
        self.assertIn("actions/setup-python@6d4fd22b20465ccc0f7354476588e8df7c9ca0e0 # v7.1.0", workflow)
        self.assertIn("permissions:\n  contents: read", workflow)
        self.assertIn("persist-credentials: false", workflow)

    def test_no_installer_or_launcher_in_repository_source(self):
        forbidden = ("electron", "electron-builder", "nsis", "installer.exe")
        for filename in ("broadcast.html", "app.js", "news.js", "styles.css"):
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
        self.assertIn("setTickerLine(ticker.slice(0, 1000))", app)
        self.assertIn("tickerTrack.replaceChildren()", app)
        self.assertIn("segment.textContent = value", app)

    def test_removed_youtube_worker_has_no_overlay_connection(self):
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        panel = (ROOT / "broadcast.html").read_text(encoding="utf-8")
        self.assertNotIn("youtubeApiBase", app)
        self.assertNotIn("youtubeViewerToken", app)
        self.assertNotIn("new WebSocket(socketUrl)", app)
        self.assertNotIn("audioBridge", app)
        self.assertNotIn("chatPanel", panel)
        self.assertNotIn("combinedChat", panel)
        self.assertNotIn("socialstream.ninja", app)
        self.assertNotIn("overlayNinja", app)
        self.assertNotIn("ssnSession", app)
    def test_layout_visibility_combinations_have_explicit_css_rules(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        required_rules = (
            ".overlay.camera-hidden .stage",
            ".camera-column[hidden]",
            ".status-panel[hidden]",
            ".ticker[hidden]",
        )
        for rule in required_rules:
            self.assertIn(rule, css, f"Missing layout visibility rule: {rule}")
        for removed_rule in (".chat-panel", ".chat-hidden", ".social-column", ".chat-embed"):
            self.assertNotIn(removed_rule, css)
    def test_readme_documents_breaking_news_trigger_correctly(self):
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        self.assertIn("breaking=1&headline=YOUR%20HEADLINE", readme)
        self.assertIn("headline parameter alone does not trigger it", readme)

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
        self.assertIn("padding-right: calc(60px + var(--ticker-window-width, 0px))", css)
        self.assertIn(".ticker-track span", css)

    def test_broadcast_brand_ticker_readability_and_elapsed_timer(self):
        html = (ROOT / "broadcast.html").read_text(encoding="utf-8")
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertNotIn('class="brand-logo"', html)
        self.assertIn('<span>VAMPIR</span>', html)
        self.assertNotIn("EST. IN SHADOW", html)
        self.assertIn('<span class="camera-label">LIVE FROM SAPPHIRE 1</span>', html)
        self.assertIn("const streamStartedAt = Date.now()", app)
        self.assertIn("Date.now() - streamStartedAt", app)
        panel = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        panel_js = (ROOT / "control-panel.js").read_text(encoding="utf-8")
        self.assertNotIn('id="brand"', panel)
        self.assertNotIn('id="gameLabel"', panel)
        self.assertNotIn("'brand'", panel_js)
        self.assertNotIn("'gameLabel'", panel_js)
        self.assertNotIn('class="brand"', html)
        self.assertNotIn('class="game-window-label"', html)
        self.assertNotIn("settings.brand || 'GHIEL'", app)
        self.assertNotIn("settings.gameLabel || 'THE MAIN ATTRACTION'", app)
        self.assertIn("tickerPixelsPerSecond', 60, 10, 120", app)
        self.assertIn("font-size: 30px", css)
        self.assertIn("font-size: 20px", css)
        self.assertNotIn("THE BROADCAST SALON", html)
        self.assertNotIn("content: '✥'", css)
        self.assertNotIn("data-center-label", css)
        self.assertIn("height: 58px", css)
        self.assertIn("animation: ticker-scroll var(--ticker-animation-duration, 3600s) linear infinite", css)
        self.assertIn("left: 100%", css)
        self.assertIn("translateX(-50%)", css)

    def test_ghiel_brand_and_bats_are_static_or_removed(self):
        html = (ROOT / "broadcast.html").read_text(encoding="utf-8")
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        self.assertNotIn("ghiel-bats.js", html)
        self.assertNotIn("brand-intro-bats", html)
        self.assertNotIn("horror-bats", html)
        self.assertIn("animation:none !important", css)
        self.assertIn(".horror-bats { display:none !important;", css)
        self.assertNotIn("animation:ghiel-brand-loop", css)
        self.assertNotIn("value=\"mist\"", (ROOT / "control-panel.html").read_text(encoding="utf-8"))

    def test_media_player_supports_uploaded_mp3_audio(self):
        panel = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        panel_js = (ROOT / "control-panel.js").read_text(encoding="utf-8")
        overlay = (ROOT / "broadcast.html").read_text(encoding="utf-8")
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertIn('id="audioFiles"', panel)
        self.assertIn('id="videoPlaylist"', panel)
        self.assertIn('id="audioPlaylist"', panel)
        self.assertIn("data.videoPlaylist = videoPlaylist.slice()", panel_js)
        self.assertIn("data.audioPlaylist = audioPlaylist.slice()", panel_js)
        self.assertIn("settings.activeMediaType === 'audio'", app)
        self.assertIn("const MAX_MEDIA_BYTES = 40 * 1024 * 1024", panel_js)
        self.assertIn('accept="audio/mpeg,.mp3"', panel)
        self.assertIn('id="chooseAudioFiles"', panel)
        self.assertIn('id="mediaPlayerAudio"', overlay)
        self.assertIn('Maximum file size: 40 MB per file.', panel)
        self.assertIn("file.size === 0", panel_js)
        self.assertIn("is empty (0 bytes)", panel_js)
        self.assertIn("failedMediaIds", app)
        self.assertIn("failActiveMediaItem", app)
        self.assertIn("NO PLAYABLE MEDIA", app)
        self.assertIn("mediaKind: isAudio ? 'audio' : 'video'", panel_js)
        self.assertIn("(isAudio ? 'audio/' : 'videos/')", panel_js)
        self.assertIn("currentItem.mediaKind === 'audio'", app)
        self.assertIn(".media-player audio", css)
        self.assertIn("player.muted = isPreviewMode", app)
        self.assertIn("player.loop = !isYoutube && item.loop === true", app)
        self.assertIn("if (item.loop === true) {", app)
        self.assertIn("mediaPlayerYouTubeFrame", overlay)
        self.assertIn("ensureYoutubePlayer", app)
        self.assertIn("if (currentItem.loop === true) return", app)
        self.assertIn("Loop: ON", panel_js)
        self.assertIn("Loop: OFF", panel_js)
        self.assertIn("function toggleMediaLoop(kind, index)", panel_js)
        self.assertIn("Use each file’s Loop control", panel)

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
        for filename in ("broadcast.html",):
            source = (ROOT / filename).read_text(encoding="utf-8")
            self.assertNotIn("chatPanel", source)
            self.assertNotIn("combinedChat", source)
            self.assertNotIn("YouTube Live Chat", source)
        panel = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        self.assertNotIn("YouTube AI Auto Response", panel)
        self.assertIn('id="vsBattleEnabled"', panel)
        self.assertIn('id="vsBattleShowNow"', panel)
        self.assertIn('id="vsBattleHideNow"', panel)
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        for selector in (".chat-panel", ".chat-embed", ".social-column", ".platform-mark"):
            self.assertNotIn(selector, css)

    def test_vs_battle_announcement_has_original_art_asset_and_manual_controls(self):
        panel = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        overlay = (ROOT / "broadcast.html").read_text(encoding="utf-8")
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertIn('id="vsBattleEnabled"', panel)
        self.assertIn('id="vsBattleLeftText"', panel)
        self.assertIn('id="vsBattleRightText"', panel)
        self.assertIn('id="vsBattleShowNow"', panel)
        self.assertIn('id="vsBattleHideNow"', panel)
        self.assertIn('id="vsBattleAnnouncement"', overlay)
        self.assertIn("victorianGothicSetVsBattleSettings", app)
        self.assertIn("vs-battle-background.webp", css)
        self.assertTrue((ROOT / "assets/images/vs-battle-background.webp").is_file())

    def test_scene_columns_and_camera_stack_cannot_force_grid_overflow(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")

        def declarations(selector):
            match = re.search(re.escape(selector) + r"\s*\{([^}]*)\}", css)
            self.assertIsNotNone(match, f"Missing CSS rule: {selector}")
            return match.group(1)

        stage = declarations(".stage")
        self.assertIn("minmax(0, 1fr)", stage)
        self.assertIn("minmax(0, var(--camera-width))", stage)
        camera_column = declarations(".camera-column")
        self.assertIn("min-width: 0", camera_column)
        self.assertIn("min-height: 0", camera_column)
        camera_frame = declarations(".camera-frame")
        self.assertIn("flex: 0 0 var(--camera-height)", camera_frame)
        self.assertIn("min-width: 0", camera_frame)
        status = declarations(".status-panel")
        self.assertIn("flex: 0 0 48px", status)
        self.assertIn("overflow: hidden", status)
        self.assertNotIn("--chat-width", css)
        self.assertNotIn("chatWidth", css)
    def test_kanako_banner_is_loaded_and_positioned_bottom_center(self):
        html = (ROOT / "broadcast.html").read_text(encoding="utf-8")
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        loader = (ROOT / "kanako-banner.js").read_text(encoding="utf-8")
        self.assertIn('id="kanakoBanner"', html)
        self.assertIn("./kanako-banner.js", html)
        self.assertIn("kanako-crimson-moon-banner.webp.b64", loader)
        self.assertTrue((ROOT / "assets/images/kanako-crimson-moon-banner.webp.b64").is_file())
        encoded_asset = (ROOT / "assets/images/kanako-crimson-moon-banner.webp.b64").read_text(encoding="utf-8").strip()
        self.assertTrue(encoded_asset.startswith("UklGR"))
        self.assertTrue(encoded_asset.endswith("=="))
        self.assertIn("data:image/webp;base64,", loader)
        self.assertIn("bottom: var(--kanako-banner-bottom, 118px)", css)
        self.assertIn('.kanako-banner[data-position="bottom-center"] { left: 50%', css)
        self.assertIn("width: min(var(--kanako-banner-width, 540px), calc(100vw - 80px))", css)
        self.assertIn("height: var(--kanako-banner-height, 220px)", css)
        self.assertIn("max-height: none", css)
        self.assertIn("pointer-events: none", css)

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
        self.assertIn("animation: ticker-scroll var(--ticker-animation-duration, 3600s) linear infinite !important;", css)
        self.assertIn(".ticker-track span:not(:first-child) { display: block !important; }", css)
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

    def test_reduced_motion_keeps_gazette_marquee_active_and_readable(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        reduced_motion = css[css.rfind("@media (prefers-reduced-motion: reduce)"):]
        track = re.search(r"\.ticker-track\s*\{([^}]*)\}", reduced_motion)
        self.assertIsNotNone(track)
        self.assertIn("width: max-content !important", track.group(1))
        self.assertIn("left: 100% !important", track.group(1))
        self.assertIn("animation: ticker-scroll", track.group(1))
        first_segment = re.search(r"\.ticker-track span:first-child\s*\{([^}]*)\}", reduced_motion)
        self.assertIsNotNone(first_segment)
        self.assertIn("overflow: visible", first_segment.group(1))
        self.assertRegex(reduced_motion, r"\.ticker-track span:not\(:first-child\)\s*\{\s*display:\s*block !important")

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

        # The later cascade override must also keep the banner raised above rotating messages.
        self.assertIn(".breaking-news { top: 78px; }", css)
        self.assertIn(".top-ornament { top: 8px; width: 1500px; min-height: 96px; gap: 22px; }", css)

        alert = declarations(".stream-alert")
        self.assertIn("top: 140px", alert)
        self.assertIn("height: 66px", alert)
        self.assertIn("overflow: hidden", alert)

        base_stage = declarations(".stage")
        self.assertIn("inset: 150px 68px 130px", base_stage)
        reserved_stage = declarations(".overlay.has-stream-alert .stage")
        self.assertIn("top: 225px", reserved_stage)


    def test_youtube_event_source_and_japanese_voice_are_removed(self):
        for filename in ("broadcast.html",):
            source = (ROOT / filename).read_text(encoding="utf-8")
            self.assertNotIn('id="youtubeEventAlert"', source)

        app = (ROOT / "app.js").read_text(encoding="utf-8")
        for marker in ("youtubeApiBase", "youtubeViewerToken", "victorianGothicTestAlert",
                       "SpeechSynthesisUtterance", "ja-JP", "voiceTest",
                       "targetScene", "speechSynthesis", "handleJapaneseVoiceTest"):
            self.assertNotIn(marker, app)

        panel = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        panel_js = (ROOT / "control-panel.js").read_text(encoding="utf-8")
        for marker in ('id="japaneseVoice"', 'id="voiceTestText"', 'id="testJapaneseVoice"',
                       "Japanese Voice", "Japanese voice"):
            self.assertNotIn(marker, panel)
            self.assertNotIn(marker, panel_js)
        for marker in ("speakJapaneseVoiceTest", "SpeechSynthesisUtterance",
                       "speechSynthesis", "voiceTest", "ja-JP", "Desktop Audio"):
            self.assertNotIn(marker, panel_js)
        self.assertNotIn("voiceTest: command", panel_js)
        self.assertNotIn("/api/test-alert", panel_js)

        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertNotIn(".youtube-event-alert", css)
        self.assertEqual(css.count("{"), css.count("}"), "Overlay CSS block braces must balance")

    def test_overlay_effect_presets_are_available_and_safely_configured(self):
        for filename in ("broadcast.html",):
            source = (ROOT / filename).read_text(encoding="utf-8")
            self.assertIn('id="effectLayer"', source)

        app = (ROOT / "app.js").read_text(encoding="utf-8")
        for effect in ("none", "embers", "blood-rain", "moonlight",
                       "arcane-runes", "lightning", "glitch", "snow", "cinematic"):
            self.assertIn(f"'{effect}'", app)
        self.assertIn("boundedEffectNumber", app)
        self.assertIn("effectLayer.dataset.effect", app)

        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        for selector in (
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

    def test_multiple_scheduled_event_messages_and_overlay(self):
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        overlay_css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertIn("scheduledEvents", app)
        panel_js = (ROOT / "control-panel.js").read_text(encoding="utf-8")
        panel_html = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        self.assertIn("id=\"scheduledTime\"", panel_html)
        self.assertIn("id=\"scheduledMessage\"", panel_html)
        self.assertIn("id=\"addScheduledEvent\"", panel_html)
        self.assertNotIn("scheduledRepeatInterval", panel_html + panel_js)
        self.assertIn("repeatInterval", panel_js)  # Legacy saved repeat values are stripped during restore.
        self.assertIn("JSON.stringify(d.scheduledEvents)", panel_js)
        self.assertNotIn("nextIndex = Math.floor", app)
        self.assertIn("const target = anchor", app)
        self.assertIn("180000", app)
        self.assertIn("AudioContext", app)
        for filename in ("broadcast.html",):
            html = (ROOT / filename).read_text(encoding="utf-8")
            self.assertIn('id="scheduledHorrorAlert"', html)
            self.assertIn('id="scheduledHorrorCopy"', html)
            self.assertIn('id="scheduledCountdown"', html)
            self.assertIn('id="scheduledCountdownTime"', html)
            self.assertIn('id="scheduledCountdownAt"', html)
            self.assertIn('<header class="top-ornament">', html)
            self.assertLess(html.index('class="crest">✦</span>'), html.index('id="scheduledCountdown"'))
            self.assertLess(html.index('id="scheduledCountdown"'), html.rindex('class="crest">✦</span>'))
        self.assertIn("position:relative; z-index:7; top:auto; left:auto; transform:none; flex:0 1 1180px;", overlay_css)
        self.assertIn("overflow-wrap:anywhere", overlay_css)
        self.assertIn("font:700 18px/1.3 Georgia", overlay_css)
        self.assertIn("width: 1500px; min-height: 96px", overlay_css)
        self.assertIn("overflow:visible; overflow-wrap:anywhere", overlay_css)
        self.assertNotIn("top:130px; left:50%; transform:translateX(-50%)", overlay_css)
        self.assertIn("updateScheduledCountdown", app)
        self.assertIn("countdownAt.textContent = String(next.event.message).slice(0, 180)", app)
        self.assertNotIn("countdownAt.textContent = 'AT ' + next.event.time", app)
        self.assertIn("scheduled-countdown", overlay_css)
        self.assertIn("horror-screen-flash", overlay_css)

    def test_control_panel_has_live_preview_and_overlay_configuration(self):
        panel = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        panel_js = (ROOT / "control-panel.js").read_text(encoding="utf-8")
        self.assertIn('id="previewFrame"', panel)
        self.assertIn('id="generatedUrl"', panel)
        self.assertIn('id="save"', panel)
        for removed in ("youtubeWorkerUrl", "youtubeAdminToken", "youtubeViewerToken",
                        "testSubscriber", "testLike", "voicePitch", "voiceRate"):
            self.assertNotIn(removed, panel)
            self.assertNotIn(removed, panel_js)
        self.assertIn("URLSearchParams", panel_js)
        self.assertIn("localStorage", panel_js)
        self.assertNotIn("/api/test-alert", panel_js)


    def test_gazette_speed_control_is_shared_by_panel_cloud_overlay_and_rss(self):
        panel = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        panel_js = (ROOT / "control-panel.js").read_text(encoding="utf-8")
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        news = (ROOT / "news.js").read_text(encoding="utf-8")
        for marker in ('id="tickerPixelsPerSecond"', 'min="10"', 'max="120"', 'value="60"'):
            self.assertIn(marker, panel)
        self.assertIn("tickerPixelsPerSecond:60", panel_js)
        self.assertIn("p.set('tickerPixelsPerSecond', d.tickerPixelsPerSecond)", panel_js)
        self.assertIn("tickerPixelsPerSecond:settings.tickerPixelsPerSecond ?? 60", app)
        self.assertIn("boundedNumber('tickerPixelsPerSecond', 60, 10, 120)", news)

    def test_readme_and_tracker_match_current_deployed_features(self):
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        tracker = (ROOT / "docs/UNRESOLVED.md").read_text(encoding="utf-8")
        panel = (ROOT / "control-panel.html").read_text(encoding="utf-8")
        self.assertIn("60 px/sec", readme)
        self.assertIn("10–120 px/sec", readme)
        for stale in ("chat=off", "chatWidth", "Philippine time"):
            self.assertNotIn(stale, readme)
        self.assertNotIn("GitHub Pages is currently disabled", tracker)
        self.assertNotIn("browser-local save", tracker)
        self.assertNotIn("\\n", panel)


    def test_moonlight_uses_cratered_lunar_texture_and_rippling_reflection(self):
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        for marker in (
            "moonCanvas.width=moonCanvas.height=512",
            "for(let i=0;i<110;i++)",
            "bumpMap:fallbackLunarTexture",
            "new THREE.SphereGeometry(1.52,128,96)",
            "lroc_color_2k.jpg",
            "ldem_3_8bit.jpg",
            "const reflectionFragment=",
            "float waveCoord=y*54.0+drift",
            "float broken=smoothstep(.68,.94,grain)",
            "new THREE.PlaneGeometry(4.8,7.8,1,1)",
            "reflection.position.set(13.6,-2.35,-7.4)",
            "moonBeams.push(reflection)",
        ):
            self.assertIn(marker, app)
        self.assertIn("reflectionMaterial", app)
        self.assertIn("moonBeams.forEach", app)

if __name__ == "__main__":
    unittest.main(verbosity=2)
