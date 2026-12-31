import * as THREE from 'three';
import { makeBubble } from './npc.js';

// Police officers and shop guards.
// Cops spawn at the station when a robbery is reported, run the player down and
// arrest him on contact. Guards stand inside the bank and the jewellery shop and
// shoot when the alarm is on.

const UP = new THREE.Vector3(0, 1, 0);

class Agent {
  constructor({ RAPIER, world, scene, spawn, kind }) {
    this.RAPIER = RAPIER;
    this.world = world;
    this.scene = scene;
    this.kind = kind; // 'cop' | 'guard'
    this.state = 'idle';
    this.heading = 0;
    this.cooldown = 0;
    this.bubble = null;
    this.bubbleTimer = 0;
    this.home = { x: spawn.x, y: spawn.y, z: spawn.z };
    this.speed = kind === 'cop' ? 5.2 : 3.4;

    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(spawn.x, spawn.y, spawn.z)
        .lockRotations()
        .setLinearDamping(0.4)
        .setCcdEnabled(true)
    );
    this.collider = world.createCollider(
      RAPIER.ColliderDesc.capsule(0.5, 0.28).setMass(80).setFriction(0.6),
      this.body
    );

    const navy = new THREE.MeshStandardMaterial({ color: kind === 'cop' ? 0x1c2f5a : 0x24272c, roughness: 0.75 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xc98f63, roughness: 0.7 });
    const white = new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.6 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x2b2f35, metalness: 0.9, roughness: 0.3 });

    this.mesh = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.46, 4, 8), navy);
    torso.position.y = 0.25;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), skin);
    head.position.y = 0.77;
    this.mesh.add(torso, head);
    if (kind === 'cop') {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 10), white);
      cap.position.y = 0.92;
      this.mesh.add(cap);
    } else {
      const vest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.4, 0.26), white);
      vest.position.y = 0.34;
      this.mesh.add(vest);
    }
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.34), steel);
    gun.position.set(0.28, 0.34, 0.2);
    this.mesh.add(gun);
    this.mesh.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    scene.add(this.mesh);
    this.target = new THREE.Vector3(spawn.x, spawn.y, spawn.z);
  }

  say(text, seconds = 2.5) {
    if (this.bubble) {
      this.scene.remove(this.bubble);
      this.bubble.material.map.dispose();
      this.bubble.material.dispose();
    }
    this.bubble = makeBubble(text);
    this.scene.add(this.bubble);
    this.bubbleTimer = seconds;
  }

  moveTo(x, z, speed) {
    const p = this.body.translation();
    const dx = x - p.x;
    const dz = z - p.z;
    const len = Math.hypot(dx, dz);
    const v = this.body.linvel();
    if (len > 0.4) {
      this.body.setLinvel({ x: (dx / len) * speed, y: v.y, z: (dz / len) * speed }, true);
      this.heading = Math.atan2(dx, dz);
    } else {
      this.body.setLinvel({ x: 0, y: v.y, z: 0 }, true);
    }
    return len;
  }

  syncMesh(dt) {
    const p = this.body.translation();
    this.mesh.position.set(p.x, p.y - 0.72, p.z);
    this.mesh.rotation.y = this.heading;
    if (this.bubbleTimer > 0) {
      this.bubbleTimer -= dt;
      if (this.bubble) this.bubble.position.set(p.x, p.y + 1.6, p.z);
      if (this.bubbleTimer <= 0 && this.bubble) {
        this.scene.remove(this.bubble);
        this.bubble.material.map.dispose();
        this.bubble.material.dispose();
        this.bubble = null;
      }
    }
  }

  dispose() {
    this.scene.remove(this.mesh);
    if (this.bubble) {
      this.scene.remove(this.bubble);
      this.bubble.material.map.dispose();
      this.bubble.material.dispose();
      this.bubble = null;
    }
    this.world.removeRigidBody(this.body);
  }
}

export class PoliceSystem {
  constructor({ RAPIER, world, scene, station }) {
    this.RAPIER = RAPIER;
    this.world = world;
    this.scene = scene;
    this.station = station || { x: 93, z: 31 };
    this.cops = [];
    this.guards = [];
    this.arrested = false;
    this.lastDispatch = 0;
  }

  addGuard(post) {
    const guard = new Agent({
      RAPIER: this.RAPIER,
      world: this.world,
      scene: this.scene,
      spawn: { x: post.x, y: post.y || 1.2, z: post.z },
      kind: 'guard'
    });
    guard.post = { x: post.x, z: post.z };
    guard.place = post.place || '';
    this.guards.push(guard);
    return guard;
  }

  dispatch(playerPos, count = 2) {
    const now = performance.now();
    if (now - this.lastDispatch < 1500) return 0;
    this.lastDispatch = now;
    let spawned = 0;
    for (let i = 0; i < count && this.cops.length < 6; i++) {
      const angle = (i / Math.max(1, count)) * Math.PI * 2;
      const cop = new Agent({
        RAPIER: this.RAPIER,
        world: this.world,
        scene: this.scene,
        spawn: {
          x: this.station.x + Math.cos(angle) * 6,
          y: 1.4,
          z: this.station.z - 10 + Math.sin(angle) * 4
        },
        kind: 'cop'
      });
      cop.state = 'chase';
      cop.say('وقف مكانك!', 2.5);
      this.cops.push(cop);
      spawned++;
    }
    return spawned;
  }

  update(dt, playerPos, wanted, onArrest, onDamage) {
    this.arrested = false;
    for (const cop of this.cops) {
      if (wanted > 0 && playerPos) {
        cop.state = 'chase';
        const d = cop.moveTo(playerPos.x, playerPos.z, cop.speed);
        if (d < 2.2 && !this.arrested) {
          this.arrested = true;
          cop.say('كلبشه!', 2.5);
          if (onArrest) onArrest(cop);
        }
      } else {
        cop.state = 'return';
        cop.moveTo(cop.home.x, cop.home.z, cop.speed * 0.6);
      }
      cop.syncMesh(dt);
    }

    for (const guard of this.guards) {
      guard.cooldown -= dt;
      if (wanted > 0 && playerPos) {
        const p = guard.body.translation();
        const d = Math.hypot(playerPos.x - p.x, playerPos.z - p.z);
        guard.heading = Math.atan2(playerPos.x - p.x, playerPos.z - p.z);
        guard.body.setLinvel({ x: 0, y: guard.body.linvel().y, z: 0 }, true);
        if (d < 22 && guard.cooldown <= 0) {
          guard.cooldown = 1.5;
          guard.say('ارمي السلاح!', 2);
          if (onDamage) onDamage(9 + Math.round(Math.random() * 6), guard);
        }
      } else if (guard.post) {
        guard.moveTo(guard.post.x, guard.post.z, 1.2);
      }
      guard.syncMesh(dt);
    }
  }

  clearCops() {
    for (const cop of this.cops) cop.dispose();
    this.cops = [];
  }

  dispose() {
    this.clearCops();
    for (const guard of this.guards) guard.dispose();
    this.guards = [];
  }
}
