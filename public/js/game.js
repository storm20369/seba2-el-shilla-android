import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { AfterimagePass } from 'three/addons/postprocessing/AfterimagePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GameWorld } from './world.js';
import { buildMountain } from './mountain.js';
import { Vehicle, RemoteCar, initPhysics } from './physics.js';
import { buildCarMesh, carById } from './cars.js';
import { CameraRig } from './cameras.js';
import { InputManager } from './input.js';
import { EngineAudio } from './audio.js';
import { Minimap } from './minimap.js';
import { Character } from './character.js';
import { NpcSystem } from './npc.js';
import { buildLandmarks } from './landmarks.js';
import { PoliceSystem } from './police.js';
import { QUALITY_PRESETS } from './quality.js';

const WEAPONS = {
  knife: { range: 2.8, damage: 55, name: 'سكينة' },
  pistol: { range: 45, damage: 45, name: 'مسدس' },
  machine: { range: 55, damage: 24, name: 'رشاش' }
};

const UP = new THREE.Vector3(0, 1, 0);

export class Game {
  constructor({ canvas, settings, hooks }) {
    this.canvas = canvas;
    this.settings = settings;
    this.hooks = hooks || {};
    this.quality = QUALITY_PRESETS[settings.quality] || QUALITY_PRESETS.medium;
    this.running = false;
    this.paused = false;
    this.raceState = 'idle';
    this.remotePlayers = new Map();
    this.playerId = null;
    this.lap = 0;
    this.cpIndex = 0;
    this.raceStart = 0;
    this.finished = false;
    this.finishTime = 0;
    this.countdown = 0;
    this.lastHudPush = 0;
    this.lastNetPush = 0;
    this.lapTimes = [];
    this.lapStart = 0;
    this.bestLap = 0;
    this.lastGear = 0;
    this.lastSpeed = 0;
    this.perf = { acc: 0, frames: 0, lastCheck: 0, upBlockedUntil: 0, auto: settings.autoQuality !== false };
    this.controlMode = 'car';
    this.health = 100;
    this.maxHealth = 100;
    this.money = 0;
    this.weapons = [];
    this.character = null;
    this.dead = false;
    this.respawnAt = 0;
    this.npcs = null;
    this.landmarks = null;
    this.weapon = null;
    this.ammo = { knife: Infinity, pistol: 24, machine: 90 };
    this.cuffs = false;
    this.jailedUntil = 0;
    this.wanted = 0;
    this.lastCrime = 0;
    this.alarmUntil = 0;
    this.police = null;
    this.lootTimer = 0;
    this.parkedCars = [];
    this.npcs = null;
  }

  async init() {
    const RAPIER = await initPhysics();
    this.RAPIER = RAPIER;
    this.physics = new RAPIER.World({ x: 0, y: -19.6, z: 0 });
    this.physics.timestep = 1 / 60;

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: this.quality.antialias, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.quality.pixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.85;
    this.renderer.shadowMap.enabled = !!this.quality.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.35, 2200);
    this.cameraRig = new CameraRig(this.camera);
    this.cameraRig.setMode(this.settings.camera || 'chase');

    this.input = new InputManager();
    this.input.tiltEnabled = !!this.settings.tilt;
    this.input.onCamera = () => {
      const mode = this.cameraRig.nextMode();
      this.settings.camera = mode;
      if (this.hooks.onCamera) this.hooks.onCamera(mode);
    };
    this.input.onReset = () => this.resetCar();
    this.input.onInteract = () => this.toggleVehicle();
    this.input.onAction = () => this.doAction();

    this.audio = new EngineAudio();
    this.audio.setEnabled(!!this.settings.sound);

    const mmCanvas = document.getElementById('minimap');
    this.minimap = mmCanvas ? new Minimap(mmCanvas, this.settings.mapId || 'city') : null;
    this.lastMinimap = 0;

