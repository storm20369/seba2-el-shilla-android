import { Game } from './game.js';
import { UI } from './ui.js';
import { Network } from './network.js';
import { loadSettings, saveSettings } from './quality.js';
import { setLang, t } from './i18n.js';

const settings = loadSettings();
setLang(settings.lang || 'ar');

const canvas = document.getElementById('scene');
let net = null;
let lastOrder = null;

const ui = new UI({
  settings,
  hooks: {
    onSolo: () => startSolo(),
    onCarChange: (carId, color) => {
      settings.carId = carId;
      settings.color = color;
      persist();
      if (net && net.playerId) net.updateProfile(profile());
      if (!game.running || game.mode === 'demo') game.startDemo('city', carId, color);
    },
    onCamera: () => {
      const mode = game.cameraRig.nextMode();
      settings.camera = mode;
      persist();
    },
    onPause: (on) => game.pause(on),
    onQuit: () => leaveRace(),
    onInteract: () => game.toggleVehicle(),
    onAction: () => game.doAction(),
    onFire: () => game.fire(),
    onHitPlayer: (targetId, damage) => {
      if (net) net.sendEvent('hit', { target: targetId, damage });
    },
    onJailOther: (targetId) => {
      if (net) net.sendEvent('jail', { target: targetId });
    },
    onJailed: (seconds) => {
      if (ui.currentScreen === 'race') ui.toast(`اتكلبت! ${seconds} ثانية في القسم`);
    },
    onLeaveRoom: () => {
      if (net) net.leave();
      ui.show('screen-menu');
      startDemo();
    },
    onBackToLobby: () => {
      if (net && net.room) {
        ui.show('screen-lobby');
        ui.renderLobby(net.room, net.playerId);
      } else {
        ui.show('screen-menu');
        startDemo();
      }
    }
  }
});

const game = new Game({
  canvas,
  settings,
  hooks: {
    onHud: (state) => {
      if (ui.currentScreen === 'race') ui.updateHud(state);
    },
    onLap: () => {},
    onFinish: (result) => {
      const extra = { bestLap: result.bestLap, lapTimes: result.lapTimes };
      if (game.mode === 'online' && net) {
        net.sendFinish(result.time);
        ui.showResults(lastOrder || [{ id: net.playerId, name: settings.name || t('you'), time: result.time }], net.playerId, result.time, extra);
      } else {
        ui.showResults([{ id: 'me', name: settings.name || t('you'), time: result.time }], 'me', result.time, extra);
      }
    },
    onCamera: () => {},
    onHealth: () => {},
    onDeath: () => {
      if (ui.currentScreen === 'race') ui.toast('مات! خسرت كل حاجة معاك ما عدا العربية');
    },
    onRespawn: () => {
      if (ui.currentScreen === 'race') ui.toast('رجعت للعربية');
    },
    onMode: () => {},
    onMessage: (code) => {
      if (code === 'TOO_FAR') ui.toast('قرّب من العربية الأول');
      else if (code === 'NEED_FOOT') ui.toast('انزل من العربية الأول');
      else if (code === 'ROBBED_RAN') ui.toast('خدت الفلوس… والراجل جري');
      else if (code === 'ROBBED_FIGHT') ui.toast('خدت الفلوس… وهو هيرد عليك');
      else if (code === 'STOLEN') ui.toast('سقت العربية… والسواق جري');
      else if (code === 'NOTHING_NEAR') ui.toast('مفيش حد قريب');
      else if (code === 'GOT_KNIFE') ui.toast('خدت السكينة');
      else if (code === 'GOT_PISTOL') ui.toast('خدت المسدس');
      else if (code === 'GOT_MACHINE') ui.toast('خدت الرشاش');
      else if (code === 'GOT_CUFFS') ui.toast('خدت الكلابشات');
      else if (code === 'NO_WEAPON') ui.toast('مش معاك سلاح، خد واحد من الوكر أو القسم');
      else if (code === 'NO_AMMO') ui.toast('مفيش رصاص');
      else if (code === 'TARGET_HIT') ui.toast('جبت فيه');
      else if (code === 'TARGET_DOWN') ui.toast('وقع… وخدت فلوسه');
      else if (code === 'MISSED') ui.toast('مالكش حد');
      else if (code === 'COUNTER_ROBBED') ui.toast('سطوت على الخزنة');
      else if (code === 'CUFFED') ui.toast('كلبشت اللاعب');
      else if (code === 'ALARM') ui.toast('الإنذار اشتغل… الشرطة جاية');
      else if (code === 'ARRESTED') ui.toast('اتقبض عليك! 30 ثانية في القسم وخسرت الفلوس');
      else if (code === 'HIT_PLAYER') ui.toast('جبت في اللاعب');
    },
    onQuality: (quality) => {
      settings.quality = quality;
      persist();
      const select = document.getElementById('setQuality');
      if (select) select.value = quality;
    },
    onState: (state) => {
      if (net) net.sendState(state);
    }
  }
});

function errText(code) {
  if (code === 'ROOM_NOT_FOUND' || code === 'peer-unavailable') return t('roomNotFound');
  if (code === 'PEER_UNAVAILABLE') return 'المتصفح مش بيدعم الاتصال المباشر';
  if (code === 'TIMEOUT') return 'الاتصال أخد وقت طويل، جرّب تاني';
  return t('roomNotFound');
}

function persist() {
  saveSettings(settings);
}

function profile() {
  return {
    name: (settings.name || '').trim() || 'لاعب',
    carId: settings.carId,
    color: settings.color
  };
}

