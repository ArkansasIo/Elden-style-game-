'use strict';
// =====================================================================
//  Cinderveil — world layout, rendering, audio, characters and combat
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
const pick = a => a[(rnd() * a.length) | 0];

// ---------- shared game state ----------
let SET = Object.assign({}, SET_DEF);
try { const t = localStorage.getItem(SET_KEY); if (t) Object.assign(SET, JSON.parse(t)); } catch (e) {}
let mode = 'title';            // title | play | menu | loading
let now = 0, playTime = 0, kills = 0;
let inv = {}, eq = null, notes = [], taken = new Set(), regions = new Set(), felled = new Set(), looted = new Set(), slain = {}, upg = {};
let worldTier = 0; const WT = () => WORLD_TIERS[worldTier];
let lockT = null, remnant = null, fightA = null, cine = null, hitstop = 0, fieldBoss = null;

// ---------- noise ----------
function hash(x, z){ const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, z){
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, o = 5){ let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < o; i++){ s += a * vnoise(x * f, z * f); n += a; a *= .5; f *= 2.03; } return s / n; }

// =====================================================================
//  World layout. North is -z. The Hollow Reach sits in the middle; the
//  fen lies west, the mountains east, Orl south, the Crownlands north
//  beyond the Cinder Gate. Mountain ridges separate them; roads cut passes.
// =====================================================================
const WORLD = 720, WATER_Y = -0.35;
const pathX = z => Math.sin(z * 0.017) * 18 + Math.sin(z * 0.041 + 1) * 5;
const roadWZ = x => 10 + Math.sin(x * 0.013) * 20 + Math.sin(x * 0.031 + 2) * 6;
const roadEZ = x => -30 + Math.sin(x * 0.011 + 2) * 22 + Math.sin(x * 0.029) * 5;
const AVENUES = [330, 430, 520];
const RECTS = [
  { id: 'core', x0: -240, x1: 240, z0: -200, z1: 240 },
  { id: 'fen', x0: -700, x1: -240, z0: -380, z1: 220 },
  { id: 'heights', x0: 240, x1: 700, z0: -420, z1: 220 },
  { id: 'city', x0: -300, x1: 300, z0: 240, z1: 700 },
  { id: 'crown', x0: -230, x1: 230, z0: -700, z1: -232 },
];
const ARENAS = [
  { id: 'gate', name: 'The Cinder Gate', z: -178, R: 34, gates: [0, Math.PI], bossType: 'boss', wall: 0x8a8175, trim: 0x6a6259 },
  { id: 'crown', name: 'The Shattered Dais', z: -628, R: 38, gates: [0], bossType: 'aurenne', wall: 0x9a8a6a, trim: 0xc8a850 },
];
// ---------- dungeons: separate underground spaces east of the world (x > 900) ----------
const DUN_Y = 0, DUN_X0 = 900;
const DUNGEONS = [
  { id: 'catacomb', name: 'Catacombs of the Unlit', macro: 'core', ox: 1000, boss: 'ossric', R: 17, arenaZ: -132,
    theme: { wall: 0x6a645c, trim: 0x8a8478, floor: 0x3a3632, fog: 0x100e0c, torch: 0x9ab8ff },
    rooms: [[0, 0, 14, 14], [0, -34, 18, 14], [-26, -34, 12, 18], [26, -40, 14, 12], [0, -70, 22, 18], [-22, -96, 12, 12], [0, -104, 10, 10]],
    links: [[0, 1], [1, 2], [1, 3], [1, 4], [4, 5], [4, 6]],
    spawns: [['bonewalker', -4, -32], ['bonewalker', 4, -36], ['bonewalker', 0, -38], ['gravecaller', -28, -40], ['bonewalker', -24, -30], ['bonewalker', 24, -38], ['bonewalker', 28, -42],
      ['cryptknight', 0, -72], ['bonewalker', -7, -66], ['bonewalker', 7, -66], ['gravecaller', -22, -98], ['bonewalker', -2, -104], ['bonewalker', 3, -102]],
    picks: [['d_cat_note', 'note_dun1', 1, 4, 3], ['d_cat_shard', 'shard', 2, -30, -40], ['d_cat_forge', 'forge1', 3, 30, -44], ['d_cat_moss', 'moss', 3, -25, -100], ['d_cat_grease', 'gold_resin', 2, 8, -74]] },
  { id: 'cistern', name: 'The Sunken Cistern', macro: 'fen', ox: 1200, boss: 'gorrow', R: 18, arenaZ: -138,
    theme: { wall: 0x4a5048, trim: 0x5a6a50, floor: 0x2a3028, fog: 0x0c100c, torch: 0xd0ff60 },
    rooms: [[0, 0, 14, 14], [-20, -30, 16, 16], [16, -30, 14, 14], [0, -58, 26, 14], [24, -82, 14, 18], [-22, -84, 14, 14], [0, -108, 12, 12]],
    links: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5], [4, 6], [5, 6]],
    spawns: [['siltleech', -22, -28], ['siltleech', -18, -33], ['thrall', 16, -30], ['thrall', 18, -26], ['thrall', -6, -58], ['siltleech', 6, -56], ['siltleech', 8, -61], ['thrall', 24, -84],
      ['siltleech', 22, -78], ['thrall', -22, -84], ['siltleech', -24, -88], ['thrall', 0, -108], ['siltleech', 4, -110]],
    picks: [['d_cis_note', 'note_dun2', 1, 4, 3], ['d_cis_salve', 'salve', 3, -24, -36], ['d_cis_forge', 'forge2', 2, 28, -90], ['d_cis_pot', 'rot_pot', 4, 20, -34], ['d_cis_ember', 'knight_ember', 1, -26, -88]] },
  { id: 'grotto', name: 'Hollowfrost Grotto', macro: 'heights', ox: 1400, boss: 'kaldrith', R: 18, arenaZ: -138,
    theme: { wall: 0x8aa4bc, trim: 0xc8e0f0, floor: 0x5a6a7a, fog: 0x0c1218, torch: 0x9ad0ff },
    rooms: [[0, 0, 14, 14], [0, -30, 12, 18], [-24, -48, 18, 14], [22, -52, 16, 16], [0, -78, 20, 16], [0, -108, 12, 12]],
    links: [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4], [4, 5]],
    spawns: [['shardling', 0, -28], ['shardling', 3, -34], ['shardling', -24, -46], ['shardling', -20, -50], ['shardling', -28, -50], ['rimehulk', 22, -52], ['shardling', 18, -56],
      ['shardling', -6, -78], ['shardling', 6, -80], ['shardling', 0, -106], ['shardling', 4, -110]],
    picks: [['d_gro_note', 'note_dun3', 1, 4, 3], ['d_gro_draught', 'draught', 3, -30, -52], ['d_gro_forge', 'forge2', 3, 27, -58], ['d_gro_pot', 'rime_pot', 4, 6, -84], ['d_gro_ember', 'knight_ember', 2, -6, -84]] },
  { id: 'gaol', name: 'The Gaol of Orl', macro: 'city', ox: 1600, boss: 'vesk', R: 17, arenaZ: -131,
    theme: { wall: 0x5a5048, trim: 0x7a6a5a, floor: 0x332c28, fog: 0x120c0a, torch: 0xff8a3a },
    rooms: [[0, 0, 14, 14], [0, -36, 10, 40], [-14, -24, 9, 8], [14, -24, 9, 8], [-14, -44, 9, 8], [14, -44, 9, 8], [0, -74, 22, 14], [0, -102, 12, 12]],
    links: [[0, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [6, 7]],
    spawns: [['jailer', 0, -30], ['chained', -15, -24], ['chained', 15, -24], ['chained', -15, -44], ['chained', 15, -44], ['jailer', 0, -50], ['chained', -6, -74], ['chained', 6, -72],
      ['jailer', 0, -78], ['chained', 0, -102], ['chained', 3, -104]],
    picks: [['d_gao_note', 'note_dun4', 1, 4, 3], ['d_gao_forge', 'forge2', 3, -16, -46], ['d_gao_forge3', 'forge3', 2, 16, -46], ['d_gao_resin', 'gold_resin', 3, -16, -22], ['d_gao_ember', 'knight_ember', 2, 16, -22]] },
];
DUNGEONS.forEach(D => {
  D.rects = [];
  const rect = (x0, x1, z0, z1) => D.rects.push({ x0: D.ox + Math.min(x0, x1), x1: D.ox + Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) });
  D.rooms.forEach(([x, z, w, d]) => rect(x - w / 2, x + w / 2, z - d / 2, z + d / 2));
  const W = 2.6;
  const link = (a, b) => { rect(a[0], b[0], a[1] - W, a[1] + W); rect(b[0] - W, b[0] + W, a[1], b[1]); };
  D.links.forEach(([i, j]) => link(D.rooms[i], D.rooms[j]));
  const last = D.rooms[D.rooms.length - 1];
  link([0, last[1]], [0, D.arenaZ + D.R + 1]);
  D.x0 = D.ox - 70; D.x1 = D.ox + 70;
  D.exit = { x: D.ox, z: 5 }; D.lantern = { x: D.ox - 4, z: -3 };
  ARENAS.push({ id: D.id, name: D.name, x: D.ox, z: D.arenaZ, R: D.R, gates: [0], bossType: D.boss, wall: D.theme.wall, trim: D.theme.trim, dun: D, h: DUN_Y });
});
const dunAt = x => x > DUN_X0 ? DUNGEONS.find(D => x > D.x0 && x < D.x1) || null : null;
function dunWalk(x, z){
  const D = dunAt(x); if (!D) return false;
  for (const r of D.rects) if (x > r.x0 + 0.5 && x < r.x1 - 0.5 && z > r.z0 + 0.5 && z < r.z1 - 0.5) return true;
  return Math.hypot(x - D.ox, z - D.arenaZ) < D.R + 0.5;
}
ARENAS.forEach(A => { if (A.x === undefined) A.x = pathX(A.z); A.open = () => felled.has(A.bossType); });
const ARENA = ARENAS[0];

