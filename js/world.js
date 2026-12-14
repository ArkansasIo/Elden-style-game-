'use strict';
// =====================================================================
//  Cinderveil — world construction: terrain, water, structures, props,
//  arenas, lanterns, foes, pickups, grass and regional atmosphere
// =====================================================================
const RM = (z, off = 0) => [pathX(z) + off, z];
const RW = (x, off = 0) => [x, roadWZ(x) + off];
const RE = (x, off = 0) => [x, roadEZ(x) + off];

// ---------- clear zones: places props must keep away from ----------
const ZONES = [];
const zone = (x, z, r) => ZONES.push({ x, z, r });
const zoneHit = (x, z, pad = 0) => { for (const q of ZONES){ const dx = x - q.x, dz = z - q.z, r = q.r + pad; if (dx * dx + dz * dz < r * r) return true; } return false; };
ARENAS.forEach(A => zone(A.x, A.z, A.R + 12));

// ---------- lanterns ----------
const SHRINES = [
  ['Lantern of the Old Road', ...RM(104, 4.2)], ['Lantern of the Fallen Pillars', ...RM(-8, -4.5)], ['Lantern before the Gate', ...RM(-132, 4.5)],
  ['Lantern of the Sinking Road', ...RW(-292, 5)], ['Lantern of the Stilt Village', ...RW(-470, 6)], ['Lantern of the Drowned Chapel', ...RW(-585, -6)],
  ['Lantern of the Rime Pass', ...RE(288, -5)], ['Lantern of the Frozen Steps', ...RE(420, 5)], ['Lantern of the White Vigil', ...RE(538, 6)],
  ['Lantern of the Broken Arch', ...RM(272, 5)], ['Lantern of the Market of Ash', ...RM(398, 6)], ['Lantern of the Heir’s Stair', ...RM(582, 6)],
  ['Lantern of the Crown’s Shadow', ...RM(-252, 5)], ['Lantern of the Ashfields', ...RM(-380, 6)], ['Lantern of the Shattered Dais', ...RM(-552, 6)],
].map(([name, x, z]) => ({ name, x, z }));
// dungeon entrances in the overworld, and a lantern inside each dungeon (appended for save compatibility)
const DUN_ENT = { catacomb: RM(20, 30), cistern: RW(-410, -34), grotto: RE(432, -32), gaol: RM(446, -44) };
DUNGEONS.forEach(D => { const [x, z] = DUN_ENT[D.id]; D.ent = { x, z }; zone(x, z, 7); SHRINES.push({ name: 'Lantern of ' + D.name.replace(/^The /, 'the '), x: D.lantern.x, z: D.lantern.z, dun: D }); });
SHRINES.forEach(s => { s.macro = s.dun ? s.dun.macro : rectAt(s.x, s.z).id; s.mapX = s.dun ? s.dun.ent.x : s.x; s.mapZ = s.dun ? s.dun.ent.z : s.z; zone(s.x, s.z, 9); });

// ---------- foes ----------
const SPAWNS = [
  // The Hollow Reach → the Cinder Gate (original placements)
  ...[['husk', 3, 74], ['husk', -4, 64], ['husk', 13, 44], ['husk', 8, 38], ['husk', -2, 14], ['hound', -26, 18], ['hound', -29, 23], ['hound', -23, 26],
    ['husk', -14, -26], ['husk', -9, -34], ['husk', 4, -46], ['husk', -3, -52], ['elite', 0, -72], ['husk', 12, -96], ['husk', 16, -104], ['hound', 24, -84], ['hound', 27, -89],
    ['husk', 3, -112], ['husk', -5, -117], ['husk', 1, -121]].map(([t, o, z]) => [t, ...RM(z, o)]),
  ['roadwarden', ...RW(-150, 3)], ['roadwarden', ...RE(160, -3)], ['husk', ...RW(-100, 6)], ['husk', ...RW(-200, -8)], ['hound', ...RE(205, 22)], ['hound', ...RE(210, 26)], ['husk', ...RE(110, 5)],
  // Mirewater Fen
  ['wretch', ...RW(-280, 4)], ['wretch', ...RW(-305, -7)], ['wretch', ...RW(-335, 12)], ['wretch', ...RW(-360, 3)], ['wretch', ...RW(-366, -9)], ['wretch', ...RW(-372, 8)],
  ['stalker', ...RW(-390, 30)], ['stalker', ...RW(-394, 34)], ['stalker', ...RW(-386, 36)],
  ['fenwitch', ...RW(-350, -24)], ['reedguard', ...RW(-452, 4)], ['reedguard', ...RW(-488, -6)], ['wretch', ...RW(-430, -14)], ['wretch', ...RW(-500, 16)], ['wretch', ...RW(-520, -4)],
  ['fenwitch', ...RW(-505, 30)], ['stalker', ...RW(-560, -34)], ['stalker', ...RW(-565, -38)], ['stalker', ...RW(-555, -40)], ['wretch', ...RW(-600, 4)], ['wretch', ...RW(-630, -6)],
  ['fenwitch', ...RW(-645, 22)], ['reedguard', ...RW(-615, -24)], ['wretch', ...RW(-600, -46)], ['wretch', ...RW(-630, -48)],
  // Frostmantle Heights
  ['sentry', ...RE(268, 3)], ['sentry', ...RE(300, -4)], ['sentry', ...RE(332, -10)], ['rimeseer', ...RE(342, -30)], ['sentry', ...RE(362, 5)],
  ['rimewolf', ...RE(382, 40)], ['rimewolf', ...RE(386, 44)], ['rimewolf', ...RE(378, 46)], ['sentry', ...RE(400, -6)], ['templar', ...RE(452, 2)], ['sentry', ...RE(445, 14)],
  ['sentry', ...RE(470, -8)], ['rimeseer', ...RE(482, 26)], ['rimewolf', ...RE(500, -40)], ['rimewolf', ...RE(505, -44)], ['rimewolf', ...RE(496, -46)],
  ['sentry', ...RE(520, 4)], ['templar', ...RE(552, 8)], ['sentry', ...RE(552, -8)], ['sentry', ...RE(575, 12)], ['rimeseer', ...RE(600, -24)], ['templar', ...RE(650, 10)],
  // Orl, the Hollow City
  ['revenant', ...RM(268, 6)], ['revenant', ...RM(288, -8)], ['carrion', ...RM(300, 40)], ['carrion', ...RM(304, 44)], ['revenant', ...RM(312, 12)], ['revenant', ...RM(352, -14)],
  ['courtier', ...RM(380, 8)], ['revenant', ...RM(384, -24)], ['revenant', ...RM(405, 20)], ['courtier', ...RM(412, -8)], ['revenant', ...RM(440, 4)], ['revenant', ...RM(462, -10)],
  ['carrion', ...RM(500, -50)], ['carrion', ...RM(504, -46)], ['carrion', ...RM(496, -54)], ['revenant', ...RM(530, 8)], ['courtier', ...RM(552, -6)], ['revenant', ...RM(565, 14)],
  ['gilded', ...RM(600, -6)], ['gilded', ...RM(612, 7)], ['gilded', ...RM(624, -5)], ['revenant', ...RW(-60, 0).map((v, i) => i ? 430 : -200)],
  // The Crownlands
  ['cinderhound', ...RM(-280, 36)], ['cinderhound', ...RM(-284, 40)], ['crownguard', ...RM(-300, 2)], ['crownguard', ...RM(-360, -4)], ['wraith', ...RM(-392, -30)],
  ['cinderhound', ...RM(-330, -40)], ['cinderhound', ...RM(-334, -44)], ['cinderhound', ...RM(-326, -46)], ['crownguard', ...RM(-420, 5)], ['crownguard', ...RM(-440, -6)],
  ['cinderhound', ...RM(-452, -45)], ['cinderhound', ...RM(-456, -40)], ['crownguard', ...RM(-470, 3)], ['wraith', ...RM(-505, 26)], ['crownguard', ...RM(-530, -4)],
  ['cinderhound', ...RM(-512, 36)], ['cinderhound', ...RM(-516, 40)], ['crownguard', ...RM(-565, 3)],
  // Dragons
  ['drake', ...RM(-400, 62)], ['drake', ...RM(-560, -54)], ['wyrm', ...RE(630, -62)],
  // Champions
  ['morrow', -615, roadWZ(-615) - 38], ['ysolde', ...RE(612, 2)], ['cassien', ...RM(668, 0)], ['orvek', ...RM(-486, 0)],
];
DUNGEONS.forEach(D => D.spawns.forEach(([t, dx, dz]) => SPAWNS.push([t, D.ox + dx, dz])));
const CHAPEL = { x: -615, z: roadWZ(-615) - 38 };
SPAWNS.forEach(([, x, z]) => zone(x, z, 3));

