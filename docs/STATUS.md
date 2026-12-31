# Status — 28 Dec 2026, 15:25 (Cairo)

## Live
- Web build (static HF Space, free): https://kamalkhaled1983-seba2-el-shilla.static.hf.space
  Repo: kamalkhaled1983/seba2-el-shilla (static Space, no binaries; rapier wasm is
  inlined as a data URL by scripts/build-client.mjs).
- Verified in a real browser: menu renders with the city behind it, solo race starts,
  physics 0->140 km/h in 5s, all four wheels in contact, braking works, HUD (Arabic,
  RTL) shows lap/position/time/speed/gear.

## Built
- Three.js client in public/js (cars, world, physics, game, cameras, input, audio,
  i18n, network, ui, main), Node+Socket.IO server in server/ (kept for a future
  dedicated host; the shipped client uses PeerJS P2P rooms instead).
- 6 cars, garage with turntable + 8 colours + specs, city + circuit maps,
  4 cameras, keyboard/touch/tilt, AR+EN, quality presets.
- Android wrapper in android/ (WebViewAssetLoader, package com.storm.seba2elshilla,
  label «سباق الشلة», landscape) with assets copied by scripts/build-client.mjs.
- .github/workflows/build-apk.yml builds the APK and publishes a release.
- docs/apk-build.md, scripts/build-apk.sh.

## Next steps (in order)
1. If the GitHub password arrives (vault link request_XJ7LAYRVGNKAT3II46TG4CN7CLZ2NV3R):
   sign in in the cloud browser, create repo `seba2-el-shilla-android` under
   storm20369, push, let Actions build, report the release APK link.
2. Otherwise finish the local build:
   - SDK ready: /workspace/tools/sdk (platforms/android-34, build-tools/34.0.0,
     platform-tools, licenses). JDK17 at /workspace/tools/jdk. Gradle 8.7 at
     /workspace/tools/gradle/gradle-8.7.
   - Run `bash scripts/build-apk.sh` in chunks of ~110s per bash call; gradle needs
     several calls (daemon + AGP download + compile). APK lands in
     android/app/build/outputs/apk/debug/app-debug.apk and is copied to
     /downloads/seba2-el-shilla-v0.1.apk.
3. Two-phone test of online rooms (PeerJS); verify names, car sync, start, results.
4. Graphics pass: fog is too strong (scene washes out), buildings need windows/detail,
   shadows barely visible.
5. Still missing from his brief: Firebase accounts, mountain map.

## Update 28 Dec 18:50 — local APK build ruled out
This workspace is on a network volume: every file stat is a round trip. Gradles own
re-extraction of the Android platform ran 10+ minutes without finishing and single
directory listings began timing out, so a full Android build cannot complete here.
The APK needs GitHub Actions (workflow is ready in .github/workflows/build-apk.yml).
Vault link for the GitHub password: request_XJ7LAYRVGNKAT3II46TG4CN7CLZ2NV3R
Deliverable today: https://kamalkhaled1983-seba2-el-shilla.static.hf.space

## Update 28 Dec 19:04 — APK shipped
Repo: https://github.com/storm20369/seba2-el-shilla-android (public)
Release v0.1: https://github.com/storm20369/seba2-el-shilla-android/releases/download/v0.1/seba2-el-shilla-v0.1.apk
Built by .github/workflows/build-apk.yml on the first push; every push to main rebuilds
and publishes v0.<run number>. Token for the account is at /workspace/.gh_token (do not
commit it). APK verified: manifest, package com.storm.seba2elshilla, Arabic label in
resources, 34 client assets bundled. Not yet launched on a real Android device.

## Update 29 Dec 16:05 — v0.2
Release: https://github.com/storm20369/seba2-el-shilla-android/releases/download/v0.2/seba2-el-shilla-v0.2.apk
Added: mountain map (public/js/mountain.js), graphics pass (sky/fog/lighting/facades/paint/bloom),
time-of-day setting (day/night/rain). Verified in browser: mountain drive, city facades.
Known gaps: daylight windows stay lit, small seam at the mountain road edge, Firebase not started,
no matchmaking (P2P rooms), two-phone test pending.

## 30 Dec 16:11 — two fixes, held for v0.3
1. Building windows: emissiveIntensity is 0.06 by day and 0.85 at night; setNight updates the
   material so lit windows only show after dark (verified: daytime city shows dark windows).
2. Mountain road: terrain now sits 0.14 m below the road inside the corridor, the ribbon is 1.5 m
   wider and the bumps are non-negative, so the dark seam at the road edge is gone (verified).
Both verified in the browser. NOT released: waiting for enough content for v0.3.
The web preview space already carries them.

