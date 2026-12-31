import * as THREE from 'three';

// Lines Kamal dictated, kept exactly as he wrote them.
export const LINES = {
  follow: 'مالك يسطي شكلك مش مظبوط',
  leave: ['سبني ف حالي ياعم', 'يا عم أمشي هضربك وربنا'],
  driverFlee: ['وربنا لبلغ عنك', 'وربنا هنفخك يا بن الجزمه'],
  robbed: ['خد كل حاجة وسيبني', 'حسبي الله ونعم الوكيل']
};

const SHIRTS = [0x2f6db5, 0x8d3d3d, 0x3f7a4a, 0x6b5a9a, 0xb8863b, 0x4a5a6a];

export function makeBubble(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(12,16,24,0.86)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(8, 16, 496, 88, 22);
  else ctx.rect(8, 16, 496, 88);
  ctx.fill();
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 60, 470);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(6.4, 1.6, 1);
  return sprite;
}

class Pedestrian {
  constructor({ RAPIER, world, scene, spawn, type }) {
    this.RAPIER = RAPIER;
    this.world = world;
    this.scene = scene;
    this.type = type; // 'normal' | 'runner' | 'fighter' | 'thug'
    this.money = 60 + Math.floor(Math.random() * 340);
    this.maxHealth = type === 'thug' ? 130 : type === 'fighter' ? 95 : 60;
    this.health = this.maxHealth;
    this.dead = false;
    this.state = 'walk';
    this.speed = 1.6 + Math.random() * 0.8;
    this.followTimer = 0;
    this.saidFollow = false;
    this.saidLeave = false;
    this.attackCooldown = 0;
    this.bubble = null;
    this.bubbleTimer = 0;
    this.heading = Math.random() * Math.PI * 2;

    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(spawn.x, spawn.y, spawn.z)
        .lockRotations()
        .setLinearDamping(0.3)
        .setCcdEnabled(true)
    );
    this.collider = world.createCollider(
      RAPIER.ColliderDesc.capsule(0.5, 0.28).setMass(70).setFriction(0.5),
      this.body
    );

