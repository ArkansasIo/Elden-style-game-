'use strict';
// =====================================================================
//  Cinderveil — world, rendering, audio, characters and combat
// =====================================================================
const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const turnTo = (cur, tgt, step) => cur + clamp(angDiff(tgt, cur), -step, step);
const $ = id => document.getElementById(id);
function mulberry32(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = mulberry32(90210);
const rr = (a, b) => a + (b - a) * rnd();

// ---------- shared game state ----------
let SET = Object.assign({}, SET_DEF);
try { const t = localStorage.getItem(SET_KEY); if (t) Object.assign(SET, JSON.parse(t)); } catch (e) {}
let mode = 'title';            // title | play | menu | loading
let now = 0, playTime = 0, kills = 0;
let inv = {}, eq = null, notes = [], taken = new Set(), regions = new Set(), eliteDrop = false;
let lockT = null, remnant = null, inArenaFight = false, bossDefeated = false, gateClosed = true, cine = null, hitstop = 0;

// ---------- noise / terrain ----------
function hash(x, z){ const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, z){
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, o = 5){ let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < o; i++){ s += a * vnoise(x * f, z * f); n += a; a *= .5; f *= 2.03; } return s / n; }
const pathX = z => Math.sin(z * 0.017) * 18 + Math.sin(z * 0.041 + 1) * 5;
const ARENA = { x: 0, z: -178, R: 34, h: 0 };
ARENA.x = pathX(ARENA.z);
function baseH(x, z){
  let h = (fbm(x * 0.011 + 3.1, z * 0.011 - 7.3) - 0.5) * 34 + (fbm(x * 0.06, z * 0.06, 3) - 0.5) * 3;
  h += Math.max(0, Math.hypot(x, z * 0.9) - 165) * 0.5;
  return h;
}
ARENA.h = baseH(ARENA.x, ARENA.z) * 0.5;
function H(x, z){
  let h = baseH(x, z);
  const px = pathX(z), dp = Math.abs(x - px), pf = sstep(18, 3, dp);
  if (pf > 0) h = lerp(h, baseH(px, z) * 0.5, pf * 0.85);
  const da = Math.hypot(x - ARENA.x, z - ARENA.z);
  return lerp(h, ARENA.h, sstep(52, ARENA.R + 2, da));
}
const REGIONS = [
  { id: 'reach', name: 'The Hollow Reach', z0: 240, z1: 48 },
  { id: 'road', name: 'Road of Fallen Pillars', z0: 48, z1: -58 },
  { id: 'ruins', name: 'Ashbound Ruins', z0: -58, z1: -118 },
  { id: 'gate', name: 'The Cinder Gate', z0: -118, z1: -240 },
];
const regionAt = z => REGIONS.find(r => z <= r.z0 && z > r.z1) || REGIONS[REGIONS.length - 1];

// ---------- renderer ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const FOG = new THREE.Color(0xc39465);
scene.background = FOG.clone();
scene.fog = new THREE.FogExp2(FOG, 0.0068);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 2400);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

const SUN_DIR = new V3(-0.78, 0.36, -0.3).normalize();
scene.add(new THREE.HemisphereLight(0xffe3b8, 0x4a3b2c, 0.9));
const sun = new THREE.DirectionalLight(0xffc683, 1.3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 220 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0xbfc6e0, 0.35); scene.add(fill, fill.target);

const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x3c3f5e) }, hor: { value: FOG.clone() }, low: { value: new THREE.Color(0x5a4630) }, sunDir: { value: SUN_DIR } },
  vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: 'uniform vec3 top,hor,low,sunDir; varying vec3 vW; void main(){ vec3 d = normalize(vW-cameraPosition); float y=d.y; vec3 c = mix(hor, top, smoothstep(0.02,.6,y)); c = mix(c, low, smoothstep(0.,-.25,y)); float s = max(dot(d,sunDir),0.); c += vec3(1.,.72,.38)*pow(s,6.)*.45 + vec3(1.,.92,.75)*pow(s,400.)*2.; gl_FragColor = vec4(c,1.); }'
}));
sky.renderOrder = -10;
scene.add(sky);

// The Broken Crown
const crown = new THREE.Group();
{
  const m1 = new THREE.MeshBasicMaterial({ color: 0xffe2a0, fog: false, transparent: true, opacity: 0.85 });
  const m2 = new THREE.MeshBasicMaterial({ color: 0xffc46a, fog: false, transparent: true, opacity: 0.45 });
  [[0, 1.4], [1.6, 0.9], [2.75, 1.5], [4.5, 1.2]].forEach(([s, l]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(230, 5, 6, 80, l), m1); m.rotation.z = s; crown.add(m); });
  [[0.6, 2.2], [3.4, 2.0]].forEach(([s, l]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(262, 2, 6, 90, l), m2); m.rotation.z = s; crown.add(m); });
  for (let i = 0; i < 18; i++){ const a = rr(0, TAU); const m = new THREE.Mesh(new THREE.OctahedronGeometry(rr(3, 9)), m1); m.position.set(Math.cos(a) * rr(200, 290), Math.sin(a) * rr(200, 290), rr(-20, 20)); crown.add(m); }
  crown.position.set(ARENA.x + 60, 420, ARENA.z - 900);
  crown.rotation.set(0.35, 0.15, 0.2);
  scene.add(crown);
}

// ---------- helpers ----------
function mat(color, o = {}){ return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.78, metalness: 0.15, flatShading: true }, o)); }
function mesh(geo, m, cast = true){ const me = new THREE.Mesh(geo, m); me.castShadow = cast; me.receiveShadow = true; return me; }
function box(w, h, d, m){ return mesh(new THREE.BoxGeometry(w, h, d), m); }
const STONE = mat(0x8a8175, { roughness: 0.95, metalness: 0 });
const STONE_D = mat(0x6a6259, { roughness: 0.95, metalness: 0 });

// ---------- terrain ----------
{
  const TS = 520, TN = 210;
  const tg = new THREE.PlaneGeometry(TS, TS, TN, TN); tg.rotateX(-Math.PI / 2);
  const tp = tg.attributes.position;
  for (let i = 0; i < tp.count; i++) tp.setY(i, H(tp.getX(i), tp.getZ(i)));
  tg.computeVertexNormals();
  const nm = tg.attributes.normal, col = new Float32Array(tp.count * 3);
  const c = new THREE.Color(), g1 = new THREE.Color(0.50, 0.43, 0.19), g2 = new THREE.Color(0.66, 0.53, 0.24), g3 = new THREE.Color(0.36, 0.37, 0.18);
  const rock = new THREE.Color(0.44, 0.40, 0.35), path = new THREE.Color(0.40, 0.32, 0.22), ash = new THREE.Color(0.52, 0.48, 0.43);
  for (let i = 0; i < tp.count; i++){
    const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i);
    c.copy(g1).lerp(g2, fbm(x * 0.045, z * 0.045, 3));
    c.lerp(g3, sstep(0.55, 0.75, fbm(x * 0.02 + 9, z * 0.02, 3)) * 0.8);
    c.lerp(rock, sstep(0.12, 0.3, 1 - nm.getY(i)));
    c.lerp(ash, sstep(22, 40, y) * 0.7);
    c.lerp(path, sstep(4.5, 1.5, Math.abs(x - pathX(z)) + (vnoise(x * .5, z * .5) - .5) * 2) * 0.85);
    c.lerp(ash, sstep(48, 36, Math.hypot(x - ARENA.x, z - ARENA.z)) * 0.6);
    const j = 0.94 + hash(x * 3.1, z * 1.7) * 0.12;
    col[i * 3] = c.r * j; col[i * 3 + 1] = c.g * j; col[i * 3 + 2] = c.b * j;
  }
  tg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0 }));
  terrain.receiveShadow = true;
  scene.add(terrain);
}

// ---------- props + colliders ----------
const colliders = [];
const addCol = (x, z, r, gate = false) => colliders.push({ x, z, r, gate });
const dummy = new THREE.Object3D();
const nearPathOrArena = (x, z, p, a) => Math.abs(x - pathX(z)) < p || Math.hypot(x - ARENA.x, z - ARENA.z) < a;
const SHRINES = [
  { name: 'Lantern of the Old Road', x: pathX(104) + 4.2, z: 104 },
  { name: 'Lantern of the Fallen Pillars', x: pathX(-8) - 4.5, z: -8 },
  { name: 'Lantern before the Gate', x: pathX(-132) + 4.5, z: -132 },
];
const ruinCenters = [];
{ // trees
  const N = 300;
  const trunkG = new THREE.CylinderGeometry(0.16, 0.3, 1, 6); trunkG.translate(0, 0.5, 0);
  const trunks = new THREE.InstancedMesh(trunkG, mat(0x4a3826, { metalness: 0 }), N);
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat(0xffffff, { metalness: 0, roughness: 0.9 }), N * 2);
  trunks.castShadow = crowns.castShadow = true; trunks.receiveShadow = crowns.receiveShadow = true;
  const pal = [0xd49a2e, 0xc77d22, 0xb8a33a, 0x9e8a2c, 0xe0b04a, 0x8c6a24].map(h => new THREE.Color(h));
  let ti = 0, ci = 0, tries = 0;
  while (ti < N && tries < 6000){
    tries++;
    const x = rr(-235, 235), z = rr(-235, 235);
    if (Math.hypot(x, z) > 232 || nearPathOrArena(x, z, 9, 56) || SHRINES.some(s => Math.hypot(s.x - x, s.z - z) < 10)) continue;
    const y = H(x, z), dead = rnd() < 0.12, h = dead ? rr(5, 9) : rr(4, 8);
    dummy.position.set(x, y - 0.2, z); dummy.rotation.set(rr(-.06, .06), rr(0, TAU), rr(-.06, .06)); dummy.scale.set(1 + h * .05, h, 1 + h * .05); dummy.updateMatrix();
    trunks.setMatrixAt(ti++, dummy.matrix);
    addCol(x, z, 0.55);
    if (!dead){
      const s = rr(1.7, 2.8);
      dummy.position.set(x, y + h * 0.9, z); dummy.rotation.set(rr(0, 3), rr(0, 3), 0); dummy.scale.set(s, s * rr(0.8, 1.1), s); dummy.updateMatrix();
      crowns.setMatrixAt(ci, dummy.matrix); crowns.setColorAt(ci++, pal[(rnd() * pal.length) | 0]);
      dummy.position.set(x + rr(-1, 1), y + h * 0.9 + s * 0.7, z + rr(-1, 1)); dummy.scale.multiplyScalar(0.6); dummy.updateMatrix();
      crowns.setMatrixAt(ci, dummy.matrix); crowns.setColorAt(ci++, pal[(rnd() * pal.length) | 0]);
    }
  }
  trunks.count = ti; crowns.count = ci; crowns.instanceColor.needsUpdate = true;
  scene.add(trunks, crowns);
}
{ // rocks
  const N = 110, rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat(0x7b7368, { roughness: 1, metalness: 0 }), N);
  rocks.castShadow = rocks.receiveShadow = true;
  let i = 0;
  while (i < N){
    const x = rr(-230, 230), z = rr(-230, 230);
    if (Math.hypot(x, z) > 230 || nearPathOrArena(x, z, 6, 50)) continue;
    const s = rr(0.5, 2.6);
    dummy.position.set(x, H(x, z) + s * 0.2, z); dummy.rotation.set(rr(0, 3), rr(0, 3), rr(0, 3)); dummy.scale.set(s * rr(.8, 1.4), s * rr(.5, .9), s); dummy.updateMatrix();
    rocks.setMatrixAt(i++, dummy.matrix);
    if (s > 0.9) addCol(x, z, s * 0.95);
  }
  scene.add(rocks);
}
{ // grass
  const N = 5200, g = new THREE.ConeGeometry(0.07, 0.55, 3); g.translate(0, 0.27, 0);
  const grass = new THREE.InstancedMesh(g, mat(0xffffff, { metalness: 0, roughness: 1 }), N);
  const gc = [0xc9a54a, 0xb08a35, 0x9a8a3a, 0xd8b65e].map(h => new THREE.Color(h));
  let i = 0;
  while (i < N){
    const x = rr(-200, 200), z = rr(-210, 200);
    if (Math.abs(x - pathX(z)) < 2.5 || Math.hypot(x - ARENA.x, z - ARENA.z) < 40) continue;
    const s = rr(0.7, 1.6);
    dummy.position.set(x, H(x, z) - 0.05, z); dummy.rotation.set(rr(-.3, .3), rr(0, 3), rr(-.3, .3)); dummy.scale.set(s, s * rr(.7, 1.3), s); dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix); grass.setColorAt(i++, gc[(rnd() * 4) | 0]);
  }
  grass.instanceColor.needsUpdate = true;
  scene.add(grass);
}
function pillar(x, z, h, r = 0.65){
  const y = H(x, z);
  const p = mesh(new THREE.CylinderGeometry(r * 0.9, r, h, 8), STONE); p.position.set(x, y + h / 2 - 0.2, z); scene.add(p);
  const b = box(r * 2.6, 0.5, r * 2.6, STONE_D); b.position.set(x, y + 0.1, z); scene.add(b);
  addCol(x, z, r + 0.25);
}
function wallSeg(x, z, len, h, yaw){
  const y = H(x, z);
  const w = box(len, h, 1.1, STONE); w.position.set(x, y + h / 2 - 0.3, z); w.rotation.y = yaw; scene.add(w);
  const n = Math.max(1, Math.round(len / 1.4));
  for (let i = 0; i <= n; i++){ const t = (i / n - 0.5) * len; addCol(x + Math.cos(yaw) * t, z - Math.sin(yaw) * t, 0.8); }
}
function ruin(z, side, seed){
  const cx = pathX(z) + side;
  ruinCenters.push({ x: cx, z });
  for (let i = 0; i < 5; i++){ const a = i / 5 * TAU + seed; pillar(cx + Math.cos(a) * 6.5, z + Math.sin(a) * 6.5, rnd() < 0.4 ? rr(1.2, 2.5) : rr(4.5, 7)); }
  wallSeg(cx + rr(-3, 3), z - 7.5, rr(5, 8), rr(1.4, 2.6), rr(-.3, .3));
  const f = mesh(new THREE.CylinderGeometry(0.55, 0.6, 5, 8), STONE_D); f.rotation.set(0, rr(0, 3), Math.PI / 2); f.position.set(cx + 3, H(cx + 3, z + 2) + 0.4, z + 2); scene.add(f);
}
ruin(42, 11, 0.3); ruin(-30, -12, 1.2); ruin(-72, 0, 0.8); ruin(-100, 13, 2.2);
for (let z = 90; z > -140; z -= 26){ pillar(pathX(z) + ((z % 52 === 0) ? 3.6 : -3.6), z, rr(1.2, 1.8), 0.32); }

