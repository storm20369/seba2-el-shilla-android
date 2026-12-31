import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CARS, COLORS, buildCarMesh, setCarColor } from './cars.js';

const GARAGE_CARS = CARS.filter((c) => !c.hidden);
import { t, localized, setLang, getLang } from './i18n.js';

class GaragePreview {
  constructor(container) {
    this.container = container;
    this.canvas = document.createElement('canvas');
    container.appendChild(this.canvas);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
    this.camera.position.set(4.6, 2.4, 5.6);
    this.camera.lookAt(0, 0.4, 0);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.06).texture;
    this.scene.environmentIntensity = 1.1;

    const key = new THREE.DirectionalLight(0xffffff, 3.2);
    key.position.set(4, 7, 5);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x66ccff, 2.2);
    rim.position.set(-5, 3, -4);
    this.scene.add(rim);
    this.scene.add(new THREE.HemisphereLight(0x8899ff, 0x101018, 0.7));

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(6, 48),
      new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.35, metalness: 0.6 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    this.scene.add(floor);

    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);
    this.mesh = null;
    this.spin = 0;
    this.running = false;
    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  _resize() {
    const w = this.container.clientWidth || 320;
    const h = this.container.clientHeight || 220;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setCar(def, color) {
    if (this.mesh) {
      this.pivot.remove(this.mesh);
      this.mesh.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    }
    this.mesh = buildCarMesh(def, color, { quality: 'high' });
    this.mesh.position.y = -0.15;
    this.pivot.add(this.mesh);
    this._resize();
  }

  setColor(color) {
    if (this.mesh) setCarColor(this.mesh, color);
  }

  start() {
    if (this.running) return;
    this.running = true;
    const tick = () => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(tick);
      this.spin += 0.006;
      this.pivot.rotation.y = this.spin;
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
  }
}

export class UI {
  constructor({ settings, hooks }) {
    this.settings = settings;
    this.hooks = hooks || {};
    this.currentScreen = 'loading';
    this.preview = null;
    this.garageIndex = Math.max(0, GARAGE_CARS.findIndex((c) => c.id === settings.carId));
    this.garageColor = settings.color;
    this.bindNav();
  }

  el(id) {
    return document.getElementById(id);
  }

  back() {
    const screen = this.currentScreen;
    if (screen === 'race') {
      const pause = this.el('pauseOverlay');
      if (pause && pause.classList.contains('hidden')) {
        pause.classList.remove('hidden');
        if (this.hooks.onPause) this.hooks.onPause(true);
        return true;
      }
      if (this.hooks.onQuit) this.hooks.onQuit();
      return true;
    }
    if (screen === 'lobby') {
      if (this.hooks.onLeaveRoom) this.hooks.onLeaveRoom();
      else this.show('screen-menu');
      return true;
    }
    if (screen === 'loading' || screen === 'menu' || screen === 'results') return false;
    this.show('screen-menu');
    return true;
  }

