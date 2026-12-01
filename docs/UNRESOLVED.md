# Unresolved Items

Updated: 2026-12-02

These items are intentionally not marked complete until there is evidence.

| Item | Current state | What is needed |
|---|---|---|
| OBS Windows runtime appearance | Not tested | Production-stage test in the user's OBS Studio |
| Social Stream Ninja live chat | Source integration implemented; not connected to a real session | User's generated Social Stream Ninja session ID and, if enabled, session password |
| YouTube/Facebook chat routing | Source filters implemented; not runtime verified | Confirm real YouTube and Facebook messages appear only in their respective panels |
| Local image library | Loader and effects implemented; no images bundled | User-owned/licensed image files in `assets/images/` and runtime test |
| RSS ticker | IGN Gaming + The Verge Tech feeds implemented through rss2json.com | Verify live responses, rate limits, and cached fallback over time |
| Breaking News alert | Manual URL-triggered animation implemented | Runtime check of show/hide and animation timing |
| Camera frame controls | Current medium frame is styled; adjustable controls not implemented | Finalize desired sizing/position behavior during scene refinement |
| Final Gaming/Broadcast composition | Foundation exists; final visual pass not complete | Complete design refinement and verify both scenes in OBS |
| Control/configuration workflow | URL parameters are the current configuration method | Decide whether an in-overlay settings workflow is needed; no separate installer/app is in scope |

## Fixed project constraints

- OBS Browser Source overlay only.
- Windows OBS Studio target.
- Transparent 1920×1080 canvas.
- No installer, executable, launcher, streaming app, or OBS replacement.
- No public release until explicitly approved.
- Source/CI success is not OBS runtime verification.