// ---------- arena ----------
const GATE_HALF = 0.13;
{
  const floor = mesh(new THREE.CylinderGeometry(ARENA.R - 1, ARENA.R + 1, 0.6, 56), mat(0x5c5751, { roughness: 1, metalness: 0 }), false);
  floor.position.set(ARENA.x, ARENA.h - 0.2, ARENA.z); scene.add(floor);
  [10, 20].forEach(r => { const ring = mesh(new THREE.TorusGeometry(r, 0.18, 4, 64), STONE_D, false); ring.rotation.x = Math.PI / 2; ring.position.set(ARENA.x, ARENA.h + 0.1, ARENA.z); scene.add(ring); });
  const segs = 30;
  for (let i = 0; i < segs; i++){
    const am = (i + 0.5) / segs * TAU;
    if (Math.abs(angDiff(am, 0)) < GATE_HALF + 0.04) continue;
    const x = ARENA.x + Math.sin(am) * ARENA.R, z = ARENA.z + Math.cos(am) * ARENA.R;
    const len = 2 * ARENA.R * Math.sin(Math.PI / segs) + 0.4, h = rnd() < 0.3 ? rr(2.2, 3) : rr(3.5, 6.5);
    const w = box(len, h, 1.4, STONE); w.position.set(x, ARENA.h + h / 2 - 0.3, z); w.rotation.y = am + Math.PI / 2; scene.add(w);
    if (i % 3 === 0){ const ph = rr(9, 15); const p = mesh(new THREE.CylinderGeometry(0.9, 1.1, ph, 8), STONE_D); p.position.set(x, ARENA.h + ph / 2 - 0.3, z); scene.add(p); }
  }
  const n = Math.round(TAU * ARENA.R / 1.4);
  for (let i = 0; i < n; i++){ const a = i / n * TAU; addCol(ARENA.x + Math.sin(a) * (ARENA.R + 0.2), ARENA.z + Math.cos(a) * (ARENA.R + 0.2), 1.0, Math.abs(angDiff(a, 0)) < GATE_HALF); }
  [-1, 1].forEach(s => { const a = s * (GATE_HALF + 0.03); const x = ARENA.x + Math.sin(a) * ARENA.R, z = ARENA.z + Math.cos(a) * ARENA.R; const p = mesh(new THREE.CylinderGeometry(1.1, 1.3, 12, 8), STONE_D); p.position.set(x, ARENA.h + 5.7, z); scene.add(p); addCol(x, z, 1.4); });
  const lint = box(11.5, 1.4, 1.8, STONE_D); lint.position.set(ARENA.x, ARENA.h + 11.2, ARENA.z + ARENA.R - 0.2); scene.add(lint);
}
const fogMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: { t: { value: 0 }, op: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'varying vec2 vUv; uniform float t,op; void main(){ float a = sin(vUv.x*11.+t*1.3+sin(vUv.y*7.+t))*sin(vUv.y*8.-t*1.7)*.5+.5; float e = smoothstep(0.,.18,vUv.x)*smoothstep(1.,.82,vUv.x)*smoothstep(0.,.08,vUv.y)*smoothstep(1.,.55,vUv.y); gl_FragColor = vec4(vec3(1.,.82,.5)*(.35+.65*a), e*(.32+.38*a)*op); }'
});
const fogGate = new THREE.Mesh(new THREE.PlaneGeometry(9, 10), fogMat);
fogGate.position.set(ARENA.x, ARENA.h + 4.8, ARENA.z + ARENA.R);
scene.add(fogGate);

// ---------- lanterns ----------
SHRINES.forEach(s => {
  s.y = H(s.x, s.z);
  const g = new THREE.Group(); g.position.set(s.x, s.y, s.z);
  const iron = mat(0x2b2520, { metalness: 0.6, roughness: 0.5 });
  const base = mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.5, 8), STONE_D); base.position.y = 0.2; g.add(base);
  const post = mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.4, 6), iron); post.position.y = 1.4; g.add(post);
  const cage = new THREE.Group(); cage.position.y = 2.85; g.add(cage);
  for (let i = 0; i < 4; i++){ const b = box(0.05, 0.7, 0.05, iron); const a = i / 4 * TAU + Math.PI / 4; b.position.set(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3); cage.add(b); }
  const capT = mesh(new THREE.ConeGeometry(0.45, 0.35, 4), iron); capT.position.y = 0.52; capT.rotation.y = Math.PI / 4; cage.add(capT);
  s.flame = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb04a })); s.flame.visible = false; cage.add(s.flame);
  s.ember = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0x7a3a18 })); cage.add(s.ember);
  s.light = new THREE.PointLight(0xff9a3c, 0, 16, 2); s.light.position.y = 2.9; g.add(s.light);
  s.lit = false;
  scene.add(g);
  addCol(s.x, s.z, 1.1);
});

// ---------- particles ----------
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const PM = 1000, pPos = new Float32Array(PM * 3), pCol = new Float32Array(PM * 3), PD = [];
for (let i = 0; i < PM; i++){ PD.push({ life: 0, max: 1, x: 0, y: -1e4, z: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1, grav: 0, drag: 0 }); pPos[i * 3 + 1] = -1e4; }
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.26, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
points.frustumCulled = false; scene.add(points);
let pIdx = 0;
function spawnP(x, y, z, vx, vy, vz, life, col, grav = 0, drag = 0){
  const p = PD[pIdx]; pIdx = (pIdx + 1) % PM;
  p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.life = life; p.max = life; p.r = col[0]; p.g = col[1]; p.b = col[2]; p.grav = grav; p.drag = drag;
}
function burst(pos, n, spd, col, life = 0.6, grav = 9, up = 2){
  for (let i = 0; i < n; i++){ const a = rr(0, TAU), e = rr(-0.3, 1), s = spd * rr(0.4, 1); spawnP(pos.x, pos.y, pos.z, Math.cos(a) * s, e * s + up, Math.sin(a) * s, life * rr(0.6, 1.2), col, grav, 1.5); }
}
const C_SPARK = [1, 0.75, 0.35], C_BLOOD = [0.7, 0.08, 0.04], C_EMBER = [1, 0.55, 0.18], C_GOLD = [1, 0.85, 0.5], C_FIRE = [1, 0.45, 0.1];
function updateParticles(dt){
  for (let i = 0; i < PM; i++){
    const p = PD[i], j = i * 3;
    if (p.life <= 0){ pPos[j + 1] = -1e4; continue; }
    p.life -= dt;
    const dr = Math.exp(-p.drag * dt);
    p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr - p.grav * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const f = Math.max(0, p.life / p.max), fi = Math.min(1, (p.max - p.life) * 8);
    pPos[j] = p.x; pPos[j + 1] = p.y; pPos[j + 2] = p.z;
    pCol[j] = p.r * f * fi; pCol[j + 1] = p.g * f * fi; pCol[j + 2] = p.b * f * fi;
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
}
const rings = [];
function shockRing(x, z, r, col = 0xffb35c){
  const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, H(x, z) + 0.15, z); scene.add(m);
  rings.push({ m, t: 0, r });
}
function updateRings(dt){
  for (let i = rings.length - 1; i >= 0; i--){
    const g = rings[i]; g.t += dt; const u = g.t / 0.45;
    const s = 0.5 + g.r * Math.sqrt(Math.min(1, u)); g.m.scale.set(s, s, s); g.m.material.opacity = Math.max(0, 1 - u);
    if (u >= 1){ scene.remove(g.m); g.m.geometry.dispose(); g.m.material.dispose(); rings.splice(i, 1); }
  }
}

