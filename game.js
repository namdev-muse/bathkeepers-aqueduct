// The Bathkeeper's Aqueduct v1.0.0 — Roman thermae at dusk.
// Turn the carved channel stones, carry the spring to every basin
// with no leaks, then open the sluice. The sim lives in physics.js;
// this file is the bathhouse: stone, bronze, mosaic and steam.
import * as THREE from 'three';
import * as P from './physics.js?v=1.0.0';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const UNLOCK_ALL = params.get('unlock') === '1';

// ------------------------------------------------------------- save
const SAVE_KEY = 'bathkeeper-save-v1';
let save = { ranks: {}, unlocked: 1, settings: { sound: true, volume: 80, shake: 70, flashing: false } };
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) save = { ...save, ...JSON.parse(raw), settings: { ...save.settings, ...(JSON.parse(raw).settings || {}) } };
} catch { /* fresh save */ }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ } }
const settings = save.settings;

// ------------------------------------------------------------- audio
let audioCtx = null; let masterGain = null;
function ensureAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = settings.sound ? settings.volume / 100 * 0.9 : 0;
    masterGain.connect(audioCtx.destination);
  } catch { audioCtx = null; }
}
function tone(freq, dur, type = 'triangle', vol = 0.25, slideTo = null, delay = 0) {
  if (!audioCtx || !settings.sound) return;
  const t0 = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator(); const g = audioCtx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g); g.connect(masterGain);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
function noiseBurst(dur, freq, vol = 0.3, delay = 0) {
  if (!audioCtx || !settings.sound) return;
  const t0 = audioCtx.currentTime + delay;
  const len = Math.max(1, Math.floor(audioCtx.sampleRate * dur));
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audioCtx.createBufferSource(); src.buffer = buf;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = freq;
  const g = audioCtx.createGain(); g.gain.value = vol;
  src.connect(filter); filter.connect(g); g.connect(masterGain);
  src.start(t0);
}
const sfx = {
  hover: () => tone(880, 0.05, 'sine', 0.05),
  click: () => { tone(520, 0.08, 'triangle', 0.16); noiseBurst(0.05, 2400, 0.08); },
  grind: () => { noiseBurst(0.34, 420, 0.34); tone(96, 0.3, 'sawtooth', 0.07, 72); },
  denied: () => { tone(140, 0.16, 'square', 0.1, 105); noiseBurst(0.08, 600, 0.12); },
  splash: () => { noiseBurst(0.5, 1600, 0.3); noiseBurst(0.7, 900, 0.2, 0.08); },
  leak: () => { noiseBurst(0.45, 2600, 0.22); tone(300, 0.3, 'sine', 0.08, 190); },
  win: () => { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.55, 'triangle', 0.2, null, i * 0.11)); sfx.splash(); },
};

// ------------------------------------------------------------- renderer / scene
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
$('scene').appendChild(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  toast('The bathhouse light failed for a moment. Reload if the steam does not return.');
});
renderer.domElement.addEventListener('webglcontextrestored', () => toast('The light returns.'));

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xe8a06a, 26, 58);
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);

// dusk sky gradient backdrop, repainted per hall (relit thermae)
const skyCanvas = document.createElement('canvas');
skyCanvas.width = 16; skyCanvas.height = 256;
const skyTex = new THREE.CanvasTexture(skyCanvas);
skyTex.colorSpace = THREE.SRGBColorSpace;
scene.background = skyTex;
function paintSky(stops) {
  const g = skyCanvas.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, stops[0]); grad.addColorStop(0.42, stops[1]);
  grad.addColorStop(0.68, stops[2]); grad.addColorStop(0.85, stops[3]);
  grad.addColorStop(1, stops[4]);
  g.fillStyle = grad; g.fillRect(0, 0, 16, 256);
  skyTex.needsUpdate = true;
}

const hemi = new THREE.HemisphereLight(0xffd9b0, 0x4a3a52, 0.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffb066, 2.4);
sun.position.set(-9, 11, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -11; sun.shadow.camera.right = 11;
sun.shadow.camera.top = 11; sun.shadow.camera.bottom = -11;
sun.shadow.bias = -0.0006;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x7fb8c9, 0.5);
fill.position.set(8, 6, 9);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xffc490, 0.85);
rim.position.set(3, 7, -11);
scene.add(rim);
const brazier = new THREE.PointLight(0xff8a3d, 18, 16, 1.8);
brazier.position.set(6.7, 1.6, 2.7);
scene.add(brazier);
let brazierBase = 16;

// Each hall relights the thermae: the laconicum bakes amber, the
// natatio cools toward teal twilight, the palaestra goes violet
// with the braziers up. Baths I-III keep the first dusk.
const HALL_LIGHT = {
  dusk: {
    sky: ['#3a2b55', '#8a4a63', '#e08a52', '#f4bc7a', '#e8a06a'],
    fog: 0xe8a06a, hemiSky: 0xffd9b0, hemiGround: 0x4a3a52, hemi: 0.85,
    sun: 0xffb066, sunI: 2.4, sunPos: [-9, 11, 5],
    fill: 0x7fb8c9, fillI: 0.5, brazier: 16, exposure: 1.12,
  },
  'The Laconicum': {
    sky: ['#2e1f3d', '#7a3b4a', '#d96f3c', '#f2a65a', '#dd8a4e'],
    fog: 0xdd8a4e, hemiSky: 0xffc890, hemiGround: 0x50304a, hemi: 0.8,
    sun: 0xff9a4d, sunI: 2.6, sunPos: [-10, 8, 4],
    fill: 0x6fa8b8, fillI: 0.35, brazier: 22, exposure: 1.14,
  },
  'The Natatio': {
    sky: ['#24304f', '#4a5a7a', '#c97a5a', '#eebd8a', '#d9a06a'],
    fog: 0xc9a06a, hemiSky: 0xd8e4f0, hemiGround: 0x3a4458, hemi: 0.9,
    sun: 0xffc088, sunI: 2.1, sunPos: [-8, 12, 6],
    fill: 0x5fc4b8, fillI: 0.8, brazier: 12, exposure: 1.1,
  },
  'The Palaestra': {
    sky: ['#2a2145', '#6a4470', '#c96a5e', '#eba06e', '#d98f5e'],
    fog: 0xd98f5e, hemiSky: 0xf0c8d8, hemiGround: 0x44304e, hemi: 0.82,
    sun: 0xffa878, sunI: 2.3, sunPos: [-9, 9, 5],
    fill: 0x8a9ad8, fillI: 0.55, brazier: 20, exposure: 1.13,
  },
  // second half: sudatorium steam-red, apodyterium pale rest,
  // unctorium oil-gold, sphaeristerium green dusk, exedra rose,
  // basilica deep imperial twilight with the braziers highest.
  'The Sudatorium': {
    sky: ['#331e38', '#7c3a4e', '#cf6a44', '#f0a868', '#d98a58'],
    fog: 0xd98a58, hemiSky: 0xffd0a0, hemiGround: 0x4e2e42, hemi: 0.78,
    sun: 0xff9450, sunI: 2.5, sunPos: [-10, 7, 4],
    fill: 0x7fb8a8, fillI: 0.4, brazier: 24, exposure: 1.15,
  },
  'The Apodyterium': {
    sky: ['#3d3358', '#8a6280', '#df9a6a', '#f6c88c', '#e8b07c'],
    fog: 0xe8b07c, hemiSky: 0xffe4c0, hemiGround: 0x554258, hemi: 0.92,
    sun: 0xffc080, sunI: 2.2, sunPos: [-8, 12, 6],
    fill: 0x9fc8d8, fillI: 0.6, brazier: 10, exposure: 1.1,
  },
  'The Unctorium': {
    sky: ['#2e2448', '#7a4a5e', '#d98a4e', '#f4c078', '#e0a060'],
    fog: 0xe0a060, hemiSky: 0xffdcb0, hemiGround: 0x4a3450, hemi: 0.84,
    sun: 0xffb060, sunI: 2.45, sunPos: [-9, 10, 5],
    fill: 0x86b8c0, fillI: 0.45, brazier: 18, exposure: 1.13,
  },
  'The Sphaeristerium': {
    sky: ['#26334a', '#4e6a72', '#c98a5e', '#eebd8a', '#d9a878'],
    fog: 0xd9a878, hemiSky: 0xdcead8, hemiGround: 0x3c4a44, hemi: 0.88,
    sun: 0xffc490, sunI: 2.15, sunPos: [-8, 11, 6],
    fill: 0x6fc4a8, fillI: 0.7, brazier: 12, exposure: 1.1,
  },
  'The Exedra': {
    sky: ['#32224a', '#7c4a6e', '#d47a5e', '#f2b07c', '#e09a68'],
    fog: 0xe09a68, hemiSky: 0xf4d4c8, hemiGround: 0x48324e, hemi: 0.83,
    sun: 0xffa878, sunI: 2.35, sunPos: [-10, 9, 5],
    fill: 0x92a4d8, fillI: 0.5, brazier: 20, exposure: 1.13,
  },
  'The Basilica Thermarum': {
    sky: ['#241c42', '#5e3a66', '#c96a52', '#eda068', '#d98f5e'],
    fog: 0xd98f5e, hemiSky: 0xf0d0b8, hemiGround: 0x3e2c4c, hemi: 0.8,
    sun: 0xff9e5e, sunI: 2.55, sunPos: [-11, 8, 4],
    fill: 0x7fa8cc, fillI: 0.5, brazier: 26, exposure: 1.14,
  },
};
function applyHall(level) {
  const L = HALL_LIGHT[level.hall] || HALL_LIGHT.dusk;
  paintSky(L.sky);
  scene.fog.color.setHex(L.fog);
  hemi.color.setHex(L.hemiSky);
  hemi.groundColor.setHex(L.hemiGround);
  hemi.intensity = L.hemi;
  sun.color.setHex(L.sun);
  sun.intensity = L.sunI;
  sun.position.set(...L.sunPos);
  fill.color.setHex(L.fill);
  fill.intensity = L.fillI;
  brazierBase = L.brazier;
  renderer.toneMappingExposure = L.exposure;
}

