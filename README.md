# Victorian Gothic OBS Overlay

A transparent, browser-based overlay designed to run **inside the original OBS Studio** using its built-in Browser Source.

> This repository is for the overlay only. It does not contain an installer, executable, launcher, streaming application, or OBS replacement.

## Current build

- 1920 × 1080 transparent overlay canvas
- Deep VAMPIRIC styling: near-black shadows, blood-wine burgundy, muted crimson glow, and aged gothic silver
- Separate Gaming and Broadcast layouts with higher-contrast chat headers, contained chat embeds, and zero-minimum grid tracks to prevent column overflow
- Camera frame and ON AIR strip use bounded flex sizing so custom camera dimensions do not unexpectedly compress adjacent scene elements
- Transparent camera-frame window designed to let an OBS camera source beneath the overlay remain visible
- Decorative frame, camera frame, chat panel areas, breaking-news banner, ticker, and on-air clock
- URL parameters for selecting a scene, configuring camera/chat layout, and showing stream alerts
- Local system-font stack; no external font download required
- Respects Windows/Chromium reduced-motion preferences: shows the first ticker segment as a static, ellipsis-clipped line, shows alerts without animation, and cancels/resumes image-flash scheduling when the preference changes

## Add it to OBS Studio on Windows

1. Download this repository as a ZIP and extract it to a permanent folder.
2. In OBS, open the scene where the overlay should appear.
3. Under **Sources**, select **+ → Browser**.
4. For the default Gaming scene, enable **Local file** and select `index.html`. For Broadcast, select `broadcast.html`.
5. Set Width to `1920` and Height to `1080`.
6. Keep the Browser Source background transparent. Do not add a CSS background to the page.
7. Place the overlay Browser Source above your gameplay and camera sources. Position/size your camera source underneath the transparent camera-frame opening; the overlay only provides the decorative frame and does not capture or position the camera source itself. Resize/crop only if your canvas uses a different resolution.

**To enable URL-configured features** (Social Stream Ninja chat and image library), use the Browser Source **URL** field instead of the Local file checkbox. Enter a local file URL such as `file:///C:/Victorian-Gothic-OBS/index.html?ssnSession=YOUR_SESSION_ID&images=assets/images/one.png,assets/images/two.png` (replace the folder path and values with your actual ones). Keep the folder in the same permanent location. Local file mode without URL parameters displays the default layout only.

For the Broadcast layout, select `broadcast.html` as the Browser Source's local file. For Gaming, select `index.html`. Both files use the same shared styles and scripts.

## Overlay Control Panel

Open `control-panel.html` from the extracted project folder in Chrome or Edge. This local companion page is included in the project ZIP and does not need an installer or server.

1. Open `control-panel.html`.
2. Choose Gaming or Broadcast and adjust labels, visibility, camera/chat dimensions, Gazette mode and speed, announcements, Social Stream Ninja, and local image flashes.
3. The live preview updates automatically shortly after each change, including typing, sliders, and toggles. You no longer need to click **Update preview** to inspect your changes; that button remains available for a manual refresh.
4. Click **Copy OBS URL** when you are satisfied with the preview.
5. In OBS, open the overlay Browser Source properties, turn off **Local file**, paste the copied URL into the URL field, and set Width to `1920` and Height to `1080`.
6. Use **Export settings** to save a JSON backup, or **Import settings** to restore one later. Imported settings are also applied to the live preview automatically.

The control panel generates a local `file://` URL pointing to the matching `index.html` or `broadcast.html` file. Keep the extracted project folder in the same location after adding it to OBS. The preview and OBS source both use those local project files.

**Password caution:** If you enter a Social Stream Ninja password, it becomes part of the generated OBS URL. Treat the URL and any exported settings file containing it as private. The control panel does not send settings to an external service.

## Overlay Effects Library

