import * as THREE from 'three';

const MODES = ['chase', 'hood', 'cockpit', 'cinematic'];

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.mode = 'chase';
    this.current = new THREE.Vector3(0, 6, -12);
    this.lookAt = new THREE.Vector3();
    this.cinematicAngle = 0;
    this.shake = 0;
  }

  nextMode() {
    const i = MODES.indexOf(this.mode);
    this.mode = MODES[(i + 1) % MODES.length];
    return this.mode;
  }

  setMode(mode) {
    if (MODES.includes(mode)) this.mode = mode;
  }

  update(dt, carPos, carQuat, speedKmh) {
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(carQuat);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(carQuat);
    let targetPos = new THREE.Vector3();
    let targetLook = new THREE.Vector3();
    const speedT = Math.min(1, speedKmh / 220);

    if (this.mode === 'chase') {
      const back = forward.clone().multiplyScalar(-(7.2 + speedT * 2.6));
      targetPos.copy(carPos).add(back).add(up.clone().multiplyScalar(2.9));
      targetLook.copy(carPos).add(forward.clone().multiplyScalar(9)).add(up.clone().multiplyScalar(1.1));
      this.current.lerp(targetPos, Math.min(1, dt * 5.5));
    } else if (this.mode === 'hood') {
      targetPos.copy(carPos).add(forward.clone().multiplyScalar(1.4)).add(up.clone().multiplyScalar(0.95));
      targetLook.copy(carPos).add(forward.clone().multiplyScalar(30)).add(up.clone().multiplyScalar(1.2));
      this.current.lerp(targetPos, Math.min(1, dt * 18));
    } else if (this.mode === 'cockpit') {
      targetPos.copy(carPos).add(forward.clone().multiplyScalar(-0.15)).add(up.clone().multiplyScalar(1.05));
      targetLook.copy(carPos).add(forward.clone().multiplyScalar(28)).add(up.clone().multiplyScalar(1.15));
      this.current.lerp(targetPos, Math.min(1, dt * 22));
    } else {
      this.cinematicAngle += dt * (0.25 + speedT * 0.2);
      const radius = 11 + speedT * 5;
      targetPos.set(
        carPos.x + Math.cos(this.cinematicAngle) * radius,
        carPos.y + 3.6 + Math.sin(this.cinematicAngle * 0.7) * 1.4,
        carPos.z + Math.sin(this.cinematicAngle) * radius
      );
      targetLook.copy(carPos).add(up.clone().multiplyScalar(0.9));
      this.current.lerp(targetPos, Math.min(1, dt * 3.2));
    }

    this.shake = Math.max(0, this.shake - dt * 2.4);
    const jitter = this.shake * 0.18;
    this.camera.position.copy(this.current);
    if (jitter > 0) {
      this.camera.position.x += (Math.random() - 0.5) * jitter;
      this.camera.position.y += (Math.random() - 0.5) * jitter;
    }
    this.lookAt.lerp(targetLook, Math.min(1, dt * 12));
    this.camera.lookAt(this.lookAt);
  }
}