// ---------- audio ----------
let AC = null, master = null, bus = {}, noiseBuf = null, music = null;
function initAudio(){
  if (AC) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.connect(AC.destination);
    ['sfx', 'music', 'amb'].forEach(k => { bus[k] = AC.createGain(); bus[k].connect(master); });
    applyVolumes();
    noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = AC.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    const g = AC.createGain(); g.gain.value = 0.09;
    const lfo = AC.createOscillator(); lfo.frequency.value = 0.09; const lg = AC.createGain(); lg.gain.value = 0.05; lfo.connect(lg); lg.connect(g.gain); lfo.start();
    n.connect(f); f.connect(g); g.connect(bus.amb); n.start();
  } catch (e) { AC = null; }
}
function applyVolumes(){
  if (!AC) return;
  master.gain.value = SET.vMaster / 10 * 0.75;
  bus.sfx.gain.value = SET.vSfx / 10; bus.music.gain.value = SET.vMusic / 10; bus.amb.gain.value = SET.vAmb / 10;
}
function nz(dur, freq, q, gain, type = 'bandpass', to = null, delay = 0){
  if (!AC) return; const t = AC.currentTime + delay;
  const s = AC.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = rr(0.9, 1.1);
  const f = AC.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q; if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bus.sfx); s.start(t, rr(0, 1)); s.stop(t + dur + 0.05);
}
function tone(freq, dur, type, gain, to = null, delay = 0){
  if (!AC) return; const t = AC.currentTime + delay;
  const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus.sfx); o.start(t); o.stop(t + dur + 0.05);
}
const sfx = {
  swing(){ nz(0.2, 700, 0.9, 0.28, 'bandpass', 2600); },
  heavy(){ nz(0.38, 400, 0.8, 0.4, 'bandpass', 1800); },
  hit(){ nz(0.14, 900, 0.7, 0.6, 'lowpass', 200); tone(110, 0.16, 'sine', 0.45, 45); },
  clang(){ tone(1350, 0.35, 'triangle', 0.12, 1100); tone(2020, 0.25, 'sine', 0.06); nz(0.07, 3500, 2, 0.35, 'highpass'); },
  roll(){ nz(0.3, 260, 0.6, 0.3, 'lowpass', 120); },
  hurt(){ nz(0.18, 600, 1, 0.55, 'lowpass', 150); tone(150, 0.22, 'sawtooth', 0.12, 70); },
  heal(){ tone(392, 0.7, 'sine', 0.12, 587); tone(587, 0.9, 'sine', 0.08, 784, 0.1); },
  rest(){ [196, 247, 294, 392].forEach((f, i) => tone(f, 2.4, 'sine', 0.07, null, i * 0.12)); },
  death(){ tone(98, 3, 'sawtooth', 0.12, 49); tone(147, 3, 'sine', 0.12, 73); nz(1.2, 200, 0.5, 0.3, 'lowpass', 60); },
  boom(){ nz(0.7, 220, 0.5, 0.9, 'lowpass', 40); tone(60, 0.8, 'sine', 0.7, 28); },
  kill(){ tone(660, 0.5, 'sine', 0.06, 990); },
  growl(){ tone(85, 0.5, 'sawtooth', 0.1, 60); nz(0.4, 300, 2, 0.15, 'bandpass'); },
  victory(){ [261.6, 329.6, 392, 523.3].forEach((f, i) => tone(f, 3.5, 'triangle', 0.07, null, i * 0.18)); },
  pickup(){ tone(880, 0.25, 'sine', 0.07, 1175); tone(1318, 0.35, 'sine', 0.04, null, 0.08); },
  fire(){ nz(0.6, 900, 0.4, 0.4, 'lowpass', 200); },
  mMove(){ tone(1400, 0.05, 'sine', 0.025); },
  mSel(){ tone(660, 0.14, 'triangle', 0.06); tone(990, 0.22, 'sine', 0.04, null, 0.04); },
  mBack(){ tone(560, 0.12, 'sine', 0.05, 380); },
  mErr(){ tone(170, 0.14, 'square', 0.03); },
  mOpen(){ nz(0.35, 1400, 0.6, 0.08, 'bandpass', 400); tone(523, 0.3, 'sine', 0.04, null, 0.05); },
};
function startMusic(){
  if (!AC || music) return;
  const g = AC.createGain(); g.gain.value = 0.0001; g.connect(bus.music);
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.connect(g);
  const oscs = [73.4, 110, 146.8, 174.6, 87.3].map((fr, i) => { const o = AC.createOscillator(); o.type = i < 3 ? 'sawtooth' : 'triangle'; o.frequency.value = fr; o.detune.value = rr(-8, 8); const og = AC.createGain(); og.gain.value = i < 3 ? 0.07 : 0.05; o.connect(og); og.connect(f); o.start(); return o; });
  const lfo = AC.createOscillator(); lfo.frequency.value = 0.25; const lg = AC.createGain(); lg.gain.value = 350; lfo.connect(lg); lg.connect(f.frequency); lfo.start(); oscs.push(lfo);
  g.gain.exponentialRampToValueAtTime(0.5, AC.currentTime + 3);
  music = { g, oscs };
}
function stopMusic(){
  if (!music) return; const m = music; music = null;
  m.g.gain.cancelScheduledValues(AC.currentTime); m.g.gain.setValueAtTime(Math.max(0.0001, m.g.gain.value), AC.currentTime); m.g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 2.5);
  setTimeout(() => m.oscs.forEach(o => { try { o.stop(); } catch (e) {} }), 2800);
}

// ---------- rigs ----------
function basePose(){ return { aRx: 0.12, aRy: 0, aRz: -0.08, aLx: -0.35, aLy: 0, aLz: 0.1, lL: 0, lR: 0, kL: 0, kR: 0, torY: 0, torX: 0, bodyX: 0, bodyZ: 0, bodyY: 0.95, hR: -0.75, cape: 0.12, head: 0 }; }
const DARK = mat(0x16120f, { metalness: 0.2 });
function buildWeapon(spec, trim, wMat){
  const g = new THREE.Group();
  g.add(box(0.045, 0.2, 0.045, DARK));
  if (spec.kind === 'hammer'){
    const L = spec.len || 1.7, hs = spec.head || 1;
    const sh = box(0.07, L, 0.07, DARK); sh.position.y = -L * 0.42; g.add(sh);
    const hd = box(0.55 * hs, 0.36 * hs, 0.36 * hs, wMat); hd.position.y = -L * 0.91; g.add(hd);
    const sp = mesh(new THREE.ConeGeometry(0.12 * hs, 0.4 * hs, 4), wMat); sp.position.y = -L * 0.91 - 0.35 * hs; sp.rotation.x = Math.PI; g.add(sp);
  } else if (spec.kind === 'axe'){
    const sh = box(0.05, 0.9, 0.05, DARK); sh.position.y = -0.35; g.add(sh);
    const hd = box(0.05, 0.3, 0.34, wMat); hd.position.set(0, -0.72, 0.16); g.add(hd);
  } else {
    const guard = box(spec.wide ? 0.32 : 0.24, 0.045, 0.06, trim); guard.position.y = -0.11; g.add(guard);
    const len = spec.len || 1.0, w = spec.wide ? 0.12 : 0.075;
    const blade = box(w, len, 0.024, wMat); blade.position.y = -0.13 - len / 2; g.add(blade);
    const tip = mesh(new THREE.ConeGeometry(w * 0.7, 0.16, 4), wMat); tip.position.y = -0.13 - len - 0.08; tip.rotation.x = Math.PI; g.add(tip);
  }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}