// ------------------------------------------------------------- procedural textures
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

const travertineTex = canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#e2cda4'; g.fillRect(0, 0, w, h);
  // broad mineral blotches, never long grain lines (M5: the old
  // horizontal streaks stretched into wood grain on big surfaces)
  for (let i = 0; i < 46; i++) {
    const x = rnd() * w; const y = rnd() * h; const r = 18 + rnd() * 52;
    const grad = g.createRadialGradient(x, y, 2, x, y, r);
    const warm = rnd() > 0.5;
    grad.addColorStop(0, warm ? 'rgba(196,158,102,0.20)' : 'rgba(240,226,194,0.22)');
    grad.addColorStop(1, 'rgba(220,196,150,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // short broken veins
  for (let i = 0; i < 60; i++) {
    g.strokeStyle = `rgba(${150 + rnd() * 50},${116 + rnd() * 34},${72 + rnd() * 26},${0.10 + rnd() * 0.16})`;
    g.lineWidth = 0.8 + rnd() * 1.4;
    const x = rnd() * w; const y = rnd() * h; const a = rnd() * Math.PI;
    const len = 14 + rnd() * 42;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * len / 2, y + Math.sin(a) * len / 2 + (rnd() - 0.5) * 8,
      x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  // pitted pores: travertine's signature
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(122,94,56,${0.06 + rnd() * 0.16})`;
    g.beginPath();
    g.ellipse(rnd() * w, rnd() * h, 0.8 + rnd() * 2.2, 0.6 + rnd() * 1.2, rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(255,248,228,${0.08 + rnd() * 0.14})`;
    g.fillRect(rnd() * w, rnd() * h, 1.6, 1.6);
  }
});
// fluted marble for columns: vertical light/shade ribs over stone
const columnTex = canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#e9d9b8'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) {
    const grad = g.createLinearGradient(x, 0, x + 32, 0);
    grad.addColorStop(0, 'rgba(120,92,54,0.42)');
    grad.addColorStop(0.32, 'rgba(255,250,234,0.20)');
    grad.addColorStop(0.62, 'rgba(210,182,132,0.10)');
    grad.addColorStop(1, 'rgba(120,92,54,0.42)');
    g.fillStyle = grad; g.fillRect(x, 0, 32, h);
  }
  for (let i = 0; i < 420; i++) {
    g.fillStyle = `rgba(130,100,60,${0.05 + rnd() * 0.1})`;
    g.fillRect(rnd() * w, rnd() * h, 1.5, 2.6);
  }
});
columnTex.repeat.set(3, 1);
// large-surface stone: tiled repeat so nothing stretches
function tiledStone(rx, ry, color = 0xffffff) {
  const tex = travertineTex.clone();
  tex.needsUpdate = true;
  tex.repeat.set(rx, ry);
  return new THREE.MeshStandardMaterial({ map: tex, color, roughness: 0.9 });
}
// muted mosaic: sand field, dusty teal/terracotta accents, grout
const mosaicTex = canvasTexture(512, 512, (g, w, h) => {
  const cols = ['#d8c096', '#c9ab7c', '#4d7a6e', '#a86a4c', '#e6d8b8', '#9a7c54'];
  const n = 16; const s2 = w / n;
  g.fillStyle = '#8a6f4c'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const ring = Math.max(Math.abs(x - n / 2 + 0.5), Math.abs(y - n / 2 + 0.5));
    let col = cols[0];
    if (ring > 7) col = cols[5];
    else if (ring > 6) col = cols[2];
    else if (ring > 5) col = cols[4];
    else if ((x + y) % 2 === 0) col = cols[1];
    if ((x % 4 === 0 && y % 4 === 0)) col = cols[3];
    // per-tessera value jitter so the field reads hand-laid
    g.fillStyle = col;
    g.fillRect(x * s2 + 1.5, y * s2 + 1.5, s2 - 3, s2 - 3);
    g.fillStyle = `rgba(${rnd() > 0.5 ? '255,246,222' : '70,48,24'},${0.04 + rnd() * 0.09})`;
    g.fillRect(x * s2 + 1.5, y * s2 + 1.5, s2 - 3, s2 - 3);
  }
});
mosaicTex.repeat.set(15, 15);
// laurel medallion inlay for empty platform cells
const medallionTex = canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#cbb086'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(110,82,46,${0.05 + rnd() * 0.1})`;
    g.fillRect(rnd() * w, rnd() * h, 2, 2);
  }
  g.strokeStyle = '#8a6a42'; g.lineWidth = 7;
  g.strokeRect(13, 13, w - 26, h - 26);
  g.strokeStyle = '#4d7a6e'; g.lineWidth = 4;
  g.strokeRect(28, 28, w - 56, h - 56);
  const cx = w / 2; const cy = h / 2;
  g.strokeStyle = '#7a5c30'; g.lineWidth = 5;
  g.beginPath(); g.arc(cx, cy, 62, 0, Math.PI * 2); g.stroke();
  // laurel leaves around the ring
  g.fillStyle = '#5c7a3e';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    g.save();
    g.translate(cx + Math.cos(a) * 62, cy + Math.sin(a) * 62);
    g.rotate(a + Math.PI / 2.6);
    g.beginPath(); g.ellipse(0, 0, 7, 16, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  // droplet heart
  g.fillStyle = '#2a7a6e';
  g.beginPath();
  g.moveTo(cx, cy - 34);
  g.bezierCurveTo(cx + 24, cy + 2, cx + 18, cy + 30, cx, cy + 30);
  g.bezierCurveTo(cx - 18, cy + 30, cx - 24, cy + 2, cx, cy - 34);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.beginPath(); g.ellipse(cx - 7, cy + 8, 5, 10, 0.4, 0, Math.PI * 2); g.fill();
});
const terracottaTex = canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#a34d2a'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) {
    const grad = g.createLinearGradient(x, 0, x + 32, 0);
    grad.addColorStop(0, '#7e3a1f'); grad.addColorStop(0.5, '#c4683f'); grad.addColorStop(1, '#7e3a1f');
    g.fillStyle = grad; g.fillRect(x, 0, 32, h);
  }
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(60,25,10,${0.05 + rnd() * 0.1})`;
    g.fillRect(rnd() * w, rnd() * h, 2, 2);
  }
});
terracottaTex.repeat.set(4, 1.4);
const softDotTex = canvasTexture(64, 64, (g, w, h) => {
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
});

// ------------------------------------------------------------- materials
const MAT = {
  stone: new THREE.MeshStandardMaterial({ map: travertineTex, roughness: 0.82 }),
  stoneMortared: new THREE.MeshStandardMaterial({ map: travertineTex, color: 0xb8a88e, roughness: 0.95 }),
  groove: new THREE.MeshStandardMaterial({ color: 0x5d4a33, roughness: 0.95 }),
  water: new THREE.MeshStandardMaterial({
    color: 0x1e9a8c, emissive: 0x0d5f56, emissiveIntensity: 0.55,
    roughness: 0.15, metalness: 0.05, transparent: true, opacity: 0.94,
  }),
  bronze: new THREE.MeshStandardMaterial({ color: 0xa9742f, roughness: 0.38, metalness: 0.85 }),
  bronzeDark: new THREE.MeshStandardMaterial({ color: 0x74501f, roughness: 0.5, metalness: 0.8 }),
  marble: new THREE.MeshStandardMaterial({ map: travertineTex, color: 0xf5ead2, roughness: 0.55 }),
  terracotta: new THREE.MeshStandardMaterial({ map: terracottaTex, roughness: 0.9 }),
  cypress: new THREE.MeshStandardMaterial({ color: 0x274435, roughness: 0.95 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x4c3822, roughness: 1 }),
  mortar: new THREE.MeshStandardMaterial({ color: 0x8d8272, roughness: 1 }),
  basinInner: new THREE.MeshStandardMaterial({ color: 0x9a8464, roughness: 0.95 }),
  column: new THREE.MeshStandardMaterial({ map: columnTex, color: 0xf2e2c2, roughness: 0.62 }),
};

// ------------------------------------------------------------- environment
const world = new THREE.Group();
scene.add(world);
{
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 34),
    new THREE.MeshStandardMaterial({ map: mosaicTex, roughness: 0.85 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.62;
  floor.receiveShadow = true;
  world.add(floor);

  // aqueduct arches across the back (north)
  const archMat = tiledStone(1.6, 3.2, 0xd9c096);
  for (let i = -3; i <= 3; i++) {
    const x = i * 4.4;
    for (const px of [x - 2.2, x + 2.2]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.3, 0.9), archMat);
      pier.position.set(px, 1.05, -10.8);
      pier.castShadow = true;
      world.add(pier);
      const impost = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.34, 1.25), archMat);
      impost.position.set(px, 2.72, -10.8);
      impost.castShadow = true;
      world.add(impost);
      const pierBase = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.5, 1.3), archMat);
      pierBase.position.set(px, -0.42, -10.8);
      world.add(pierBase);
    }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.38, 10, 24, Math.PI), archMat);
    arch.position.set(x, 2.82, -10.8);
    arch.castShadow = true;
    world.add(arch);
  }
  const channel = new THREE.Mesh(new THREE.BoxGeometry(32, 0.55, 1.15), archMat);
  channel.position.set(0, 5.18, -10.8);
  world.add(channel);
  const channelWater = new THREE.Mesh(new THREE.BoxGeometry(32, 0.1, 0.7), MAT.water);
  channelWater.position.set(0, 5.49, -10.8);
  world.add(channelWater);
  // low sun + dusk cloud bands + far hills: layered backdrop
  const sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softDotTex, color: 0xffc478, transparent: true, opacity: 0.95, depthWrite: false,
  }));
  sunDisc.scale.set(7.5, 7.5, 1);
  sunDisc.position.set(-10.5, 5.4, -17);
  world.add(sunDisc);
  const sunCore = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softDotTex, color: 0xffe6b8, transparent: true, opacity: 0.95, depthWrite: false,
  }));
  sunCore.scale.set(2.6, 2.6, 1);
  sunCore.position.copy(sunDisc.position);
  world.add(sunCore);
  for (const [cx, cy, cw, op] of [[-6, 7.6, 15, 0.34], [5, 8.6, 18, 0.28], [0, 6.7, 11, 0.22], [11, 7.2, 12, 0.3]]) {
    const cloud = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softDotTex, color: 0xf2b48a, transparent: true, opacity: op, depthWrite: false,
    }));
    cloud.scale.set(cw, cw * 0.16, 1);
    cloud.position.set(cx, cy, -18);
    world.add(cloud);
  }
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x5a4660, roughness: 1 });
  for (const [hx, hw2, hh] of [[-13, 17, 3.4], [4, 22, 2.6], [15, 15, 3.9]]) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(hw2 / 2, hh, 7), hillMat);
    hill.scale.z = 0.32;
    hill.position.set(hx, hh / 2 - 0.7, -15.5);
    world.add(hill);
  }

  // colonnades east + west with terracotta roofs
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = -4.5 + i * 3;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.33, 3.6, 16), MAT.column);
      col.position.set(side * 9.7, 1.2, z - 0.6);
      col.castShadow = true;
      world.add(col);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.24, 0.85), MAT.marble);
      cap.position.set(side * 9.7, 3.1, z - 0.6);
      world.add(cap);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.5, 0.3, 16), MAT.marble);
      base.position.set(side * 9.7, -0.48, z - 0.6);
      world.add(base);
      // hanging bronze lantern between columns
      if (i < 3) {
        const lz = z + 0.9;
        const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.55, 5), MAT.bronzeDark);
        chain.position.set(side * 9.7, 3.0, lz);
        world.add(chain);
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.3, 8), MAT.bronze);
        lamp.position.set(side * 9.7, 2.62, lz);
        world.add(lamp);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: softDotTex, color: 0xffb45e, transparent: true, opacity: 0.8, depthWrite: false,
        }));
        glow.scale.set(0.85, 0.85, 1);
        glow.position.set(side * 9.7, 2.62, lz);
        glow.userData.flame = true;
        world.add(glow);
      }
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.34, 12.4), tiledStone(1, 6, 0xe2cda4));
    beam.position.set(side * 9.7, 3.38, -0.6);
    beam.castShadow = true;
    world.add(beam);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 12.4), MAT.terracotta);
    roof.position.set(side * 9.7, 3.72, -0.6);
    roof.rotation.z = side * -0.16;
    roof.castShadow = true;
    world.add(roof);
  }

  // cypress silhouettes
  for (const [x, z, s] of [[-11, -7, 1.2], [11.5, -6, 1.35], [-13, -2, 1], [13.5, -1, 1.1], [-9.5, -9, 0.9], [9.8, -9.5, 0.95]]) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.9, 6), MAT.trunk);
    trunk.position.set(x, -0.2, z);
    world.add(trunk);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.62 * s, 3.9 * s, 9), MAT.cypress);
    cone.position.set(x, 0.25 + 1.95 * s, z);
    cone.castShadow = true;
    world.add(cone);
  }

  // braziers
  for (const [x, z] of [[6.7, 2.7], [-6.9, 3.0]]) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.3, 1.15, 8), MAT.bronzeDark);
    stand.position.set(x, -0.05, z);
    world.add(stand);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.2, 0.3, 12), MAT.bronze);
    bowl.position.set(x, 0.65, z);
    bowl.castShadow = true;
    world.add(bowl);
    for (let k = 0; k < 7; k++) {
      const coal = new THREE.Mesh(new THREE.SphereGeometry(0.085, 7, 6),
        new THREE.MeshStandardMaterial({ color: 0x3a2014, emissive: 0xff6a22, emissiveIntensity: 2.2, roughness: 1 }));
      const a = rnd() * Math.PI * 2;
      coal.position.set(x + Math.cos(a) * 0.2, 0.82, z + Math.sin(a) * 0.2);
      world.add(coal);
    }
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softDotTex, color: 0xff8a2d, transparent: true, opacity: 0.92, depthWrite: false,
    }));
    flame.scale.set(0.55, 0.8, 1);
    flame.position.set(x, 1.12, z);
    flame.userData.flame = true;
    world.add(flame);
  }
}

// amphora: lathe profile, two handles — the thermae's furniture
function amphora(scale = 1) {
  const g = new THREE.Group();
  const pts = [];
  for (const [r, y] of [[0.02, 0], [0.16, 0.04], [0.3, 0.28], [0.34, 0.55], [0.26, 0.86], [0.15, 1.02], [0.16, 1.16], [0.22, 1.22]]) {
    pts.push(new THREE.Vector2(r, y));
  }
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 18),
    new THREE.MeshStandardMaterial({ color: 0xa8623c, roughness: 0.82 }));
  const neckBand = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 7, 18), MAT.bronzeDark);
  neckBand.rotation.x = Math.PI / 2; neckBand.position.y = 1.08;
  g.add(neckBand);
  const bellyBand = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.022, 7, 22),
    new THREE.MeshStandardMaterial({ color: 0x7c4526, roughness: 0.9 }));
  bellyBand.rotation.x = Math.PI / 2; bellyBand.position.y = 0.55;
  g.add(bellyBand);
  body.castShadow = true;
  g.add(body);
  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 7, 14, Math.PI), MAT.bronzeDark);
    handle.position.set(side * 0.24, 0.92, 0);
    handle.rotation.z = side * Math.PI / 2;
    g.add(handle);
  }
  g.scale.setScalar(scale);
  return g;
}
for (const [x, z, sc] of [[-6.2, 4.6, 0.95], [6.0, 4.9, 0.8], [-7.6, -3.4, 1.05], [7.8, -4.2, 0.9]]) {
  const a = amphora(sc);
  a.position.set(x, -0.62, z);
  world.add(a);
}
// laurel planters flanking the approach
for (const side of [-1, 1]) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.36, 0.62, 14),
    new THREE.MeshStandardMaterial({ map: terracottaTex, roughness: 0.9 }));
  pot.position.set(side * 5.1, -0.31, 5.3);
  pot.castShadow = true;
  world.add(pot);
  for (let k = 0; k < 9; k++) {
    const leafBall = new THREE.Mesh(new THREE.SphereGeometry(0.3 + rnd() * 0.16, 8, 7),
      new THREE.MeshStandardMaterial({ color: k % 2 ? 0x3d6038 : 0x4d7042, roughness: 1 }));
    const a = rnd() * Math.PI * 2;
    leafBall.position.set(side * 5.1 + Math.cos(a) * 0.3, 0.28 + rnd() * 0.5, 5.3 + Math.sin(a) * 0.3);
    leafBall.castShadow = true;
    world.add(leafBall);
  }
}

// dust motes in the sunset
let dust;
{
  const N = 240;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rnd() - 0.5) * 20;
    pos[i * 3 + 1] = rnd() * 5.5 - 0.3;
    pos[i * 3 + 2] = (rnd() - 0.5) * 14;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dust = new THREE.Points(geo, new THREE.PointsMaterial({
    map: softDotTex, color: 0xffd9a0, size: 0.09, transparent: true,
    opacity: 0.55, depthWrite: false,
  }));
  scene.add(dust);
}

// ------------------------------------------------------------- board
const TILE = 1.16;
let boardGroup = null;
let tileViews = []; // per tile index: { group, rotor, waterArms, basinWater, tile }
let steamSprites = [];
let current = null; // { level, state }
let screen = 'menu';
let selected = null; // tile index
let hovered = null;
let inputMode = 'mouse'; // 'keyboard' shows the bracket cursor

const tweens = [];
function tween(dur, onUpdate, onDone, delay = 0) {
  tweens.push({ t: -delay, dur, onUpdate, onDone });
}
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function cellPos(level, x, y) {
  return new THREE.Vector3(
    (x - (level.w - 1) / 2) * TILE,
    0,
    (y - (level.h - 1) / 2) * TILE,
  );
}
const DIR_VEC = [new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)];

function channelArm(dir, mat, width, height, y) {
  // a groove/water arm from tile centre out to the edge, at base rot
  const len = TILE / 2 + 0.06;
  const geo = new THREE.BoxGeometry(width, height, len);
  const mesh = new THREE.Mesh(geo, mat);
  const v = DIR_VEC[dir];
  mesh.position.set(v.x * len / 2, y, v.z * len / 2);
  if (dir === 1 || dir === 3) mesh.rotation.y = Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}

function buildBoard(level) {
  if (boardGroup) {
    scene.remove(boardGroup);
    boardGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
  boardGroup = new THREE.Group();
  tileViews = [];
  steamSprites = [];

  // raised travertine platform with a mosaic apron
  const pw = level.w * TILE + 1.5; const pd = level.h * TILE + 1.5;
  const platform = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.62, pd),
    tiledStone(Math.max(2, pw / 1.7), Math.max(2, pd / 1.7), 0xdcc49c));
  platform.position.y = -0.32;
  platform.receiveShadow = true; platform.castShadow = true;
  boardGroup.add(platform);
  // stepped plinth + bronze edge line: the board is furniture, not a slab
  const step = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.42, 0.2, pd + 0.42),
    tiledStone(Math.max(2, pw / 1.7), Math.max(2, pd / 1.7), 0xcbb086));
  step.position.y = -0.52;
  step.receiveShadow = true; step.castShadow = true;
  boardGroup.add(step);
  const apronTex = mosaicTex.clone(); apronTex.needsUpdate = true;
  apronTex.repeat.set(Math.max(3, pw / 1.15), Math.max(3, pd / 1.15));
  const apron = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.95, 0.13, pd + 0.95),
    new THREE.MeshStandardMaterial({ map: apronTex, roughness: 0.85 }));
  apron.position.y = -0.63;
  apron.receiveShadow = true;
  boardGroup.add(apron);
  for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), MAT.bronze);
    finial.position.set(cx * (pw / 2 - 0.05), 0.08, cz * (pd / 2 - 0.05));
    finial.castShadow = true;
    boardGroup.add(finial);
    const finialBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.14, 10), MAT.bronzeDark);
    finialBase.position.set(cx * (pw / 2 - 0.05), -0.03, cz * (pd / 2 - 0.05));
    boardGroup.add(finialBase);
  }
  const runner = new THREE.Mesh(new THREE.BoxGeometry(pw - 0.7, 0.035, 0.52),
    new THREE.MeshStandardMaterial({ map: apronTex, roughness: 0.85 }));
  runner.position.set(0, 0.005, pd / 2 - 0.42);
  runner.receiveShadow = true;
  boardGroup.add(runner);
  // bathkeeper's kit on the platform margin: oil flask + folded cloth
  const flask = amphora(0.34);
  flask.position.set(pw / 2 - 0.55, -0.01, pd / 2 - 0.5);
  boardGroup.add(flask);
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.44),
    new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 1 }));
  cloth.position.set(-pw / 2 + 0.62, 0.04, pd / 2 - 0.48);
  cloth.rotation.y = 0.35;
  cloth.castShadow = true;
  boardGroup.add(cloth);
  const clothStripe = new THREE.Mesh(new THREE.BoxGeometry(0.63, 0.105, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xa3542e, roughness: 1 }));
  clothStripe.position.copy(cloth.position); clothStripe.rotation.y = 0.35;
  boardGroup.add(clothStripe);
  // empty-cell insets so the grid reads even where no stone sits
  const insetGeo = new THREE.BoxGeometry(TILE * 0.94, 0.05, TILE * 0.94);
  const insetMat = new THREE.MeshStandardMaterial({ map: medallionTex, roughness: 0.9 });
  for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) {
    if (P.tileAt(level, x, y)) continue;
    const inset = new THREE.Mesh(insetGeo, insetMat);
    const p = cellPos(level, x, y);
    inset.position.set(p.x, 0.015, p.z);
    inset.receiveShadow = true;
    boardGroup.add(inset);
  }

  // the spring: arched niche west of the entry stone
  {
    const entry = cellPos(level, level.spring.x, level.spring.y);
    const g = new THREE.Group();
    g.position.set(entry.x - TILE * 1.02, 0, entry.z);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.3, 1.7), MAT.marble);
    back.position.set(-0.45, 1.05, 0); back.castShadow = true;
    g.add(back);
    for (const dz of [-0.72, 0.72]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 1.9, 10), MAT.marble);
      pillar.position.set(0.05, 0.95, dz); pillar.castShadow = true;
      g.add(pillar);
    }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.17, 9, 20, Math.PI), MAT.marble);
    arch.position.set(0.05, 1.9, 0);
    arch.rotation.y = Math.PI / 2;
    arch.castShadow = true;
    g.add(arch);
    const pediment = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.55, 4), MAT.terracotta);
    pediment.position.set(-0.18, 2.62, 0);
    pediment.rotation.y = Math.PI / 4;
    pediment.scale.set(0.55, 1, 1.25);
    pediment.castShadow = true;
    g.add(pediment);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.55, 8), MAT.bronze);
    spout.rotation.z = Math.PI / 2 - 0.35;
    spout.position.set(-0.05, 0.72, 0);
    g.add(spout);
    const fall = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.07, 0.3), MAT.water);
    fall.position.set(0.42, 0.34, 0);
    fall.rotation.z = -0.28;
    g.add(fall);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 0.16, 18), MAT.basinInner);
    pool.position.set(0.28, 0.08, 0);
    g.add(pool);
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 18), MAT.water);
    poolWater.position.set(0.28, 0.17, 0);
    g.add(poolWater);
    boardGroup.add(g);
  }

  level.tiles.forEach((tile, i) => {
    const p = cellPos(level, tile.x, tile.y);
    const group = new THREE.Group();
    group.position.copy(p);
    const rotor = new THREE.Group();
    group.add(rotor);
    const view = { group, rotor, tile, index: i, waterArms: [], basinWater: null, ring: null };

    if (tile.type === 'basin') {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.98, 0.2, TILE * 0.98), MAT.marble);
      plinth.position.y = 0.1; plinth.castShadow = true; plinth.receiveShadow = true;
      group.add(plinth);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.42, 0.42, 20, 1, true), MAT.marble);
      rim.position.y = 0.4; rim.castShadow = true;
      rim.material = new THREE.MeshStandardMaterial({ map: travertineTex, color: 0xf5ead2, roughness: 0.55, side: THREE.DoubleSide });
      group.add(rim);
      const rimTop = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.07, 9, 24), MAT.marble);
      rimTop.rotation.x = Math.PI / 2;
      rimTop.position.y = 0.61;
      rimTop.castShadow = true;
      group.add(rimTop);
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.4, 0.4, 20, 1, true),
        new THREE.MeshStandardMaterial({ map: medallionTex, color: 0xbfae90, roughness: 0.9, side: THREE.DoubleSide }));
      inner.position.y = 0.38;
      group.add(inner);
      const basinFloor = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 20), MAT.basinInner);
      basinFloor.position.y = 0.2;
      group.add(basinFloor);
      const basinWaterMat = MAT.water.clone();
      basinWaterMat.roughness = 0.42; basinWaterMat.metalness = 0;
      const water = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 20),
        basinWaterMat);
      water.position.y = 0.3;
      water.visible = false;
      group.add(water);
      view.basinWater = water;
      const foam = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.028, 7, 26),
        new THREE.MeshStandardMaterial({ color: 0xeafaf4, transparent: true, opacity: 0, roughness: 0.4 }));
      foam.rotation.x = Math.PI / 2;
      foam.position.y = 0.56;
      group.add(foam);
      view.foam = foam;
      // bronze lion-ring on the rim above the mouth
      const mouthDir = DIR_VEC[tile.rot === undefined ? 3 : (3 + tile.rot) % 4];
      const lionRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 7, 16), MAT.bronze);
      lionRing.position.set(mouthDir.x * 0.52, 0.52, mouthDir.z * 0.52);
      if (mouthDir.x !== 0) lionRing.rotation.y = Math.PI / 2;
      group.add(lionRing);
      // mouth channel toward its port (basins never turn)
      rotor.rotation.y = -tile.rot * Math.PI / 2;
      rotor.add(channelArm(3, MAT.groove, 0.34, 0.07, 0.24));
      const arm = channelArm(3, MAT.water, 0.24, 0.05, 0.29);
      arm.visible = false;
      rotor.add(arm);
      view.waterArms.push(arm);
      // steam wisps
      for (let k = 0; k < 5; k++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({
          map: softDotTex, color: 0xfff2e2, transparent: true, opacity: 0.16, depthWrite: false,
        }));
        s.position.set(p.x + (rnd() - 0.5) * 0.5, 0.85 + k * 0.34, p.z + (rnd() - 0.5) * 0.5);
        s.scale.set(0.65, 0.65, 1);
        s.userData = { baseY: 0.8, phase: rnd() * Math.PI * 2, x: s.position.x, z: s.position.z, basin: i, heat: 0 };
        steamSprites.push(s);
        boardGroup.add(s);
      }
    } else {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(TILE * 0.96, 0.24, TILE * 0.96),
        tile.fixed ? MAT.stoneMortared : MAT.stone,
      );
      slab.position.y = 0.12;
      slab.castShadow = true; slab.receiveShadow = true;
      slab.userData.tileIndex = i;
      rotor.add(slab);
      view.slab = slab;
      // chamfered top plate + carved border: authored stone, not a box
      const topPlate = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.88, 0.05, TILE * 0.88),
        tile.fixed ? MAT.stoneMortared : MAT.marble);
      topPlate.position.y = 0.245;
      topPlate.receiveShadow = true;
      rotor.add(topPlate);
      // carved groove + water for every base port, with raised rails,
      // a bronze chevron pointing out of the mouth and mouth posts so
      // every port direction reads at play distance (M4 playtest)
      for (const d of P.BASE_PORTS[tile.type]) {
        rotor.add(channelArm(d, MAT.groove, 0.36, 0.07, 0.275));
        const arm = channelArm(d, MAT.water, 0.26, 0.055, 0.305);
        arm.visible = false;
        rotor.add(arm);
        view.waterArms.push(arm);
        const v = DIR_VEC[d];
        const perp = { x: -v.z, z: v.x };
        for (const side of [-1, 1]) {
          const rail = channelArm(d, MAT.marble, 0.055, 0.09, 0.29);
          rail.position.x += perp.x * side * 0.21;
          rail.position.z += perp.z * side * 0.21;
          rotor.add(rail);
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.17, 8), MAT.bronze);
          post.position.set(v.x * TILE * 0.47 + perp.x * side * 0.21, 0.32,
            v.z * TILE * 0.47 + perp.z * side * 0.21);
          post.castShadow = true;
          rotor.add(post);
          const postCap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 7), MAT.bronze);
          postCap.position.set(post.position.x, 0.425, post.position.z);
          rotor.add(postCap);
        }
        const chevron = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 4), MAT.bronze);
        chevron.scale.set(1, 1, 0.35);
        chevron.rotation.x = -Math.PI / 2; // tip toward local -Z (the mouth)
        const holder = new THREE.Group();
        holder.add(chevron);
        holder.position.set(v.x * TILE * 0.34, 0.315, v.z * TILE * 0.34);
        holder.rotation.y = -d * Math.PI / 2;
        rotor.add(holder);
      }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.08, 16), MAT.groove);
      hub.position.y = 0.28;
      rotor.add(hub);
      const hubWater = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.05, 16), MAT.water);
      hubWater.position.y = 0.32;
      hubWater.visible = false;
      rotor.add(hubWater);
      view.waterArms.push(hubWater);

      if (tile.type === 'cap') {
        const grate = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.37, 0.14, 18), MAT.bronzeDark);
        grate.position.y = 0.3; grate.castShadow = true;
        rotor.add(grate);
        for (let k = -2; k <= 2; k++) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.045, 0.07), MAT.bronze);
          bar.position.set(0, 0.385, k * 0.13);
          rotor.add(bar);
        }
        // spout lip on the mouth side: a drain swallows from one side only
        const lip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.52), MAT.bronze);
        lip.position.set(-TILE * 0.42, 0.3, 0);
        lip.rotation.z = 0.22;
        lip.castShadow = true;
        rotor.add(lip);
        const lipArrow = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 4), MAT.bronze);
        lipArrow.scale.z = 0.35;
        lipArrow.rotation.z = Math.PI / 2;
        lipArrow.position.set(-TILE * 0.3, 0.4, 0);
        rotor.add(lipArrow);
      }
      if (tile.fixed) {
        // mortar blobs in the corners: this stone will not turn
        for (const [cx, cz] of [[-0.44, -0.44], [0.44, -0.44], [-0.44, 0.44], [0.44, 0.44]]) {
          const blob = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), MAT.mortar);
          blob.scale.y = 0.55;
          blob.position.set(cx, 0.26, cz);
          rotor.add(blob);
        }
      } else {
        // sediment crust: hidden until the stone has been turned
        // in a sediment-bound bath; creeps in as turns are spent
        const silt = new THREE.Mesh(
          new THREE.CylinderGeometry(TILE * 0.46, TILE * 0.5, 0.05, 18),
          new THREE.MeshStandardMaterial({
            color: 0x9a7b4f, roughness: 1, transparent: true, opacity: 0,
          }),
        );
        silt.position.y = 0.27;
        silt.visible = false;
        rotor.add(silt);
        view.silt = silt;
        // bronze turning ring: grab me
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.045, 9, 32), MAT.bronze);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.3;
        ring.castShadow = true;
        rotor.add(ring);
        view.ring = ring;
        for (let k = 0; k < 4; k++) {
          const knob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 9, 7), MAT.bronze);
          const a = k * Math.PI / 2 + Math.PI / 4;
          knob.position.set(Math.cos(a) * 0.47, 0.32, Math.sin(a) * 0.47);
          rotor.add(knob);
        }
      }
      rotor.rotation.y = -tile.rot * Math.PI / 2;
    }
    boardGroup.add(group);
    tileViews.push(view);
  });

  // selection ring (bronze, pulses over the chosen stone)
  const sel = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.035, 8, 36),
    new THREE.MeshStandardMaterial({ color: 0xffc46b, emissive: 0x9a5c14, emissiveIntensity: 0.7, roughness: 0.4, metalness: 0.6 }));
  sel.rotation.x = Math.PI / 2;
  sel.position.y = 0.42;
  sel.visible = false;
  sel.name = 'selection-ring';
  boardGroup.add(sel);
  boardGroup.userData.selectionRing = sel;
  // keyboard cursor: four bronze corner brackets, unmistakable and
  // independent of the mouse hover ring (M4 playtest: invisible cursor)
  const cursor = new THREE.Group();
  const cursorMat = new THREE.MeshStandardMaterial({
    color: 0xffd98a, emissive: 0xa86a18, emissiveIntensity: 0.85, roughness: 0.35, metalness: 0.6,
  });
  for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const armX = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.055, 0.07), cursorMat);
    armX.position.set(cx * TILE * 0.44, 0, cz * TILE * 0.56);
    cursor.add(armX);
    const armZ = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.055, 0.3), cursorMat);
    armZ.position.set(cx * TILE * 0.56, 0, cz * TILE * 0.44);
    cursor.add(armZ);
  }
  cursor.position.y = 0.5;
  cursor.visible = false;
  cursor.name = 'keyboard-cursor';
  boardGroup.add(cursor);
  boardGroup.userData.keyboardCursor = cursor;

  scene.add(boardGroup);
}

// leak spray: one Points cloud, emitters follow the live evaluation
const SPRAY_PER_LEAK = 42;
const SPRAY_MAX = 10;
let spray; let sprayData = [];
{
  const N = SPRAY_PER_LEAK * SPRAY_MAX;
  const pos = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  spray = new THREE.Points(geo, new THREE.PointsMaterial({
    map: softDotTex, color: 0xbfeee6, size: 0.13, transparent: true,
    opacity: 0.9, depthWrite: false,
  }));
  spray.frustumCulled = false;
  scene.add(spray);
  for (let i = 0; i < N; i++) sprayData.push({ life: rnd(), speed: 0.7 + rnd() * 0.7, spread: (rnd() - 0.5) * 0.7 });
}
let activeLeaks = []; // world-space {origin, dirVec}
function refreshSpray(ev) {
  activeLeaks = [];
  if (!current) return;
  const { level } = current;
  for (const flood of ev.floods.slice(0, SPRAY_MAX)) {
    const t = level.tiles[flood.tile];
    const p = cellPos(level, t.x, t.y);
    activeLeaks.push({
      origin: new THREE.Vector3(p.x, 0.55, p.z),
      dir: new THREE.Vector3(0, 0, 0),
    });
  }
  for (const leak of ev.leaks.slice(0, SPRAY_MAX - activeLeaks.length)) {
    if (leak.tile < 0) {
      const p = cellPos(level, level.spring.x, level.spring.y);
      activeLeaks.push({ origin: new THREE.Vector3(p.x - TILE * 0.62, 0.42, p.z), dir: DIR_VEC[3].clone() });
    } else {
      const t = level.tiles[leak.tile];
      const p = cellPos(level, t.x, t.y);
      const v = DIR_VEC[leak.dir];
      activeLeaks.push({
        origin: new THREE.Vector3(p.x + v.x * TILE * 0.52, 0.34, p.z + v.z * TILE * 0.52),
        dir: v.clone(),
      });
    }
  }
}
function updateSpray(dt, time) {
  const pos = spray.geometry.attributes.position;
  let idx = 0;
  for (let l = 0; l < SPRAY_MAX; l++) {
    const leak = activeLeaks[l];
    for (let k = 0; k < SPRAY_PER_LEAK; k++, idx++) {
      if (!leak) { pos.setXYZ(idx, 0, -50, 0); continue; }
      const d = sprayData[idx];
      d.life += dt * d.speed * 1.5;
      if (d.life > 1) d.life -= 1;
      const t = d.life;
      const along = t * 0.95;
      const up = Math.sin(t * Math.PI) * 0.42 - t * t * 0.35;
      const side = d.spread * t * 0.4;
      pos.setXYZ(idx,
        leak.origin.x + leak.dir.x * along - leak.dir.z * side,
        leak.origin.y + up,
        leak.origin.z + leak.dir.z * along + leak.dir.x * side);
    }
  }
  pos.needsUpdate = true;
  spray.material.opacity = settings.flashing ? 0.75 : 0.82 + Math.sin(time * 9) * 0.1;
}

// win splash burst
let burst = null;
function splashBurst() {
  if (!current) return;
  const basins = current.level.tiles.filter((t) => t.type === 'basin');
  const N = 260;
  const pos = new Float32Array(N * 3);
  const vel = [];
  for (let i = 0; i < N; i++) {
    const b = basins[i % basins.length];
    const p = cellPos(current.level, b.x, b.y);
    pos[i * 3] = p.x; pos[i * 3 + 1] = 0.62; pos[i * 3 + 2] = p.z;
    const a = rnd() * Math.PI * 2; const sp = 0.5 + rnd() * 1.5;
    vel.push([Math.cos(a) * sp, 2 + rnd() * 2.2, Math.sin(a) * sp]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    map: softDotTex, color: 0xcdf3ec, size: 0.15, transparent: true, opacity: 0.95, depthWrite: false,
  }));
  points.frustumCulled = false;
  scene.add(points);
  burst = { points, vel, life: 0 };
}

// ------------------------------------------------------------- UI helpers
let toastTimer = null;
function toast(message, ms = 3400) {
  const el = $('toast');
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), ms);
}
function systemBound(sys, level) {
  return sys.id === 'overflow' ? level.rules.overflow : level.rules[sys.id] !== null;
}
function systemChips(container, level) {
  container.innerHTML = '';
  for (const sys of P.SYSTEMS) {
    const bound = level ? systemBound(sys, level) : false;
    const chip = document.createElement('span');
    chip.className = 'system-chip' + (bound ? ' bound' : '');
    chip.dataset.sys = sys.id;
    let label;
    if (level) {
      // plaque: name the bound rule and its measure; unbound stays sealed
      const measure = sys.id === 'pressure' ? ` \u00b7 ${level.rules.pressure} stones`
        : sys.id === 'sediment' ? ` \u00b7 ${level.rules.sediment} turns` : '';
      label = bound ? sys.name + measure : 'Sealed rule';
      chip.title = bound ? sys.blurb : 'Sealed \u2014 this rule binds the deeper baths.';
    } else {
      // menu: the rules are unsealed now; say where each first binds
      const first = P.LEVELS.find((lv) => systemBound(sys, lv));
      label = `${sys.name} \u00b7 from Bath ${ROMAN[first.n - 1]}`;
      chip.className = 'system-chip bound';
      chip.title = sys.blurb;
    }
    chip.innerHTML = `<span class="seal">${bound || !level ? '&#10003;' : '?'}</span>${label}`;
    container.appendChild(chip);
  }
}
function updatePips() {
  const wrap = $('turn-pips');
  wrap.innerHTML = '';
  if (!current) return;
  const { level, state } = current;
  for (let i = 0; i < level.budget; i++) {
    const pip = document.createElement('span');
    pip.className = 'turn-pip' + (i < state.turnsUsed ? ' spent' : '');
    wrap.appendChild(pip);
  }
}
function readoutFor(index) {
  if (index === null || !current) { $('readout').classList.add('hidden'); return; }
  const t = current.level.tiles[index];
  const kind = { straight: 'straight channel', elbow: 'elbow channel', tee: 'tee channel', cross: 'cross channel', cap: 'drain cap', basin: 'bath basin' }[t.type];
  const ev = P.evaluate(current.state);
  const reached = ev.reached.has(index);
  let tag;
  if (t.type === 'basin') {
    const basin = ev.basins.find((b) => b.tile === index);
    tag = basin.status === 'filled' ? ' \u00b7 filling'
      : basin.status === 'weak' ? ' \u00b7 too weak to fill \u2014 shorten the route'
        : ' \u00b7 dry';
    if (basin.dist !== null && current.level.rules.pressure !== null) {
      tag += ` \u00b7 ${basin.dist} of ${current.level.rules.pressure} stones`;
    }
  } else if (t.fixed) {
    tag = ' \u00b7 mortared';
  } else {
    tag = ' \u00b7 turnable';
    const sed = current.level.rules.sediment;
    if (sed !== null) {
      const turns = current.state.turnCounts[index];
      if (turns >= sed) tag = ' \u00b7 silted fast and locked';
      else if (turns === sed - 1) tag += ' \u00b7 one more turn silts it fast';
      else if (turns > 0) tag += ` \u00b7 turned ${turns} of ${sed}`;
    }
  }
  if (ev.floods.some((f) => f.tile === index)) {
    tag += ' \u00b7 stray port wants a drain \u2014 it will flood';
  }
  const el = $('readout');
  el.textContent = `${t.name} — ${kind}${tag}`;
  el.classList.remove('hidden');
}
function refreshWater() {
  if (!current) return;
  const ev = P.evaluate(current.state);
  tileViews.forEach((view, i) => {
    const reached = ev.reached.has(i);
    view.waterArms.forEach((arm) => { arm.visible = reached; });
    if (view.silt) {
      // sediment crust creeps over a stone as its turns are spent
      const sed = current.level.rules.sediment;
      const turns = current.state.turnCounts[i];
      view.silt.visible = sed !== null && turns > 0;
      if (view.silt.visible) {
        const k = Math.min(1, turns / sed);
        view.silt.material.opacity = 0.25 + 0.55 * k;
        const sc = 0.45 + 0.55 * k;
        view.silt.scale.set(sc, 1, sc);
      }
    }
    if (view.basinWater) {
      const basin = ev.basins.find((b) => b.tile === i);
      const filled = basin && basin.status === 'filled';
      const weak = basin && basin.status === 'weak';
      view.basinWater.visible = reached;
      // weak flow is pale, still and low; filled is bright teal and
      // high with foam — never the same colour (M4 playtest)
      const m = view.basinWater.material;
      if (filled) {
        m.color.setHex(0x128a7a); m.emissive.setHex(0x0a4f46);
        m.emissiveIntensity = 0.72; m.opacity = 0.96;
      } else if (weak) {
        m.color.setHex(0x9db8a8); m.emissive.setHex(0x2c3a34);
        m.emissiveIntensity = 0.12; m.opacity = 0.62;
      }
      const targetY = filled ? 0.52 : 0.33;
      const fromY = view.basinWater.position.y;
      tween(0.7, (t) => { view.basinWater.position.y = fromY + (targetY - fromY) * easeOut(t); });
      if (view.foam) {
        const fromO = view.foam.material.opacity;
        const targetO = filled ? 0.85 : 0;
        tween(0.7, (t) => { view.foam.material.opacity = fromO + (targetO - fromO) * t; });
      }
      for (const sp of steamSprites) {
        if (sp.userData.basin === i) sp.userData.heat = filled ? 1 : weak ? 0.25 : 0;
      }
    }
  });
  refreshSpray(ev);
  // live pressure counter on the plaque chip: farthest reached basin
  const chip = document.querySelector('#systems .system-chip[data-sys="pressure"]');
  if (chip && current.level.rules.pressure !== null) {
    const dists = ev.basins.map((b) => b.dist).filter((d) => d !== null);
    const far = dists.length ? Math.max(...dists) : null;
    const label = far === null
      ? `Pressure \u00b7 ${current.level.rules.pressure} stones`
      : `Pressure \u00b7 far basin ${far}/${current.level.rules.pressure} stones`;
    chip.innerHTML = `<span class="seal">&#10003;</span>${label}`;
    chip.classList.toggle('over', far !== null && far > current.level.rules.pressure);
  }
  return ev;
}
function showScreen(name) {
  screen = name;
  $('menu').classList.toggle('hidden', name !== 'menu');
  $('hud').classList.toggle('hidden', !(name === 'playing' || name === 'paused' || name === 'win'));
  $('controls').classList.toggle('hidden', !(name === 'playing' || name === 'paused'));
  $('pause').classList.toggle('hidden', name !== 'paused');
  $('win').classList.toggle('hidden', name !== 'win');
  if (name === 'menu') { $('readout').classList.add('hidden'); buildMenu(); }
}

