import { DurableObject } from "cloudflare:workers";

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const ALLOWED_ORIGINS = new Set([
  "https://kanakomaeda.github.io",
  "http://localhost",
  "http://127.0.0.1"
]);

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...headers } });
}
function cors(request, response) {
  const origin = request.headers.get("Origin") || "";
  const headers = new Headers(response.headers);
  if (ALLOWED_ORIGINS.has(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
    headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function randomToken(bytes = 32) {
  const data = new Uint8Array(bytes);
  crypto.getRandomValues(data);
  return Array.from(data, value => value.toString(16).padStart(2, "0")).join("");
}
function stateStore(env) {
  return env.STATE.get(env.STATE.idFromName("victorian-gothic-youtube"));
}
function authorized(request, env) {
  const supplied = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  return safeEqual(supplied, env.ADMIN_TOKEN);
}
async function googleTokenRefresh(env, refreshToken) {
  const body = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    client_secret: env.GOOGLE_CLIENT_SECRET,
    refresh_token: refreshToken,
    grant_type: "refresh_token"
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || data.error || "Google token refresh failed");
  return data;
}

export class StateStore extends DurableObject {
  async saveOAuthState(state) {
    await this.ctx.storage.put("oauth_state", { value: state, expires: Date.now() + 10 * 60 * 1000 });
  }
  async consumeOAuthState(state) {
    const saved = await this.ctx.storage.get("oauth_state");
    await this.ctx.storage.delete("oauth_state");
    return !!saved && saved.expires > Date.now() && safeEqual(saved.value, state);
  }
  async saveTokens(tokens) {
    const previous = await this.ctx.storage.get("google_tokens");
    await this.ctx.storage.put("google_tokens", {
      refresh_token: tokens.refresh_token || previous?.refresh_token,
      access_token: tokens.access_token || previous?.access_token || "",
      expires_at: Date.now() + Math.max(60, Number(tokens.expires_in) || 3600) * 1000
    });
    await this.ctx.storage.put("youtube_page_token", "");
    await this.ctx.storage.put("youtube_live_chat_id", "");
    await this.ctx.storage.put("youtube_video_id", "");
    await this.ctx.storage.put("youtube_last_stats_fetch_at", 0);
    await this.ctx.storage.setAlarm(Date.now() + 1000);
  }
  async getTokens() { return await this.ctx.storage.get("google_tokens") || null; }
  async saveAccessToken(accessToken, expiresIn) {
    const current = await this.getTokens();
    if (!current) return;
    current.access_token = accessToken;
    current.expires_at = Date.now() + Math.max(60, Number(expiresIn) || 3600) * 1000;
    await this.ctx.storage.put("google_tokens", current);
  }
  async disconnect() {
    await this.ctx.storage.deleteAll();
    for (const socket of this.ctx.getWebSockets()) {
      try { socket.send(JSON.stringify({ type: "status", connected: false })); socket.close(1000, "Disconnected"); } catch (_) {}
    }
    return true;
  }
  async status() {
    const tokens = await this.getTokens();
    const channel = await this.ctx.storage.get("youtube_channel");
    return { connected: !!tokens?.refresh_token, channel: channel || null };
  }
  async setChannel(channel) { await this.ctx.storage.put("youtube_channel", channel); }
  async getChannel() { return await this.ctx.storage.get("youtube_channel") || null; }
  async sendTestAlert(kind) {
    return this.broadcast({ type: "test-alert", kind });
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/connect") {
      if (request.headers.get("Upgrade") !== "websocket") return new Response("WebSocket upgrade required", { status: 426 });
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      server.send(JSON.stringify({ type: "status", connected: !!(await this.getTokens())?.refresh_token }));
      await this.ctx.storage.setAlarm(Date.now() + 1000);
      return new Response(null, { status: 101, webSocket: client });
    }
    return new Response("Not found", { status: 404 });
  }

  async webSocketMessage(_socket, _message) {}
  async webSocketClose() {}
  async webSocketError() {}

  async alarm() {
    const sockets = this.ctx.getWebSockets();
    const tokens = await this.getTokens();
    if (!tokens?.refresh_token || sockets.length === 0) return;
    try {
      let accessToken = tokens.access_token;
      if (!accessToken || tokens.expires_at < Date.now() + 60_000) {
        const refreshed = await googleTokenRefresh(this.env, tokens.refresh_token);
        accessToken = refreshed.access_token;
        await this.saveAccessToken(accessToken, refreshed.expires_in);
      }
      const headers = { Authorization: "Bearer " + accessToken };
      let channel = await this.getChannel();
      if (!channel) {
        const channelResponse = await fetch("https://youtube.googleapis.com/youtube/v3/channels?part=snippet%2Cstatistics&mine=true", { headers });
        const channelData = await channelResponse.json();
        if (!channelResponse.ok) throw new Error(channelData.error?.message || "Unable to read the connected YouTube channel");
        const mine = channelData.items?.[0];
        if (mine) {
          channel = {
            id: String(mine.id || ""),
            title: String(mine.snippet?.title || "Connected YouTube channel").slice(0, 120),
            subscriberCount: mine.statistics?.hiddenSubscriberCount ? null : (mine.statistics?.subscriberCount ?? null)
          };
          await this.setChannel(channel);
          this.broadcast({ type: "channel", channel });
        }
      }
      let liveChatId = await this.ctx.storage.get("youtube_live_chat_id");
      let videoId = await this.ctx.storage.get("youtube_video_id");
      if (!liveChatId) {
        const broadcastResponse = await fetch("https://youtube.googleapis.com/youtube/v3/liveBroadcasts?part=id%2Csnippet&broadcastStatus=active&mine=true", { headers });
        const broadcastData = await broadcastResponse.json();
        if (!broadcastResponse.ok) throw new Error(broadcastData.error?.message || "Unable to find active YouTube livestream");
        const active = (broadcastData.items || []).find(item => item.snippet?.liveChatId);
        if (!active) {
          this.broadcast({ type: "status", connected: true, live: false, message: "Waiting for an active YouTube livestream" });
          await this.ctx.storage.setAlarm(Date.now() + 60000);
          return;
        }
        liveChatId = active.snippet.liveChatId;
        videoId = active.id;
        await this.ctx.storage.put("youtube_live_chat_id", liveChatId);
        await this.ctx.storage.put("youtube_video_id", videoId);
        await this.ctx.storage.put("youtube_page_token", "");
        await this.ctx.storage.put("youtube_last_stats_fetch_at", 0);
        this.broadcast({ type: "status", connected: true, live: true });
      }
      const pageToken = await this.ctx.storage.get("youtube_page_token") || "";
      const params = new URLSearchParams({ part: "id,snippet,authorDetails", liveChatId, maxResults: "200" });
      if (pageToken) params.set("pageToken", pageToken);
      const chatResponse = await fetch("https://youtube.googleapis.com/youtube/v3/liveChat/messages?" + params.toString(), { headers });
      const chatData = await chatResponse.json();
      if (!chatResponse.ok) {
        const apiReasons = (chatData.error?.errors || []).map(item => item.reason);
        if (apiReasons.includes("quotaExceeded")) throw new Error("YOUTUBE_QUOTA_EXCEEDED: YouTube daily API quota is exhausted; pausing chat requests temporarily.");
        if (apiReasons.includes("rateLimitExceeded")) throw new Error("YOUTUBE_RATE_LIMITED: YouTube asked the client to slow down.");
        if (apiReasons.includes("liveChatEnded") || chatData.error?.code === 404) {
          await this.ctx.storage.put("youtube_live_chat_id", "");
          await this.ctx.storage.put("youtube_video_id", "");
          await this.ctx.storage.put("youtube_page_token", "");
          await this.ctx.storage.put("youtube_last_stats_fetch_at", 0);
          this.broadcast({ type: "status", connected: true, live: false, message: "Livestream ended; waiting for the next one" });
          await this.ctx.storage.setAlarm(Date.now() + 60000);
          return;
        }
        throw new Error(chatData.error?.message || "YouTube Live Chat request failed");
      }
      await this.ctx.storage.put("youtube_page_token", chatData.nextPageToken || "");
      for (const item of chatData.items || []) {
        const author = item.authorDetails || {};
        const snippet = item.snippet || {};
        const text = snippet.displayMessage || snippet.textMessageDetails?.messageText || "";
        this.broadcast({
          type: "chat",
          message: {
            id: item.id,
            text: String(text).slice(0, 2000),
            authorName: String(author.displayName || "YouTube viewer").slice(0, 100),
            authorPhoto: String(author.profileImageUrl || ""),
            authorChannelId: String(author.channelId || ""),
            publishedAt: snippet.publishedAt || "",
            isModerator: !!author.isChatModerator,
            isOwner: !!author.isChatOwner,
            isMember: !!author.isChatSponsor,
            isVerified: !!author.isVerified
          }
        });
      }
      // Like totals change much less often than chat. Refresh at most once per minute
      // so videos.list does not consume one quota unit on every chat poll.
      const lastStatsFetchAt = Number(await this.ctx.storage.get("youtube_last_stats_fetch_at")) || 0;
      if (videoId && Date.now() - lastStatsFetchAt >= 60_000) {
        await this.ctx.storage.put("youtube_last_stats_fetch_at", Date.now());
        const videoResponse = await fetch("https://youtube.googleapis.com/youtube/v3/videos?part=statistics&id=" + encodeURIComponent(videoId), { headers });
        const videoData = await videoResponse.json();
        const stats = videoData.items?.[0]?.statistics;
        if (videoResponse.ok && stats) this.broadcast({ type: "stats", likeCount: stats.likeCount ?? null });
      }
      // A 15-second floor reduces quota use while still honoring YouTube's required minimum polling interval.
      // Do not cap the server interval: polling earlier than pollingIntervalMillis is not allowed.
      const interval = Math.max(15000, Number(chatData.pollingIntervalMillis) || 5000);
      await this.ctx.storage.setAlarm(Date.now() + interval);
    } catch (error) {
      const message = String(error?.message || "YouTube connection error");
      this.broadcast({ type: "error", message: message.slice(0, 240) });
      // Avoid burning quota on a daily quota failure; transient rate limits get a shorter cooldown.
      const retryDelay = message.includes("YOUTUBE_QUOTA_EXCEEDED")
        ? 60 * 60 * 1000
        : message.includes("YOUTUBE_RATE_LIMITED")
          ? 2 * 60 * 1000
          : 30 * 1000;
      await this.ctx.storage.setAlarm(Date.now() + retryDelay);
    }
  }

  broadcast(data) {
    const message = JSON.stringify(data);
    let delivered = 0;
    for (const socket of this.ctx.getWebSockets()) {
      try { socket.send(message); delivered += 1; } catch (_) {}
    }
    return delivered;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return cors(request, new Response(null, { status: 204 }));
    if (url.pathname === "/health") return cors(request, json({ ok: true, service: "victorian-gothic-youtube", oauthConfigured: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) }));
    if (url.pathname === "/oauth/callback" && request.method === "GET") {
      const code = url.searchParams.get("code") || "";
      const state = url.searchParams.get("state") || "";
      const stub = stateStore(env);
      if (!code || !state || !(await stub.consumeOAuthState(state))) return cors(request, json({ error: "Invalid or expired OAuth state." }, 400));
      if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return cors(request, json({ error: "Google OAuth credentials are not configured yet." }, 503));
      const redirectUri = new URL("/oauth/callback", url.origin).href;
      const body = new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri, grant_type: "authorization_code" });
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body });
      const tokenData = await tokenResponse.json();
      if (!tokenResponse.ok) return cors(request, json({ error: tokenData.error_description || tokenData.error || "Google token exchange failed" }, 400));
      await stub.saveTokens(tokenData);
      return cors(request, new Response("<!doctype html><meta charset=utf-8><title>YouTube connected</title><body style='background:#100d10;color:#eee3e8;font:18px Georgia;padding:40px'><h1>Victorian Gothic</h1><p>YouTube authorization received. You may close this tab and return to the Control Panel.</p></body>", { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }));
    }
    if (url.pathname === "/oauth/start" && request.method === "POST") {
      if (!authorized(request, env)) return cors(request, json({ error: "Unauthorized" }, 401));
      if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return cors(request, json({ error: "Google OAuth Client ID and Client Secret must be configured first." }, 503));
      const state = randomToken(24);
      await stateStore(env).saveOAuthState(state);
      const redirectUri = new URL("/oauth/callback", url.origin).href;
      const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      auth.search = new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "https://www.googleapis.com/auth/youtube.readonly",
        access_type: "offline",
        prompt: "consent",
        include_granted_scopes: "true",
        state
      }).toString();
      return cors(request, json({ authorizationUrl: auth.href }));
    }
    if (url.pathname === "/api/status" && request.method === "GET") {
      if (!authorized(request, env)) return cors(request, json({ error: "Unauthorized" }, 401));
      return cors(request, json(await stateStore(env).status()));
    }
    if (url.pathname === "/api/disconnect" && request.method === "POST") {
      if (!authorized(request, env)) return cors(request, json({ error: "Unauthorized" }, 401));
      await stateStore(env).disconnect();
      return cors(request, json({ disconnected: true }));
    }
    if (url.pathname === "/api/test-alert" && request.method === "POST") {
      if (!authorized(request, env)) return cors(request, json({ error: "Unauthorized" }, 401));
      let payload;
      try { payload = await request.json(); } catch (_) {
        return cors(request, json({ error: "A JSON request body is required." }, 400));
      }
      const kind = payload?.kind;
      if (kind !== "subscriber" && kind !== "like") {
        return cors(request, json({ error: "kind must be subscriber or like." }, 400));
      }
      const connectedClients = await stateStore(env).sendTestAlert(kind);
      if (connectedClients < 1) {
        return cors(request, json({
          error: "No OBS overlay is connected. Update the OBS Browser Source URL with the Viewer Token and make sure the source is active.",
          connectedClients: 0
        }, 409));
      }
      return cors(request, json({ sent: true, kind, connectedClients }));
    }
    if (url.pathname === "/ws") {
      const token = url.searchParams.get("token") || "";
      if (!safeEqual(token, env.VIEWER_TOKEN)) return new Response("Unauthorized", { status: 401 });
      const id = env.STATE.idFromName("victorian-gothic-youtube");
      return env.STATE.get(id).fetch(new Request("https://state.internal/connect", { headers: { Upgrade: "websocket" } }));
    }
    return cors(request, json({ error: "Not found" }, 404));
  }
};