// ---------- pickups ----------
const PICKDEF = [
  // The Hollow Reach (original)
  ['k_note1', 'note_road', 1, ...RM(106, -3)], ['k_moss1', 'moss', 3, ...RM(42, 11)], ['k_pot1', 'pot', 4, ...RM(70, -12)], ['k_locket', 'locket', 1, ...RM(30, 22)],
  ['k_buckler', 'buckler', 1, ...RM(22, -31)], ['k_shard1', 'shard', 2, ...RM(2, 7)], ['k_hatchet', 'hatchet', 1, pathX(-30) - 12, -27], ['k_huskh', 'husk_head', 1, pathX(-30) - 9, -33],
  ['k_huskc', 'husk_chest', 1, pathX(-30) - 15, -31], ['k_huska', 'husk_arms', 1, ...RM(-48, 9)], ['k_huskl', 'husk_legs', 1, pathX(-50) + 10, -51], ['k_charm', 'charm', 1, ...RM(-12, 45)],
  ['k_seed1', 'seed', 1, ...RM(-60, -40)], ['k_ashh', 'ash_head', 1, pathX(-72) + 5, -78], ['k_asha', 'ash_arms', 1, pathX(-72) - 5, -78], ['k_ashl', 'ash_legs', 1, pathX(-72) + 2, -66],
  ['k_note2', 'note_ruins', 1, pathX(-72) - 3, -66], ['k_grease', 'grease', 3, ...RM(-100, 13)], ['k_seed2', 'seed', 1, pathX(-100) + 16, -96], ['k_note3', 'note_warden', 1, ...RM(-136, -4)],
  ['k_moss2', 'moss', 2, ...RM(-124, 6)], ['k_heart', 'heart', 1, ...RM(-150, 42)], ['k_pot2', 'pot', 3, ...RM(-10, -8)],
  ['k_knife', 'pilgrim_knife', 1, ...RM(60, -18)], ['k_forge_c1', 'forge1', 2, ...RM(-90, 20)], ['k_hare', 'hare', 1, ...RW(-180, 18)], ['k_moss_c', 'moss', 2, ...RE(150, -14)], ['k_graven', 'graven', 1, ...RE(200, 25)],
  // Mirewater Fen
  ['k_fen_salve', 'salve', 3, ...RW(-300, 10)], ['k_fen_rotpot', 'rot_pot', 4, ...RW(-362, -22)], ['k_fen_head', 'fen_head', 1, ...RW(-420, 25)], ['k_fen_chest', 'fen_chest', 1, ...RW(-480, -20)],
  ['k_fen_arms', 'fen_arms', 1, ...RW(-522, 28)], ['k_fen_legs', 'fen_legs', 1, ...RW(-445, -28)], ['k_fen_forge', 'forge1', 3, ...RW(-560, -26)], ['k_fen_seed', 'seed', 1, ...RW(-648, 28)],
  ['k_fen_cleaver', 'mire_cleaver', 1, ...RW(-400, 32)], ['k_fen_note1', 'note_fen1', 1, ...RW(-466, -4)], ['k_fen_note2', 'note_fen2', 1, CHAPEL.x + 3, CHAPEL.z + 18], ['k_fen_mossheart', 'mossheart', 1, CHAPEL.x, CHAPEL.z - 11],
  ['k_fen_ember', 'knight_ember', 1, ...RW(-330, 30)], ['k_fen_forge2', 'forge2', 1, ...RW(-620, 30)],
  // Frostmantle Heights
  ['k_h_note1', 'note_heights1', 1, ...RE(292, 8)], ['k_h_draught', 'draught', 3, ...RE(320, -12)], ['k_h_rimepot', 'rime_pot', 4, ...RE(370, 20)], ['k_h_spear', 'rime_spear', 1, ...RE(410, -26)],
  ['k_h_chest', 'rime_chest', 1, ...RE(440, 22)], ['k_h_arms', 'rime_arms', 1, ...RE(470, -18)], ['k_h_legs', 'rime_legs', 1, ...RE(500, 24)], ['k_h_forge2', 'forge2', 2, ...RE(520, -30)],
  ['k_h_grease', 'rime_grease', 3, ...RE(395, 12)], ['k_h_rimewall', 'rimewall', 1, ...RE(590, 40)], ['k_h_note2', 'note_heights2', 1, ...RE(568, -14)], ['k_h_seed', 'seed', 1, ...RE(645, -35)],
  ['k_h_ember', 'knight_ember', 2, ...RE(350, -30)], ['k_h_knot', 'knot', 1, ...RE(660, 22)], ['k_h_forge', 'forge1', 3, ...RE(300, 26)],
  // Orl, the Hollow City
  ['k_c_note1', 'note_city1', 1, ...RM(262, 8)], ['k_c_resin', 'gold_resin', 3, ...RM(300, -20)], ['k_c_axe', 'revenant_axe', 1, ...RM(345, 30)], ['k_c_halberd', 'orl_halberd', 1, ...RM(470, -40)],
  ['k_c_note2', 'note_city2', 1, ...RM(404, 14)], ['k_c_forge', 'forge1', 3, ...RM(380, -25)], ['k_c_forge2', 'forge2', 2, ...RM(540, 28)], ['k_c_seed', 'seed', 1, ...RM(500, -60)],
  ['k_c_moss', 'moss', 4, ...RM(450, 20)], ['k_c_note3', 'note_city3', 1, ...RM(684, 4)], ['k_c_keeper', 'keeper', 1, ...RM(560, -50)], ['k_c_ember', 'knight_ember', 2, ...RM(620, -16)],
  ['k_c_pot', 'pot', 4, ...RM(330, 16)],
  // The Crownlands
  ['k_n_note1', 'note_crown1', 1, ...RM(-262, -8)], ['k_n_moss', 'crown_moss', 3, ...RM(-300, 22)], ['k_n_forge3', 'forge3', 3, ...RM(-340, -30)], ['k_n_forge3b', 'forge3', 3, ...RM(-430, 26)],
  ['k_n_forge2', 'forge2', 3, ...RM(-280, -24)], ['k_n_seed', 'seed', 1, ...RM(-410, -50)], ['k_n_ember', 'crown_ember', 1, ...RM(-460, 40)], ['k_n_note3', 'note_crown3', 1, ...RM(-560, -8)],
  ['k_n_resin', 'gold_resin', 3, ...RM(-520, 24)], ['k_n_forge3c', 'forge3', 3, ...RM(-575, 20)], ['k_n_moss2', 'crown_moss', 2, ...RM(-540, -20)],
];
DUNGEONS.forEach(D => D.picks.forEach(([id, item, q, dx, dz]) => PICKDEF.push([id, item, q, D.ox + dx, dz])));
PICKDEF.forEach(([, , , x, z]) => zone(x, z, 2.5));