function rectInside(r, x, z){ return Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z); }
function insideMax(x, z){ let m = -1e9; for (const r of RECTS){ const d = rectInside(r, x, z); if (d > m) m = d; } return m; }
function rectAt(x, z){ let m = -1e9, b = RECTS[0]; for (const r of RECTS){ const d = rectInside(r, x, z); if (d > m){ m = d; b = r; } } return b; }
// distance to the nearest road, and the road's centre point
const _rc = { d: 1e9, x: 0, z: 0, k: '' };
function roadNear(x, z){
  let d = 1e9, cx = 0, cz = 0, k = '';
  if (z > -600 && z < 700){ const px = pathX(z); const dd = Math.abs(x - px); if (dd < d){ d = dd; cx = px; cz = z; k = 'main'; } }
  { const xc = clamp(x, -670, 8), rz = roadWZ(xc); const dd = Math.hypot(z - rz, x - xc); if (dd < d){ d = dd; cx = xc; cz = rz; k = 'west'; } }
  { const xc = clamp(x, -10, 670), rz = roadEZ(xc); const dd = Math.hypot(z - rz, x - xc); if (dd < d){ d = dd; cx = xc; cz = rz; k = 'east'; } }
  if (z > 280 && z < 600) for (const az of AVENUES){ const xc = clamp(x, -280, 280); const dd = Math.hypot(z - az, x - xc); if (dd < d){ d = dd; cx = xc; cz = az; k = 'ave'; } }
  _rc.d = d; _rc.x = cx; _rc.z = cz; _rc.k = k; return _rc;
}
function biomeW(x, z){
  const wf = sstep(-225, -255, x), wh = sstep(225, 255, x), rest = Math.max(0, 1 - wf - wh);
  const wc = sstep(225, 255, z) * rest, wn = sstep(-205, -238, z) * rest;
  return [Math.max(0, rest - wc - wn), wf, wh, wc, wn];
}
const BIOMES = ['core', 'fen', 'heights', 'city', 'crown'];
function biomeAt(x, z){ const w = biomeW(x, z); let b = 0; for (let i = 1; i < 5; i++) if (w[i] > w[b]) b = i; return b; }
function biomeH(x, z){
  const w = biomeW(x, z); let h = 0;
  if (w[0] > 0) h += w[0] * ((fbm(x * 0.011 + 3.1, z * 0.011 - 7.3) - 0.5) * 34 + (fbm(x * 0.06, z * 0.06, 3) - 0.5) * 3);
  if (w[1] > 0) h += w[1] * Math.max(-0.85, (fbm(x * 0.009 + 11, z * 0.009 - 4, 4) - 0.5) * 11 + 0.3 + (fbm(x * 0.07, z * 0.07, 2) - 0.5) * 1.2);
  if (w[2] > 0){ const r = 1 - Math.abs(2 * fbm(x * 0.012 + 2, z * 0.012 + 6, 4) - 1); h += w[2] * (14 + r * r * 46 + Math.max(0, x - 300) * 0.04 + (fbm(x * 0.05, z * 0.05, 3) - 0.5) * 6); }
  if (w[3] > 0) h += w[3] * (3 + (fbm(x * 0.007 + 5, z * 0.007, 3) - 0.5) * 12);
  if (w[4] > 0) h += w[4] * (4 + Math.max(0, -z - 240) * 0.045 + (fbm(x * 0.01 - 3, z * 0.01 + 8, 4) - 0.5) * 22);
  return h;
}
function roadBase(rc){
  let h = biomeH(rc.x, rc.z) * 0.5;
  if (rc.k === 'west' && rc.x < -230) h = Math.max(h, 0.25);
  return h;
}
ARENAS.forEach(A => { if (!A.dun) A.h = biomeH(A.x, A.z) * 0.5; });
function ridgeAmt(x, z, rd){
  let a = sstep(12, -10, insideMax(x, z)) * (1 - sstep(24, 8, rd));
  for (const A of ARENAS){ const da = Math.hypot(x - A.x, z - A.z); a *= 1 - sstep(A.R + 10, A.R + 1, da); }
  return a;
}
function H(x, z){
  if (x > DUN_X0) return DUN_Y;
  let h = biomeH(x, z);
  const rc = roadNear(x, z), rd = rc.d;
  const rg = ridgeAmt(x, z, rd);
  if (rg > 0) h += rg * (34 + fbm(x * 0.02 + 40, z * 0.02 - 17, 4) * 62);
  if (rd < 18){ const pf = sstep(18, 3, rd); h = lerp(h, roadBase(rc), pf * 0.85); }
  for (const A of ARENAS){ const da = Math.hypot(x - A.x, z - A.z); if (da < A.R + 14) h = lerp(h, A.h, sstep(A.R + 14, A.R + 2, da)); }
  return h;
}
function walkable(x, z){
  if (x > DUN_X0) return dunWalk(x, z);
  if (Math.abs(x) > 705 || Math.abs(z) > 705) return false;
  if (roadNear(x, z).d < 6.5) return true;
  for (const A of ARENAS) if (Math.hypot(x - A.x, z - A.z) < A.R + 0.5) return true;
  return insideMax(x, z) > 8;
}
// Named areas, used for the area banner, map and save
const REGIONS = [
  { id: 'reach', name: 'The Hollow Reach', macro: 'core' },
  { id: 'town', name: 'Emberhold', macro: 'core' },
  { id: 'road', name: 'Road of Fallen Pillars', macro: 'core' },
  { id: 'ruins', name: 'Ashbound Ruins', macro: 'core' },
  { id: 'gate', name: 'The Cinder Gate', macro: 'core' },
  { id: 'fen', name: 'Mirewater Fen', macro: 'fen' },
  { id: 'chapel', name: 'The Drowned Chapel', macro: 'fen' },
  { id: 'heights', name: 'Frostmantle Heights', macro: 'heights' },
  { id: 'vigil', name: 'The White Vigil', macro: 'heights' },
  { id: 'city', name: 'Orl, the Hollow City', macro: 'city' },
  { id: 'palace', name: 'Palace of the Hollow Heir', macro: 'city' },
  { id: 'crown', name: 'Ashfields of the Crown', macro: 'crown', exp: true },
  { id: 'dais', name: 'The Shattered Dais', macro: 'crown', exp: true },
  ...DUNGEONS.map(D => ({ id: D.id, name: D.name, macro: D.macro, dun: true })),
];
const REG = Object.fromEntries(REGIONS.map(r => [r.id, r]));
function regionAt(x, z){
  if (x > DUN_X0){ const D = dunAt(x); return D ? REG[D.id] : REG.reach; }
  const r = rectAt(x, z);
  if (Math.hypot(x - ARENAS[1].x, z - ARENAS[1].z) < ARENAS[1].R + 2) return REG.dais;
  if (Math.hypot(x - ARENA.x, z - ARENA.z) < ARENA.R + 2) return REG.gate;
  switch (r.id){
    case 'fen': return x > -540 ? REG.fen : REG.chapel;
    case 'heights': return x < 545 ? REG.heights : REG.vigil;
    case 'city': return z < 560 ? REG.city : REG.palace;
    case 'crown': return z > -500 ? REG.crown : REG.dais;
    default: return z > 160 ? REG.town : z > 48 ? REG.reach : z > -58 ? REG.road : z > -118 ? REG.ruins : REG.gate;
  }
}

// ---------- renderer ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const RES_SCALE = () => [Math.min(devicePixelRatio || 1, 1) * 0.8, Math.min(devicePixelRatio || 1, 1.5), Math.min(Math.max(devicePixelRatio || 1, 1.5), 2)][SET.res];
renderer.setPixelRatio(RES_SCALE());
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.32;
const scene = new THREE.Scene();
const FOG = new THREE.Color(0xc39465);
scene.background = FOG.clone();
scene.fog = new THREE.FogExp2(FOG.clone(), 0.0062);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 2600);

const SUN_DIR = new V3(-0.78, 0.36, -0.3).normalize();
const hemi = new THREE.HemisphereLight(0xffe3b8, 0x4a3b2c, 0.85); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc683, 1.45);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 240 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.035;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0xbfc6e0, 0.3); scene.add(fill, fill.target);

const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x3c3f5e) }, hor: { value: FOG.clone() }, low: { value: new THREE.Color(0x5a4630) }, sunDir: { value: SUN_DIR }, sunCol: { value: new THREE.Color(1, 0.72, 0.38) }, cloud: { value: new THREE.Color(1, 0.93, 0.82) }, t: { value: 0 } },
  vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: [
    'uniform vec3 top,hor,low,sunDir,sunCol,cloud; uniform float t; varying vec3 vW;',
    'float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }',
    'float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x), mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x), f.y); }',
    'float fb(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n2(p); p*=2.03; a*=.5; } return s; }',
    'void main(){ vec3 d = normalize(vW-cameraPosition); float y = d.y;',
    ' vec3 c = mix(hor, top, smoothstep(0.02,.62,y)); c = mix(c, low, smoothstep(0.,-.25,y));',
    ' float s = max(dot(d,sunDir),0.);',
    ' if (y > 0.){ vec2 uv = d.xz/(y+.14)*1.4 + vec2(t*.012,t*.005); float cl = smoothstep(.5,.82,fb(uv)); float fade = smoothstep(0.,.22,y)*(1.-smoothstep(.7,1.,y)*.5);',
    '   vec3 cc = mix(hor*1.04, cloud, .35 + pow(s,3.)*.5); c = mix(c, cc, cl*fade*.6); }',
    ' c += sunCol*pow(s,6.)*.42 + vec3(1.,.93,.78)*pow(s,500.)*2.4;',
    ' gl_FragColor = vec4(c,1.); }'].join('\n'),
}));
sky.renderOrder = -10; sky.frustumCulled = false;
scene.add(sky);

// The Broken Crown, hanging over the north
const crown = new THREE.Group();
{
  const m1 = new THREE.MeshBasicMaterial({ color: 0xffe2a0, fog: false, transparent: true, opacity: 0.85 });
  const m2 = new THREE.MeshBasicMaterial({ color: 0xffc46a, fog: false, transparent: true, opacity: 0.45 });
  [[0, 1.4], [1.6, 0.9], [2.75, 1.5], [4.5, 1.2]].forEach(([s, l]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(230, 5, 8, 120, l), m1); m.rotation.z = s; crown.add(m); });
  [[0.6, 2.2], [3.4, 2.0]].forEach(([s, l]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(262, 2, 6, 120, l), m2); m.rotation.z = s; crown.add(m); });
  for (let i = 0; i < 22; i++){ const a = rr(0, TAU); const m = new THREE.Mesh(new THREE.OctahedronGeometry(rr(3, 9)), m1); m.position.set(Math.cos(a) * rr(200, 290), Math.sin(a) * rr(200, 290), rr(-20, 20)); crown.add(m); }
  crown.position.set(ARENAS[1].x + 40, 440, -1300);
  crown.rotation.set(0.35, 0.15, 0.2);
  crown.traverse(o => o.frustumCulled = false);
  scene.add(crown);
}

// ---------- post-processing (bloom) ----------
let composer = null, bloomPass = null;
function setupComposer(){
  if (!THREE.EffectComposer || !THREE.UnrealBloomPass) return;
  try {
    composer = new THREE.EffectComposer(renderer);
    composer.addPass(new THREE.RenderPass(scene, camera));
    bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.5, 0.55, 0.8);
    composer.addPass(bloomPass);
  } catch (e) { composer = null; }
}
setupComposer();
function onResize(){
  renderer.setPixelRatio(RES_SCALE());
  renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (composer){ composer.setPixelRatio ? composer.setPixelRatio(RES_SCALE()) : 0; composer.setSize(innerWidth, innerHeight); }
}
addEventListener('resize', onResize);
function renderFrame(){ if (composer && SET.bloom) composer.render(); else renderer.render(scene, camera); }

// Environment reflections: a small sky scene baked to a PMREM map
const envScene = new THREE.Scene();
const envSky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), sky.material.clone());
envSky.material.uniforms = THREE.UniformsUtils.clone(sky.material.uniforms); envScene.add(envSky);
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;
function bakeEnv(){
  const u = envSky.material.uniforms, s = sky.material.uniforms;
  ['top', 'hor', 'low', 'sunCol', 'cloud'].forEach(k => u[k].value.copy(s[k].value)); u.t.value = s.t.value;
  const rt = pmrem.fromScene(envScene, 0.02);
  if (envRT) envRT.dispose(); envRT = rt; scene.environment = rt.texture;
}

// ---------- helpers ----------
function mat(color, o = {}){ return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.78, metalness: 0.15, flatShading: true, envMapIntensity: 0.6 }, o)); }
function mesh(geo, m, cast = true){ const me = new THREE.Mesh(geo, m); me.castShadow = cast; me.receiveShadow = true; return me; }
function box(w, h, d, m){ return mesh(new THREE.BoxGeometry(w, h, d), m); }
const STONE = mat(0x8a8175, { roughness: 0.95, metalness: 0 });
const STONE_D = mat(0x6a6259, { roughness: 0.95, metalness: 0 });

// ---------- colliders (spatial grid) ----------
const colliders = [], CG = 12, COLG = new Map();
const ckey = (i, j) => (i + 512) * 2048 + (j + 512);
function addCol(x, z, r, gate = null){
  const c = { x, z, r, gate, s: 0 }; colliders.push(c);
  for (let i = Math.floor((x - r) / CG); i <= Math.floor((x + r) / CG); i++) for (let j = Math.floor((z - r) / CG); j <= Math.floor((z + r) / CG); j++){
    const k = ckey(i, j); let l = COLG.get(k); if (!l){ l = []; COLG.set(k, l); } l.push(c);
  }
}
let colStamp = 0;

