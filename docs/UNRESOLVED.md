# Unresolved Items

Updated: 2026-12-05

Items remain unresolved until the required evidence exists. The 2026-12-05 source cleanup removes the unused GHIEL WebGL bat renderer and its obsolete canvas/span CSS; it does not change the app version. Passing source checks is not proof of a successful OBS runtime test.

| Item | Current state | What is still needed |
|---|---|---|
| Windows OBS runtime appearance | Source checks and simulated smoke tests pass. The user has confirmed the basic Supabase setting sync works and has confirmed the Fog preview, Floating Embers appearance, and Blood Rain behavior. | User-led confirmation of the latest Moonlight appearance and a full review of Gaming and Broadcast scenes at 1920×1080 in OBS. |
| Camera transparency and compositing | Camera frame is transparent so a camera source placed underneath can show through. The overlay does not capture or position a camera source. | Confirm camera alignment, crop, and dimensions in OBS. |
| Control Panel and Supabase sync | Secure email sign-in, local browser backup, Supabase upsert, and Realtime listener are implemented. Basic setting-to-OBS sync has been user-confirmed. | Verify each setting (labels, camera/status visibility, dimensions, ticker, and effect controls), login expiry/recovery, and behavior after reconnecting OBS. |
| Gazette scroll speed | Control Panel exposes one shared 10–120 px/sec setting, default 60, for custom messages and RSS headlines. Source tests cover the default and bounds. | Confirm actual pixel speed and readability in OBS at 1920×1080. |
| MP3 media upload and playback | Control Panel implementation uploads MP3 files to the public GitHub media repository and adds them to the shared mixed video/audio playlist. Source tests cover player selection and mixed playlist advancement. | Upload a small MP3 in the Control Panel and confirm audible playback, automatic playlist switching, reorder, and deletion from GitHub in OBS. |
| RSS ticker | Official VAMPIR Global source validation, Clan War → Skirmish → other notice priority, caching, deduplication, and five-minute default refresh are implemented. Simulated tests cover malformed items, invalid publishers, caching, and timeouts. | Verify live Google News/RSS response compatibility, publisher metadata, official article links, freshness, and cache fallback in the target browser. |
| Local image library | Loader and image-flash effects are implemented with path validation and configurable random intervals. No image files are bundled. | Add user-owned/licensed images to assets/images/ and test preload, repeat, and flash behavior in OBS. |
| Breaking News and general alerts | URL-triggered banners, duration controls, and layout spacing are implemented. | Verify visibility, animation timing, text clipping, and overlap in OBS. |
| Scheduled Event Messages | Supports up to 30 daily events through the scheduledEvents URL parameter; each begins three minutes before its configured local time and may optionally play a synthesized sound. | Verify multiple events, same-minute queueing, daily repeat, reload behavior, visual readability, and audio permission/routing. No scheduled-event editor is currently exposed in the Control Panel. |
| Japanese voice test | Browser-native Japanese speech test is routed through the existing Supabase Realtime settings row. Initial OBS test was silent. PR #44 queues the command until a direct pointer gesture inside OBS Interact, tracks the asynchronous voice list, and clarifies the required test order; it is not yet merged or runtime-verified. No external voice service or Worker is used. | After PR #44 passes and is deployed, send the test from Control Panel, then click once inside the OBS Browser Source Interact window. Confirm audible Japanese speech and OBS audio meter movement. If still silent, inspect the surfaced voice status before choosing another fix. This does not restore automatic YouTube subscriber event ingestion. |
| ON AIR timer | Displays elapsed time since the Browser Source page loads, not OBS stream duration. It resets after a Browser Source reload. | Confirm that this behavior is acceptable; exact OBS Start/Stop synchronization would require a separate OBS signal/integration. |
| Visual effects | Fog preview, Floating Embers appearance, and Blood Rain have been user-confirmed. Moonlight revision now uses a smaller, softer NASA-textured moon, a narrow low-opacity broken-glint reflection, and no floating dust or hard light beams. Automated source checks are pending; visual/runtime verification in OBS is still required. Other presets have source-level coverage. | Verify moon detail, subtle reflection alignment/motion, and GPU performance in OBS; then review the remaining presets and CSS fallback. |
| Supabase Auth leaked-password protection | Accepted limitation: disabled because it is a paid feature on the current plan, per user decision on 2026-12-05. | No action planned unless the user changes plan or preference. |
| Documentation and release state | README and this tracker are aligned with the current deployed overlay and Control Panel. | Keep the tracker current as additional user runtime checks are completed. |

- GHIEL brand intro uses a 4.5-second timer from intro start before the CSS zoom-in reveal. GHIEL, photographic bats, and smoke repeat together on a synchronized seven-second cycle. The user confirmed this behavior working in OBS on 2026-12-05.\n\n## Fixed project constraints

- OBS Browser Source overlay only.
- Windows OBS Studio target.
- Transparent 1920×1080 canvas.
- No installer, executable, launcher, or OBS replacement.
- No Social Stream Ninja integration.
- Do not merge unrelated YouTube Worker work without explicit user approval.
- Do not change the app version while any issue remains unresolved.
- Source/CI success is not OBS runtime verification.
