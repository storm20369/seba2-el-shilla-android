export class InputManager {
  constructor() {
    this.keys = new Set();
    this.touch = { throttle: 0, brake: 0, steer: 0, handbrake: false };
    this.tiltEnabled = false;
    this.tiltSteer = 0;
    this.onCamera = null;
    this.onReset = null;
    this.onPause = null;
    this.wheelValue = 0;
    this._bind();
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (this.keys.has(e.code)) return;
      this.keys.add(e.code);
      if (e.code === 'KeyC' && this.onCamera) this.onCamera();
      if (e.code === 'KeyR' && this.onReset) this.onReset();
      if (e.code === 'Escape' && this.onPause) this.onPause();
      if (e.code === 'KeyE' && this.onInteract) this.onInteract();
      if (e.code === 'KeyF' && this.onAction) this.onAction();
      if (e.code === 'KeyX' && this.onFire) this.onFire();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    window.addEventListener('deviceorientation', (e) => {
      if (!this.tiltEnabled) return;
      const gamma = e.gamma || 0;
      this.tiltSteer = Math.max(-1, Math.min(1, gamma / 22));
    });

    const wheel = document.getElementById('steerWheel');
    if (wheel) {
      let dragging = false;
      const knob = wheel.querySelector('.wheel-knob');
      const update = (clientX) => {
        const rect = wheel.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const dx = clientX - cx;
        const norm = Math.max(-1, Math.min(1, dx / (rect.width * 0.42)));
        this.wheelValue = norm;
        if (knob) knob.style.transform = `translateX(${norm * rect.width * 0.3}px)`;
      };
      wheel.addEventListener('pointerdown', (e) => {
        dragging = true;
        wheel.setPointerCapture(e.pointerId);
        update(e.clientX);
      });
      wheel.addEventListener('pointermove', (e) => {
        if (dragging) update(e.clientX);
      });
      const end = () => {
        dragging = false;
        this.wheelValue = 0;
        if (knob) knob.style.transform = 'translateX(0px)';
      };
      wheel.addEventListener('pointerup', end);
      wheel.addEventListener('pointercancel', end);
      wheel.addEventListener('pointerleave', () => {
        if (dragging) end();
      });
    }

    const bindHold = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      const on = (e) => {
        e.preventDefault();
        this.touch[key] = key === 'handbrake' ? true : 1;
        el.classList.add('active');
      };
      const off = (e) => {
        if (e) e.preventDefault();
        this.touch[key] = key === 'handbrake' ? false : 0;
        el.classList.remove('active');
      };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointercancel', off);
      el.addEventListener('pointerleave', off);
    };
    bindHold('btnGas', 'throttle');
    bindHold('btnBrake', 'brake');
    bindHold('btnHandbrake', 'handbrake');
    bindHold('btnLeft', 'steerLeft');
    bindHold('btnRight', 'steerRight');
  }

  read() {
    const k = this.keys;
    const throttle = k.has('KeyW') || k.has('ArrowUp') ? 1 : this.touch.throttle;
    const brake = k.has('KeyS') || k.has('ArrowDown') ? 1 : this.touch.brake;
    let steer = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) steer += 1;
    if (k.has('KeyD') || k.has('ArrowRight')) steer -= 1;
    if (this.touch.steerLeft) steer += 1;
    if (this.touch.steerRight) steer -= 1;
    if (Math.abs(this.wheelValue) > 0.02) steer = -this.wheelValue;
    if (this.tiltEnabled && Math.abs(this.tiltSteer) > 0.06) steer = -this.tiltSteer;
    const handbrake = k.has('Space') || this.touch.handbrake;
    const run = k.has('ShiftLeft') || k.has('ShiftRight');
    return { throttle, brake, steer: Math.max(-1, Math.min(1, steer)), handbrake, run };
  }
}
