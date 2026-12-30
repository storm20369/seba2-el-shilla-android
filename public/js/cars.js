import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const COLORS = [
  { id: 'red', hex: '#c92a2a', en: 'Red', ar: 'أحمر' },
  { id: 'blue', hex: '#1c4fd8', en: 'Blue', ar: 'أزرق' },
  { id: 'black', hex: '#15171a', en: 'Black', ar: 'أسود' },
  { id: 'white', hex: '#e9ecef', en: 'White', ar: 'أبيض' },
  { id: 'yellow', hex: '#f2c200', en: 'Yellow', ar: 'أصفر' },
  { id: 'green', hex: '#1f9d55', en: 'Green', ar: 'أخضر' },
  { id: 'silver', hex: '#b8bfc6', en: 'Silver', ar: 'فضي' },
  { id: 'orange', hex: '#e8590c', en: 'Orange', ar: 'برتقالي' }
];

// Each car: distinct silhouette (profile), proportions, mass, engine, grip.
// profile: silhouette points [x(-1 rear .. 1 front), y(0 floor .. 1 roof)] traced
// from the rear bumper, over the roof, to the front bumper. The shape is closed
// along the floor line automatically.
export const CARS = [
  {
    id: 'supercar',
    en: 'Supercar', ar: 'سوبر كار',
    mass: 1380, engineForce: 2600, brakeForce: 44, steerMax: 0.55,
    topSpeed: 320, gripFront: 2.6, gripRear: 2.5,
    halfWidth: 0.98, halfHeight: 0.38, halfLength: 2.25,
    wheelRadius: 0.34, wheelbase: 1.45, trackWidth: 0.85,
    suspension: { stiffness: 42, travel: 0.26, rest: 0.16, damp: 0.9 },
    profile: [[-1, 0.12], [-1, 0.44], [-0.82, 0.6], [-0.45, 0.63], [-0.3, 0.9], [0.12, 0.94], [0.34, 0.66], [0.66, 0.55], [0.94, 0.46], [1, 0.3], [1, 0.12]],
    cabin: { z0: -0.62, z1: 0.5, y0: 0.52, y1: 0.93, inset: 0.06 },
    wing: 'low', exhaust: 2,
    sound: { base: 88, type: 'sawtooth', harmonics: [1, 2, 3.01, 4.2], gain: 0.13 },
    stats: { speed: 88, accel: 84, handling: 86, brake: 80 },
    desc: { en: 'Mid-engine wedge, razor steering, high top speed.', ar: 'محرك أوسط، توجيه حاد وسرعة قصوى عالية.' }
  },
  {
    id: 'coupe',
    en: 'Sport Coupe', ar: 'كوبيه رياضية',
    mass: 1450, engineForce: 2300, brakeForce: 40, steerMax: 0.58,
    topSpeed: 270, gripFront: 2.5, gripRear: 2.5,
    halfWidth: 0.95, halfHeight: 0.42, halfLength: 2.15,
    wheelRadius: 0.35, wheelbase: 1.4, trackWidth: 0.82,
    suspension: { stiffness: 40, travel: 0.3, rest: 0.17, damp: 0.9 },
    profile: [[-1, 0.12], [-1, 0.5], [-0.86, 0.66], [-0.5, 0.7], [-0.32, 0.95], [0.16, 0.97], [0.38, 0.72], [0.72, 0.62], [0.95, 0.5], [1, 0.3], [1, 0.12]],
    cabin: { z0: -0.6, z1: 0.45, y0: 0.55, y1: 0.96, inset: 0.05 },
    wing: 'lip', exhaust: 2,
    sound: { base: 78, type: 'sawtooth', harmonics: [1, 2, 2.98, 4.1], gain: 0.12 },
    stats: { speed: 74, accel: 76, handling: 82, brake: 76 },
    desc: { en: 'Balanced grand tourer. Forgiving on tight corners.', ar: 'توازن ممتاز وثبات في المنعطفات الضيقة.' }
  },
  {
    id: 'muscle',
    en: 'Muscle Car', ar: 'ماسل كار',
    mass: 1720, engineForce: 3050, brakeForce: 36, steerMax: 0.5,
    topSpeed: 250, gripFront: 2.1, gripRear: 1.9,
    halfWidth: 1.02, halfHeight: 0.46, halfLength: 2.35,
    wheelRadius: 0.38, wheelbase: 1.5, trackWidth: 0.88,
    suspension: { stiffness: 32, travel: 0.34, rest: 0.19, damp: 0.8 },
    profile: [[-1, 0.12], [-1, 0.56], [-0.9, 0.72], [-0.62, 0.74], [-0.42, 0.97], [0.1, 0.98], [0.3, 0.78], [0.78, 0.72], [0.96, 0.6], [1, 0.32], [1, 0.12]],
    cabin: { z0: -0.62, z1: 0.3, y0: 0.6, y1: 0.97, inset: 0.04 },
    wing: 'duck', exhaust: 2,
    sound: { base: 56, type: 'square', harmonics: [1, 1.5, 2.02, 3.1], gain: 0.16 },
    stats: { speed: 68, accel: 92, handling: 62, brake: 66 },
    desc: { en: 'Huge torque, heavy tail. Powerslides on demand.', ar: 'عزم ضخم ومؤخرة ثقيلة، انزلاق سهل.' }
  },
  {
    id: 'hyper',
    en: 'Hypercar', ar: 'هايبر كار',
    mass: 1240, engineForce: 3200, brakeForce: 50, steerMax: 0.52,
    topSpeed: 380, gripFront: 2.8, gripRear: 2.7,
    halfWidth: 1.0, halfHeight: 0.34, halfLength: 2.3,
    wheelRadius: 0.35, wheelbase: 1.5, trackWidth: 0.88,
    suspension: { stiffness: 46, travel: 0.22, rest: 0.14, damp: 1.0 },
    profile: [[-1, 0.1], [-1, 0.4], [-0.88, 0.5], [-0.5, 0.52], [-0.34, 0.86], [0.1, 0.9], [0.36, 0.6], [0.7, 0.48], [0.96, 0.4], [1, 0.24], [1, 0.1]],
    cabin: { z0: -0.55, z1: 0.45, y0: 0.45, y1: 0.88, inset: 0.07 },
    wing: 'big', exhaust: 4,
    sound: { base: 102, type: 'sawtooth', harmonics: [1, 2, 3.02, 4.5, 5.1], gain: 0.14 },
    stats: { speed: 96, accel: 94, handling: 88, brake: 90 },
    desc: { en: 'Lowest and fastest. Rear wing adds grip at speed.', ar: 'أسرع وأخفض عربية، الجنح بيزود الثبات.' }
  },
  {
    id: 'jdm',
    en: 'JDM Sport', ar: 'JDM سبورت',
    mass: 1320, engineForce: 2500, brakeForce: 42, steerMax: 0.6,
    topSpeed: 290, gripFront: 2.6, gripRear: 2.4,
    halfWidth: 0.94, halfHeight: 0.44, halfLength: 2.1,
    wheelRadius: 0.34, wheelbase: 1.36, trackWidth: 0.82,
    suspension: { stiffness: 44, travel: 0.28, rest: 0.16, damp: 0.95 },
    profile: [[-1, 0.14], [-1, 0.62], [-0.88, 0.8], [-0.55, 0.82], [-0.4, 0.99], [0.12, 0.99], [0.3, 0.82], [0.74, 0.76], [0.96, 0.62], [1, 0.34], [1, 0.14]],
    cabin: { z0: -0.66, z1: 0.4, y0: 0.66, y1: 0.99, inset: 0.04 },
    wing: 'gt', exhaust: 1,
    sound: { base: 92, type: 'square', harmonics: [1, 2, 3.01, 4.1], gain: 0.12 },
    stats: { speed: 78, accel: 80, handling: 90, brake: 82 },
    desc: { en: 'Light, revvy, best steering. Drift machine.', ar: 'خفيفة ودوارة، أحسن توجيه وأسهل في الدريفت.' }
  },
  {
    id: 'gt',
    en: 'GT Racing', ar: 'جي تي ريسينج',
    mass: 1260, engineForce: 2750, brakeForce: 52, steerMax: 0.54,
    topSpeed: 330, gripFront: 2.9, gripRear: 2.9,
    halfWidth: 1.02, halfHeight: 0.4, halfLength: 2.28,
    wheelRadius: 0.36, wheelbase: 1.46, trackWidth: 0.9,
    suspension: { stiffness: 48, travel: 0.24, rest: 0.15, damp: 1.0 },
    profile: [[-1, 0.1], [-1, 0.46], [-0.9, 0.56], [-0.55, 0.58], [-0.36, 0.9], [0.14, 0.92], [0.34, 0.62], [0.76, 0.52], [0.96, 0.44], [1, 0.26], [1, 0.1]],
    cabin: { z0: -0.58, z1: 0.42, y0: 0.5, y1: 0.91, inset: 0.06 },
    wing: 'gt', exhaust: 2,
    sound: { base: 84, type: 'sawtooth', harmonics: [1, 2, 3.02, 4.2], gain: 0.13 },
    stats: { speed: 84, accel: 82, handling: 94, brake: 96 },
    desc: { en: 'Race-bred aero and brakes. Sticks in fast corners.', ar: 'ديناميكية سباق وفرامل قوية، ثبات عالي في السرعات.' }
  },
  {
    id: 'taxi',
    en: 'Taxi', ar: 'تاكسي',
    hidden: true, roofSign: true,
    mass: 1500, engineForce: 2200, brakeForce: 38, steerMax: 0.6,
    topSpeed: 180, gripFront: 2.2, gripRear: 2.1,
    halfWidth: 0.95, halfHeight: 0.5, halfLength: 2.2,
    wheelRadius: 0.33, wheelbase: 1.4, trackWidth: 0.82,
    suspension: { stiffness: 34, travel: 0.32, rest: 0.18, damp: 0.85 },
    profile: [[-1, 0.12], [-1, 0.58], [-0.86, 0.72], [-0.55, 0.76], [-0.38, 0.98], [0.14, 1], [0.34, 0.78], [0.74, 0.72], [0.96, 0.58], [1, 0.34], [1, 0.12]],
    cabin: { z0: -0.58, z1: 0.42, y0: 0.62, y1: 0.99, inset: 0.06 },
    wing: 'none', exhaust: 1,
    sound: { base: 70, type: 'sawtooth', harmonics: [1, 2, 3], gain: 0.1 },
    stats: { speed: 46, accel: 52, handling: 58, brake: 56 },
    desc: { en: 'A street taxi. Not fast, but it is yours now.', ar: 'تاكسي الشارع. مش سريع، بس بقى بتاعك.' }
  },
  {
    id: 'tuktuk',
    en: 'Tuk-tuk', ar: 'توك توك',
    hidden: true, threeWheel: true,
    mass: 420, engineForce: 900, brakeForce: 20, steerMax: 0.8,
    topSpeed: 70, gripFront: 1.8, gripRear: 1.7,
    halfWidth: 0.62, halfHeight: 0.52, halfLength: 1.35,
    wheelRadius: 0.24, wheelbase: 0.85, trackWidth: 0.56,
    suspension: { stiffness: 26, travel: 0.24, rest: 0.14, damp: 0.7 },
    profile: [[-1, 0.1], [-1, 0.72], [-0.7, 0.9], [0.3, 0.92], [0.62, 0.6], [0.9, 0.42], [1, 0.28], [1, 0.1]],
    cabin: { z0: -0.5, z1: 0.5, y0: 0.62, y1: 0.92, inset: 0.05 },
    wing: 'none', exhaust: 1,
    sound: { base: 120, type: 'square', harmonics: [1, 1.98, 3.1], gain: 0.09 },
    stats: { speed: 26, accel: 40, handling: 50, brake: 34 },
    desc: { en: 'Three wheels and a lot of noise.', ar: 'تلات عجلات وصوت عالي.' }
  }
];

