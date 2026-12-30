import * as THREE from 'three';

const SIZE = 720;
const SEGMENTS = 96;

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function makeRoadCurve() {
  const pts = [];
  const count = 12;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r = 200 + 42 * Math.sin(a * 2.1) + 18 * Math.cos(a * 3.3);
    const y = 14 * Math.sin(a * 1.5) + 7 * Math.cos(a * 2.7) + 2 * Math.sin(a * 5);
    pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.4);
}

function baseHeight(x, z) {
  return (
    11 * Math.sin(x / 88) * Math.cos(z / 96) +
    7 * Math.sin((x + z) / 52) +
    3.4 * Math.cos((x - z) / 34) +
    1.6 * Math.sin(x / 15) * Math.cos(z / 18)
  );
}

export function buildMountain(world) {
  const { scene, RAPIER, physics, quality } = world;
  world.mapId = 'mountain';
  world.buildSky({ night: false, rain: false });

  const curve = makeRoadCurve();
  const roadSamples = curve.getSpacedPoints(360);
  const roadHalfWidth = 9;

  const nearestRoad = (x, z) => {
    let best = Infinity;
    let bestY = 0;
    for (let i = 0; i < roadSamples.length; i += 2) {
      const p = roadSamples[i];
      const dx = p.x - x;
      const dz = p.z - z;
      const d = dx * dx + dz * dz;
      if (d < best) {
        best = d;
        bestY = p.y;
      }
    }
    return { dist: Math.sqrt(best), y: bestY };
  };

  const heights = new Float32Array((SEGMENTS + 1) * (SEGMENTS + 1));
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const grass = new THREE.Color(0x2f5327);
  const rock = new THREE.Color(0x5d5a52);
  const dirt = new THREE.Color(0x6b5539);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const base = baseHeight(x, z);
    const road = nearestRoad(x, z);
    const blend = smoothstep(roadHalfWidth + 3, roadHalfWidth + 26, road.dist);
    const y = road.y * (1 - blend) + base * blend - 0.14 * (1 - blend);
    pos.setY(i, y);
    heights[i] = y;
    const slope = Math.abs(baseHeight(x + 6, z) - baseHeight(x - 6, z)) / 12;
    const h = smoothstep(-6, 26, y);
    tmp.copy(grass).lerp(rock, Math.min(1, h * 0.9 + slope));
    if (road.dist < roadHalfWidth + 5) tmp.lerp(dirt, 0.5);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.45
  });
  const terrain = new THREE.Mesh(geo, terrainMat);
  terrain.receiveShadow = !!quality.shadows;
  terrain.castShadow = false;
  world.group.add(terrain);

  const vertices = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    vertices[i * 3] = pos.getX(i);
    vertices[i * 3 + 1] = pos.getY(i);
    vertices[i * 3 + 2] = pos.getZ(i);
  }
  const indices = new Uint32Array(geo.index.array);
  physics.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices).setFriction(1.0));

  // road ribbon that follows the terrain surface
  const roadPositions = [];
  const roadIndices = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < roadSamples.length; i++) {
    const p = roadSamples[i];
    const next = roadSamples[(i + 1) % roadSamples.length];
    const tangent = new THREE.Vector3().subVectors(next, p).setY(0).normalize();
    const side = new THREE.Vector3().crossVectors(up, tangent).normalize();
    const bump = 0.09 * (0.5 + 0.5 * Math.sin(i * 0.9)) + 0.05 * (0.5 + 0.5 * Math.cos(i * 2.3));
    const halfWidth = roadHalfWidth + 1.5;
    for (const dir of [-1, 1]) {
      const vx = p.x + side.x * halfWidth * dir;
      const vz = p.z + side.z * halfWidth * dir;
      const road = nearestRoad(vx, vz);
      roadPositions.push(vx, road.y + 0.05 + bump, vz);
    }
  }
  for (let i = 0; i < roadSamples.length; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = ((i + 1) % roadSamples.length) * 2;
    const d = ((i + 1) % roadSamples.length) * 2 + 1;
    roadIndices.push(a, c, b, b, c, d);
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();
  const roadMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d1f24,
    roughness: 0.42,
    metalness: 0.2,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.6,
    polygonOffset: true,
    polygonOffsetFactor: -2
  });
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.receiveShadow = !!quality.shadows;
  world.group.add(road);

  // guard rails on both edges
  const postGeo = new THREE.BoxGeometry(0.18, 1.0, 0.18);
  const railMat = new THREE.MeshStandardMaterial({ color: 0xb9c0c7, roughness: 0.35, metalness: 0.9 });
  const postCount = Math.floor(roadSamples.length / 2) * 2;
  const posts = new THREE.InstancedMesh(postGeo, railMat, postCount);
  const m = new THREE.Matrix4();
  let pi = 0;
  for (let i = 0; i < roadSamples.length; i += 2) {
    const p = roadSamples[i];
    const next = roadSamples[(i + 1) % roadSamples.length];
    const tangent = new THREE.Vector3().subVectors(next, p).setY(0).normalize();
    const side = new THREE.Vector3().crossVectors(up, tangent).normalize();
    for (const dir of [-1, 1]) {
      if (pi >= postCount) break;
      const px = p.x + side.x * (roadHalfWidth + 0.8) * dir;
      const pz = p.z + side.z * (roadHalfWidth + 0.8) * dir;
      const ground = nearestRoad(px, pz);
      m.makeTranslation(px, ground.y + 0.55, pz);
      posts.setMatrixAt(pi++, m);
    }
  }
  posts.count = pi;
  posts.instanceMatrix.needsUpdate = true;
  posts.castShadow = !!quality.shadows;
  world.group.add(posts);

  // trees on the slopes away from the road
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 2.0, 5);
  trunkGeo.translate(0, 1.0, 0);
  const leafGeo = new THREE.ConeGeometry(1.4, 3.6, 6);
  leafGeo.translate(0, 3.4, 0);
  const treeCount = quality.trees;
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9 }), treeCount);
  const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ color: 0x255c2f, roughness: 0.85 }), treeCount);
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const pv = new THREE.Vector3();
  let ti = 0;
  let guard = 0;
  while (ti < treeCount && guard++ < treeCount * 40) {
    const x = (Math.random() - 0.5) * (SIZE - 60);
    const z = (Math.random() - 0.5) * (SIZE - 60);
    const road = nearestRoad(x, z);
    if (road.dist < roadHalfWidth + 12) continue;
    const y = road.y * (1 - smoothstep(roadHalfWidth + 3, roadHalfWidth + 26, road.dist)) +
      baseHeight(x, z) * smoothstep(roadHalfWidth + 3, roadHalfWidth + 26, road.dist);
    const scale = 0.7 + Math.random() * 0.9;
    pv.set(x, y, z);
    s.set(scale, scale, scale);
    q.setFromAxisAngle(up, Math.random() * Math.PI);
    m.compose(pv, q, s);
    trunks.setMatrixAt(ti, m);
    leaves.setMatrixAt(ti, m);
    ti++;
  }
  trunks.count = ti;
  leaves.count = ti;
  trunks.instanceMatrix.needsUpdate = true;
  leaves.instanceMatrix.needsUpdate = true;
  trunks.castShadow = !!quality.shadows;
  leaves.castShadow = !!quality.shadows;
  world.group.add(trunks, leaves);

  world.buildBoundary(330, 4.2);

  world.checkpoints = [];
  for (let i = 0; i < 8; i++) {
    const p = curve.getPointAt(i / 8);
    world.checkpoints.push({ x: p.x, z: p.z, r: 24 });
  }
  const startPoint = curve.getPointAt(0);
  const startTangent = curve.getTangentAt(0);
  world.startPosition = { x: startPoint.x, y: startPoint.y + 1.2, z: startPoint.z };
  world.startHeading = Math.atan2(startTangent.x, startTangent.z);
  world.buildCheckpointRings();
  return { checkpoints: world.checkpoints, startPosition: world.startPosition, startHeading: world.startHeading };
}
