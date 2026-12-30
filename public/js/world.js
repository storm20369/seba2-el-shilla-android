import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

const ASPHALT = 0x24262b;
const SIDEWALK = 0x3a3d43;

function rnd(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export class GameWorld {
  constructor({ scene, renderer, RAPIER, physicsWorld, quality }) {
    this.scene = scene;
    this.renderer = renderer;
    this.RAPIER = RAPIER;
    this.physics = physicsWorld;
    this.quality = quality;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.checkpoints = [];
    this.startPosition = { x: 0, y: 1.2, z: 0 };
    this.startHeading = 0;
    this.mapId = 'city';
    this.lights = [];
    this.rain = null;
    this.night = false;
  }

  dispose() {
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => m.dispose());
      }
    });
    this.scene.remove(this.group);
  }

  addStaticBox(w, h, d, x, y, z, options = {}) {
    const RAPIER = this.RAPIER;
    const desc = RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z).setFriction(options.friction ?? 0.9);
    if (options.restitution !== undefined) desc.setRestitution(options.restitution);
    this.physics.createCollider(desc);
  }

  buildSky({ night = false, rain = false } = {}) {
    this.night = night;
    const sky = new Sky();
    sky.scale.setScalar(1700);
    const uniforms = sky.material.uniforms;
    uniforms.turbidity.value = night ? 3.2 : 2.0;
    uniforms.rayleigh.value = night ? 0.8 : 2.2;
    uniforms.mieCoefficient.value = 0.0008;
    uniforms.mieDirectionalG.value = 0.82;
    const sun = new THREE.Vector3();
    const elevation = night ? -4 : 44;
    const azimuth = 145;
    const phi = THREE.MathUtils.degToRad(90 - elevation);
    const theta = THREE.MathUtils.degToRad(azimuth);
    sun.setFromSphericalCoords(1, phi, theta);
    uniforms.sunPosition.value.copy(sun);
    this.group.add(sky);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    const skyClone = sky.clone();
    envScene.add(skyClone);
    const envRT = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = envRT.texture;
    this.scene.environmentIntensity = this.quality.envIntensity ?? 1;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(night ? 0x2a3550 : 0xbcd4ff, night ? 0x101014 : 0x3a3a30, night ? 0.3 : 0.35);
    this.scene.add(hemi);
    this.lights.push(hemi);

    const dir = new THREE.DirectionalLight(night ? 0x8fa3d0 : 0xfff1d0, night ? 0.35 : 2.2);
    dir.position.set(120, 180, 80);
    dir.castShadow = !!this.quality.shadows;
    if (dir.castShadow) {
      dir.shadow.mapSize.set(this.quality.shadowMapSize, this.quality.shadowMapSize);
      dir.shadow.camera.near = 1;
      dir.shadow.camera.far = 620;
      dir.shadow.camera.left = -190;
      dir.shadow.camera.right = 190;
      dir.shadow.camera.top = 190;
      dir.shadow.camera.bottom = -190;
      dir.shadow.bias = -0.0004;
      dir.shadow.normalBias = 0.03;
    }
    this.scene.add(dir);
    this.sun = dir;
    this.lights.push(dir);

    const fogColor = night ? 0x0a1020 : rain ? 0x8d9fae : 0x9db6cf;
    const near = night ? 90 : 420;
    this.scene.fog = new THREE.Fog(fogColor, near, this.quality.fogFar * 2.6);
    this.scene.environmentIntensity = (this.quality.envIntensity ?? 1) * 0.5;
    this.scene.background = this.makeSkyGradient(
      night ? '#04060c' : rain ? '#5d6b78' : '#2f6db5',
      night ? '#131d2e' : rain ? '#9dabb8' : '#cfe4f5'
    );
    return { sky, sun: dir };
  }

  groundPlane(size, color = ASPHALT) {
    const geo = new THREE.PlaneGeometry(size, size);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.45,
      metalness: 0.22,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
      envMapIntensity: 0.8
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = !!this.quality.shadows;
    this.group.add(mesh);
    this.addStaticBox(size, 1, size, 0, -0.5, 0, { friction: 0.95 });
    return mesh;
  }

  roadMarkings(points, width = 0.22) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xdadfe3, roughness: 0.6, metalness: 0.05, emissive: 0x1a1a1a });
    for (const seg of points) {
      const { x1, z1, x2, z2 } = seg;
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const geo = new THREE.PlaneGeometry(width, len);
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((x1 + x2) / 2, 0.02, (z1 + z2) / 2);
      mesh.rotation.y = Math.atan2(dx, dz);
      this.group.add(mesh);
    }
  }

  buildBoundary(halfSize, height = 3.4) {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.85, metalness: 0.15 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf0c419, roughness: 0.55, emissive: 0x3a2f00 });
    const thickness = 2.2;
    const sides = [
      { x: 0, z: -halfSize, w: halfSize * 2, d: thickness },
      { x: 0, z: halfSize, w: halfSize * 2, d: thickness },
      { x: -halfSize, z: 0, w: thickness, d: halfSize * 2 },
      { x: halfSize, z: 0, w: thickness, d: halfSize * 2 }
    ];
    for (const side of sides) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(side.w, height, side.d), wallMat);
      wall.position.set(side.x, height / 2, side.z);
      wall.castShadow = !!this.quality.shadows;
      wall.receiveShadow = !!this.quality.shadows;
      this.group.add(wall);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(side.w * 0.99, 0.5, side.d * 1.02), stripeMat);
      stripe.position.set(side.x, height - 0.35, side.z);
      this.group.add(stripe);
      this.addStaticBox(side.w, height, side.d, side.x, height / 2, side.z, { friction: 0.6 });
    }
  }

  buildInstancedTrees(count, area, seed = 7) {
    const rand = rnd(seed);
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.24, 2.2, 6);
    trunkGeo.translate(0, 1.1, 0);
    const leafGeo = new THREE.ConeGeometry(1.5, 3.4, 7);
    leafGeo.translate(0, 3.6, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x1f5c2e, roughness: 0.85 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, count);
    trunks.castShadow = !!this.quality.shadows;
    leaves.castShadow = !!this.quality.shadows;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = 40 + rand() * area;
      p.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      const scale = 0.7 + rand() * 0.8;
      s.set(scale, scale, scale);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * Math.PI);
      m.compose(p, q, s);
      trunks.setMatrixAt(i, m);
      leaves.setMatrixAt(i, m);
    }
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
    this.group.add(trunks, leaves);
  }

  buildStreetLights(positions) {
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 7, 6);
    poleGeo.translate(0, 3.5, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2c2f34, roughness: 0.6, metalness: 0.7 });
    const lampGeo = new THREE.SphereGeometry(0.34, 8, 8);
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c0,
      emissive: 0xffe08a,
      emissiveIntensity: this.night ? 3.4 : 0.6,
      roughness: 0.4
    });
    const count = positions.length;
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, count);
    const lamps = new THREE.InstancedMesh(lampGeo, lampMat, count);
    const m = new THREE.Matrix4();
    positions.forEach((pos, i) => {
      m.makeTranslation(pos.x, 0, pos.z);
      poles.setMatrixAt(i, m);
      m.makeTranslation(pos.x, 7.1, pos.z);
      lamps.setMatrixAt(i, m);
    });
    poles.instanceMatrix.needsUpdate = true;
    lamps.instanceMatrix.needsUpdate = true;
    this.group.add(poles, lamps);
    this.lampMat = lampMat;
  }

  makeSkyGradient(topColor, horizonColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, topColor);
    grad.addColorStop(0.55, topColor);
    grad.addColorStop(0.78, horizonColor);
    grad.addColorStop(1, horizonColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 8, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    return tex;
  }

  makeFacadeTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#8f98a6';
    ctx.fillRect(0, 0, size, size);
    const em = document.createElement('canvas');
    em.width = size;
    em.height = size;
    const ectx = em.getContext('2d');
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, size, size);
    const cols = 6;
    const rows = 8;
    const pad = 6;
    const cw = size / cols;
    const ch = size / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw + pad;
        const y = r * ch + pad;
        const w = cw - pad * 2;
        const h = ch - pad * 1.6;
        ctx.fillStyle = '#5f6b7a';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#4a5461';
        ctx.fillRect(x, y + h - 2, w, 2);
        if (Math.random() > 0.45) {
          const warm = Math.random() > 0.25;
          ectx.fillStyle = warm ? '#ffcf86' : '#a9d4ff';
          ectx.fillRect(x, y, w, h);
        }
      }
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const emissive = new THREE.CanvasTexture(em);
    emissive.colorSpace = THREE.SRGBColorSpace;
    emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;
    return { map, emissive };
  }

  buildCity() {
    this.mapId = 'city';
    this.buildSky({ night: false, rain: false });
    this.groundPlane(1400);

    const rand = rnd(21);
    const roadStep = 62;
    const roadHalf = 9;
    const gridN = 4;
    const buildingGeo = new THREE.BoxGeometry(1, 1, 1);
    const facade = this.makeFacadeTexture();
    const buildingMat = new THREE.MeshStandardMaterial({
      color: 0x9aa4b2,
      roughness: 0.48,
      metalness: 0.3,
      envMapIntensity: 1.15,
      map: facade.map,
      emissiveMap: facade.emissive,
      emissive: 0xffd9a0,
      emissiveIntensity: this.night ? 0.85 : 0.06
    });
    this.buildingMat = buildingMat;
    const maxBuildings = this.quality.buildings;
    const buildings = new THREE.InstancedMesh(buildingGeo, buildingMat, maxBuildings);
    buildings.castShadow = !!this.quality.shadows;
    buildings.receiveShadow = !!this.quality.shadows;
    const windowsMat = new THREE.MeshStandardMaterial({ color: 0x111820, emissive: 0xffcf7a, emissiveIntensity: 0.9, roughness: 0.4 });
    const windows = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), windowsMat, maxBuildings * 3);
    const m = new THREE.Matrix4();
    const color = new THREE.Color();
    let bi = 0;
    let wi = 0;

    const laneSegments = [];
    for (let gx = -gridN; gx < gridN; gx++) {
      for (let gz = -gridN; gz < gridN; gz++) {
        const cx = (gx + 0.5) * roadStep;
        const cz = (gz + 0.5) * roadStep;
        const perBlock = 2 + Math.floor(rand() * 2);
        for (let k = 0; k < perBlock && bi < maxBuildings; k++) {
          const w = 10 + rand() * 12;
          const d = 10 + rand() * 12;
          const h = 8 + rand() * 46;
          const maxOffX = Math.max(0, roadStep / 2 - roadHalf - w / 2 - 3);
          const maxOffZ = Math.max(0, roadStep / 2 - roadHalf - d / 2 - 3);
          const ox = (rand() - 0.5) * 2 * maxOffX;
          const oz = (rand() - 0.5) * 2 * maxOffZ;
          const x = cx + ox;
          const z = cz + oz;
          m.makeScale(w, h, d);
          m.setPosition(x, h / 2, z);
          buildings.setMatrixAt(bi, m);
          color.setHSL(0.58, 0.06 + rand() * 0.08, 0.36 + rand() * 0.22);
          buildings.setColorAt(bi, color);
          this.addStaticBox(w, h, d, x, h / 2, z);
          bi++;
          const rows = Math.min(4, Math.floor(h / 8));
          for (let r = 0; r < rows && wi < maxBuildings * 3; r++) {
            m.makeScale(w * 0.86, 1.1, 0.35);
            m.setPosition(x, 5 + r * 7, z + d / 2 + 0.05);
            windows.setMatrixAt(wi++, m);
          }
        }
        laneSegments.push({ x1: cx, z1: cz - roadStep / 2, x2: cx, z2: cz + roadStep / 2 });
        laneSegments.push({ x1: cx - roadStep / 2, z1: cz, x2: cx + roadStep / 2, z2: cz });
      }
    }
    buildings.count = bi;
    windows.count = wi;
    buildings.instanceMatrix.needsUpdate = true;
    windows.instanceMatrix.needsUpdate = true;
    if (buildings.instanceColor) buildings.instanceColor.needsUpdate = true;
    this.group.add(buildings, windows);

    this.roadMarkings(laneSegments, 0.18);
    this.buildInstancedTrees(this.quality.trees, 240, 5);

    const lampPositions = [];
    for (let g = -gridN; g <= gridN; g++) {
      for (let k = -gridN; k <= gridN; k++) {
        if (lampPositions.length >= this.quality.poles) break;
        lampPositions.push({ x: g * roadStep + roadHalf + 1.6, z: k * roadStep + roadHalf + 1.6 });
      }
    }
    this.buildStreetLights(lampPositions);

    const R = 3 * roadStep;
    this.checkpoints = [
      { x: -R, z: -R, r: 22 },
      { x: 0, z: -R, r: 20 },
      { x: R, z: -R, r: 22 },
      { x: R, z: 0, r: 20 },
      { x: R, z: R, r: 22 },
      { x: 0, z: R, r: 20 },
      { x: -R, z: R, r: 22 },
      { x: -R, z: 0, r: 20 }
    ];
    this.startPosition = { x: -R, y: 1.1, z: -R + 26 };
    this.startHeading = 0;
    this.buildBoundary(300);
    this.buildCheckpointRings();
    return { checkpoints: this.checkpoints, startPosition: this.startPosition, startHeading: this.startHeading };
  }

  buildCircuit() {
    this.mapId = 'circuit';
    this.buildSky({ night: false, rain: false });
    this.groundPlane(1400, 0x2a3a2c);

    const outer = { rx: 190, rz: 120 };
    const trackWidth = 26;
    const inner = { rx: outer.rx - trackWidth, rz: outer.rz - trackWidth };

    const makeShape = (rx, rz, corner) => {
      const s = new THREE.Shape();
      const w = rx;
      const h = rz;
      const r = corner;
      s.moveTo(-w + r, -h);
      s.lineTo(w - r, -h);
      s.quadraticCurveTo(w, -h, w, -h + r);
      s.lineTo(w, h - r);
      s.quadraticCurveTo(w, h, w - r, h);
      s.lineTo(-w + r, h);
      s.quadraticCurveTo(-w, h, -w, h - r);
      s.lineTo(-w, -h + r);
      s.quadraticCurveTo(-w, -h, -w + r, -h);
      return s;
    };

    const trackShape = makeShape(outer.rx, outer.rz, 60);
    trackShape.holes.push(makeShape(inner.rx, inner.rz, 60 - trackWidth * 0.4));
    const trackGeo = new THREE.ExtrudeGeometry(trackShape, { depth: 0.3, bevelEnabled: false, curveSegments: 48 });
    trackGeo.rotateX(-Math.PI / 2);
    const trackMat = new THREE.MeshStandardMaterial({ color: 0x1f2126, roughness: 0.35, metalness: 0.3, envMapIntensity: 1.2 });
    const track = new THREE.Mesh(trackGeo, trackMat);
    track.position.y = 0.01;
    track.receiveShadow = !!this.quality.shadows;
    this.group.add(track);

    const curbMat = new THREE.MeshStandardMaterial({ color: 0xd23c3c, roughness: 0.7 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe8ecef, roughness: 0.6 });
    const barrierGeo = new THREE.BoxGeometry(6, 1.1, 0.7);
    const barrierCount = 220;
    const barriers = new THREE.InstancedMesh(barrierGeo, whiteMat, barrierCount);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    let bIdx = 0;

    const loopPoint = (t, rx, rz) => {
      const a = t * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const k = 2.6;
      const px = Math.sign(c) * Math.pow(Math.abs(c), 2 / k) * rx;
      const pz = Math.sign(s) * Math.pow(Math.abs(s), 2 / k) * rz;
      return { x: px, z: pz };
    };

    for (const rx of [outer.rx + 2.2, inner.rx - 2.2]) {
      const rz = rx === outer.rx + 2.2 ? outer.rz + 2.2 : inner.rz - 2.2;
      const steps = 90;
      for (let i = 0; i < steps && bIdx < barrierCount; i++) {
        const t0 = i / steps;
        const t1 = (i + 1) / steps;
        const p0 = loopPoint(t0, rx, rz);
        const p1 = loopPoint(t1, rx, rz);
        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        const len = Math.hypot(dx, dz);
        const yaw = Math.atan2(dx, dz);
        q.setFromAxisAngle(up, yaw);
        m.compose(new THREE.Vector3((p0.x + p1.x) / 2, 0.55, (p0.z + p1.z) / 2), q, new THREE.Vector3(Math.max(0.6, len / 6), 1, 1));
        barriers.setMatrixAt(bIdx++, m);
        this.addStaticBox(Math.max(3.6, len), 1.1, 0.7, (p0.x + p1.x) / 2, 0.55, (p0.z + p1.z) / 2, { restitution: 0.25 });
      }
    }
    barriers.count = bIdx;
    barriers.instanceMatrix.needsUpdate = true;
    barriers.castShadow = !!this.quality.shadows;
    this.group.add(barriers);

    this.roadMarkings([{ x1: -140, z1: 0, x2: 140, z2: 0 }], 0.4);
    this.buildInstancedTrees(Math.floor(this.quality.trees * 0.7), 320, 11);

    const lampPositions = [];
    for (let i = 0; i < Math.min(this.quality.poles, 48); i++) {
      const p = loopPoint(i / 48, outer.rx + 8, outer.rz + 8);
      lampPositions.push(p);
    }
    this.buildStreetLights(lampPositions);

    this.checkpoints = [];
    for (let i = 0; i < 6; i++) {
      const p = loopPoint(i / 6, (outer.rx + inner.rx) / 2, (outer.rz + inner.rz) / 2);
      this.checkpoints.push({ x: p.x, z: p.z, r: 30 });
    }
    this.startPosition = { x: 0, y: 1.1, z: -((outer.rz + inner.rz) / 2) };
    this.startHeading = Math.PI / 2;
    this.buildBoundary(300);
    this.buildCheckpointRings();
    return { checkpoints: this.checkpoints, startPosition: this.startPosition, startHeading: this.startHeading };
  }

  buildCheckpointRings() {
    this.checkpoints.forEach((cp) => {
      const geo = new THREE.TorusGeometry(cp.r * 0.62, 0.55, 8, 40);
      const mat = new THREE.MeshStandardMaterial({ color: 0x39d0ff, emissive: 0x1c8ad6, emissiveIntensity: 1.6, transparent: true, opacity: 0.65 });
      const ring = new THREE.Mesh(geo, mat);
      ring.position.set(cp.x, 7, cp.z);
      ring.rotation.x = Math.PI / 2;
      ring.visible = false;
      this.group.add(ring);
      cp.ring = ring;
    });
  }

  setNight(night) {
    if (!this.sun) return;
    this.night = night;
    this.sun.intensity = night ? 0.3 : 2.2;
    this.scene.fog.color.set(night ? 0x0a1020 : 0xa8c0d4);
    this.scene.background = new THREE.Color(night ? 0x05080f : 0x7fb2e0);
    if (this.lampMat) this.lampMat.emissiveIntensity = night ? 3.4 : 0.35;
    if (this.buildingMat) this.buildingMat.emissiveIntensity = night ? 0.85 : 0.06;
  }

  updateCheckpointVisual(activeIndex) {
    this.checkpoints.forEach((cp, i) => {
      if (cp.ring) cp.ring.visible = i === activeIndex;
    });
  }

  addRain() {
    const count = 2600;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 320;
      positions[i * 3 + 1] = Math.random() * 60;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 320;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: 0xa8c0d8, size: 0.5, transparent: true, opacity: 0.55, depthWrite: false });
    const points = new THREE.Points(geo, mat);
    this.group.add(points);
    this.rain = points;
    return points;
  }

  updateRain(dt, carPos) {
    if (!this.rain) return;
    const pos = this.rain.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - dt * 42;
      if (y < 0) y = 55 + Math.random() * 10;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
    this.rain.position.set(carPos.x, 0, carPos.z);
  }
}