    const shirt = SHIRTS[Math.floor(Math.random() * SHIRTS.length)];
    this.mesh = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.45, 4, 8), new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.8 }));
    torso.position.y = 0.25;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc98f63, roughness: 0.7 }));
    head.position.y = 0.76;
    this.mesh.add(torso, head);
    if (type === 'thug') {
      const weapon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.4), new THREE.MeshStandardMaterial({ color: 0x22262c, metalness: 0.9, roughness: 0.3 }));
      weapon.position.set(0.3, 0.3, 0.22);
      this.mesh.add(weapon);
    }
    this.mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(this.mesh);
    this.target = new THREE.Vector3(spawn.x, spawn.y, spawn.z);
    this.pickWaypoint();
  }

  pickWaypoint() {
    const a = Math.random() * Math.PI * 2;
    const r = 12 + Math.random() * 40;
    const p = this.body.translation();
    this.target.set(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r);
  }

  say(text, seconds = 3) {
    if (this.bubble) {
      this.scene.remove(this.bubble);
      this.bubble.material.map.dispose();
      this.bubble.material.dispose();
    }
    this.bubble = makeBubble(text);
    this.scene.add(this.bubble);
    this.bubbleText = text;
    this.bubbleTimer = seconds;
  }

  hurt(amount) {
    if (this.dead) return false;
    this.health -= amount;
    if (this.health <= 0) {
      this.dead = true;
      this.dispose();
      return true;
    }
    this.state = 'flee';
    this.say(LINES.leave[Math.floor(Math.random() * LINES.leave.length)], 2);
    return false;
  }

  flee(fromX, fromZ) {
    if (this.state !== 'flee') this.state = 'flee';
    const p = this.body.translation();
    const dx = p.x - fromX;
    const dz = p.z - fromZ;
    const len = Math.hypot(dx, dz) || 1;
    this.target.set(p.x + (dx / len) * 30, p.y, p.z + (dz / len) * 30);
  }

  update(dt, playerPos, onDamage) {
    const p = this.body.translation();
    const v = this.body.linvel();
    let speed = this.speed;

    if (this.bubbleTimer > 0) {
      this.bubbleTimer -= dt;
      if (this.bubbleTimer <= 0 && this.bubble) {
        this.scene.remove(this.bubble);
        this.bubble.material.map.dispose();
        this.bubble.material.dispose();
        this.bubble = null;
      }
    }

    const distToPlayer = playerPos ? Math.hypot(playerPos.x - p.x, playerPos.z - p.z) : 999;

    if (this.state === 'fight') {
      if (distToPlayer > 2.2 && playerPos) {
        const dx = playerPos.x - p.x;
        const dz = playerPos.z - p.z;
        const len = Math.hypot(dx, dz) || 1;
        this.target.set(p.x + (dx / len) * 6, p.y, p.z + (dz / len) * 6);
      }
      speed = 3.2;
      this.attackCooldown -= dt;
      if (distToPlayer < 2.4 && this.attackCooldown <= 0) {
        this.attackCooldown = this.type === 'thug' ? 1.1 : 1.5;
        const dmg = this.type === 'thug' ? 18 + Math.random() * 10 : 7 + Math.random() * 6;
        if (onDamage) onDamage(Math.round(dmg), this);
      }
    } else if (this.state === 'flee') {
      speed = 5.2;
    }

    // Being followed or chased is what makes a pedestrian talk.
    if (playerPos && this.state !== 'fight' && distToPlayer < 3.6) {
      this.followTimer += dt;
    } else {
      this.followTimer = Math.max(0, this.followTimer - dt * 0.6);
      if (this.followTimer < 0.1) {
        this.saidFollow = false;
        this.saidLeave = false;
      }
    }
    if (!this.saidFollow && this.followTimer > 2) {
      this.saidFollow = true;
      this.say(LINES.follow, 3);
    }
    if (!this.saidLeave && this.followTimer > 5.5) {
      this.saidLeave = true;
      this.say(LINES.leave[Math.floor(Math.random() * LINES.leave.length)], 3);
      if (this.type === 'fighter' || this.type === 'thug') this.state = 'fight';
      else if (this.state === 'walk' && playerPos) this.flee(playerPos.x, playerPos.z);
    }

    const dx = this.target.x - p.x;
    const dz = this.target.z - p.z;
    const len = Math.hypot(dx, dz);
    if (len < 1.5 && this.state === 'walk') this.pickWaypoint();
    if (len > 0.2) {
      this.body.setLinvel({ x: (dx / len) * speed, y: v.y, z: (dz / len) * speed }, true);
      this.heading = Math.atan2(dx, dz);
    } else {
      this.body.setLinvel({ x: 0, y: v.y, z: 0 }, true);
    }
  }

  syncMesh() {
    const p = this.body.translation();
    this.mesh.position.set(p.x, p.y - 0.72, p.z);
    this.mesh.rotation.y = this.heading;
    if (this.bubble) this.bubble.position.set(p.x, p.y + 1.5, p.z);
  }

  removeVehicle(veh) {
    const i = this.traffic.indexOf(veh);
    if (i >= 0) this.traffic.splice(i, 1);
    this.scene.remove(veh.group);
    if (veh.bubble) {
      veh.bubble.material.map.dispose();
      veh.bubble.material.dispose();
      veh.bubble = null;
    }
  }

  dispose() {
    this.scene.remove(this.mesh);
    if (this.bubble) this.scene.remove(this.bubble);
    this.world.removeRigidBody(this.body);
  }
}

export class NpcSystem {
  constructor({ RAPIER, world, scene, count = 10, traffic = 5, roads = [] }) {
    this.RAPIER = RAPIER;
    this.world = world;
    this.scene = scene;
    this.peds = [];
    this.traffic = [];
    this.roads = roads;
    const types = ['normal', 'normal', 'runner', 'runner', 'fighter', 'thug'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 40 + Math.random() * 140;
      this.peds.push(new Pedestrian({
        RAPIER,
        world,
        scene,
        spawn: { x: Math.cos(angle) * radius, y: 1.2, z: Math.sin(angle) * radius },
        type: types[Math.floor(Math.random() * types.length)]
      }));
    }
    this.buildTraffic(traffic);
  }