export function carById(id) {
  return CARS.find((c) => c.id === id) || CARS[0];
}

export function colorByHex(hex) {
  return COLORS.find((c) => c.hex.toLowerCase() === String(hex).toLowerCase()) || COLORS[0];
}

function makeBodyGeometry(def) {
  const len = def.halfLength * 2;
  const hei = def.halfHeight * 2;
  const shape = new THREE.Shape();
  const pts = def.profile.map(([x, y]) => new THREE.Vector2((x * len) / 2, y * hei));
  shape.moveTo(pts[0].x, pts[0].y);
  shape.splineThru(pts.slice(1));
  shape.lineTo(pts[0].x, pts[0].y);
  const depth = def.halfWidth * 2 - 0.14;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 3,
    curveSegments: 18,
    steps: 1
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.translate(0, -def.halfHeight, 0);
  geo.computeVertexNormals();
  return geo;
}

function buildWheel(radius, width, rimColor) {
  const group = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 22, 1);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x14151a, roughness: 0.85, metalness: 0.05 });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  group.add(tire);

  const rimGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width * 1.02, 16);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.25, metalness: 0.95 });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  group.add(rim);

  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(width * 1.05, radius * 1.15, radius * 0.14), rimMat);
    spoke.rotation.x = (i / 5) * Math.PI;
    group.add(spoke);
  }
  const brake = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, 0.05, 14),
    new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.6, metalness: 0.7 })
  );
  brake.rotation.z = Math.PI / 2;
  group.add(brake);
  return group;
}

