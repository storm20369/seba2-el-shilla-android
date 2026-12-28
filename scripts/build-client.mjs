import { cp, mkdir, rm, readdir, stat, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const VENDOR = path.join(PUBLIC, 'vendor');
const DIST = path.join(ROOT, 'dist');
const ANDROID_ASSETS = path.join(ROOT, 'android/app/src/main/assets');
const JSM = path.join(ROOT, 'node_modules/three/examples/jsm');

const ADDON_ENTRIES = [
  'objects/Sky.js',
  'postprocessing/EffectComposer.js',
  'postprocessing/RenderPass.js',
  'postprocessing/UnrealBloomPass.js',
  'postprocessing/AfterimagePass.js',
  'postprocessing/OutputPass.js',
  'environments/RoomEnvironment.js',
  'geometries/RoundedBoxGeometry.js'
];

async function copyFile(from, to) {
  await mkdir(path.dirname(to), { recursive: true });
  await cp(from, to);
}

function importsOf(source) {
  const out = [];
  const re = /(?:from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g;
  let m;
  while ((m = re.exec(source))) out.push(m[1]);
  return out;
}

async function collectAddons() {
  const seen = new Set();
  const queue = [...ADDON_ENTRIES];
  while (queue.length) {
    const rel = queue.shift();
    if (seen.has(rel)) continue;
    const abs = path.join(JSM, rel);
    if (!existsSync(abs)) continue;
    seen.add(rel);
    const src = await readFile(abs, 'utf8');
    for (const spec of importsOf(src)) {
      let next = null;
      if (spec.startsWith('three/addons/')) next = spec.replace('three/addons/', '');
      else if (spec.startsWith('./') || spec.startsWith('../')) next = path.normalize(path.join(path.dirname(rel), spec));
      if (next && !seen.has(next)) queue.push(next);
    }
  }
  for (const rel of seen) {
    await copyFile(path.join(JSM, rel), path.join(VENDOR, 'three/examples/jsm', rel));
  }
  return seen.size;
}

async function main() {
  await rm(VENDOR, { recursive: true, force: true });
  await copyFile(path.join(ROOT, 'node_modules/three/build/three.module.js'), path.join(VENDOR, 'three/build/three.module.js'));
  await copyFile(path.join(ROOT, 'node_modules/three/build/three.core.js'), path.join(VENDOR, 'three/build/three.core.js'));
  const addonCount = await collectAddons();
  // Rapier ships its physics engine as a separate .wasm binary. Embed it as a
  // data URL so the client is a single set of text files: it works offline in
  // the Android app and needs no binary asset on the host.
  const rapierEs = await readFile(path.join(ROOT, 'node_modules/@dimforge/rapier3d-compat/rapier.es.js'), 'utf8');
  const wasmB64 = (await readFile(path.join(ROOT, 'node_modules/@dimforge/rapier3d-compat/rapier_wasm3d_bg.wasm'))).toString('base64');
  const needle = 'void 0===I&&(I=new URL("rapier_wasm3d_bg.wasm","<deleted>"))';
  const patched = rapierEs.includes(needle)
    ? rapierEs.replace(needle, 'void 0===I&&(I=new URL("data:application/wasm;base64,"+__WASM_B64))')
    : rapierEs;
  await mkdir(path.join(VENDOR, 'rapier'), { recursive: true });
  await writeFile(path.join(VENDOR, 'rapier/rapier.es.js'), `const __WASM_B64 = "${wasmB64}";\n` + patched);
  await copyFile(path.join(ROOT, 'node_modules/peerjs/dist/peerjs.min.js'), path.join(VENDOR, 'peerjs/peerjs.min.js'));

  await rm(DIST, { recursive: true, force: true });
  await cp(PUBLIC, DIST, { recursive: true });
  await writeFile(
    path.join(DIST, 'README.md'),
    [
      '---',
      'title: Seba2 El-Shilla',
      'emoji: 🏎️',
      'colorFrom: red',
      'colorTo: blue',
      'sdk: static',
      'pinned: false',
      '---',
      '',
      '# سباق الشلة — Seba2 El-Shilla',
      '',
      'Playable 3D street racing build (web). Online rooms are peer-to-peer over',
      'WebRTC: the room host relays car positions, so no game server is required.',
      ''
    ].join('\n')
  );

  if (existsSync(path.join(ROOT, 'android'))) {
    await rm(ANDROID_ASSETS, { recursive: true, force: true });
    await cp(PUBLIC, ANDROID_ASSETS, { recursive: true });
  }

  let files = 0;
  let bytes = 0;
  const walk = async (dir) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else {
        files++;
        bytes += (await stat(full)).size;
      }
    }
  };
  await walk(DIST);
  console.log(`addons: ${addonCount} files`);
  console.log(`dist: ${files} files, ${(bytes / 1024 / 1024).toFixed(1)} MB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