## 30 Dec 16:27 — v0.3 shipped
https://github.com/storm20369/seba2-el-shilla-android/releases/download/v0.3/seba2-el-shilla-v0.3.apk
Added: adaptive quality (live preset stepping + Settings toggle), lap/best-lap timing and results
summary, gear-shift sound, sky/fog retune + gradient sky. Verified adaptive stepping (medium->low),
results card in Arabic RTL, audio hook error-free. Horizon band still pale; Firebase still pending.

## v0.7 — stage 3a (people and street vehicles)
- `public/js/npc.js`: NpcSystem with 12 pedestrians (7 on low quality), 5 taxis/tuk-tuks with drivers.
- Robbery on foot: `game.doAction()` (key F / ✊ button) -> `NpcSystem.rob()` within 2.6 m, 60-400 EGP into `game.money`; victim flees or fights back (real damage via `game.damage`).
- Follow lines escalate after 2 s and 5.5 s of staying within 3.6 m; fighters/thugs turn hostile.
- `NpcSystem.stealVehicle()` within 4.5 m: taxi stops, driver line sprite above the car.
- Verified in the live preview: money 0 -> 303, follow lines in order, driver line on the stolen taxi.
- NOT yet: driving a stolen taxi, weapons, police, den/shop/bank, handcuffs, jail.

## v0.8 — stage 3b (stolen vehicles are drivable)
- `carById('taxi')` / `carById('tuktuk')` defs (hidden from the garage menu) with roof sign and 3-wheel mesh.
- `game.takeVehicle(stolen)`: the stolen taxi/tuktuk is removed from traffic and replaced with a real drivable Vehicle at the same spot; the player's old car is parked and the player is put in the stolen one.
- Traffic lane jitter reduced to +/-8 m so taxis stay on the roads.
- Verified deterministically (manual physics steps): sedan 17.7 m/59 km/h, taxi 13.1 m/42, tuktuk 13.9 m/43 in 2.5 s; steal path -> controlMode car, def taxi, 25.6 m/69 km/h; tuktuk 15.4 m/52 km/h.
- Still missing: weapons, police, den/jewellery/bank, handcuffs, jail (stage 4).

## v0.10 — stage 4 (weapons, police, den, shop, bank, handcuffs, jail)
- `public/js/landmarks.js`: police station (93,31), thieves' den (-93,31), jewellery shop (93,-31), bank (-93,-31). Each is a real building: floor, four walls with a 7 m doorway, roof, Arabic sign, colliders. 9 interaction points.
- Weapons: knife (2.8 m, 55 dmg), pistol (45 m, 45 dmg, 24 rounds), machine gun (55 m, 24 dmg, 90 rounds). Pickups in the den and the police station; walk over one to take it. Fire with the 🔫 button or key X; hitscan must be roughly in front; tracer line; NPC `hurt()`/death, killed NPC drops his money to the player.
- Counters: jewellery shop (900-2400) and bank (1500-4000), robbed once each with the ✊ action button.
- Handcuffs pickup at the police station. With cuffs, ✊ jails another player within 2.6 m for 30 s: host-relayed `jail` network event (`Network.sendEvent`), target teleports to the police cell and loses control for 30 s with a countdown pill.
- Verified in the live preview: 9 points, pistol pickup, ammo 24->23, fighter 95->50 hp, shop +1779 money and no second robbery, cuffs picked up, jail target found and self-jail locks controls.
- Still missing: police NPCs that chase wanted players, wanted/heat level, shop alarms, player-vs-player damage from bullets (bullets hit NPCs only).

## v0.11 — stage 5 (police, guards, alarm, loot, player bullets)
- `public/js/police.js`: `PoliceSystem` with `Agent` (cop / guard). Cops spawn at the station, chase at 5.2 m/s and arrest on contact (<2.2 m). Guards stand inside the bank and the jewellery shop and shoot for 9-15 damage every 1.5 s while the alarm is on.
- Wanted level 1-5 (`game.setWanted`), decays one star per 45 s without a new crime. NPC robbery = 1 star, jewellery = 2, bank = 3. Dispatch sends 2 cops, 3 at three stars, max 6.
- Alarm: 20 s window with a blinking red HUD pill; arrest = 30 s jail, all money lost, wanted cleared, cops cleared.
- Respawning loot: robbed counters refill after 120 s, weapon/cuff pickups after 90 s.
- Player bullets: `fire()` also tests remote players; a hit sends a host-relayed `hit` event and the target loses health (death = lose money, respawn in car).
- Verified in the live preview: 4 guards, bank robbery -> wanted 3 + alarm + 3 cops, contact -> arrest, guards did 24 damage, loot respawned, PvP hit landed for 45 with ammo 10->9.
- Still missing: police cars (cops come on foot), wanted level not shared between players, no jail cell door, guards do not move from their post.
