# Victorian Gothic OBS Overlay

A transparent 1920 × 1080 browser overlay for the original OBS Studio. It uses OBS's built-in Browser Source; it is not an OBS plugin, installer, executable, or replacement streaming application.

## Current hosted files

- **Control Panel:** https://kanakomaeda.github.io/victorian-gothic-obs/control-panel.html
- **Broadcast overlay:** https://kanakomaeda.github.io/victorian-gothic-obs/broadcast.html

The hosted Control Panel uses Supabase Auth and Realtime to save settings and update connected OBS Browser Sources without manually refreshing them. Sign in using the designated administrator email. The preview remains local to the Control Panel and does not change the live overlay until settings are saved/synced.

The browser client contains only the Supabase publishable key. Never put a Supabase secret or service-role key in browser code or this repository. Database writes are restricted by the project's Row Level Security policies.

## Add the overlay to OBS

1. In OBS, open the scene where the overlay should appear.
2. Under **Sources**, choose **+ → Browser**.
3. Use the Gaming URL or Broadcast URL above.
4. Set the Browser Source dimensions to **1920 × 1080**.
5. Keep the page background transparent and place the overlay above the gameplay and camera sources.
6. Align the camera source underneath the transparent camera-frame opening. The overlay draws the frame; it does not capture or position the camera source itself.

No additional PC software is required for the hosted overlay and live settings sync. Three.js is loaded from jsDelivr for the 3D effect layer, so the OBS Browser Source needs internet access for WebGL effects. If WebGL or the CDN is unavailable, the CSS effect fallback remains available.

## Control Panel

The Control Panel supports:

- Broadcast Studio scene (the former Gaming scene has been retired).
- Top Brand, Center Label, ticker title, and camera caption.
- Camera frame, ON AIR strip, and Gazette visibility.
- Custom Gazette message (up to 1,000 characters) or automatic official VAMPIR Global headlines.
- Gazette scroll speed from **10 to 120 px/sec**, default **60 px/sec**, shared by automatic RSS and custom messages.
- Kanako Crimson Moon banner: show/hide, Bottom Center/Bottom Left/Bottom Right position, width, and distance from the bottom; changes preview immediately and sync to the live OBS overlay.
- Visual effect preset, intensity, opacity, and animation speed.
- Separate Video and MP3 playlists with GitHub uploads for MP4/WebM/OGG video and MP3 audio (40 MB per file), plus direct video links. Playlist ordering and uploaded-file deletion are managed in the Control Panel; MP4 and MP3 audio play with sound in the OBS Browser Source. The Control Panel preview mutes media playback to avoid duplicate sound while OBS is playing. Media uploaded to the public GitHub media repository is publicly accessible.
- Upper-middle Scheduled Event countdown: automatically counts down to the next event in the Scheduled Event Messages schedule, updates every second, and hides when no events are configured. It uses the computer local timezone and advances to the next day for daily recurring events.
- Optional Japanese voice test routed through the existing Supabase sync to the selected OBS Browser Source, using built-in browser speech synthesis (no separate voice service). A Japanese voice must be exposed by the OBS browser runtime. This is a voice-path test only; automatic YouTube subscriber events are not connected.
- Live preview, generated OBS URL, local browser backup, secure sign-in, and Supabase cloud sync.

The automatic Gazette feed prioritizes Clan War / War of Occupation, then Skirmish, then other verified VAMPIR Global notices. RSS results are cached and refreshed every five minutes by default. Only verified official VAMPIR Global links are shown; if publisher metadata cannot be verified, an item is intentionally rejected.

## YouTube AI personal-information auto response

The Control Panel includes an optional AI responder for YouTube Live Chat. It checks incoming messages in Tagalog, English, and Taglish for questions seeking the streamer's private personal information, then posts the configured reply (default: `(hmmm😖)`). It ignores unrelated chat. The Control Panel tab must remain open during the livestream because it performs the live-chat polling.

This feature requires:
- A Google Cloud Web application OAuth Client ID with the YouTube Data API v3 enabled and `https://kanakomaeda.github.io` registered as an authorized JavaScript origin.
- An `OPENAI_API_KEY` stored as a Supabase Edge Function secret (never in browser code).
- Deployment of `supabase/functions/youtube-auto-response-classify/index.ts` as the `youtube-auto-response-classify` Edge Function.

