// Peer-to-peer rooms over WebRTC (PeerJS).
// The player who creates the room is the relay: they hold the room state and
// broadcast every car's transform to everyone in the room. No game server is
// needed, so the same code runs in the browser and inside the Android app.
const ID_PREFIX = 'seba2elshilla-';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ICE = {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  }
};

function randomCode(len = 4) {
  let out = '';
  for (let i = 0; i < len; i++) out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return out;
}

function emptyState() {
  return { x: 0, y: 2, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, speed: 0, cp: -1, lap: 0, finished: false, time: 0 };
}

export class Network {
  constructor() {
    this.peer = null;
    this.isHost = false;
    this.code = null;
    this.playerId = null;
    this.room = null;
    this.handlers = new Map();
    this.connections = new Map();
    this.hostConn = null;
    this.states = new Map();
    this.loop = null;
    this.order = [];
    this.connecting = false;
  }

  on(event, fn) {
    this.handlers.set(event, fn);
    return this;
  }

  emitLocal(event, payload) {
    const fn = this.handlers.get(event);
    if (fn) fn(payload);
  }

  static available() {
    return typeof window.Peer === 'function';
  }

  makePeer(id) {
    if (!Network.available()) throw new Error('PEERJS_MISSING');
    return new window.Peer(id, { ...ICE, debug: 0 });
  }

  createRoom(profile, mapId, laps, cb) {
    this.leave();
    this.code = randomCode(4);
    this.isHost = true;
    this.playerId = 'host';
    this.room = {
      code: this.code,
      mapId: mapId || 'city',
      laps: laps || 2,
      hostId: 'host',
      status: 'lobby',
      startedAt: 0,
      players: [{ id: 'host', name: profile.name, carId: profile.carId, color: profile.color, ready: true, connected: true }]
    };
    this.states.set('host', emptyState());
    let done = false;
    const finish = (res) => {
      if (done) return;
      done = true;
      if (cb) cb(res);
    };
    try {
      this.peer = this.makePeer(ID_PREFIX + this.code);
    } catch (err) {
      finish({ ok: false, error: 'PEER_UNAVAILABLE' });
      return;
    }
    this.peer.on('open', () => {
      this.emitLocal('connect', null);
      finish({ ok: true, playerId: 'host', room: this.room });
      this.startHostLoop();
    });
    this.peer.on('connection', (conn) => this.handleIncoming(conn));
    this.peer.on('error', (err) => {
      const type = err && err.type;
      if (type === 'unavailable-id') {
        this.code = randomCode(4);
        this.room.code = this.code;
        this.peer.destroy();
        try {
          this.peer = this.makePeer(ID_PREFIX + this.code);
          this.peer.on('open', () => {
            this.emitLocal('connect', null);
            finish({ ok: true, playerId: 'host', room: this.room });
            this.startHostLoop();
          });
          this.peer.on('connection', (conn) => this.handleIncoming(conn));
        } catch (e) {
          finish({ ok: false, error: 'PEER_UNAVAILABLE' });
        }
        return;
      }
      finish({ ok: false, error: type || 'PEER_ERROR' });
      this.emitLocal('disconnect', null);
    });
    setTimeout(() => finish({ ok: false, error: 'TIMEOUT' }), 15000);
  }

  handleIncoming(conn) {
    conn.on('data', (raw) => {
      const msg = raw && typeof raw === 'object' ? raw : null;
      if (!msg) return;
      if (msg.t === 'join') {
        const id = 'p' + (this.room.players.length + 1) + Math.random().toString(36).slice(2, 5);
        conn.metadata = { playerId: id };
        this.connections.set(id, conn);
        this.room.players.push({
          id,
          name: String(msg.profile && msg.profile.name || 'لاعب').slice(0, 16),
          carId: msg.profile && msg.profile.carId || 'supercar',
          color: msg.profile && msg.profile.color || '#c92a2a',
          ready: false,
          connected: true
        });
        this.states.set(id, emptyState());
        conn.send({ t: 'welcome', playerId: id, room: this.room });
        this.broadcastLobby();
      } else if (msg.t === 'event') {
        const payload = { from: id, kind: msg.kind, data: msg.data };
        this.broadcast({ t: 'event', from: id, kind: msg.kind, data: msg.data }, id);
        this.emitLocal('event', payload);
      } else if (msg.t === 'state') {
        const id = conn.metadata && conn.metadata.playerId;
        if (id && msg.s) this.states.set(id, { ...this.states.get(id), ...msg.s });
      } else if (msg.t === 'profile') {
        const id = conn.metadata && conn.metadata.playerId;
        const p = this.room.players.find((x) => x.id === id);
        if (p && msg.p) {
          if (msg.p.name) p.name = String(msg.p.name).slice(0, 16);
          if (msg.p.carId) p.carId = msg.p.carId;
          if (msg.p.color) p.color = msg.p.color;
          if (typeof msg.p.ready === 'boolean') p.ready = msg.p.ready;
          this.broadcastLobby();
        }
      } else if (msg.t === 'finish') {
        const id = conn.metadata && conn.metadata.playerId;
        const p = this.room.players.find((x) => x.id === id);
        if (p && !this.order.find((o) => o.id === id)) {
          this.order.push({ id, name: p.name, time: Number(msg.time) || 0 });
          this.broadcast({ t: 'order', order: this.order });
          this.emitLocal('finished', { order: this.order, playerId: id });
        }
      }
    });
    conn.on('close', () => {
      const id = conn.metadata && conn.metadata.playerId;
      if (!id) return;
      this.connections.delete(id);
      const p = this.room.players.find((x) => x.id === id);
      if (p) p.connected = false;
      this.broadcastLobby();
    });
  }