// ---------- particles ----------
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const PM = 1600, pPos = new Float32Array(PM * 3), pCol = new Float32Array(PM * 3), PD = [];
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
const elemCol = e => e && ELEM[e] ? ELEM[e].rgb : C_SPARK;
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
  const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 64), new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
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
  splash(){ nz(0.35, 1200, 0.5, 0.18, 'bandpass', 400); },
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
  frost(){ nz(0.5, 4000, 1, 0.25, 'highpass'); tone(1760, 0.4, 'sine', 0.05, 2600); },
  cast(){ tone(330, 0.5, 'triangle', 0.07, 880); nz(0.4, 1800, 1.2, 0.12, 'bandpass', 600); },
  ail(){ tone(220, 0.6, 'square', 0.05, 110); nz(0.5, 500, 1, 0.2, 'lowpass', 120); },
  forge(){ tone(1046, 0.6, 'triangle', 0.08, 990); tone(1568, 0.8, 'sine', 0.05, null, 0.05); nz(0.15, 3000, 1, 0.3, 'highpass'); },
  mMove(){ tone(1400, 0.05, 'sine', 0.025); },
  mSel(){ tone(660, 0.14, 'triangle', 0.06); tone(990, 0.22, 'sine', 0.04, null, 0.04); },
  mBack(){ tone(560, 0.12, 'sine', 0.05, 380); },
  mErr(){ tone(170, 0.14, 'square', 0.03); },
  mOpen(){ nz(0.35, 1400, 0.6, 0.08, 'bandpass', 400); tone(523, 0.3, 'sine', 0.04, null, 0.05); },
};
function startMusic(freqs){
  if (!AC || music) return;
  freqs = freqs || [73.4, 110, 146.8, 174.6, 87.3];
  const g = AC.createGain(); g.gain.value = 0.0001; g.connect(bus.music);
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.connect(g);
  const oscs = freqs.map((fr, i) => { const o = AC.createOscillator(); o.type = i < 3 ? 'sawtooth' : 'triangle'; o.frequency.value = fr; o.detune.value = rr(-8, 8); const og = AC.createGain(); og.gain.value = i < 3 ? 0.07 : 0.05; o.connect(og); og.connect(f); o.start(); return o; });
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
  const k = spec.kind;
  if (k === 'hammer'){
    const L = spec.len || 1.7, hs = spec.head || 1;
    const sh = box(0.07, L, 0.07, DARK); sh.position.y = -L * 0.42; g.add(sh);
    const hd = box(0.55 * hs, 0.36 * hs, 0.36 * hs, wMat); hd.position.y = -L * 0.91; g.add(hd);
    const sp = mesh(new THREE.ConeGeometry(0.12 * hs, 0.4 * hs, 6), wMat); sp.position.y = -L * 0.91 - 0.35 * hs; sp.rotation.x = Math.PI; g.add(sp);
  } else if (k === 'axe'){
    const sh = box(0.05, 0.9, 0.05, DARK); sh.position.y = -0.35; g.add(sh);
    const hd = box(0.05, 0.3, 0.34, wMat); hd.position.set(0, -0.72, 0.16); g.add(hd);
  } else if (k === 'greataxe'){
    const L = spec.len || 1.5;
    const sh = box(0.06, L, 0.06, DARK); sh.position.y = -L * 0.42; g.add(sh);
    [-1, 1].forEach(s => { const hd = box(0.05, 0.5, 0.42, wMat); hd.position.set(0, -L * 0.85, s * 0.2); hd.rotation.x = s * 0.15; g.add(hd); });
  } else if (k === 'mace'){
    const L = spec.len || 0.8;
    const sh = box(0.05, L, 0.05, DARK); sh.position.y = -L * 0.45; g.add(sh);
    const hd = mesh(new THREE.IcosahedronGeometry(0.15, 1), wMat); hd.position.y = -L * 0.95; g.add(hd);
    for (let i = 0; i < 6; i++){ const a = i / 6 * TAU; const s = mesh(new THREE.ConeGeometry(0.035, 0.14, 4), wMat); s.position.set(Math.cos(a) * 0.15, -L * 0.95, Math.sin(a) * 0.15); s.rotation.set(Math.sin(a) * 1.57, 0, -Math.cos(a) * 1.57); g.add(s); }
  } else if (k === 'spear' || k === 'halberd'){
    const L = spec.len || 2;
    const sh = box(0.045, L, 0.045, DARK); sh.position.y = -(L / 2 - 0.45); g.add(sh);
    const tip = mesh(new THREE.ConeGeometry(0.06, 0.38, 4), wMat); tip.position.y = -(L - 0.45) - 0.18; tip.rotation.x = Math.PI; g.add(tip);
    if (k === 'halberd'){ const bl = box(0.04, 0.42, 0.3, wMat); bl.position.set(0, -(L - 0.45) + 0.15, 0.15); g.add(bl); }
  } else if (k === 'curved'){
    const guard = box(0.22, 0.045, 0.06, trim); guard.position.y = -0.11; g.add(guard);
    const len = spec.len || 1.0, n = 4;
    for (let i = 0; i < n; i++){ const seg = box(0.075, len / n + 0.02, 0.022, wMat); const u = (i + 0.5) / n; seg.position.set(0, -0.13 - u * len, u * u * 0.16); seg.rotation.x = u * 0.35; g.add(seg); }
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
  const m = mat(spec.col || 0x5a4a32, { metalness: 0.35, roughness: 0.6 });
  if (spec.round){
    const s = mesh(new THREE.CylinderGeometry(spec.r, spec.r, 0.05, 20), m); s.rotation.x = Math.PI / 2; s.position.set(0.02, 0.15, 0.12); g.add(s);
  } else {
    const s = box(spec.w, spec.h, 0.06, m); s.position.set(0.02, 0.2 - (spec.h - 0.62) * 0.3, 0.12); g.add(s);
    const rim = box(spec.w + 0.04, 0.05, 0.08, trim); rim.position.set(0.02, s.position.y + spec.h / 2 - 0.02, 0.12); g.add(rim);
  }
  const b = mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.06, 10), trim); b.rotation.x = Math.PI / 2; b.position.set(0.02, 0.18, 0.16); g.add(b);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function buildHumanoid(o){
  const root = new THREE.Group();
  const body = new THREE.Group(); body.position.y = 0.95; root.add(body);
  const am = () => mat(o.armor, { metalness: 0.6, roughness: 0.38, envMapIntensity: 0.9 });
  const M = { head: am(), chest: am(), arms: am(), legs: am(), cloth: mat(o.cloth, { metalness: 0, roughness: 0.9, side: THREE.DoubleSide }) };
  const T = mat(o.trim, { metalness: 0.8, roughness: 0.3, envMapIntensity: 1.1 });
  const Cl = M.cloth;
  body.add(box(0.42, 0.22, 0.27, Cl));
  const tab = box(0.34, 0.55, 0.04, Cl); tab.position.set(0, -0.28, 0.15); body.add(tab);
  const tabB = box(0.4, 0.6, 0.04, Cl); tabB.position.set(0, -0.3, -0.15); body.add(tabB);
  const torso = new THREE.Group(); torso.position.y = 0.1; body.add(torso);
  const chest = box(0.52, 0.58, 0.32, M.chest); chest.position.y = 0.32; torso.add(chest);
  const plate = box(0.36, 0.3, 0.06, T); plate.position.set(0, 0.42, 0.17); torso.add(plate);
  const belt = box(0.55, 0.08, 0.35, T); belt.position.y = 0.04; torso.add(belt);
  [-1, 1].forEach(s => { const pd = mesh(new THREE.SphereGeometry(0.16, 10, 6, 0, TAU, 0, Math.PI / 2), M.chest); pd.scale.set(1, 0.8, 1.1); pd.position.set(s * 0.33, 0.6, 0); pd.rotation.z = s * -0.35; torso.add(pd); });
  const head = new THREE.Group(); head.position.y = 0.78; torso.add(head);
  if (o.helm === 'hood'){
    head.add(mesh(new THREE.SphereGeometry(0.15, 12, 8), mat(0x2a221b)));
    const hood = mesh(new THREE.ConeGeometry(0.22, 0.5, 10, 1, true), Cl); hood.position.y = 0.1; head.add(hood);
  } else {
    const hm = mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.32, 10), M.head); head.add(hm);
    const dome = mesh(new THREE.SphereGeometry(0.15, 10, 6, 0, TAU, 0, Math.PI / 2), M.head); dome.position.y = 0.16; head.add(dome);
    const brow = mesh(new THREE.CylinderGeometry(0.158, 0.158, 0.05, 10), T); brow.position.y = 0.04; head.add(brow);
    if (o.helm === 'crown'){
      for (let i = 0; i < 7; i++){ const a = i / 7 * TAU; const sp = mesh(new THREE.ConeGeometry(0.035, 0.32, 4), T); sp.position.set(Math.sin(a) * 0.14, 0.3, Math.cos(a) * 0.14); sp.rotation.set(Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3); head.add(sp); }
    } else { const crest = box(0.04, 0.12, 0.3, T); crest.position.y = 0.28; head.add(crest); }
  }
  const eyeMat = new THREE.MeshBasicMaterial({ color: o.eye || 0x0a0806 });
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.02), eyeMat); visor.position.set(0, 0.01, 0.15); head.add(visor);
  const capeG = new THREE.Group(); capeG.position.set(0, 0.66, -0.18); torso.add(capeG);
  const cl = o.capeLen || 1.15;
  const capeM = mesh(new THREE.PlaneGeometry(0.5, cl, 1, 4), Cl); capeM.position.y = -cl / 2; capeG.add(capeM);
  function arm(side){
    const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.position.set(side * 0.34, 0.55, 0); torso.add(g);
    const up = mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.36, 8), M.arms); up.position.y = -0.17; g.add(up);
    const fo = mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.32, 8), DARK); fo.position.y = -0.47; g.add(fo);
    const gl = mesh(new THREE.CylinderGeometry(0.085, 0.08, 0.09, 8), T); gl.position.y = -0.36; g.add(gl);
    const hand = new THREE.Group(); hand.position.y = -0.64; g.add(hand);
    return { g, hand };
  }
  const R = arm(-1), L = arm(1);
  function leg(side){
    const g = new THREE.Group(); g.position.set(side * 0.13, -0.08, 0); body.add(g);
    const th = mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.44, 8), Cl); th.position.y = -0.22; g.add(th);
    const knee = new THREE.Group(); knee.position.y = -0.44; g.add(knee);
    const sh = mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.42, 8), M.legs); sh.position.y = -0.2; knee.add(sh);
    const ft = box(0.16, 0.09, 0.28, DARK); ft.position.set(0, -0.4, 0.05); knee.add(ft);
    return { g, knee };
  }
  const LL = leg(1), LR = leg(-1);
  const ws = o.weaponSpec || { kind: 'sword', len: 1 };
  const wMat = mat(ws.col || o.metal || 0xb9b6ae, { metalness: 0.9, roughness: 0.22, emissive: 0x000000, envMapIntensity: 1.2 });
  const wGrp = buildWeapon(ws, T, wMat); R.hand.add(wGrp);
  let shieldGrp = null;
  if (o.shieldSpec){ shieldGrp = buildShield(o.shieldSpec, T); L.hand.add(shieldGrp); }
  root.scale.setScalar(o.scale || 1);
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { type: 'human', root, body, torso, head, armR: R.g, armL: L.g, handR: R.hand, handL: L.hand, legL: LL.g, legR: LR.g, kneeL: LL.knee, kneeR: LR.knee, cape: capeG, wMat, wGrp, shieldGrp, trim: T, mats: M, eyeMat, cur: basePose(), twoHand: !!o.twoHand, glow: ws.glow || 0 };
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
      if (phase === 0){ T.aRx = -2.8; T.aRy = -0.4; T.torY = -0.4; T.bodyX = -0.1; T.aLx = -1.6; T.aLy = 0.4; }
      else { T.aRx = -1.2; T.aRy = 0.2; T.torY = 0.4; T.bodyX = 0.2; T.aLx = -1.3; }
      T.lL = 0.4; T.lR = -0.3; break;
  }
  if (twoHand && name !== 'nova' && name !== 'throw'){ T.aLx = T.aRx + 0.05; T.aLy = T.aRy + (T.aRy < 0 ? 0.5 : 0.2); T.aLz = -0.3; }
}
function buildHound(o = {}){
  const root = new THREE.Group();
  const fur = mat(o.fur || 0x2c2722, { metalness: 0, roughness: 0.95 }), fur2 = mat(o.fur2 || 0x3d342c, { metalness: 0, roughness: 0.95 }), bone = mat(o.bone || 0xbdb29a, { metalness: 0, emissive: o.bone === 0xff9a4a ? 0x7a2a00 : 0 });
  const body = new THREE.Group(); body.position.y = 0.72; root.add(body);
  const t1 = mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.8, 8), fur); t1.rotation.x = Math.PI / 2; t1.position.z = 0.25; body.add(t1);
  const t2 = mesh(new THREE.CylinderGeometry(0.23, 0.2, 0.7, 8), fur2); t2.rotation.x = Math.PI / 2; t2.position.z = -0.4; body.add(t2);
  for (let i = 0; i < 4; i++){ const s = mesh(new THREE.ConeGeometry(0.05, 0.2, 4), bone); s.position.set(0, 0.3, 0.5 - i * 0.28); s.rotation.x = -0.4; body.add(s); }
  const head = new THREE.Group(); head.position.set(0, 0.18, 0.72); body.add(head);
  head.add(box(0.34, 0.3, 0.38, fur2));
  const jaw = new THREE.Group(); jaw.position.set(0, -0.08, 0.15); head.add(jaw);
  const sn = box(0.22, 0.12, 0.38, bone); sn.position.set(0, 0.06, 0.2); head.add(sn);
  const lj = box(0.2, 0.07, 0.34, fur); lj.position.set(0, -0.02, 0.17); jaw.add(lj);
  const eyeMat = new THREE.MeshBasicMaterial({ color: o.eye || 0xff5a2a });
  [-1, 1].forEach(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), eyeMat); e.position.set(s * 0.1, 0.06, 0.19); head.add(e); const ear = mesh(new THREE.ConeGeometry(0.06, 0.18, 4), fur); ear.position.set(s * 0.12, 0.2, -0.06); head.add(ear); });
  const legs = [];
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => { const g = new THREE.Group(); g.position.set(sx * 0.2, -0.12, sz * 0.48); body.add(g); const l = mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.62, 6), fur); l.position.y = -0.3; g.add(l); legs.push(g); });
  const tail = new THREE.Group(); tail.position.set(0, 0.1, -0.75); body.add(tail);
  const tl = box(0.08, 0.08, 0.55, fur2); tl.position.z = -0.26; tail.add(tl);
  let wings = null;
  if (o.wings){ // dragons: long neck spines, horns, a longer tail and two membrane wings
    const memb = new THREE.MeshStandardMaterial({ color: o.wing || 0x3a1a12, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.3 });
    const wg = new THREE.Shape(); wg.moveTo(0, 0); wg.lineTo(1.5, 0.45); wg.lineTo(1.3, -0.15); wg.lineTo(0.95, -0.05); wg.lineTo(0.7, -0.45); wg.lineTo(0.45, -0.15); wg.lineTo(0.1, -0.35); wg.closePath();
    const wgeo = new THREE.ShapeGeometry(wg); wings = [];
    [-1, 1].forEach(sd => { const g = new THREE.Group(); g.position.set(sd * 0.22, 0.22, 0.25); body.add(g); const m = new THREE.Mesh(wgeo, memb); m.castShadow = true; m.rotation.x = -Math.PI / 2; m.scale.set(sd, 1, 1); g.add(m); wings.push(g); });
    [-1, 1].forEach(sd => { const h = mesh(new THREE.ConeGeometry(0.04, 0.32, 5), bone); h.position.set(sd * 0.1, 0.24, -0.12); h.rotation.x = -0.9; head.add(h); });
    const tl2 = box(0.06, 0.06, 0.7, fur); tl2.position.z = -0.85; tail.add(tl2);
  }
  root.scale.setScalar(o.scale || 1);
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { type: 'hound', root, body, head, jaw, legs, tail, wings, eyeMat, cur: { bodyX: 0, bodyY: 0.72, head: 0, jaw: 0 } };
}
function buildRig(look){
  if (look.kind === 'hound') return buildHound(look);
  const ws = look.weapon === 'rand' ? (rnd() < 0.5 ? { kind: 'sword', len: 0.85 } : { kind: 'axe' }) : look.weapon;
  return buildHumanoid({ armor: look.armor, cloth: look.cloth, trim: look.trim, weaponSpec: ws, shieldSpec: look.shield || null, helm: look.helm, eye: look.eye, scale: look.scale, metal: look.metal, twoHand: look.twoHand, capeLen: look.capeLen });
}

