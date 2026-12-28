import * as THREE from 'three';
import * as RAPIER from '@dimforge/rapier3d-compat';

export async function initPhysics() {
  await RAPIER.init();
  return RAPIER;
}

const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);

const GEAR_STEPS = [0, 12, 24, 40, 58, 78, 100, 130, 999];

export class Vehicle {
  constructor({ RAPIER: R, world, def, spawn, heading = 0, color = '#c92a2a' }) {
    this.RAPIER = R;
    this.world = world;
    this.def = def;
    this.color = color;
    this.steer = 0;
    this.throttle = 0;
    this.brakeInput = 0;
    this.handbrake = false;
    this.wheelRoll = [0, 0, 0, 0];
    this.forwardSign = 1;
    this.detectTimer = 0;
    this.spawn = { ...spawn };
    this.spawnHeading = heading;

    const q = new THREE.Quaternion().setFromAxisAngle(UP, heading);
    this.body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(spawn.x, spawn.y, spawn.z)
        .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
        .setLinearDamping(0.08)
        .setAngularDamping(0.55)
        .setCcdEnabled(true)
        .setCanSleep(false)
    );

    const colliderDesc = R.ColliderDesc.cuboid(def.halfWidth, def.halfHeight, def.halfLength)
      .setTranslation(0, -0.1, 0)
      .setMass(def.mass)
      .setFriction(0.75)
      .setRestitution(0.05);
    this.collider = world.createCollider(colliderDesc, this.body);

    this.controller = world.createVehicleController(this.body);
    try {
      this.controller.indexUpAxis = 1;
    } catch (err) {
      /* default axis is up */
    }

    const s = def.suspension;
    const positions = [
      { x: -def.trackWidth, z: def.wheelbase, front: true },
      { x: def.trackWidth, z: def.wheelbase, front: true },
      { x: -def.trackWidth, z: -def.wheelbase, front: false },
      { x: def.trackWidth, z: -def.wheelbase, front: false }
    ];
    this.wheels = positions;
    positions.forEach((p) => {
      this.controller.addWheel(
        { x: p.x, y: -def.halfHeight + 0.06, z: p.z },
        { x: 0, y: -1, z: 0 },
        { x: -1, y: 0, z: 0 },
        s.rest,
        def.wheelRadius
      );
    });
    positions.forEach((p, i) => {
      this.controller.setWheelSuspensionStiffness(i, s.stiffness);
      this.controller.setWheelMaxSuspensionTravel(i, s.travel);
      this.controller.setWheelSuspensionCompression(i, 0.85);
      this.controller.setWheelSuspensionRelaxation(i, 0.92);
      this.controller.setWheelMaxSuspensionForce(i, 26000);
      this.controller.setWheelFrictionSlip(i, p.front ? def.gripFront : def.gripRear);
      this.controller.setWheelSideFrictionStiffness(i, 1.0);
    });