// ------------------------------------------------------------- menu
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
function buildMenu() {
  const wrap = $('bath-cards');
  wrap.innerHTML = '';
  P.LEVELS.forEach((lv) => {
    const unlocked = UNLOCK_ALL || lv.n <= save.unlocked;
    const card = document.createElement('button');
    card.className = 'bath-card';
    card.disabled = !unlocked;
    const rank = save.ranks[lv.n];
    card.innerHTML = `
      ${rank ? `<span class="card-rank">${rank}</span>` : ''}
      <div class="card-num">BATH ${ROMAN[lv.n - 1]}</div>
      <div class="card-name">${unlocked ? lv.name : 'Sealed bath'}</div>
      <div class="card-hall">${unlocked ? lv.hall : 'Keep the earlier baths first'}</div>`;
    card.addEventListener('click', () => { ensureAudio(); sfx.click(); startLevel(lv.n); });
    card.addEventListener('mouseenter', () => sfx.hover());
    wrap.appendChild(card);
  });
  systemChips($('menu-systems'), null);
  const next = P.LEVELS.find((lv) => !save.ranks[lv.n] && (UNLOCK_ALL || lv.n <= save.unlocked));
  $('continue-label').textContent = next
    ? (next.n === 1 && !save.ranks[1] ? 'Enter the baths' : `Continue — Bath ${ROMAN[next.n - 1]}`)
    : 'Survey the baths again';
  $('btn-continue').onclick = () => {
    ensureAudio(); sfx.click();
    startLevel(next ? next.n : 1);
  };
}