// ---------- player ----------
const P = {
  pos: new V3(), yaw: Math.PI, state: 'move', t: 0, hp: 300, maxHp: 300, st: 100, maxSt: 100, stDelay: 0,
  flasks: 4, maxFlasks: 4, embers: 0, vig: 10, end: 10, str: 10, dex: 10, res: 10, lore: 10, name: 'Wanderer', origin: 'wanderer', kin: 'human', look: null, alive: true, iframe: false, blocking: false,
  kb: new V3(), atk: null, combo: 0, hitSet: new Set(), rollYaw: 0, radius: 0.42, walkPh: 0, moveAmt: 0, useDone: false, useItem: null,
  lastShrine: 0, invuln: 0, grease: 0, greaseElem: 'fire', qi: 0, swung: false, stats: null,
  rotB: 0, frostB: 0, rotT: 0, frostT: 0, warm: 0, ailT: 0, wet: false,
};
const prig = buildHumanoid({ armor: 0x8b8e93, cloth: 0x2c3442, trim: 0xb08c4a, weaponSpec: ITEMS.longsword.model, shieldSpec: ITEMS.heater.model, helm: 'knight' });
scene.add(prig.root);
const ATTRS = [['vig', 'Vigor', 'Raises maximum HP'], ['end', 'Endurance', 'Raises stamina and equip load'], ['str', 'Strength', 'Raises attack with heavy armaments'], ['dex', 'Dexterity', 'Raises attack with light and quick armaments'], ['res', 'Resolve', 'Raises poise, guard and resistance to rot and frost'], ['lore', 'Lore', 'Raises elemental attack and item discovery']];
const av = (s, k) => s[k] === undefined ? 10 : s[k];
const pLevel = (s = P) => ATTRS.reduce((t, [k]) => t + av(s, k), 0) - 59;
// how strongly each armament class scales with [Strength, Dexterity]
const WSCALE = { dagger: [0.3, 1.0], sword: [0.6, 0.6], curved: [0.3, 1.0], greatsword: [1.0, 0.3], axe: [0.8, 0.4], greataxe: [1.05, 0.2], mace: [0.9, 0.3], hammer: [1.1, 0.1], spear: [0.5, 0.85], halberd: [0.75, 0.55] };
// tabletop-style helpers: ability modifiers, d20 rolls, saving throws and armor class
const abilityMod = v => Math.floor((v - 10) / 2);
const d20 = () => 1 + Math.floor(Math.random() * 20);
function savingThrow(k, dc){ const roll = d20(), mod = abilityMod(av(P, k)) + Math.floor(pLevel() / 8), total = roll + mod; return { roll, mod, total, ok: roll === 20 || (roll !== 1 && total >= dc) }; }
const armorClass = s => 10 + Math.round((s || P.stats).abs * 20) + abilityMod(av(P, 'dex')) + ((s || P.stats).guard > 0.6 ? 2 : 0);
const scaleGrade = v => v >= 1 ? 'A' : v >= 0.8 ? 'B' : v >= 0.55 ? 'C' : v >= 0.3 ? 'D' : 'E';
const lvCost = lv => Math.round(140 * Math.pow(1.11, lv - 1));
const ROLLS = {
  Light: { dur: 0.55, spd: 11, i0: 0.03, i1: 0.42 },
  Medium: { dur: 0.62, spd: 10.5, i0: 0.03, i1: 0.4 },
  Heavy: { dur: 0.8, spd: 7.5, i0: 0.06, i1: 0.32 },
  Overloaded: null,
};
const PATK = [
  { wind: 0.15, act: 0.14, rec: 0.34, mul: 1, poise: 22, st: 17, range: 2.7, arc: 2.3, lunge: 4.5 },
  { wind: 0.13, act: 0.14, rec: 0.34, mul: 1.06, poise: 22, st: 17, range: 2.7, arc: 2.3, lunge: 4.5 },
  { wind: 0.2, act: 0.15, rec: 0.48, mul: 1.45, poise: 36, st: 22, range: 3.0, arc: 1.3, lunge: 7 },
];
const PHEAVY = { wind: 0.52, act: 0.16, rec: 0.55, mul: 2.2, poise: 75, st: 34, range: 3.0, arc: 1.6, lunge: 5, pose: 'overhead', heavy: true };
const talSlots = () => 2 + (inv.pouch1 ? 1 : 0) + (inv.pouch2 ? 1 : 0);
const upgLv = id => upg[id] || 0;
const wName = id => ITEMS[id].name + (upgLv(id) ? ' +' + upgLv(id) : '');

