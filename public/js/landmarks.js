import * as THREE from 'three';

// Landmark buildings for the city: police station, thieves' den, jewellery shop, bank.
// Each is a real building with walls and a doorway you can walk through, plus
// interaction points the game reads (weapon pickups, counters to rob).

function makeSign(text, bg, fg) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 108);
  ctx.font = 'bold 62px system-ui, sans-serif';
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 68, 460);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.5 });
}

function weaponMesh(kind) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9c1c9, roughness: 0.3, metalness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.5, metalness: 0.6 });
  if (kind === 'knife') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.5), metal);
    blade.position.z = 0.2;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.22), dark);
    handle.position.z = -0.1;
    g.add(blade, handle);
  } else if (kind === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.34), metal);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.1), dark);
    grip.position.set(0, -0.12, -0.1);
    grip.rotation.x = 0.25;
    g.add(slide, grip);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.72), metal);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.3), dark);
    stock.position.z = -0.44;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.1), dark);
    mag.position.set(0, -0.16, -0.02);
    g.add(body, stock, mag);
  }
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return g;
}

function handcuffMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xd8dde3, roughness: 0.25, metalness: 1 });
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 18), mat);
    ring.position.x = side * 0.14;
    ring.rotation.y = Math.PI / 2;
    g.add(ring);
  }
  return g;
}

