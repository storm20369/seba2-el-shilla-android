'use strict';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 8;
const RECONNECT_GRACE_MS = 45000;

function randomCode(len) {
  let out = '';
  for (let i = 0; i < len; i++) out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return out;
}

function clampNum(v, min, max, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

class Room {
  constructor(code, options) {
    this.code = code;
    this.mapId = typeof options.mapId === 'string' ? options.mapId.slice(0, 24) : 'city';
    this.laps = clampNum(options.laps, 1, 5, 2);
    this.hostId = options.hostId || null;
    this.players = new Map();
    this.status = 'lobby';
    this.startedAt = 0;
    this.finishOrder = [];
    this.createdAt = Date.now();
    this.emptySince = 0;
  }

  addPlayer(player) {
    this.players.set(player.id, {
      id: player.id,
      name: player.name,
      carId: player.carId,
      color: player.color,
      ready: false,
      connected: true,
      disconnectedAt: 0,
      state: { x: 0, y: 2, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, speed: 0, cp: -1, lap: 0, finished: false, time: 0 },
      joinedAt: Date.now()
    });
    if (!this.hostId) this.hostId = player.id;
  }

  player(id) {
    return this.players.get(id) || null;
  }

  removePlayer(id) {
    this.players.delete(id);
    if (this.hostId === id) {
      const next = this.players.values().next();
      this.hostId = next.done ? null : next.value.id;
    }
    if (this.players.size === 0) this.emptySince = Date.now();
  }

  playerCount() {
    return this.players.size;
  }

  lobbyState() {
    return {
      code: this.code,
      mapId: this.mapId,
      laps: this.laps,
      hostId: this.hostId,
      status: this.status,
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        carId: p.carId,
        color: p.color,
        ready: p.ready,
        connected: p.connected
      }))
    };
  }

  snapshot() {
    const players = [];
    for (const p of this.players.values()) {
      players.push({ id: p.id, ...p.state, connected: p.connected });
    }
    return { status: this.status, startedAt: this.startedAt, players, finishOrder: this.finishOrder };
  }
}

class RoomManager {
  constructor(io) {
    this.io = io;
    this.rooms = new Map();
    this.socketRoom = new Map();
  }

  newCode() {
    let code = randomCode(4);
    let guard = 0;
    while (this.rooms.has(code) && guard++ < 500) code = randomCode(4);
    return code;
  }

  create(socket, payload) {
    const code = this.newCode();
    const room = new Room(code, {
      mapId: payload.mapId,
      laps: payload.laps,
      hostId: socket.data.playerId
    });
    this.rooms.set(code, room);
    this.join(socket, code, payload);
    return room;
  }