// ------------------------------------------------------------- game flow
function startLevel(n) {
  const level = P.LEVELS.find((lv) => lv.n === n) || P.LEVELS[0];
  current = { level, state: P.createState(level) };
  selected = null; hovered = null;
  buildBoard(level);
  applyHall(level);
  layoutCamera();
  $('plaque-title').textContent = level.name;
  $('plaque-sub').textContent = `${level.hall} · Bath ${ROMAN[level.n - 1]} · par ${level.par}`;
  $('plaque-hint').textContent = level.hint;
  systemChips($('systems'), level);
  updatePips();
  refreshWater();
  $('toast').classList.add('hidden');
  clearTimeout(toastTimer);
  readoutFor(null);
  showScreen('playing');
}
function restart() {
  if (!current) return;
  startLevel(current.level.n);
  toast('The bath is surveyed again. Every stone is back where the morning found it.', 2200);
}
let trauma = 0;
function shake(amount) {
  if (settings.flashing) amount *= 0.35;
  trauma = Math.min(1, trauma + amount * (settings.shake / 100));
}
function doTurn(x, y, dir = 1) {
  if (!current || screen !== 'playing') return { ok: false, message: 'No bath is open.' };
  ensureAudio();
  const res = P.turn(current.state, x, y, dir);
  if (!res.ok) {
    sfx.denied();
    toast(res.message);
    shake(0.12);
    return res;
  }
  sfx.grind();
  const view = tileViews[res.tile];
  const from = view.rotor.rotation.y;
  const to = from - dir * Math.PI / 2;
  tween(0.38, (t) => { view.rotor.rotation.y = from + (to - from) * easeInOut(t); },
    () => { view.rotor.rotation.y = -current.state.rots[res.tile] * Math.PI / 2; });
  selected = res.tile;
  updatePips();
  refreshWater();
  readoutFor(selected);
  if (res.silted) toast(res.message);
  return res;
}
function doSluice() {
  if (!current || screen !== 'playing') return { ok: false, message: 'No bath is open.' };
  ensureAudio();
  const res = P.openSluice(current.state);
  if (!res.ok) {
    sfx.leak();
    toast(res.message, 6500);
    shake(0.3);
    refreshWater();
    return res;
  }
  sfx.win();
  shake(0.18);
  splashBurst();
  refreshWater();
  const lv = current.level;
  const prev = save.ranks[lv.n];
  const order = { S: 3, A: 2, B: 1 };
  if (!prev || order[res.rank] > order[prev]) save.ranks[lv.n] = res.rank;
  save.unlocked = Math.max(save.unlocked, Math.min(P.LEVELS.length, lv.n + 1));
  persist();
  $('win-rank').textContent = res.rank;
  $('win-title').textContent = 'Every basin fills clean';
  $('win-detail').textContent =
    `${lv.name} is kept in ${current.state.turnsUsed} turns against par ${lv.par}. ` +
    (res.rank === 'S' ? 'Not one turn wasted — the laurel is yours.'
      : res.rank === 'A' ? 'One turn over par. The bathkeeper nods, almost smiling.'
        : 'The water runs true, if the long way round.');
  $('btn-next').style.display = lv.n < P.LEVELS.length ? '' : 'none';
  setTimeout(() => { if (current && current.state.won) showScreen('win'); }, 1050);
  toast(res.message, 2600);
  return res;
}

