import { t } from './i18n.js';

const MAP_RANGE = { city: 300, circuit: 230, mountain: 300 };

export class Minimap {
  constructor(canvas, mapId = 'city') {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mapId = mapId;
    this.base = document.createElement('canvas');
    this.base.width = 256;
    this.base.height = 256;
    this.range = MAP_RANGE[mapId] || 300;
    this.buildBase();
  }

  setMap(mapId) {
    if (mapId === this.mapId) return;
    this.mapId = mapId;
    this.range = MAP_RANGE[mapId] || 300;
    this.buildBase();
  }

  toMap(x, z) {
    const size = this.base.width;
    return {
      x: ((x / this.range) * 0.5 + 0.5) * size,
      y: ((z / this.range) * 0.5 + 0.5) * size
    };
  }

  buildBase() {
    const ctx = this.base.getContext('2d');
    const size = this.base.width;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#0b1017';
    ctx.fillRect(0, 0, size, size);

    if (this.mapId === 'city') {
      ctx.strokeStyle = '#39424f';
      ctx.lineWidth = 7;
      const step = (62 / this.range) * (size / 2);
      for (let i = -4; i <= 4; i++) {
        const p = size / 2 + i * step;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(size, p);
        ctx.stroke();
      }
      ctx.fillStyle = '#1b2431';
      for (let gx = -4; gx < 4; gx++) {
        for (let gz = -4; gz < 4; gz++) {
          const cx = size / 2 + (gx + 0.5) * step;
          const cz = size / 2 + (gz + 0.5) * step;
          ctx.fillRect(cx - step * 0.32, cz - step * 0.32, step * 0.64, step * 0.64);
        }
      }
    } else if (this.mapId === 'circuit') {
      ctx.strokeStyle = '#39424f';
      ctx.lineWidth = 14;
      const rx = (190 / this.range) * (size / 2);
      const rz = (120 / this.range) * (size / 2);
      ctx.beginPath();
      ctx.ellipse(size / 2, size / 2, rx, rz, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#39424f';
      ctx.lineWidth = 10;
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const r = 200 + 42 * Math.sin(a * 2.1) + 18 * Math.cos(a * 3.3);
        const p = this.toMap(Math.cos(a) * r, Math.sin(a) * r);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(120,160,220,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);
  }

  update(playerPos, heading, others = [], checkpoints = null, activeCp = -1) {
    const ctx = this.ctx;
    const size = this.canvas.width;
    const scale = size / this.base.width;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(this.base, 0, 0, size, size);

    if (checkpoints && activeCp >= 0 && checkpoints[activeCp]) {
      const cp = this.toMap(checkpoints[activeCp].x, checkpoints[activeCp].z);
      ctx.strokeStyle = '#2fd4ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cp.x * scale, cp.y * scale, 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const other of others) {
      const p = this.toMap(other.x, other.z);
      ctx.fillStyle = '#ff9f43';
      ctx.beginPath();
      ctx.arc(p.x * scale, p.y * scale, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    if (playerPos) {
      const p = this.toMap(playerPos.x, playerPos.z);
      ctx.save();
      ctx.translate(p.x * scale, p.y * scale);
      ctx.rotate(heading);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(5, 6);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}