The Control Panel includes ten selectable visual presets: None, Gothic Mist, Floating Embers, Blood Rain, Moonlight, Arcane Runes, Storm Lightning, Digital Glitch, Falling Snow, and Cinematic Vignette. Select one preset and the live preview updates automatically; the generated OBS Browser Source URL carries the selected effect.

Adjust:
- **Intensity** — overall effect strength.
- **Opacity** — transparency of the effect layer.
- **Animation speed** — slower or faster movement, where the preset animates.

Effects are drawn behind the scene panels, chat, camera frame, and alerts so important stream content remains readable. Only one preset is active at a time. The operating system's reduced-motion preference disables effect animation.

## YouTube live stats and Japanese alerts

The overlay can show the YouTube channel subscriber total and the live video's like total. When the like total increases, it displays a centered Japanese thank-you popup with a generic like count; YouTube does not provide the identity of individual viewers who press Like, so the overlay never invents a liker name. New public subscribers can trigger a centered popup with the subscriber's name.

The default Japanese messages are:
- New subscriber: `チャンネル登録ありがとうございます！`
- New likes: `いいねをありがとうございます！`

The browser speech engine speaks the Japanese thank-you line using an installed `ja-JP` voice. It prefers known Japanese female-sounding voice names (such as Nanami, Haruka, Kyoko, Mizuki, or Sayaka) and raises the pitch for a cute style. The actual voice depends on the Japanese voices installed and exposed by Windows/Chrome/Edge/OBS Chromium; an exact voice cannot be guaranteed if the system does not provide one.

### Required Social Stream Ninja setup

1. Connect your own YouTube channel in Social Stream Ninja and sign in as the channel owner for its YouTube API/WebSocket connection.
2. Enable WebSocket mode for the YouTube source.
3. Enable the YouTube subscriber count and **Send platform like totals** capture options in Social Stream Ninja. Subscriber count events use `subscriber_update`; like totals use `likes_update`.
4. Keep the same Social Stream Ninja session ID in the Victorian Gothic Control Panel. Refresh the overlay Browser Source after changing the session or Social Stream Ninja capture settings.
5. In the Control Panel, use **Test Japanese subscriber alert** and **Test Japanese like alert** to preview the popup. The live preview is visual; browser audio permissions and available Japanese voices determine whether test speech is audible.

**Important YouTube limits:** Individual new-subscriber alerts are polled and may be delayed or incomplete. Only publicly visible subscriptions can be identified; private subscribers do not produce a named alert. Subscriber alert detection requires the channel-owner account. Like totals are aggregate counts and cannot identify who liked. These are platform/API limitations, not overlay bugs.

## Social Stream Ninja setup

1. Install and enable the Social Stream Ninja browser extension.
2. Open your YouTube live chat and Facebook Live page and make sure both sources are being captured.
3. Open the generated Main chat overlay / control dock link and copy the session ID from its `session=` value.
4. Add that value as `ssnSession` in the local overlay URL. If your session uses a password, also add `ssnPassword`.
   Treat the complete URL containing `ssnPassword` as sensitive: it is visible in OBS Browser Source properties, so do not share screenshots or logs that expose it.
5. Keep the Social Stream Ninja capture sources active while streaming. The overlay filters the shared session into separate YouTube and Facebook panels and skips loading any panel hidden by URL settings.

