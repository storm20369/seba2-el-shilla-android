'use strict';

const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { RoomManager } = require('./rooms');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT || 7860);

const app = express();
app.disable('x-powered-by');
app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'], maxAge: '1h' }));
app.use('/vendor/three', express.static(path.join(ROOT, 'node_modules/three'), { maxAge: '7d' }));
app.use('/vendor/rapier', express.static(path.join(ROOT, 'node_modules/@dimforge/rapier3d-compat'), { maxAge: '7d' }));
app.use('/vendor/socket.io', express.static(path.join(ROOT, 'node_modules/socket.io/client-dist'), { maxAge: '7d' }));

app.get('/healthz', (_req, res) => res.json({ ok: true, up: process.uptime() }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  pingInterval: 10000,
  pingTimeout: 20000
});

const rooms = new RoomManager(io);

let nextPlayerId = 1;
const makePlayerId = () => `p${nextPlayerId++}_${Math.random().toString(36).slice(2, 8)}`;

io.on('connection', (socket) => {
  socket.data.playerId = makePlayerId();

  socket.on('room:create', (payload, cb) => {
    const data = payload && typeof payload === 'object' ? payload : {};
    try {
      const room = rooms.create(socket, data);
      if (typeof cb === 'function') cb({ ok: true, playerId: socket.data.playerId, room: room.lobbyState() });
    } catch (err) {
      if (typeof cb === 'function') cb({ ok: false, error: 'CREATE_FAILED' });
    }
  });

  socket.on('room:join', (payload, cb) => {
    const data = payload && typeof payload === 'object' ? payload : {};
    const result = rooms.join(socket, data.code, data);
    if (typeof cb === 'function') {
      cb(result.ok
        ? { ok: true, playerId: socket.data.playerId, room: result.room.lobbyState() }
        : { ok: false, error: result.error });
    }
  });

  socket.on('room:rejoin', (payload, cb) => {
    const data = payload && typeof payload === 'object' ? payload : {};
    const result = rooms.rejoin(socket, data.code, String(data.playerId || ''));
    if (typeof cb === 'function') {
      cb(result.ok
        ? { ok: true, playerId: socket.data.playerId, room: result.room.lobbyState() }
        : { ok: false, error: result.error });
    }
  });

  socket.on('room:quick', (payload, cb) => {
    const data = payload && typeof payload === 'object' ? payload : {};
    const open = [...rooms.rooms.values()].find((r) => r.status === 'lobby' && r.players.size > 0 && r.players.size < 8);
    const result = open ? rooms.join(socket, open.code, data) : { ok: true, room: rooms.create(socket, data) };
    if (typeof cb === 'function') {
      cb(result.ok
        ? { ok: true, playerId: socket.data.playerId, room: result.room.lobbyState() }
        : { ok: false, error: result.error });
    }
  });

  socket.on('player:update', (payload) => {
    const code = rooms.socketRoom.get(socket.id);
    if (!code) return;
    const room = rooms.rooms.get(code);
    if (!room) return;
    const player = room.player(socket.data.playerId);
    if (!player) return;
    const data = payload && typeof payload === 'object' ? payload : {};
    if (typeof data.name === 'string') player.name = data.name.slice(0, 18);
    if (typeof data.carId === 'string') player.carId = data.carId.slice(0, 24);
    if (typeof data.color === 'string') player.color = data.color.slice(0, 12);
    if (typeof data.ready === 'boolean') player.ready = data.ready;
    rooms.broadcastLobby(room);
  });

  socket.on('race:start', (cb) => {
    const result = rooms.startRace(socket);
    if (typeof cb === 'function') cb(result);
  });

  socket.on('race:state', (state) => {
    if (state && typeof state === 'object') rooms.updateState(socket, state);
  });

  socket.on('race:finish', (payload) => {
    const data = payload && typeof payload === 'object' ? payload : {};
    rooms.finish(socket, data.time);
  });

  socket.on('room:leave', () => rooms.leave(socket));

  socket.on('disconnect', () => rooms.markDisconnected(socket));
});

setInterval(() => rooms.broadcastSnapshots(), 50);
setInterval(() => rooms.sweep(), 15000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Seba2 El-Shilla server listening on ${PORT}`);
});