The Google OAuth access token is held only in browser memory. The responder skips the channel owner's messages, ignores the initial chat backlog, and applies a per-viewer cooldown. The Supabase Edge Function has been deployed and is active with JWT verification enabled. Live use remains pending the Google OAuth Client ID and the OPENAI_API_KEY secret, followed by an end-to-end YouTube livestream test. AI classification uses OpenAI Structured Outputs and fails closed (no reply) on errors.

## Visual effects

Available presets: None, Realistic Gothic Fog, Floating Embers, Blood Rain, Moonlight, Arcane Runes, Storm Lightning, Digital Glitch, Falling Snow, and Cinematic Vignette.

The effect layer uses Three.js/WebGL where available, with CSS effects retained as a fallback. Effects sit behind the scene panels and text. Intensity, opacity, and animation speed are configurable. Reduced-motion preferences disable animation.

## Optional URL parameters

The Control Panel generates the normal OBS URL. These parameters are available for manual use:

- **scene=broadcast** — identifies the single supported scene.
- **brand=TEXT**, **gameLabel=TEXT**, **tickerLabel=TEXT**, **cameraLabel=TEXT** — customize labels.
- **camera=off** — hide the camera column.
- **cameraWidth=330** and **cameraHeight=270** — set camera-frame dimensions; values are clamped.
- **status=off** — hide the ON AIR strip and elapsed timer.
- **ticker=TEXT** — replace automatic headlines with a custom ticker message; **ticker=off** hides the ticker and skips RSS requests; an empty **ticker=** keeps automatic headlines.
- **tickerPixelsPerSecond=60** — Gazette scroll speed, clamped to 10–120 px/sec.
- **newsRefreshMinutes=5** — automatic RSS refresh interval, clamped to 1–60 minutes.
- **effect=mist|embers|blood-rain|moonlight|arcane-runes|lightning|glitch|snow|cinematic** — select an effect.
- **effectIntensity=65**, **effectOpacity=70**, and **effectSpeed=100** — effect controls.
- **breaking=1&headline=YOUR%20HEADLINE** — show a Breaking News banner; the headline parameter alone does not trigger it. **breakingSeconds=15** sets its duration, and **breakingSeconds=0** keeps it visible until reload.
- **alert=TEXT** — show a general alert; optional **alertType=info|success|warning** and **alertSeconds=10** (3–60 seconds).
- **images=assets/images/one.png,assets/images/two.jpg** — use local image flashes.
- **flashes=off** — disable automatic image flashes.
- **flashMinSeconds=120** and **flashMaxSeconds=300** — set the random flash interval (30–1800 seconds).
- **flashEffects=fade,glitch** — choose image-flash effects: fade, flash, or glitch.
- **scheduledEvents=URL_ENCODED_JSON_ARRAY** — configure up to 30 daily scheduled event messages. Each object uses **time** (24-hour local time), **message**, optional **duration** (5–120 seconds), and optional **sound** (false to mute). Each event begins three minutes before its configured time. The upper-middle countdown tracks the next scheduled event and updates every second. The browser uses the computer's local timezone; audio may be blocked by browser autoplay policy.

All user-provided text is inserted as text, not HTML. URL-encode spaces and special characters.

## Verification and known limits

GitHub Actions checks validate source structure, JavaScript syntax, and simulated runtime behavior. They do **not** prove actual visual appearance or performance in the user's Windows OBS environment. See [docs/UNRESOLVED.md](docs/UNRESOLVED.md) for outstanding runtime checks.

The ON AIR label and timer are display elements only: the timer measures elapsed time since the Browser Source page loads. They are not synchronized to OBS's Start/Stop Streaming state and reset when the Browser Source reloads. The automatic update checker polls version.json every 60 seconds. It uses the OBS Browser Source status API to confirm that streaming, recording, replay buffer, and virtual camera outputs are stopped before reloading. It also waits until media and alerts are idle for 15 seconds. If OBS status cannot be read, it fails closed and requires a manual refresh while offline. Browser Source Page Permissions must allow Read access to OBS status information.