  show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
    const target = this.el(id);
    if (target) target.classList.add('active');
    this.currentScreen = id.replace('screen-', '');
    document.body.classList.toggle('touch', 'ontouchstart' in window || navigator.maxTouchPoints > 0);
    if (this.currentScreen === 'garage') {
      if (!this.preview) this.preview = new GaragePreview(this.el('garageStage'));
      this.renderGarage();
      this.preview.start();
    } else if (this.preview) {
      this.preview.stop();
    }
  }

  refreshText() {
    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const key = node.getAttribute('data-i18n');
      const value = t(key);
      if (['OPTION', 'SPAN', 'H2', 'H3', 'BUTTON', 'P'].includes(node.tagName)) node.textContent = value;
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
      node.placeholder = t(node.getAttribute('data-i18n-placeholder'));
    });
    this.el('btnLang').textContent = getLang() === 'ar' ? 'EN' : 'ع';
    document.title = t('appTitle');
  }

  setLang(next) {
    setLang(next);
    this.settings.lang = next;
    this.refreshText();
    if (this.currentScreen === 'garage') this.renderGarage();
    if (this.currentScreen === 'lobby' && this.lastRoom) this.renderLobby(this.lastRoom, this.lastPlayerId);
  }

  bindNav() {
    const on = (id, fn) => {
      const el = this.el(id);
      if (el) el.addEventListener('click', fn);
    };
    on('btnPlay', () => this.show('screen-online'));
    on('btnGarage', () => this.show('screen-garage'));
    on('btnSettings', () => this.show('screen-settings'));
    on('btnSolo', () => {
      if (this.hooks.onSolo) this.hooks.onSolo();
    });
    on('btnLang', () => this.setLang(getLang() === 'ar' ? 'en' : 'ar'));
    document.querySelectorAll('[data-back]').forEach((btn) => {
      btn.addEventListener('click', () => this.show(`screen-${btn.getAttribute('data-back')}`));
    });
    on('btnFire', () => {
      if (this.hooks.onFire) this.hooks.onFire();
    });
    on('btnAction', () => {
      if (this.hooks.onAction) this.hooks.onAction();
    });
    on('btnExitCar', () => {
      if (this.hooks.onInteract) this.hooks.onInteract();
    });
    on('btnCam', () => {
      if (this.hooks.onCamera) this.hooks.onCamera();
    });
    on('btnPause', () => {
      this.el('pauseOverlay').classList.remove('hidden');
      if (this.hooks.onPause) this.hooks.onPause(true);
    });
    on('btnResume', () => {
      this.el('pauseOverlay').classList.add('hidden');
      if (this.hooks.onPause) this.hooks.onPause(false);
    });
    on('btnQuit', () => {
      this.el('pauseOverlay').classList.add('hidden');
      if (this.hooks.onQuit) this.hooks.onQuit();
    });
    on('btnResultsMenu', () => this.show('screen-menu'));
    on('btnResultsLobby', () => {
      if (this.hooks.onBackToLobby) this.hooks.onBackToLobby();
    });
  }

  bindSettings(settings, onChange) {
    const quality = this.el('setQuality');
    const lang = this.el('setLang');
    const camera = this.el('setCamera');
    const sound = this.el('setSound');
    const tilt = this.el('setTilt');
    quality.value = settings.quality;
    lang.value = settings.lang;
    camera.value = settings.camera || 'chase';
    sound.checked = !!settings.sound;
    tilt.checked = !!settings.tilt;
    const autoQ = this.el('setAutoQuality');
    if (autoQ) {
      autoQ.checked = settings.autoQuality !== false;
      autoQ.addEventListener('change', () => onChange('autoQuality', autoQ.checked));
    }
    const weather = this.el('setWeather');
    if (weather) {
      weather.value = settings.weather || 'day';
      weather.addEventListener('change', () => onChange('weather', weather.value));
    }
    quality.addEventListener('change', () => onChange('quality', quality.value));
    lang.addEventListener('change', () => onChange('lang', lang.value));
    camera.addEventListener('change', () => onChange('camera', camera.value));
    sound.addEventListener('change', () => onChange('sound', sound.checked));
    tilt.addEventListener('change', () => onChange('tilt', tilt.checked));
  }

  renderGarage() {
    const def = GARAGE_CARS[this.garageIndex];
    this.el('garageName').textContent = localized({ en: def.en, ar: def.ar });
    this.el('garageDesc').textContent = localized(def.desc);
    const specs = [
      ['speed', def.stats.speed],
      ['accel', def.stats.accel],
      ['handling', def.stats.handling],
      ['braking', def.stats.brake]
    ];
    this.el('garageSpecs').innerHTML = specs
      .map(([key, val]) => `<div class="spec"><div>${t(key)} · ${val}</div><div class="bar"><span style="width:${val}%"></span></div></div>`)
      .join('') +
      `<div class="spec"><div>${t('topSpeed')}</div><div>${def.topSpeed} ${t('kmh')}</div></div>` +
      `<div class="spec"><div>${t('mass')}</div><div>${def.mass} kg</div></div>`;

    this.el('garageColors').innerHTML = COLORS
      .map((c) => `<button class="swatch ${c.hex.toLowerCase() === this.garageColor.toLowerCase() ? 'active' : ''}" data-color="${c.hex}" style="background:${c.hex}" title="${localized(c)}"></button>`)
      .join('');
    this.el('garageColors').querySelectorAll('.swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.garageColor = btn.getAttribute('data-color');
        if (this.preview) this.preview.setColor(this.garageColor);
        this.renderGarage();
      });
    });

    this.el('garageCars').innerHTML = GARAGE_CARS
      .map((c, i) => `<button class="car-chip ${i === this.garageIndex ? 'active' : ''}" data-index="${i}">${localized({ en: c.en, ar: c.ar })}</button>`)
      .join('');
    this.el('garageCars').querySelectorAll('.car-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.garageIndex = Number(btn.getAttribute('data-index'));
        this.renderGarage();
      });
    });

    if (this.preview) {
      this.preview.setCar(def, this.garageColor);
      this.preview.setColor(this.garageColor);
    }
    const selectBtn = this.el('btnSelectCar');
    const selected = def.id === this.settings.carId && this.garageColor.toLowerCase() === String(this.settings.color).toLowerCase();
    selectBtn.textContent = selected ? t('selected') : t('selectCar');
    selectBtn.onclick = () => {
      this.settings.carId = def.id;
      this.settings.color = this.garageColor;
      if (this.hooks.onCarChange) this.hooks.onCarChange(def.id, this.garageColor);
      this.renderGarage();
    };
  }

  updateHud(state) {
    this.el('hudSpeed').textContent = state.speed;
    this.el('hudGear').textContent = state.gear;
    this.el('hudLap').textContent = `${state.lap}/${state.laps}`;
    this.el('hudPos').textContent = state.position;
    const mins = Math.floor(state.time / 60);
    const secs = Math.floor(state.time % 60).toString().padStart(2, '0');
    this.el('hudTime').textContent = `${mins}:${secs}`;
    this.el('hudRpm').style.width = `${Math.min(100, (state.rpm / 7600) * 100)}%`;
    const hp = this.el('hudHealth');
    if (hp) {
      const pct = Math.max(0, Math.min(100, ((state.health ?? 100) / (state.maxHealth || 100)) * 100));
      hp.style.width = `${pct}%`;
    }
    const money = this.el('hudMoney');
    if (money) money.textContent = String(state.money ?? 0);
    const wp = this.el('hudWeapon');
    if (wp) {
      const names = { knife: 'سكينة', pistol: 'مسدس', machine: 'رشاش' };
      wp.textContent = state.weapon ? `${names[state.weapon] || state.weapon} · ${state.ammo === Infinity ? '∞' : state.ammo}` : '—';
      wp.style.display = state.mode === 'foot' ? 'block' : 'none';
    }
    const fire = this.el('btnFire');
    if (fire) fire.style.display = state.mode === 'foot' && state.weapon ? 'flex' : 'none';
    const wanted = this.el('hudWanted');
    if (wanted) {
      if (state.wanted > 0) {
        wanted.style.display = 'block';
        wanted.textContent = '⭐'.repeat(Math.min(5, state.wanted));
      } else {
        wanted.style.display = 'none';
      }
    }
    const alarm = this.el('hudAlarm');
    if (alarm) alarm.style.display = state.alarm ? 'block' : 'none';
    const jail = this.el('hudJail');
    if (jail) {
      if (state.jailed > 0) {
        jail.style.display = 'block';
        jail.textContent = `محبوس ${state.jailed} ثانية`;
      } else {
        jail.style.display = 'none';
      }
    }
    const exitBtn = this.el('btnExitCar');
    if (exitBtn) exitBtn.textContent = state.mode === 'foot' ? '🚗' : '🚪';
    const cd = this.el('countdown');
    cd.textContent = state.countdown > 0 ? String(state.countdown) : '';
  }

  renderLobby(room, playerId) {
    if (!room) return;
    this.lastRoom = room;
    this.lastPlayerId = playerId;
    this.el('lobbyCode').textContent = room.code;
    const mapName = room.mapId === 'circuit' ? t('circuit') : room.mapId === 'mountain' ? t('mountain') : t('city');
    this.el('lobbyMap').textContent = `${mapName} · ${room.laps} ${t('laps')}`;
    this.el('lobbyPlayers').innerHTML = room.players
      .map((p) => {
        const label = p.id === playerId ? `${p.name} (${t('you')})` : p.name;
        const tag = p.id === room.hostId ? 'HOST' : p.ready ? t('ready') : t('notReady');
        return `<li class="${p.connected ? '' : 'offline'}"><span class="dot"></span><span>${label}</span><span class="tag">${tag}</span></li>`;
      })
      .join('');
    const isHost = room.hostId === playerId;
    this.el('btnStart').style.display = isHost ? '' : 'none';
    this.el('btnReady').style.display = isHost ? 'none' : '';
    this.el('lobbyHint').textContent = isHost ? '' : t('waitingForHost');
  }

  showResults(order, playerId, myTime, extra) {
    const info = extra || {};
    const summary = this.el('resultsSummary');
    if (summary) {
      const parts = [];
      if (info.bestLap) parts.push(`<span>${t('bestLap')}: <strong>${Number(info.bestLap).toFixed(2)}s</strong></span>`);
      if (myTime) parts.push(`<span>${t('totalTime')}: <strong>${Number(myTime).toFixed(2)}s</strong></span>`);
      summary.innerHTML = parts.join('<br>');
      summary.style.display = parts.length ? '' : 'none';
    }
    const rows = (order && order.length ? order : [{ id: playerId, name: t('you'), time: myTime }])
      .map((entry, i) => {
        const name = entry.id === playerId ? `${entry.name || t('you')} (${t('you')})` : entry.name || '—';
        const time = entry.time ? `${Number(entry.time).toFixed(1)}s` : '—';
        return `<li><span class="rank">${i + 1}</span><span>${name}</span><span class="time">${time}</span></li>`;
      })
      .join('');
    this.el('resultsList').innerHTML = rows;
    this.show('screen-results');
  }

  toast(text, ms = 2200) {
    let el = this.el('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  setNetStatus(text, online) {
    const el = this.el('netStatus');
    if (!el) return;
    el.textContent = text;
    el.style.color = online ? '#3ddc84' : '#8d9aae';
  }

  setLoadProgress(pct, text) {
    const fill = this.el('loadFill');
    if (fill) fill.style.width = `${Math.round(pct * 100)}%`;
    if (text) this.el('loadText').textContent = text;
  }

  error(message) {
    const el = this.el('onlineError');
    if (el) el.textContent = message;
  }
}