// =====================================================================
//  Terrain chunks: built lazily, nearest first
// =====================================================================
const detailTex = (() => {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), img = x.createImageData(S, S), d = img.data;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++){
    const u = i / S * 8, v = j / S * 8;
    // tileable value noise
    const n = (a, b, p) => { const xi = Math.floor(a), zi = Math.floor(b), xf = a - xi, zf = b - zi, uu = xf * xf * (3 - 2 * xf), vv = zf * zf * (3 - 2 * zf); const hh = (q, r) => hash(((q % p) + p) % p, ((r % p) + p) % p); const A = hh(xi, zi), B = hh(xi + 1, zi), C = hh(xi, zi + 1), D = hh(xi + 1, zi + 1); return A + (B - A) * uu + (C - A) * vv + (A - B - C + D) * uu * vv; };
    const v1 = n(u, v, 8) * 0.5 + n(u * 2, v * 2, 16) * 0.3 + n(u * 4, v * 4, 32) * 0.2 + n(u * 8, v * 8, 64) * 0.12;
    const g = clamp(150 + v1 * 95 + (hash(i, j) - 0.5) * 30, 0, 255);
    const o = (j * S + i) * 4; d[o] = d[o + 1] = d[o + 2] = g; d[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
})();
const terrMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, map: detailTex, bumpMap: detailTex, bumpScale: 0.05, envMapIntensity: 0.35 });
const CH = 160, CN = 9, CSEG = 64, CH0 = -WORLD;
const chunks = new Map();
const _tc = new THREE.Color(), _t2 = new THREE.Color();
const TC = {
  core: { g1: [0.50, 0.43, 0.19], g2: [0.66, 0.53, 0.24], g3: [0.36, 0.37, 0.18], rock: [0.44, 0.40, 0.35], road: [0.40, 0.32, 0.22], ash: [0.52, 0.48, 0.43] },
  fen: { g1: [0.28, 0.32, 0.19], g2: [0.38, 0.40, 0.23], g3: [0.22, 0.27, 0.18], rock: [0.32, 0.33, 0.28], road: [0.30, 0.25, 0.17], mud: [0.25, 0.22, 0.16] },
  heights: { g1: [0.44, 0.47, 0.38], g2: [0.55, 0.57, 0.48], g3: [0.36, 0.42, 0.36], rock: [0.42, 0.44, 0.50], road: [0.55, 0.55, 0.56], snow: [0.90, 0.92, 0.97] },
  city: { g1: [0.55, 0.49, 0.32], g2: [0.62, 0.56, 0.44], g3: [0.47, 0.44, 0.30], rock: [0.50, 0.46, 0.42], road: [0.52, 0.49, 0.45] },
  crown: { g1: [0.36, 0.33, 0.31], g2: [0.44, 0.39, 0.34], g3: [0.66, 0.55, 0.30], rock: [0.30, 0.27, 0.26], road: [0.52, 0.45, 0.32], ember: [0.62, 0.24, 0.08] },
};
function biomeColor(b, x, y, z, ny, rd, out){
  const P = TC[BIOMES[b]];
  const set = a => out.setRGB(a[0], a[1], a[2]), mix = (a, t) => { _t2.setRGB(a[0], a[1], a[2]); out.lerp(_t2, t); };
  set(P.g1); mix(P.g2, fbm(x * 0.045, z * 0.045, 3));
  mix(P.g3, sstep(0.55, 0.75, fbm(x * 0.02 + 9, z * 0.02, 3)) * 0.8);
  if (b === 1) mix(P.mud, sstep(0.4, -0.6, y));
  if (b === 4){ const cr = Math.abs(fbm(x * 0.03 + 5, z * 0.03 - 5, 4) - 0.5); mix(P.ember, sstep(0.035, 0.0, cr) * 0.75); }
  mix(P.rock, sstep(0.12, 0.3, 1 - ny));
  if (b === 2) mix(P.snow, Math.max(sstep(20, 32, y) * sstep(0.25, 0.1, 1 - ny), sstep(40, 55, y) * 0.8));
  if (b === 0) mix(TC.core.ash, sstep(22, 40, y) * 0.7);
  mix(P.road, sstep(4.5, 1.5, rd + (vnoise(x * .5, z * .5) - .5) * 2) * 0.85);
}
function terrColor(x, y, z, ny, out){
  const w = biomeW(x, z), rd = roadNear(x, z).d;
  let first = true;
  for (let b = 0; b < 5; b++){
    if (w[b] < 0.01) continue;
    biomeColor(b, x, y, z, ny, rd, first ? out : _tc);
    if (first){ out.multiplyScalar(w[b]); first = false; }
    else { out.r += _tc.r * w[b]; out.g += _tc.g * w[b]; out.b += _tc.b * w[b]; }
  }
  const rg = ridgeAmt(x, z, rd);
  if (rg > 0.05){ _t2.setRGB(0.42, 0.40, 0.38); out.lerp(_t2, rg * sstep(0.1, 0.35, 1 - ny) * 0.9); if (y > 48){ _t2.setRGB(0.88, 0.89, 0.92); out.lerp(_t2, sstep(48, 70, y) * rg); } }
  for (const A of ARENAS){ const da = Math.hypot(x - A.x, z - A.z); if (da < A.R + 14){ _t2.setRGB(0.5, 0.47, 0.43); out.lerp(_t2, sstep(A.R + 14, A.R + 2, da) * 0.6); } }
  const j = 0.94 + hash(x * 3.1, z * 1.7) * 0.12; out.multiplyScalar(j);
}
function buildChunk(ci, cj){
  const key = ci * 100 + cj; if (chunks.has(key)) return chunks.get(key);
  const x0 = CH0 + ci * CH, z0 = CH0 + cj * CH, N = CSEG, st = CH / N, G = N + 3;
  const hs = new Float32Array(G * G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) hs[j * G + i] = H(x0 + (i - 1) * st, z0 + (j - 1) * st);
  const V = (N + 1) * (N + 1), pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), col = new Float32Array(V * 3), uv = new Float32Array(V * 2);
  const idx = new Uint32Array(N * N * 6);
  const n = new V3();
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++){
    const v = j * (N + 1) + i, gi = (j + 1) * G + (i + 1), x = x0 + i * st, z = z0 + j * st, y = hs[gi];
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
    n.set(hs[gi - 1] - hs[gi + 1], 2 * st, hs[gi - G] - hs[gi + G]).normalize();
    nor[v * 3] = n.x; nor[v * 3 + 1] = n.y; nor[v * 3 + 2] = n.z;
    terrColor(x, y, z, n.y, _tc); col[v * 3] = _tc.r; col[v * 3 + 1] = _tc.g; col[v * 3 + 2] = _tc.b;
    uv[v * 2] = x / 7; uv[v * 2 + 1] = z / 7;
  }
  let k = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++){ const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, terrMat); m.receiveShadow = true; scene.add(m);
  const ch = { mesh: m, cx: x0 + CH / 2, cz: z0 + CH / 2 }; chunks.set(key, ch); return ch;
}
const drawDist = () => [240, 360, 520][SET.draw];
function chunkQueue(x, z, r){
  const q = [];
  for (let ci = 0; ci < CN; ci++) for (let cj = 0; cj < CN; cj++){
    if (chunks.has(ci * 100 + cj)) continue;
    const d = Math.hypot(CH0 + (ci + 0.5) * CH - x, CH0 + (cj + 0.5) * CH - z) - CH * 0.71;
    if (d < r) q.push([d, ci, cj]);
  }
  return q.sort((a, b) => a[0] - b[0]);
}
function ensureChunks(x, z, r){ chunkQueue(x, z, r).forEach(([, i, j]) => buildChunk(i, j)); }
let chunkT = 0;
function updateChunks(dt, x, z){
  if (x > DUN_X0) return;
  const q = chunkQueue(x, z, drawDist() + 60);
  if (q.length) buildChunk(q[0][1], q[0][2]);
  chunkT -= dt; if (chunkT > 0) return; chunkT = 0.3;
  const dd = drawDist() + CH * 0.75;
  chunks.forEach(c => { c.mesh.visible = Math.hypot(c.cx - x, c.cz - z) < dd; });
}

// ---------- water (the fen) ----------
const water = new THREE.Mesh(new THREE.PlaneGeometry(480, 620, 1, 1), new THREE.MeshStandardMaterial({ color: 0x2c3c36, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.8, envMapIntensity: 1.4 }));
water.rotation.x = -Math.PI / 2; water.position.set(-470, WATER_Y, -80); water.receiveShadow = true; scene.add(water);

// =====================================================================
//  Batched static structures (one instanced draw per shape/material)
// =====================================================================
const BGEO = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.45, 0.5, 1, 14), cone4: new THREE.ConeGeometry(0.71, 1, 4), cone: new THREE.ConeGeometry(0.5, 1, 12), oct: new THREE.OctahedronGeometry(1, 0) };
BGEO.cone4.rotateY(Math.PI / 4);
const BMAT = {
  stone: mat(0xffffff, { roughness: 0.92, metalness: 0, envMapIntensity: 0.3 }),
  wood: mat(0xffffff, { roughness: 0.88, metalness: 0, envMapIntensity: 0.2 }),
  gold: mat(0xffffff, { roughness: 0.3, metalness: 0.9, envMapIntensity: 1.3 }),
  glow: new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffb84a, emissiveIntensity: 1.4, roughness: 0.3, metalness: 0.2, flatShading: true }),
  ice: mat(0xffffff, { roughness: 0.15, metalness: 0.1, envMapIntensity: 1.4, transparent: true, opacity: 0.9 }),
  flame: new THREE.MeshBasicMaterial({ color: 0xffffff }),
};
const BATCH = {};
const _bo = new THREE.Object3D(), _bc = new THREE.Color();
function addB(g, m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, col = 0xffffff){
  const k = g + '|' + m; (BATCH[k] = BATCH[k] || []).push([x, y, z, sx, sy, sz, rx, ry, rz, col]);
}
const OVER = [], UNDER = [];
function flushBatches(list){
  for (const k in BATCH){
    const [g, m] = k.split('|'), L = BATCH[k];
    const im = new THREE.InstancedMesh(BGEO[g], BMAT[m], L.length);
    L.forEach((b, i) => { _bo.position.set(b[0], b[1], b[2]); _bo.rotation.set(b[6], b[7], b[8]); _bo.scale.set(b[3], b[4], b[5]); _bo.updateMatrix(); im.setMatrixAt(i, _bo.matrix); im.setColorAt(i, _bc.setHex(b[9])); });
    im.castShadow = m !== 'glow' && m !== 'ice'; im.receiveShadow = true; im.frustumCulled = false; im.instanceColor.needsUpdate = true;
    scene.add(im); list.push(im);
  }
  for (const k in BATCH) delete BATCH[k];
}
const tint = (hex, v) => { _bc.setHex(hex); const f = 1 + (v || (rnd() - 0.5) * 0.14); return _bc.setRGB(clamp(_bc.r * f, 0, 1), clamp(_bc.g * f, 0, 1), clamp(_bc.b * f, 0, 1)).getHex(); };
function pillar(x, z, h, r = 0.65, col = 0x8a8175, m = 'stone'){
  const y = H(x, z);
  addB('cyl', m, x, y + h / 2 - 0.2, z, r * 2, h, r * 2, 0, rr(0, 3), 0, tint(col));
  addB('box', 'stone', x, y + 0.1, z, r * 2.6, 0.5, r * 2.6, 0, 0, 0, tint(col, -0.2));
  addCol(x, z, r + 0.25); zone(x, z, r + 2);
}
function wallSeg(x, z, len, h, yaw, col = 0x8a8175, th = 1.1, y0 = null){
  const y = y0 === null ? H(x, z) : y0;
  addB('box', 'stone', x, y + h / 2 - 0.4, z, len, h + 0.4, th, 0, yaw, 0, tint(col));
  const n = Math.max(1, Math.round(len / 1.4));
  for (let i = 0; i <= n; i++){ const t = (i / n - 0.5) * len; addCol(x + Math.cos(yaw) * t, z - Math.sin(yaw) * t, Math.max(0.8, th * 0.6)); }
  zone(x, z, len / 2 + 1.5);
}
// rectangular building: four walls, a doorway on the side facing `doorYaw`, optional roof
function building(cx, cz, w, d, h, yaw, col, roof, mk = 'stone'){
  const y = Math.min(H(cx - w / 2, cz), H(cx + w / 2, cz), H(cx, cz - d / 2), H(cx, cz + d / 2), H(cx, cz));
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const P2 = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];
  const ruined = rnd() < 0.4;
  const seg = (lx, lz, len, ry, hh) => { const [px, pz] = P2(lx, lz); wallSeg(px, pz, len, hh, yaw + ry, col, 0.8, y); };
  seg(0, -d / 2, w, 0, ruined ? h * rr(0.4, 0.8) : h);
  seg(-w / 2, 0, d, Math.PI / 2, h * (ruined ? rr(0.5, 1) : 1)); seg(w / 2, 0, d, Math.PI / 2, h);
  const dw = 2.6, side = (w - dw) / 2;
  seg(-(dw / 2 + side / 2), d / 2, side, 0, h); seg(dw / 2 + side / 2, d / 2, side, 0, h * (ruined ? rr(0.3, 0.8) : 1));
  const [lx, lz] = P2(0, d / 2); addB('box', 'stone', lx, y + h - 0.5, lz, dw + 0.4, 0.8, 0.9, 0, yaw, 0, tint(col, -0.1));
  if (roof === 'flat' && !ruined) addB('box', 'stone', cx, y + h, cz, w + 0.6, 0.5, d + 0.6, 0, yaw, 0, tint(col, -0.15));
  else if (roof === 'peak' && !ruined) addB('cone4', mk === 'wood' ? 'wood' : 'stone', cx, y + h + 1.6, cz, w * 1.05, 3.2, d * 1.05, 0, yaw, 0, tint(mk === 'wood' ? 0x4a3a2a : 0x5a4a48));
  zone(cx, cz, Math.max(w, d) * 0.75 + 2);
}