// Pure stat calculation, used both for the live character and for menu previews.
function computeStats(a, e){
  const w = ITEMS[e.rh] || ITEMS.longsword, sh = e.lh ? ITEMS[e.lh] : null;
  const tals = e.tal.filter(Boolean), tal = id => tals.includes(id), kin = a.kin || P.kin;
  const pieces = ['head', 'chest', 'arms', 'legs'].map(s => e[s] && ITEMS[e[s]]).filter(Boolean);
  const load = [w, sh, ...pieces, ...tals.map(t => ITEMS[t])].filter(Boolean).reduce((s, it) => s + (it.weight || 0), 0);
  const maxLoad = (45 + (a.end - 10) * 2.5) * (tal('girdle') ? 1.2 : 1) * (kin === 'dwarf' ? 1.15 : 1), loadR = load / maxLoad;
  const abs = Math.min(0.65, pieces.reduce((s, it) => s + it.abs, 0) + (tal('vigil_bell') ? 0.05 : 0));
  const lv = upgLv(w.id), reqOk = a.str >= (w.req || 0), um = 1 + lv * 0.1, sc = WSCALE[w.cls] || [0.6, 0.6], dex = av(a, 'dex'), res = av(a, 'res'), lore = av(a, 'lore');
  return {
    maxHp: Math.round((300 + (a.vig - 10) * 42) * (tal('locket') ? 1.1 : 1) * (tal('wyrm_heart') ? 1.1 : 1)),
    maxSt: 95 + (a.end - 10) * 8,
    maxLoad, load, loadR,
    rollType: loadR < 0.3 ? 'Light' : loadR < 0.7 ? 'Medium' : loadR <= 1 ? 'Heavy' : 'Overloaded',
    abs, absPct: Math.round(abs * 100),
    poise: Math.round(pieces.reduce((s, it) => s + it.poise, 0) + (tal('graven') ? 20 : 0) + (tal('drake_scale') ? 20 : 0) + (res - 10) * 1.5),
    atkPower: Math.round(w.dmg * (1 + (a.str - 10) * 0.075 * sc[0] + (dex - 10) * 0.075 * sc[1]) * um * (reqOk ? 1 : 0.6) * (tal('seal') ? 1.12 : 1) * (tal('aurenne_tear') ? 1.15 : 1)),
    elemPower: w.elem ? Math.round(w.ed * um * (1 + (lore - 10) * 0.05)) : 0, scale: sc, discovery: 100 + (lore - 10) * 3, critOn: Math.min(dex >= 30 ? 18 : dex >= 20 ? 19 : 20, kin === 'halfling' ? 19 : 20), fireRes: (tal('wyrm_heart') ? 0.5 : 1) * (kin === 'dragon' ? 0.7 : 1), orc: kin === 'orc', elem: w.elem || null, reqOk,
    guard: sh ? sh.guard : 0.4, guardPct: Math.round((sh ? sh.guard : 0.4) * 100), stab: (sh ? sh.stab : 0.6) * (1 + (res - 10) * 0.02),
    stRegen: 52 * (tal('charm') ? 1.25 : 1),
    flaskHeal: 0.48 * (tal('heart') ? 1.3 : 1),
    dmgTaken: tal('aurenne_tear') ? 1.1 : 1, rollCost: tal('hare') ? 0.7 : 1, emberMul: (tal('coin') ? 1.2 : 1) * (kin === 'human' ? 1.1 : 1),
    rotRes: (tal('fenward') ? 0.5 : 1) * Math.max(0.4, 1 - (res - 10) * 0.02), frostRes: (tal('hearthstone') ? 0.5 : 1) * (kin === 'elf' ? 0.7 : 1) * Math.max(0.4, 1 - (res - 10) * 0.02), regen: tal('mossheart') ? 3 : 0,
    knot: tal('knot'), sigil: tal('sigil'), keeper: tal('keeper'),
    weapon: w,
  };
}
function recalcStats(){
  const s = computeStats(P, eq);
  P.stats = s; P.maxHp = s.maxHp; P.maxSt = s.maxSt;
  P.hp = Math.min(P.hp, P.maxHp); P.st = Math.min(P.st, P.maxSt);
  const w = s.weapon, cls = WCLASS[w.cls] || WCLASS.sword;
  const sc = a => Object.assign({}, a, { wind: a.wind / w.spd, act: a.act / Math.sqrt(w.spd), rec: a.rec / w.spd, range: a.range + w.range, st: a.st * w.st, poise: a.poise * w.poise, lunge: a.lunge * (w.spd < 0.85 ? 0.8 : 1) });
  P.atks = PATK.map((a, i) => { const pose = cls.poses[i]; return sc(Object.assign({}, a, { pose, arc: pose === 'thrust' ? 1.1 : pose === 'sweep' ? 2.9 : pose === 'overhead' ? 1.5 : a.arc })); });
  P.heavyAtk = sc(Object.assign({}, PHEAVY, (w.cls === 'spear' ? { pose: 'thrust', arc: 1.1, lunge: 8 } : w.cls === 'halberd' ? { pose: 'sweep', arc: 2.9 } : {})));
}
function refreshPlayerLook(){
  const w = ITEMS[eq.rh] || ITEMS.longsword;
  prig.handR.remove(prig.wGrp);
  prig.wGrp = buildWeapon(w.model, prig.trim, prig.wMat); prig.handR.add(prig.wGrp);
  prig.wMat.color.setHex(w.model.col || 0xb9b6ae); prig.glow = w.model.glow || 0;
  prig.wMat.emissive.setHex(prig.glow ? prig.glow : 0); prig.wMat.emissiveIntensity = prig.glow ? 0.5 : 1;
  if (prig.shieldGrp){ prig.handL.remove(prig.shieldGrp); prig.shieldGrp = null; }
  if (eq.lh){ prig.shieldGrp = buildShield(ITEMS[eq.lh].model, prig.trim); prig.handL.add(prig.shieldGrp); }
  const L = P.look || {};
  ['head', 'chest', 'arms', 'legs'].forEach(s => prig.mats[s].color.setHex(eq[s] ? ITEMS[eq[s]].col : (L.skin || 0x3d3630)));
  prig.mats.cloth.color.setHex(eq.chest && ITEMS[eq.chest].cloth ? ITEMS[eq.chest].cloth : (L.cloth || 0x3a3228));
  if (L.cloth && (!eq.chest || eq.chest === 'wand_chest')) prig.mats.cloth.color.setHex(L.cloth);
  if (prig.trim && prig.trim.color && L.trim) prig.trim.color.setHex(L.trim);
  prig.root.scale.set(L.build || 1, 1, L.build || 1);
}
const count = id => id === 'flask' ? P.flasks : (inv[id] || 0);
const regionMul = () => ({ core: 1, fen: 1.35, heights: 1.6, city: 1.5, crown: 2.1 })[P.pos.x > DUN_X0 ? (dunAt(P.pos.x) || { macro: 'heights' }).macro : rectAt(P.pos.x, P.pos.z).id] || 1;