function buildShield(spec, trim){
  const g = new THREE.Group();
  const m = mat(spec.col || 0x5a4a32, { metalness: 0.3 });
  if (spec.round){
    const s = mesh(new THREE.CylinderGeometry(spec.r, spec.r, 0.05, 14), m); s.rotation.x = Math.PI / 2; s.position.set(0.02, 0.15, 0.12); g.add(s);
  } else {
    const s = box(spec.w, spec.h, 0.06, m); s.position.set(0.02, 0.2 - (spec.h - 0.62) * 0.3, 0.12); g.add(s);
    const rim = box(spec.w + 0.04, 0.05, 0.08, trim); rim.position.set(0.02, s.position.y + spec.h / 2 - 0.02, 0.12); g.add(rim);
  }
  const b = mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.06, 8), trim); b.rotation.x = Math.PI / 2; b.position.set(0.02, 0.18, 0.16); g.add(b);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function buildHumanoid(o){
  const root = new THREE.Group();
  const body = new THREE.Group(); body.position.y = 0.95; root.add(body);
  const am = () => mat(o.armor, { metalness: 0.55, roughness: 0.42 });
  const M = { head: am(), chest: am(), arms: am(), legs: am(), cloth: mat(o.cloth, { metalness: 0, side: THREE.DoubleSide }) };
  const T = mat(o.trim, { metalness: 0.75, roughness: 0.35 });
  const Cl = M.cloth;
  body.add(box(0.42, 0.22, 0.27, Cl));
  const tab = box(0.34, 0.55, 0.04, Cl); tab.position.set(0, -0.28, 0.15); body.add(tab);
  const tabB = box(0.4, 0.6, 0.04, Cl); tabB.position.set(0, -0.3, -0.15); body.add(tabB);
  const torso = new THREE.Group(); torso.position.y = 0.1; body.add(torso);
  const chest = box(0.52, 0.58, 0.32, M.chest); chest.position.y = 0.32; torso.add(chest);
  const plate = box(0.36, 0.3, 0.06, T); plate.position.set(0, 0.42, 0.17); torso.add(plate);
  const belt = box(0.55, 0.08, 0.35, T); belt.position.y = 0.04; torso.add(belt);
  [-1, 1].forEach(s => { const pd = box(0.24, 0.14, 0.32, M.chest); pd.position.set(s * 0.33, 0.62, 0); pd.rotation.z = s * -0.25; torso.add(pd); });
  const head = new THREE.Group(); head.position.y = 0.78; torso.add(head);
  if (o.helm === 'hood'){
    head.add(mesh(new THREE.SphereGeometry(0.15, 8, 6), mat(0x2a221b)));
    const hood = mesh(new THREE.ConeGeometry(0.22, 0.5, 6, 1, true), Cl); hood.position.y = 0.1; head.add(hood);
  } else {
    head.add(box(0.27, 0.32, 0.29, M.head));
    const brow = box(0.29, 0.05, 0.31, T); brow.position.y = 0.04; head.add(brow);
    if (o.helm === 'crown'){
      for (let i = 0; i < 7; i++){ const a = i / 7 * TAU; const sp = mesh(new THREE.ConeGeometry(0.035, 0.32, 4), T); sp.position.set(Math.sin(a) * 0.14, 0.27, Math.cos(a) * 0.14); sp.rotation.set(Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3); head.add(sp); }
    } else { const crest = box(0.04, 0.12, 0.3, T); crest.position.y = 0.2; head.add(crest); }
  }
  const eyeMat = new THREE.MeshBasicMaterial({ color: o.eye || 0x0a0806 });
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.02), eyeMat); visor.position.set(0, 0.01, o.helm === 'hood' ? 0.14 : 0.15); head.add(visor);
  const capeG = new THREE.Group(); capeG.position.set(0, 0.66, -0.18); torso.add(capeG);
  const cl = o.capeLen || 1.15;
  const capeM = mesh(new THREE.PlaneGeometry(0.5, cl, 1, 3), Cl); capeM.position.y = -cl / 2; capeG.add(capeM);
  function arm(side){
    const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.position.set(side * 0.34, 0.55, 0); torso.add(g);
    const up = box(0.14, 0.36, 0.15, M.arms); up.position.y = -0.17; g.add(up);
    const fo = box(0.13, 0.32, 0.14, DARK); fo.position.y = -0.47; g.add(fo);
    const gl = box(0.15, 0.08, 0.16, T); gl.position.y = -0.36; g.add(gl);
    const hand = new THREE.Group(); hand.position.y = -0.64; g.add(hand);
    return { g, hand };
  }
  const R = arm(-1), L = arm(1);
  function leg(side){
    const g = new THREE.Group(); g.position.set(side * 0.13, -0.08, 0); body.add(g);
    const th = box(0.17, 0.44, 0.19, Cl); th.position.y = -0.22; g.add(th);
    const knee = new THREE.Group(); knee.position.y = -0.44; g.add(knee);
    const sh = box(0.16, 0.42, 0.18, M.legs); sh.position.y = -0.2; knee.add(sh);
    const ft = box(0.17, 0.09, 0.28, DARK); ft.position.set(0, -0.4, 0.05); knee.add(ft);
    return { g, knee };
  }
  const LL = leg(1), LR = leg(-1);
  const wMat = mat(o.metal || 0xb9b6ae, { metalness: 0.85, roughness: 0.28, emissive: 0x000000 });
  const wGrp = buildWeapon(o.weaponSpec || { kind: 'sword', len: 1 }, T, wMat); R.hand.add(wGrp);
  let shieldGrp = null;
  if (o.shieldSpec){ shieldGrp = buildShield(o.shieldSpec, T); L.hand.add(shieldGrp); }
  root.scale.setScalar(o.scale || 1);
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { type: 'human', root, body, torso, head, armR: R.g, armL: L.g, handR: R.hand, handL: L.hand, legL: LL.g, legR: LR.g, kneeL: LL.knee, kneeR: LR.knee, cape: capeG, wMat, wGrp, shieldGrp, trim: T, mats: M, eyeMat, cur: basePose(), twoHand: !!o.twoHand };
}
function applyRig(r, T, k){
  const c = r.cur;
  for (const key in T) c[key] += (T[key] - c[key]) * k;
  r.armR.rotation.set(c.aRx, c.aRy, c.aRz);
  r.armL.rotation.set(c.aLx, c.aLy, c.aLz);
  r.legL.rotation.x = c.lL; r.legR.rotation.x = c.lR;
  r.kneeL.rotation.x = c.kL; r.kneeR.rotation.x = c.kR;
  r.torso.rotation.set(c.torX, c.torY, 0);
  r.body.rotation.set(c.bodyX, 0, c.bodyZ); r.body.position.y = c.bodyY;
  r.handR.rotation.x = c.hR; r.cape.rotation.x = c.cape; r.head.rotation.x = c.head;
}
function walkPose(T, ph, amt, run){
  const s = Math.sin(ph), sw = (run ? 0.95 : 0.65) * amt;
  T.lL = s * sw; T.lR = -s * sw;
  T.kL = Math.max(0, -Math.cos(ph)) * 0.9 * amt; T.kR = Math.max(0, Math.cos(ph)) * 0.9 * amt;
  T.aRx += -s * 0.45 * amt; T.aLx += s * 0.35 * amt;
  T.bodyY = 0.95 - Math.abs(Math.cos(ph)) * 0.05 * amt;
  T.bodyX += run ? 0.22 * amt : 0.06 * amt;
  T.cape += amt * (run ? 0.7 : 0.35);
}
function attackPose(T, name, phase, u, twoHand){
  switch (name){
    case 'slashR':
      if (phase === 0){ T.aRx = -1.5; T.aRy = -1.55; T.torY = -0.65; T.hR = -0.3; }
      else if (phase === 1){ T.aRx = -1.5; T.aRy = lerp(-1.55, 1.45, u); T.torY = lerp(-0.65, 0.65, u); T.hR = -0.3; }
      else { T.aRx = -1.1; T.aRy = 1.2; T.torY = 0.45; T.hR = -0.4; }
      T.lL = 0.35; T.lR = -0.25; T.kR = 0.25; break;
    case 'slashL':
      if (phase === 0){ T.aRx = -1.45; T.aRy = 1.35; T.torY = 0.6; T.hR = -0.3; }
      else if (phase === 1){ T.aRx = -1.45; T.aRy = lerp(1.35, -1.5, u); T.torY = lerp(0.6, -0.65, u); T.hR = -0.3; }
      else { T.aRx = -1.1; T.aRy = -1.2; T.torY = -0.4; T.hR = -0.4; }
      T.lL = -0.25; T.lR = 0.35; T.kL = 0.25; break;
    case 'thrust':
      if (phase === 0){ T.aRx = -1.05; T.aRy = -0.35; T.torY = -0.6; T.bodyX = -0.08; T.hR = -0.55; }
      else if (phase === 1){ T.aRx = -1.62; T.aRy = 0.05; T.torY = 0.35; T.bodyX = 0.28; T.hR = -0.05; }
      else { T.aRx = -1.4; T.aRy = 0; T.torY = 0.2; T.bodyX = 0.15; T.hR = -0.2; }
      T.lL = 0.55; T.lR = -0.45; T.kR = 0.4; break;
    case 'overhead':
      if (phase === 0){ T.aRx = -2.95; T.aRy = 0.1; T.bodyX = -0.18; T.hR = -0.6; T.torY = -0.15; }
      else if (phase === 1){ T.aRx = lerp(-2.95, -0.75, u); T.bodyX = lerp(-0.18, 0.42, u); T.hR = lerp(-0.6, -0.1, u); }
      else { T.aRx = -0.8; T.bodyX = 0.35; T.hR = -0.1; }
      T.lL = 0.45; T.lR = -0.35; T.kR = 0.35; break;
    case 'sweep':
      if (phase === 0){ T.aRx = -1.3; T.aRy = -1.9; T.torY = -0.9; T.bodyX = 0.05; T.hR = -0.9; }
      else if (phase === 1){ T.aRx = -1.35; T.aRy = lerp(-1.9, 1.7, u); T.torY = lerp(-0.9, 0.9, u); T.hR = -0.8; }
      else { T.aRx = -1.1; T.aRy = 1.6; T.torY = 0.7; T.hR = -0.8; }
      T.lL = 0.4; T.lR = -0.4; T.kR = 0.3; T.kL = 0.2; T.bodyY = 0.85; break;
    case 'nova':
      if (phase === 0){ T.aRx = -3.0; T.aLx = -3.0; T.aRy = 0; T.aLy = 0; T.bodyX = -0.25; T.head = -0.4; T.hR = -0.3; }
      else { T.aRx = -0.4; T.aLx = -0.4; T.bodyX = 0.5; T.bodyY = 0.7; T.kL = 0.6; T.kR = 0.6; T.lL = 0.5; T.lR = 0.5; T.hR = -1.2; }
      break;
    case 'throw':
      if (phase === 0){ T.aRx = -2.8; T.aRy = -0.4; T.torY = -0.4; T.bodyX = -0.1; }
      else { T.aRx = -1.2; T.aRy = 0.2; T.torY = 0.4; T.bodyX = 0.2; }
      T.lL = 0.4; T.lR = -0.3; break;
  }
  if (twoHand && name !== 'nova'){ T.aLx = T.aRx + 0.05; T.aLy = T.aRy + (T.aRy < 0 ? 0.5 : 0.2); T.aLz = -0.3; }
}
function buildHound(){
  const root = new THREE.Group();
  const fur = mat(0x2c2722, { metalness: 0 }), fur2 = mat(0x3d342c, { metalness: 0 }), bone = mat(0xbdb29a, { metalness: 0 });
  const body = new THREE.Group(); body.position.y = 0.72; root.add(body);
  const t1 = box(0.5, 0.48, 0.8, fur); t1.position.z = 0.25; body.add(t1);
  const t2 = box(0.42, 0.4, 0.7, fur2); t2.position.z = -0.4; body.add(t2);
  for (let i = 0; i < 4; i++){ const s = box(0.06, 0.16, 0.12, bone); s.position.set(0, 0.3, 0.5 - i * 0.28); s.rotation.x = -0.4; body.add(s); }
  const head = new THREE.Group(); head.position.set(0, 0.18, 0.72); body.add(head);
  head.add(box(0.34, 0.3, 0.38, fur2));
  const jaw = new THREE.Group(); jaw.position.set(0, -0.08, 0.15); head.add(jaw);
  const sn = box(0.22, 0.12, 0.38, bone); sn.position.set(0, 0.06, 0.2); head.add(sn);
  const lj = box(0.2, 0.07, 0.34, fur); lj.position.set(0, -0.02, 0.17); jaw.add(lj);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff5a2a });
  [-1, 1].forEach(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), eyeMat); e.position.set(s * 0.1, 0.06, 0.19); head.add(e); const ear = mesh(new THREE.ConeGeometry(0.06, 0.18, 4), fur); ear.position.set(s * 0.12, 0.2, -0.06); head.add(ear); });
  const legs = [];
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => { const g = new THREE.Group(); g.position.set(sx * 0.2, -0.12, sz * 0.48); body.add(g); const l = box(0.12, 0.62, 0.14, fur); l.position.y = -0.3; g.add(l); legs.push(g); });
  const tail = new THREE.Group(); tail.position.set(0, 0.1, -0.75); body.add(tail);
  const tl = box(0.08, 0.08, 0.55, fur2); tl.position.z = -0.26; tail.add(tl);
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { type: 'hound', root, body, head, jaw, legs, tail, eyeMat, cur: { bodyX: 0, bodyY: 0.72, head: 0, jaw: 0 } };
}

// ---------- player ----------
const P = {
  pos: new V3(), yaw: Math.PI, state: 'move', t: 0, hp: 300, maxHp: 300, st: 100, maxSt: 100, stDelay: 0,
  flasks: 4, maxFlasks: 4, embers: 0, vig: 10, end: 10, str: 10, alive: true, iframe: false, blocking: false,
  kb: new V3(), atk: null, combo: 0, hitSet: new Set(), rollYaw: 0, radius: 0.42, walkPh: 0, moveAmt: 0, useDone: false, useItem: null,
  lastShrine: 0, invuln: 0, grease: 0, qi: 0, swung: false, stats: null,
};
const prig = buildHumanoid({ armor: 0x8b8e93, cloth: 0x2c3442, trim: 0xb08c4a, weaponSpec: ITEMS.longsword.model, shieldSpec: ITEMS.heater.model, helm: 'knight' });
scene.add(prig.root);
const pLevel = (s = P) => s.vig + s.end + s.str - 29;
const lvCost = lv => Math.round(140 * Math.pow(1.13, lv - 1));
const ROLLS = {
  Light: { dur: 0.55, spd: 11, i0: 0.03, i1: 0.42 },
  Medium: { dur: 0.62, spd: 10.5, i0: 0.03, i1: 0.4 },
  Heavy: { dur: 0.8, spd: 7.5, i0: 0.06, i1: 0.32 },
  Overloaded: null,
};
const PATK = [
  { wind: 0.15, act: 0.14, rec: 0.34, mul: 1, poise: 22, st: 17, range: 2.7, arc: 2.3, lunge: 4.5, pose: 'slashR' },
  { wind: 0.13, act: 0.14, rec: 0.34, mul: 1.06, poise: 22, st: 17, range: 2.7, arc: 2.3, lunge: 4.5, pose: 'slashL' },
  { wind: 0.2, act: 0.15, rec: 0.48, mul: 1.45, poise: 36, st: 22, range: 3.0, arc: 1.3, lunge: 7, pose: 'thrust' },
];
const PHEAVY = { wind: 0.52, act: 0.16, rec: 0.55, mul: 2.2, poise: 75, st: 34, range: 3.0, arc: 1.6, lunge: 5, pose: 'overhead', heavy: true };

// Pure stat calculation, used both for the live character and for menu previews.
function computeStats(a, e){
  const w = ITEMS[e.rh] || ITEMS.longsword, sh = e.lh ? ITEMS[e.lh] : null;
  const tal = id => e.tal.includes(id);
  const pieces = ['head', 'chest', 'arms', 'legs'].map(s => e[s] && ITEMS[e[s]]).filter(Boolean);
  const load = [w, sh, ...pieces, ...e.tal.map(t => t && ITEMS[t])].filter(Boolean).reduce((s, it) => s + (it.weight || 0), 0);
  const maxLoad = 45 + (a.end - 10) * 2.5, loadR = load / maxLoad;
  const abs = Math.min(0.6, pieces.reduce((s, it) => s + it.abs, 0));
  return {
    maxHp: Math.round((300 + (a.vig - 10) * 42) * (tal('locket') ? 1.1 : 1)),
    maxSt: 95 + (a.end - 10) * 8,
    maxLoad, load, loadR,
    rollType: loadR < 0.3 ? 'Light' : loadR < 0.7 ? 'Medium' : loadR <= 1 ? 'Heavy' : 'Overloaded',
    abs, absPct: Math.round(abs * 100),
    poise: pieces.reduce((s, it) => s + it.poise, 0),
    atkPower: Math.round(w.dmg * (1 + (a.str - 10) * 0.075) * (tal('seal') ? 1.12 : 1)),
    guard: sh ? sh.guard : 0.4, guardPct: Math.round((sh ? sh.guard : 0.4) * 100), stab: sh ? sh.stab : 0.6,
    stRegen: 52 * (tal('charm') ? 1.25 : 1),
    flaskHeal: 0.48 * (tal('heart') ? 1.3 : 1),
    weapon: w,
  };
}
function recalcStats(){
  const s = computeStats(P, eq);
  P.stats = s; P.maxHp = s.maxHp; P.maxSt = s.maxSt;
  P.hp = Math.min(P.hp, P.maxHp); P.st = Math.min(P.st, P.maxSt);
  const w = s.weapon;
  const sc = a => Object.assign({}, a, { wind: a.wind / w.spd, act: a.act / Math.sqrt(w.spd), rec: a.rec / w.spd, range: a.range + w.range, st: a.st * w.st, poise: a.poise * w.poise, lunge: a.lunge * (w.spd < 0.85 ? 0.8 : 1) });
  P.atks = PATK.map(sc); P.heavyAtk = sc(PHEAVY);
}
function refreshPlayerLook(){
  const w = ITEMS[eq.rh] || ITEMS.longsword;
  prig.handR.remove(prig.wGrp);
  prig.wGrp = buildWeapon(w.model, prig.trim, prig.wMat); prig.handR.add(prig.wGrp);
  prig.wMat.color.setHex(w.cat === 'weapon' && w.id === 'hammer' ? 0xc9c0a8 : 0xb9b6ae);
  if (prig.shieldGrp){ prig.handL.remove(prig.shieldGrp); prig.shieldGrp = null; }
  if (eq.lh){ prig.shieldGrp = buildShield(ITEMS[eq.lh].model, prig.trim); prig.handL.add(prig.shieldGrp); }
  ['head', 'chest', 'arms', 'legs'].forEach(s => prig.mats[s].color.setHex(eq[s] ? ITEMS[eq[s]].col : 0x3d3630));
  prig.mats.cloth.color.setHex(eq.chest && ITEMS[eq.chest].cloth ? ITEMS[eq.chest].cloth : 0x3a3228);
}
Object.keys(ITEMS).forEach(k => ITEMS[k].id = k);
const count = id => id === 'flask' ? P.flasks : (inv[id] || 0);