// ------------------------------------------------------------- input
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
function pickTile(event) {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const slabs = tileViews.map((v) => v.slab).filter(Boolean);
  const hits = raycaster.intersectObjects(slabs, false);
  if (hits.length) return hits[0].object.userData.tileIndex;
  // generous fallback: nearest tile centre within reach of the ray
  let best = null; let bestDist = 0.85;
  tileViews.forEach((view, i) => {
    const p = view.group.position.clone(); p.y = 0.25;
    const d = raycaster.ray.distanceToPoint(p);
    if (d < bestDist) { bestDist = d; best = i; }
  });
  return best;
}
renderer.domElement.addEventListener('pointermove', (event) => {
  inputMode = 'mouse';
  if (screen !== 'playing') return;
  hovered = pickTile(event);
  renderer.domElement.style.cursor = hovered !== null ? 'pointer' : 'default';
  readoutFor(hovered !== null ? hovered : selected);
});
renderer.domElement.addEventListener('pointerdown', (event) => {
  inputMode = 'mouse';
  ensureAudio();
  if (screen !== 'playing') return;
  const i = pickTile(event);
  if (i === null) return;
  const t = current.level.tiles[i];
  selected = i;
  readoutFor(i);
  const dir = (event.button === 2 || event.shiftKey) ? -1 : 1;
  doTurn(t.x, t.y, dir);
});
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