// ---------- enemies ----------
const enemies = [];
class Enemy {
  constructor(type, x, z, yaw = rr(0, TAU)){
    this.type = type; this.def = EDEF[type]; this.home = new V3(x, 0, z); this.homeYaw = yaw;
    this.isBoss = !!this.def.arena; this.isField = !!this.def.field;
    this.rig = buildRig(this.def.look); this.isHound = this.rig.type === 'hound';
    this.mesh = this.rig.root; this.mesh.visible = false; scene.add(this.mesh);
    this.radius = this.def.radius; this.maxHp = this.def.hp; this.mul = this.def.mul || 1;
    enemies.push(this);
    this.reset();
  }
  reset(){
    this.maxHp = Math.round(this.def.hp * WT().hp);
    this.pos = this.home.clone(); this.pos.y = H(this.pos.x, this.pos.z); this.yaw = this.homeYaw;
    this.hp = this.maxHp; this.poise = this.def.poise; this.dead = false; this.deadT = 0; this.state = this.isBoss ? 'dormant' : 'idle'; this.t = 0;
    this.cd = 0; this.atk = null; this.hitDone = false; this.aoeDone = false; this.walkPh = rr(0, 6); this.moveAmt = 0;
    this.lastHit = -99; this.dmgShow = 0; this.dmgT = -99; this.strafe = rnd() < 0.5 ? -1 : 1; this.atkSpeed = 1;
    this.phase2 = false; this.novaCd = 0; this.kb = new V3(); this.burn = 0; this.slow = 0; this.rot = 0; this.engaged = false;
    this.mesh.position.copy(this.pos); this.mesh.rotation.y = this.yaw;
    this.rig.cur = this.rig.type === 'human' ? basePose() : { bodyX: 0, bodyY: 0.72, head: 0, jaw: 0 };
    if (this.isHound){ this.rig.body.rotation.z = 0; this.rig.body.position.y = 0.72; }
    if (this.rig.wMat) this.rig.wMat.emissive.setHex(this.rig.glow || 0);
    this.rig.eyeMat.color.setHex(this.def.look.eye);
    if (this.def.unique && felled.has(this.type)){ this.dead = true; this.deadT = 99; this.state = 'dead'; this.mesh.visible = false; }
  }
  setState(s){ this.state = s; this.t = 0; }
  startAttack(key){
    this.atk = ATK[key]; this.atkKey = key; this.setState('attack'); this.hitDone = false; this.aoeDone = false;
    if (this.def.moves && key === this.def.moves.nova) this.novaCd = 9;
    if (this.isHound && rnd() < 0.5) sfx.growl();
  }
  pickAttack(dist){
    const d = this.def;
    if (this.isBoss){
      const m = d.moves;
      if (this.phase2 && this.novaCd <= 0 && dist < 8 && rnd() < 0.45) return m.nova;
      if (dist > 8) return m.far2 && rnd() < 0.5 ? m.far2 : m.far;
      return pick(dist < 5.5 ? m.near : m.mid);
    }
    if (d.melee && dist < 3.6) return d.melee;
    const pool = d.engage < 6 && dist > 4 ? d.atks.filter(k => ATK[k].bolt) : d.atks;
    return pick(pool.length ? pool : d.atks);
  }
  takeHit(dmg, poiseDmg, heavy, elem, elemDmg = 0){
    if (this.dead) return 0;
    const fam = FAMILY[this.def.fam], weak = !!(elem && fam && fam.weak === elem);
    if (weak){ elemDmg = elemDmg * 1.6 + dmg * 0.15; if (now - (this.weakT || -9) > 4){ this.weakT = now; showToast('Weakness: ' + ELEM[elem].name, 1.2); } }
    dmg = Math.round((dmg + elemDmg) * rr(0.95, 1.05));
    this.hp -= dmg; this.poise -= poiseDmg; this.lastHit = now;
    if (now - this.dmgT > 1.4) this.dmgShow = 0;
    this.dmgShow += dmg; this.dmgT = now;
    if (this.state === 'idle' || this.state === 'return') this.setState('chase');
    const s = this.rig.root.scale.x;
    const chest = this.pos.clone(); chest.y += (this.isHound ? 0.75 : 1.3) * s;
    burst(chest, heavy ? 26 : 16, 5, C_BLOOD, 0.6, 12, 1);
    burst(chest, elem ? 14 : 8, 7, elem ? elemCol(elem) : C_SPARK, elem ? 0.7 : 0.3, elem === 'frost' ? 6 : elem ? -2 : 4, 0.5);
    if (elem === 'fire') this.burn = 3;
    if (elem === 'frost') this.slow = 3;
    if (elem === 'rot' && rnd() < 0.4) this.rot = 6;
    if (this.hp <= 0){ this.die(); return dmg; }
    if (this.poise <= 0){
      this.poise = this.def.poise; this.setState('stagger'); this.stagDur = this.isBoss || this.isField ? 1.6 : 1.0; this.atk = null;
      if (this.rig.wMat) this.rig.wMat.emissive.setHex(this.rig.glow || 0);
      if (this.def.stagger) showToast(this.def.stagger, 1.2);
    } else if (!this.isBoss && this.state !== 'attack' && this.def.poise < 100){ this.setState('stagger'); this.stagDur = 0.32; }
    if ((this.isBoss || this.isField) && !this.phase2 && this.hp < this.maxHp * 0.5){
      this.phase2 = true; this.setState('roar'); this.atk = null; this.atkSpeed = 1.18;
      if (this.def.look.eye2) this.rig.eyeMat.color.setHex(this.def.look.eye2);
      if (this.def.phase2) showToast(this.def.phase2, 2.5);
    }
    return dmg;
  }
  die(){
    this.dead = true; this.deadT = 0; this.state = 'dead'; kills++;
    slain[this.type] = (slain[this.type] || 0) + 1; felled.add(this.type);
    if (this.rig.wMat) this.rig.wMat.emissive.setHex(0);
    gainEmbers(Math.round(this.def.embers * (P.stats ? P.stats.emberMul : 1) * WT().ember)); sfx.kill();
    const c = this.pos.clone(); c.y += 1;
    const big = this.isBoss || this.isField;
    burst(c, big ? 120 : 30, big ? 6 : 3, C_EMBER, big ? 2.2 : 1.2, -1.5, 1);
    if (this.def.drops){ const dm = (P.stats ? P.stats.discovery / 100 : 1) * WT().drop; for (const [id, p] of this.def.drops){ if (rnd() < p * dm){ spawnDrop(id, 1, this.pos.x, this.pos.z); break; } } }
    if (this.def.once && !looted.has(this.type)){
      looted.add(this.type);
      const items = this.def.once;
      if (big) setTimeout(() => onUniqueDefeated(this, items), 1200);
      else setTimeout(() => items.forEach(id => obtain(id)), 900);
    } else if (big) setTimeout(() => onUniqueDefeated(this, []), 1200);
    if (lockT === this){ lockT = SET.lockSwitch ? findLockTarget(this) : null; }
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
    const slowK = this.slow > 0 ? 0.65 : 1;
    this.cd -= dt; this.novaCd -= dt; this.slow -= dt;
    if (this.burn > 0){ this.burn -= dt; this.hp -= 9 * this.mul * dt; if (rnd() < 0.5) spawnP(this.pos.x + rr(-.4, .4), this.pos.y + rr(0.4, 1.6), this.pos.z + rr(-.4, .4), 0, rr(1, 2), 0, 0.6, C_FIRE, -1); }
    if (this.rot > 0){ this.rot -= dt; this.hp -= Math.max(5, this.maxHp * 0.012) * dt; if (rnd() < 0.3) spawnP(this.pos.x + rr(-.4, .4), this.pos.y + rr(0.4, 1.6), this.pos.z + rr(-.4, .4), 0, rr(0.3, 0.8), 0, 0.9, ELEM.rot.rgb, -0.3); }
    if (this.slow > 0 && rnd() < 0.3) spawnP(this.pos.x + rr(-.4, .4), this.pos.y + rr(0.4, 1.6), this.pos.z + rr(-.4, .4), 0, -0.4, 0, 0.8, ELEM.frost.rgb, 0.5);
    if (this.hp <= 0){ this.hp = 0; this.die(); return; }
    if (now - this.lastHit > 2.5) this.poise = Math.min(d.poise, this.poise + d.poise * 0.25 * dt);
    const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, dist = Math.hypot(dx, dz), toYaw = Math.atan2(dx, dz);
    const distHome = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z);
    let spd = 0, mYaw = this.yaw;
    this.t += dt;
    this.engaged = this.state === 'chase' || this.state === 'attack' || this.state === 'stagger' || this.state === 'roar';
    switch (this.state){
      case 'dormant': break;
      case 'intro': if (this.t > 1.8) this.setState('chase'); this.yaw = turnTo(this.yaw, toYaw, dt); break;
      case 'idle':
        if (P.alive && dist < d.aggro && Math.abs(P.pos.y - this.pos.y) < 10){ this.setState('chase'); if (this.isHound) sfx.growl(); if (this.isField) this.setState('roar'); }
        break;
      case 'chase': {
        if (!P.alive || (!this.isBoss && distHome > d.leash)){ this.setState('return'); break; }
        this.yaw = turnTo(this.yaw, toYaw, d.turn * dt);
        const facing = Math.abs(angDiff(toYaw, this.yaw)) < 0.7;
        if (this.cd <= 0 && dist > 8.5 && dist < 18 && facing && rnd() < dt * 1.4){
          if (this.isBoss){ this.startAttack(d.moves.far2 && rnd() < 0.5 ? d.moves.far2 : d.moves.far); break; }
          const rng = d.atks.filter(k => ATK[k].bolt); if (rng.length && d.engage < 6){ this.startAttack(pick(rng)); break; }
        }
        if (dist < d.engage + 0.5 && this.cd <= 0 && facing){ this.startAttack(this.pickAttack(dist)); break; }
        if (dist > d.engage * 0.9) spd = dist > 9 ? d.run : d.speed;
        else { spd = d.speed * 0.45; mYaw = this.yaw + Math.PI / 2 * this.strafe; if (rnd() < dt * 0.4) this.strafe *= -1; }
        if (d.engage > 6 && dist < 4) { spd = d.speed; mYaw = this.yaw + Math.PI; }
        break;
      }
      case 'attack': spd = this.updAttack(dt * slowK, toYaw, dist); break;
      case 'stagger': if (this.t > this.stagDur){ this.setState('chase'); this.cd = 0.2; } break;
      case 'roar':
        if (this.t < 0.1 && (this.isBoss || this.isField)) sfx.boom();
        if (rnd() < 0.7) spawnP(this.pos.x + rr(-1.5, 1.5), this.pos.y + rr(1, 5), this.pos.z + rr(-1.5, 1.5), rr(-2, 2), rr(2, 5), rr(-2, 2), 1, this.def.elem ? elemCol(this.def.elem) : C_EMBER, -1);
        if (this.t > 0.6 && this.t < 0.7){ shockRing(this.pos.x, this.pos.z, 9, 0xff8a3a); camShake(0.6); }
        if (this.t > 2.0){ this.setState('chase'); this.cd = 0.3; }
        break;
      case 'return':
        mYaw = Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z); this.yaw = turnTo(this.yaw, mYaw, d.turn * dt); spd = d.speed;
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.3 * dt);
        if (distHome < 1.5){ this.setState('idle'); this.hp = this.maxHp; this.phase2 = false; this.atkSpeed = 1; this.rig.eyeMat.color.setHex(d.look.eye); }
        if (P.alive && dist < d.aggro * 0.6) this.setState('chase');
        break;
    }
    spd *= slowK;
    const ox = this.pos.x, oz = this.pos.z;
    if (spd > 0){ this.pos.x += Math.sin(mYaw) * spd * dt; this.pos.z += Math.cos(mYaw) * spd * dt; }
    this.pos.x += this.kb.x * dt; this.pos.z += this.kb.z * dt; this.kb.multiplyScalar(Math.exp(-dt * 8));
    this.moveAmt = lerp(this.moveAmt, spd > 0.1 && this.state !== 'attack' ? 1 : 0, 1 - Math.exp(-dt * 10));
    this.walkPh += dt * spd * 2.3 / this.rig.root.scale.x;
    collide(this.pos, this.radius, false);
    keepWalkable(this.pos, ox, oz);
    this.pos.y = H(this.pos.x, this.pos.z);
    this.mesh.position.copy(this.pos); this.mesh.rotation.y = this.yaw;
    this.animate(dt, spd > d.speed + 0.5);
  }
  updAttack(dt, toYaw, dist){
    const a = this.atk, d = this.def, t = this.t * this.atkSpeed;
    let spd = 0;
    const W = a.wind, A = W + a.act, R = A + a.rec, wm = this.rig.wMat;
    const ec = d.elem ? new THREE.Color(ELEM[d.elem].col) : new THREE.Color(0.55, 0.3, 0.08);
    if (t < W){
      this.yaw = turnTo(this.yaw, toYaw, d.turn * (this.isBoss ? 0.75 : 0.9) * dt);
      const g = sstep(W * 0.45, W, t);
      if (wm) wm.emissive.setRGB(ec.r * g * 0.6, ec.g * g * 0.6, ec.b * g * 0.6);
      if (a.pose === 'nova' && rnd() < 0.9){ const an = rr(0, TAU), rad = rr(4, 8); spawnP(this.pos.x + Math.cos(an) * rad, this.pos.y + rr(0.2, 3), this.pos.z + Math.sin(an) * rad, -Math.cos(an) * rad * 1.2, rr(0, 1), -Math.sin(an) * rad * 1.2, 0.7, d.elem ? elemCol(d.elem) : C_EMBER, 0, 0); }
      if (a.bolt && rnd() < 0.6){ const hp = new V3(); this.rig.handR.getWorldPosition(hp); spawnP(hp.x + rr(-.2, .2), hp.y + rr(-.2, .2), hp.z + rr(-.2, .2), 0, rr(0.2, 0.8), 0, 0.5, elemCol(d.elem), 0); }
    } else if (t < A){
      if (wm) wm.emissive.setRGB(ec.r * 0.55, ec.g * 0.55, ec.b * 0.55);
      if (!this.aoeDone){
        this.aoeDone = true;
        if (a.bolt){ fireBolts(this, a.bolt); }
        else if (a.breath){ sfx.fire(); camShake(0.5); }
        else if (a.aoe){
          const cx = this.pos.x + Math.sin(this.yaw) * a.aoe.dist, cz = this.pos.z + Math.cos(this.yaw) * a.aoe.dist;
          shockRing(cx, cz, a.aoe.r, d.elem === 'frost' ? 0x9fd0f0 : d.elem === 'rot' ? 0x9ab04a : 0xffb35c); sfx.boom(); camShake(this.isBoss ? 0.9 : 0.4);
          burst(new V3(cx, H(cx, cz) + 0.3, cz), 40, 8, d.elem ? elemCol(d.elem) : C_EMBER, 0.8, 10, 3);
          if (Math.hypot(P.pos.x - cx, P.pos.z - cz) < a.aoe.r + P.radius) hurtPlayer(a.aoe.dmg * this.mul, new V3(cx, 0, cz), true, d.elem, (d.sb || 0) * 1.5);
        } else if (a.pose !== 'bite') (this.isBoss || this.isField ? sfx.heavy : sfx.swing)();
      }
      if (a.breath){
        const hp = this.rig.head.getWorldPosition(new V3()), B = a.breath, ec2 = elemCol(d.elem || 'fire');
        for (let i = 0; i < 6; i++){ const an = this.yaw + rr(-B.arc / 2, B.arc / 2), sp = rr(B.range * 0.8, B.range * 1.4); spawnP(hp.x, hp.y, hp.z, Math.sin(an) * sp, rr(-1, 1.5), Math.cos(an) * sp, rr(0.5, 0.9), rnd() < 0.3 ? C_SPARK : ec2, -1, 0.5); }
        if (!this.hitDone && dist < B.range + P.radius && Math.abs(angDiff(toYaw, this.yaw)) < B.arc / 2){
          this.hitDone = true;
          const sv = savingThrow('res', B.dc);
          hurtPlayer(B.dmg * this.mul * (sv.ok ? 0.5 : 1), this.pos, true, d.elem, d.sb || 0);
          showToast(`Resolve save: d20 ${sv.roll} ${sv.mod >= 0 ? '+' : ''}${sv.mod} = ${sv.total} vs DC ${B.dc} · ${sv.ok ? 'half damage' : 'failed'}`, 2.2);
        }
        this.yaw = turnTo(this.yaw, toYaw, 0.6 * dt);
      }
      if (dist >= this.radius + P.radius + 0.4) spd = a.lunge * (1 - (t - W) / a.act * 0.5);
      if (!this.hitDone && a.dmg > 0 && this.inArc(a.range * (this.isBoss ? 1 : this.rig.root.scale.x > 1.2 ? 1.15 : 1), a.arc)){ this.hitDone = true; hurtPlayer(a.dmg * this.mul, this.pos, this.isBoss || this.isField || a.dmg > 90 || a.pose === 'overhead', d.elem, d.sb || 0); }
    } else if (t < R){
      if (wm){ wm.emissive.multiplyScalar(Math.exp(-dt * 6)); }
    } else {
      if (wm) wm.emissive.setHex(this.rig.glow || 0);
      if (a.next && rnd() < (this.isBoss || this.isField ? (this.phase2 ? 0.75 : 0.35) : a.chain)){ this.startAttack(a.next); return 0; }
      if (this.isBoss && this.phase2 && rnd() < 0.3 && dist < 7){ this.startAttack(d.moves.quick); return 0; }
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
      if (r.wings){ const fl = this.state === 'attack' || this.state === 'roar' ? Math.sin(now * 9) * 0.6 : Math.sin(now * 1.6) * 0.12 - 0.5; r.wings[0].rotation.z = fl; r.wings[1].rotation.z = -fl; }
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
    if (this.def.look.hunch){ T.bodyX = 0.18; T.head = -0.15; T.aRx = 0.3; T.aLx = 0.1; T.hR = -0.4; }
    if (r.twoHand){ T.aLz = -0.2; T.hR = -0.9; T.aRx = -0.4; T.aLx = -0.35; T.aLy = -0.5; }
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

// ---------- projectiles ----------
const projectiles = [];
const potGeo = new THREE.SphereGeometry(0.16, 10, 8);
const POT_MAT = { pot: mat(0x8a6a4a, { metalness: 0 }), rime_pot: mat(0x9fc8e0, { metalness: 0.1, roughness: 0.4 }), rot_pot: mat(0x6a7a3a, { metalness: 0 }) };
const POT_ELEM = { pot: 'fire', rime_pot: 'frost', rot_pot: 'rot' };
function throwPot(kind){
  const start = P.pos.clone(); start.y += 1.8;
  start.x += Math.sin(P.yaw) * 0.5; start.z += Math.cos(P.yaw) * 0.5;
  let dist = 10;
  if (lockT && !lockT.dead) dist = clamp(Math.hypot(lockT.pos.x - P.pos.x, lockT.pos.z - P.pos.z), 3, 18);
  const T = 0.75, g = 22, hs = dist / T;
  const vel = new V3(Math.sin(P.yaw) * hs, (g * T) / 2 - 1.2 / T, Math.cos(P.yaw) * hs);
  const m = mesh(potGeo, POT_MAT[kind] || POT_MAT.pot); m.position.copy(start); scene.add(m);
  projectiles.push({ m, vel, g, life: 3, elem: POT_ELEM[kind] || 'fire' });
}
const boltGeo = new THREE.SphereGeometry(0.22, 12, 8);
const eBolts = [];
function fireBolts(e, b){
  const o = new V3(); e.rig.handR.getWorldPosition(o); o.y = Math.max(o.y, e.pos.y + 1.2);
  const tx = P.pos.x - o.x, ty = P.pos.y + 1.1 - o.y, tz = P.pos.z - o.z, base = Math.atan2(tx, tz), hd = Math.hypot(tx, tz);
  const n = b.n || 1, el = e.def.elem || 'fire';
  sfx.cast();
  for (let i = 0; i < n; i++){
    const yaw = base + (i - (n - 1) / 2) * (b.spread || 0);
    const v = new V3(Math.sin(yaw) * b.spd, ty / Math.max(1, hd) * b.spd, Math.cos(yaw) * b.spd);
    const m = new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(ELEM[el].col).multiplyScalar(1.6) }));
    m.position.copy(o); scene.add(m);
    eBolts.push({ m, v, life: 3, dmg: b.dmg * e.mul, elem: el, sb: (e.def.sb || 0) * 0.8, src: e });
  }
}
function updateProjectiles(dt){
  for (let i = projectiles.length - 1; i >= 0; i--){
    const p = projectiles[i];
    p.vel.y -= p.g * dt; p.m.position.addScaledVector(p.vel, dt); p.life -= dt;
    spawnP(p.m.position.x, p.m.position.y, p.m.position.z, 0, 0.5, 0, 0.4, elemCol(p.elem), 0);
    const pos = p.m.position;
    const hitE = enemies.find(e => !e.dead && e.state !== 'dormant' && Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < e.radius + 0.4 && pos.y < e.pos.y + (e.isBoss ? 5 : 2));
    if (pos.y < H(pos.x, pos.z) + 0.1 || hitE || p.life <= 0){
      scene.remove(p.m); projectiles.splice(i, 1);
      const col = p.elem === 'frost' ? 0x9fd0f0 : p.elem === 'rot' ? 0x9ab04a : 0xff7a2a;
      shockRing(pos.x, pos.z, 3.2, col); (p.elem === 'frost' ? sfx.frost : sfx.fire)(); sfx.boom(); camShake(0.25);
      burst(new V3(pos.x, H(pos.x, pos.z) + 0.4, pos.z), 50, 6, elemCol(p.elem), 0.9, p.elem === 'frost' ? 4 : -3, 3);
      const base = 85 * regionMul();
      for (const e of enemies){
        if (e.dead || e.state === 'dormant') continue;
        if (Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < 3.2 + e.radius){ e.takeHit(base, 25, false, p.elem); if (p.elem === 'rot') e.rot = 8; }
      }
    }
  }
  for (let i = eBolts.length - 1; i >= 0; i--){
    const b = eBolts[i];
    b.m.position.addScaledVector(b.v, dt); b.life -= dt;
    const pos = b.m.position;
    spawnP(pos.x + rr(-.1, .1), pos.y + rr(-.1, .1), pos.z + rr(-.1, .1), 0, 0, 0, 0.35, elemCol(b.elem), 0);
    const dp = Math.hypot(pos.x - P.pos.x, pos.z - P.pos.z), hitP = P.alive && dp < P.radius + 0.35 && pos.y > P.pos.y && pos.y < P.pos.y + 2.2;
    if (hitP || pos.y < H(pos.x, pos.z) || b.life <= 0){
      scene.remove(b.m); b.m.material.dispose(); eBolts.splice(i, 1);
      burst(pos, 18, 4, elemCol(b.elem), 0.5, 2, 1);
      if (hitP) hurtPlayer(b.dmg, b.src.pos, false, b.elem, b.sb);
    }
  }
}