// ---------- enemies ----------
const ATK = {
  husk1: { wind: 0.6, act: 0.18, rec: 0.65, dmg: 52, range: 2.4, arc: 1.9, lunge: 3.5, pose: 'slashR' },
  husk2: { wind: 0.85, act: 0.18, rec: 0.8, dmg: 68, range: 2.5, arc: 1.0, lunge: 2.5, pose: 'overhead' },
  husk3: { wind: 0.45, act: 0.18, rec: 0.6, dmg: 48, range: 2.3, arc: 1.9, lunge: 3, pose: 'slashL' },
  el1: { wind: 0.5, act: 0.17, rec: 0.35, dmg: 82, range: 3.0, arc: 2.0, lunge: 4, pose: 'slashR', next: 'el2', chain: 0.75 },
  el2: { wind: 0.3, act: 0.17, rec: 0.7, dmg: 82, range: 3.0, arc: 2.0, lunge: 4, pose: 'slashL' },
  el3: { wind: 0.7, act: 0.25, rec: 0.8, dmg: 95, range: 3.4, arc: 1.0, lunge: 11, pose: 'thrust' },
  el4: { wind: 1.05, act: 0.2, rec: 0.9, dmg: 125, range: 3.1, arc: 1.0, lunge: 3, pose: 'overhead', aoe: { r: 2.6, dist: 2.6, dmg: 50 } },
  bite: { wind: 0.4, act: 0.15, rec: 0.55, dmg: 34, range: 2.0, arc: 1.2, lunge: 8, pose: 'bite' },
  pounce: { wind: 0.65, act: 0.3, rec: 0.75, dmg: 48, range: 2.2, arc: 1.2, lunge: 13, pose: 'bite' },
  bSweep: { wind: 1.0, act: 0.26, rec: 0.8, dmg: 118, range: 6.8, arc: 2.7, lunge: 4, pose: 'sweep', next: 'bSlam', chain: 0 },
  bSlam: { wind: 1.25, act: 0.2, rec: 1.1, dmg: 150, range: 5.6, arc: 0.9, lunge: 3, pose: 'overhead', aoe: { r: 4.8, dist: 5.2, dmg: 90 } },
  bLunge: { wind: 0.85, act: 0.38, rec: 0.95, dmg: 110, range: 5.2, arc: 1.2, lunge: 24, pose: 'thrust' },
  bNova: { wind: 1.7, act: 0.2, rec: 1.25, dmg: 0, range: 0, arc: 0, lunge: 0, pose: 'nova', aoe: { r: 8.5, dist: 0, dmg: 145 } },
  bQuick: { wind: 0.55, act: 0.22, rec: 0.6, dmg: 95, range: 6.4, arc: 2.4, lunge: 6, pose: 'slashL' },
};
const EDEF = {
  husk: { name: 'Husk', hp: 135, poise: 38, speed: 2.6, run: 4.4, turn: 5, aggro: 16, leash: 46, engage: 2.3, embers: 70, radius: 0.45, atks: ['husk1', 'husk2', 'husk3'], cd: [0.8, 2.2], drops: [['moss', 0.14], ['shard', 0.08], ['pot', 0.06]] },
  elite: { name: 'Ashbound Captain', hp: 620, poise: 120, speed: 2.8, run: 5.2, turn: 6, aggro: 18, leash: 40, engage: 2.9, embers: 620, radius: 0.55, atks: ['el1', 'el3', 'el4'], cd: [0.5, 1.6] },
  hound: { name: 'Gloamhound', hp: 75, poise: 20, speed: 4, run: 7.6, turn: 8, aggro: 20, leash: 55, engage: 2.0, embers: 45, radius: 0.5, atks: ['bite', 'bite', 'pounce'], cd: [0.4, 1.4], drops: [['moss', 0.12]] },
  boss: { name: 'Vaelith, Warden of the Cinder Gate', hp: 3000, poise: 320, speed: 3.0, run: 5.0, turn: 3.2, aggro: 99, leash: 999, engage: 6.0, embers: 6000, radius: 1.15, atks: [], cd: [0.5, 1.5] },
};
const enemies = [];
class Enemy {
  constructor(type, x, z, yaw = rr(0, TAU)){
    this.type = type; this.def = EDEF[type]; this.home = new V3(x, 0, z); this.homeYaw = yaw;
    this.isBoss = type === 'boss';
    if (type === 'hound') this.rig = buildHound();
    else if (type === 'elite') this.rig = buildHumanoid({ armor: 0x3b3e44, cloth: 0x5a1c16, trim: 0x8f6f3a, weaponSpec: { kind: 'sword', len: 1.35, wide: true }, shieldSpec: ITEMS.kite.model, helm: 'knight', eye: 0xff7a2a, scale: 1.28, metal: 0x8e8a82 });
    else if (type === 'boss') this.rig = buildHumanoid({ armor: 0xd8d0bb, cloth: 0x6e1d18, trim: 0xd2a948, weaponSpec: { kind: 'hammer', len: 1.7, head: 1 }, twoHand: true, helm: 'crown', eye: 0xffd27a, scale: 2.45, metal: 0xc9c0a8, capeLen: 1.4 });
    else this.rig = buildHumanoid({ armor: 0x5e4d3c, cloth: 0x3a2c21, trim: 0x6d5536, weaponSpec: rnd() < 0.5 ? { kind: 'sword', len: 0.85 } : { kind: 'axe' }, helm: 'hood', eye: 0xffa040, metal: 0x7d6e5c });
    this.mesh = this.rig.root; scene.add(this.mesh);
    this.radius = this.def.radius; this.maxHp = this.def.hp;
    enemies.push(this);
    this.reset();
  }
  reset(){
    this.pos = this.home.clone(); this.pos.y = H(this.pos.x, this.pos.z); this.yaw = this.homeYaw;
    this.hp = this.maxHp; this.poise = this.def.poise; this.dead = false; this.deadT = 0; this.state = this.isBoss ? 'dormant' : 'idle'; this.t = 0;
    this.cd = 0; this.atk = null; this.hitDone = false; this.aoeDone = false; this.walkPh = rr(0, 6); this.moveAmt = 0;
    this.lastHit = -99; this.dmgShow = 0; this.dmgT = -99; this.strafe = rnd() < 0.5 ? -1 : 1; this.atkSpeed = 1;
    this.phase2 = false; this.novaCd = 0; this.kb = new V3(); this.burn = 0;
    this.mesh.visible = true; this.mesh.position.copy(this.pos); this.mesh.rotation.y = this.yaw;
    this.rig.cur = this.rig.type === 'human' ? basePose() : { bodyX: 0, bodyY: 0.72, head: 0, jaw: 0 };
    if (this.rig.type === 'hound'){ this.rig.body.rotation.z = 0; }
    if (this.rig.wMat) this.rig.wMat.emissive.setHex(0x000000);
    if (this.isBoss) this.rig.eyeMat.color.setHex(0xffd27a);
  }
  setState(s){ this.state = s; this.t = 0; }
  startAttack(key){
    this.atk = ATK[key]; this.setState('attack'); this.hitDone = false; this.aoeDone = false;
    if (key === 'bNova') this.novaCd = 9;
    if (this.type === 'hound' && rnd() < 0.5) sfx.growl();
  }
  pickAttack(dist){
    if (this.isBoss){
      if (this.phase2 && this.novaCd <= 0 && dist < 8 && rnd() < 0.45) return 'bNova';
      if (dist > 8) return 'bLunge';
      const pool = dist < 5.5 ? ['bSweep', 'bSlam', 'bQuick'] : ['bSweep', 'bQuick', 'bLunge'];
      return pool[(rnd() * pool.length) | 0];
    }
    const a = this.def.atks; return a[(rnd() * a.length) | 0];
  }
  takeHit(dmg, poiseDmg, heavy, fire){
    if (this.dead) return;
    dmg = Math.round(dmg * rr(0.95, 1.05));
    this.hp -= dmg; this.poise -= poiseDmg; this.lastHit = now;
    if (now - this.dmgT > 1.4) this.dmgShow = 0;
    this.dmgShow += dmg; this.dmgT = now;
    if (this.state === 'idle' || this.state === 'return') this.setState('chase');
    const chest = this.pos.clone(); chest.y += (this.isBoss ? 3.2 : 1.3) * (this.type === 'hound' ? 0.6 : 1);
    burst(chest, heavy ? 26 : 16, 5, C_BLOOD, 0.6, 12, 1);
    burst(chest, 8, 7, fire ? C_FIRE : C_SPARK, fire ? 0.6 : 0.3, fire ? -2 : 4, 0.5);
    if (this.hp <= 0){ this.die(); return; }
    if (this.poise <= 0){
      this.poise = this.def.poise; this.setState('stagger'); this.stagDur = this.isBoss ? 1.6 : 1.0; this.atk = null;
      if (this.rig.wMat) this.rig.wMat.emissive.setHex(0);
      if (this.isBoss) showToast('The Warden staggers', 1.2);
    } else if (!this.isBoss && this.state !== 'attack' && this.def.poise < 100){ this.setState('stagger'); this.stagDur = 0.32; }
    if (this.isBoss && !this.phase2 && this.hp < this.maxHp * 0.5){
      this.phase2 = true; this.setState('roar'); this.atk = null; this.atkSpeed = 1.18;
      this.rig.eyeMat.color.setHex(0xff7a2a);
      showToast('The Warden’s cinders flare', 2.5);
    }
  }
  die(){
    this.dead = true; this.deadT = 0; this.state = 'dead'; kills++;
    if (this.rig.wMat) this.rig.wMat.emissive.setHex(0);
    gainEmbers(this.def.embers); sfx.kill();
    const c = this.pos.clone(); c.y += 1;
    burst(c, this.isBoss ? 120 : 30, this.isBoss ? 6 : 3, C_EMBER, this.isBoss ? 2.2 : 1.2, -1.5, 1);
    if (this.def.drops){ for (const [id, p] of this.def.drops){ if (rnd() < p){ spawnDrop(id, 1, this.pos.x, this.pos.z); break; } } }
    if (this.type === 'elite' && !eliteDrop){ eliteDrop = true; setTimeout(() => { obtain('greatsword'); obtain('kite'); obtain('ash_chest'); }, 900); }
    if (lockT === this){ lockT = SET.lockSwitch ? findLockTarget(this) : null; }
    if (this.isBoss) onBossDefeated();
  }
  inArc(range, arc){
    const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, d = Math.hypot(dx, dz);
    return d - P.radius < range && Math.abs(angDiff(Math.atan2(dx, dz), this.yaw)) < arc / 2;
  }
  update(dt){
    const d = this.def, r = this.rig;
    if (this.dead){
      this.deadT += dt;
      if (r.type === 'human'){ const T = basePose(); T.bodyX = -1.45; T.bodyY = 0.3; T.aRx = -2.4; T.aLx = -2.2; applyRig(r, T, Math.min(1, dt * 6)); }
      else { r.body.rotation.z = Math.min(1.5, r.body.rotation.z + dt * 6); r.body.position.y = Math.max(0.32, r.body.position.y - dt * 2); }
      if (this.deadT > 1.6){ this.mesh.position.y -= dt * 0.7; if (rnd() < 0.5) spawnP(this.pos.x + rr(-.6, .6), this.mesh.position.y + 0.5, this.pos.z + rr(-.6, .6), 0, rr(0.6, 1.6), 0, 1.6, C_EMBER, -0.3); }
      if (this.deadT > 4) this.mesh.visible = false;
      return;
    }
    this.cd -= dt; this.novaCd -= dt;
    if (this.burn > 0){ this.burn -= dt; if (rnd() < 0.5) spawnP(this.pos.x + rr(-.4, .4), this.pos.y + rr(0.4, 1.6), this.pos.z + rr(-.4, .4), 0, rr(1, 2), 0, 0.6, C_FIRE, -1); }
    if (now - this.lastHit > 2.5) this.poise = Math.min(d.poise, this.poise + d.poise * 0.25 * dt);
    const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, dist = Math.hypot(dx, dz), toYaw = Math.atan2(dx, dz);
    const distHome = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z);
    let spd = 0, mYaw = this.yaw;
    this.t += dt;
    switch (this.state){
      case 'dormant': break;
      case 'intro': if (this.t > 1.8) this.setState('chase'); this.yaw = turnTo(this.yaw, toYaw, dt); break;
      case 'idle':
        if (P.alive && dist < d.aggro && Math.abs(P.pos.y - this.pos.y) < 8){ this.setState('chase'); if (this.type === 'hound') sfx.growl(); }
        break;
      case 'chase': {
        if (!P.alive || (!this.isBoss && distHome > d.leash)){ this.setState('return'); break; }
        this.yaw = turnTo(this.yaw, toYaw, d.turn * dt);
        const facing = Math.abs(angDiff(toYaw, this.yaw)) < 0.7;
        if (this.isBoss && this.cd <= 0 && dist > 8.5 && dist < 17 && facing && rnd() < dt * 1.6){ this.startAttack('bLunge'); break; }
        if (dist < d.engage + 0.5 && this.cd <= 0 && facing){ this.startAttack(this.pickAttack(dist)); break; }
        if (dist > d.engage * 0.9) spd = dist > 9 ? d.run : d.speed;
        else { spd = d.speed * 0.45; mYaw = this.yaw + Math.PI / 2 * this.strafe; if (rnd() < dt * 0.4) this.strafe *= -1; }
        break;
      }
      case 'attack': spd = this.updAttack(dt, toYaw, dist); break;
      case 'stagger': if (this.t > this.stagDur){ this.setState('chase'); this.cd = 0.2; } break;
      case 'roar':
        if (this.t < 0.1) sfx.boom();
        if (rnd() < 0.7) spawnP(this.pos.x + rr(-1.5, 1.5), this.pos.y + rr(1, 5), this.pos.z + rr(-1.5, 1.5), rr(-2, 2), rr(2, 5), rr(-2, 2), 1, C_EMBER, -1);
        if (this.t > 0.6 && this.t < 0.7){ shockRing(this.pos.x, this.pos.z, 9, 0xff8a3a); camShake(0.6); }
        if (this.t > 2.0){ this.setState('chase'); this.cd = 0.3; }
        break;
      case 'return':
        mYaw = Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z); this.yaw = turnTo(this.yaw, mYaw, d.turn * dt); spd = d.speed;
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.3 * dt);
        if (distHome < 1.5){ this.setState('idle'); this.hp = this.maxHp; }
        if (P.alive && dist < d.aggro * 0.6) this.setState('chase');
        break;
    }
    if (spd > 0){ this.pos.x += Math.sin(mYaw) * spd * dt; this.pos.z += Math.cos(mYaw) * spd * dt; }
    this.pos.x += this.kb.x * dt; this.pos.z += this.kb.z * dt; this.kb.multiplyScalar(Math.exp(-dt * 8));
    this.moveAmt = lerp(this.moveAmt, spd > 0.1 && this.state !== 'attack' ? 1 : 0, 1 - Math.exp(-dt * 10));
    this.walkPh += dt * spd * 2.3 / (this.isBoss ? 2 : 1);
    collide(this.pos, this.radius, false);
    this.pos.y = H(this.pos.x, this.pos.z);
    this.mesh.position.copy(this.pos); this.mesh.rotation.y = this.yaw;
    this.animate(dt, spd > d.speed + 0.5);
  }
  updAttack(dt, toYaw, dist){
    const a = this.atk, d = this.def, t = this.t * this.atkSpeed;
    let spd = 0;
    const W = a.wind, A = W + a.act, R = A + a.rec, wm = this.rig.wMat;
    if (t < W){
      this.yaw = turnTo(this.yaw, toYaw, d.turn * (this.isBoss ? 0.75 : 0.9) * dt);
      const g = sstep(W * 0.45, W, t);
      if (wm) wm.emissive.setRGB(g * 0.55, g * 0.3, g * 0.08);
      if (a.pose === 'nova' && rnd() < 0.9){ const an = rr(0, TAU), rad = rr(4, 8); spawnP(this.pos.x + Math.cos(an) * rad, this.pos.y + rr(0.2, 3), this.pos.z + Math.sin(an) * rad, -Math.cos(an) * rad * 1.2, rr(0, 1), -Math.sin(an) * rad * 1.2, 0.7, C_EMBER, 0, 0); }
    } else if (t < A){
      if (wm) wm.emissive.setRGB(0.5, 0.28, 0.06);
      if (!this.aoeDone){
        this.aoeDone = true;
        if (a.aoe){
          const cx = this.pos.x + Math.sin(this.yaw) * a.aoe.dist, cz = this.pos.z + Math.cos(this.yaw) * a.aoe.dist;
          shockRing(cx, cz, a.aoe.r); sfx.boom(); camShake(this.isBoss ? 0.9 : 0.4);
          burst(new V3(cx, H(cx, cz) + 0.3, cz), 40, 8, C_EMBER, 0.8, 10, 3);
          if (Math.hypot(P.pos.x - cx, P.pos.z - cz) < a.aoe.r + P.radius) hurtPlayer(a.aoe.dmg, new V3(cx, 0, cz), true);
        } else if (a.pose !== 'bite') (this.isBoss ? sfx.heavy : sfx.swing)();
      }
      if (dist >= this.radius + P.radius + 0.4) spd = a.lunge * (1 - (t - W) / a.act * 0.5);
      if (!this.hitDone && a.dmg > 0 && this.inArc(a.range, a.arc)){ this.hitDone = true; hurtPlayer(a.dmg, this.pos, this.isBoss || a.dmg > 90); }
    } else if (t < R){
      if (wm) wm.emissive.multiplyScalar(Math.exp(-dt * 6));
    } else {
      if (a.next && rnd() < (this.isBoss ? (this.phase2 ? 0.75 : 0.35) : a.chain)){ this.startAttack(a.next); return 0; }
      if (this.isBoss && this.phase2 && rnd() < 0.3 && dist < 7){ this.startAttack('bQuick'); return 0; }
      this.atk = null; this.setState('chase'); this.cd = rr(d.cd[0], d.cd[1]) / (this.phase2 ? 1.4 : 1);
    }
    return spd;
  }
  animate(dt, running){
    const r = this.rig;
    if (r.type === 'hound'){
      const c = r.cur; let bx = 0, by = 0.72, hd = 0, jw = 0.05;
      const s = Math.sin(this.walkPh * 1.5), amt = this.moveAmt;
      r.legs[0].rotation.x = s * 0.8 * amt; r.legs[3].rotation.x = s * 0.8 * amt;
      r.legs[1].rotation.x = -s * 0.8 * amt; r.legs[2].rotation.x = -s * 0.8 * amt;
      r.tail.rotation.x = 0.4 + Math.sin(now * 6) * 0.2; r.tail.rotation.y = Math.sin(now * 4) * 0.3;
      by -= Math.abs(Math.cos(this.walkPh * 1.5)) * 0.06 * amt;
      if (this.state === 'attack'){
        const t = this.t * this.atkSpeed, a = this.atk;
        if (t < a.wind){ by = 0.55; bx = 0.15; hd = 0.3; jw = 0.2; }
        else if (t < a.wind + a.act){ by = 0.85; bx = -0.25; hd = -0.3; jw = 0.6; r.legs.forEach((l, i) => l.rotation.x = i < 2 ? -1.0 : 0.8); }
        else { by = 0.7; jw = 0.1; }
      } else if (this.state === 'stagger') bx = -0.3;
      else if (this.state === 'idle') hd = 0.25 + Math.sin(now * 1.3 + this.walkPh) * 0.1;
      const k = 1 - Math.exp(-dt * 14);
      c.bodyX += (bx - c.bodyX) * k; c.bodyY += (by - c.bodyY) * k; c.head += (hd - c.head) * k; c.jaw += (jw - c.jaw) * k;
      r.body.rotation.x = c.bodyX; r.body.position.y = c.bodyY; r.head.rotation.x = c.head; r.jaw.rotation.x = c.jaw;
      return;
    }
    const T = basePose(); let k = 1 - Math.exp(-dt * 12);
    if (this.type === 'husk'){ T.bodyX = 0.18; T.head = -0.15; T.aRx = 0.3; T.aLx = 0.1; T.hR = -0.4; }
    if (this.isBoss){ T.aLz = -0.2; T.hR = -0.9; T.aRx = -0.4; T.aLx = -0.35; T.aLy = -0.5; }
    if (this.state === 'attack'){
      const a = this.atk, t = this.t * this.atkSpeed;
      const ph = t < a.wind ? 0 : t < a.wind + a.act ? 1 : 2;
      const u = ph === 0 ? t / a.wind : ph === 1 ? (t - a.wind) / a.act : (t - a.wind - a.act) / a.rec;
      attackPose(T, a.pose, ph, clamp(u, 0, 1), r.twoHand);
      k = ph === 0 ? 1 - Math.exp(-dt * (2.2 / a.wind + 2)) : ph === 1 ? 1 : 1 - Math.exp(-dt * 5);
    } else if (this.state === 'stagger'){ T.bodyX = -0.4; T.aRx = -0.6; T.aLx = -0.8; T.torY = 0.3; T.head = -0.4; T.kL = 0.4; T.bodyY = 0.85; }
    else if (this.state === 'roar' || this.state === 'intro'){ T.aRx = -0.9; T.aRy = -0.6; T.bodyX = -0.2; T.head = -0.5; T.torX = -0.15; T.aLx = -2.2; T.aLz = 0.4; }
    else if (this.state === 'dormant'){ T.aRx = -0.3; T.hR = -1.6; T.aLx = -0.3; T.head = 0.35; T.bodyX = 0.1; T.kL = 0.9; T.kR = 0.2; T.lL = 0.7; T.bodyY = 0.78; }
    else { walkPose(T, this.walkPh, this.moveAmt, running); if (this.isBoss) T.bodyY -= 0.05; }
    applyRig(r, T, k);
  }
}
const SPAWNS = [
  ['husk', 3, 74], ['husk', -4, 64], ['husk', 13, 44], ['husk', 8, 38], ['husk', -2, 14],
  ['hound', -26, 18], ['hound', -29, 23], ['hound', -23, 26],
  ['husk', -14, -26], ['husk', -9, -34], ['husk', 4, -46], ['husk', -3, -52],
  ['elite', 0, -72],
  ['husk', 12, -96], ['husk', 16, -104], ['hound', 24, -84], ['hound', 27, -89],
  ['husk', 3, -112], ['husk', -5, -117], ['husk', 1, -121],
];
SPAWNS.forEach(([t, ox, z]) => new Enemy(t, pathX(z) + ox, z, t === 'elite' ? 0 : rr(0, TAU)));
const boss = new Enemy('boss', ARENA.x, ARENA.z - 4, 0);