export function buildLandmarks(world) {
  const scene = world.scene;
  const group = new THREE.Group();
  group.name = 'landmarks';
  scene.add(group);
  const colliders = [];
  const points = [];

  const addBox = (w, h, d, x, y, z, mat) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = !!world.quality.shadows;
    mesh.receiveShadow = true;
    group.add(mesh);
    const desc = world.RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z).setFriction(0.9);
    colliders.push(world.physics.createCollider(desc));
    return mesh;
  };

  const build = ({ x, z, w, d, h, color, name, signBg, signFg, doorWidth = 7 }) => {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.2, envMapIntensity: 0.9 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x2b3138, roughness: 0.5, metalness: 0.5 });
    const t = 0.9;
    // floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), trim);
    floor.position.set(x, 0.15, z);
    floor.receiveShadow = true;
    group.add(floor);
    // back, left, right walls
    addBox(w, h, t, x, h / 2, z + d / 2 - t / 2, mat);
    addBox(t, h, d, x - w / 2 + t / 2, h / 2, z, mat);
    addBox(t, h, d, x + w / 2 - t / 2, h / 2, z, mat);
    // front wall split around the doorway
    const side = Math.max(1, (w - doorWidth) / 2);
    addBox(side, h, t, x - (doorWidth / 2 + side / 2), h / 2, z - d / 2 + t / 2, mat);
    addBox(side, h, t, x + (doorWidth / 2 + side / 2), h / 2, z - d / 2 + t / 2, mat);
    addBox(doorWidth, h - 6, t, x, 3 + (h - 6) / 2, z - d / 2 + t / 2, mat);
    // roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1, 0.5, d + 1), trim);
    roof.position.set(x, h + 0.25, z);
    group.add(roof);
    // sign over the door
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w * 0.7, 12), 2.6), makeSign(name, signBg, signFg));
    sign.position.set(x, h - 1.6, z - d / 2 - 0.06);
    sign.rotation.y = Math.PI;
    group.add(sign);
    return { x, z, w, d, h };
  };

  const police = build({ x: 93, z: 31, w: 30, d: 18, h: 11, color: 0x3d5b86, name: 'قسم الشرطة', signBg: '#10203a', signFg: '#cfe3ff' });
  const den = build({ x: -93, z: 31, w: 28, d: 18, h: 9, color: 0x5a3030, name: 'وكر الحرامية', signBg: '#2a0d0d', signFg: '#ffc9a0' });
  const shop = build({ x: 93, z: -31, w: 24, d: 16, h: 8, color: 0x7a6320, name: 'محل الدهب', signBg: '#2f2405', signFg: '#ffe38a' });
  const bank = build({ x: -93, z: -31, w: 28, d: 18, h: 10, color: 0x2f5548, name: 'البنك', signBg: '#0d2a22', signFg: '#d8ffe9' });

  const drop = (kind, x, y, z, spin = true) => {
    const mesh = kind === 'cuffs' ? handcuffMesh() : weaponMesh(kind);
    mesh.position.set(x, y, z);
    mesh.userData.spin = spin;
    group.add(mesh);
    return mesh;
  };

  // Thieves' den: knife, pistol, machine gun on the back wall.
  const denZ = den.z + den.d / 2 - 2.2;
  points.push({ id: 'den-knife', kind: 'weapon', weapon: 'knife', x: den.x - 8, z: denZ, y: 1.1, r: 2.2, mesh: drop('knife', den.x - 8, 1.1, denZ), taken: false });
  points.push({ id: 'den-pistol', kind: 'weapon', weapon: 'pistol', x: den.x, z: denZ, y: 1.1, r: 2.2, mesh: drop('pistol', den.x, 1.1, denZ), taken: false });
  points.push({ id: 'den-gun', kind: 'weapon', weapon: 'machine', x: den.x + 8, z: denZ, y: 1.1, r: 2.2, mesh: drop('machine', den.x + 8, 1.1, denZ), taken: false });

  // Police station: the same three plus handcuffs.
  const polZ = police.z + police.d / 2 - 2.2;
  points.push({ id: 'police-knife', kind: 'weapon', weapon: 'knife', x: police.x - 10, z: polZ, y: 1.1, r: 2.2, mesh: drop('knife', police.x - 10, 1.1, polZ), taken: false });
  points.push({ id: 'police-pistol', kind: 'weapon', weapon: 'pistol', x: police.x - 3.4, z: polZ, y: 1.1, r: 2.2, mesh: drop('pistol', police.x - 3.4, 1.1, polZ), taken: false });
  points.push({ id: 'police-gun', kind: 'weapon', weapon: 'machine', x: police.x + 3.4, z: polZ, y: 1.1, r: 2.2, mesh: drop('machine', police.x + 3.4, 1.1, polZ), taken: false });
  points.push({ id: 'police-cuffs', kind: 'cuffs', x: police.x + 10, z: polZ, y: 1.1, r: 2.2, mesh: drop('cuffs', police.x + 10, 1.1, polZ), taken: false });

  // Jewellery shop and bank: a counter you can rob.
  const shopZ = shop.z + 2;
  const shopCounter = new THREE.Mesh(new THREE.BoxGeometry(10, 1.1, 1.4), new THREE.MeshStandardMaterial({ color: 0x3a3324, roughness: 0.5, metalness: 0.4 }));
  shopCounter.position.set(shop.x, 0.55, shopZ);
  group.add(shopCounter);
  points.push({ id: 'shop-counter', kind: 'rob', label: 'محل الدهب', x: shop.x, z: shopZ - 1.4, y: 1.2, r: 2.6, min: 900, max: 2400, taken: false, wanted: 2 });

  const bankZ = bank.z + 2;
  const bankCounter = new THREE.Mesh(new THREE.BoxGeometry(12, 1.1, 1.4), new THREE.MeshStandardMaterial({ color: 0x1f3a31, roughness: 0.5, metalness: 0.4 }));
  bankCounter.position.set(bank.x, 0.55, bankZ);
  group.add(bankCounter);
  points.push({ id: 'bank-counter', kind: 'rob', label: 'البنك', x: bank.x, z: bankZ - 1.4, y: 1.2, r: 2.8, min: 1500, max: 4000, taken: false, wanted: 3 });

  const guardPosts = [
    { x: shop.x - 4, z: shop.z - 1.5, y: 1.2, place: 'jewellery' },
    { x: shop.x + 4, z: shop.z - 1.5, y: 1.2, place: 'jewellery' },
    { x: bank.x - 5, z: bank.z - 1.5, y: 1.2, place: 'bank' },
    { x: bank.x + 5, z: bank.z - 1.5, y: 1.2, place: 'bank' }
  ];

  return {
    group,
    points,
    guardPosts,
    jailSpot: { x: police.x, z: police.z + police.d / 2 - 3, y: 1.2 },
    update(dt) {
      for (const p of points) {
        if (!p.mesh || p.taken) continue;
        p.mesh.rotation.y += dt * 1.4;
        p.mesh.position.y = p.y + Math.sin(performance.now() / 500) * 0.12;
      }
    },
    dispose() {
      for (const c of colliders) {
        try {
          world.physics.removeCollider(c, true);
        } catch (err) {
          /* already gone */
        }
      }
      colliders.length = 0;
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        }
      });
      scene.remove(group);
    }
  };
}