function moveSelection(dx, dy) {
  inputMode = 'keyboard';
  if (!current) return;
  const tiles = current.level.tiles;
  if (selected === null) {
    selected = tiles.findIndex((t) => !t.fixed && t.type !== 'basin');
  } else {
    const cur = tiles[selected];
    let best = null; let bestScore = Infinity;
    tiles.forEach((t, i) => {
      if (i === selected) return;
      const vx = t.x - cur.x; const vy = t.y - cur.y;
      const along = vx * dx + vy * dy;
      if (along <= 0) return;
      const score = along * 2 + Math.abs(vx * dy - vy * dx) * 3;
      if (score < bestScore) { bestScore = score; best = i; }
    });
    if (best !== null) selected = best;
  }
  readoutFor(selected);
  sfx.hover();
}
window.addEventListener('keydown', (event) => {
  if (event.repeat && event.code === 'Space') { event.preventDefault(); return; }
  ensureAudio();
  const k = event.key;
  if (k === 'm' || k === 'M') { toggleMute(); return; }
  if (screen === 'menu') {
    if (k === 'Enter') $('btn-continue').click();
    return;
  }
  if (screen === 'win') {
    if (k === 'Enter' && current.level.n < P.LEVELS.length) startLevel(current.level.n + 1);
    if (k === 'Escape') showScreen('menu');
    return;
  }
  if (k === 'p' || k === 'P' || k === 'Escape') {
    if (screen === 'playing') showScreen('paused');
    else if (screen === 'paused') showScreen('playing');
    return;
  }
  if (screen !== 'playing') return;
  if (k === 'ArrowLeft') { moveSelection(-1, 0); event.preventDefault(); }
  else if (k === 'ArrowRight') { moveSelection(1, 0); event.preventDefault(); }
  else if (k === 'ArrowUp') { moveSelection(0, -1); event.preventDefault(); }
  else if (k === 'ArrowDown') { moveSelection(0, 1); event.preventDefault(); }
  else if (k === ' ') { inputMode = 'keyboard';
    event.preventDefault();
    if (selected === null) moveSelection(1, 0);
    if (selected !== null) {
      const t = current.level.tiles[selected];
      doTurn(t.x, t.y, event.shiftKey ? -1 : 1);
    }
  } else if (k === 'Enter') doSluice();
  else if (k === 'r' || k === 'R') restart();
});