// ---------- pickups ----------
const pickGeo = new THREE.SphereGeometry(0.13, 10, 8), pickMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0 });
const PICKS = [
  ['k_note1', 'note_road', 1, pathX(106) - 3, 106],
  ['k_moss1', 'moss', 3, pathX(42) + 11, 42],
  ['k_pot1', 'pot', 4, pathX(70) - 12, 70],
  ['k_locket', 'locket', 1, pathX(30) + 22, 30],
  ['k_buckler', 'buckler', 1, pathX(22) - 31, 22],
  ['k_shard1', 'shard', 2, pathX(2) + 7, 2],
  ['k_hatchet', 'hatchet', 1, pathX(-30) - 12, -27],
  ['k_huskh', 'husk_head', 1, pathX(-30) - 9, -33],
  ['k_huskc', 'husk_chest', 1, pathX(-30) - 15, -31],
  ['k_huska', 'husk_arms', 1, pathX(-48) + 9, -48],
  ['k_huskl', 'husk_legs', 1, pathX(-50) + 10, -51],
  ['k_charm', 'charm', 1, pathX(-12) + 45, -12],
  ['k_seed1', 'seed', 1, pathX(-60) - 40, -60],
  ['k_ashh', 'ash_head', 1, pathX(-72) + 5, -78],
  ['k_asha', 'ash_arms', 1, pathX(-72) - 5, -78],
  ['k_ashl', 'ash_legs', 1, pathX(-72) + 2, -66],
  ['k_note2', 'note_ruins', 1, pathX(-72) - 3, -66],
  ['k_grease', 'grease', 3, pathX(-100) + 13, -100],
  ['k_seed2', 'seed', 1, pathX(-100) + 16, -96],
  ['k_note3', 'note_warden', 1, pathX(-136) - 4, -136],
  ['k_moss2', 'moss', 2, pathX(-124) + 6, -124],
  ['k_heart', 'heart', 1, pathX(-150) + 42, -150],
  ['k_pot2', 'pot', 3, pathX(-10) - 8, -10],
].map(([id, item, qty, x, z]) => {
  const m = new THREE.Mesh(pickGeo, pickMat); m.position.set(x, H(x, z) + 0.6, z); scene.add(m);
  return { id, item, qty, x, z, mesh: m, saved: true };
});
const drops = [];
function spawnDrop(item, qty, x, z){
  const m = new THREE.Mesh(pickGeo, pickMat); m.position.set(x, H(x, z) + 0.6, z); scene.add(m);
  drops.push({ id: 'd' + Math.random(), item, qty, x, z, mesh: m, saved: false });
}
function allPicks(){ return PICKS.filter(p => !taken.has(p.id)).concat(drops); }
function nearPick(){ let b = null, bd = 2.0; for (const p of allPicks()){ const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z); if (d < bd){ bd = d; b = p; } } return b; }
function takePick(p){
  obtain(p.item, p.qty);
  if (p.saved) taken.add(p.id); else drops.splice(drops.indexOf(p), 1);
  if (p.saved) p.mesh.visible = false; else scene.remove(p.mesh);
  burst(p.mesh.position, 16, 2, C_GOLD, 0.8, -1, 1);
}
function syncPicks(){
  PICKS.forEach(p => p.mesh.visible = !taken.has(p.id));
  drops.splice(0).forEach(d => scene.remove(d.mesh));
}