    this.setupComposer();
    window.addEventListener('resize', () => this.resize());
    this.clock = new THREE.Clock();
    return this;
  }

  setupComposer() {
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);
    if (this.quality.bloom) {
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.28, 0.35, 1.05);
      this.composer.addPass(this.bloomPass);
    }
    if (this.quality.motionBlur) {
      this.afterimagePass = new AfterimagePass(0.72);
      this.afterimagePass.enabled = false;
      this.composer.addPass(this.afterimagePass);
    }
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  weatherOptions() {
    const w = this.settings.weather || 'day';
    return { night: w === 'night', rain: w === 'rain' };
  }

  setMap(mapId, weather = null) {
    if (this.world) this.world.dispose();
    if (this.playerVehicle) {
      this.playerVehicle.dispose();
      this.playerVehicle = null;
    }
    if (this.playerMesh) {
      this.scene.remove(this.playerMesh);
      this.playerMesh = null;
    }
    for (const p of this.parkedCars || []) {
      p.vehicle.dispose();
      if (p.mesh) this.scene.remove(p.mesh);
    }
    this.parkedCars = [];
    this.scene.clear();
    this.world = new GameWorld({
      scene: this.scene,
      renderer: this.renderer,
      RAPIER: this.RAPIER,
      physicsWorld: this.physics,
      quality: this.quality
    });
    const built = mapId === 'circuit'
      ? this.world.buildCircuit()
      : mapId === 'mountain'
        ? buildMountain(this.world)
        : this.world.buildCity();
    this.checkpoints = built.checkpoints;
    this.startPosition = built.startPosition;
    this.startHeading = built.startHeading;
    const opts = weather || this.weatherOptions();
    if (opts.night) this.world.setNight(true);
    if (opts.rain && this.quality.rain) this.world.addRain();
    this.world.updateCheckpointVisual(0);
    if (this.minimap) this.minimap.setMap(mapId);
    if (this.npcs) {
      this.npcs.dispose();
      this.npcs = null;
    }
    if (this.landmarks) {
      this.landmarks.dispose();
      this.landmarks = null;
    }
    if (this.police) {
      this.police.dispose();
      this.police = null;
    }
    this.wanted = 0;
    this.alarmUntil = 0;
    if (mapId === 'city') {
      this.landmarks = buildLandmarks(this.world);
      this.police = new PoliceSystem({
        RAPIER: this.RAPIER,
        world: this.physics,
        scene: this.scene,
        station: { x: 93, z: 31 }
      });
      for (const post of this.landmarks.guardPosts) this.police.addGuard(post);
    }
    if (mapId === 'city' || mapId === 'circuit') {
      const roads = [];
      for (let k = -3; k <= 3; k++) {
        roads.push({ x: k * 62, z: 0, dirX: 0, dirZ: 1 });
        roads.push({ x: 0, z: k * 62, dirX: 1, dirZ: 0 });
      }
      this.npcs = new NpcSystem({
        RAPIER: this.RAPIER,
        world: this.physics,
        scene: this.scene,
        count: this.quality.trees > 150 ? 12 : 7,
        traffic: 5,
        roads
      });
    }
    return built;
  }

  carSlotOffset(index) {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const side = col === 0 ? -1 : 1;
    return { x: side * 3.4, z: -row * 7.2 };
  }

  spawnPlayer(carId, color, slotIndex = 0) {
    const def = carById(carId);
    if (this.playerVehicle) {
      this.playerVehicle.dispose();
      if (this.playerMesh) this.scene.remove(this.playerMesh);
    }
    const heading = this.startHeading;
    const base = this.startPosition;
    const offset = this.carSlotOffset(slotIndex);
    const fwd = new THREE.Vector3(0, 0, 1).applyAxisAngle(UP, heading);
    const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(UP, heading);
    const spawn = {
      x: base.x + fwd.x * offset.z + right.x * offset.x,
      y: base.y + 0.6,
      z: base.z + fwd.z * offset.z + right.z * offset.x
    };
    this.playerVehicle = new Vehicle({
      RAPIER: this.RAPIER,
      world: this.physics,
      def,
      spawn,
      heading,
      color
    });
    this.playerMesh = buildCarMesh(def, color, { quality: this.settings.quality });
    this.playerMesh.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = !!this.quality.shadows;
        o.receiveShadow = !!this.quality.shadows;
      }
    });
    this.scene.add(this.playerMesh);
    this.audio.setCar(def);
    this.carDef = def;
    return this.playerVehicle;
  }

  addRemotePlayer(id, { carId, color, name }) {
    if (this.remotePlayers.has(id)) return this.remotePlayers.get(id);
    const def = carById(carId);
    const mesh = buildCarMesh(def, color, { quality: this.settings.quality });
    const label = this.makeLabel(name || 'Player');
    label.position.set(0, def.halfHeight + 1.5, 0);
    mesh.add(label);
    this.scene.add(mesh);
    const remote = new RemoteCar({ RAPIER: this.RAPIER, world: this.physics, def });
    const entry = { mesh, remote, def, label, targetPos: new THREE.Vector3(), targetQuat: new THREE.Quaternion(), lastSeen: performance.now() };
    this.remotePlayers.set(id, entry);
    return entry;
  }

  removeRemotePlayer(id) {
    const entry = this.remotePlayers.get(id);
    if (!entry) return;
    this.scene.remove(entry.mesh);
    entry.remote.dispose();
    if (entry.label) {
      if (entry.label.material.map) entry.label.material.map.dispose();
      entry.label.material.dispose();
    }
    this.remotePlayers.delete(id);
  }

  makeLabel(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(8,10,16,0.55)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(6, 26, 500, 76, 24);
    else ctx.rect(6, 26, 500, 76);
    ctx.fill();
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(text).slice(0, 16), 256, 64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(4.6, 1.15, 1);
    return sprite;
  }

  startDemo(mapId, carId, color) {
    this.mode = 'demo';
    this.laps = 1;
    this.countdown = 1e9;
    this.raceStart = 0;
    this.finished = false;
    this.cpIndex = 0;
    this.lap = 0;
    this.spawnPlayer(carId, color, 0);
    this.world.updateCheckpointVisual(-1);
    this.clock.start();
    if (!this.rafId) this.loop();
  }

  startRace({ mode = 'solo', laps = 2, carId, color, playerId = null }) {
    this.mode = mode;
    this.laps = laps;
    this.playerId = playerId;
    this.lap = 0;
    this.cpIndex = 0;
    this.finished = false;
    this.finishTime = 0;
    this.lapTimes = [];
    this.bestLap = 0;
    this.lapStart = 0;
    this.lastGear = 0;
    this.raceStart = performance.now();
    this.countdown = mode === 'online' ? 3.2 : 2.4;
    this.raceState = 'racing';
    this.spawnPlayer(carId, color, 0);
    this.running = true;
    if (!this.audio.started) this.audio.start(this.carDef);
    this.world.updateCheckpointVisual(0);
    this.clock.start();
    if (!this.rafId) this.loop();
  }

  toggleVehicle() {
    if (this.dead) return;
    if (this.controlMode === 'car') this.exitCar();
    else this.enterCar();
  }

  exitCar() {
    if (!this.playerVehicle || this.character) return;
    const p = this.playerVehicle.position().clone();
    const q = this.playerVehicle.quaternion();
    const side = new THREE.Vector3(1, 0, 0).applyQuaternion(q).multiplyScalar(2.4);
    this.character = new Character({
      RAPIER: this.RAPIER,
      world: this.physics,
      scene: this.scene,
      spawn: { x: p.x + side.x, y: p.y + 0.4, z: p.z + side.z },
      shirt: this.settings.color || 0x2f6db5
    });
    this.controlMode = 'foot';
    this.playerVehicle.setInput({ throttle: 0, brake: 1, steer: 0, handbrake: true });
    if (this.hooks.onMode) this.hooks.onMode('foot');
  }

  enterCar() {
    if (!this.character || !this.playerVehicle) return;
    const dist = this.character.position().distanceTo(this.playerVehicle.position());
    if (dist > 5.5) {
      if (this.hooks.onMessage) this.hooks.onMessage('TOO_FAR');
      return;
    }
    this.character.dispose();
    this.character = null;
    this.controlMode = 'car';
    if (this.hooks.onMode) this.hooks.onMode('car');
  }

  doAction() {
    if (!this.npcs || this.dead) return;
    if (this.controlMode !== 'foot' || !this.character) {
      if (this.hooks.onMessage) this.hooks.onMessage('NEED_FOOT');
      return;
    }
    const pos = this.character.position();
    const jailed = this.jailNearbyPlayer();
    if (jailed) {
      if (this.hooks.onMessage) this.hooks.onMessage('CUFFED');
      return;
    }
    const counter = this.robCounter(pos);
    if (counter) {
      if (this.hooks.onMessage) this.hooks.onMessage('COUNTER_ROBBED');
      return;
    }
    const robbed = this.npcs.rob(pos);
    if (robbed) {
      this.money += robbed.money;
      this.setWanted(1);
      if (this.hooks.onMessage) this.hooks.onMessage(robbed.type === 'normal' || robbed.type === 'runner' ? 'ROBBED_RAN' : 'ROBBED_FIGHT');
      return;
    }
    const stolen = this.npcs.stealVehicle(pos);
    if (stolen) {
      this.takeVehicle(stolen);
      if (this.hooks.onMessage) this.hooks.onMessage('STOLEN');
      return;
    }
    if (this.hooks.onMessage) this.hooks.onMessage('NOTHING_NEAR');
  }

  takeVehicle(stolen) {
    const def = carById(stolen.kind === 'tuktuk' ? 'tuktuk' : 'taxi');
    const color = stolen.kind === 'tuktuk' ? '#1f9d55' : '#f2c200';
    if (stolen.veh) this.npcs.removeVehicle(stolen.veh);
    if (this.character) {
      this.character.dispose();
      this.character = null;
    }
    if (this.playerVehicle) {
      this.playerVehicle.setInput({ throttle: 0, brake: 1, steer: 0, handbrake: true });
      this.parkedCars.push({ vehicle: this.playerVehicle, mesh: this.playerMesh });
    }
    this.playerVehicle = new Vehicle({
      RAPIER: this.RAPIER,
      world: this.physics,
      def,
      spawn: { x: stolen.x, y: 0.9, z: stolen.z },
      heading: stolen.heading || 0,
      color
    });
    this.playerMesh = buildCarMesh(def, color, { quality: this.settings.quality });
    this.playerMesh.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = !!this.quality.shadows;
        o.receiveShadow = !!this.quality.shadows;
      }
    });
    this.scene.add(this.playerMesh);
    this.audio.setCar(def);
    this.carDef = def;
    this.controlMode = 'car';
    if (this.hooks.onMode) this.hooks.onMode('car');
    return this.playerVehicle;
  }

  setWanted(level) {
    const n = Math.min(5, Math.max(this.wanted, level));
    this.wanted = n;
    this.lastCrime = performance.now();
    this.alarmUntil = performance.now() + 20000;
    const pos = this.controlMode === 'foot' && this.character ? this.character.position() : this.playerVehicle ? this.playerVehicle.position() : null;
    if (this.police && pos) this.police.dispatch(pos, n >= 3 ? 3 : 2);
    if (this.hooks.onMessage) this.hooks.onMessage('ALARM');
  }

  arrested() {
    if (this.jailedUntil > performance.now()) return;
    this.jailSelf(30);
    this.money = 0;
    this.wanted = 0;
    this.alarmUntil = 0;
    if (this.police) this.police.clearCops();
    if (this.hooks.onMessage) this.hooks.onMessage('ARRESTED');
  }

  updateLoot() {
    const now = performance.now();
    if (now - this.lootTimer < 1000) return;
    this.lootTimer = now;
    for (const p of this.landmarks.points) {
      if (!p.taken || !p.takenAt) continue;
      const wait = p.kind === 'rob' ? 120000 : 90000;
      if (now - p.takenAt < wait) continue;
      p.taken = false;
      p.takenAt = 0;
      if (p.mesh) p.mesh.visible = true;
    }
  }

  checkPickups() {
    if (!this.landmarks) return;
    const pos = this.character.position();
    for (const p of this.landmarks.points) {
      if (p.taken || (p.kind !== 'weapon' && p.kind !== 'cuffs')) continue;
      if (Math.hypot(p.x - pos.x, p.z - pos.z) > p.r) continue;
      p.taken = true;
      p.takenAt = performance.now();
      if (p.mesh) {
        p.mesh.visible = false;
      }
      if (p.kind === 'cuffs') {
        this.cuffs = true;
        if (this.hooks.onMessage) this.hooks.onMessage('GOT_CUFFS');
      } else {
        if (this.weapons.indexOf(p.weapon) < 0) this.weapons.push(p.weapon);
        this.weapon = p.weapon;
        if (this.hooks.onMessage) this.hooks.onMessage('GOT_' + p.weapon.toUpperCase());
      }
    }
  }

  fire() {
    if (this.dead) return;
    if (this.jailedUntil > performance.now()) return;
    if (this.controlMode !== 'foot' || !this.character) {
      if (this.hooks.onMessage) this.hooks.onMessage('NEED_FOOT');
      return;
    }
    const w = this.weapon;
    if (!w) {
      if (this.hooks.onMessage) this.hooks.onMessage('NO_WEAPON');
      return;
    }
    const spec = WEAPONS[w];
    const left = this.ammo[w];
    if (left !== undefined && left <= 0) {
      if (this.hooks.onMessage) this.hooks.onMessage('NO_AMMO');
      return;
    }
    if (left !== undefined && left !== Infinity) this.ammo[w] = left - 1;

    const origin = this.character.position();
    const heading = this.character.heading;
    const dir = { x: Math.sin(heading), z: Math.cos(heading) };
    let best = null;
    let bestD = spec.range;
    const peds = this.npcs ? this.npcs.peds : [];
    for (const ped of peds) {
      if (ped.dead) continue;
      const p = ped.body.translation();
      const dx = p.x - origin.x;
      const dz = p.z - origin.z;
      const d = Math.hypot(dx, dz);
      if (d > spec.range || d < 0.25) continue;
      const dot = (dx * dir.x + dz * dir.z) / d;
      if (dot < 0.55) continue;
      if (d < bestD) {
        bestD = d;
        best = ped;
      }
    }

    let playerHit = null;
    for (const [id, entry] of this.remotePlayers) {
      const p = entry.mesh.position;
      const dx = p.x - origin.x;
      const dz = p.z - origin.z;
      const d = Math.hypot(dx, dz);
      if (d > spec.range || d < 0.3) continue;
      const dot = (dx * dir.x + dz * dir.z) / d;
      if (dot < 0.55) continue;
      if (d < bestD) {
        bestD = d;
        playerHit = { id, x: p.x, y: p.y + 0.8, z: p.z };
        best = null;
      }
    }

    const end = playerHit
      ? { x: playerHit.x, y: playerHit.y, z: playerHit.z }
      : best
      ? { x: best.body.translation().x, y: best.body.translation().y + 0.6, z: best.body.translation().z }
      : { x: origin.x + dir.x * spec.range * 0.6, y: origin.y + 0.9, z: origin.z + dir.z * spec.range * 0.6 };
    this.showTracer(origin, end);

    if (playerHit) {
      if (this.hooks.onHitPlayer) this.hooks.onHitPlayer(playerHit.id, spec.damage);
      if (this.hooks.onMessage) this.hooks.onMessage('HIT_PLAYER');
    } else if (best) {
      const killed = best.hurt(spec.damage);
      if (killed) {
        this.money += best.money;
        if (this.hooks.onMessage) this.hooks.onMessage('TARGET_DOWN');
      } else if (this.hooks.onMessage) {
        this.hooks.onMessage('TARGET_HIT');
      }
    } else if (this.hooks.onMessage) {
      this.hooks.onMessage('MISSED');
    }
  }

  showTracer(from, to) {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(from.x, from.y + 1.2, from.z),
      new THREE.Vector3(to.x, to.y, to.z)
    ]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.9 }));
    this.scene.add(line);
    setTimeout(() => {
      this.scene.remove(line);
      geo.dispose();
      line.material.dispose();
    }, 110);
  }

  robCounter(pos) {
    if (!this.landmarks) return null;
    for (const p of this.landmarks.points) {
      if (p.kind !== 'rob' || p.taken) continue;
      if (Math.hypot(p.x - pos.x, p.z - pos.z) > p.r) continue;
      p.taken = true;
      p.takenAt = performance.now();
      const amount = p.min + Math.floor(Math.random() * (p.max - p.min));
      this.money += amount;
      this.setWanted(p.wanted || 2);
      return { label: p.label, amount };
    }
    return null;
  }

  nearestRemotePlayer(pos, maxDist = 2.6) {
    let best = null;
    let bestD = maxDist;
    for (const [id, entry] of this.remotePlayers) {
      const p = entry.mesh.position;
      const d = Math.hypot(p.x - pos.x, p.z - pos.z);
      if (d < bestD) {
        bestD = d;
        best = { id, name: entry.name || id, entry };
      }
    }
    return best;
  }

  jailNearbyPlayer() {
    if (!this.cuffs) return null;
    const pos = this.controlMode === 'foot' && this.character ? this.character.position() : this.playerVehicle.position();
    const target = this.nearestRemotePlayer(pos, 2.6);
    if (!target) return null;
    if (this.hooks.onJailOther) this.hooks.onJailOther(target.id);
    return target;
  }

  jailSelf(seconds = 30) {
    const spot = this.landmarks ? this.landmarks.jailSpot : { x: 93, y: 1.2, z: 40 };
    this.jailedUntil = performance.now() + seconds * 1000;
    if (this.controlMode === 'foot' && this.character) {
      this.character.body.setTranslation({ x: spot.x, y: spot.y + 1.2, z: spot.z }, true);
    } else if (this.playerVehicle) {
      this.playerVehicle.reset({ x: spot.x, y: spot.y + 0.8, z: spot.z }, 0);
    }
    if (this.hooks.onJailed) this.hooks.onJailed(seconds);
  }

  damage(amount, source) {
    if (this.dead || this.health <= 0) return;
    this.health = Math.max(0, this.health - amount);
    if (this.hooks.onHealth) this.hooks.onHealth(this.health, this.maxHealth);
    if (this.health <= 0) this.die(source);
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    this.money = 0;
    this.weapons = [];
    this.weapon = null;
    this.cuffs = false;
    this.wanted = 0;
    this.alarmUntil = 0;
    if (this.character) {
      this.character.dispose();
      this.character = null;
    }
    this.controlMode = 'car';
    this.respawnAt = performance.now() + 2600;
    if (this.hooks.onDeath) this.hooks.onDeath();
  }

  respawn() {
    this.dead = false;
    this.health = this.maxHealth;
    this.money = 0;
    this.weapons = [];
    this.weapon = null;
    this.cuffs = false;
    this.resetCar();
    this.controlMode = 'car';
    if (this.hooks.onRespawn) this.hooks.onRespawn();
    if (this.hooks.onHealth) this.hooks.onHealth(this.health, this.maxHealth);
  }

  resetCar() {
    if (!this.playerVehicle) return;
    const base = this.startPosition;
    this.playerVehicle.reset({ x: base.x, y: base.y + 0.8, z: base.z }, this.startHeading);
  }

  pause(on) {
    this.paused = on;
  }

  updateRaceLogic(dt) {
    if (!this.playerVehicle || this.finished) return;
    if (this.countdown > 0) {
      const before = this.countdown;
      this.countdown -= dt;
      if (before > 0 && this.countdown <= 0) this.lapStart = performance.now();
      return;
    }
    const pos = this.playerVehicle.position();
    const cp = this.checkpoints[this.cpIndex];
    if (!cp) return;
    const dist = Math.hypot(pos.x - cp.x, pos.z - cp.z);
    if (dist < cp.r) {
      this.cpIndex++;
      if (this.cpIndex >= this.checkpoints.length) {
        this.cpIndex = 0;
        this.lap++;
        const now = performance.now();
        if (this.lapStart) {
          const lapTime = (now - this.lapStart) / 1000;
          this.lapTimes.push(lapTime);
          if (!this.bestLap || lapTime < this.bestLap) this.bestLap = lapTime;
        }
        this.lapStart = now;
        if (this.hooks.onLap) this.hooks.onLap(this.lap, this.laps);
        if (this.lap >= this.laps) {
          this.finished = true;
          this.finishTime = (performance.now() - this.raceStart) / 1000;
          this.raceState = 'finished';
          if (this.hooks.onFinish) {
            this.hooks.onFinish({ time: this.finishTime, lap: this.lap, bestLap: this.bestLap, lapTimes: this.lapTimes.slice() });
          }
        }
      }
      this.world.updateCheckpointVisual(this.cpIndex);
    }
  }

  loop() {
    this.rafId = requestAnimationFrame(() => this.loop());
    if (this.paused || !this.playerVehicle) {
      if (this.composer) this.composer.render();
      return;
    }
    const rawDt = Math.min(this.clock.getDelta(), 0.05);
    if (this.dead && this.respawnAt && performance.now() > this.respawnAt) this.respawn();
    const jailed = this.jailedUntil > performance.now();
    const controlsLocked = this.countdown > 0 || this.dead || jailed;
    const input = controlsLocked ? { throttle: 0, brake: 0.6, steer: 0, handbrake: false } : this.input.read();
    const onFoot = this.controlMode === 'foot' && this.character;

    if (onFoot) {
      this.playerVehicle.setInput({ throttle: 0, brake: 1, steer: 0, handbrake: true });
      this.character.setMove(input.steer * -1, input.throttle - input.brake, !!input.run);
    } else {
      this.playerVehicle.setInput(input);
    }

    const steps = Math.max(1, Math.min(3, Math.round(rawDt / (1 / 60))));
    const dt = rawDt / steps;
    for (let i = 0; i < steps; i++) {
      this.playerVehicle.step(dt);
      if (this.character) this.character.step(dt);
      for (const entry of this.remotePlayers.values()) entry.remote.step();
    }

    this.trackPerformance(rawDt);
    this.syncPlayerMesh();
    if (this.character) this.character.syncMesh();
    this.updateRaceLogic(rawDt);
    this.syncRemoteMeshes(rawDt);

    const speedKmh = onFoot
      ? Math.hypot(this.character.body.linvel().x, this.character.body.linvel().z) * 3.6
      : this.playerVehicle.speedKmh();
    const pos = onFoot ? this.character.position() : this.playerVehicle.position();
    const activeQuat = onFoot ? this.character.quaternion() : this.playerVehicle.quaternion();
    this.cameraRig.update(rawDt, pos, activeQuat, speedKmh);
    if (this.afterimagePass) {
      this.afterimagePass.enabled = speedKmh > 110;
      this.afterimagePass.uniforms.damp.value = Math.min(0.82, 0.55 + speedKmh / 900);
    }
    if (this.world && this.world.rain) this.world.updateRain(rawDt, pos);
    if (this.npcs) {
      this.npcs.update(rawDt, pos, (dmg) => this.damage(dmg, 'npc'));
    }
    if (this.landmarks) {
      this.landmarks.update(rawDt);
      if (this.controlMode === 'foot' && this.character) this.checkPickups();
      this.updateLoot();
    }
    if (this.police) {
      const now = performance.now();
      if (this.wanted > 0 && now - this.lastCrime > 45000) {
        this.wanted -= 1;
        this.lastCrime = now;
      }
      this.police.update(
        rawDt,
        pos,
        this.wanted,
        () => this.arrested(),
        (dmg) => this.damage(dmg, 'guard')
      );
    }
    const mmNow = performance.now();
    if (this.minimap && mmNow - this.lastMinimap > 100) {
      this.lastMinimap = mmNow;
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(this.playerVehicle.quaternion());
      const others = [];
      if (this.lastSnapshot && this.lastSnapshot.players) {
        for (const pl of this.lastSnapshot.players) {
          if (pl.id === this.playerId) continue;
          others.push({ x: pl.x, z: pl.z });
        }
      }
      this.minimap.update(pos, Math.atan2(fwd.x, -fwd.z), others, this.checkpoints, this.cpIndex);
    }

    const rpm = this.playerVehicle.rpm();
    const drift = input.handbrake ? 1 : 0;
    this.lastSpeed = speedKmh;
    const currentGear = this.playerVehicle.gear().gear;
    if (currentGear !== this.lastGear) {
      if (this.lastGear !== 0 && this.countdown <= 0) this.audio.shift();
      this.lastGear = currentGear;
    }
    this.audio.update(rpm, Math.abs(input.throttle), drift, speedKmh);

    const now = performance.now();
    if (now - this.lastHudPush > 90) {
      this.lastHudPush = now;
      const gear = this.playerVehicle.gear();
      if (this.hooks.onHud) {
        this.hooks.onHud({
          speed: Math.round(speedKmh),
          gear: gear.gear,
          rpm: Math.round(rpm),
          lap: Math.min(this.lap + 1, this.laps),
          laps: this.laps,
          time: this.raceStart ? (now - this.raceStart) / 1000 : 0,
          position: this.computePosition(),
          countdown: this.countdown > 0 ? Math.ceil(this.countdown) : 0,
          camera: this.cameraRig.mode,
          health: Math.round(this.health),
          maxHealth: this.maxHealth,
          money: this.money,
          weapon: this.weapon,
          ammo: this.weapon ? this.ammo[this.weapon] : 0,
          cuffs: this.cuffs,
          wanted: this.wanted,
          alarm: this.alarmUntil > performance.now(),
          jailed: jailed ? Math.ceil((this.jailedUntil - performance.now()) / 1000) : 0,
          mode: onFoot ? 'foot' : 'car'
        });
      }
    }

    if (this.mode === 'online' && this.hooks.onState && now - this.lastNetPush > 50) {
      this.lastNetPush = now;
      const q = this.playerVehicle.quaternion();
      this.hooks.onState({
        x: pos.x, y: pos.y, z: pos.z,
        qx: q.x, qy: q.y, qz: q.z, qw: q.w,
        speed: speedKmh,
        cp: this.cpIndex,
        lap: this.lap
      });
    }

    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  syncPlayerMesh() {
    const pos = this.playerVehicle.position();
    const quat = this.playerVehicle.quaternion();
    this.playerMesh.position.copy(pos);
    this.playerMesh.quaternion.copy(quat);
    const wheels = this.playerMesh.userData.wheels;
    const states = this.playerVehicle.wheelState || [];
    wheels.forEach((w, i) => {
      const st = states[i];
      if (!st) return;
      w.group.position.y = st.y;
      w.group.rotation.order = 'YXZ';
      w.group.rotation.y = st.steer;
      w.group.rotation.x = st.roll;
    });
  }

  syncRemoteMeshes(dt) {
    for (const entry of this.remotePlayers.values()) {
      const p = entry.targetPos;
      const q = entry.targetQuat;
      entry.remote.setTarget(p, q);
      entry.mesh.position.lerp(p, Math.min(1, dt * 12));
      entry.mesh.quaternion.slerp(q, Math.min(1, dt * 12));
    }
  }

  applySnapshot(snapshot) {
    if (!snapshot || !Array.isArray(snapshot.players)) return;
    const seen = new Set();
    for (const p of snapshot.players) {
      if (p.id === this.playerId) continue;
      seen.add(p.id);
      const entry = this.remotePlayers.get(p.id) || this.addRemotePlayer(p.id, { carId: p.carId, color: p.color, name: p.name });
      entry.targetPos.set(p.x, p.y, p.z);
      entry.targetQuat.set(p.qx, p.qy, p.qz, p.qw);
      entry.lastSeen = performance.now();
    }
    for (const id of [...this.remotePlayers.keys()]) {
      if (!seen.has(id)) {
        const entry = this.remotePlayers.get(id);
        if (entry && performance.now() - entry.lastSeen > 4000) this.removeRemotePlayer(id);
      }
    }
    this.lastSnapshot = snapshot;
  }

  computePosition() {
    const snap = this.lastSnapshot;
    if (!snap || this.mode !== 'online') return 1;
    const scored = snap.players.map((p) => ({
      id: p.id,
      score: (p.lap || 0) * 1000 + (p.cp || 0),
      finished: p.finished
    }));
    scored.sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.score - a.score;
    });
    const idx = scored.findIndex((s) => s.id === this.playerId);
    return idx >= 0 ? idx + 1 : scored.length;
  }

  applyRuntimeQuality() {
    const q = this.quality;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
    const wantShadows = !!q.shadows;
    if (this.renderer.shadowMap.enabled !== wantShadows) {
      this.renderer.shadowMap.enabled = wantShadows;
      this.scene.traverse((o) => {
        if (!o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => { m.needsUpdate = true; });
      });
    }
    if (this.bloomPass) this.bloomPass.enabled = !!q.bloom;
    if (this.afterimagePass) this.afterimagePass.enabled = !!q.motionBlur && this.lastSpeed > 110;
    if (this.world && this.world.rain) this.world.rain.visible = !!q.rain;
  }

  trackPerformance(rawDt) {
    const p = this.perf;
    if (!p.auto) return;
    p.acc += rawDt;
    p.frames++;
    const now = performance.now();
    if (now - p.lastCheck < 2500 || p.frames < 3) return;
    const fps = p.frames / p.acc;
    p.acc = 0;
    p.frames = 0;
    p.lastCheck = now;
    const order = ['low', 'medium', 'high', 'ultra'];
    const idx = order.indexOf(this.settings.quality);
    if (fps < 42 && idx > 0) {
      this.settings.quality = order[idx - 1];
      this.quality = QUALITY_PRESETS[this.settings.quality];
      this.applyRuntimeQuality();
      p.upBlockedUntil = now + 30000;
      if (this.hooks.onQuality) this.hooks.onQuality(this.settings.quality);
    } else if (fps > 57 && now > p.upBlockedUntil && idx < order.length - 1 && idx >= 0) {
      this.settings.quality = order[idx + 1];
      this.quality = QUALITY_PRESETS[this.settings.quality];
      this.applyRuntimeQuality();
      if (this.hooks.onQuality) this.hooks.onQuality(this.settings.quality);
    }
  }

  setQuality(qualityKey) {
    this.settings.quality = qualityKey;
    this.quality = QUALITY_PRESETS[qualityKey] || QUALITY_PRESETS.medium;
    this.applyRuntimeQuality();
  }

  setNight(night) {
    if (this.world) this.world.setNight(night);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }
}