// ---------- the Hollow Reach: ruins and roadside pillars ----------
const ruinCenters = [];
function ruin(z, side, seed){
  const cx = pathX(z) + side;
  ruinCenters.push({ x: cx, z });
  for (let i = 0; i < 5; i++){ const a = i / 5 * TAU + seed; pillar(cx + Math.cos(a) * 6.5, z + Math.sin(a) * 6.5, rnd() < 0.4 ? rr(1.2, 2.5) : rr(4.5, 7)); }
  wallSeg(cx + rr(-3, 3), z - 7.5, rr(5, 8), rr(1.4, 2.6), rr(-.3, .3));
  addB('cyl', 'stone', cx + 3, H(cx + 3, z + 2) + 0.4, z + 2, 1.15, 5, 1.15, 0, rr(0, 3), Math.PI / 2, 0x6a6259);
  zone(cx, z, 9);
}
ruin(42, 11, 0.3); ruin(-30, -12, 1.2); ruin(-72, 0, 0.8); ruin(-100, 13, 2.2);
for (let z = 90; z > -140; z -= 26){ pillar(pathX(z) + ((z % 52 === 0) ? 3.6 : -3.6), z, rr(1.2, 1.8), 0.32); }
// waystones at the forks
[[...RW(-120, 4.5)], [...RE(120, -4.5)], [...RM(160, 4.5)]].forEach(([x, z]) => pillar(x, z, 2.4, 0.4, 0x7a7266));