// ---------- projectiles ----------
const projectiles = [];
const potGeo = new THREE.SphereGeometry(0.16, 8, 6), potMat = mat(0x8a6a4a, { metalness: 0 });
function throwPot(){
  const start = P.pos.clone(); start.y += 1.8;
  start.x += Math.sin(P.yaw) * 0.5; start.z += Math.cos(P.yaw) * 0.5;
  let dist = 10;
  if (lockT && !lockT.dead) dist = clamp(Math.hypot(lockT.pos.x - P.pos.x, lockT.pos.z - P.pos.z), 3, 18);
  const T = 0.75, g = 22, hs = dist / T;
  const vel = new V3(Math.sin(P.yaw) * hs, (g * T) / 2 - 1.2 / T, Math.cos(P.yaw) * hs);
  const m = mesh(potGeo, potMat); m.position.copy(start); scene.add(m);
  projectiles.push({ m, vel, g, life: 3 });
}
function updateProjectiles(dt){
  for (let i = projectiles.length - 1; i >= 0; i--){
    const p = projectiles[i];
    p.vel.y -= p.g * dt; p.m.position.addScaledVector(p.vel, dt); p.life -= dt;
    spawnP(p.m.position.x, p.m.position.y, p.m.position.z, 0, 0.5, 0, 0.4, C_EMBER, 0);
    const pos = p.m.position;
    const hitE = enemies.find(e => !e.dead && e.state !== 'dormant' && Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < e.radius + 0.4 && pos.y < e.pos.y + (e.isBoss ? 5 : 2));
    if (pos.y < H(pos.x, pos.z) + 0.1 || hitE || p.life <= 0){
      scene.remove(p.m); projectiles.splice(i, 1);
      shockRing(pos.x, pos.z, 3.2, 0xff7a2a); sfx.fire(); sfx.boom(); camShake(0.25);
      burst(new V3(pos.x, H(pos.x, pos.z) + 0.4, pos.z), 50, 6, C_FIRE, 0.9, -3, 3);
      for (const e of enemies){
        if (e.dead || e.state === 'dormant') continue;
        if (Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < 3.2 + e.radius){ e.takeHit(85, 25, false, true); e.burn = 2; }
      }
    }
  }
}

// ---------- camera ----------
const cam = { yaw: Math.PI, pitch: 0.26, shake: 0, tgt: new V3(), look: new V3() };
function camShake(a){ cam.shake = Math.max(cam.shake, a); }
const mouse = { dx: 0, dy: 0, block: false };
const keys = {};
function updateCamera(dt){
  const sens = 0.00052 * SET.sens;
  cam.yaw -= mouse.dx * sens * (SET.invX ? -1 : 1); cam.pitch += mouse.dy * sens * (SET.invY ? -1 : 1); mouse.dx = mouse.dy = 0;
  if (keys.arrowleft) cam.yaw += dt * 2.4; if (keys.arrowright) cam.yaw -= dt * 2.4;
  if (keys.arrowup) cam.pitch -= dt * 1.5; if (keys.arrowdown) cam.pitch += dt * 1.5;
  const lt = lockT && !lockT.dead ? lockT : null;
  if (lt){
    cam.yaw += angDiff(Math.atan2(lt.pos.x - P.pos.x, lt.pos.z - P.pos.z), cam.yaw) * (1 - Math.exp(-dt * 7));
    cam.pitch = lerp(cam.pitch, lt.isBoss ? 0.34 : 0.24, 1 - Math.exp(-dt * 3));
  }
  cam.pitch = clamp(cam.pitch, -0.35, 1.1);
  cam.tgt.lerp(new V3(P.pos.x, P.pos.y + 1.6, P.pos.z), 1 - Math.exp(-dt * 12));
  const d = [5.0, 6.2, 7.6][SET.camDist] * (lt && lt.isBoss ? 1.35 : 1) * (inArenaFight ? 1.12 : 1);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const x = cam.tgt.x - Math.sin(cam.yaw) * cp * d, z = cam.tgt.z - Math.cos(cam.yaw) * cp * d;
  const y = Math.max(cam.tgt.y + sp * d, H(x, z) + 0.5);
  const lookAt = cam.tgt.clone();
  if (lt){ const tc = lt.pos.clone(); tc.y += lt.isBoss ? 3 : 1.1; lookAt.lerp(tc, 0.25); }
  cam.look.lerp(lookAt, 1 - Math.exp(-dt * 10));
  cam.shake *= Math.exp(-dt * 7);
  const s = cam.shake * 0.25;
  camera.position.set(x + rr(-s, s), y + rr(-s, s), z + rr(-s, s));
  camera.lookAt(cam.look);
}
function findLockTarget(exclude){
  let best = null, bs = 1e9;
  const fwd = new V3(); camera.getWorldDirection(fwd);
  for (const e of enemies){
    if (e.dead || e === exclude || e.state === 'dormant') continue;
    const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz);
    if (d > 26) continue;
    const ang = Math.abs(angDiff(Math.atan2(dx, dz), Math.atan2(fwd.x, fwd.z)));
    if (ang > 1.4) continue;
    const score = d + ang * 12;
    if (score < bs){ bs = score; best = e; }
  }
  return best;
}