function toggleMute() {
  settings.sound = !settings.sound;
  $('set-sound').checked = settings.sound;
  if (masterGain) masterGain.gain.value = settings.sound ? settings.volume / 100 * 0.9 : 0;
  $('btn-mute').classList.toggle('muted', !settings.sound);
  persist();
  toast(settings.sound ? 'Sound on — stone, water and bronze.' : 'Sound off. The baths keep quiet.', 1800);
}

// buttons
$('btn-sluice').addEventListener('click', () => doSluice());
$('btn-restart').addEventListener('click', () => { ensureAudio(); sfx.click(); restart(); });
$('btn-pause').addEventListener('click', () => { sfx.click(); showScreen('paused'); });
$('btn-mute').addEventListener('click', () => { ensureAudio(); toggleMute(); });
$('btn-menu').addEventListener('click', () => { sfx.click(); showScreen('menu'); });
$('btn-resume').addEventListener('click', () => { sfx.click(); showScreen('playing'); });
$('btn-pause-menu').addEventListener('click', () => { sfx.click(); showScreen('menu'); });
$('btn-next').addEventListener('click', () => { sfx.click(); startLevel(Math.min(P.LEVELS.length, current.level.n + 1)); });
$('btn-replay').addEventListener('click', () => { sfx.click(); restart(); });
$('btn-win-menu').addEventListener('click', () => { sfx.click(); showScreen('menu'); });
let overlayReturn = 'menu';
$('btn-howto').addEventListener('click', () => {
  ensureAudio(); sfx.click(); overlayReturn = screen;
  $('menu').classList.add('hidden'); $('howto').classList.remove('hidden');
  $('btn-howto-close').focus();
});
$('btn-howto-close').addEventListener('click', () => {
  sfx.click(); $('howto').classList.add('hidden'); showScreen(overlayReturn);
});
$('btn-settings').addEventListener('click', () => {
  ensureAudio(); sfx.click(); overlayReturn = screen;
  $('menu').classList.add('hidden'); $('settings').classList.remove('hidden');
  $('btn-settings-close').focus();
});
$('btn-settings-close').addEventListener('click', () => {
  sfx.click(); $('settings').classList.add('hidden'); showScreen(overlayReturn);
});
$('set-sound').checked = settings.sound;
$('set-volume').value = settings.volume;
$('set-shake').value = settings.shake;
$('set-flashing').checked = settings.flashing;
$('btn-mute').classList.toggle('muted', !settings.sound);
$('set-sound').addEventListener('change', (e) => {
  settings.sound = e.target.checked; ensureAudio();
  if (masterGain) masterGain.gain.value = settings.sound ? settings.volume / 100 * 0.9 : 0;
  $('btn-mute').classList.toggle('muted', !settings.sound);
  persist();
});
$('set-volume').addEventListener('input', (e) => {
  settings.volume = Number(e.target.value);
  if (masterGain && settings.sound) masterGain.gain.value = settings.volume / 100 * 0.9;
  persist();
});
$('set-shake').addEventListener('input', (e) => { settings.shake = Number(e.target.value); persist(); });
$('set-flashing').addEventListener('change', (e) => { settings.flashing = e.target.checked; persist(); });
document.querySelectorAll('button').forEach((b) => {
  b.addEventListener('mouseenter', () => { if (audioCtx) sfx.hover(); });
});