function startDemo() {
  game.setMap(settings.mapId || 'city');
  game.startDemo('city', settings.carId, settings.color);
  game.cameraRig.setMode('cinematic');
}

function startSolo() {
  game.setMap(settings.mapId || 'city');
  game.startRace({ mode: 'solo', laps: 2, carId: settings.carId, color: settings.color });
  ui.show('screen-race');
}

function startOnlineRace(payload) {
  const room = net.room;
  const mapId = (payload && payload.mapId) || (room && room.mapId) || 'city';
  const laps = (payload && payload.laps) || (room && room.laps) || 2;
  game.setMap(mapId);
  game.startRace({ mode: 'online', laps, carId: settings.carId, color: settings.color, playerId: net.playerId });
  if (room && room.players) {
    room.players.forEach((p, i) => {
      if (p.id !== net.playerId) game.addRemotePlayer(p.id, p);
    });
  }
  ui.show('screen-race');
}

function leaveRace() {
  game.pause(false);
  if (net && net.room) {
    ui.show('screen-lobby');
    ui.renderLobby(net.room, net.playerId);
  } else {
    ui.show('screen-menu');
    startDemo();
  }
}

function ensureNet() {
  if (net) return net;
  net = new Network();
  net.on('connect', () => ui.setNetStatus(t('connected'), true));
  net.on('disconnect', () => ui.setNetStatus(t('disconnected'), false));
  net.on('lobby', (room) => {
    ui.renderLobby(room, net.playerId);
    if (ui.currentScreen !== 'race' && ui.currentScreen !== 'lobby') ui.show('screen-lobby');
  });
  net.on('start', (payload) => startOnlineRace(payload));
  net.on('snapshot', (snap) => game.applySnapshot(snap));
  net.on('event', (msg) => {
    if (!msg) return;
    if (msg.kind === 'jail' && msg.data && msg.data.target && net && msg.data.target === net.playerId) {
      game.jailSelf(30);
    }
    if (msg.kind === 'hit' && msg.data && msg.data.target && net && msg.data.target === net.playerId) {
      game.damage(Number(msg.data.damage) || 20, 'player');
    }
  });
  net.on('finished', (payload) => {
    lastOrder = payload.order || lastOrder;
    if (ui.currentScreen === 'results') ui.showResults(lastOrder, net.playerId, game.finishTime);
  });
  return net;
}

document.getElementById('inputName').addEventListener('input', (e) => {
  settings.name = e.target.value;
  persist();
  if (net && net.playerId) net.updateProfile(profile());
});

document.getElementById('btnCreate').addEventListener('click', () => {
  const n = ensureNet();
  ui.error('');
  const mapId = document.getElementById('selectMap').value;
  const laps = Number(document.getElementById('selectLaps').value) || 2;
  settings.mapId = mapId;
  persist();
  n.createRoom(profile(), mapId, laps, (res) => {
    if (!res || !res.ok) {
      ui.error(errText(res && res.error));
      return;
    }
    ui.renderLobby(res.room, n.playerId);
    ui.show('screen-lobby');
    ui.setNetStatus('P2P', true);
  });
});

document.getElementById('btnJoin').addEventListener('click', () => {
  const code = document.getElementById('inputCode').value.trim().toUpperCase();
  if (code.length < 4) return;
  const n = ensureNet();
  ui.error('');
  n.joinRoom(code, profile(), (res) => {
    if (!res || !res.ok) {
      ui.error(errText(res && res.error));
      return;
    }
    ui.renderLobby(res.room, n.playerId);
    ui.show('screen-lobby');
    ui.setNetStatus('P2P', true);
  });
});

document.getElementById('btnStart').addEventListener('click', () => {
  if (!net) return;
  net.startRace((res) => {
    if (res && !res.ok) ui.error(t('hostOnly'));
  });
});

document.getElementById('btnReady').addEventListener('click', () => {
  if (!net) return;
  net.updateProfile({ ready: true });
});

const leaveBtn = document.getElementById('btnLeave');
if (leaveBtn) leaveBtn.addEventListener('click', () => {
  if (net) net.leave();
  ui.show('screen-menu');
  startDemo();
});
const lobbyLeave = document.getElementById('btnLobbyLeave');
if (lobbyLeave) lobbyLeave.addEventListener('click', () => {
  if (net) net.leave();
  ui.show('screen-menu');
  startDemo();
});

ui.bindSettings(settings, (key, value) => {
  if (key === 'quality') {
    game.setQuality(value);
  } else if (key === 'lang') {
    ui.setLang(value);
  } else if (key === 'camera') {
    game.cameraRig.setMode(value);
  } else if (key === 'sound') {
    game.audio.setEnabled(value);
  } else if (key === 'tilt') {
    game.input.tiltEnabled = value;
  } else if (key === 'autoQuality') {
    game.perf.auto = !!value;
  }
  settings[key] = value;
  persist();
});

async function boot() {
  ui.setLoadProgress(0.15);
  document.getElementById('inputName').value = settings.name || '';
  await game.init();
  ui.setLoadProgress(0.5);
  game.setMap(settings.mapId || 'city');
  ui.setLoadProgress(0.75);
  startDemo();
  ui.refreshText();
  ui.show('screen-menu');
  ui.setLoadProgress(1);
  window.__seba2 = { game, ui, settings };
  window.__seba2Back = () => ui.back();
}

boot().catch((err) => {
  const text = document.getElementById('loadText');
  if (text) text.textContent = `خطأ في التحميل: ${err && err.message ? err.message : err}`;
});