const WOOD_T = 0x5a4632;
// ---------- Emberhold: the town of the Reach ----------
const TOWN = { z0: 170, z1: 232 };
zone(pathX(196) + 7, 196, 4); zone(pathX(204) - 8, 204, 4);
{
  const col = [0x9a8a72, 0x8a7a62, 0xa89878];
  for (let z = TOWN.z0 + 6; z < TOWN.z1 - 4; z += 15) for (const side of [-1, 1]) for (let k = 0; k < 2; k++){
    const cx = pathX(z) + side * (17 + k * 15), cz = z + rr(-2, 2);
    if (zoneHit(cx, cz, 4)) continue;
    building(cx, cz, rr(8, 11), rr(7, 9), rr(3.8, 5), side > 0 ? -Math.PI / 2 : Math.PI / 2, pick(col), 'peak', 'wood');
  }
  // palisade with gates on the road
  for (const zz of [TOWN.z0, TOWN.z1]){ const px = pathX(zz); [-1, 1].forEach(sd => { for (let o = 6; o < 48; o += 3) addB('cyl', 'wood', px + sd * o, H(px + sd * o, zz) + 1.6, zz, 0.55, 3.6, 0.55, 0, 0, 0, tint(WOOD_T)); }); [-5.5, 5.5].forEach(o => pillar(px + o, zz, 5, 0.6, 0x7a6a52)); }
  // well and market stalls
  const wx = pathX(200), wz = 200, wy = H(wx + 6, wz);
  addB('cyl', 'stone', wx + 6, wy + 0.5, wz, 2.4, 1, 2.4, 0, 0, 0, 0x7a7266); addB('cone4', 'wood', wx + 6, wy + 3, wz, 3, 1.2, 3, 0, 0, 0, 0x4a3a2a); addCol(wx + 6, wz, 1.4);
  [[7, 196], [-8, 204]].forEach(([o, z]) => { const x = pathX(z) + o, y = H(x, z); addB('box', 'wood', x, y + 0.5, z, 2.6, 1, 1.2, 0, 0, 0, 0x5a4632); addB('box', 'wood', x, y + 2.6, z, 3.2, 0.15, 2.4, 0.15, 0, 0, 0x7a2a1a); addCol(x, z - 1.2, 1.2); });
}
// ---------- Mirewater Fen ----------
const WOOD = 0x5a4632, WOOD_D = 0x3a2e22;
function stiltHut(x, z, yaw){
  const y = Math.max(H(x, z), WATER_Y), py = y + 2.2;
  [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(([a, b]) => addB('cyl', 'wood', x + a, y + 0.6, z + b, 0.3, 3.2, 0.3, 0, 0, 0, tint(WOOD_D)));
  addB('box', 'wood', x, py, z, 5.4, 0.3, 5.4, 0, yaw, 0, tint(WOOD));
  [[0, -2.5, 0], [0, 2.5, 0], [-2.5, 0, Math.PI / 2], [2.5, 0, Math.PI / 2]].forEach(([a, b, r], i) => {
    if (i === 1 && rnd() < 0.5) return;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    addB('box', 'wood', x + a * c + b * s, py + 1.3, z - a * s + b * c, 5, 2.4, 0.2, 0, yaw + r, 0, tint(WOOD));
  });
  if (rnd() < 0.8) addB('cone4', 'wood', x, py + 3.6, z, 7.4, 2.4, 7.4, rr(-0.06, 0.06), yaw, rr(-0.06, 0.06), tint(0x5a5038));
  addCol(x, z, 3.2); zone(x, z, 5);
}
for (let i = 0; i < 9; i++){ const x = -505 + i * 8.5 + rr(-2, 2), side = i % 2 ? 1 : -1; const [hx, hz] = RW(x, side * rr(13, 20)); stiltHut(hx, hz, rr(-0.3, 0.3)); }
[[-330, -22], [-395, 24], [-560, 22], [-640, -20]].forEach(([x, o]) => { const [hx, hz] = RW(x, o); stiltHut(hx, hz, rr(-0.4, 0.4)); });
// the Drowned Chapel
{
  const { x: cx, z: cz } = CHAPEL, col = 0x5a6258, y = Math.max(H(cx, cz), WATER_Y - 0.2);
  [[-9, 0, 34, Math.PI / 2], [9, 0, 34, Math.PI / 2], [0, -17, 18, 0]].forEach(([a, b, len, r]) => wallSeg(cx + a, cz + b, len, rr(6, 9), r, col, 1.4, y));
  wallSeg(cx - 6, cz + 17, 6, 8, 0, col, 1.4, y); wallSeg(cx + 6, cz + 17, 6, 5.5, 0, col, 1.4, y);
  for (let i = 0; i < 4; i++){ [-5, 5].forEach(a => { const h = rnd() < 0.3 ? rr(2, 4) : rr(7, 10); addB('cyl', 'stone', cx + a, y + h / 2, cz - 12 + i * 8, 1.3, h, 1.3, 0, 0, 0, tint(col)); addCol(cx + a, cz - 12 + i * 8, 0.9); }); }
  addB('box', 'stone', cx, y + 9.5, cz - 14, 18, 1, 6, 0.05, 0, 0.08, tint(col, -0.1));
  addB('cone4', 'stone', cx, y + 13, cz - 15, 4, 6, 4, 0, 0, 0.12, tint(col, -0.2));
}

// ---------- Frostmantle Heights ----------
const ICESTONE = 0x8a94a4;
function tower(x, z, h, r, col, roofCol){
  const y = H(x, z);
  addB('cyl', 'stone', x, y + h / 2 - 0.5, z, r * 2, h, r * 2, 0, 0, 0, tint(col));
  for (let i = 0; i < 8; i++){ const a = i / 8 * TAU; addB('box', 'stone', x + Math.cos(a) * r * 0.92, y + h + 0.1, z + Math.sin(a) * r * 0.92, 0.9, 1.4, 0.9, 0, -a, 0, tint(col, 0.05)); }
  if (roofCol) addB('cone', 'stone', x, y + h + 2.6, z, r * 2.4, 4.4, r * 2.4, 0, 0, 0, tint(roofCol));
  addCol(x, z, r + 0.4); zone(x, z, r + 3);
}
tower(...RE(330, -14), 15, 3, ICESTONE, 0xdde4ee); tower(...RE(452, 16), 18, 3.2, ICESTONE, 0xdde4ee); tower(...RE(392, -20), 10, 2.6, ICESTONE);
{ // the White Vigil: a wall across the pass, with a gate on the road, and the keep beyond
  const wx = 560, rz = roadEZ(wx), col = 0xc8ccd4;
  for (let z = rz - 70; z < rz + 70; z += 7){ if (Math.abs(z + 3.5 - rz) < 6) continue; const y = H(wx, z + 3.5); addB('box', 'stone', wx, y + 4.2, z + 3.5, 2.8, 10, 7.2, 0, 0, 0, tint(col)); for (let k = 0; k < 3; k++) addCol(wx, z + 1.2 + k * 2.3, 1.6); }
  tower(wx, rz - 7.5, 16, 3.4, col, 0xe8eef6); tower(wx, rz + 7.5, 16, 3.4, col, 0xe8eef6); tower(wx, rz - 72, 13, 3, col); tower(wx, rz + 72, 13, 3, col);
  addB('box', 'stone', wx, H(wx, rz) + 9.5, rz, 3, 2, 12, 0, 0, 0, tint(col));
  const kx = 650, kz = roadEZ(kx);
  [[0, -15, 30, 0], [0, 15, 30, 0], [15, 0, 30, Math.PI / 2]].forEach(([a, b, len, r]) => wallSeg(kx + a, kz + b, len, 12, r, col, 2));
  wallSeg(kx - 15, kz - 10, 10, 12, Math.PI / 2, col, 2); wallSeg(kx - 15, kz + 10, 10, 12, Math.PI / 2, col, 2);
  tower(kx + 15, kz - 15, 20, 3.4, col, 0xe8eef6); tower(kx + 15, kz + 15, 20, 3.4, col, 0xe8eef6); tower(kx - 15, kz - 15, 16, 3, col); tower(kx - 15, kz + 15, 16, 3, col);
}

// ---------- Orl, the Hollow City ----------
const CITYSTONE = 0xb4a896;
{
  const az = 254; [-8, 8].forEach(o => pillar(pathX(az) + o, az, 13, 1.4, CITYSTONE)); addB('box', 'stone', pathX(az), H(pathX(az), az) + 13, az, 19, 2.2, 3, 0, 0, 0, tint(CITYSTONE));
  for (let zz = 268; zz < 690; zz += 27){
    if (AVENUES.some(a => Math.abs(zz - a) < 12)) continue;
    for (const side of [-1, 1]) for (let k = 0; k < 7; k++){
      const off = 15 + k * 23 + rr(-3, 3), cx = pathX(zz) + side * off, cz = zz + rr(-3, 3);
      if (Math.abs(cx) > 284 || rnd() < 0.16) continue;
      if (zz > 586 && Math.abs(cx - pathX(zz)) < 50) continue;
      if (zz > 385 && zz < 425 && Math.abs(cx - pathX(zz)) < 36) continue;
      const w = rr(9, 14), d = rr(9, 13);
      if (zoneHit(cx, cz, Math.max(w, d) * 0.6)) continue;
      building(cx, cz, w, d, rr(4.5, 9.5), side > 0 ? -Math.PI / 2 : Math.PI / 2, pick([CITYSTONE, 0xa89c8a, 0xbcae98, 0x9c9282]), pick(['flat', 'peak', 'none']));
    }
  }
  // market fountain
  { const fx = pathX(405) + 16, fz = 405, y = H(fx, fz); addB('cyl', 'stone', fx, y + 0.5, fz, 9, 1, 9, 0, 0, 0, tint(CITYSTONE)); addB('cyl', 'stone', fx, y + 2.5, fz, 1.6, 4, 1.6, 0, 0, 0, tint(CITYSTONE)); addB('oct', 'gold', fx, y + 5.2, fz, 0.9, 1.4, 0.9, 0, 0, 0, 0xd8b860); addCol(fx, fz, 4.6); zone(fx, fz, 7); }
  // palace: colonnade and throne hall
  for (let z = 595; z < 640; z += 9) [-13, 13].forEach(o => pillar(pathX(z) + o, z, 11, 0.9, 0xd8ccb4));
  const hx = pathX(660), col = 0xc8bca4;
  wallSeg(hx - 24, 662, 48, 14, Math.PI / 2, col, 2); wallSeg(hx + 24, 662, 48, 14, Math.PI / 2, col, 2); wallSeg(hx, 686, 48, 14, 0, col, 2);
  wallSeg(hx - 15, 638, 18, 14, 0, col, 2); wallSeg(hx + 15, 638, 18, 14, 0, col, 2);
  for (let z = 646; z < 684; z += 9) [-14, 14].forEach(o => { addB('cyl', 'stone', hx + o, H(hx + o, z) + 7, z, 1.6, 14, 1.6, 0, 0, 0, tint(0xd8ccb4)); addCol(hx + o, z, 1); });
  addB('box', 'gold', hx, H(hx, 682) + 1.4, 682, 4, 2.8, 2.4, 0, 0, 0, 0xc8a850); addB('box', 'gold', hx, H(hx, 683) + 3.5, 683.2, 4, 4, 0.6, 0, 0, 0, 0xc8a850);
}

// ---------- the Crownlands ----------
for (let z = -258; z > -590; z -= 30) [-1, 1].forEach(s => { const broken = rnd() < 0.35; pillar(pathX(z) + s * 9, z, broken ? rr(2, 5) : rr(9, 13), 0.8, 0xc8a850, 'gold'); });
const crystals = [];
for (let i = 0; i < 70; i++){
  const x = rr(-210, 210), z = rr(-690, -250); if (!walkable(x, z) || roadNear(x, z).d < 8 || zoneHit(x, z, 3)) continue;
  const n = 2 + (rnd() * 4 | 0);
  for (let k = 0; k < n; k++){ const px = x + rr(-2.5, 2.5), pz = z + rr(-2.5, 2.5), s = rr(0.6, 2.2); addB('oct', 'glow', px, H(px, pz) + s * 0.8, pz, s * 0.45, s * 1.5, s * 0.45, rr(-0.4, 0.4), rr(0, 3), rr(-0.4, 0.4), 0xffffff); }
  addCol(x, z, 2.2); zone(x, z, 4); crystals.push({ x, z });
}
// fallen fragments of the Crown, half buried
[[-95, -330, 24, 0.3], [120, -420, 30, 1.2], [-70, -520, 20, 2.2], [150, -600, 26, 0.7]].forEach(([x, z, R, yaw]) => {
  const m = mesh(new THREE.TorusGeometry(R, 2.2, 10, 64, Math.PI * 0.9), BMAT.gold); m.material = m.material.clone(); m.material.color.setHex(0xd8b860);
  m.position.set(x, H(x, z) - R * 0.35, z); m.rotation.set(0, yaw, rr(-0.3, 0.3)); scene.add(m);
  [-1, 1].forEach(s => { const fx = x + Math.cos(yaw) * s * R * 0.94, fz = z - Math.sin(yaw) * s * R * 0.94; addCol(fx, fz, 3); zone(fx, fz, 6); });
});
// Orvek's court: a ring of golden pillars around the road
for (let i = 0; i < 12; i++){ const a = i / 12 * TAU; if (Math.abs(Math.sin(a)) > 0.94) continue; pillar(pathX(-486) + Math.cos(a) * 20, -486 + Math.sin(a) * 20, rnd() < 0.3 ? rr(3, 6) : rr(10, 14), 1, 0xc8a850, 'gold'); }

// =====================================================================
//  Arenas
// =====================================================================
function fogShader(){ return new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: { t: { value: 0 }, op: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'varying vec2 vUv; uniform float t,op; void main(){ float a = sin(vUv.x*11.+t*1.3+sin(vUv.y*7.+t))*sin(vUv.y*8.-t*1.7)*.5+.5; float e = smoothstep(0.,.18,vUv.x)*smoothstep(1.,.82,vUv.x)*smoothstep(0.,.08,vUv.y)*smoothstep(1.,.55,vUv.y); gl_FragColor = vec4(vec3(1.,.82,.5)*(.35+.65*a), e*(.32+.38*a)*op); }' }); }
const GATE_HALF = 0.13;
ARENAS.forEach(A => {
  const floor = mesh(new THREE.CylinderGeometry(A.R - 1, A.R + 1, 0.6, 72), mat(A.id === 'crown' ? 0x6a5e4e : 0x5c5751, { roughness: 0.9, metalness: A.id === 'crown' ? 0.2 : 0, flatShading: false }), false);
  floor.position.set(A.x, A.h - 0.2, A.z); scene.add(floor);
  [10, 20].forEach(r => { const ring = mesh(new THREE.TorusGeometry(r, 0.18, 6, 96), A.id === 'crown' ? BMAT.gold : STONE_D, false); ring.rotation.x = Math.PI / 2; ring.position.set(A.x, A.h + 0.1, A.z); scene.add(ring); });
  const segs = 30, isGate = am => A.gates.some(g => Math.abs(angDiff(am, g)) < GATE_HALF + 0.04);
  for (let i = 0; i < segs; i++){
    const am = (i + 0.5) / segs * TAU; if (isGate(am)) continue;
    const x = A.x + Math.sin(am) * A.R, z = A.z + Math.cos(am) * A.R;
    const len = 2 * A.R * Math.sin(Math.PI / segs) + 0.4, h = rnd() < 0.3 ? rr(2.2, 3) : rr(3.5, 6.5);
    addB('box', 'stone', x, A.h + h / 2 - 0.3, z, len, h, 1.4, 0, am + Math.PI / 2, 0, tint(A.wall));
    if (i % 3 === 0){ const ph = rr(9, 15); addB('cyl', A.id === 'crown' ? 'gold' : 'stone', x, A.h + ph / 2 - 0.3, z, 1.9, ph, 1.9, 0, 0, 0, tint(A.trim)); }
  }
  const n = Math.round(TAU * A.R / 1.4);
  for (let i = 0; i < n; i++){ const a = i / n * TAU; addCol(A.x + Math.sin(a) * (A.R + 0.2), A.z + Math.cos(a) * (A.R + 0.2), 1.0, isGate(a) ? A : null); }
  A.fogs = [];
  A.gates.forEach(g => {
    [-1, 1].forEach(s => { const a = g + s * (GATE_HALF + 0.03); const x = A.x + Math.sin(a) * A.R, z = A.z + Math.cos(a) * A.R; addB('cyl', 'stone', x, A.h + 5.7, z, 2.4, 12, 2.4, 0, 0, 0, tint(A.trim)); addCol(x, z, 1.4); });
    const gx = A.x + Math.sin(g) * (A.R - 0.2), gz = A.z + Math.cos(g) * (A.R - 0.2);
    addB('box', A.id === 'crown' ? 'gold' : 'stone', gx, A.h + 11.2, gz, 11.5, 1.4, 1.8, 0, g, 0, tint(A.trim));
    const fm = fogShader(), fg = new THREE.Mesh(new THREE.PlaneGeometry(9, 10), fm);
    fg.position.set(A.x + Math.sin(g) * A.R, A.h + 4.8, A.z + Math.cos(g) * A.R); fg.rotation.y = g; scene.add(fg);
    A.fogs.push(fg);
  });
});

