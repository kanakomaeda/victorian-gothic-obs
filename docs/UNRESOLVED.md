# Unresolved Items

Updated: 2026-12-02

These items are intentionally not marked complete until there is evidence.

| Item | Current state | What is needed |
|---|---|---|
| OBS Windows runtime appearance | Not tested | Production-stage test in the user's OBS Studio |
| Camera transparency/compositing | Camera frame background changed to transparent so a camera source beneath the overlay can show through | Confirm camera source alignment/crop in OBS; overlay does not capture a camera itself |
| Social Stream Ninja live chat | Source integration implemented; not connected to a real session | User's generated Social Stream Ninja session ID and, if enabled, session password |
| YouTube/Facebook chat routing | Source filters implemented; hidden panels skip external iframe loading; not runtime verified | Confirm real YouTube and Facebook messages appear only in their respective panels |
| Local image library | Loader/effects implemented; image paths are confined to `assets/images/` (rejecting traversal, encoded path separators, external URLs, and mismatched file hosts including remote UNC-style file URLs), fresh-image preloading supports repeated/cached paths, stale preload requests are ignored, and prior effect timers are cleared before retriggering; interval (30–1800 seconds) and effect selection configurable; no images bundled | User-owned/licensed image files in `assets/images/` and runtime test in OBS |
| RSS ticker | IGN Gaming + The Verge Tech feeds implemented through rss2json.com; 12-second timeout covers fetch plus response parsing; headline text and cached entries are bounded; common HTML/numeric entities in RSS titles are decoded to plain text; overlapping-refresh guard added; last-known headlines for an individual failed feed are retained while other feeds refresh; scroll duration configurable from 10–180 seconds; manual and RSS text now use duplicated segments for a seamless marquee loop; mocked Node tests cover malformed/null feed-item and non-string title filtering, empty-after-cleaning cache rejection, entity decoding, allow-listed cached source attribution, partial-feed cache fallback (including network, HTTP, converter-status, and JSON-parse failures), overlapping-refresh suppression, ticker overrides, and lower-bound clamping for zero-valued settings; `ticker=off` hides the ticker and skips feed fetching, while an empty `ticker=` parameter correctly falls back to RSS | Verify live responses, rate limits, cached fallback, and ticker readability over time |
| Breaking News alert | Manual URL-triggered animation implemented with configurable 3–120 second duration or persistent mode | Runtime check of show/hide and animation timing |
| General stream alert | URL-triggered alert with info/success/warning styles, timed dismissal, and reserved layout band; fixed 66px height and two-line message clamp prevent long alerts from covering the scene or colliding with Breaking News in the authored layout; Python source regression now asserts the Breaking News/alert vertical slots and the 225px stage offset while an alert is active | Runtime check of placement, timing, and overlap with Breaking News in OBS |
| Camera frame and status controls | URL controls implemented: hide camera, adjust width/height, change caption; `status=off` hides the ON AIR/clock strip, and the one-second clock interval is skipped whenever either the status panel or its containing camera column is hidden; Node regression covers both cases | Runtime validation in OBS; confirm sizing and visibility are visually suitable |
| Chat visibility controls | URL controls implemented: hide both chat panels or hide YouTube/Facebook individually; grid rebalances; higher-contrast fixed-height headers and contained embed panels improve readability | Verify panel visibility, external Social Stream Ninja text styling, and remaining layout in OBS for Gaming and Broadcast scenes |
| Final Gaming/Broadcast composition | Configurable labels added; Broadcast center has a decorative Gothic plaque and emblem; camera captions are clipped safely within narrow resized frames; grid tracks and camera/status flex sizing now use bounded minimums to reduce overflow/compression across visibility combinations | Complete visual refinement and verify both scenes in OBS |
| Offline typography | Remote Google Fonts dependency removed; system serif fallback used | Inspect font rendering in target Windows OBS environment |
| Reduced-motion accessibility | CSS honors `prefers-reduced-motion`: disables motion, renders the first ticker segment as a static ellipsis-clipped line, keeps alerts readable without animation, and hides image flashes; JavaScript skips flash scheduling, preloading, and manual triggering under the preference, cancels pending flash/reset timers when reduced motion is enabled, and resumes scheduling if the preference is later disabled; source regression tests cover preference changes | Confirm Chromium Browser Source on Windows respects the operating-system preference as expected |
| Control/configuration workflow | URL parameters are the current configuration method; user-supplied alert/headline/ticker text uses text-only DOM rendering, Social Stream Ninja session IDs are format-validated (3–128 allowed characters), the dock origin is fixed to socialstream.ninja, reserved password characters are URL-encoded as one value, and hidden panels do not load iframes, layout visibility combinations have regression coverage across a 16-case Gaming/Broadcast × camera on/off × chat both/YouTube-only/Facebook-only/off runtime matrix, and dependency-free Node smoke tests exercise app startup, URL-controlled behavior, alert dismissal timers, local image-flash scheduling/manual hotkey behavior, and mocked RSS behavior | Decide whether an in-overlay settings workflow is needed; no separate installer/app is in scope |

## Fixed project constraints

- OBS Browser Source overlay only.
- Windows OBS Studio target.
- Transparent 1920×1080 canvas.
- No installer, executable, launcher, streaming app, or OBS replacement.
- No public release until explicitly approved.
- Source/CI success is not OBS runtime verification.