  buildTraffic(count) {
    const taxiMat = new THREE.MeshStandardMaterial({ color: 0xf0c419, roughness: 0.4, metalness: 0.4 });
    const tuktukMat = new THREE.MeshStandardMaterial({ color: 0x2f8f5b, roughness: 0.6, metalness: 0.2 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.2, metalness: 0.6 });
    for (let i = 0; i < count; i++) {
      const isTaxi = i % 2 === 0;
      const group = new THREE.Group();
      if (isTaxi) {
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.9, 4.2), taxiMat);
        body.position.y = 0.75;
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 2.0), glass);
        cabin.position.set(0, 1.45, -0.1);
        const sign = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.3), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2b0, emissiveIntensity: 1.2 }));
        sign.position.set(0, 1.9, 0.4);
        group.add(body, cabin, sign);
      } else {
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 2.2), tuktukMat);
        body.position.y = 0.85;
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 1.0), glass);
        cabin.position.set(0, 1.5, -0.3);
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.12, 2.0), tuktukMat);
        canopy.position.set(0, 1.95, 0);
        group.add(body, cabin, canopy);
      }
      const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12);
      wheelGeo.rotateZ(Math.PI / 2);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9 });
      for (const [wx, wz] of [[-0.9, 1.3], [0.9, 1.3], [-0.9, -1.3], [0.9, -1.3]]) {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.position.set(wx, 0.32, wz);
        group.add(wheel);
      }
      group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      this.scene.add(group);
      const lane = this.roads.length ? this.roads[Math.floor(Math.random() * this.roads.length)] : { x: 0, z: 0, dirX: 1, dirZ: 0 };
      const vehicle = {
        group,
        kind: isTaxi ? 'taxi' : 'tuktuk',
        x: lane.x + (Math.random() - 0.5) * 8,
        z: lane.z + (Math.random() - 0.5) * 8,
        dirX: lane.dirX,
        dirZ: lane.dirZ,
        speed: 7 + Math.random() * 4,
        driver: true,
        stolen: false,
        line: LINES.driverFlee[Math.floor(Math.random() * LINES.driverFlee.length)]
      };
      this.traffic.push(vehicle);
    }
  }

  update(dt, playerPos, onDamage) {
    for (const ped of this.peds) {
      ped.update(dt, playerPos, onDamage);
      ped.syncMesh();
    }
    for (const v of this.traffic) {
      if (v.bubbleTimer > 0) {
        v.bubbleTimer -= dt;
        if (v.bubbleTimer <= 0 && v.bubble) {
          v.group.remove(v.bubble);
          v.bubble.material.map.dispose();
          v.bubble.material.dispose();
          v.bubble = null;
        }
      }
      if (v.stolen) continue;
      v.x += v.dirX * v.speed * dt;
      v.z += v.dirZ * v.speed * dt;
      if (Math.abs(v.x) > 250) v.dirX *= -1;
      if (Math.abs(v.z) > 250) v.dirZ *= -1;
      v.group.position.set(v.x, 0, v.z);
      v.group.rotation.y = Math.atan2(v.dirX, v.dirZ);
    }
  }

  nearestPed(pos, maxDist = 3) {
    let best = null;
    let bestDist = maxDist;
    for (const ped of this.peds) {
      const p = ped.body.translation();
      const d = Math.hypot(p.x - pos.x, p.z - pos.z);
      if (d < bestDist) {
        bestDist = d;
        best = ped;
      }
    }
    return best;
  }

  nearestVehicle(pos, maxDist = 4) {
    let best = null;
    let bestDist = maxDist;
    for (const v of this.traffic) {
      if (v.bubbleTimer > 0) {
        v.bubbleTimer -= dt;
        if (v.bubbleTimer <= 0 && v.bubble) {
          v.group.remove(v.bubble);
          v.bubble.material.map.dispose();
          v.bubble.material.dispose();
          v.bubble = null;
        }
      }
      if (v.stolen) continue;
      const d = Math.hypot(v.x - pos.x, v.z - pos.z);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  rob(pos) {
    const ped = this.nearestPed(pos, 2.6);
    if (!ped) return null;
    const money = ped.money;
    ped.money = 0;
    if (ped.type === 'runner' || ped.type === 'normal') {
      ped.flee(pos.x, pos.z);
      ped.say(LINES.robbed[Math.floor(Math.random() * LINES.robbed.length)], 2.5);
    } else {
      ped.state = 'fight';
      ped.say(LINES.leave[Math.floor(Math.random() * LINES.leave.length)], 2.5);
    }
    return { money, type: ped.type };
  }

  stealVehicle(pos) {
    const v = this.nearestVehicle(pos, 4.5);
    if (!v) return null;
    v.stolen = true;
    v.speed = 0;
    if (v.bubble) {
      v.group.remove(v.bubble);
      v.bubble.material.map.dispose();
      v.bubble.material.dispose();
    }
    v.bubble = makeBubble(v.line);
    v.bubble.position.set(0, 3.6, 0);
    v.group.add(v.bubble);
    v.bubbleTimer = 3.5;
    return { kind: v.kind, x: v.x, z: v.z, line: v.line, heading: Math.atan2(v.dirX, v.dirZ), veh: v };
  }

  removeVehicle(veh) {
    const i = this.traffic.indexOf(veh);
    if (i >= 0) this.traffic.splice(i, 1);
    this.scene.remove(veh.group);
    if (veh.bubble) {
      veh.bubble.material.map.dispose();
      veh.bubble.material.dispose();
      veh.bubble = null;
    }
  }

  dispose() {
    for (const ped of this.peds) ped.dispose();
    for (const v of this.traffic) {
      this.scene.remove(v.group);
      if (v.bubble) {
        v.bubble.material.map.dispose();
        v.bubble.material.dispose();
      }
    }
    this.peds = [];
    this.traffic = [];
  }
}