// =====================================================================
//  Lanterns
// =====================================================================
const IRON = mat(0x2b2520, { metalness: 0.7, roughness: 0.45 });
const FLAME_M = new THREE.MeshBasicMaterial({ color: 0xffb04a }), EMBER_M = new THREE.MeshBasicMaterial({ color: 0x7a3a18 });
SHRINES.forEach(s => {
  s.y = H(s.x, s.z);
  const g = new THREE.Group(); g.position.set(s.x, s.y, s.z);
  const base = mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.5, 12), STONE_D); base.position.y = 0.2; g.add(base);
  const post = mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.4, 8), IRON); post.position.y = 1.4; g.add(post);
  const cage = new THREE.Group(); cage.position.y = 2.85; g.add(cage);
  for (let i = 0; i < 4; i++){ const b = box(0.05, 0.7, 0.05, IRON); const a = i / 4 * TAU + Math.PI / 4; b.position.set(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3); cage.add(b); }
  const capT = mesh(new THREE.ConeGeometry(0.45, 0.35, 4), IRON); capT.position.y = 0.52; capT.rotation.y = Math.PI / 4; cage.add(capT);
  s.flame = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), FLAME_M); s.flame.visible = false; cage.add(s.flame);
  s.ember = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), EMBER_M); cage.add(s.ember);
  s.lit = false; s.group = g;
  scene.add(g);
  addCol(s.x, s.z, 1.1);
});
// a small pool of point lights follows the nearest lanterns
const lampPool = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xff9a3c, 0, 18, 2); scene.add(l); return l; });
let lampT = 0;
const lampCol = new THREE.Color(0xff9a3c);
function updateLamps(dt, ts, c){
  lampT -= dt;
  if (lampT <= 0){
    lampT = 0.5;
    const cand = [];
    SHRINES.forEach(s => { const d = Math.hypot(s.x - c.x, s.z - c.z); if (d < 120) cand.push([d, s, 0]); });
    TORCHES.forEach(t => { const d = Math.hypot(t.x - c.x, t.z - c.z); if (d < 40) cand.push([d * 1.2, t, 1]); });
    cand.sort((a, b) => a[0] - b[0]);
    lampPool.forEach((l, i) => {
      const q = cand[i]; l.userData.s = q ? q[1] : null; l.userData.torch = q ? q[2] : 0;
      if (!q) return;
      const o = q[1];
      if (q[2]){ l.position.set(o.x, o.y, o.z); l.color.setHex(o.col); l.distance = 16; }
      else { l.position.set(o.x, o.y + 2.9, o.z); l.color.copy(lampCol); l.distance = 18; }
    });
    SHRINES.forEach(s => s.group.visible = Math.hypot(s.x - c.x, s.z - c.z) < drawDist());
  }
  lampPool.forEach((l, i) => {
    const s = l.userData.s; const fl = Math.sin(ts * 0.009 + i) * 0.25 + Math.sin(ts * 0.023 + i * 2) * 0.15;
    l.intensity = !s ? 0 : l.userData.torch ? 1.7 + fl : s.lit ? 2.2 + fl : 0.35;
  });
}
// the bearer's own lantern, lit underground
const carryLight = new THREE.PointLight(0xffb070, 0, 24, 1.6); scene.add(carryLight);

// =====================================================================
//  Foes and pickups
// =====================================================================
SPAWNS.forEach(([t, x, z]) => new Enemy(t, x, z, t === 'elite' ? 0 : rr(0, TAU)));
ARENAS.forEach(A => { A.boss = new Enemy(A.bossType, A.x, A.z - 4, 0); });
const boss = ARENAS[0].boss;
const pickGeo = new THREE.SphereGeometry(0.13, 12, 10), pickMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0 });
const PICKS = PICKDEF.map(([id, item, qty, x, z]) => {
  const m = new THREE.Mesh(pickGeo, pickMat); m.position.set(x, Math.max(H(x, z), WATER_Y) + 0.6, z); scene.add(m);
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

// =====================================================================
//  Vegetation and rocks
// =====================================================================
{
  const TN = 3200;
  const trunkG = new THREE.CylinderGeometry(0.16, 0.3, 1, 7); trunkG.translate(0, 0.5, 0);
  const trunks = new THREE.InstancedMesh(trunkG, mat(0xffffff, { metalness: 0, roughness: 0.95 }), TN);
  const leafG = new THREE.IcosahedronGeometry(1, 1);
  const leaves = new THREE.InstancedMesh(leafG, mat(0xffffff, { metalness: 0, roughness: 0.85, flatShading: true }), TN * 2);
  const pineG = new THREE.ConeGeometry(1, 1, 8); pineG.translate(0, 0.5, 0);
  const pines = new THREE.InstancedMesh(pineG, mat(0xffffff, { metalness: 0, roughness: 0.9 }), TN * 3);
  const branchG = new THREE.CylinderGeometry(0.05, 0.1, 1, 5); branchG.translate(0, 0.5, 0);
  const branches = new THREE.InstancedMesh(branchG, mat(0xffffff, { metalness: 0, roughness: 0.95 }), TN * 3);
  const PAL = {
    core: [0xd49a2e, 0xc77d22, 0xb8a33a, 0x9e8a2c, 0xe0b04a, 0x8c6a24],
    fen: [0x4a5a32, 0x3a4a2a, 0x5a6238, 0x46502e],
    city: [0x4a5a2a, 0x5a6a30, 0x8a7a30, 0x3a4a24],
    pine: [0x2a3e32, 0x324a3a, 0x24382c],
  };
  const DENS = [1, 0.85, 1.3, 0.25, 0.3];
  const c = new THREE.Color(), d0 = new THREE.Object3D();
  let ti = 0, li = 0, pi = 0, bi = 0, tries = 0;
  const put = (im, i, x, y, z, rx, ry, rz, sx, sy, sz, col) => { d0.position.set(x, y, z); d0.rotation.set(rx, ry, rz); d0.scale.set(sx, sy, sz); d0.updateMatrix(); im.setMatrixAt(i, d0.matrix); im.setColorAt(i, c.setHex(col)); };
  while (ti < TN && tries < 40000){
    tries++;
    const x = rr(-700, 700), z = rr(-700, 700);
    const b = biomeAt(x, z), rd = roadNear(x, z).d;
    if (rnd() > DENS[b] / 1.3 || rd < 9 || zoneHit(x, z, 2)) continue;
    const y = H(x, z); if (y > 62 || (b === 1 && y < WATER_Y - 0.5 && rnd() < 0.6)) continue;
    const walk = walkable(x, z); if (!walk && rnd() < 0.55) continue;
    if (b === 2 || (b === 0 && y > 26 && rnd() < 0.5)){ // pines
      const h = rr(6, 12), r0 = rr(1.6, 2.4);
      put(trunks, ti++, x, y - 0.3, z, 0, rr(0, 3), 0, 1.2, h * 0.35, 1.2, 0x3a2c20);
      for (let k = 0; k < 3 && pi < TN * 3; k++){ const r = r0 * (1 - k * 0.25), yy = y + h * (0.22 + k * 0.24); put(pines, pi++, x, yy, z, 0, rr(0, 3), 0, r, h * 0.42, r, k === 2 && b === 2 ? 0xdde4ec : pick(PAL.pine)); }
    } else if (b === 4 || (b === 1 && rnd() < 0.45)){ // dead / charred trees
      const h = rr(5, 10);
      put(trunks, ti++, x, y - 0.2, z, rr(-.08, .08), rr(0, 3), rr(-.08, .08), 0.9 + h * 0.03, h, 0.9 + h * 0.03, b === 4 ? 0x1e1814 : 0x3a3428);
      for (let k = 0; k < 3 && bi < TN * 3; k++){ const a = rr(0, TAU); put(branches, bi++, x, y + h * rr(0.5, 0.85), z, Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9, 1, rr(2, 3.5), 1, b === 4 ? 0x1e1814 : 0x3a3428); }
      if (b === 1 && li < TN * 2 && rnd() < 0.6){ const s = rr(2, 3); put(leaves, li++, x, y + h * 0.85, z, 0, rr(0, 3), 0, s, s * 0.6, s, pick(PAL.fen)); }
    } else { // broadleaf
      const h = b === 3 ? rr(5, 8) : rr(4, 8), dead = rnd() < 0.08;
      put(trunks, ti++, x, y - 0.2, z, rr(-.06, .06), rr(0, 3), rr(-.06, .06), 1 + h * .05, h, 1 + h * .05, 0x4a3826);
      if (!dead && li < TN * 2 - 1){
        const pal = b === 0 ? PAL.core : b === 1 ? PAL.fen : PAL.city, s = b === 3 ? rr(1.2, 1.8) : rr(1.7, 2.8);
        put(leaves, li++, x, y + h * 0.9, z, rr(0, 3), rr(0, 3), 0, s, s * rr(b === 3 ? 1.4 : 0.8, b === 3 ? 2 : 1.1), s, pick(pal));
        put(leaves, li++, x + rr(-1, 1), y + h * 0.9 + s * 0.7, z + rr(-1, 1), rr(0, 3), rr(0, 3), 0, s * 0.6, s * 0.6, s * 0.6, pick(pal));
      }
    }
    if (walk) addCol(x, z, 0.55);
  }
  [[trunks, ti], [leaves, li], [pines, pi], [branches, bi]].forEach(([im, n]) => { OVER.push(im); im.count = n; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; if (im.instanceColor) im.instanceColor.needsUpdate = true; scene.add(im); });
}
{ // rocks
  const N = 900, rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 1), mat(0xffffff, { roughness: 1, metalness: 0 }), N);
  rocks.castShadow = rocks.receiveShadow = true; rocks.frustumCulled = false;
  const RC = [0x7b7368, 0x4e5446, 0x8a90a0, 0xa09684, 0x3a3230];
  const c = new THREE.Color(), d0 = new THREE.Object3D();
  let i = 0, tries = 0;
  while (i < N && tries < 20000){
    tries++;
    const x = rr(-700, 700), z = rr(-700, 700);
    if (roadNear(x, z).d < 6 || zoneHit(x, z, 1)) continue;
    const b = biomeAt(x, z), s = rr(0.5, b === 2 ? 3.6 : 2.6), walk = walkable(x, z);
    if (!walk && rnd() < 0.5) continue;
    d0.position.set(x, H(x, z) + s * 0.15, z); d0.rotation.set(rr(0, 3), rr(0, 3), rr(0, 3)); d0.scale.set(s * rr(.8, 1.4), s * rr(.5, .9), s); d0.updateMatrix();
    rocks.setMatrixAt(i, d0.matrix); rocks.setColorAt(i++, c.setHex(RC[b]).multiplyScalar(rr(0.85, 1.12)));
    if (s > 0.9 && walk) addCol(x, z, s * 0.95);
  }
  rocks.count = i; rocks.instanceColor.needsUpdate = true; scene.add(rocks); OVER.push(rocks);
}
// dungeon doorways in the overworld
const doorMat = new THREE.MeshBasicMaterial({ color: 0x050403 });
DUNGEONS.forEach(D => {
  const { x, z } = D.ent, rc = roadNear(x, z), yaw = Math.atan2(rc.x - x, rc.z - z), y = H(x, z) - 0.3;
  const c = Math.cos(yaw), sn = Math.sin(yaw), col = D.theme.wall;
  [-1, 1].forEach(sd => { const px = x + c * sd * 2.4, pz = z - sn * sd * 2.4; addB('box', 'stone', px, y + 2.6, pz, 1.3, 5.6, 1.3, 0, yaw, 0, tint(col)); addCol(px, pz, 0.9); });
  addB('box', 'stone', x, y + 5.6, z, 6.4, 1.1, 1.6, 0, yaw, 0, tint(col, -0.1));
  addB('box', 'stone', x - sn * 2.2, y + 0.9, z - c * 2.2, 6.2, 2.4, 3.6, 0, yaw, 0, tint(col, -0.2));
  addB('cone4', 'stone', x - sn * 2.4, y + 7.0, z - c * 2.4, 4.4, 2.6, 4.4, 0, yaw, 0, tint(col, -0.15));
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.8), doorMat); hole.position.set(x + sn * 0.05, y + 2.5, z + c * 0.05); hole.rotation.y = yaw; scene.add(hole); OVER.push(hole);
  D.torchOver = [];
  [-1, 1].forEach(sd => { const tx = x + c * sd * 3.3 + sn * 0.6, tz = z - sn * sd * 3.3 + c * 0.6; addB('oct', 'flame', tx, y + 3.6, tz, 0.16, 0.32, 0.16, 0, 0, 0, D.theme.torch); D.torchOver.push([tx, y + 3.6, tz]); });
  addCol(x - sn * 2.2, z - c * 2.2, 2.2);
});
flushBatches([]);