    this._pos = new THREE.Vector3();
    this._quat = new THREE.Quaternion();
    this._vel = new THREE.Vector3();
  }

  setInput(input) {
    this.throttle = THREE.MathUtils.clamp(input.throttle || 0, -1, 1);
    this.brakeInput = THREE.MathUtils.clamp(input.brake || 0, 0, 1);
    this.steerTarget = THREE.MathUtils.clamp(input.steer || 0, -1, 1);
    this.handbrake = !!input.handbrake;
  }

  forwardSpeed() {
    const v = this.body.linvel();
    this._quat.set(this.body.rotation().x, this.body.rotation().y, this.body.rotation().z, this.body.rotation().w);
    const fwd = FORWARD.clone().applyQuaternion(this._quat);
    return v.x * fwd.x + v.y * fwd.y + v.z * fwd.z;
  }

  speedKmh() {
    const v = this.body.linvel();
    return Math.hypot(v.x, v.y, v.z) * 3.6;
  }

  gear() {
    const kmh = Math.abs(this.forwardSpeed()) * 3.6;
    for (let i = 0; i < GEAR_STEPS.length - 1; i++) {
      if (kmh < GEAR_STEPS[i + 1]) return { gear: i + 1, ratio: (kmh - GEAR_STEPS[i]) / (GEAR_STEPS[i + 1] - GEAR_STEPS[i]) };
    }
    return { gear: 7, ratio: 0.9 };
  }

  rpm() {
    const g = this.gear();
    return 900 + g.ratio * 6200 + Math.abs(this.forwardSpeed()) * 12;
  }

  applyControls(dt) {
    const def = this.def;
    const fwd = this.forwardSpeed();
    const speedFactor = THREE.MathUtils.clamp(Math.abs(fwd) / 42, 0, 1);
    const steerLimit = def.steerMax * (1 - 0.55 * speedFactor);
    const target = (this.steerTarget || 0) * steerLimit;
    this.steer += (target - this.steer) * Math.min(1, dt * 9);

    const g = this.gear();
    const ratio = Math.min(1, Math.max(0, g.ratio));
    const torqueCurve = 0.55 + 0.65 * Math.sin(Math.PI * (0.15 + ratio * 0.8));
    const topMs = def.topSpeed / 3.6;
    const powerFactor = Math.max(0.04, 1 - Math.pow(Math.abs(fwd) / topMs, 2));
    let engine = 0;
    let brake = this.brakeInput * def.brakeForce;

    if (this.throttle > 0.02) {
      engine = this.throttle * def.engineForce * 3 * torqueCurve * powerFactor;
      if (fwd < -0.6) brake = Math.max(brake, def.brakeForce * 0.7);
    } else if (this.throttle < -0.02) {
      if (fwd > 0.8) {
        brake = Math.max(brake, Math.abs(this.throttle) * def.brakeForce);
      } else {
        engine = this.throttle * def.engineForce * 1.6;
      }
    }

    const rearGrip = this.handbrake ? def.gripRear * 0.42 : def.gripRear;

    this.wheels.forEach((p, i) => {
      if (p.front) {
        this.controller.setWheelSteering(i, this.steer);
        this.controller.setWheelEngineForce(i, engine * 0.28);
        this.controller.setWheelBrake(i, brake);
        this.controller.setWheelFrictionSlip(i, def.gripFront);
      } else {
        this.controller.setWheelSteering(i, 0);
        this.controller.setWheelEngineForce(i, engine * 0.72);
        this.controller.setWheelBrake(i, this.handbrake ? def.brakeForce * 1.1 : brake);
        this.controller.setWheelFrictionSlip(i, rearGrip);
      }
    });

    this.controller.updateVehicle(dt);
  }

  step(dt) {
    this.applyControls(dt);
    this.world.timestep = dt;
    this.world.step();
    this.syncWheels(dt);
  }

  syncWheels(dt) {
    const speed = this.forwardSpeed();
    for (let i = 0; i < 4; i++) {
      const roll = (this.controller.wheelRotation(i) || 0);
      const steer = (this.controller.wheelSteering(i) || 0);
      const susp = this.controller.wheelSuspensionLength(i);
      const conn = this.controller.wheelChassisConnectionPointCs(i);
      this.wheelRoll[i] = roll;
      this.wheelState = this.wheelState || [];
      this.wheelState[i] = {
        y: conn ? conn.y - (susp === null || susp === undefined ? this.def.suspension.rest : susp) : -this.def.halfHeight,
        roll,
        steer
      };
    }
    this.lastForwardSpeed = speed;
  }

  position(out = this._pos) {
    const t = this.body.translation();
    return out.set(t.x, t.y, t.z);
  }

  quaternion(out = this._quat) {
    const r = this.body.rotation();
    return out.set(r.x, r.y, r.z, r.w);
  }

  velocity(out = this._vel) {
    const v = this.body.linvel();
    return out.set(v.x, v.y, v.z);
  }

  reset(spawn, heading) {
    const q = new THREE.Quaternion().setFromAxisAngle(UP, heading);
    this.body.setTranslation({ x: spawn.x, y: spawn.y, z: spawn.z }, true);
    this.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.steer = 0;
  }

  dispose() {
    if (this.controller) this.world.removeVehicleController(this.controller);
    if (this.body) this.world.removeRigidBody(this.body);
  }
}

export class RemoteCar {
  constructor({ RAPIER: R, world, def }) {
    this.RAPIER = R;
    this.world = world;
    this.def = def;
    this.body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -50, 0));
    this.collider = world.createCollider(
      R.ColliderDesc.cuboid(def.halfWidth, def.halfHeight, def.halfLength).setFriction(0.6),
      this.body
    );
    this.target = new THREE.Vector3(0, -50, 0);
    this.targetQuat = new THREE.Quaternion();
  }

  setTarget(pos, quat) {
    this.target.copy(pos);
    this.targetQuat.copy(quat);
  }

  step() {
    this.body.setNextKinematicTranslation({ x: this.target.x, y: this.target.y, z: this.target.z });
    this.body.setNextKinematicRotation({ x: this.targetQuat.x, y: this.targetQuat.y, z: this.targetQuat.z, w: this.targetQuat.w });
  }

  dispose() {
    this.world.removeRigidBody(this.body);
  }
}