export function buildCarMesh(def, colorHex, options = {}) {
  const quality = options.quality || 'high';
  const group = new THREE.Group();
  group.name = `car-${def.id}`;

  const paint = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    metalness: 0.72,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.15
  });
  const body = new THREE.Mesh(makeBodyGeometry(def), paint);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a0f16,
    metalness: 0.1,
    roughness: 0.08,
    transmission: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.6
  });
  const c = def.cabin;
  const cabinLen = (c.z1 - c.z0) * (def.halfLength * 2) / 2;
  const cabinGeo = new RoundedBoxGeometry(def.halfWidth * 2 - c.inset * 2, (c.y1 - c.y0) * def.halfHeight * 2, cabinLen, 3, 0.09);
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(0, (c.y0 + c.y1) * def.halfHeight - def.halfHeight, (c.z0 + c.z1) * def.halfLength / 2);
  cabin.castShadow = false;
  group.add(cabin);

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.6, metalness: 0.5 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xf7f4e8, emissive: 0xfff3c4, emissiveIntensity: 2.2, roughness: 0.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x5a0d0d, emissive: 0xff1a1a, emissiveIntensity: 1.6, roughness: 0.3 });

  const lampY = def.halfHeight * 0.35;
  const noseZ = def.halfLength - 0.02;
  for (const side of [-1, 1]) {
    const head = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.11, 0.1, 2, 0.03), headMat);
    head.position.set(side * def.halfWidth * 0.55, lampY, noseZ);
    group.add(head);
    const tail = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.1, 0.08, 2, 0.03), tailMat);
    tail.position.set(side * def.halfWidth * 0.6, lampY + 0.05, -noseZ);
    group.add(tail);
  }

  const grille = new THREE.Mesh(new RoundedBoxGeometry(def.halfWidth * 1.1, 0.12, 0.08, 2, 0.03), trimMat);
  grille.position.set(0, lampY - 0.16, noseZ);
  group.add(grille);

  const splitter = new THREE.Mesh(new RoundedBoxGeometry(def.halfWidth * 1.9, 0.06, 0.3, 2, 0.02), trimMat);
  splitter.position.set(0, -def.halfHeight + 0.02, def.halfLength - 0.16);
  group.add(splitter);

  const skirtGeo = new RoundedBoxGeometry(0.1, 0.14, def.halfLength * 1.5, 2, 0.03);
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(skirtGeo, trimMat);
    skirt.position.set(side * (def.halfWidth - 0.02), -def.halfHeight + 0.08, 0);
    group.add(skirt);
    const mirror = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.08, 0.1, 2, 0.03), paint);
    mirror.position.set(side * (def.halfWidth + 0.06), def.halfHeight * 0.15, def.halfLength * 0.18);
    group.add(mirror);
  }

  if (def.wing !== 'none') {
    const wingMat = trimMat;
    const wingW = def.halfWidth * 1.9;
    const wingHeights = { low: 0.16, lip: 0.06, duck: 0.1, big: 0.34, gt: 0.42 };
    const wingH = wingHeights[def.wing] || 0.1;
    const wing = new THREE.Mesh(new RoundedBoxGeometry(wingW, 0.05, 0.34, 2, 0.02), wingMat);
    wing.position.set(0, def.halfHeight + wingH, -def.halfLength + 0.28);
    wing.rotation.x = -0.12;
    group.add(wing);
    for (const side of [-1, 1]) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.06, wingH + 0.06, 0.14), wingMat);
      stand.position.set(side * wingW * 0.34, def.halfHeight + wingH / 2, -def.halfLength + 0.3);
      group.add(stand);
    }
  }

  if (def.roofSign) {
    const signMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffe08a, emissiveIntensity: 1.1, roughness: 0.4 });
    const sign = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.2, 0.34, 2, 0.05), signMat);
    sign.position.set(0, def.halfHeight + 0.16, -0.1);
    group.add(sign);
  }

  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.3, metalness: 1 });
  for (let i = 0; i < (def.exhaust || 2); i++) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 10), exhaustMat);
    pipe.rotation.x = Math.PI / 2;
    const offset = (i - (def.exhaust - 1) / 2) * 0.18;
    pipe.position.set(offset, -def.halfHeight + 0.12, -def.halfLength - 0.02);
    group.add(pipe);
  }

  const wheels = [];
  const rimColor = 0xcfd4d9;
  const wb = def.wheelbase;
  const tw = def.trackWidth;
  const positions = def.threeWheel
    ? [
        { x: 0, z: wb, front: true },
        { x: -tw, z: -wb, front: false },
        { x: tw, z: -wb, front: false }
      ]
    : [
        { x: -tw, z: wb, front: true },
        { x: tw, z: wb, front: true },
        { x: -tw, z: -wb, front: false },
        { x: tw, z: -wb, front: false }
      ];
  for (const p of positions) {
    const wheel = buildWheel(def.wheelRadius, 0.26, rimColor);
    wheel.position.set(p.x, -def.halfHeight + def.wheelRadius * 0.55, p.z);
    group.add(wheel);
    wheels.push({ group: wheel, front: p.front, side: Math.sign(p.x) });
  }

  if (quality === 'low') {
    group.traverse((o) => {
      if (o.isMesh) o.castShadow = false;
    });
    body.castShadow = true;
  }

  group.userData = {
    wheels,
    paint,
    headMat,
    tailMat,
    body,
    def
  };
  return group;
}

export function setCarColor(group, colorHex) {
  const paint = group.userData && group.userData.paint;
  if (paint) paint.color.set(colorHex);
}