// ---------- dungeon interiors ----------
const TORCHES = [];
DUNGEONS.forEach(D => {
  const t = D.theme, z0 = D.arenaZ - D.R - 6, z1 = 12;
  const fm = new THREE.MeshStandardMaterial({ color: t.floor, roughness: 0.85, metalness: 0.05, bumpMap: detailTex, bumpScale: 0.08, envMapIntensity: 0.2 });
  fm.map = detailTex.clone(); fm.map.repeat.set((D.x1 - D.x0) / 6, (z1 - z0) / 6); fm.map.needsUpdate = true;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(D.x1 - D.x0, z1 - z0), fm);
  floor.rotation.x = -Math.PI / 2; floor.position.set(D.ox, DUN_Y, (z0 + z1) / 2); floor.receiveShadow = true; scene.add(floor); UNDER.push(floor);
  const S = 2, walk = (x, z) => dunWalk(x, z);
  let n = 0;
  for (let x = D.x0 + 1; x < D.x1; x += S) for (let z = z0; z < z1; z += S){
    if (walk(x, z) || Math.hypot(x - D.ox, z - D.arenaZ) < D.R + 2.5) continue;
    let edge = false;
    for (let a = -1; a <= 1 && !edge; a++) for (let b = -1; b <= 1; b++) if ((a || b) && walk(x + a * S, z + b * S)){ edge = true; break; }
    if (!edge) continue;
    const h = 6 + hash(x, z) * 3;
    addB('box', 'stone', x, DUN_Y + h / 2 - 0.2, z, S + 0.05, h, S + 0.05, 0, 0, 0, tint(t.wall, (hash(z, x) - 0.5) * 0.25));
    if (D.id === 'grotto' && hash(x * 2, z) < 0.18){ const sc = rr(0.5, 1.4); addB('oct', 'ice', x + rr(-.5, .5), DUN_Y + sc, z + rr(-.5, .5), sc * 0.5, sc * 1.6, sc * 0.5, rr(-.4, .4), rr(0, 3), rr(-.4, .4), 0xbfe4ff); }
    if (++n % 11 === 0){ TORCHES.push({ x, y: DUN_Y + 3.2, z, col: t.torch }); addB('box', 'wood', x, DUN_Y + 2.7, z, 0.25, 0.7, 0.25, 0, 0, 0, 0x3a2a1a); addB('oct', 'flame', x, DUN_Y + 3.2, z, 0.18, 0.36, 0.18, 0, 0, 0, t.torch); }
  }
  D.rooms.forEach(([rx, rz, w, d], i) => {
    if (i === 0) return;
    const cx = D.ox + rx;
    if (w >= 14 && d >= 14) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const px = cx + a * (w / 2 - 3), pz = rz + b * (d / 2 - 3); addB('cyl', 'stone', px, DUN_Y + 4, pz, 1.4, 8, 1.4, 0, 0, 0, tint(t.trim)); addCol(px, pz, 0.9); });
    for (let k = 0; k < 3; k++){
      const px = cx + rr(-w / 2 + 2, w / 2 - 2), pz = rz + rr(-d / 2 + 2, d / 2 - 2);
      if (zoneHit(px, pz, 1)) continue;
      if (D.id === 'catacomb') addB('box', 'stone', px, DUN_Y + 0.45, pz, 1.1, 0.9, 2.3, 0, rr(0, 3), 0, tint(t.trim, -0.2));
      else if (D.id === 'gaol') addB('cyl', 'wood', px, DUN_Y + 0.6, pz, 1.2, 1.2, 1.2, 0, 0, 0, 0x4a3a2a);
      else addB('oct', D.id === 'grotto' ? 'ice' : 'stone', px, DUN_Y + 0.5, pz, 0.9, 0.8, 0.9, rr(0, 3), rr(0, 3), 0, D.id === 'grotto' ? 0xbfe4ff : tint(t.wall));
      addCol(px, pz, 0.8);
    }
  });
  const e = D.exit;
  addB('box', 'stone', e.x, DUN_Y + 0.3, e.z + 1.5, 4, 0.6, 2, 0, 0, 0, tint(t.trim)); addB('box', 'stone', e.x, DUN_Y + 0.9, e.z + 2.6, 4, 1.8, 1.6, 0, 0, 0, tint(t.trim));
  [-2.4, 2.4].forEach(o => addB('box', 'stone', e.x + o, DUN_Y + 3, e.z + 1.5, 0.9, 6, 0.9, 0, 0, 0, tint(t.trim)));
  addB('box', 'stone', e.x, DUN_Y + 6.2, e.z + 1.5, 5.8, 0.8, 1.2, 0, 0, 0, tint(t.trim));
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.4, 12, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe0b0, transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  shaft.position.set(e.x, DUN_Y + 6, e.z + 1.5); scene.add(shaft); UNDER.push(shaft);
  addCol(e.x, e.z + 2.4, 1.6);
});
DUNGEONS.forEach(D => D.torchOver.forEach(([x, y, z]) => TORCHES.push({ x, y, z, col: D.theme.torch })));

flushBatches(UNDER);