// ---------- camera ----------
const cam = { yaw: Math.PI, pitch: 0.26, shake: 0, tgt: new V3(), look: new V3() };
function camShake(a){ cam.shake = Math.max(cam.shake, a); }
const mouse = { dx: 0, dy: 0, block: false };
const keys = {};
const padIn = { mx: 0, mz: 0, lx: 0, ly: 0, block: false, sprint: false };
function updateCamera(dt){
  const sens = 0.00052 * SET.sens;
  cam.yaw -= mouse.dx * sens * (SET.invX ? -1 : 1); cam.pitch += mouse.dy * sens * (SET.invY ? -1 : 1); mouse.dx = mouse.dy = 0;
  const ps = 0.42 * SET.sens * dt;
  cam.yaw -= padIn.lx * ps * (SET.invX ? -1 : 1); cam.pitch += padIn.ly * ps * 0.6 * (SET.invY ? -1 : 1);
  if (keys.arrowleft) cam.yaw += dt * 2.4; if (keys.arrowright) cam.yaw -= dt * 2.4;
  if (keys.arrowup) cam.pitch -= dt * 1.5; if (keys.arrowdown) cam.pitch += dt * 1.5;
  const lt = lockT && !lockT.dead ? lockT : null;
  const big = lt && (lt.isBoss || lt.rig.root.scale.x > 1.4);
  if (lt){
    cam.yaw += angDiff(Math.atan2(lt.pos.x - P.pos.x, lt.pos.z - P.pos.z), cam.yaw) * (1 - Math.exp(-dt * 7));
    cam.pitch = lerp(cam.pitch, big ? 0.34 : 0.24, 1 - Math.exp(-dt * 3));
  }
  cam.pitch = clamp(cam.pitch, -0.35, 1.1);
  cam.tgt.lerp(new V3(P.pos.x, P.pos.y + 1.6, P.pos.z), 1 - Math.exp(-dt * 12));
  const d = [5.0, 6.2, 7.6][SET.camDist] * (big ? 1.35 : 1) * (fightA ? 1.12 : 1);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const x = cam.tgt.x - Math.sin(cam.yaw) * cp * d, z = cam.tgt.z - Math.cos(cam.yaw) * cp * d;
  const y = Math.max(cam.tgt.y + sp * d, H(x, z) + 0.5, WATER_Y + 0.3);
  const lookAt = cam.tgt.clone();
  if (lt){ const tc = lt.pos.clone(); tc.y += lt.isBoss ? 3 : 1.1 * lt.rig.root.scale.x; lookAt.lerp(tc, 0.25); }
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
function hurtPlayer(dmg, src, heavy, elem, sb = 0){
  if (!P.alive || P.invuln > 0 || P.iframe) return;
  const s = P.stats;
  dmg *= (SET.foeDmg ? 0.66 : 1) * s.dmgTaken * WT().dmg * (elem === 'fire' ? s.fireRes : 1);
  const yawTo = Math.atan2(src.x - P.pos.x, src.z - P.pos.z);
  const chest = P.pos.clone(); chest.y += 1.3;
  const blocked = P.blocking && Math.abs(angDiff(yawTo, P.yaw)) < 1.5;
  if (blocked){
    P.st -= (dmg * 0.6 + 6) / s.stab; P.stDelay = 0.9; sfx.clang(); rumble(0.3, 90);
    burst(chest.clone().add(new V3(Math.sin(P.yaw) * 0.4, 0, Math.cos(P.yaw) * 0.4)), 14, 6, C_SPARK, 0.35, 6, 1);
    P.kb.set(-Math.sin(yawTo) * (heavy ? 7 : 4), 0, -Math.cos(yawTo) * (heavy ? 7 : 4));
    if (P.st <= 0){ P.st = 0; P.hp -= dmg * 0.4 * (1 - s.abs); setPState('guardbreak'); showToast('Guard broken', 1.2); }
    else P.hp -= dmg * (1 - s.guard) * (1 - s.abs);
    camShake(0.25);
  } else {
    P.hp -= dmg * (1 - s.abs);
    if (heavy || dmg > s.poise * 1.6){ setPState('hit'); P.yaw = turnTo(P.yaw, yawTo, 1.2); }
    P.kb.set(-Math.sin(yawTo) * (heavy ? 9 : 5), 0, -Math.cos(yawTo) * (heavy ? 9 : 5));
    sfx.hurt(); burst(chest, 22, 4, C_BLOOD, 0.7, 12, 1); camShake(heavy ? 0.7 : 0.4);
    flashHurt(); hitstop = heavy ? 0.09 : 0.05; rumble(heavy ? 1 : 0.6, heavy ? 260 : 150);
  }
  if (sb && (elem === 'rot' || elem === 'frost')) buildAilment(elem, sb * (blocked ? 0.35 : 1));
  P.hp = Math.round(P.hp);
  if (P.hp <= 0){ P.hp = 0; killPlayer(); }
}
function buildAilment(elem, sb){
  const s = P.stats; P.ailT = now;
  if (elem === 'rot' && P.rotT <= 0){
    P.rotB += sb * s.rotRes;
    if (P.rotB >= 100){ P.rotB = 0; P.rotT = 9; sfx.ail(); showToast('Rot takes hold', 1.6); burst(new V3(P.pos.x, P.pos.y + 1.2, P.pos.z), 30, 3, ELEM.rot.rgb, 1, -1, 1); }
  } else if (elem === 'frost' && P.warm <= 0){
    P.frostB += sb * s.frostRes;
    if (P.frostB >= 100){
      P.frostB = 0; P.frostT = 12; sfx.frost(); showToast('Frostbite', 1.6);
      P.hp -= Math.round(P.maxHp * 0.12 + 30); flashHurt(); rumble(0.8, 220);
      burst(new V3(P.pos.x, P.pos.y + 1.2, P.pos.z), 40, 4, ELEM.frost.rgb, 1, 3, 2);
    }
  }
}
function cureAilments(){ P.rotB = P.frostB = 0; P.rotT = P.frostT = 0; }
function setPState(s){ P.state = s; P.t = 0; }
function startPAttack(a, combo){
  P.atk = a; P.combo = combo; setPState('attack'); P.hitSet.clear(); P.st -= a.st; P.stDelay = 0.65;
  if (lockT && !lockT.dead) P.yaw = Math.atan2(lockT.pos.x - P.pos.x, lockT.pos.z - P.pos.z);
  else { const mv = readMove(); if (mv.len > 0.2) P.yaw = Math.atan2(mv.x, mv.z); }
  P.swung = false;
}
function startRoll(yaw){
  if (!ROLLS[P.stats.rollType]){ showToast('Too heavily burdened to roll', 1.4); return; }
  P.rollYaw = yaw; P.roll = ROLLS[P.stats.rollType]; setPState('roll'); P.st -= 22 * P.stats.rollCost; P.stDelay = 0.6; sfx.roll();
  if (P.wet) sfx.splash();
}
function useQuick(){
  const id = eq.quick[P.qi];
  if (!id) return;
  if (count(id) <= 0){ showToast(id === 'flask' ? 'Your flask is empty' : 'You have none left', 1.4); return; }
  P.useItem = id; P.useDone = false;
  setPState(POT_ELEM[id] ? 'throw' : 'use');
}
function applyItem(id){
  const c = P.pos.clone(); c.y += 1;
  switch (id){
    case 'flask': P.flasks--; P.hp = Math.min(P.maxHp, P.hp + Math.round(P.maxHp * P.stats.flaskHeal)); if (P.stats.keeper){ P.st = P.maxSt; cureAilments(); } sfx.heal(); burst(c, 30, 2, C_EMBER, 1, -2, 1); break;
    case 'moss': inv.moss--; P.hp = Math.min(P.maxHp, P.hp + 120); sfx.heal(); burst(c, 20, 2, C_GOLD, 1, -2, 1); break;
    case 'crown_moss': inv.crown_moss--; P.hp = Math.min(P.maxHp, P.hp + 320); sfx.heal(); burst(c, 30, 2, C_GOLD, 1, -2, 1); break;
    case 'shard': inv.shard--; gainEmbers(250); burst(c, 30, 3, C_EMBER, 1, -2, 1); break;
    case 'knight_ember': inv.knight_ember--; gainEmbers(900); burst(c, 40, 3, C_EMBER, 1, -2, 1); break;
    case 'crown_ember': inv.crown_ember--; gainEmbers(3000); burst(c, 60, 3, C_GOLD, 1, -2, 1); break;
    case 'salve': inv.salve--; P.rotB = 0; P.rotT = 0; sfx.heal(); burst(c, 20, 2, ELEM.rot.rgb, 1, -2, 1); showToast('Rot cured', 1.2); break;
    case 'draught': inv.draught--; P.frostB = 0; P.frostT = 0; P.warm = 60; sfx.fire(); burst(c, 20, 2, C_FIRE, 1, -2, 1); showToast('Warmth spreads through you', 1.4); break;
    case 'grease': case 'rime_grease': case 'gold_resin':
      inv[id]--; P.grease = 40; P.greaseElem = id === 'grease' ? 'fire' : id === 'rime_grease' ? 'frost' : 'radiant'; (id === 'rime_grease' ? sfx.frost : sfx.fire)(); burst(c, 25, 2, elemCol(P.greaseElem), 0.8, -2, 1); break;
    case 'pot': case 'rime_pot': case 'rot_pot': inv[id]--; throwPot(id); break;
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
  x += padIn.mx; z += padIn.mz;
  const l = Math.hypot(x, z); if (l > 1){ x /= l; z /= l; }
  const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
  return { x: fx * z - fz * x, z: fz * z + fx * x, len: Math.min(1, l) };
}
function keepWalkable(p, ox, oz){
  if (walkable(p.x, p.z)) return;
  if (walkable(p.x, oz)){ p.z = oz; return; }
  if (walkable(ox, p.z)){ p.x = ox; return; }
  p.x = ox; p.z = oz;
}
function updatePlayer(dt){
  P.t += dt; P.iframe = false; P.blocking = false; if (P.invuln > 0) P.invuln -= dt;
  const S = P.stats, over = S.rollType === 'Overloaded';
  if (P.grease > 0){
    P.grease -= dt; const g = 0.4 + Math.sin(now * 12) * 0.1, ec = elemCol(P.greaseElem);
    prig.wMat.emissive.setRGB(g * ec[0] * 1.3, g * ec[1] * 1.3, g * ec[2] * 1.3);
    if (rnd() < 0.6){ const wp = new V3(); prig.wGrp.getWorldPosition(wp); spawnP(wp.x + rr(-.3, .3), wp.y + rr(-.4, .2), wp.z + rr(-.3, .3), 0, rr(0.5, 1.5), 0, 0.5, ec, -1); }
    if (P.grease <= 0) prig.wMat.emissive.setHex(prig.glow || 0);
  }
  // ailments
  if (now - P.ailT > 2){ P.rotB = Math.max(0, P.rotB - dt * 7); P.frostB = Math.max(0, P.frostB - dt * 7); }
  if (P.rotT > 0 && P.alive){ P.rotT -= dt; P.hp -= P.maxHp * 0.016 * dt; if (rnd() < 0.3) spawnP(P.pos.x + rr(-.3, .3), P.pos.y + rr(0.4, 1.6), P.pos.z + rr(-.3, .3), 0, rr(0.3, 0.8), 0, 0.9, ELEM.rot.rgb, -0.3); if (P.hp <= 0){ P.hp = 0; killPlayer(); return; } }
  if (P.frostT > 0) P.frostT -= dt;
  if (P.warm > 0) P.warm -= dt;
  if (S.regen && P.alive && P.hp < P.maxHp){ P.hp = Math.min(P.maxHp, P.hp + S.regen * dt); }
  const mv = readMove(), hasMove = mv.len > 0.12, mYaw = Math.atan2(mv.x, mv.z);
  const lt = lockT && !lockT.dead ? lockT : null;
  const yawLock = lt ? Math.atan2(lt.pos.x - P.pos.x, lt.pos.z - P.pos.z) : 0;
  const blockHeld = mouse.block || keys.l || touchBlock || padIn.block;
  if (P.stDelay > 0) P.stDelay -= dt;
  else if (P.state !== 'roll' && P.state !== 'attack') P.st = Math.min(P.maxSt, P.st + (blockHeld ? S.stRegen * 0.4 : S.stRegen) * (P.frostT > 0 ? 0.5 : 1) * dt);
  P.wet = H(P.pos.x, P.pos.z) < WATER_Y - 0.08 && P.pos.x < -230;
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
      const sprint = (keys.shift || padIn.sprint) && hasMove && P.st > 1 && !P.blocking && !over;
      spd = hasMove ? (sprint ? 7.4 : P.blocking ? 2.3 : over ? 2.4 : 4.5) * mv.len : 0;
      if (P.wet) spd *= 0.78;
      if (sprint){ P.st -= 15 * dt; P.stDelay = 0.35; running = true; }
      if (lt && !sprint){ P.yaw = turnTo(P.yaw, yawLock, 12 * dt); dYaw = mYaw; }
      else if (hasMove){ P.yaw = turnTo(P.yaw, mYaw, 11 * dt); dYaw = mYaw; }
      P.walkPh += dt * spd * 2.4;
      P.moveAmt = lerp(P.moveAmt, hasMove ? 1 : 0, 1 - Math.exp(-dt * 10));
      walkPose(T, P.walkPh, P.moveAmt * Math.min(1, spd / 4.5 + 0.2), running);
      if (P.blocking){ T.aLx = -1.4; T.aLy = -0.55; T.aLz = 0; T.torY = 0.25; T.aRx = -0.2; T.bodyX += 0.08; }
      if (!hasMove && !P.blocking) T.bodyY = 0.95 + Math.sin(now * 2) * 0.008;
      if (P.wet && spd > 1 && rnd() < 0.4) spawnP(P.pos.x + rr(-.3, .3), WATER_Y + 0.05, P.pos.z + rr(-.3, .3), rr(-.6, .6), rr(1, 2), rr(-.6, .6), 0.5, [0.55, 0.62, 0.6], 9);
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
        const elem = P.grease > 0 ? P.greaseElem : S.elem;
        for (const e of enemies){
          if (e.dead || P.hitSet.has(e) || e.state === 'dormant') continue;
          const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz);
          if (d - e.radius < a.range && Math.abs(angDiff(Math.atan2(dx, dz), P.yaw)) < a.arc / 2){
            P.hitSet.add(e);
            const mul = a.mul * (P.grease > 0 ? 1.1 : 1) * (S.knot && P.hp < P.maxHp * 0.4 ? 1.2 : 1) * (S.orc && P.hp < P.maxHp * 0.4 ? 1.15 : 1) * (a.heavy && S.sigil ? 1.2 : 1);
            const ed = (S.elemPower + (P.grease > 0 ? 16 * regionMul() : 0)) * a.mul;
            const crit = d20() >= (S.critOn || 20);
            if (crit){ showToast('Critical hit · natural ' + (S.critOn < 20 ? S.critOn + '+' : '20'), 0.9); hitstop = 0.12; }
            e.takeHit(S.atkPower * mul * (crit ? 2 : 1), a.poise * (crit ? 1.5 : 1), a.heavy || crit, elem, ed * (crit ? 2 : 1));
            if (!e.isBoss && e.rig.root.scale.x < 1.4) e.kb.set(Math.sin(P.yaw) * (a.heavy ? 6 : 3), 0, Math.cos(P.yaw) * (a.heavy ? 6 : 3));
            sfx.hit(); hitstop = a.heavy ? 0.1 : 0.055; camShake(a.heavy ? 0.45 : 0.2); rumble(a.heavy ? 0.5 : 0.25, 80);
          }
        }
      }
      attackPose(T, a.pose, ph, clamp(u, 0, 1), false);
      if (a.pose !== 'sweep' && a.pose !== 'overhead'){ T.aLx = -0.6; T.aLz = 0.3; } else { T.aLx = T.aRx + 0.1; T.aLy = T.aRy + 0.4; T.aLz = -0.3; }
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
      if (P.t > 0.32 && !P.useDone){ P.useDone = true; applyItem(P.useItem); sfx.swing(); }
      if (P.t > 0.75) setPState('move');
      break;
    }
    case 'rest': T.kL = 1.6; T.kR = 0.1; T.lL = 1.2; T.lR = -0.2; T.bodyY = 0.6; T.head = 0.3; T.aRx = -0.5; T.aLx = -0.4; break;
    case 'hit': T.bodyX = -0.35; T.head = -0.3; T.aRx = -0.5; T.aLx = -0.7; T.torY = 0.25; if (P.t > 0.38) setPState('move'); break;
    case 'guardbreak': T.bodyX = -0.5; T.aLx = 0.4; T.aLz = 0.8; T.aRx = 0.3; T.aRz = -0.6; T.head = -0.5; T.bodyY = 0.85; if (P.t > 1.0) setPState('move'); break;
    case 'dead': T.bodyX = -1.5; T.bodyY = 0.28; T.aRx = -2.5; T.aLx = -2.6; T.lL = 0.2; k = 1 - Math.exp(-dt * 5); break;
    case 'cine': {
      const u = Math.min(1, P.t / 1.6);
      P.pos.x = lerp(cine.from.x, cine.to.x, u); P.pos.z = lerp(cine.from.z, cine.to.z, u); P.yaw = Math.atan2(cine.to.x - cine.from.x, cine.to.z - cine.from.z);
      P.walkPh += dt * 6; walkPose(T, P.walkPh, 0.6, false);
      if (u >= 1){ setPState('move'); beginBossFight(cine.A); }
      break;
    }
  }
  applyRig(prig, T, k);
  if (P.state === 'roll') prig.body.rotation.x = (P.t / P.roll.dur) * TAU * 0.98 + 0.02;
  if (P.state !== 'cine' && P.state !== 'dead' && P.state !== 'rest'){
    const ox = P.pos.x, oz = P.pos.z;
    P.pos.x += Math.sin(dYaw) * spd * dt + P.kb.x * dt;
    P.pos.z += Math.cos(dYaw) * spd * dt + P.kb.z * dt;
    P.kb.multiplyScalar(Math.exp(-dt * 7));
    collide(P.pos, P.radius, true);
    keepWalkable(P.pos, ox, oz);
  }
  P.pos.y = H(P.pos.x, P.pos.z);
  prig.root.position.copy(P.pos); prig.root.rotation.y = P.yaw;
  P.st = Math.max(P.st, -10);
}
function collide(p, r, isPlayer){
  colStamp++;
  const ci = Math.floor(p.x / CG), cj = Math.floor(p.z / CG);
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++){
    const l = COLG.get(ckey(i, j)); if (!l) continue;
    for (let n = 0; n < l.length; n++){
      const c = l[n]; if (c.s === colStamp) continue; c.s = colStamp;
      if (c.gate && c.gate.open()) continue;
      const dx = p.x - c.x, dz = p.z - c.z, rr2 = r + c.r, d2 = dx * dx + dz * dz;
      if (d2 < rr2 * rr2 && d2 > 1e-8){ const d = Math.sqrt(d2), push = (rr2 - d) / d; p.x += dx * push; p.z += dz * push; }
    }
  }
  for (const e of enemies){
    if (e.dead || e.pos === p || (e.state === 'dormant' && !isPlayer)) continue;
    const dx = p.x - e.pos.x, dz = p.z - e.pos.z; if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue;
    const rr2 = r + e.radius, d2 = dx * dx + dz * dz;
    if (d2 < rr2 * rr2 && d2 > 1e-8){ const d = Math.sqrt(d2), push = (rr2 - d) / d * (isPlayer ? 1 : 0.5); p.x += dx * push; p.z += dz * push; }
  }
  if (!isPlayer){ const dx = p.x - P.pos.x, dz = p.z - P.pos.z, rr2 = r + P.radius, d2 = dx * dx + dz * dz; if (d2 < rr2 * rr2 && d2 > 1e-8){ const d = Math.sqrt(d2), push = (rr2 - d) / d * 0.5; p.x += dx * push; p.z += dz * push; } }
  if (fightA && (isPlayer || p === fightA.boss.pos)){ const A = fightA, ax = p.x - A.x, az = p.z - A.z, ad = Math.hypot(ax, az), lim = A.R - 1.2 - r; if (ad > lim){ p.x = A.x + ax / ad * lim; p.z = A.z + az / ad * lim; } }
}
