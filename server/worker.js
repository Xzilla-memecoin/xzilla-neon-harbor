// Relay for co-op rooms. It only passes messages between the players of one room and stores nothing.
// The host's browser runs the match. Host -> relay: "*" (everyone) or a guest number, then the message. Relay -> host: guest number, then the message.
import { DurableObject } from 'cloudflare:workers';
const MAX = 4, SIZE = 60000, RATE = 90;                             // players in a room, characters per message, messages a second
const allowed = o => o === 'https://xzilla-memecoin.github.io' || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o || '');

export default {
  fetch(req, env) {
    const m = new URL(req.url).pathname.match(/^\/room\/([A-HJ-NP-Z2-9]{5})$/);
    if (!m) return new Response('XZILLA: NEON HARBOR relay', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket only', { status: 426 });
    if (!allowed(req.headers.get('Origin'))) return new Response('Forbidden', { status: 403 });
    return env.ROOMS.getByName(m[1]).fetch(req);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rate = new Map(); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'q')); }
  open() { return this.ctx.getWebSockets().filter(w => w.readyState === 1 && w.deserializeAttachment()).map(w => ({ w, id: w.deserializeAttachment().id })); }
  async fetch(req) {
    const host = new URL(req.url).searchParams.has('host'), all = this.open(), [client, ws] = Object.values(new WebSocketPair());
    const why = host ? (all.length ? [4412, 'code taken'] : null) : !all.some(o => o.id === 0) ? [4404, 'no such room'] : all.length >= MAX ? [4409, 'room full'] : null;
    this.ctx.acceptWebSocket(ws);
    if (why) this.end(ws, ...why);
    else { let id = 0; if (!host) while (all.some(o => o.id === id)) id++; ws.serializeAttachment({ id }); if (id) this.send(all.find(o => o.id === 0).w, id + '{"k":"join"}'); }
    return new Response(null, { status: 101, webSocket: client });
  }
  end(w, c, why) { this.send(w, `{"k":"bye","c":${c}}`); try { w.close(c, why); } catch (_) {} }   // the reason also goes as a message: it arrives sooner
  send(w, m) { try { w.send(m); } catch (_) {} }
  webSocketMessage(ws, msg) {
    const at = ws.deserializeAttachment(); if (!at) return; const now = Date.now(), r = this.rate.get(at.id) || { t: now, n: 0 }; if (now - r.t > 1000) { r.t = now; r.n = 0; } r.n++; this.rate.set(at.id, r);
    if (typeof msg !== 'string' || msg.length > SIZE || r.n > RATE) return this.end(ws, 4429, 'too much');
    if (at.id === 0) { const to = msg[0], body = msg.slice(1); for (const o of this.open()) if (o.id && (to === '*' || +to === o.id)) this.send(o.w, body); }
    else { const h = this.open().find(o => o.id === 0); if (h) this.send(h.w, at.id + msg); }
  }
  webSocketClose(ws) { this.gone(ws); }
  webSocketError(ws) { this.gone(ws); }
  gone(ws) {
    const at = ws.deserializeAttachment(); if (!at) return; ws.serializeAttachment(null); try { ws.close(1000); } catch (_) {}
    if (at.id === 0) for (const o of this.open()) this.end(o.w, 4410, 'host left'); else { const h = this.open().find(o => o.id === 0); if (h) this.send(h.w, at.id + '{"k":"left"}'); }
  }
}
