# Control Panel Source, Security, and Functionality Audit

Audit date: 2026-12-06

## Scope and evidence

Reviewed the current main source files for the Control Panel, broadcast overlay, media handling, RSS ticker, update checker, automated tests, and GitHub Actions workflows. Also inspected the connected Supabase project's public tables, row-level security policies, grants, storage bucket metadata, storage objects, and security/performance/health advisors.

This is a source/configuration audit, not a penetration test or a full browser/Windows OBS test. User-confirmed runtime results are recorded separately in docs/UNRESOLVED.md.

## Findings

### 1. Supabase access control — good, with public-read design

- public.overlay_settings has Row Level Security enabled.
- Anonymous users have SELECT only. No anonymous INSERT or UPDATE grant/policy was found.
- Authenticated INSERT and UPDATE are restricted to the designated administrator email claim. UPDATE includes both USING and WITH CHECK.
- The table currently has one settings row. Its keys contain overlay settings and playlist metadata; no GitHub token key is stored in the shared settings.
- The public SELECT policy means overlay settings and media URLs are readable by anyone. Do not put private information in this row.
- The browser uses a Supabase publishable key, not a service-role or secret key.

### 2. Legacy Supabase Storage bucket — low-risk cleanup item

- A public bucket named overlay-media still exists, with a 50 MB configured file limit.
- The storage objects query returned no objects, so no existing files in that bucket were found to be exposed.
- The current media player uploads to the public GitHub repository vampiric-media-library; it does not use this Supabase bucket.
- The bucket and its owner-restricted upload/delete policies are legacy configuration. They were not removed during this audit to avoid changing a connected project without explicit approval.

### 3. GitHub media token persistence — medium security concern

- The Control Panel stores the fine-grained GitHub token in browser localStorage, so it persists across browser restarts until disconnected or cleared.
- Anyone who can run script in the Control Panel origin, or access the same browser profile, may be able to retrieve that token.
- The UI asks for a fine-grained token scoped to the media repository with Contents read/write access and provides a 90-day token creation link. This limits the blast radius, but the token can still upload, modify, or delete media in that repository.
- The token is not written to Supabase settings or the OBS overlay URL.
- Recommended future hardening: use session-only storage or memory-only token handling, and revoke/replace any token if the browser profile is shared or compromised. This was not changed in this patch to preserve the working upload workflow.

### 4. Public media visibility — expected behavior, not a defect

- The media repository is public and GitHub Pages serves uploaded video/audio files publicly.
- Anyone with the URLs can access the uploaded media. Do not upload private or confidential recordings.

### 5. Browser-side injection review — no unsafe HTML sink found in reviewed scripts

- No innerHTML, outerHTML, document.write, eval, or dynamic Function usage was found in the reviewed application scripts.
- Control Panel labels and RSS headlines are rendered using text nodes / textContent.
- RSS article links are constrained to HTTPS official VAMPIR Global forum URLs or validated Google News wrapper URLs, and links opened in a new tab use noopener noreferrer.

### 6. Third-party dependency and workflow hardening — improvement recommended

- Supabase JS and Three.js are loaded from jsDelivr using explicit versioned URLs.
- The main overlay workflow pins its GitHub Actions dependencies to commit SHAs.
- The media-player workflow uses version tags such as actions/checkout@v4 and actions/setup-node@v4, rather than immutable commit SHAs.
- The inspected HTML does not define a Content Security Policy or Subresource Integrity hashes for the CDN scripts. This leaves some supply-chain hardening work; no evidence of a compromised dependency was found.

### 7. Supabase advisor warning — known accepted limitation

- Supabase's security advisor reports leaked-password protection is disabled.
- This warning was already accepted as a plan limitation. The Control Panel currently uses email one-time login links rather than a password form, but the project-level advisor warning remains.

### 8. Documentation and test coverage

- The README previously described the media playlists as mixed and the upload limit as 25 MB, while the current implementation has separate playlists and a 40 MB limit. This documentation drift is corrected in the associated patch.
- GitHub Actions validate Python tests, JavaScript syntax, and simulated runtime behavior. They do not replace a real Windows OBS test.
- The ON AIR label/timer is not connected to OBS stream state. The update checker now uses the OBS Browser Source getStatus API to detect output state and fails closed if status permission/API is unavailable.

## Update-checker change in this patch

- Continue polling version.json every 60 seconds with cache bypass.
- Announce each newly detected version once in the browser console.
- Never call location.replace() or location.reload().
- Require the operator to refresh the OBS Browser Source manually when the stream is offline.
- Add a Node runtime regression test proving that update detection does not reload the page.

## Overall assessment

No critical exploitable issue was identified in the reviewed source and database policies. The most important remaining security improvement is reducing the persistence and exposure of the GitHub fine-grained token. The public Supabase settings row and public media repository are intentional design choices but must not contain private data. The legacy empty Supabase Storage bucket and mutable workflow action tags are cleanup/hardening items.

This audit does not certify the project as penetration-tested or fully production-audited. It documents the actual inspected scope and the remaining limitations without changing the current production branch.
