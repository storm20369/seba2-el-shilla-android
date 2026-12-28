---
title: Seba2 El-Shilla
emoji: 🏎️
colorFrom: red
colorTo: blue
sdk: docker
app_port: 7860
pinned: false
short_description: 3D multiplayer street racing game
---

# سباق الشلة — Seba2 El-Shilla

3D multiplayer street racing game: Three.js renderer, Rapier vehicle physics,
Node.js + Socket.IO room server, Arabic/English UI.

This Space runs the race server and serves the web client on the same port.
The Android app (WebView client) connects to this server for online rooms.

Run locally:

```bash
npm install
npm start   # http://localhost:7860
```
