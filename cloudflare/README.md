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

## Required Worker secrets

Configure these in Cloudflare Dashboard → Workers & Pages → victorian-gothic-youtube → Settings → Variables and Secrets. Use **Secret** values, not plaintext variables.

- `ADMIN_TOKEN`: long random private token entered in the Control Panel to authorize OAuth start/status/disconnect. The Control Panel does not save this value in localStorage.
- `VIEWER_TOKEN`: separate long random read-only token entered in the Control Panel and included in the generated OBS Browser Source URL.
- `GOOGLE_CLIENT_ID`: OAuth 2.0 Web application client ID.
- `GOOGLE_CLIENT_SECRET`: OAuth client secret.

Do not put the Google client secret or refresh token in GitHub, the OBS URL, browser localStorage, or chat.

## Google OAuth configuration

Create a Google Cloud project, enable YouTube Data API v3, configure the OAuth consent screen, and create an OAuth client of type **Web application**.

Add this exact Authorized redirect URI:

`https://victorian-gothic-youtube.victorian-gothic.workers.dev/oauth/callback`

The Worker requests the `youtube.readonly` scope and uses the authorization-code flow with offline access. The refresh token is stored in Durable Object SQLite storage.

## Current implementation limits

- Live chat is discovered from the channel owner's active broadcast and polled according to YouTube's `pollingIntervalMillis`. Each `liveChatMessages.list` call costs 5 quota units; at a 5-second interval that is approximately 3,600 units per hour, against the default 10,000 units/day for most other YouTube Data API methods. Longer streams or multiple streams can reach the daily quota, so quota monitoring remains required.
- Aggregate like statistics are refreshed at most once per minute rather than on every chat poll, reducing unnecessary `videos.list` quota use.
- Messages include display name, profile image URL, text, timestamp, and available moderator/owner/member/verified flags.
- Aggregate video like count is available when YouTube returns it; it does not identify individual likers.
- The YouTube API does not provide a general named new-subscriber event feed. Do not promise named subscriber alerts from this backend.
- The Control Panel and overlay now contain the initial Worker connection wiring. This is source-level implementation only; the Worker Secrets are not configured, API quota behavior is not validated, and a real YouTube livestream + OBS runtime test is still required.

## Security notes

- The WebSocket viewer token is read-only. Treat the OBS URL as private because it contains that token.
- Keep the admin token out of the OBS URL.
- Keep OAuth client secret and refresh token exclusively in Worker secrets / Durable Object storage.
- CORS allows the published GitHub Pages origin for browser-side Control Panel calls.
