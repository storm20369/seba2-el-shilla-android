import * as THREE from 'three';

const SKIN = 0xc98f63;

export class Character {
  constructor({ RAPIER, world, scene, spawn, shirt = 0x2f6db5 }) {
    this.RAPIER = RAPIER;
    this.world = world;
    this.scene = scene;
    this.heading = 0;
    this.move = { x: 0, z: 0, run: false };
    this.walkSpeed = 4.4;
    this.runSpeed = 7.6;
    this.walkPhase = 0;

    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(spawn.x, spawn.y, spawn.z)
        .lockRotations()
        .setLinearDamping(0.15)
        .setCcdEnabled(true)
    );
    this.collider = world.createCollider(
      RAPIER.ColliderDesc.capsule(0.55, 0.3).setMass(78).setFriction(0.4),
      this.body
    );

    this.mesh = this.buildMesh(shirt);
    scene.add(this.mesh);
    this._pos = new THREE.Vector3();
  }

  buildMesh(shirt) {
    const group = new THREE.Group();
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.75 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.7 });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.5, 4, 10), shirtMat);
    torso.position.y = 0.25;
    group.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), skinMat);
    head.position.y = 0.78;
    group.add(head);

    const legs = [];
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.5, 4, 8), pantsMat);
      leg.position.set(side * 0.12, -0.35, 0);
      group.add(leg);
      legs.push(leg);
    }
    const arms = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.42, 4, 8), shirtMat);
      arm.position.set(side * 0.32, 0.28, 0);
      group.add(arm);
      arms.push(arm);
    }
    group.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    group.userData = { legs, arms };
    return group;
  }

  setMove(x, z, run) {
    this.move.x = x;
    this.move.z = z;
    this.move.run = !!run;
  }

  step(dt) {
    const len = Math.hypot(this.move.x, this.move.z);
    const v = this.body.linvel();
    if (len > 0.01) {
      const speed = this.move.run ? this.runSpeed : this.walkSpeed;
      this.body.setLinvel({ x: (this.move.x / len) * speed, y: v.y, z: (this.move.z / len) * speed }, true);
      this.heading = Math.atan2(this.move.x, this.move.z);
      this.walkPhase += dt * (this.move.run ? 12 : 8);
    } else {
      this.body.setLinvel({ x: v.x * 0.6, y: v.y, z: v.z * 0.6 }, true);
      this.walkPhase += dt * 2;
    }
    const swing = Math.sin(this.walkPhase) * (len > 0.01 ? 0.5 : 0.06);
    const parts = this.mesh.userData;
    if (parts && parts.legs) {
      parts.legs[0].rotation.x = swing;
      parts.legs[1].rotation.x = -swing;
      parts.arms[0].rotation.x = -swing * 0.8;
      parts.arms[1].rotation.x = swing * 0.8;
    }
  }

  position(out = this._pos) {
    const t = this.body.translation();
    return out.set(t.x, t.y, t.z);
  }

  quaternion(out = new THREE.Quaternion()) {
    return out.setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.heading);
  }

  syncMesh() {
    const t = this.body.translation();
    this.mesh.position.set(t.x, t.y - 0.75, t.z);
    this.mesh.rotation.y = this.heading;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    this.world.removeRigidBody(this.body);
  }
}