  join(socket, code, payload) {
    const room = this.rooms.get(String(code || '').toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    if (room.players.size >= MAX_PLAYERS && !room.players.has(socket.data.playerId)) {
      return { ok: false, error: 'ROOM_FULL' };
    }
    this.leave(socket, true);
    room.addPlayer({
      id: socket.data.playerId,
      name: String(payload.name || 'Player').slice(0, 18),
      carId: String(payload.carId || 'supercar').slice(0, 24),
      color: String(payload.color || '#e03131').slice(0, 12)
    });
    socket.join(room.code);
    this.socketRoom.set(socket.id, room.code);
    this.broadcastLobby(room);
    return { ok: true, room };
  }

  rejoin(socket, code, playerId) {
    const room = this.rooms.get(String(code || '').toUpperCase());
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    const player = room.player(playerId);
    if (!player) return { ok: false, error: 'PLAYER_GONE' };
    socket.data.playerId = playerId;
    player.connected = true;
    player.disconnectedAt = 0;
    socket.join(room.code);
    this.socketRoom.set(socket.id, room.code);
    this.broadcastLobby(room);
    return { ok: true, room };
  }

  leave(socket, silent) {
    const code = this.socketRoom.get(socket.id);
    if (!code) return;
    const room = this.rooms.get(code);
    this.socketRoom.delete(socket.id);
    socket.leave(code);
    if (!room) return;
    room.removePlayer(socket.data.playerId);
    if (room.players.size === 0) {
      this.rooms.delete(code);
      return;
    }
    if (!silent) this.broadcastLobby(room);
  }

  markDisconnected(socket) {
    const code = this.socketRoom.get(socket.id);
    if (!code) return;
    const room = this.rooms.get(code);
    this.socketRoom.delete(socket.id);
    if (!room) return;
    const player = room.player(socket.data.playerId);
    if (!player) return;
    player.connected = false;
    player.disconnectedAt = Date.now();
    this.broadcastLobby(room);
  }

  broadcastLobby(room) {
    this.io.to(room.code).emit('lobby', room.lobbyState());
  }

  startRace(socket) {
    const room = this.rooms.get(this.socketRoom.get(socket.id));
    if (!room) return { ok: false, error: 'NO_ROOM' };
    if (room.hostId !== socket.data.playerId) return { ok: false, error: 'NOT_HOST' };
    if (room.players.size < 1) return { ok: false, error: 'EMPTY' };
    room.status = 'racing';
    room.startedAt = Date.now();
    room.finishOrder = [];
    for (const p of room.players.values()) {
      p.state = { x: 0, y: 2, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, speed: 0, cp: -1, lap: 0, finished: false, time: 0 };
    }
    this.io.to(room.code).emit('race:start', { startedAt: room.startedAt, mapId: room.mapId, laps: room.laps });
    return { ok: true };
  }

  finish(socket, time) {
    const room = this.rooms.get(this.socketRoom.get(socket.id));
    if (!room) return;
    const player = room.player(socket.data.playerId);
    if (!player || player.state.finished) return;
    player.state.finished = true;
    player.state.time = Math.max(0, Number(time) || 0);
    room.finishOrder.push({ id: player.id, name: player.name, time: player.state.time });
    this.io.to(room.code).emit('race:finished', { order: room.finishOrder, playerId: player.id });
    const allDone = [...room.players.values()].every((p) => p.state.finished);
    if (allDone) {
      room.status = 'finished';
      this.io.to(room.code).emit('race:over', { order: room.finishOrder });
    }
  }

  updateState(socket, state) {
    const room = this.rooms.get(this.socketRoom.get(socket.id));
    if (!room || room.status !== 'racing') return;
    const player = room.player(socket.data.playerId);
    if (!player) return;
    const s = player.state;
    s.x = clampNum(state.x, -5000, 5000, s.x);
    s.y = clampNum(state.y, -100, 800, s.y);
    s.z = clampNum(state.z, -5000, 5000, s.z);
    s.qx = clampNum(state.qx, -1, 1, s.qx);
    s.qy = clampNum(state.qy, -1, 1, s.qy);
    s.qz = clampNum(state.qz, -1, 1, s.qz);
    s.qw = clampNum(state.qw, -1, 1, s.qw);
    s.speed = clampNum(state.speed, 0, 500, 0);
    s.cp = clampNum(state.cp, -1, 500, s.cp);
    s.lap = clampNum(state.lap, 0, 50, s.lap);
  }

  broadcastSnapshots() {
    for (const room of this.rooms.values()) {
      if (room.status === 'racing') this.io.to(room.code).emit('snapshot', room.snapshot());
    }
  }

  sweep() {
    const now = Date.now();
    for (const [code, room] of this.rooms) {
      for (const p of [...room.players.values()]) {
        if (!p.connected && p.disconnectedAt && now - p.disconnectedAt > RECONNECT_GRACE_MS) {
          room.removePlayer(p.id);
        }
      }
      if (room.players.size === 0 && now - room.emptySince > 120000) this.rooms.delete(code);
    }
  }
}

module.exports = { RoomManager, Room, MAX_PLAYERS };