// ---------- grass that follows the player ----------
const GN = 9000;
const grassG = new THREE.ConeGeometry(0.07, 0.6, 3); grassG.translate(0, 0.3, 0);
const grass = new THREE.InstancedMesh(grassG, mat(0xffffff, { metalness: 0, roughness: 1, flatShading: false }), GN);
grass.frustumCulled = false; grass.receiveShadow = true; scene.add(grass);
const GC = [[0xc9a54a, 0xb08a35, 0x9a8a3a, 0xd8b65e], [0x5a6a3a, 0x4a5a2e, 0x6a7a40, 0x7a7a48], [0xa8b098, 0x8a9a80, 0xc8d0c0, 0x9aa890], [0xa09a5a, 0x8a8a48, 0xb0a868, 0x7a7a40], [0x7a3a1a, 0x5a3020, 0xa0582a, 0x6a4a3a]];
let grassAt = null;
function regrowGrass(cx, cz){
  grassAt = { x: cx, z: cz };
  const d0 = new THREE.Object3D(), c = new THREE.Color(), R = 70, S = 1.45;
  let i = 0;
  for (let gx = Math.floor((cx - R) / S); gx <= Math.floor((cx + R) / S) && i < GN; gx++) for (let gz = Math.floor((cz - R) / S); gz <= Math.floor((cz + R) / S) && i < GN; gz++){
    const x = (gx + hash(gx, gz)) * S, z = (gz + hash(gz + 7, gx - 3)) * S;
    const dx = x - cx, dz = z - cz; if (dx * dx + dz * dz > R * R) continue;
    const b = biomeAt(x, z), keep = [0.75, 0.9, 0.35, 0.45, 0.35][b];
    if (hash(gx * 1.3, gz * 2.1) > keep) continue;
    const rd = roadNear(x, z).d; if (rd < 2.6) continue;
    if (ARENAS.some(A => Math.hypot(x - A.x, z - A.z) < A.R + 2)) continue;
    const y = H(x, z), s = 0.7 + hash(gx * 3.7, gz) * 0.9;
    if (b === 2 && y > 30) continue;
    const tall = b === 1 ? 1.9 : 1;
    d0.position.set(x, Math.max(y, b === 1 ? WATER_Y - 0.3 : y) - 0.05, z); d0.rotation.set((hash(gx, gz * 3) - 0.5) * 0.6, hash(gz, gx) * 3, (hash(gx * 5, gz) - 0.5) * 0.6); d0.scale.set(s, s * tall * (0.7 + hash(gz * 2, gx) * 0.6), s); d0.updateMatrix();
    grass.setMatrixAt(i, d0.matrix); grass.setColorAt(i++, c.setHex(GC[b][(hash(gx * 9, gz * 4) * 4) | 0]));
  }
  grass.count = i; grass.instanceMatrix.needsUpdate = true; if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
}
function updateGrass(x, z){ if (inDun) return; if (!grassAt || Math.hypot(x - grassAt.x, z - grassAt.z) > 22) regrowGrass(x, z); }

// =====================================================================
//  Regional atmosphere
// =====================================================================
const ATMO = [
  { fog: 0xc39465, d: 0.0060, top: 0x3c3f5e, low: 0x5a4630, hs: 0xffe3b8, hg: 0x4a3b2c, hi: 0.85, sun: 0xffc683, si: 1.45, sc: 0xffb860, cloud: 0xfff0dc },
  { fog: 0x7d8a76, d: 0.0098, top: 0x46565c, low: 0x3a4030, hs: 0xc8d8c0, hg: 0x2a3020, hi: 0.8, sun: 0xd8dcc0, si: 0.9, sc: 0xc8d0a0, cloud: 0xc8d0c0 },
  { fog: 0xc4d0dc, d: 0.0070, top: 0x5a7aa8, low: 0x8a9aa8, hs: 0xe8f0ff, hg: 0x5a6070, hi: 0.95, sun: 0xfff0e0, si: 1.55, sc: 0xfff0d0, cloud: 0xffffff },
  { fog: 0xa8868a, d: 0.0066, top: 0x3a3458, low: 0x5a4048, hs: 0xf0d8d0, hg: 0x4a3a3a, hi: 0.85, sun: 0xffb890, si: 1.3, sc: 0xffa070, cloud: 0xf0d0c8 },
  { fog: 0xb8703e, d: 0.0064, top: 0x2a1e30, low: 0x5a2a18, hs: 0xffd8a0, hg: 0x4a2a1a, hi: 0.8, sun: 0xffb060, si: 1.5, sc: 0xff9040, cloud: 0xffd8a0 },
].map(a => ({ fog: new THREE.Color(a.fog), d: a.d, top: new THREE.Color(a.top), low: new THREE.Color(a.low), hs: new THREE.Color(a.hs), hg: new THREE.Color(a.hg), hi: a.hi, sun: new THREE.Color(a.sun), si: a.si, sc: new THREE.Color(a.sc).multiplyScalar(0.55), cloud: new THREE.Color(a.cloud) }));
const atmo = { fog: new THREE.Color(), d: 0, top: new THREE.Color(), low: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color(), hi: 0, sun: new THREE.Color(), si: 0, sc: new THREE.Color(), cloud: new THREE.Color() };
const _at = { fog: new THREE.Color(), top: new THREE.Color(), low: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color(), sun: new THREE.Color(), sc: new THREE.Color(), cloud: new THREE.Color() };
let envBake = 0, envBiome = -1;
const DATMO = Object.fromEntries(DUNGEONS.map(D => { const f = new THREE.Color(D.theme.fog); return [D.id, { fog: f, d: 0.042, top: f.clone(), low: f.clone(), hs: new THREE.Color(0x8a8070), hg: new THREE.Color(0x1a1612), hi: 0.5, sun: new THREE.Color(D.theme.torch), si: 0.12, sc: f.clone(), cloud: f.clone() }]; }));
let inDun = null;
function setUnderground(D){
  if (inDun === D) return;
  inDun = D;
  OVER.forEach(m => m.visible = !D); water.visible = !D; grass.visible = !D; crown.visible = !D;
  if (D) chunks.forEach(c => c.mesh.visible = false);
}
function updateAtmosphere(dt, x, z, snap){
  const D = dunAt(x); setUnderground(D);
  const w = D ? null : biomeW(x, z);
  for (const k in _at) _at[k].setRGB(0, 0, 0);
  let d = 0, hi = 0, si = 0;
  (D ? [1] : w).forEach((wt, i) => { if (wt <= 0) return; const A = D ? DATMO[D.id] : ATMO[i]; for (const k in _at){ _at[k].r += A[k].r * wt; _at[k].g += A[k].g * wt; _at[k].b += A[k].b * wt; } d += A.d * wt; hi += A.hi * wt; si += A.si * wt; });
  const t = snap ? 1 : 1 - Math.exp(-dt * 0.9);
  for (const k in _at) atmo[k].lerp(_at[k], t);
  atmo.d = lerp(atmo.d, d, t); atmo.hi = lerp(atmo.hi, hi, t); atmo.si = lerp(atmo.si, si, t);
  scene.fog.color.copy(atmo.fog); scene.background.copy(atmo.fog); scene.fog.density = atmo.d * [1.25, 1, 0.82][SET.draw];
  const u = sky.material.uniforms; u.hor.value.copy(atmo.fog); u.top.value.copy(atmo.top); u.low.value.copy(atmo.low); u.sunCol.value.copy(atmo.sc); u.cloud.value.copy(atmo.cloud);
  hemi.color.copy(atmo.hs); hemi.groundColor.copy(atmo.hg); hemi.intensity = atmo.hi; sun.color.copy(atmo.sun); sun.intensity = atmo.si;
  carryLight.intensity = lerp(carryLight.intensity, D ? 1.6 : 0, t); carryLight.position.set(P.pos.x, P.pos.y + 2.4, P.pos.z);
  const b = D ? 10 + DUNGEONS.indexOf(D) : biomeAt(x, z);
  envBake -= dt;
  if (snap || (b !== envBiome && envBake <= 0) || envBake < -12){ envBiome = b; envBake = 3; bakeEnv(); }
}
function ambientParticles(c, b){
  const y0 = H(c.x, c.z);
  if (inDun){ if (rnd() < 0.4) spawnP(c.x + rr(-14, 14), y0 + rr(0.5, 5), c.z + rr(-14, 14), rr(-0.1, 0.1), rr(-0.05, 0.1), rr(-0.1, 0.1), rr(4, 7), inDun.id === 'grotto' ? [0.7, 0.85, 1] : [0.45, 0.42, 0.38], 0, 0.2); return; }
  if (b === 2){ for (let i = 0; i < 3; i++) spawnP(c.x + rr(-30, 30), y0 + rr(6, 14), c.z + rr(-30, 30), rr(-0.4, 0.4), rr(-1.6, -0.8), rr(-0.4, 0.4), 8, [0.85, 0.88, 0.95], 0, 0.1); return; }
  if (rnd() > 0.6) return;
  const col = b === 1 ? [0.5, 0.65, 0.3] : b === 3 ? [0.55, 0.5, 0.48] : b === 4 ? (rnd() < 0.5 ? C_GOLD : C_EMBER) : C_EMBER;
  spawnP(c.x + rr(-28, 28), y0 + rr(0, 4), c.z + rr(-28, 28), rr(-0.3, 0.6), b === 1 ? rr(0.05, 0.25) : rr(0.3, 0.9), rr(-0.3, 0.3), rr(3, 6), col, b === 3 ? 0.03 : -0.05, 0.1);
}