// ------------------------------------------------------------- camera + loop
function layoutCamera() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  const bw = current ? current.level.w : 5;
  const bh = current ? current.level.h : 4;
  const boardGrow = Math.max(0, bw - 5) * 0.6 + Math.max(0, bh - 4) * 0.45;
  const dist = aspect < 0.75 ? 22.5 + Math.max(0, bw - 5) * 3.4 + Math.max(0, bh - 4) * 1.2
    : aspect < 1.2 ? 15.0 + boardGrow : 11.5 + boardGrow;
  camera.userData.basePos = new THREE.Vector3(0, dist * 0.6, dist * 0.79);
  camera.userData.lookX = aspect < 0.75 ? -0.35 : aspect < 1.2 ? 0 : -0.55;
  camera.updateProjectionMatrix();
}
layoutCamera();
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  layoutCamera();
});

const clock = new THREE.Clock();
let elapsed = 0;
function animate() {
  requestAnimationFrame(animate);
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  elapsed += dt;
  // tweens
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += Math.min(rawDt, 0.25);
    if (tw.t < 0) continue;
    const t = Math.min(1, tw.t / tw.dur);
    tw.onUpdate(t);
    if (t >= 1) { tweens.splice(i, 1); if (tw.onDone) tw.onDone(); }
  }
  // camera: gentle menu sway, trauma shake in play
  const base = camera.userData.basePos;
  const sway = screen === 'menu' ? Math.sin(elapsed * 0.16) * 1.1 : 0;
  trauma = Math.max(0, trauma - dt * 1.7);
  const sh = trauma * trauma;
  camera.position.set(
    base.x + sway + (Math.random() - 0.5) * sh * 0.35,
    base.y + (Math.random() - 0.5) * sh * 0.28,
    base.z,
  );
  camera.lookAt(camera.userData.lookX || 0, 0.25, -0.55);
  // water shimmer + brazier flicker
  MAT.water.emissiveIntensity = 0.5 + Math.sin(elapsed * 2.6) * 0.12;
  brazier.intensity = brazierBase + Math.sin(elapsed * 11) * 2.5 + Math.sin(elapsed * 23) * 1.5;
  world.traverse((o) => {
    if (o.userData.flame) {
      const s = 0.92 + Math.sin(elapsed * 13 + o.position.x) * 0.1;
      o.scale.set(0.55 * s, 0.8 * (2 - s) * 0.62 + 0.3, 1);
    }
  });
  dust.rotation.y = elapsed * 0.008;
  // steam rises and drifts
  for (const s of steamSprites) {
    const cycle = (elapsed * 0.14 + s.userData.phase) % 1;
    s.position.y = s.userData.baseY + cycle * 1.9;
    s.position.x = s.userData.x + Math.sin(elapsed * 0.7 + s.userData.phase * 6) * 0.16 + cycle * 0.35;
    const sc = 0.45 + cycle * 0.85;
    s.scale.set(sc, sc, 1);
    s.material.opacity = 0.13 * (s.userData.heat ?? 0) * Math.sin(cycle * Math.PI);
  }
  updateSpray(dt, elapsed);
  if (burst) {
    burst.life += dt;
    const pos = burst.points.geometry.attributes.position;
    for (let i = 0; i < burst.vel.length; i++) {
      const v = burst.vel[i];
      v[1] -= 5.2 * dt;
      pos.setXYZ(i, pos.getX(i) + v[0] * dt, Math.max(0.3, pos.getY(i) + v[1] * dt), pos.getZ(i) + v[2] * dt);
    }
    pos.needsUpdate = true;
    burst.points.material.opacity = Math.max(0, 0.95 - burst.life * 0.55);
    if (burst.life > 1.9) { scene.remove(burst.points); burst = null; }
  }
  // selection ring follows + pulses
  if (boardGroup) {
    const ring = boardGroup.userData.selectionRing;
    const focus = hovered !== null ? hovered : selected;
    if (focus !== null && screen === 'playing' && tileViews[focus]) {
      ring.visible = true;
      const p = tileViews[focus].group.position;
      ring.position.set(p.x, 0.44 + Math.sin(elapsed * 4) * 0.03, p.z);
      const s = 1 + Math.sin(elapsed * 4) * 0.045;
      ring.scale.set(s, s, 1);
    } else ring.visible = false;
    const cursor = boardGroup.userData.keyboardCursor;
    if (cursor) {
      const show = inputMode === 'keyboard' && selected !== null
        && screen === 'playing' && tileViews[selected];
      cursor.visible = !!show;
      if (show) {
        const p = tileViews[selected].group.position;
        cursor.position.set(p.x, 0.52 + Math.sin(elapsed * 4) * 0.035, p.z);
        const cs = 1 + Math.sin(elapsed * 4) * 0.03;
        cursor.scale.set(cs, 1, cs);
      }
    }
  }
  renderer.render(scene, camera);
}

// ------------------------------------------------------------- boot + test hook
const startParam = Number(params.get('level'));
if (startParam >= 1 && startParam <= P.LEVELS.length) {
  startLevel(startParam);
} else {
  current = { level: P.LEVELS[0], state: P.createState(P.LEVELS[0]) };
  buildBoard(P.LEVELS[0]);
  applyHall(P.LEVELS[0]);
  refreshWater();
  showScreen('menu');
}
animate();

window.__bathkeeper = {
  version: P.VERSION,
  state() {
    const ev = current ? P.evaluate(current.state) : null;
    return {
      version: P.VERSION,
      screen,
      level: current ? current.level.n : null,
      hall: current ? current.level.hall : null,
      turnsUsed: current ? current.state.turnsUsed : 0,
      budget: current ? current.level.budget : 0,
      par: current ? current.level.par : 0,
      won: current ? current.state.won : false,
      rank: current ? current.state.rank : null,
      leaks: ev ? ev.leaks.length : 0,
      floods: ev ? ev.floods.length : 0,
      rules: current ? { ...current.level.rules } : null,
      basins: ev ? ev.basins.map((b) => b.status) : [],
      rots: current ? [...current.state.rots] : [],
      selected,
      inputMode,
      basinDists: ev ? ev.basins.map((b) => b.dist) : [],
      settings: { ...settings },
    };
  },
  startLevel(n) { startLevel(n); return this.state(); },
  turn(x, y, dir = 1) { return doTurn(x, y, dir); },
  sluice() { return doSluice(); },
  select(x, y) {
    const i = current.level.tiles.findIndex((t) => t.x === x && t.y === y);
    selected = i >= 0 ? i : null;
    inputMode = 'keyboard';
    readoutFor(selected);
    return selected;
  },
};
