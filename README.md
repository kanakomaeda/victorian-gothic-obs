# Victorian Gothic OBS Overlay

A transparent, browser-based overlay designed to run **inside the original OBS Studio** using its built-in Browser Source.

> This repository is for the overlay only. It does not contain an installer, executable, launcher, streaming application, or OBS replacement.

## Current build

- 1920 × 1080 transparent overlay canvas
- Victorian Gothic styling: black, burgundy, antique silver, and crimson
- Separate Gaming and Broadcast layouts
- Decorative frame, camera frame, chat panel areas, breaking-news banner, ticker, and on-air clock
- URL parameters for selecting a scene and setting headline/ticker text

## Add it to OBS Studio on Windows

1. Download this repository as a ZIP and extract it to a permanent folder.
2. In OBS, open the scene where the overlay should appear.
3. Under **Sources**, select **+ → Browser**.
4. Enable **Local file** and browse to this folder's `index.html`.
5. Set Width to `1920` and Height to `1080`.
6. Keep the Browser Source background transparent. Do not add a CSS background to the page.
7. Place the source above your gameplay or camera sources. Resize/crop only if your canvas uses a different resolution.

For the Broadcast layout, use the same `index.html` and select the Broadcast scene by adding `?scene=broadcast` to a hosted URL. For a local file source, choose the scene using the source's URL field if supported by your OBS version; otherwise use the Gaming default until the scene selector is added to the control panel.

## Browser Source URLs (when hosted)

- Gaming: `https://YOUR-HOST/index.html?scene=gaming`
- Broadcast: `https://YOUR-HOST/index.html?scene=broadcast`

Optional URL parameters:
- `headline=Your%20headline`
- `ticker=YOUR%20TICKER%20TEXT`

## Development status

This is the first visual foundation, not a production-complete overlay. Live YouTube/Facebook chat connections, Social Stream Ninja integration, RSS/news aggregation, image library and scheduled visual effects, and a synchronized control panel are not implemented yet.

## Roadmap

1. Visual foundation and scene layouts
2. Finalize Gaming and Broadcast scene composition
3. Camera frame and layout controls
4. Social Stream Ninja chat integration (YouTube and Facebook kept separate)
5. Gaming and Technology news ticker, RSS feeds, manual headlines, attribution, deduplication, cache, adjustable five-minute refresh
6. Image library with selection/disable, random 2–5 minute fade/flash/glitch effects, preview, and manual **FLASH NOW**
7. Control panel and persistent settings
8. Package the overlay files for direct OBS Browser Source use (no installer)
9. Production checks and user-led runtime test in OBS Studio

## Verification policy

A successful source check does not prove the overlay works visually in OBS. Production status will only be marked verified after the relevant checks and an actual OBS runtime test.