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


For the Broadcast layout, select `broadcast.html` as the Browser Source's local file. For Gaming, select `index.html`. Both files use the same shared styles and scripts.


## Overlay Effects Library

The Control Panel includes ten selectable visual presets: None, Gothic Mist, Floating Embers, Blood Rain, Moonlight, Arcane Runes, Storm Lightning, Digital Glitch, Falling Snow, and Cinematic Vignette. Select one preset and the live preview updates automatically; the generated OBS Browser Source URL carries the selected effect.

Adjust:
- **Intensity** — overall effect strength.
- **Opacity** — transparency of the effect layer.
- **Animation speed** — slower or faster movement, where the preset animates.

Effects are drawn behind the scene panels, chat, camera frame, and alerts so important stream content remains readable. Only one preset is active at a time. The operating system's reduced-motion preference disables effect animation.

## Overlay Control Panel and live sync

Open the hosted [Victorian Gothic Control Panel](https://kanakomaeda.github.io/victorian-gothic-obs/control-panel.html). The panel keeps its visual preview and all existing scene, label, camera, Gazette, and visual-effect controls.

The panel uses Supabase Auth and the `overlay_settings` table to synchronize settings with OBS:
- Sign in with the administrator email using the secure email login link.
- Changes are saved to Supabase automatically after a short pause, and the Save Settings button also saves immediately.
- Both Gaming and Broadcast Browser Sources listen for Supabase Realtime database changes and update themselves automatically. No manual Browser Source refresh or additional PC software is required.
- The preview is local to the Control Panel, so unsaved changes remain visible there without changing the live OBS overlay.
- The public overlay uses a publishable Supabase key for read-only access. Database writes are restricted by Row Level Security to the designated administrator email. Never put a Supabase secret/service-role key in this repository or in browser code.

### One-time Supabase redirect setup

In the Supabase Dashboard, open **Authentication → URL Configuration** and add this exact URL under **Redirect URLs**:

`https://kanakomaeda.github.io/victorian-gothic-obs/control-panel.html`

This is required for the email login link to return to the hosted Control Panel. The project must have the Email provider enabled. The Control Panel will show the login status; if the email link is not delivered, check the project's Auth email settings and rate limits.


## Browser Source URLs (when hosted)

- Gaming: `https://YOUR-HOST/index.html?scene=gaming`
- Broadcast: `https://YOUR-HOST/index.html?scene=broadcast`

Optional URL parameters:
- `camera=off` hides the camera column
- `chat=off` hides the YouTube Live Chat panel
- `cameraWidth=330`, `chatWidth=300`, and `cameraHeight=270` adjust layout dimensions (values are safely clamped)
- `cameraLabel=YOUR%20LABEL` changes the camera frame caption (up to 48 characters; long text is clipped within the frame)
- `alert=YOUR%20MESSAGE` shows a general live alert; optional `alertType=info|success|warning` and `alertSeconds=10` (3–60 seconds). While visible, the layout shifts down to reserve an alert band. The alert banner has a fixed 66-pixel height; long messages are clipped to two lines so they cannot cover the scene.
- `breaking=1&headline=YOUR%20HEADLINE` shows the Breaking News banner; `headline` alone does not trigger it
- `ticker=YOUR%20TICKER%20TEXT` replaces RSS headlines; `ticker=` (empty) keeps the default RSS ticker, while `ticker=off` hides it and skips feed requests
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

## Scheduled Horror Message\n\nThe overlay supports a daily scheduled announcement through URL parameters. Enable it, choose a local time, enter the message, and the overlay displays it beginning three minutes before that time. It uses a full-canvas Gothic red flash, animated bats, and a short synthesized horror drone; the alert duration and sound toggle are configurable. The schedule repeats daily while the Browser Source stays loaded. Browser audio policies and OBS source mute/monitor settings can prevent sound, so confirm audio permissions and routing in OBS. The source timer uses the computer's local timezone.\n\nOptional URL parameters: `scheduledHorror=1`, `scheduledTime=20:00`, `scheduledMessage=YOUR%20MESSAGE`, `scheduledDuration=30`, and `scheduledSound=1` (set to `0` to mute).\n\n## Development status


## Roadmap

1. Visual foundation and scene layouts
2. Finalize Gaming and Broadcast scene composition
3. Camera frame and layout controls
5. VAMPIR Global-only news discovery (Clan War / War of Occupation first, Skirmish second, then other official VAMPIR Global notices), official-publisher filtering, clickable headlines, deduplication, local cache, default five-minute refresh
6. Local image library via `?images=path1,path2`; automatic random 2–5 minute fade/flash/glitch effects (configurable interval and effect selection); disable with `flashes=off`; manual flash via OBS Browser Source Interact → Alt+Shift+F
7. Production checks and user-led runtime test of both overlay scenes in OBS Studio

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