// ---------- player logic ----------
function hurtPlayer(dmg, src, heavy){
  if (!P.alive || P.invuln > 0 || P.iframe) return;
  dmg *= SET.foeDmg ? 0.66 : 1;
  const s = P.stats;
  const yawTo = Math.atan2(src.x - P.pos.x, src.z - P.pos.z);
  const chest = P.pos.clone(); chest.y += 1.3;
  if (P.blocking && Math.abs(angDiff(yawTo, P.yaw)) < 1.5){
    P.st -= (dmg * 0.6 + 6) / s.stab; P.stDelay = 0.9; sfx.clang();
    burst(chest.clone().add(new V3(Math.sin(P.yaw) * 0.4, 0, Math.cos(P.yaw) * 0.4)), 14, 6, C_SPARK, 0.35, 6, 1);
    P.kb.set(-Math.sin(yawTo) * (heavy ? 7 : 4), 0, -Math.cos(yawTo) * (heavy ? 7 : 4));
    if (P.st <= 0){ P.st = 0; P.hp -= dmg * 0.4 * (1 - s.abs); setPState('guardbreak'); showToast('Guard broken', 1.2); }
    else P.hp -= dmg * (1 - s.guard) * (1 - s.abs);
    camShake(0.25);
  } else {
    P.hp -= dmg * (1 - s.abs);
    if (heavy || dmg > s.poise * 1.6 || P.state === 'move'){
      if (heavy || dmg > s.poise * 1.6){ setPState('hit'); P.yaw = turnTo(P.yaw, yawTo, 1.2); }
    }
    P.kb.set(-Math.sin(yawTo) * (heavy ? 9 : 5), 0, -Math.cos(yawTo) * (heavy ? 9 : 5));
    sfx.hurt(); burst(chest, 22, 4, C_BLOOD, 0.7, 12, 1); camShake(heavy ? 0.7 : 0.4);
    flashHurt(); hitstop = heavy ? 0.09 : 0.05;
  }
  P.hp = Math.round(P.hp);
  if (P.hp <= 0){ P.hp = 0; killPlayer(); }
}
function setPState(s){ P.state = s; P.t = 0; }
function startPAttack(a, combo){
  P.atk = a; P.combo = combo; setPState('attack'); P.hitSet.clear(); P.st -= a.st; P.stDelay = 0.65;
  if (lockT && !lockT.dead) P.yaw = Math.atan2(lockT.pos.x - P.pos.x, lockT.pos.z - P.pos.z);
  else { const mv = readMove(); if (mv.len > 0.2) P.yaw = Math.atan2(mv.x, mv.z); }
  P.swung = false;
}
function startRoll(yaw){
  if (!ROLLS[P.stats.rollType]){ showToast('Too heavily burdened to roll', 1.4); return; }
  P.rollYaw = yaw; P.roll = ROLLS[P.stats.rollType]; setPState('roll'); P.st -= 22; P.stDelay = 0.6; sfx.roll();
}
function useQuick(){
  const id = eq.quick[P.qi];
  if (!id) return;
  if (count(id) <= 0){ showToast(id === 'flask' ? 'Your flask is empty' : 'You have none left', 1.4); return; }
  P.useItem = id; P.useDone = false;
  setPState(id === 'pot' ? 'throw' : 'use');
}
function applyItem(id){
  const c = P.pos.clone(); c.y += 1;
  switch (id){
    case 'flask': P.flasks--; P.hp = Math.min(P.maxHp, P.hp + Math.round(P.maxHp * P.stats.flaskHeal)); sfx.heal(); burst(c, 30, 2, C_EMBER, 1, -2, 1); break;
    case 'moss': inv.moss--; P.hp = Math.min(P.maxHp, P.hp + 120); sfx.heal(); burst(c, 20, 2, C_GOLD, 1, -2, 1); break;
    case 'shard': inv.shard--; gainEmbers(250); burst(c, 30, 3, C_EMBER, 1, -2, 1); break;
    case 'grease': inv.grease--; P.grease = 40; sfx.fire(); burst(c, 25, 2, C_FIRE, 0.8, -2, 1); break;
    case 'pot': inv.pot--; throwPot(); break;
  }
  updateCross();
}
function cycleQuick(){
  for (let i = 1; i <= 5; i++){ const j = (P.qi + i) % 5; if (eq.quick[j]){ P.qi = j; break; } }
  updateCross();
}
let buf = null;
function press(a){ buf = { a, t: now }; }
function takeBuf(...acts){ if (buf && now - buf.t < 0.42 && acts.includes(buf.a)){ const a = buf.a; buf = null; return a; } return null; }
const joy = { id: null, x: 0, y: 0, ox: 0, oy: 0 };
let touchBlock = false;
function readMove(){
  let x = 0, z = 0;
  if (keys.w) z += 1; if (keys.s) z -= 1; if (keys.a) x -= 1; if (keys.d) x += 1;
  if (joy.id !== null){ x += joy.x; z -= joy.y; }
  const l = Math.hypot(x, z); if (l > 1){ x /= l; z /= l; }
  const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
  return { x: fx * z - fz * x, z: fz * z + fx * x, len: Math.min(1, l) };
}
function updatePlayer(dt){
  P.t += dt; P.iframe = false; P.blocking = false; if (P.invuln > 0) P.invuln -= dt;
  if (P.grease > 0){ P.grease -= dt; const g = 0.4 + Math.sin(now * 12) * 0.1; prig.wMat.emissive.setRGB(g * 1.2, g * 0.5, g * 0.1); if (rnd() < 0.6){ const wp = new V3(); prig.wGrp.getWorldPosition(wp); spawnP(wp.x + rr(-.3, .3), wp.y + rr(-.4, .2), wp.z + rr(-.3, .3), 0, rr(0.5, 1.5), 0, 0.5, C_FIRE, -1); } if (P.grease <= 0) prig.wMat.emissive.setHex(0); }
  const mv = readMove(), hasMove = mv.len > 0.12, mYaw = Math.atan2(mv.x, mv.z);
  const lt = lockT && !lockT.dead ? lockT : null;
  const yawLock = lt ? Math.atan2(lt.pos.x - P.pos.x, lt.pos.z - P.pos.z) : 0;
  const blockHeld = mouse.block || keys.l || touchBlock;
  const S = P.stats, over = S.rollType === 'Overloaded';
  if (P.stDelay > 0) P.stDelay -= dt;
  else if (P.state !== 'roll' && P.state !== 'attack') P.st = Math.min(P.maxSt, P.st + (blockHeld ? S.stRegen * 0.4 : S.stRegen) * dt);
  let spd = 0, dYaw = P.yaw, running = false;
  const T = basePose(); let k = 1 - Math.exp(-dt * 14);
  switch (P.state){
    case 'move': {
      const want = P.st > 0 ? takeBuf('roll', 'attack', 'heavy', 'use') : takeBuf('use');
      if (want === 'roll'){ startRoll(hasMove ? mYaw : P.yaw); break; }
      if (want === 'attack'){ startPAttack(P.atks[0], 0); break; }
      if (want === 'heavy'){ startPAttack(P.heavyAtk, -1); sfx.heavy(); break; }
      if (want === 'use'){ useQuick(); break; }
      P.blocking = blockHeld && P.st > 0;
      const sprint = keys.shift && hasMove && P.st > 1 && !P.blocking && !over;
      spd = hasMove ? (sprint ? 7.4 : P.blocking ? 2.3 : over ? 2.4 : 4.5) * mv.len : 0;
      if (sprint){ P.st -= 15 * dt; P.stDelay = 0.35; running = true; }
      if (lt && !sprint){ P.yaw = turnTo(P.yaw, yawLock, 12 * dt); dYaw = mYaw; }
      else if (hasMove){ P.yaw = turnTo(P.yaw, mYaw, 11 * dt); dYaw = mYaw; }
      P.walkPh += dt * spd * 2.4;
      P.moveAmt = lerp(P.moveAmt, hasMove ? 1 : 0, 1 - Math.exp(-dt * 10));
      walkPose(T, P.walkPh, P.moveAmt * Math.min(1, spd / 4.5 + 0.2), running);
      if (P.blocking){ T.aLx = -1.4; T.aLy = -0.55; T.aLz = 0; T.torY = 0.25; T.aRx = -0.2; T.bodyX += 0.08; }
      if (!hasMove && !P.blocking) T.bodyY = 0.95 + Math.sin(now * 2) * 0.008;
      break;
    }
    case 'roll': {
      const R = P.roll, u = P.t / R.dur;
      spd = lerp(R.spd, 2.5, u * u); dYaw = P.rollYaw; P.iframe = P.t > R.i0 && P.t < R.i1;
      P.yaw = turnTo(P.yaw, P.rollYaw, 25 * dt);
      T.bodyY = 0.62; T.aRx = -1.2; T.aLx = -1.3; T.lL = -1.4; T.lR = -1.2; T.kL = 1.8; T.kR = 1.8; T.head = 0.6; k = 1 - Math.exp(-dt * 25);
      if (P.t >= R.dur) setPState('move');
      else if (P.t > R.dur * 0.75 && takeBuf('attack')) startPAttack(P.atks[2], 2);
      break;
    }
    case 'attack': {
      const a = P.atk, W = a.wind, A = W + a.act, R = A + a.rec;
      const ph = P.t < W ? 0 : P.t < A ? 1 : 2;
      const u = ph === 0 ? P.t / W : ph === 1 ? (P.t - W) / a.act : (P.t - A) / a.rec;
      if (ph === 0){ if (lt) P.yaw = turnTo(P.yaw, yawLock, 10 * dt); else if (hasMove) P.yaw = turnTo(P.yaw, mYaw, 5 * dt); }
      if (ph === 1){
        if (!P.swung){ P.swung = true; if (!a.heavy) sfx.swing(); }
        spd = a.lunge * (1 - u * 0.6); dYaw = P.yaw;
        if (lt && Math.hypot(lt.pos.x - P.pos.x, lt.pos.z - P.pos.z) < lt.radius + 1.0) spd = 0;
        const fire = P.grease > 0 || !!S.weapon.fire;
        for (const e of enemies){
          if (e.dead || P.hitSet.has(e) || e.state === 'dormant') continue;
          const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz);
          if (d - e.radius < a.range && Math.abs(angDiff(Math.atan2(dx, dz), P.yaw)) < a.arc / 2){
            P.hitSet.add(e);
            const dmg = S.atkPower * a.mul * (P.grease > 0 ? 1.2 : 1) + (S.weapon.fire || 0) + (P.grease > 0 ? 10 : 0);
            e.takeHit(dmg, a.poise, a.heavy, fire);
            if (!e.isBoss) e.kb.set(Math.sin(P.yaw) * (a.heavy ? 6 : 3), 0, Math.cos(P.yaw) * (a.heavy ? 6 : 3));
            sfx.hit(); hitstop = a.heavy ? 0.1 : 0.055; camShake(a.heavy ? 0.45 : 0.2);
          }
        }
      }
      attackPose(T, a.pose, ph, clamp(u, 0, 1), false);
      T.aLx = -0.6; T.aLz = 0.3;
      k = ph === 0 ? 1 - Math.exp(-dt * (2.5 / W)) : ph === 1 ? 1 : 1 - Math.exp(-dt * 9);
      if (ph === 2){
        if (P.t > A + a.rec * 0.15){
          const w = takeBuf('attack', 'roll', 'heavy');
          if (w === 'attack' && P.st > 0){ const n = a.heavy ? 0 : (P.combo + 1) % 3; startPAttack(P.atks[n], n); break; }
          if (w === 'heavy' && P.st > 0){ startPAttack(P.heavyAtk, -1); sfx.heavy(); break; }
          if (w === 'roll' && P.st > 0){ startRoll(hasMove ? mYaw : P.yaw); break; }
        }
        if (P.t >= R) setPState('move');
      }
      break;
    }
    case 'use': {
      spd = hasMove ? 1.4 : 0; dYaw = mYaw;
      T.aLx = -2.1; T.aLy = -0.7; T.aLz = 0.2; T.head = 0.25; T.aRx = 0.1;
      if (P.t > 0.55 && !P.useDone){ P.useDone = true; applyItem(P.useItem); }
      if (P.t > 1.05) setPState('move');
      break;
    }
    case 'throw': {
      attackPose(T, 'throw', P.t < 0.32 ? 0 : 1, 0, false);
      if (lt) P.yaw = turnTo(P.yaw, yawLock, 10 * dt);
      if (P.t > 0.32 && !P.useDone){ P.useDone = true; applyItem('pot'); sfx.swing(); }
      if (P.t > 0.75) setPState('move');
      break;
    }
    case 'rest': T.kL = 1.6; T.kR = 0.1; T.lL = 1.2; T.lR = -0.2; T.bodyY = 0.6; T.head = 0.3; T.aRx = -0.5; T.aLx = -0.4; break;
    case 'hit': T.bodyX = -0.35; T.head = -0.3; T.aRx = -0.5; T.aLx = -0.7; T.torY = 0.25; if (P.t > 0.38) setPState('move'); break;
    case 'guardbreak': T.bodyX = -0.5; T.aLx = 0.4; T.aLz = 0.8; T.aRx = 0.3; T.aRz = -0.6; T.head = -0.5; T.bodyY = 0.85; if (P.t > 1.0) setPState('move'); break;
    case 'dead': T.bodyX = -1.5; T.bodyY = 0.28; T.aRx = -2.5; T.aLx = -2.6; T.lL = 0.2; k = 1 - Math.exp(-dt * 5); break;
    case 'cine': {
      const u = Math.min(1, P.t / 1.6);
      P.pos.x = lerp(cine.from.x, cine.to.x, u); P.pos.z = lerp(cine.from.z, cine.to.z, u); P.yaw = Math.PI;
      P.walkPh += dt * 6; walkPose(T, P.walkPh, 0.6, false);
      if (u >= 1){ setPState('move'); beginBossFight(); }
      break;
    }
  }
  applyRig(prig, T, k);
  if (P.state === 'roll') prig.body.rotation.x = (P.t / P.roll.dur) * TAU * 0.98 + 0.02;
  if (P.state !== 'cine' && P.state !== 'dead' && P.state !== 'rest'){
    P.pos.x += Math.sin(dYaw) * spd * dt + P.kb.x * dt;
    P.pos.z += Math.cos(dYaw) * spd * dt + P.kb.z * dt;
    P.kb.multiplyScalar(Math.exp(-dt * 7));
    collide(P.pos, P.radius, true);
  }
  P.pos.y = H(P.pos.x, P.pos.z);
  prig.root.position.copy(P.pos); prig.root.rotation.y = P.yaw;
  P.st = Math.max(P.st, -10);
}
function collide(p, r, isPlayer){
  for (let i = 0; i < colliders.length; i++){
    const c = colliders[i]; if (c.gate && !gateClosed) continue;
    const dx = p.x - c.x, dz = p.z - c.z, rr2 = r + c.r, d2 = dx * dx + dz * dz;
    if (d2 < rr2 * rr2 && d2 > 1e-8){ const d = Math.sqrt(d2), push = (rr2 - d) / d; p.x += dx * push; p.z += dz * push; }
  }
  for (const e of enemies){
    if (e.dead || e.pos === p || (e.state === 'dormant' && !isPlayer)) continue;
    const dx = p.x - e.pos.x, dz = p.z - e.pos.z, rr2 = r + e.radius, d2 = dx * dx + dz * dz;
    if (d2 < rr2 * rr2 && d2 > 1e-8){ const d = Math.sqrt(d2), push = (rr2 - d) / d * (isPlayer ? 1 : 0.5); p.x += dx * push; p.z += dz * push; }
  }
  if (!isPlayer){ const dx = p.x - P.pos.x, dz = p.z - P.pos.z, rr2 = r + P.radius, d2 = dx * dx + dz * dz; if (d2 < rr2 * rr2 && d2 > 1e-8){ const d = Math.sqrt(d2), push = (rr2 - d) / d * 0.5; p.x += dx * push; p.z += dz * push; } }
  const R = Math.hypot(p.x, p.z); if (R > 232){ p.x *= 232 / R; p.z *= 232 / R; }
  if (inArenaFight && (isPlayer || p === boss.pos)){ const ax = p.x - ARENA.x, az = p.z - ARENA.z, ad = Math.hypot(ax, az), lim = ARENA.R - 1.2 - r; if (ad > lim){ p.x = ARENA.x + ax / ad * lim; p.z = ARENA.z + az / ad * lim; } }
}
