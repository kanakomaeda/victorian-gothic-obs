# YouTube Live Chat Worker

Cloudflare Worker for the Victorian Gothic OBS overlay. It is deployed separately from GitHub Pages and keeps Google OAuth refresh tokens inside a Durable Object.

## Deployed service

- Worker: `victorian-gothic-youtube`
- Base URL: `https://victorian-gothic-youtube.victorian-gothic.workers.dev`
- Health endpoint: `/health`
- OAuth callback: `/oauth/callback`
- OAuth start: `POST /oauth/start`
- Admin status: `GET /api/status`
- Admin disconnect: `POST /api/disconnect`
- Viewer WebSocket: `/ws?token=...`

## Worker secrets and bindings

The deployed Worker has been configured with the secret names `ADMIN_TOKEN`, `VIEWER_TOKEN`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`, plus the `STATE` Durable Object namespace binding. Cloudflare does not return secret values through its read API, so their values cannot be independently verified here.

- `ADMIN_TOKEN`: private token for OAuth start/status/disconnect. Enter it in the Control Panel when needed; it must never be placed in the OBS URL or browser storage.
- `VIEWER_TOKEN`: separate read-only token included in the generated OBS Browser Source URL. Treat that URL as private.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`: Google OAuth Web application credentials stored as Worker secrets.
- `STATE`: Durable Object namespace using class `StateStore`.

Do not put the Google client secret or refresh token in GitHub, the OBS URL, browser localStorage, or chat. Do not rotate the existing Google OAuth credentials without the user's instruction.

## Google OAuth configuration

YouTube Data API v3 is enabled. The Google OAuth client is a **Web application** with this exact Authorized redirect URI:

`https://victorian-gothic-youtube.victorian-gothic.workers.dev/oauth/callback`

The Worker requests the `youtube.readonly` scope and uses the authorization-code flow with offline access. The refresh token is stored in Durable Object storage. The user still needs to complete the Google consent flow from the Control Panel.

## Current implementation limits and unresolved verification

- Live chat is discovered from the channel owner's active broadcast and polled no faster than YouTube's `pollingIntervalMillis`, with a 15-second minimum interval to conserve the default daily quota. At 15 seconds, `liveChatMessages.list` (5 units per call) uses approximately 1,200 quota units per hour; a 3-hour stream is approximately 3,600 units for chat polling alone. The actual server-provided interval may be longer. If YouTube reports `quotaExceeded`, chat polling pauses for one hour before retrying; `rateLimitExceeded` pauses for two minutes. These safeguards reduce waste but do not guarantee enough quota for every stream length.
- Aggregate like statistics are refreshed at most once per minute rather than on every chat poll.
- Messages include display name, profile image URL, text, timestamp, and available moderator/owner/member/verified flags.
- Aggregate video like count does not identify individual likers.
- The YouTube API does not provide a general named new-subscriber event feed. Do not promise named subscriber alerts from this backend.
- Source checks and simulated smoke tests are not proof of a real Google OAuth, livestream, browser, or OBS runtime pass. Those tests remain outstanding.

## Security notes

- The WebSocket viewer token is read-only. Treat the OBS URL as private because it contains that token.
- Keep the admin token out of the OBS URL.
- Keep OAuth client secret and refresh token exclusively in Worker secrets / Durable Object storage.
- CORS allows the published GitHub Pages origin for browser-side Control Panel calls.