See the [Social Stream Ninja OBS guide](https://socialstream.ninja/docs/obs-quick-start) and [platform-filtered overlays guide](https://socialstream.ninja/docs/multiple-overlays-guide).

## Browser Source URLs (when hosted)

- Gaming: `https://YOUR-HOST/index.html?scene=gaming`
- Broadcast: `https://YOUR-HOST/index.html?scene=broadcast`

Optional URL parameters:
- `camera=off` hides the camera column
- `chat=off` hides both chat panels; `youtube=off` or `facebook=off` hides only the selected platform panel
- `cameraWidth=330`, `chatWidth=300`, and `cameraHeight=270` adjust layout dimensions (values are safely clamped)
- `cameraLabel=YOUR%20LABEL` changes the camera frame caption (up to 48 characters; long text is clipped within the frame)
- `alert=YOUR%20MESSAGE` shows a general live alert; optional `alertType=info|success|warning` and `alertSeconds=10` (3–60 seconds). While visible, the layout shifts down to reserve an alert band. The alert banner has a fixed 66-pixel height; long messages are clipped to two lines so they cannot cover the scene.
- `breaking=1&headline=YOUR%20HEADLINE` shows the Breaking News banner; `headline` alone does not trigger it
- `ticker=YOUR%20TICKER%20TEXT` replaces RSS headlines; `ticker=` (empty) keeps the default RSS ticker, while `ticker=off` hides it and skips feed requests
- `ssnSession=YOUR_SESSION_ID` and optional `ssnPassword=YOUR_PASSWORD` for separate Social Stream Ninja YouTube/Facebook chat panels
- `images=assets/images/one.png,assets/images/two.jpg` for local image flashes
- `flashes=off` disables automatic image flashes
- `flashMinSeconds=120` and `flashMaxSeconds=300` set the random image-flash interval (30–1800 seconds; defaults to 2–5 minutes)
- `flashEffects=fade,glitch` chooses allowed effects; valid values are `fade`, `flash`, and `glitch`
- `breaking=1&headline=IMPORTANT%20HEADLINE` shows the animated Breaking News banner; `breakingSeconds=15` controls its duration (3–120 seconds; default 15), while `breakingSeconds=0` keeps it visible until the Browser Source reloads
- `tickerPixelsPerSecond=10` is the default Gazette speed (10 pixels per second, slow but more readable in a live stream); configurable from 1–12 pixels per second. Duration is calculated from the actual headline segment width after every RSS refresh, so long news feeds do not move faster than short ones.
- `newsRefreshMinutes=5` sets the RSS refresh interval in minutes (1–60; default 5)
- The Broadcast header defaults to `SAPPHIRE 1`; `brand=YOUR%20BRAND` can override it.
- The ON AIR clock always displays Philippine time (`Asia/Manila`, 24-hour format).
- `brand=YOUR%20BRAND`, `tickerLabel=YOUR%20LABEL`, `gameLabel=YOUR%20LABEL`, and `centerLabel=YOUR%20LABEL` customize the scene labels without editing HTML

## Scheduled Horror Message\n\nThe Control Panel includes a daily scheduled announcement. Enable it, choose a local time, enter the message, and the overlay displays it beginning three minutes before that time. It uses a full-canvas Gothic red flash, animated bats, and a short synthesized horror drone; the alert duration and sound toggle are configurable. The schedule repeats daily while the Browser Source stays loaded. Browser audio policies and OBS source mute/monitor settings can prevent sound, so confirm audio permissions and routing in OBS. The source timer uses the computer's local timezone.\n\nOptional URL parameters: `scheduledHorror=1`, `scheduledTime=20:00`, `scheduledMessage=YOUR%20MESSAGE`, `scheduledDuration=30`, and `scheduledSound=1` (set to `0` to mute).\n\n## Development status

This is the first visual foundation, not a production-complete overlay. Social Stream Ninja chat embedding, configurable local image flashes, and RSS ticker source integration are implemented in source. They still require user-side session/image configuration and runtime validation. The local image flash loader accepts images only from the overlay's `assets/images/` library, rejects traversal, encoded path separators, out-of-library URLs, and mismatched file hosts (including remote UNC-style file URLs), preloads each selected image with a fresh browser image object so repeated/cached image paths can retrigger their animation reliably, and ignores superseded preload requests. The Gazette news ticker now searches only the VAMPIR Global section of Netmarble's official forum (`forum.netmarble.com/vampir_gb/view/`) through Google News RSS discovery and rss2json transport. It accepts results only when publisher metadata identifies the VAMPIR Global forum path (`/vampir_gb/`) on Netmarble's official forum host and the article URL is an official VAMPIR Global article or a Google News wrapper for that publisher. Clan War / War of Occupation headlines receive highest priority, Skirmish second, and other VAMPIR Global notices third. Headlines are clickable, cached under a new VAMPIR-only cache key, deduplicated, safely rendered as text, and refreshed on a bounded interval with a 12-second request timeout. Live publisher metadata and Browser Source link behavior still require runtime verification. A non-empty custom `ticker=` URL value takes priority and disables automatic RSS replacement; an empty `ticker=` value falls back to the default RSS feeds. Dependency-free Node runtime smoke harnesses execute `app.js` against a simulated DOM to check default startup, scene selection, visibility controls, numeric bounds, safe text rendering, Social Stream Ninja URL routing, alert dismissal timers, and local image-flash scheduling/manual hotkey behavior. The RSS harness exercises mocked feed responses, malformed feed-item and non-string title filtering, direct official links without converter publisher metadata, flattened VAMPIR publisher metadata on Google News wrapper links, empty-result official-forum fallback, entity decoding, per-feed cached fallback after network, HTTP, converter-status, and JSON-parse failures, request aborts, refresh/speed bounds, and ticker-off/manual/empty-override fallback behavior. The app also checks the reduced-motion media preference before scheduling, loading, or manually triggering image flashes. These are application-logic smoke tests, not a real Chromium/OBS visual test. Remaining scene refinements and full production verification are not complete.

## Roadmap

1. Visual foundation and scene layouts
2. Finalize Gaming and Broadcast scene composition
3. Camera frame and layout controls
4. Social Stream Ninja chat integration (implemented: pass your shared session with `ssnSession`; optional `ssnPassword`; YouTube/Facebook are filtered separately)
5. VAMPIR Global-only news discovery (Clan War / War of Occupation first, Skirmish second, then other official VAMPIR Global notices), official-publisher filtering, clickable headlines, deduplication, local cache, default five-minute refresh
6. Local image library via `?images=path1,path2`; automatic random 2–5 minute fade/flash/glitch effects (configurable interval and effect selection); disable with `flashes=off`; manual flash via OBS Browser Source Interact → Alt+Shift+F
7. Local browser-based Overlay Control Panel with live preview, generated OBS URLs, and JSON settings backup/restore (included in the project ZIP; no installer)
8. Package the overlay and control panel together for direct OBS Browser Source use
9. Production checks and user-led runtime test of the control panel and both scenes in OBS Studio

The GitHub Actions source-check workflow pins its official actions to full commit SHAs, grants only read access to repository contents, and disables persisted checkout credentials.

## Verification policy

A successful source check does not prove the overlay works visually in OBS. Production status will only be marked verified after the relevant checks and an actual OBS runtime test.

### Scene label customization

These optional URL parameters let you personalize the overlay wording without editing its HTML:

- `brand=YOUR BRAND` — top-center brand text (up to 32 characters).
- `tickerLabel=YOUR LABEL` — ticker title (up to 32 characters).
- `gameLabel=YOUR LABEL` — gaming scene center-frame title (up to 40 characters).
- `centerLabel=YOUR LABEL` — center title in Broadcast scene (up to 48 characters; defaults to THE BROADCAST SALON).

All values are inserted as plain text, not HTML. Spaces should be URL-encoded as `%20`.

 
### Optional ticker visibility

Append `?ticker=off` to the overlay URL to hide the ticker entirely. This also prevents the RSS ticker module from fetching feeds. Remove that parameter to restore the normal RSS ticker; a custom `ticker=YOUR TEXT` value continues to replace RSS headlines.


### Optional status strip visibility

Append `?status=off` to hide only the ON AIR indicator and clock while keeping the camera frame visible. Remove the parameter to restore the status strip. This works with both Gaming and Broadcast scenes.


The ticker duplicates its text segment so the horizontal scroll loops continuously without a visible reset gap.
