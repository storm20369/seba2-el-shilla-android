export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.started = false;
    this.enabled = true;
    this.volume = 0.7;
  }

  start(def) {
    if (this.started) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? this.volume : 0;
    this.master.connect(this.ctx.destination);

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 1600;
    this.engineFilter.Q.value = 6;
    this.engineGain.connect(this.engineFilter);
    this.engineFilter.connect(this.master);

    this.oscillators = [];
    const harmonics = (def && def.sound && def.sound.harmonics) || [1, 2, 3.01, 4.2];
    const type = (def && def.sound && def.sound.type) || 'sawtooth';
    harmonics.forEach((h, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? type : 'sine';
      osc.frequency.value = ((def && def.sound && def.sound.base) || 80) * h;
      const g = this.ctx.createGain();
      g.gain.value = 0.5 / (i + 1.4);
      osc.connect(g);
      g.connect(this.engineGain);
      osc.start();
      this.oscillators.push({ osc, harmonic: h, gain: g });
    });

    const noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = this.ctx.createBufferSource();
    this.noise.buffer = noiseBuffer;
    this.noise.loop = true;
    this.tireFilter = this.ctx.createBiquadFilter();
    this.tireFilter.type = 'bandpass';
    this.tireFilter.frequency.value = 2100;
    this.tireFilter.Q.value = 1.2;
    this.tireGain = this.ctx.createGain();
    this.tireGain.gain.value = 0;
    this.noise.connect(this.tireFilter);
    this.tireFilter.connect(this.tireGain);
    this.tireGain.connect(this.master);
    this.noise.start();

    this.baseFreq = (def && def.sound && def.sound.base) || 80;
    this.harmonics = harmonics;
    this.started = true;
  }

  update(rpm, throttle, driftAmount, speedKmh) {
    if (!this.started || !this.ctx) return;
    const t = this.ctx.currentTime;
    const norm = Math.max(0, Math.min(1, (rpm - 800) / 7000));
    const freq = this.baseFreq * (0.55 + norm * 2.4);
    this.oscillators.forEach(({ osc, harmonic }) => {
      osc.frequency.setTargetAtTime(freq * harmonic, t, 0.05);
    });
    this.engineFilter.frequency.setTargetAtTime(700 + norm * 3800 + throttle * 900, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.06 + norm * 0.12 + throttle * 0.06, t, 0.1);
    this.tireGain.gain.setTargetAtTime(Math.min(0.16, driftAmount * 0.22 + speedKmh / 9000), t, 0.08);
    this.tireFilter.frequency.setTargetAtTime(1500 + speedKmh * 6, t, 0.1);
  }

  shift() {
    if (!this.started || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(this.baseFreq * 2.6, t);
    osc.frequency.exponentialRampToValueAtTime(this.baseFreq * 1.15, t + 0.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.1, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.setTargetAtTime(on ? this.volume : 0, this.ctx.currentTime, 0.05);
  }

  setCar(def) {
    this.baseFreq = (def && def.sound && def.sound.base) || 80;
  }
}