  broadcast(msg, exceptId) {
    for (const [id, conn] of this.connections) {
      if (id === exceptId) continue;
      try {
        if (conn.open) conn.send(msg);
      } catch (err) {
        /* connection dropped */
      }
    }
  }

  broadcastLobby() {
    this.broadcast({ t: 'lobby', room: this.room });
    this.emitLocal('lobby', this.room);
  }

  startHostLoop() {
    if (this.loop) clearInterval(this.loop);
    this.loop = setInterval(() => {
      if (!this.room || this.room.status !== 'racing') return;
      const players = this.room.players.map((p) => ({
        id: p.id,
        name: p.name,
        carId: p.carId,
        color: p.color,
        ...(this.states.get(p.id) || emptyState())
      }));
      this.broadcast({ t: 'snap', players, status: this.room.status });
      this.emitLocal('snapshot', { players, status: this.room.status });
    }, 50);
  }

  joinRoom(code, profile, cb) {
    this.leave();
    this.isHost = false;
    this.code = String(code || '').trim().toUpperCase();
    let done = false;
    const finish = (res) => {
      if (done) return;
      done = true;
      if (cb) cb(res);
    };
    try {
      this.peer = this.makePeer();
    } catch (err) {
      finish({ ok: false, error: 'PEER_UNAVAILABLE' });
      return;
    }
    const timeout = setTimeout(() => finish({ ok: false, error: 'TIMEOUT' }), 16000);
    this.peer.on('open', () => {
      this.emitLocal('connect', null);
      const conn = this.peer.connect(ID_PREFIX + this.code, { reliable: true, serialization: 'json' });
      this.hostConn = conn;
      conn.on('open', () => {
        conn.send({ t: 'join', profile });
      });
      conn.on('data', (raw) => {
        const msg = raw && typeof raw === 'object' ? raw : null;
        if (!msg) return;
        if (msg.t === 'welcome') {
          clearTimeout(timeout);
          this.playerId = msg.playerId;
          this.room = msg.room;
          finish({ ok: true, playerId: msg.playerId, room: msg.room });
          this.emitLocal('lobby', msg.room);
        } else if (msg.t === 'lobby') {
          this.room = msg.room;
          this.emitLocal('lobby', msg.room);
        } else if (msg.t === 'start') {
          this.room.status = 'racing';
          this.emitLocal('start', msg.payload);
        } else if (msg.t === 'event') {
          this.emitLocal('event', { from: msg.from, kind: msg.kind, data: msg.data });
        } else if (msg.t === 'snap') {
          this.emitLocal('snapshot', { players: msg.players, status: msg.status });
        } else if (msg.t === 'order') {
          this.emitLocal('finished', { order: msg.order });
        }
      });
      conn.on('close', () => {
        this.emitLocal('disconnect', null);
      });
      conn.on('error', () => {
        finish({ ok: false, error: 'CONNECTION_FAILED' });
      });
    });
    this.peer.on('error', (err) => {
      clearTimeout(timeout);
      const type = err && err.type;
      finish({ ok: false, error: type === 'peer-unavailable' ? 'ROOM_NOT_FOUND' : (type || 'PEER_ERROR') });
    });
  }

  quickMatch() {
    return false;
  }

  updateProfile(profile) {
    if (this.isHost) {
      const me = this.room && this.room.players.find((p) => p.id === 'host');
      if (me) {
        if (profile.name) me.name = String(profile.name).slice(0, 16);
        if (profile.carId) me.carId = profile.carId;
        if (profile.color) me.color = profile.color;
      }
      if (this.room) this.broadcastLobby();
    } else if (this.hostConn && this.hostConn.open) {
      this.hostConn.send({ t: 'profile', p: profile });
    }
  }

  startRace(cb) {
    if (!this.isHost) {
      if (cb) cb({ ok: false, error: 'NOT_HOST' });
      return;
    }
    this.room.status = 'racing';
    this.room.startedAt = Date.now();
    this.order = [];
    for (const id of this.states.keys()) this.states.set(id, emptyState());
    const payload = { startedAt: this.room.startedAt, mapId: this.room.mapId, laps: this.room.laps };
    this.broadcast({ t: 'start', payload });
    this.emitLocal('start', payload);
    if (cb) cb({ ok: true });
  }

  sendEvent(kind, data) {
    if (this.isHost) {
      this.broadcast({ t: 'event', from: 'host', kind, data });
      this.emitLocal('event', { from: 'host', kind, data });
    } else if (this.hostConn && this.hostConn.open) {
      this.hostConn.send({ t: 'event', kind, data });
    }
  }

  sendState(state) {
    if (this.isHost) {
      this.states.set('host', { ...this.states.get('host'), ...state });
    } else if (this.hostConn && this.hostConn.open) {
      this.hostConn.send({ t: 'state', s: state });
    }
  }

  sendFinish(time) {
    if (this.isHost) {
      if (!this.order.find((o) => o.id === 'host')) {
        const me = this.room.players.find((p) => p.id === 'host');
        this.order.push({ id: 'host', name: me ? me.name : 'host', time });
        this.broadcast({ t: 'order', order: this.order });
        this.emitLocal('finished', { order: this.order, playerId: 'host' });
      }
    } else if (this.hostConn && this.hostConn.open) {
      this.hostConn.send({ t: 'finish', time });
    }
  }

  leave() {
    if (this.loop) clearInterval(this.loop);
    this.loop = null;
    if (this.connections) {
      for (const conn of this.connections.values()) {
        try {
          conn.close();
        } catch (err) {
          /* already closed */
        }
      }
      this.connections.clear();
    }
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch (err) {
        /* already closed */
      }
      this.hostConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch (err) {
        /* already destroyed */
      }
      this.peer = null;
    }
    this.room = null;
    this.playerId = null;
    this.states = new Map();
    this.order = [];
  }
}
