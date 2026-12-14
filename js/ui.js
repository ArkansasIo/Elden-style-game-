'use strict';
// =====================================================================
//  Cinderveil — HUD, menus, saving, world flow, input (keyboard, mouse,
//  touch, PlayStation and Xbox controllers) and the main loop
// =====================================================================
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtTime = t => { t = Math.floor(t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`; };
const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
const num = n => Math.round(n).toLocaleString();
const sgn = n => (n >= 0 ? '+' : '') + n;

// ================= Input mode and button glyphs =================
let inputMode = 'kb', padType = 'xb';
const GLYPH = {
  sel: ['E', '✕', 'A'], back: ['Esc', '○', 'B'], tab: ['Tab', 'L1 · R1', 'LB · RB'], adj: ['A · D', '◀ ▶', '◀ ▶'], interact: ['E', '✕', 'A'],
  attack: ['LMB', 'R1', 'RB'], heavy: ['F', 'R2', 'RT'], guard: ['RMB', 'L1', 'LB'], roll: ['Space', '○', 'B'], use: ['R', '□', 'X'], cycle: ['C', '↓', '↓'],
  lock: ['Q', 'R3', 'RS'], menu: ['Esc', 'Options', 'Menu'], map: ['M', 'Create', 'View'], sprint: ['Shift', 'Hold ○', 'Hold B'], move: ['WASD', 'L stick', 'L stick'], look: ['Mouse', 'R stick', 'R stick'],
};
const curPad = () => SET.pad === 1 ? 'ps' : SET.pad === 2 ? 'xb' : padType;
const G = a => { const g = GLYPH[a]; if (!g) return a; return inputMode === 'pad' ? g[curPad() === 'ps' ? 1 : 2] : isTouch && inputMode !== 'kb2' && a === 'interact' ? 'Use' : g[0]; };
const keyCap = a => `<span class="k${inputMode === 'pad' ? ' pad ' + curPad() : ''}">${esc(G(a))}</span>`;
function setInputMode(m){ if (inputMode === m) return; inputMode = m; if (Menu.isOpen()) Menu.render(); }

// ================= HUD helpers =================
let toastT = 0, bigT = 0, hurtV = 0, areaT = 0, currentRegion = null;
function showToast(msg, dur = 2.5){ if (!msg) return; const t = $('toast'); t.textContent = msg; t.style.opacity = 1; toastT = dur; }
function showBig(h, cls, p, dur){ const b = $('bigText'); $('bigH').textContent = h; $('bigP').textContent = p || ''; b.className = cls; b.style.opacity = 1; bigT = dur; }
function flashHurt(){ hurtV = 1; }
function showArea(name, sub){ $('areaName').innerHTML = esc(name) + (sub ? `<small>${esc(sub)}</small>` : ''); $('area').style.opacity = 1; areaT = 4; }
function gainEmbers(n){
  P.embers += n;
  const g = $('emberGain'); g.textContent = '+' + num(n); g.style.opacity = 1;
  clearTimeout(g._t); g._t = setTimeout(() => g.style.opacity = 0, 1600);
}
const rarCol = id => { const r = rarOf(id); return r >= 0 ? RARITY[r].col : 'transparent'; };
const rarTag = id => { const r = rarOf(id); return r >= 0 ? `<span class="rar" style="color:${RARITY[r].col}">${'◆'.repeat(1)} ${r + 1} · ${RARITY[r].name}</span>` : ''; };
function obtain(id, qty = 1, silent = false){
  const it = ITEMS[id]; if (!it) return;
  inv[id] = (inv[id] || 0) + qty;
  if (it.read && !notes.includes(id)) notes.push(id);
  if (MAPFRAG[id]) showToast('Map updated: ' + it.name.replace('Map: ', ''), 2.4);
  if (it.cat === 'tool' && !eq.quick.includes(id)){ const j = eq.quick.indexOf(null); if (j >= 0) eq.quick[j] = id; }
  updateCross();
  if (silent) return;
  sfx.pickup();
  const row = document.createElement('div'); row.className = 'lootrow'; row.style.borderLeftColor = rarCol(id);
  row.innerHTML = `${icon(it.icon, it.tint, 28)}<span>${esc(it.name)}</span><span class="q">${qty > 1 ? '× ' + qty : ''}</span>`;
  const L = $('loot'); L.appendChild(row);
  while (L.children.length > 5) L.firstChild.remove();
  setTimeout(() => { row.style.opacity = 0; setTimeout(() => row.remove(), 700); }, 4200);
}
function updateCross(){
  if (!eq) return;
  const w = ITEMS[eq.rh], s = eq.lh && ITEMS[eq.lh];
  $('csR').innerHTML = w ? icon(w.icon, w.tint, 38) : '';
  $('csL').innerHTML = s ? icon(s.icon, s.tint, 38) : '';
  const q = eq.quick[P.qi];
  if (q){ const it = ITEMS[q]; $('csQ').innerHTML = icon(it.icon, it.tint, 38) + `<span class="n">${count(q)}</span>`; $('qName').textContent = it.name; }
  else { $('csQ').innerHTML = ''; $('qName').textContent = ''; }
}
function savePulse(){ const s = $('saveIc'); s.classList.add('on'); clearTimeout(s._t); s._t = setTimeout(() => s.classList.remove('on'), 1400); }
function rumble(strength, ms){
  if (!SET.rumble || inputMode !== 'pad') return;
  const gp = activePad(); if (!gp || !gp.vibrationActuator) return;
  try { gp.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(strength, 0, 1), weakMagnitude: clamp(strength * 0.7, 0, 1) }); } catch (e) {}
}
const titleOf = () => { let t = TITLES[0]; for (const x of TITLES) { try { if (x.cond()) t = x; } catch (e) {} } return t; };
const kingdomOf = r => KINGDOMS[r ? r.macro : 'core'];

// ================= Save / load =================
const store = () => { try { return window.localStorage; } catch (e) { return null; } };
function freshState(o = {}){
  const org = ORIGINS.find(x => x.id === o.origin) || ORIGINS[0], kin = LINEAGES.find(x => x.id === o.kin) || LINEAGES[0];
  const st = Object.assign({}, org.st); for (const k in kin.bonus) st[k] += kin.bonus[k];
  const quick = ['flask', ...Object.keys(org.inv).filter(id => ITEMS[id].cat === 'tool')].slice(0, 5); while (quick.length < 5) quick.push(null);
  return Object.assign({
    v: 2, name: o.name || 'Wanderer', origin: org.id, kin: kin.id, look: o.look || null, embers: 0,
    inv: Object.assign({ flask: 1 }, org.inv), eq: Object.assign({ tal: [null, null, null, null], quick }, org.eq),
    qi: 0, maxFlasks: 4, flasks: 4, lit: [], lastShrine: -1, taken: [], notes: [], regions: [], felled: [], looted: [], slain: {}, upg: {},
    story: 0, quests: {}, tier: 0, bought: {}, remnant: null, playTime: 0, kills: 0, pos: null, yaw: Math.PI,
  }, st);
}
function migrate(S){
  if (!S || S.v >= 2) return S;
  const F = freshState({});
  S.felled = S.felled || []; S.looted = S.looted || [];
  if (S.bossDefeated){ S.felled.push('boss'); S.looted.push('boss'); }
  if (S.eliteDrop){ S.felled.push('elite'); S.looted.push('elite'); }
  S.eq.tal = [...(S.eq.tal || []), null, null, null, null].slice(0, 4);
  ['dex', 'res', 'lore'].forEach(k => { if (S[k] === undefined) S[k] = 10; });
  S.origin = 'wanderer'; S.kin = 'human'; S.name = 'Wanderer';
  return Object.assign(F, S, { v: 2 });
}
function snapshot(){
  const D = dunAt(P.pos.x);
  return {
    v: 2, build: VERSION.buildId, name: P.name, origin: P.origin, kin: P.kin, look: P.look,
    vig: P.vig, end: P.end, str: P.str, dex: P.dex, res: P.res, lore: P.lore, embers: P.embers,
    inv: Object.assign({}, inv), eq: JSON.parse(JSON.stringify(eq)), qi: P.qi,
    maxFlasks: P.maxFlasks, flasks: P.flasks, lit: SHRINES.map(s => s.lit), lastShrine: P.lastShrine,
    taken: [...taken], notes: [...notes], regions: [...regions], felled: [...felled], looted: [...looted], slain: Object.assign({}, slain), upg: Object.assign({}, upg),
    story: storyCh, quests: Object.assign({}, quests), tier: worldTier, bought: Object.assign({}, bought), playTime, kills,
    remnant: remnant ? { x: remnant.pos.x, z: remnant.pos.z, amount: remnant.amount } : null,
    pos: P.alive && !fightA ? { x: P.pos.x, z: P.pos.z } : null, yaw: P.yaw, region: currentRegion, dun: D ? D.id : null,
    level: pLevel(), savedAt: Date.now(),
  };
}
function writeSave(){
  if (!eq || mode === 'title') return false;
  const s = store(); if (!s) return false;
  try { s.setItem(SAVE_KEY, JSON.stringify(snapshot())); savePulse(); return true; } catch (e) { return false; }
}
function readSave(){ try { const s = store(); const t = s && s.getItem(SAVE_KEY); return t ? migrate(JSON.parse(t)) : null; } catch (e) { return null; } }
let bought = {};
function applyState(S){
  S = Object.assign(freshState({ origin: S.origin, kin: S.kin }), S);
  ATTRS.forEach(([k]) => P[k] = S[k]); P.embers = S.embers; P.maxFlasks = S.maxFlasks;
  P.name = S.name; P.origin = S.origin; P.kin = S.kin; P.look = S.look;
  inv = Object.assign({}, S.inv); inv.flask = 1;
  eq = JSON.parse(JSON.stringify(S.eq)); eq.tal = [...(eq.tal || []), null, null, null, null].slice(0, 4); P.qi = S.qi || 0;
  SHRINES.forEach((s, i) => s.lit = !!S.lit[i]); P.lastShrine = S.lastShrine;
  taken = new Set(S.taken); notes = [...S.notes]; regions = new Set(S.regions); felled = new Set(S.felled); looted = new Set(S.looted);
  slain = Object.assign({}, S.slain); upg = Object.assign({}, S.upg); storyCh = S.story || 0; quests = Object.assign({}, S.quests); worldTier = clamp(S.tier || 0, 0, 4); bought = Object.assign({}, S.bought);
  playTime = S.playTime; kills = S.kills;
  remnant = S.remnant ? { pos: new V3(S.remnant.x, H(S.remnant.x, S.remnant.z), S.remnant.z), amount: S.remnant.amount } : null;
  syncPicks();
  P.hp = 1e9; P.st = 1e9; recalcStats(); P.hp = P.maxHp; P.st = P.maxSt; P.flasks = clamp(S.flasks, 0, P.maxFlasks);
  refreshPlayerLook(); prig.wMat.emissive.setHex(prig.glow || 0); P.grease = 0; cureAilments(); P.warm = 0;
  endBossFight(); lockT = null; cine = null; fieldBoss = null; dismissSpirits(true);
  enemies.forEach(e => e.reset());
  let px, pz, yaw = S.yaw;
  const inArena = p => ARENAS.some(A => Math.hypot(p.x - A.x, p.z - A.z) < A.R + 1);
  if (S.pos && !inArena(S.pos) && walkable(S.pos.x, S.pos.z)){ px = S.pos.x; pz = S.pos.z; }
  else if (P.lastShrine >= 0){ const s = SHRINES[P.lastShrine]; px = s.x - 2; pz = s.z + 1.5; }
  else { px = pathX(114); pz = 114; yaw = Math.PI; }
  placePlayer(px, pz, yaw);
  currentRegion = null; areaT = 0;
  updateCross();
}
function placePlayer(x, z, yaw = Math.PI){
  P.pos.set(x, H(x, z), z); P.yaw = yaw; cam.yaw = yaw; cam.pitch = 0.22;
  cam.tgt.set(x, P.pos.y + 1.6, z); cam.look.copy(cam.tgt);
  P.alive = true; setPState('move'); P.kb.set(0, 0, 0); P.invuln = 1.2; buf = null;
  prig.root.position.copy(P.pos); prig.root.rotation.y = yaw; applyRig(prig, basePose(), 1);
  if (!dunAt(x)){ ensureChunks(x, z, 220); }
  updateGrass(x, z); updateAtmosphere(1, x, z, true);
  party.forEach(a => { a.pos.set(x + rr(-2, 2), 0, z + rr(-2, 2)); });
  regionT = 0;
}

// ================= Settings =================
function saveSettings(){ try { localStorage.setItem(SET_KEY, JSON.stringify(SET)); } catch (e) {} }
function loadSettings(){ try { const t = localStorage.getItem(SET_KEY); if (t) SET = Object.assign({}, SET_DEF, JSON.parse(t)); } catch (e) {} }
let lastRes = -1;
function applySettings(){
  camera.fov = SET.fov; camera.updateProjectionMatrix();
  renderer.toneMappingExposure = 0.9 + SET.bright * 0.085;
  const en = SET.shadows > 0;
  if (renderer.shadowMap.enabled !== en){
    renderer.shadowMap.enabled = en;
    scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); });
  }
  sun.castShadow = en;
  const size = SET.shadows === 1 ? 1024 : 4096;
  if (sun.shadow.mapSize.x !== size){ sun.shadow.mapSize.set(size, size); if (sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map = null; } }
  if (lastRes !== SET.res){ lastRes = SET.res; onResize(); }
  $('hudCore').hidden = !SET.hud;
  applyVolumes();
}

// ================= World flow =================
function killPlayer(){
  P.alive = false; setPState('dead'); lockT = null; sfx.death(); rumble(1, 500); Music.play('death');
  remnant = P.embers > 0 ? { pos: P.pos.clone(), amount: P.embers } : null;
  if (fightA && remnant){ const A = fightA, g = A.gates[0]; remnant.pos.set(A.x + Math.sin(g) * (A.R + 3), 0, A.z + Math.cos(g) * (A.R + 3)); remnant.pos.y = H(remnant.pos.x, remnant.pos.z); }
  P.embers = 0;
  setTimeout(() => showBig('THE EMBER GUTTERS', 'red', '', 3.2), 900);
  setTimeout(() => loading(respawn), 4300);
}
function respawn(){
  const s = SHRINES[P.lastShrine];
  if (s) placePlayer(s.x - 2, s.z + 1.5); else placePlayer(pathX(114), 114);
  P.hp = P.maxHp; P.st = P.maxSt; P.flasks = P.maxFlasks; cureAilments();
  resetWorld(); dismissSpirits(true); writeSave();
}
function resetWorld(){ enemies.forEach(e => e.reset()); endBossFight(); fieldBoss = null; }
function beginBossFight(A){
  fightA = A; const b = A.boss;
  b.setState('intro');
  $('bossBar').hidden = false; $('bossName').innerHTML = `${esc(b.def.name)}<small>${esc(b.def.rank)}</small>`;
  Music.play(bossTrack(b)); sfx.boom(); camShake(0.4); rumble(0.6, 300);
  lockT = b;
  party.forEach((a, i) => { a.pos.set(P.pos.x + (i - 1) * 2, 0, P.pos.z + 1.5); });
}
function endBossFight(){ fightA = null; if (!fieldBoss) $('bossBar').hidden = true; }
function onUniqueDefeated(e, items){
  if (fightA && fightA.boss === e) endBossFight();
  if (fieldBoss === e){ fieldBoss = null; $('bossBar').hidden = true; }
  Music.play('victory');
  const head = e.def.rank === 'Great Enemy' ? 'GREAT ENEMY FELLED' : e.def.rank === 'Dungeon Lord' ? 'DUNGEON LORD FELLED' : e.def.rank === 'Champion' ? 'CHAMPION FELLED' : 'FOE FELLED';
  showBig(head, 'gold', e.def.name, 5); sfx.victory(); rumble(0.5, 400);
  if (e.type === 'boss') setTimeout(() => showToast('The Cinder Gate lies open. The Crownlands wait beyond it.', 4), 5200);
  if (e.type === 'boss' || e.type === 'aurenne' || ['ossric', 'gorrow', 'kaldrith', 'vesk'].filter(t => felled.has(t)).length === 2 || e.type === 'orvek'){
    const nt = WORLD_TIERS.findIndex((t, i) => i > 0 && tierUnlocked(i) && i > worldTier);
    if (nt > 0) setTimeout(() => showToast(WORLD_TIERS[nt].name + ' unlocked. Change it at any lantern.', 3.5), 6000);
  }
  setTimeout(() => { items.forEach(id => obtain(id)); writeSave(); }, 2500);
}
function nearestShrine(){ let b = null, bd = 3.2; SHRINES.forEach((s, i) => { const d = Math.hypot(s.x - P.pos.x, s.z - P.pos.z); if (d < bd){ bd = d; b = i; } }); return b; }
function nearGate(){
  if (fightA) return null;
  for (const A of ARENAS){
    if (A.open() || !A.boss || A.boss.dead) continue;
    const dc = Math.hypot(P.pos.x - A.x, P.pos.z - A.z); if (dc < A.R || dc > A.R + 6) continue;
    for (const g of A.gates){ if (Math.hypot(P.pos.x - (A.x + Math.sin(g) * (A.R + 2)), P.pos.z - (A.z + Math.cos(g) * (A.R + 2))) < 3.4) return { A, g }; }
  }
  return null;
}
function nearDoor(){
  const D = dunAt(P.pos.x);
  if (D) return Math.hypot(P.pos.x - D.exit.x, P.pos.z - D.exit.z) < 3.2 ? { D, out: true } : null;
  for (const d of DUNGEONS) if (Math.hypot(P.pos.x - d.ent.x, P.pos.z - d.ent.z) < 3.8) return { D: d, out: false };
  return null;
}
function nearNpc(){ for (const n of NPCS) if (Math.hypot(n.x - P.pos.x, n.z - P.pos.z) < 3) return n; return null; }
function nearRemnant(){ return remnant && Math.hypot(remnant.pos.x - P.pos.x, remnant.pos.z - P.pos.z) < 2.2; }
const foesNear = r => enemies.some(e => !e.dead && !e.isBoss && (e.state === 'chase' || e.state === 'attack') && e.pos.distanceTo(P.pos) < r);
function interact(){
  if (mode !== 'play' || !P.alive || P.state !== 'move') return;
  if (nearRemnant()){ gainEmbers(remnant.amount); burst(remnant.pos.clone().add(new V3(0, 0.8, 0)), 40, 3, C_GOLD, 1, -1, 1); remnant = null; sfx.heal(); showToast('Lost embers reclaimed', 1.8); return; }
  const pk = nearPick(); if (pk){ takePick(pk); writeSave(); return; }
  const npc = nearNpc(); if (npc){ if (foesNear(16)){ showToast('Not while foes are near', 1.6); return; } openMenu('npc', { id: npc.def.id }); return; }
  const si = nearestShrine();
  if (si !== null){
    if (foesNear(22)){ showToast('You cannot rest while foes are near', 2); return; }
    const s = SHRINES[si];
    if (!s.lit){ s.lit = true; showBig('LANTERN KINDLED', 'gold', s.name, 2.6); }
    restAt(si);
    return;
  }
  const dr = nearDoor();
  if (dr){
    if (foesNear(14)){ showToast('Foes are too close', 1.6); return; }
    const D = dr.D;
    loading(() => {
      if (dr.out){ const rc = roadNear(D.ent.x, D.ent.z), yaw = Math.atan2(rc.x - D.ent.x, rc.z - D.ent.z); placePlayer(D.ent.x + Math.sin(yaw) * 3.5, D.ent.z + Math.cos(yaw) * 3.5, yaw); }
      else placePlayer(D.exit.x, D.exit.z - 2.5, Math.PI);
      writeSave();
    }, 1400);
    return;
  }
  const g = nearGate();
  if (g){ const { A } = g; cine = { from: P.pos.clone(), to: new V3(A.x + Math.sin(g.g) * (A.R - 5), 0, A.z + Math.cos(g.g) * (A.R - 5)), A }; setPState('cine'); lockT = null; }
}
function restAt(si){
  P.lastShrine = si; P.hp = P.maxHp; P.st = P.maxSt; P.flasks = P.maxFlasks; cureAilments();
  enemies.forEach(e => { if (!e.isBoss) e.reset(); });
  sfx.rest(); setPState('rest'); P.yaw = Math.atan2(SHRINES[si].x - P.pos.x, SHRINES[si].z - P.pos.z);
  applyRig(prig, (() => { const T = basePose(); T.kL = 1.6; T.kR = 0.1; T.lL = 1.2; T.lR = -0.2; T.bodyY = 0.6; T.head = 0.3; T.aRx = -0.5; T.aLx = -0.4; return T; })(), 1);
  prig.root.rotation.y = P.yaw;
  writeSave(); updateCross();
  openMenu('grace', { si });
}
function canTravel(){
  if (fightA) return 'You cannot travel during this battle';
  if (fieldBoss) return 'You cannot travel while a champion hunts you';
  if (foesNear(30)) return 'You cannot travel while foes are near';
  return null;
}
function travelTo(i){
  Menu.closeAll(true);
  loading(() => { const s = SHRINES[i]; placePlayer(s.x - 2, s.z + 1.5); P.lastShrine = i; writeSave(); });
}
function loading(cb, dur = 1600){
  const L = $('loading');
  const pool = TIPS.filter(id => ITEMS[id]);
  const id = pool[(Math.random() * pool.length) | 0], it = ITEMS[id];
  $('lIc').innerHTML = icon(it.icon, it.tint, 110); $('lName').innerHTML = esc(it.name) + rarTag(id); $('lDesc').textContent = it.desc;
  L.hidden = false; mode = 'loading';
  setTimeout(() => { cb(); setTimeout(() => { L.hidden = true; mode = 'play'; prig.root.visible = true; if (!isTouch && !pointerLocked && inputMode === 'kb') showToast('Click to take control', 2.5); }, 350); }, dur);
}
function startGame(state){
  Menu.closeAll(true);
  initAudio();
  loading(() => {
    applyState(state);
    $('hud').hidden = false; if (isTouch && inputMode !== 'pad') $('touch').hidden = false;
    applySettings();
    if (!state.savedAt) setTimeout(() => { showBig('ACT I · THE UNKINDLED', 'gold', ACTS[0][2], 6); }, 900);
  }, 1800);
}
function returnToTitle(){
  if (P.alive) writeSave();
  endBossFight(); lockT = null; dismissSpirits(true);
  $('hud').hidden = true; $('touch').hidden = true;
  if (document.pointerLockElement){ suppressUnlock = true; document.exitPointerLock(); }
  mode = 'title'; Menu.stack = []; Menu.open('title');
}

// ================= Vendors (people of the world) =================
const NPCS = MERCHANTS.map(def => {
  let x, z;
  if (def.town){ x = pathX(def.town[1]) + def.town[0]; z = def.town[1] - 1.6; }
  else { const s = SHRINES[def.at]; x = s.x + 2.6; z = s.z - 2.2; }
  const look = def.id === 'corra' ? { kind: 'human', armor: 0x4a3a2a, cloth: 0x6a3a1a, trim: 0x9a7040, weapon: { kind: 'hammer', len: 0.8, head: 0.7 }, helm: null, eye: 0xffd080, metal: 0x6a6058 }
    : { kind: 'human', armor: 0x5a4a3a, cloth: def.id === 'orsolo' ? 0x5a2a5a : def.id === 'maud' ? 0x3a4a2a : 0x6a4a2a, trim: 0xb08c4a, weapon: { kind: 'sword', len: 0.4 }, helm: 'hood', eye: 0xffd080, metal: 0x7a6a5a, capeLen: 1.2 };
  const rig = buildRig(look); rig.root.position.set(x, H(x, z), z); scene.add(rig.root);
  const T = basePose(); T.aRx = 0.1; T.aLx = 0.1; applyRig(rig, T, 1);
  addCol(x, z, 0.6);
  return { def, x, z, rig, yaw: 0 };
});

// ================= Stats / detail helpers =================
const fmt1 = v => (Math.round(v * 10) / 10).toFixed(1);
function cmpRow(label, a, b, higherBetter = true, f = v => v){
  if (b === undefined || b === a) return `<div class="sr"><span>${label}</span><span>${f(a)}</span></div>`;
  const cls = (b > a) === higherBetter ? 'up' : 'down';
  return `<div class="sr"><span>${label}</span><span>${f(a)}<i class="ar">→</i><b class="${cls}">${f(b)}</b></span></div>`;
}
function charRows(a, b){
  const rows = [
    cmpRow('Attack power', a.atkPower, b && b.atkPower),
    cmpRow('Elemental attack', a.elemPower, b && b.elemPower),
    cmpRow('Guard', a.guardPct, b && b.guardPct, true, v => v + '%'),
    cmpRow('Absorption', a.absPct, b && b.absPct, true, v => v + '%'),
    cmpRow('Armor class', armorClass(a), b && armorClass(b)),
    cmpRow('Poise', a.poise, b && b.poise),
    cmpRow('Max HP', a.maxHp, b && b.maxHp),
    cmpRow('Equip load', a.load, b && b.load, false, v => fmt1(v) + ' / ' + fmt1(a.maxLoad)),
  ];
  const ra = a.rollType, rb = b ? b.rollType : ra, order = ['Light', 'Medium', 'Heavy', 'Overloaded'];
  rows.push(`<div class="sr"><span>Roll</span><span>${ra}${rb !== ra ? `<i class="ar">→</i><b class="${order.indexOf(rb) < order.indexOf(ra) ? 'up' : 'down'}">${rb}</b>` : ''}</span></div>`);
  return rows.join('');
}
const speedWord = s => s >= 1.3 ? 'Swift' : s >= 0.95 ? 'Standard' : s >= 0.75 ? 'Slow' : 'Ponderous';
function itemDetail(id, extra = ''){
  if (!id) return `<div class="det"><div class="dtop"><div class="dic">${icon('none', '#5a4a32', 50)}</div><div><h3>Empty</h3><div class="dcat">Nothing equipped</div></div></div>${extra}</div>`;
  const it = ITEMS[id]; let rows = '';
  const held = it.cat === 'tool' || it.cat === 'key' || it.cat === 'mat' ? `<div class="sr"><span>Held</span><span>${count(id)}${id === 'flask' ? ' / ' + P.maxFlasks : ''}</span></div>` : '';
  if (it.cat === 'weapon'){
    const s = computeStats(P, Object.assign({}, eq, { rh: id })), sc = WSCALE[it.cls] || [0.6, 0.6];
    rows = `<div class="sr"><span>Class</span><span>${esc(WCLASS[it.cls].name || it.cls)}</span></div><div class="sr"><span>Reinforcement</span><span>+${upgLv(id)} / 9</span></div><div class="sr"><span>Attack power</span><span>${s.atkPower}${it.elem ? ` + ${s.elemPower} ${ELEM[it.elem].name.toLowerCase()}` : ''}</span></div><div class="sr"><span>Scaling</span><span>Str ${scaleGrade(sc[0])} · Dex ${scaleGrade(sc[1])}</span></div><div class="sr"><span>Requires</span><span class="${P.str >= it.req ? '' : 'down'}">${it.req} Strength</span></div><div class="sr"><span>Speed</span><span>${speedWord(it.spd)}</span></div><div class="sr"><span>Reach</span><span>${it.range > 0.3 ? 'Long' : it.range < -0.2 ? 'Short' : 'Standard'}</span></div><div class="sr"><span>Weight</span><span>${fmt1(it.weight)}</span></div>`;
  } else if (it.cat === 'shield'){
    rows = `<div class="sr"><span>Damage blocked</span><span>${Math.round(it.guard * 100)}%</span></div><div class="sr"><span>Guard boost</span><span>${Math.round(it.stab * 40)}</span></div><div class="sr"><span>Weight</span><span>${fmt1(it.weight)}</span></div>`;
  } else if (it.cat === 'armor'){
    rows = `<div class="sr"><span>Slot</span><span>${SLOT_LABEL[it.slot]}</span></div>${it.set && SET_NAMES[it.set] ? `<div class="sr"><span>Set</span><span>${esc(SET_NAMES[it.set])}</span></div>` : ''}<div class="sr"><span>Absorption</span><span>${(it.abs * 100).toFixed(1)}%</span></div><div class="sr"><span>Poise</span><span>${it.poise}</span></div><div class="sr"><span>Weight</span><span>${fmt1(it.weight)}</span></div>`;
  } else if (it.cat === 'talisman'){
    rows = `<div class="sr"><span>Effect</span><span>${esc(it.effect)}</span></div><div class="sr"><span>Weight</span><span>${fmt1(it.weight)}</span></div>`;
  } else if (it.cat === 'tool'){
    rows = held + `<div class="sr"><span>Effect</span><span>${esc(it.effect)}</span></div>`;
  } else rows = held;
  return `<div class="det"><div class="dtop"><div class="dic" style="border-color:${rarCol(id)}">${icon(it.icon, it.tint, 60)}</div><div><h3>${esc(it.cat === 'weapon' ? wName(id) : it.name)}</h3><div class="dcat">${CAT_LABEL[it.cat]} ${rarTag(id)}</div></div></div>${rows}<p class="ddesc">${esc(it.desc)}</p>${extra}</div>`;
}
function cellHtml(id, attrs = '', opts = {}){
  const it = id && ITEMS[id];
  const ic = it ? icon(it.icon, it.tint, 40) : icon(opts.ph || 'none', '#d6b260', 40);
  const q = it && (it.cat === 'tool' || it.cat === 'key' || it.cat === 'mat') && opts.qty !== false ? `<span class="q">${count(id)}</span>` : '';
  const up = it && it.cat === 'weapon' && upgLv(id) ? `<span class="q">+${upgLv(id)}</span>` : '';
  const eqd = opts.eqd ? '<span class="eqd"></span>' : '';
  const rb = it && rarOf(id) > 0 ? ` style="box-shadow:inset 0 -3px 0 ${rarCol(id)}"` : '';
  return `<div class="cell${!it ? ' ph' : ''}${opts.locked ? ' dis lock' : ''}" data-nav ${attrs}${rb}>${opts.locked ? icon('none', '#5a4a32', 30) : ic}${q}${up}${eqd}</div>`;
}
const isEquipped = id => [eq.rh, eq.lh, eq.head, eq.chest, eq.arms, eq.legs, ...eq.tal].includes(id);
function slotItem(slot){
  if (slot.startsWith('tal')) return eq.tal[+slot[3]];
  if (slot[0] === 'q') return eq.quick[+slot[1]];
  return eq[slot];
}
function slotFits(slot, it){
  if (slot === 'rh') return it.cat === 'weapon';
  if (slot === 'lh') return it.cat === 'shield';
  if (slot.startsWith('tal')) return it.cat === 'talisman';
  if (slot[0] === 'q') return it.cat === 'tool';
  return it.cat === 'armor' && it.slot === slot;
}
function eqWith(slot, id){
  const e = JSON.parse(JSON.stringify(eq));
  if (slot.startsWith('tal')){ const i = +slot[3]; if (id){ const j = e.tal.indexOf(id); if (j >= 0) e.tal[j] = null; } e.tal[i] = id; }
  else if (slot[0] === 'q'){ const i = +slot[1]; if (id){ const j = e.quick.indexOf(id); if (j >= 0) e.quick[j] = null; } e.quick[i] = id; }
  else e[slot] = id;
  return e;
}
function equip(slot, id){
  eq = eqWith(slot, id);
  if (!eq.quick[P.qi]) cycleQuick();
  recalcStats(); refreshPlayerLook(); updateCross();
}
function slotForItem(id){
  const it = ITEMS[id];
  if (it.cat === 'weapon') return 'rh';
  if (it.cat === 'shield') return 'lh';
  if (it.cat === 'armor') return it.slot;
  if (it.cat === 'talisman'){ for (let i = 0; i < talSlots(); i++) if (!eq.tal[i]) return 'tal' + i; return 'tal0'; }
  return null;
}

// ================= Menu engine =================
const uiRoot = $('ui');
const Menu = {
  stack: [],
  isOpen(){ return this.stack.length > 0; },
  top(){ return this.stack[this.stack.length - 1]; },
  open(id, st = {}){ this.stack.push({ id, st, focus: st.focus || 0 }); this.render(); },
  replace(id, st = {}){ this.stack.pop(); this.open(id, st); },
  back(){
    const s = this.top(); if (!s) return;
    if (SCR[s.id].noBack) return;
    if (SCR[s.id].onBack && SCR[s.id].onBack(s.st) === false) return;
    this.stack.pop(); sfx.mBack();
    if (!this.stack.length) this.done(); else this.render();
  },
  closeAll(silent){ this.stack = []; this.done(silent); },
  done(){
    uiRoot.hidden = true; uiRoot.innerHTML = ''; document.body.classList.remove('inmenu');
    if (mode === 'menu'){ mode = 'play'; if (P.state === 'rest') setPState('move'); if (!isTouch && inputMode === 'kb') requestLock(); }
  },
  render(){
    const s = this.top(); if (!s) return;
    const scr = SCR[s.id];
    uiRoot.hidden = false; document.body.classList.add('inmenu');
    const keys = scr.keys ? scr.keys(s.st) : [['sel', 'Select', 'sel'], ['back', 'Back', 'back']];
    uiRoot.innerHTML = scr.html(s.st, s) + (keys.length ? `<div class="keys">${keys.map(([k, l, a]) => `<span data-key="${a || ''}">${keyCap(k)}${l}</span>`).join('')}</div>` : '');
    const n = this.navs();
    if (n.length) this.setFocus(clamp(s.focus, 0, n.length - 1), true);
    if (scr.after) scr.after(s.st, s);
  },
  navs(){ return [...uiRoot.querySelectorAll('[data-nav]')]; },
  setFocus(i, silent){
    const n = this.navs(); if (!n.length) return;
    i = clamp(i, 0, n.length - 1);
    const s = this.top(), changed = s.focus !== i;
    n.forEach((el, j) => el.classList.toggle('sel', j === i));
    s.focus = i;
    const el = n[i];
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const scr = SCR[s.id];
    if (scr.focus) scr.focus(el, s.st, s);
    if (changed && !silent) sfx.mMove();
  },
  move(dx, dy){
    const n = this.navs(), s = this.top(), cur = n[s.focus]; if (!cur) return;
    const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = -1, bs = 1e9;
    n.forEach((el, i) => {
      if (i === s.focus) return;
      const b = el.getBoundingClientRect(), vx = b.left + b.width / 2 - ax, vy = b.top + b.height / 2 - ay;
      const along = vx * dx + vy * dy; if (along <= 4) return;
      const sc = along + Math.abs(vx * dy - vy * dx) * 2.5;
      if (sc < bs){ bs = sc; best = i; }
    });
    if (best < 0 && dy !== 0 && n.length > 1){
      const cols = n.filter(el => Math.abs(el.getBoundingClientRect().left - a.left) < 4);
      if (cols.length > 1) best = n.indexOf(dy > 0 ? cols[0] : cols[cols.length - 1]);
    }
    if (best >= 0) this.setFocus(best);
  },
  activate(){
    const s = this.top(), el = this.navs()[s.focus]; if (!el) return;
    if (el.classList.contains('dis')){ sfx.mErr(); if (el.dataset.why) showToast(el.dataset.why, 2); return; }
    sfx.mSel(); SCR[s.id].act(el, s.st, s);
  },
  adjust(d){
    const s = this.top(), el = this.navs()[s.focus], scr = SCR[s.id];
    if (el && el.hasAttribute('data-adj') && scr.adjust){ if (scr.adjust(el, d, s.st, s) !== false) sfx.mMove(); }
    else this.move(d, 0);
  },
  tab(d){ const s = this.top(), scr = SCR[s.id]; if (scr.tab){ scr.tab(d, s.st, s); sfx.mMove(); } },
  key(e){
    const k = e.key, s = this.top(), scr = SCR[s.id];
    if (e.target && e.target.tagName === 'INPUT'){
      if (k === 'Enter' || k === 'Escape' || k === 'ArrowDown' || k === 'ArrowUp'){ e.preventDefault(); e.target.blur(); if (k === 'ArrowDown') this.move(0, 1); if (k === 'ArrowUp') this.move(0, -1); }
      return;
    }
    e.preventDefault();
    if (scr.anyKey){ scr.anyKey(); return; }
    const kl = k.toLowerCase();
    if (k === 'ArrowUp' || kl === 'w') this.move(0, -1);
    else if (k === 'ArrowDown' || kl === 's') this.move(0, 1);
    else if (k === 'ArrowLeft' || kl === 'a') this.adjust(-1);
    else if (k === 'ArrowRight' || kl === 'd') this.adjust(1);
    else if (k === 'Enter' || kl === 'e' || k === ' ') this.activate();
    else if (k === 'Escape' || k === 'Backspace' || kl === 'q') this.back();
    else if (k === 'Tab') this.tab(e.shiftKey ? -1 : 1);
    else if (k === ']' || kl === 'x') this.tab(1);
    else if (k === '[' || kl === 'z') this.tab(-1);
  },
};
uiRoot.addEventListener('mousemove', e => {
  if (inputMode === 'pad') return;
  const el = e.target.closest('[data-nav]'); if (!el) return;
  const i = Menu.navs().indexOf(el); if (i >= 0 && i !== Menu.top().focus) Menu.setFocus(i);
});
uiRoot.addEventListener('click', e => {
  const s = Menu.top(); if (!s) return;
  const scr = SCR[s.id];
  if (scr.anyKey){ scr.anyKey(); return; }
  if (e.target.tagName === 'INPUT') return;
  const kb = e.target.closest('[data-key]');
  if (kb){ if (kb.dataset.key === 'back') Menu.back(); else if (kb.dataset.key === 'sel') Menu.activate(); else if (kb.dataset.key === 'tab') Menu.tab(1); return; }
  const tb = e.target.closest('[data-tab]');
  if (tb && scr.tabTo){ scr.tabTo(+tb.dataset.tab, s.st, s); sfx.mMove(); return; }
  const ad = e.target.closest('[data-d]');
  const el = e.target.closest('[data-nav]'); if (!el) return;
  const i = Menu.navs().indexOf(el); Menu.setFocus(i, true);
  if (ad && el.hasAttribute('data-adj')) Menu.adjust(+ad.dataset.d); else Menu.activate();
});
function openMenu(id, st){
  if (mode !== 'play' || !P.alive || P.state === 'cine') return;
  mode = 'menu';
  for (const k in keys) keys[k] = false; mouse.block = false; touchBlock = false; padIn.block = false; padIn.sprint = false;
  if (document.pointerLockElement){ suppressUnlock = true; document.exitPointerLock(); }
  sfx.mOpen();
  Menu.open(id, st);
}
const hdr = (t, sub) => `<div class="hd"><h2>${t}</h2>${sub ? `<span class="sub">${sub}</span>` : ''}</div>`;
const optH = (label, attrs = '', right = '', cls = '', note = '') => `<div class="opt ${cls}" data-nav ${attrs}><span>${label}${note ? `<span class="note">${note}</span>` : ''}</span>${right ? `<span class="r">${right}</span>` : ''}</div>`;
const adjH = (label, val, attrs = '', note = '') => `<div class="opt" data-nav data-adj ${attrs}><span>${label}${note ? `<span class="note">${note}</span>` : ''}</span><span class="adj"><i data-d="-1">◀</i><span>${val}</span><i data-d="1">▶</i></span></div>`;
const regionName = () => (REGIONS.find(r => r.id === currentRegion) || REGIONS[0]).name;
const tabsH = (list, cur) => `<div class="tabs">${list.map((l, i) => `<span class="tab${i === cur ? ' on' : ''}" data-tab="${i}">${l}</span>`).join('')}</div>`;
const tabbed = n => ({ tab(d, st, s){ st.tab = ((st.tab || 0) + d + n) % n; s.focus = 0; Menu.render(); }, tabTo(i, st, s){ st.tab = i; s.focus = 0; Menu.render(); } });
const empty = t => `<p class="empty">${t}</p>`;

// ================= Screens =================
const PAUSE_TILES = [['equip', 'Equipment', 'equip'], ['inventory', 'Inventory', 'pouch'], ['status', 'Status', 'status'], ['map', 'Map', 'map'], ['journal', 'Journal · Quests', 'book'], ['partyInfo', 'Party', 'talisman'], ['manual', 'Controls', 'keys'], ['system', 'System', 'gear']];
const INV_TABS = [['tool', 'Tools'], ['weapon', 'Armaments'], ['shield', 'Shields'], ['armor', 'Armor'], ['talisman', 'Talismans'], ['mat', 'Materials'], ['key', 'Key Items']];
const SET_TABS = Object.keys(SETTINGS);
const versionLine = () => `${VERSION.name} ${VERSION.string} “${VERSION.codename}” · build ${VERSION.build} · ${VERSION.buildId}`;
const SCR = {
  // ---------- title ----------
  press: {
    noBack: true, keys: () => [],
    html: () => `<div class="scr ttl clear"><div class="logo"><h1>CINDERVEIL</h1><div class="orn"></div></div><div class="pressany">Press any button</div><div class="legal">${esc(VERSION.subtitle)} · Progress saves in this browser</div><div class="ver">${esc(versionLine())}</div></div>`,
    anyKey(){ initAudio(); sfx.mOpen(); Menu.replace('title'); Music.play('title'); },
  },
  title: {
    noBack: true, keys: () => [['sel', 'Select', 'sel']],
    html(){
      const sv = readSave();
      const cont = sv ? optH('Continue', 'data-a="cont"', '', '', `${esc(sv.name || 'Wanderer')} · Level ${sv.level} · ${esc((REGIONS.find(r => r.id === sv.region) || REGIONS[0]).name)} · ${fmtTime(sv.playTime)}`) : optH('Continue', 'data-a="cont" data-why="No saved journey yet"', '', 'dis');
      return `<div class="scr ttl"><div class="logo"><h1>CINDERVEIL</h1><div class="orn"></div></div><div class="list">${cont}${optH('New Game', 'data-a="new"')}${optH('Settings', 'data-a="set"')}${optH('Controls', 'data-a="man"')}${optH('Credits & Version', 'data-a="about"')}</div><div class="legal">${esc(VERSION.subtitle)} · Progress saves in this browser</div><div class="ver">${esc(versionLine())}</div></div>`;
    },
    act(el){
      const a = el.dataset.a;
      if (a === 'cont'){ const sv = readSave(); if (sv) startGame(sv); }
      if (a === 'new'){
        if (readSave()) Menu.open('confirm', { msg: 'Begin a new journey? Your saved progress will be lost.', yes(){ Menu.open('create', newCreate()); } });
        else Menu.open('create', newCreate());
      }
      if (a === 'set') Menu.open('settings', { tab: 0 });
      if (a === 'man') Menu.open('manual');
      if (a === 'about') Menu.open('about', { tab: 0 });
    },
  },
  confirm: {
    html: st => `<div class="scr dim"><div class="dlg"><p>${esc(st.msg)}</p>${optH('Yes', 'data-a="y"')}${optH('No', 'data-a="n"')}</div></div>`,
    after(st){ if (!st.init){ st.init = true; Menu.setFocus(1, true); } },
    act(el, st){ if (el.dataset.a === 'y'){ const f = st.yes; Menu.stack.pop(); f(); if (Menu.isOpen()) Menu.render(); } else Menu.back(); },
  },
  // ---------- character creation ----------
  create: {
    rows: ['name', 'kin', 'origin', 'cloth', 'trim', 'skin', 'build', 'go'],
    html(st){
      const kin = LINEAGES[st.kin], org = ORIGINS[st.origin], at = createStats(st);
      return `<div class="scr create">${hdr('Create Character', 'Lineage, origin and appearance')}<div class="mbody"><div class="mcol main"><div class="list">
        <div class="opt" data-nav data-a="name"><span>Name</span><span class="r"><input id="cname" maxlength="16" value="${esc(st.name)}" spellcheck="false" autocomplete="off"></span></div>
        ${optH('Random name', 'data-a="rand"')}
        ${adjH('Lineage', esc(kin.name), 'data-k="kin"', esc(kin.trait))}
        ${adjH('Origin', esc(org.name), 'data-k="origin"')}
        ${adjH('Garb', esc(LOOKS.cloth[st.cloth][0]), 'data-k="cloth"')}
        ${adjH('Metal trim', esc(LOOKS.trim[st.trim][0]), 'data-k="trim"')}
        ${adjH('Complexion', esc(LOOKS.skin[st.skin][0]), 'data-k="skin"')}
        ${adjH('Build', esc(LOOKS.build[st.build][0]), 'data-k="build"')}
        ${optH('Begin your journey', 'data-a="go"', 'Level ' + pLevel(at))}</div></div>
        <div class="mcol side"><div class="panel"><div class="sl">${esc(kin.name)} · ${esc(org.name)}</div><p class="ddesc" style="margin-top:0">${esc(org.desc)}</p><p class="ddesc"><b>${esc(kin.trait)}.</b> ${esc(kin.tdesc)}</p></div>
        <div class="panel"><div class="sl">Attributes</div>${ATTRS.map(([k, l]) => `<div class="sr"><span>${l}</span><span>${at[k]}${kin.bonus[k] ? ` <b class="up">(+${kin.bonus[k]})</b>` : ''} <i class="mod">${sgn(abilityMod(at[k]))}</i></span></div>`).join('')}</div>
        <div class="panel"><div class="sl">Starting equipment</div><div class="grid small">${Object.keys(org.inv).map(id => cellHtml(id, '', { qty: false }).replace(' data-nav', '')).join('')}</div></div></div></div></div>`;
    },
    keys: () => [['adj', 'Change'], ['sel', 'Select', 'sel'], ['back', 'Back', 'back']],
    after(st){ const inp = $('cname'); if (inp) inp.addEventListener('input', () => { st.name = inp.value.trim().slice(0, 16); }); previewLook(st); },
    focus(el){ const inp = $('cname'); if (el.dataset.a === 'name' && inp && inputMode !== 'pad') inp.focus(); else if (inp) inp.blur(); },
    adjust(el, d, st){
      const k = el.dataset.k; if (!k) return false;
      const n = { kin: LINEAGES.length, origin: ORIGINS.length, cloth: LOOKS.cloth.length, trim: LOOKS.trim.length, skin: LOOKS.skin.length, build: LOOKS.build.length }[k];
      st[k] = (st[k] + d + n) % n; Menu.render(); return true;
    },
    act(el, st){
      const a = el.dataset.a;
      if (el.dataset.k){ this.adjust(el, 1, st); sfx.mMove(); return; }
      if (a === 'name'){ const inp = $('cname'); if (inp) inp.focus(); return; }
      if (a === 'rand'){ st.name = pick(NAME_POOL); Menu.render(); return; }
      if (a === 'go'){
        try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
        const look = { cloth: LOOKS.cloth[st.cloth][1], trim: LOOKS.trim[st.trim][1], skin: LOOKS.skin[st.skin][1], build: LOOKS.build[st.build][1] };
        startGame(freshState({ name: st.name || 'Wanderer', origin: ORIGINS[st.origin].id, kin: LINEAGES[st.kin].id, look }));
      }
    },
    onBack(){ prig.root.visible = false; },
  },
  // ---------- pause ----------
  pause: {
    html(){
      const s = P.stats, c = curChapter();
      return `<div class="scr">${hdr(esc(regionName()), esc(P.name) + ' · Level ' + pLevel() + ' · ' + WORLD_TIERS[worldTier].name + ' · ' + fmtTime(playTime))}<div class="mbody"><div class="mcol main"><div class="tiles">${PAUSE_TILES.map(([id, l, ic]) => `<div class="tile" data-nav data-go="${id}" data-label="${l}">${icon(ic, '#d6b260', 44)}</div>`).join('')}</div><div class="tlabel" id="tlabel"></div>
      ${c ? `<div class="panel obj"><div class="sl">Act ${ACTS[c.act][0]} · Chapter ${c.n} · ${esc(c.title)}</div><div class="sr"><span>Objective</span><span>${esc(c.goal)}</span></div></div>` : ''}</div>
      <div class="mcol side"><div class="panel"><div class="sl">${esc(P.name)} · ${esc(titleOf().name)}</div>
      <div class="sr"><span>HP</span><span>${P.hp} / ${P.maxHp}</span></div><div class="sr"><span>Stamina</span><span>${Math.round(Math.max(0, P.st))} / ${P.maxSt}</span></div>
      <div class="sr"><span>Embers held</span><span>${num(P.embers)}</span></div><div class="sr"><span>Cinder Flask</span><span>${P.flasks} / ${P.maxFlasks}</span></div>
      <div class="sr"><span>Attack power</span><span>${s.atkPower}</span></div><div class="sr"><span>Armor class</span><span>${armorClass()}</span></div><div class="sr"><span>Equip load</span><span>${fmt1(s.load)} / ${fmt1(s.maxLoad)} · ${s.rollType}</span></div>
      ${party.length ? `<div class="sr"><span>Party</span><span>${party.length + 1} / 4</span></div>` : ''}
      ${remnant ? `<div class="sr"><span>Lost embers</span><span>${num(remnant.amount)}</span></div>` : ''}</div></div></div></div>`;
    },
    focus(el){ $('tlabel').textContent = el.dataset.label; },
    act(el){ const g = el.dataset.go; Menu.open(g, g === 'journal' ? { tab: 0 } : {}); },
  },
  // ---------- equipment ----------
  equip: {
    html(){
      const ts = talSlots();
      const sec = (label, slots) => `<div><div class="sl">${label}</div><div class="slotrow">${slots.map(sl => cellHtml(slotItem(sl), `data-slot="${sl}"` + (sl.startsWith('tal') && +sl[3] >= ts ? ' data-why="Find a Talisman Pouch to open this slot"' : ''), { ph: SLOT_ICON[sl], locked: sl.startsWith('tal') && +sl[3] >= ts })).join('')}</div></div>`;
      return `<div class="scr">${hdr('Equipment')}<div class="mbody"><div class="mcol main"><div class="slots">
        ${sec('Armaments', ['rh', 'lh'])}${sec('Armor', ['head', 'chest', 'arms', 'legs'])}${sec('Talismans', ['tal0', 'tal1', 'tal2', 'tal3'])}${sec('Quick Items', ['q0', 'q1', 'q2', 'q3', 'q4'])}
        <div class="slotname" id="slotname"></div></div></div>
        <div class="mcol side"><div class="panel" id="det"></div><div class="panel"><div class="sl">Character</div><div id="sum"></div></div></div></div></div>`;
    },
    focus(el){ const sl = el.dataset.slot, id = slotItem(sl); $('slotname').textContent = SLOT_LABEL[sl] + (id ? ' · ' + (ITEMS[id].cat === 'weapon' ? wName(id) : ITEMS[id].name) : ''); $('det').innerHTML = itemDetail(id); $('sum').innerHTML = charRows(P.stats); },
    act(el){ Menu.open('equipPick', { slot: el.dataset.slot }); },
  },
  equipPick: {
    list(st){
      const ids = Object.keys(inv).filter(id => inv[id] > 0 && ITEMS[id] && slotFits(st.slot, ITEMS[id])).sort((a, b) => rarOf(b) - rarOf(a));
      return (st.slot === 'rh' ? [] : [null]).concat(ids);
    },
    html(st){
      const list = this.list(st), cur = slotItem(st.slot);
      const ci = list.indexOf(cur);
      if (!st.init){ st.init = true; Menu.top().focus = Math.max(0, ci); }
      return `<div class="scr">${hdr(SLOT_LABEL[st.slot], 'Choose what to equip')}<div class="mbody"><div class="mcol main"><div class="grid">${list.map(id => id ? cellHtml(id, `data-id="${id}"`, { eqd: id === cur || isEquipped(id) || eq.quick.includes(id) }) : `<div class="cell" data-nav data-id="">${icon('none', '#a0957f', 34)}</div>`).join('')}</div><div class="slotname" id="slotname"></div></div>
      <div class="mcol side"><div class="panel" id="det"></div><div class="panel"><div class="sl">Character</div><div id="sum"></div></div></div></div></div>`;
    },
    focus(el, st){
      const id = el.dataset.id || null;
      $('slotname').textContent = id ? (ITEMS[id].cat === 'weapon' ? wName(id) : ITEMS[id].name) : 'Unequip';
      $('det').innerHTML = itemDetail(id);
      $('sum').innerHTML = charRows(P.stats, st.slot[0] === 'q' ? undefined : computeStats(P, eqWith(st.slot, id)));
    },
    act(el, st){ equip(st.slot, el.dataset.id || null); Menu.back(); },
  },
  // ---------- inventory ----------
  inventory: Object.assign({
    ids(st){ const cat = INV_TABS[st.tab || 0][0]; return Object.keys(inv).filter(id => ITEMS[id] && ITEMS[id].cat === cat && inv[id] > 0).sort((a, b) => rarOf(b) - rarOf(a)); },
    html(st){
      st.tab = st.tab || 0;
      const ids = this.ids(st);
      return `<div class="scr">${hdr('Inventory', num(P.embers) + ' embers')}<div class="mbody"><div class="mcol main">${tabsH(INV_TABS.map(t => t[1]), st.tab)}
        ${ids.length ? `<div class="grid">${ids.map(id => cellHtml(id, `data-id="${id}"`, { eqd: isEquipped(id) || eq.quick.includes(id) })).join('')}</div>` : empty('Nothing here yet.') + '<div data-nav></div>'}
        <div class="slotname" id="slotname"></div></div><div class="mcol side"><div class="panel" id="det">${ids.length ? '' : itemDetail(null)}</div></div></div></div>`;
    },
    keys: () => [['tab', 'Category', 'tab'], ['sel', 'Select', 'sel'], ['back', 'Back', 'back']],
    focus(el){ const id = el.dataset.id; if (!id) return; $('slotname').textContent = ITEMS[id].cat === 'weapon' ? wName(id) : ITEMS[id].name; $('det').innerHTML = itemDetail(id); },
    act(el){ if (el.dataset.id) Menu.open('itemAct', { id: el.dataset.id }); },
  }, tabbed(INV_TABS.length)),
  itemAct: {
    opts(st){
      const it = ITEMS[st.id], o = [];
      if (it.cat === 'tool'){
        o.push(['use', 'Use', count(st.id) > 0 ? '' : 'You have none left']);
        o.push(['reg', eq.quick.includes(st.id) ? 'Remove from quick items' : 'Register to quick items']);
      } else if (it.read) o.push(['read', 'Read']);
      else if (st.id === 'seed') o.push(['info', 'Offer it at a lantern']);
      else if (it.cat === 'mat') o.push(['info2', 'Use it to reinforce at a lantern or smith']);
      else if (slotForItem(st.id)) o.push(isEquipped(st.id) ? ['uneq', 'Unequip', it.cat === 'weapon' ? 'You need an armament in hand' : ''] : ['eq', 'Equip']);
      o.push(['x', 'Cancel']);
      return o;
    },
    html(st){
      const it = ITEMS[st.id];
      return `<div class="scr dim"><div class="dlg"><div class="dlghead">${icon(it.icon, it.tint, 44)}<span>${esc(it.name)}</span></div>${this.opts(st).map(([a, l, why]) => optH(l, `data-a="${a}"${why ? ` data-why="${esc(why)}"` : ''}`, '', why ? 'dis' : '')).join('')}</div></div>`;
    },
    act(el, st){
      const a = el.dataset.a, id = st.id;
      if (a === 'use'){ Menu.closeAll(); if (!eq.quick.includes(id)){ const free = eq.quick.indexOf(null); if (free >= 0) eq.quick[free] = id; } P.qi = Math.max(0, eq.quick.indexOf(id)); updateCross(); if (eq.quick[P.qi] === id) useQuick(); return; }
      if (a === 'reg'){
        if (eq.quick.includes(id)) equip('q' + eq.quick.indexOf(id), null);
        else { const free = eq.quick.indexOf(null); equip('q' + (free >= 0 ? free : P.qi), id); }
      }
      if (a === 'read'){ Menu.replace('read', { id }); return; }
      if (a === 'eq') equip(slotForItem(id), id);
      if (a === 'uneq'){ const sl = ['lh', 'head', 'chest', 'arms', 'legs'].find(s => eq[s] === id) || 'tal' + eq.tal.indexOf(id); equip(sl, null); }
      if (a === 'info') showToast('Rest at a lantern and choose “Strengthen flask”', 2.5);
      if (a === 'info2') showToast('Rest at a lantern and choose “Reinforce”, or visit Corra in Emberhold', 2.8);
      Menu.back();
    },
  },
  read: {
    html(st){
      const it = st.id ? ITEMS[st.id] : null;
      const title = it ? it.name : st.title, text = it ? it.text : st.text;
      return `<div class="scr dim"><div class="parch"><h3>${esc(title)}</h3>${text.map(p => `<p>${esc(p)}</p>`).join('')}<div data-nav style="height:1px"></div></div></div>`;
    },
    keys: () => [['back', 'Close', 'back']],
    act(){ Menu.back(); },
  },
  // ---------- status ----------
  status: {
    html(){
      const s = P.stats, lv = pLevel(), kin = LINEAGES.find(x => x.id === P.kin) || LINEAGES[0], org = ORIGINS.find(x => x.id === P.origin) || ORIGINS[0], c = curChapter();
      const pct = v => Math.round((1 - v) * 100) + '%';
      return `<div class="scr">${hdr('Status', esc(P.name) + ' · ' + esc(titleOf().name))}<div class="mbody"><div class="mcol main">
        <div class="panel"><div class="sl">${esc(kin.name)} ${esc(org.name)} · Level ${lv}</div>
        <div class="sr"><span>Embers held</span><span>${num(P.embers)}</span></div><div class="sr"><span>Embers for next level</span><span>${num(lvCost(lv))}</span></div>
        <div class="sr"><span>Lineage trait</span><span>${esc(kin.trait)} · ${esc(kin.tdesc)}</span></div></div>
        <div class="panel"><div class="sl">Attributes <span class="hint">score · modifier</span></div>${ATTRS.map(([k, l, d]) => `<div class="sr" title="${esc(d)}"><span>${l}<span class="note">${esc(d)}</span></span><span>${P[k]} <i class="mod">${sgn(abilityMod(P[k]))}</i></span></div>`).join('')}</div>
        <div class="panel"><div class="sl">Record</div><div class="sr"><span>Play time</span><span>${fmtTime(playTime)}</span></div><div class="sr"><span>Foes felled</span><span>${num(kills)}</span></div><div class="sr"><span>Lanterns kindled</span><span>${SHRINES.filter(x => x.lit).length} / ${SHRINES.length}</span></div><div class="sr"><span>Story</span><span>${c ? `Act ${ACTS[c.act][0]} · Chapter ${c.n} / 50` : 'Complete'}</span></div><div class="sr"><span>World tier</span><span>${WORLD_TIERS[worldTier].name}</span></div><div class="sr"><span>Side quests done</span><span>${Object.values(quests).filter(v => v === 'done').length} / ${SIDEQUESTS.length}</span></div></div></div>
        <div class="mcol side"><div class="panel"><div class="sl">Offence</div>
        <div class="sr"><span>Physical attack</span><span>${s.atkPower}</span></div><div class="sr"><span>Elemental attack</span><span>${s.elem ? s.elemPower + ' ' + ELEM[s.elem].name.toLowerCase() : '—'}</span></div>
        <div class="sr"><span>Weapon scaling</span><span>Str ${scaleGrade(s.scale[0])} · Dex ${scaleGrade(s.scale[1])}</span></div><div class="sr"><span>Critical hit</span><span>Natural ${s.critOn < 20 ? s.critOn + '–20' : '20'} · ×2</span></div>
        <div class="sr"><span>Item discovery</span><span>${Math.round(s.discovery * WT().drop)}</span></div></div>
        <div class="panel"><div class="sl">Defence</div>
        <div class="sr"><span>HP</span><span>${P.hp} / ${P.maxHp}</span></div><div class="sr"><span>Armor class</span><span>${armorClass()}</span></div><div class="sr"><span>Absorption</span><span>${s.absPct}%</span></div>
        <div class="sr"><span>Guard · stability</span><span>${s.guardPct}% · ${Math.round(s.stab * 40)}</span></div><div class="sr"><span>Poise</span><span>${s.poise}</span></div>
        <div class="sr"><span>Rot resistance</span><span>${pct(s.rotRes)}</span></div><div class="sr"><span>Frost resistance</span><span>${pct(s.frostRes)}</span></div><div class="sr"><span>Fire resistance</span><span>${pct(s.fireRes)}</span></div>
        <div class="sr"><span>Resolve save bonus</span><span>${sgn(abilityMod(P.res) + Math.floor(lv / 8))}</span></div></div>
        <div class="panel"><div class="sl">Stamina &amp; load</div><div class="sr"><span>Stamina</span><span>${P.maxSt} · ${Math.round(s.stRegen)} / s</span></div><div class="sr"><span>Equip load</span><span>${fmt1(s.load)} / ${fmt1(s.maxLoad)} · ${s.rollType}</span></div><div class="sr"><span>Flask restores</span><span>${Math.round(P.maxHp * s.flaskHeal)} HP</span></div></div><div data-nav style="height:1px"></div></div></div></div>`;
    },
    keys: () => [['back', 'Back', 'back']],
    act(){},
  },
  // ---------- map ----------
  map: {
    html(){
      const why = canTravel();
      const lit = SHRINES.map((s, i) => [s, i]).filter(([s]) => s.lit);
      const D = dunAt(P.pos.x);
      return `<div class="scr">${hdr('Map', esc(D ? D.name + ' · underground' : regionName()))}<div class="mbody"><div class="mcol main mapcol"><div class="mapwrap"><canvas id="mapC"></canvas></div></div>
        <div class="mcol side mapside"><div class="sl">Lanterns</div><div class="list">${lit.length ? lit.map(([s, i]) => optH(esc(s.name), `data-i="${i}"${why ? ` data-why="${why}"` : ''}`, i === P.lastShrine ? 'Last rested' : '', why ? 'dis' : '')).join('') : empty('Kindle a lantern to travel to it.') + '<div data-nav></div>'}</div>
        <div class="panel legend"><div class="sr"><span>◆ Gold</span><span>Lantern</span></div><div class="sr"><span>▲ You</span><span>Your position</span></div><div class="sr"><span>▣ Door</span><span>Dungeon</span></div><div class="sr"><span>◯ Red</span><span>Great Enemy</span></div><div class="sr"><span>● Red</span><span>Lost embers</span></div></div></div></div></div>`;
    },
    keys: () => [['sel', 'Travel', 'sel'], ['back', 'Back', 'back']],
    after(){ drawMap($('mapC'), -1); },
    focus(el){ const c = $('mapC'); if (c) drawMap(c, el.dataset.i !== undefined ? +el.dataset.i : -1); },
    act(el){ if (el.dataset.i === undefined) return; const i = +el.dataset.i; Menu.open('confirm', { msg: `Travel to ${SHRINES[i].name}?`, yes(){ travelTo(i); } }); },
  },
  // ---------- journal: story, quests, notes, bestiary, titles, tutorials ----------
  journal: Object.assign({
    TABS: ['Story', 'Quests', 'Notes', 'Bestiary', 'Titles', 'Guide'],
    html(st){
      st.tab = st.tab || 0; let body = '';
      if (st.tab === 0){
        body = ACTS.map(([n, name], ai) => {
          const chs = CHAPTERS.filter(c => c.act === ai);
          if (chs[0].n - 1 > storyCh) return `<div class="actrow locked">Act ${n} · ???</div>`;
          return `<div class="actrow">Act ${n} · ${esc(name)}</div>` + chs.filter(c => c.n - 1 <= storyCh).map(c => optH(`<span class="chn">${c.n}</span>${esc(c.title)}`, `data-ch="${c.n - 1}"`, c.n - 1 < storyCh ? '✓' : 'Current', c.n - 1 === storyCh ? 'cur' : 'done')).join('');
        }).join('');
      } else if (st.tab === 1){
        const act = SIDEQUESTS.filter(q => quests[q.id]);
        body = act.length ? act.map(q => { const [a, b] = questProg(q), s = quests[q.id]; return optH(esc(q.title), `data-q="${q.id}"`, s === 'done' ? '✓ Done' : s === 'ready' ? 'Return' : `${a} / ${b}`, s === 'done' ? 'done' : ''); }).join('') : empty('No side quests yet. Talk to the traders of the world.') + '<div data-nav></div>';
      } else if (st.tab === 2){
        body = notes.length ? notes.map(id => optH(esc(ITEMS[id].name), `data-n="${id}"`)).join('') : empty('No notes yet. Look for them near lanterns and ruins.') + '<div data-nav></div>';
      } else if (st.tab === 3){
        const all = Object.keys(EDEF).sort((a, b) => RANKS.indexOf(EDEF[a].rank) - RANKS.indexOf(EDEF[b].rank));
        const seen = all.filter(t => slain[t]).length;
        body = `<div class="actrow">${seen} of ${all.length} foes recorded</div>` + all.map(t => slain[t] ? optH(esc(EDEF[t].name), `data-f="${t}"`, `${esc(FAMILY[EDEF[t].fam].name)} · ${esc(EDEF[t].rank)}`) : optH('???', `data-why="Fell this foe to record it"`, esc(EDEF[t].rank), 'dis')).join('');
      } else if (st.tab === 4){
        const cur = titleOf();
        body = TITLES.map(t => { let ok = false; try { ok = t.cond(); } catch (e) {} return optH(esc(t.name), `data-t="${t.id}"`, t === cur ? 'Worn' : ok ? '✓' : '', ok ? '' : 'dis', esc(t.desc)); }).join('');
      } else {
        body = TUTORIALS.map(([t], i) => optH(t, `data-g="${i}"`)).join('');
      }
      return `<div class="scr">${hdr('Journal')}<div class="mbody"><div class="mcol main">${tabsH(this.TABS, st.tab)}<div class="list jlist">${body}</div></div><div class="mcol side"><div class="panel" id="jdet"></div></div></div></div>`;
    },
    keys: () => [['tab', 'Section', 'tab'], ['sel', 'Read', 'sel'], ['back', 'Back', 'back']],
    focus(el){
      const d = $('jdet'); if (!d) return;
      if (el.dataset.ch !== undefined){ const c = CHAPTERS[+el.dataset.ch], a = ACTS[c.act]; d.innerHTML = `<div class="sl">Act ${a[0]} · ${esc(a[1])}</div><h3>Chapter ${c.n}: ${esc(c.title)}</h3><p class="ddesc">${esc(a[2])}</p><div class="sr"><span>Objective</span><span>${esc(c.goal)}</span></div><div class="sr"><span>Reward</span><span>${num(c.reward)} embers</span></div><div class="sr"><span>Status</span><span>${c.n - 1 < storyCh ? 'Complete' : 'In progress'}</span></div>`; }
      else if (el.dataset.q){ const q = SIDEQUESTS.find(x => x.id === el.dataset.q), m = MERCHANTS.find(x => x.id === q.giver), [a, b] = questProg(q); d.innerHTML = `<div class="sl">Side quest · ${esc(m.name)}</div><h3>${esc(q.title)}</h3><p class="ddesc">“${esc(q.text)}”</p><div class="sr"><span>Objective</span><span>${esc(q.goal)}</span></div><div class="sr"><span>Progress</span><span>${a} / ${b}</span></div><div class="sr"><span>Reward</span><span>${num(q.reward.embers)} embers, ${q.reward.items.map(([i, n]) => esc(ITEMS[i].name) + (n > 1 ? ' ×' + n : '')).join(', ')}</span></div>`; }
      else if (el.dataset.f){ const t = el.dataset.f, f = EDEF[t], fam = FAMILY[f.fam]; d.innerHTML = `<div class="sl">${esc(f.rank)} · ${esc(fam.name)}</div><h3>${esc(f.name)}</h3><div class="sr"><span>Found in</span><span>${esc(f.region)}</span></div><div class="sr"><span>Weakness</span><span>${fam.weak ? esc(ELEM[fam.weak].name) : 'None'}</span></div>${f.elem ? `<div class="sr"><span>Attacks with</span><span>${esc(ELEM[f.elem].name)}</span></div>` : ''}<div class="sr"><span>Felled</span><span>${slain[t] || 0}</span></div><p class="ddesc">${esc(f.desc)}</p><p class="ddesc"><i>${esc(fam.desc)}</i></p>`; }
      else if (el.dataset.n){ d.innerHTML = itemDetail(el.dataset.n); }
      else if (el.dataset.g !== undefined){ const [t, x] = TUTORIALS[+el.dataset.g]; d.innerHTML = `<h3>${esc(t)}</h3>${x.map(p => `<p class="ddesc">${esc(p)}</p>`).join('')}`; }
      else d.innerHTML = '';
    },
    act(el){
      if (el.dataset.n) Menu.open('read', { id: el.dataset.n });
      else if (el.dataset.g !== undefined){ const [t, x] = TUTORIALS[+el.dataset.g]; Menu.open('read', { title: t, text: x }); }
      else if (el.dataset.ch !== undefined){ const c = CHAPTERS[+el.dataset.ch], a = ACTS[c.act]; Menu.open('read', { title: `Act ${a[0]} · ${a[1]}`, text: [a[2], `Chapter ${c.n}: ${c.title}. ${c.goal}.`] }); }
    },
  }, tabbed(6)),
  // ---------- party (offline co-op companions) ----------
  partyInfo: {
    html(){
      return `<div class="scr">${hdr('Party', (party.length + 1) + ' / 4')}<div class="mbody"><div class="mcol main"><div class="list">${optH(esc(P.name), '', 'You · Level ' + pLevel())}${party.map(a => optH(esc(a.def.name), '', `${esc(a.def.role)} · ${Math.ceil(a.life)}s`)).join('')}${party.length ? optH('Dismiss the spirits', 'data-a="dismiss"') : empty('Call ember spirits at any kindled lantern to fight beside you. Up to three can answer, for a party of four.')}</div></div>
      <div class="mcol side"><div class="panel"><div class="sl">Co-op</div><p class="ddesc" style="margin-top:0">Ember spirits are offline companions: they follow you, choose their own targets and fade after ${SPIRIT_TIME / 60} minutes or when you rest. Online play with other people needs a game server, which this browser build does not have.</p></div><div data-nav style="height:1px"></div></div></div></div>`;
    },
    keys: () => [['sel', 'Select', 'sel'], ['back', 'Back', 'back']],
    act(el){ if (el.dataset.a === 'dismiss'){ dismissSpirits(); Menu.render(); } },
  },
  spirits: {
    html(st){
      st.pick = st.pick || party.map(a => a.def.id);
      return `<div class="scr">${hdr('Call Ember Spirits', 'Choose up to three companions')}<div class="mbody"><div class="mcol main"><div class="list">${ALLIES.map(a => optH(esc(a.name), `data-id="${a.id}"`, st.pick.includes(a.id) ? '✓ Chosen' : '', '', esc(a.role))).join('')}${optH('Call them', 'data-a="call"', (st.pick.length + 1) + ' / 4', st.pick.length ? '' : 'dis')}${party.length ? optH('Dismiss current spirits', 'data-a="dismiss"') : ''}</div></div>
      <div class="mcol side"><div class="panel" id="sdet"></div></div></div></div>`;
    },
    focus(el){ const a = ALLIES.find(x => x.id === el.dataset.id); $('sdet').innerHTML = a ? `<div class="sl">${esc(a.role)}</div><h3>${esc(a.name)}</h3><p class="ddesc">${esc(a.desc)}</p><div class="sr"><span>Fights</span><span>${a.ranged ? 'From range, with embers' : 'Up close'}</span></div><div class="sr"><span>Strength</span><span>${Math.round(a.power * 100)}% of your attack</span></div><div class="sr"><span>Lasts</span><span>${SPIRIT_TIME / 60} minutes</span></div>` : ''; },
    act(el, st){
      if (el.dataset.id){ const i = st.pick.indexOf(el.dataset.id); if (i >= 0) st.pick.splice(i, 1); else if (st.pick.length < 3) st.pick.push(el.dataset.id); Menu.render(); return; }
      if (el.dataset.a === 'call'){ summonSpirits(st.pick); Menu.closeAll(); }
      if (el.dataset.a === 'dismiss'){ dismissSpirits(); st.pick = []; Menu.render(); }
    },
  },
  manual: {
    html(){
      const acts = [['Move', 'move'], ['Look', 'look'], ['Sprint', 'sprint'], ['Light attack', 'attack'], ['Heavy attack', 'heavy'], ['Guard', 'guard'], ['Roll', 'roll'], ['Lock on', 'lock'], ['Use quick item', 'use'], ['Cycle quick items', 'cycle'], ['Interact · Rest · Talk', 'interact'], ['Menu', 'menu'], ['Map', 'map']];
      const col = i => acts.map(([l, a]) => `<div class="sr"><span>${l}</span><span>${esc(GLYPH[a][i])}</span></div>`).join('');
      return `<div class="scr">${hdr('Controls', isTouch ? 'On touch screens, use the on-screen pad and buttons' : 'Controllers connect automatically. Press any button on yours.')}<div class="mbody"><div class="mcol main"><div class="panel"><div class="sl">Keyboard &amp; mouse</div>${col(0)}</div></div>
        <div class="mcol side"><div class="panel"><div class="sl">PlayStation (DualSense · DualShock)</div>${col(1)}</div><div class="panel"><div class="sl">Xbox · other controllers</div>${col(2)}</div><div class="panel"><div class="sl">In menus</div><div class="sr"><span>Navigate</span><span>Arrows · D-pad · stick</span></div><div class="sr"><span>Select · Back</span><span>E · Esc / ✕ ○ / A B</span></div><div class="sr"><span>Switch tab</span><span>Tab / L1 R1 / LB RB</span></div></div><div data-nav style="height:1px"></div></div></div></div>`;
    },
    keys: () => [['back', 'Back', 'back']],
    act(){},
  },
  // ---------- system / settings / about ----------
  system: {
    html: () => `<div class="scr">${hdr('System')}<div class="mbody"><div class="mcol main"><div class="list">${optH('Settings', 'data-a="set"')}${optH('Save game', 'data-a="save"', '', '', 'Progress also saves when you rest, pick up items and travel')}${optH('Credits & Version', 'data-a="about"')}${optH('Return to title', 'data-a="title"')}</div><div class="ver inline">${esc(versionLine())}</div></div></div></div>`,
    act(el){
      const a = el.dataset.a;
      if (a === 'set') Menu.open('settings', { tab: 0 });
      if (a === 'save'){ showToast(writeSave() ? 'Game saved' : 'Saving is blocked in this browser', 1.8); }
      if (a === 'about') Menu.open('about', { tab: 0 });
      if (a === 'title') Menu.open('confirm', { msg: 'Return to the title screen? Your progress will be saved.', yes(){ returnToTitle(); } });
    },
  },
  about: Object.assign({
    html(st){
      st.tab = st.tab || 0; let body = '';
      if (st.tab === 0){
        const rows = [['Game', VERSION.name], ['Version', VERSION.string], ['Code name', VERSION.codename], ['Build number', VERSION.build], ['Build ID', VERSION.buildId], ['Release channel', 'Development'], ['Build date', VERSION.date], ['Save format', 'v' + VERSION.saveFormat], ['Renderer', VERSION.engine + (composer ? ' · bloom' : '')], ['Resolution', ['Performance', 'Balanced', 'High'][SET.res] + ' · ' + renderer.getPixelRatio().toFixed(2) + '×'], ['Controller', activePad() ? (activePad().id.slice(0, 40)) : 'None connected']];
        body = `<div class="panel">${rows.map(([a, b]) => `<div class="sr"><span>${a}</span><span>${esc(String(b))}</span></div>`).join('')}</div>`;
      } else if (st.tab === 1){
        body = CHANGELOG.map(([v, l]) => `<div class="panel"><div class="sl">${esc(v)}</div>${l.map(x => `<p class="ddesc">· ${esc(x)}</p>`).join('')}</div>`).join('');
      } else if (st.tab === 3){
        body = `<p class="hint">${TRACKS.length} original tracks, composed live by the game's generative score engine. Select one to listen.</p><div class="list">${TRACKS.map((t, i) => optH(`<span class="trn">${String(i + 1).padStart(2, '0')}</span>${esc(t.name)}`, `data-tr="${t.id}"`, esc(t.mood), Music.cur && Music.cur.t.id === t.id ? 'cur' : '')).join('')}</div>`;
      } else {
        body = `<div class="credits">${CREDITS.map(([h, l]) => `<div class="cr"><div class="sl">${esc(h)}</div>${l.map(x => `<p>${esc(x)}</p>`).join('')}</div>`).join('')}</div>`;
      }
      return `<div class="scr">${hdr('Credits & Version', esc(VERSION.string + ' · build ' + VERSION.build))}<div class="mbody"><div class="mcol main wide">${tabsH(['Version', 'Changelog', 'Credits', 'Soundtrack'], st.tab)}${body}${st.tab === 3 ? '' : '<div data-nav style="height:1px"></div>'}</div></div></div>`;
    },
    keys: () => [['tab', 'Section', 'tab'], ['sel', 'Play', 'sel'], ['back', 'Back', 'back']],
    act(el, st){ if (el.dataset.tr){ st.tr = el.dataset.tr; Music.play(st.tr); Menu.render(); } },
  }, tabbed(4)),
  settings: Object.assign({
    val(d){ const v = SET[d.k]; if (d.ch) return d.ch[d.bool ? (v ? 1 : 0) : v]; return String(v); },
    html(st){
      const tab = SET_TABS[st.tab];
      return `<div class="scr">${hdr('Settings')}<div class="mbody"><div class="mcol main">${tabsH(SET_TABS, st.tab)}<div class="list">
        ${SETTINGS[tab].map((d, i) => `<div class="opt" data-nav data-adj data-i="${i}"><span>${d.label}</span><span class="adj"><i data-d="-1">◀</i><span id="sv${i}">${this.val(d)}</span><i data-d="1">▶</i></span></div>`).join('')}
        ${optH('Restore defaults', 'data-a="reset"')}</div></div><div class="mcol side"><div class="panel"><p class="ddesc" id="sdesc" style="margin:0"></p></div></div></div></div>`;
    },
    keys: () => [['tab', 'Category', 'tab'], ['adj', 'Adjust'], ['back', 'Back', 'back']],
    focus(el, st){ const d = SETTINGS[SET_TABS[st.tab]][+el.dataset.i]; $('sdesc').textContent = d ? d.desc : 'Return every setting in this category to its default.'; },
    adjust(el, dir, st){
      const d = SETTINGS[SET_TABS[st.tab]][+el.dataset.i]; if (!d) return false;
      if (d.bool) SET[d.k] = !SET[d.k];
      else if (d.ch) SET[d.k] = (SET[d.k] + dir + d.ch.length) % d.ch.length;
      else SET[d.k] = clamp(SET[d.k] + dir * d.step, d.min, d.max);
      $('sv' + el.dataset.i).textContent = this.val(d);
      saveSettings(); applySettings();
      if (d.k === 'pad') Menu.render();
    },
    act(el, st){
      if (el.dataset.a === 'reset'){ SETTINGS[SET_TABS[st.tab]].forEach(d => SET[d.k] = SET_DEF[d.k]); saveSettings(); applySettings(); Menu.render(); return; }
      this.adjust(el, 1, st);
    },
  }, tabbed(SET_TABS.length)),
  // ---------- lantern ----------
  grace: {
    html(st){
      const s = SHRINES[st.si];
      return `<div class="scr grace">${hdr(esc(s.name), 'You rest by the lantern')}<div class="mbody"><div class="mcol main"><div class="list narrow">
        ${optH('Level up', 'data-a="lv"', P.embers >= lvCost(pLevel()) ? 'Ready' : '')}${optH('Travel', 'data-a="map"')}${optH('Strengthen flask', 'data-a="flask"', (inv.seed || 0) ? (inv.seed + ' seed' + (inv.seed > 1 ? 's' : '')) : '')}
        ${optH('Reinforce armaments', 'data-a="forge"')}${optH('Call ember spirits', 'data-a="spirits"', party.length ? party.length + ' with you' : '')}${optH('World tier', 'data-a="tier"', WORLD_TIERS[worldTier].name)}
        ${optH('Equipment', 'data-a="eq"')}${optH('Inventory', 'data-a="inv"')}${optH('Rise', 'data-a="leave"')}</div></div></div></div>`;
    },
    act(el){
      const a = el.dataset.a;
      if (a === 'lv') Menu.open('levelup', { add: Object.fromEntries(ATTRS.map(([k]) => [k, 0])) });
      if (a === 'map') Menu.open('map');
      if (a === 'flask') Menu.open('flask');
      if (a === 'forge') Menu.open('reinforce', {});
      if (a === 'spirits') Menu.open('spirits', {});
      if (a === 'tier') Menu.open('tier', {});
      if (a === 'eq') Menu.open('equip');
      if (a === 'inv') Menu.open('inventory', {});
      if (a === 'leave') Menu.closeAll();
    },
  },
  levelup: {
    n: st => Object.values(st.add).reduce((a, b) => a + b, 0),
    cost(st){ let c = 0; const lv = pLevel(), n = this.n(st); for (let i = 0; i < n; i++) c += lvCost(lv + i); return c; },
    html(st){
      const A = st.add, n = this.n(st), lv = pLevel(), cost = this.cost(st), next = lvCost(lv + n);
      const after = Object.assign({ kin: P.kin }, Object.fromEntries(ATTRS.map(([k]) => [k, P[k] + A[k]])));
      const s0 = P.stats, s1 = computeStats(after, eq);
      const attr = ([k, l, d]) => `<div class="opt" data-nav data-adj data-k="${k}"><span>${l}<span class="note">${d}</span></span><span class="adj"><i data-d="-1">◀</i><span>${P[k]}${A[k] ? `<i class="ar">→</i><b class="up">${after[k]}</b>` : ''} <i class="mod">${sgn(abilityMod(after[k]))}</i></span><i data-d="1">▶</i></span></div>`;
      return `<div class="scr">${hdr('Level Up')}<div class="mbody"><div class="mcol main"><div class="lvhead"><span>Level <b>${lv}</b>${n ? ` → <b class="up">${lv + n}</b>` : ''}</span><span>Embers held <b>${num(P.embers - cost)}</b></span><span>Next level <b class="${P.embers - cost >= next ? '' : 'down'}">${num(next)}</b></span></div>
        <div class="list">${ATTRS.map(attr).join('')}${optH('Confirm', 'data-a="ok"', n ? num(cost) + ' embers' : '', n ? '' : 'dis')}</div></div>
        <div class="mcol side"><div class="panel"><div class="sl">Sub-stats</div>${cmpRow('HP', s0.maxHp, n ? s1.maxHp : undefined)}${cmpRow('Stamina', s0.maxSt, n ? s1.maxSt : undefined)}${cmpRow('Equip load capacity', s0.maxLoad, n ? s1.maxLoad : undefined, true, fmt1)}${cmpRow('Attack power', s0.atkPower, n ? s1.atkPower : undefined)}${cmpRow('Elemental attack', s0.elemPower, n ? s1.elemPower : undefined)}${cmpRow('Poise', s0.poise, n ? s1.poise : undefined)}${cmpRow('Item discovery', s0.discovery, n ? s1.discovery : undefined)}
        <div class="sr"><span>Roll</span><span>${s0.rollType}${n && s1.rollType !== s0.rollType ? `<i class="ar">→</i><b class="up">${s1.rollType}</b>` : ''}</span></div></div></div></div></div>`;
    },
    keys: () => [['adj', 'Adjust'], ['sel', 'Select', 'sel'], ['back', 'Back', 'back']],
    adjust(el, d, st){
      const k = el.dataset.k; if (!k) return false;
      if (d > 0){ if (P.embers - this.cost(st) < lvCost(pLevel() + this.n(st)) || P[k] + st.add[k] >= 60){ sfx.mErr(); return false; } st.add[k]++; }
      else { if (!st.add[k]) return false; st.add[k]--; }
      Menu.render(); return true;
    },
    act(el, st){
      if (el.dataset.k){ this.adjust(el, 1, st); return; }
      const c = this.cost(st); if (!c) return;
      P.embers -= c; ATTRS.forEach(([k]) => P[k] += st.add[k]);
      st.add = Object.fromEntries(ATTRS.map(([k]) => [k, 0]));
      recalcStats(); P.hp = P.maxHp; P.st = P.maxSt; sfx.heal(); sfx.rest(); writeSave();
      Menu.render();
    },
  },
  flask: {
    html(){
      const n = inv.seed || 0;
      return `<div class="scr">${hdr('Strengthen Flask')}<div class="mbody"><div class="mcol main"><div class="panel narrow"><div class="dtop">${icon('flask', '#e8892e', 60)}<div><div class="sr"><span>Cinder Flask uses</span><span>${P.maxFlasks}${n ? ` <i class="ar">→</i> <b class="up">${P.maxFlasks + 1}</b>` : ''}</span></div><div class="sr"><span>Cinder Seeds held</span><span>${n}</span></div></div></div></div>
        <div class="list">${optH('Offer a Cinder Seed', 'data-a="seed"' + (n ? '' : ' data-why="You have no Cinder Seeds"'), '', n ? '' : 'dis')}</div><p class="ddesc">${esc(ITEMS.seed.desc)}</p></div></div></div>`;
    },
    act(){ inv.seed--; P.maxFlasks++; P.flasks = P.maxFlasks; sfx.rest(); showToast('The flask grows warmer', 1.8); writeSave(); updateCross(); Menu.render(); },
  },
  reinforce: {
    need(id){ const lv = upgLv(id); if (lv >= 9) return null; const mat = lv < 3 ? 'forge1' : lv < 6 ? 'forge2' : 'forge3'; return { mat, n: (lv % 3) + 1, embers: 200 * (lv + 1) * (this.smith ? 0.75 : 1) | 0 }; },
    html(st){
      this.smith = !!st.smith;
      const ids = Object.keys(inv).filter(id => inv[id] > 0 && ITEMS[id] && ITEMS[id].cat === 'weapon');
      return `<div class="scr">${hdr('Reinforce Armaments', st.smith ? 'Corra’s anvil · a quarter cheaper' : 'Forgestones and embers')}<div class="mbody"><div class="mcol main"><div class="grid">${ids.map(id => cellHtml(id, `data-id="${id}"`, { eqd: id === eq.rh })).join('')}</div><div class="slotname" id="slotname"></div></div>
        <div class="mcol side"><div class="panel" id="rdet"></div><div class="panel"><div class="sl">Materials</div>${['forge1', 'forge2', 'forge3'].map(m => `<div class="sr"><span>${esc(ITEMS[m].name)}</span><span>${inv[m] || 0}</span></div>`).join('')}<div class="sr"><span>Embers</span><span>${num(P.embers)}</span></div></div></div></div></div>`;
    },
    focus(el){
      const id = el.dataset.id; if (!id) return; const it = ITEMS[id], nd = this.need(id);
      $('slotname').textContent = wName(id);
      if (!nd){ $('rdet').innerHTML = itemDetail(id, '<p class="ddesc"><b>Fully reinforced.</b></p>'); return; }
      const lv = upgLv(id); upg[id] = lv + 1; const after = computeStats(P, Object.assign({}, eq, { rh: id })); upg[id] = lv; if (!lv) delete upg[id];
      const before = computeStats(P, Object.assign({}, eq, { rh: id }));
      $('rdet').innerHTML = `<div class="sl">+${lv} → +${lv + 1}</div><h3>${esc(it.name)}</h3>${cmpRow('Attack power', before.atkPower, after.atkPower)}${it.elem ? cmpRow('Elemental attack', before.elemPower, after.elemPower) : ''}<div class="sr"><span>Needs</span><span class="${(inv[nd.mat] || 0) >= nd.n ? '' : 'down'}">${nd.n} × ${esc(ITEMS[nd.mat].name)}</span></div><div class="sr"><span>Embers</span><span class="${P.embers >= nd.embers ? '' : 'down'}">${num(nd.embers)}</span></div>`;
    },
    act(el){
      const id = el.dataset.id, nd = id && this.need(id); if (!nd) { sfx.mErr(); return; }
      if ((inv[nd.mat] || 0) < nd.n){ sfx.mErr(); showToast('You need ' + nd.n + ' × ' + ITEMS[nd.mat].name, 2); return; }
      if (P.embers < nd.embers){ sfx.mErr(); showToast('Not enough embers', 1.6); return; }
      inv[nd.mat] -= nd.n; P.embers -= nd.embers; upg[id] = upgLv(id) + 1;
      sfx.forge(); recalcStats(); updateCross(); writeSave(); showToast(wName(id) + ' reinforced', 1.8); Menu.render();
    },
  },
  tier: {
    html(){
      return `<div class="scr">${hdr('World Tier', 'Harder foes, richer rewards')}<div class="mbody"><div class="mcol main"><div class="list">${WORLD_TIERS.map((t, i) => optH(esc(t.name), `data-i="${i}"` + (tierUnlocked(i) ? '' : ` data-why="${esc(t.unlock)}"`), i === worldTier ? 'Current' : tierUnlocked(i) ? '' : 'Locked', tierUnlocked(i) ? '' : 'dis')).join('')}</div></div><div class="mcol side"><div class="panel" id="tdet"></div></div></div></div>`;
    },
    focus(el){ const t = WORLD_TIERS[+el.dataset.i]; $('tdet').innerHTML = `<h3>${esc(t.name)}</h3><p class="ddesc">${esc(t.desc)}</p><div class="sr"><span>Foe health</span><span>×${t.hp}</span></div><div class="sr"><span>Foe damage</span><span>×${t.dmg}</span></div><div class="sr"><span>Embers</span><span>×${t.ember}</span></div><div class="sr"><span>Item discovery</span><span>×${t.drop}</span></div>${t.unlock ? `<div class="sr"><span>Unlocked by</span><span>${esc(t.unlock)}</span></div>` : ''}`; },
    act(el){ const i = +el.dataset.i; if (i === worldTier) return; worldTier = i; enemies.forEach(e => e.reset()); showToast(WORLD_TIERS[i].name, 2); writeSave(); Menu.render(); },
  },
  // ---------- vendors ----------
  npc: {
    html(st){
      const m = MERCHANTS.find(x => x.id === st.id), qs = SIDEQUESTS.filter(q => q.giver === m.id);
      st.line = st.line === undefined ? (Math.random() * m.greet.length) | 0 : st.line;
      const ready = qs.filter(q => quests[q.id] === 'ready'), offer = qs.filter(q => !quests[q.id]);
      return `<div class="scr dim"><div class="dlg talk"><div class="sl">${esc(m.name)}</div><p class="speech">“${esc(m.greet[st.line])}”</p>
        ${optH('Trade', 'data-a="shop"')}${m.smith ? optH('Reinforce armaments', 'data-a="forge"', 'A quarter cheaper') : ''}
        ${ready.map(q => optH('Turn in: ' + esc(q.title), `data-claim="${q.id}"`, '', 'cur')).join('')}${offer.map(q => optH('Ask about work: ' + esc(q.title), `data-offer="${q.id}"`)).join('')}${optH('Farewell', 'data-a="bye"')}</div></div>`;
    },
    act(el, st){
      if (el.dataset.a === 'shop') Menu.open('shop', { id: st.id });
      if (el.dataset.a === 'forge') Menu.open('reinforce', { smith: true });
      if (el.dataset.a === 'bye') Menu.closeAll();
      if (el.dataset.claim){ claimQuest(el.dataset.claim); Menu.render(); }
      if (el.dataset.offer){ const q = SIDEQUESTS.find(x => x.id === el.dataset.offer); Menu.open('quest', { id: q.id }); }
    },
  },
  quest: {
    html(st){ const q = SIDEQUESTS.find(x => x.id === st.id); return `<div class="scr dim"><div class="dlg talk"><div class="sl">Side quest</div><h3>${esc(q.title)}</h3><p class="speech">“${esc(q.text)}”</p><div class="sr"><span>Objective</span><span>${esc(q.goal)}</span></div><div class="sr"><span>Reward</span><span>${num(q.reward.embers)} embers, ${q.reward.items.map(([i, n]) => esc(ITEMS[i].name) + (n > 1 ? ' ×' + n : '')).join(', ')}</span></div>${optH('Accept', 'data-a="y"')}${optH('Not now', 'data-a="n"')}</div></div>`; },
    act(el, st){ if (el.dataset.a === 'y') acceptQuest(st.id); Menu.back(); },
  },
  shop: {
    html(st){
      const m = MERCHANTS.find(x => x.id === st.id);
      return `<div class="scr">${hdr(esc(m.name), num(P.embers) + ' embers')}<div class="mbody"><div class="mcol main"><div class="list">${m.stock.map(([id, price, max]) => { const left = max - (bought[m.id + ':' + id] || 0), it = ITEMS[id]; const why = left <= 0 ? 'Sold out' : P.embers < price ? 'Not enough embers' : ''; return optH(`<span class="shopic" style="border-color:${rarCol(id)}">${icon(it.icon, it.tint, 26)}</span>${esc(it.name)}`, `data-id="${id}"${why ? ` data-why="${why}"` : ''}`, `${num(price)} · ${left > 0 ? left + ' left' : 'sold out'}`, why ? 'dis' : ''); }).join('')}</div></div>
        <div class="mcol side"><div class="panel" id="det"></div></div></div></div>`;
    },
    keys: () => [['sel', 'Buy', 'sel'], ['back', 'Back', 'back']],
    focus(el){ if (el.dataset.id) $('det').innerHTML = itemDetail(el.dataset.id); },
    act(el, st){
      const m = MERCHANTS.find(x => x.id === st.id), row = m.stock.find(r => r[0] === el.dataset.id); if (!row) return;
      const k = m.id + ':' + row[0]; if ((bought[k] || 0) >= row[2] || P.embers < row[1]) return;
      P.embers -= row[1]; bought[k] = (bought[k] || 0) + 1; obtain(row[0], 1); writeSave(); Menu.render();
    },
  },
};
function newCreate(){ return { name: pick(NAME_POOL), kin: 0, origin: 0, cloth: 0, trim: 0, skin: 0, build: 1 }; }
function createStats(st){ const o = ORIGINS[st.origin], k = LINEAGES[st.kin], s = Object.assign({}, o.st); for (const a in k.bonus) s[a] += k.bonus[a]; return s; }
function previewLook(st){
  const org = ORIGINS[st.origin];
  P.look = { cloth: LOOKS.cloth[st.cloth][1], trim: LOOKS.trim[st.trim][1], skin: LOOKS.skin[st.skin][1], build: LOOKS.build[st.build][1] };
  eq = Object.assign({ tal: [null, null, null, null], quick: [null, null, null, null, null] }, org.eq); inv = Object.assign({}, org.inv);
  refreshPlayerLook(); prig.wMat.emissive.setHex(0);
  const x = pathX(104) + 1.5, z = 100; P.pos.set(x, H(x, z), z); prig.root.position.copy(P.pos); prig.root.rotation.y = 0.4; applyRig(prig, basePose(), 1);
  prig.root.visible = true; eq = null;
}

// ================= Map =================
let mapImg = null;
const MAPS = 300, w2m = (wx, wz, S) => [(wx + WORLD) / (WORLD * 2) * S, (wz + WORLD) / (WORLD * 2) * S];
function buildMapImg(){
  const S = MAPS, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), img = x.createImageData(S, S), d = img.data;
  const BC = [[196, 170, 118], [120, 130, 96], [196, 204, 214], [190, 176, 150], [150, 118, 96]];
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++){
    const wx = -WORLD + (i + 0.5) / S * WORLD * 2, wz = -WORLD + (j + 0.5) / S * WORLD * 2;
    const h = H(wx, wz), sh = clamp((H(wx - 3, wz - 3) - h) * 0.12, -0.3, 0.3);
    const w = biomeW(wx, wz); let r = 0, g = 0, b = 0; w.forEach((wt, k) => { r += BC[k][0] * wt; g += BC[k][1] * wt; b += BC[k][2] * wt; });
    if (!walkable(wx, wz)){ const k = h > 45 ? 1.05 : 0.72; r *= k; g *= k; b *= k; }
    if (h < WATER_Y && wx < -230){ r = 70; g = 92; b = 90; }
    if (roadNear(wx, wz).d < 3.2){ r *= 0.62; g *= 0.55; b *= 0.48; }
    const k = (1 + sh) * (0.94 + hash(i, j) * 0.06);
    const o = (j * S + i) * 4; d[o] = r * k; d[o + 1] = g * k; d[o + 2] = b * k; d[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}
const macroSeen = m => [...regions].some(id => REG[id] && REG[id].macro === m && !REG[id].dun) || Object.keys(MAPFRAG).some(f => MAPFRAG[f] === m && inv[f]);
function drawMap(c, hi){
  if (!c) return;
  if (!mapImg) mapImg = buildMapImg();
  const wrap = c.parentElement, sz = Math.max(220, Math.min(wrap.clientWidth, wrap.clientHeight || 600, 760));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = sz * dpr; c.height = sz * dpr; c.style.width = sz + 'px'; c.style.height = sz + 'px';
  const x = c.getContext('2d'); x.scale(dpr, dpr);
  x.fillStyle = '#1a140e'; x.fillRect(0, 0, sz, sz);
  x.drawImage(mapImg, 0, 0, sz, sz);
  RECTS.forEach(r => {
    if (macroSeen(r.id)) return;
    const [a, b] = w2m(r.x0, r.z0, sz), [e, f] = w2m(r.x1, r.z1, sz);
    x.fillStyle = 'rgba(14,11,8,.9)'; x.fillRect(a - 1, b - 1, e - a + 2, f - b + 2);
  });
  x.textAlign = 'center';
  RECTS.forEach(r => {
    if (!macroSeen(r.id)) return;
    const [px, py] = w2m((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, sz);
    x.font = `600 ${Math.max(10, sz / 52)}px Cinzel, Georgia, serif`; x.fillStyle = 'rgba(50,32,16,.9)'; x.fillText(KINGDOMS[r.id].name.toUpperCase(), px, py);
  });
  ARENAS.forEach(A => { if (A.dun || !macroSeen(rectAt(A.x, A.z).id)) return; const [ax, ay] = w2m(A.x, A.z, sz); x.strokeStyle = A.open() ? 'rgba(90,70,40,.8)' : '#a3302a'; x.lineWidth = 2; x.beginPath(); x.arc(ax, ay, A.R / (WORLD * 2) * sz + 2, 0, TAU); x.stroke(); });
  DUNGEONS.forEach(D => { if (!macroSeen(D.macro)) return; const [px, py] = w2m(D.ent.x, D.ent.z, sz); x.fillStyle = felled.has(D.boss) ? '#6a5a40' : '#3a2a1a'; x.strokeStyle = '#e8d0a0'; x.lineWidth = 1.2; x.fillRect(px - 4, py - 4, 8, 8); x.strokeRect(px - 4, py - 4, 8, 8); });
  NPCS.forEach(n => { if (!macroSeen(rectAt(n.x, n.z).id)) return; const [px, py] = w2m(n.x, n.z, sz); x.fillStyle = '#7fc47a'; x.beginPath(); x.arc(px, py, 3, 0, TAU); x.fill(); });
  SHRINES.forEach((s, i) => {
    if (!s.lit) return;
    const [px, py] = w2m(s.mapX, s.mapZ, sz), r = i === hi ? 9 : 6;
    if (i === hi){ x.fillStyle = 'rgba(255,200,100,.35)'; x.beginPath(); x.arc(px, py, 16, 0, TAU); x.fill(); }
    x.save(); x.translate(px, py); x.rotate(Math.PI / 4); x.fillStyle = s.dun ? '#c0d8f0' : '#f0c060'; x.strokeStyle = '#5a3a10'; x.lineWidth = 1.5; x.fillRect(-r / 2, -r / 2, r, r); x.strokeRect(-r / 2, -r / 2, r, r); x.restore();
  });
  if (remnant){ const D = dunAt(remnant.pos.x), [px, py] = D ? w2m(D.ent.x, D.ent.z, sz) : w2m(remnant.pos.x, remnant.pos.z, sz); x.fillStyle = '#c0392b'; x.beginPath(); x.arc(px, py, 5, 0, TAU); x.fill(); }
  const D = dunAt(P.pos.x), [px, py] = D ? w2m(D.ent.x, D.ent.z, sz) : w2m(P.pos.x, P.pos.z, sz);
  x.save(); x.translate(px, py); x.rotate(Math.atan2(Math.cos(P.yaw), Math.sin(P.yaw)));
  x.fillStyle = '#2a6fb8'; x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(10, 0); x.lineTo(-7, 6); x.lineTo(-3, 0); x.lineTo(-7, -6); x.closePath(); x.fill(); x.stroke(); x.restore();
}

// ================= Keyboard, mouse and touch =================
let pointerLocked = false, suppressUnlock = false, lastTouch = -1e9;
function requestLock(){ try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === canvas;
  if (!pointerLocked && mode === 'play' && !Menu.isOpen() && !suppressUnlock && P.alive && inputMode === 'kb') openMenu('pause');
  suppressUnlock = false;
});
addEventListener('keydown', e => {
  setInputMode('kb');
  if (mode === 'loading'){ e.preventDefault(); return; }
  if (Menu.isOpen()){ Menu.key(e); return; }
  if (mode !== 'play') return;
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (e.repeat) return;
  switch (k){
    case ' ': press('roll'); e.preventDefault(); break;
    case 'j': press('attack'); break;
    case 'f': case 'k': press('heavy'); break;
    case 'r': press('use'); break;
    case 'c': cycleQuick(); break;
    case 'q': toggleLock(); break;
    case 'e': interact(); break;
    case 'escape': case 'tab': e.preventDefault(); openMenu('pause'); break;
    case 'i': openMenu('inventory', {}); break;
    case 'm': openMenu('map'); break;
    case 'l': if (false) break; break;
  }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.block = false; });
addEventListener('touchstart', () => { lastTouch = performance.now(); setInputMode('touch'); }, { passive: true });
canvas.addEventListener('mousedown', e => {
  if (mode !== 'play' || performance.now() - lastTouch < 900) return;
  setInputMode('kb');
  if (!pointerLocked){ requestLock(); return; }
  if (e.button === 0) press('attack');
  if (e.button === 2) mouse.block = true;
  if (e.button === 1){ toggleLock(); e.preventDefault(); }
});
addEventListener('mouseup', e => { if (e.button === 2) mouse.block = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (pointerLocked){ mouse.dx += e.movementX; mouse.dy += e.movementY; } });
function toggleLock(){
  if (mode !== 'play') return;
  if (lockT){ lockT = null; return; }
  lockT = findLockTarget();
  if (!lockT) cam.yaw = P.yaw;
}
if (isTouch){
  const jz = $('joy'), knob = jz.querySelector('i'), look = { id: null, x: 0, y: 0 };
  const moveJoy = e => { if (e.pointerId !== joy.id) return; let x = (e.clientX - joy.ox) / 50, y = (e.clientY - joy.oy) / 50; const l = Math.hypot(x, y); if (l > 1){ x /= l; y /= l; } joy.x = x; joy.y = y; knob.style.transform = `translate(${x * 36}px,${y * 36}px)`; };
  jz.addEventListener('pointerdown', e => { joy.id = e.pointerId; const r = jz.getBoundingClientRect(); joy.ox = r.left + r.width / 2; joy.oy = r.top + r.height / 2; jz.setPointerCapture(e.pointerId); moveJoy(e); });
  jz.addEventListener('pointermove', moveJoy);
  const endJoy = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  jz.addEventListener('pointerup', endJoy); jz.addEventListener('pointercancel', endJoy);
  canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; });
  canvas.addEventListener('pointermove', e => { if (e.pointerId !== look.id) return; mouse.dx += (e.clientX - look.x) * 1.6; mouse.dy += (e.clientY - look.y) * 1.6; look.x = e.clientX; look.y = e.clientY; });
  const endLook = e => { if (e.pointerId === look.id) look.id = null; };
  canvas.addEventListener('pointerup', endLook); canvas.addEventListener('pointercancel', endLook);
  document.querySelectorAll('.tb').forEach(b => {
    const a = b.dataset.act;
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); if (mode !== 'play') return;
      if (a === 'block') touchBlock = true; else if (a === 'lock') toggleLock(); else if (a === 'interact') interact(); else if (a === 'menu') openMenu('pause'); else if (a === 'cycle') cycleQuick(); else press(a);
    });
    const up = () => { if (a === 'block') touchBlock = false; };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  });
}

// ================= Controllers (PlayStation, Xbox and other standard gamepads) =================
let padIdx = -1;
const padPrev = [], padHold = {};
function activePad(){ const l = navigator.getGamepads ? navigator.getGamepads() : []; if (padIdx >= 0 && l[padIdx]) return l[padIdx]; for (const g of l) if (g && g.connected){ padIdx = g.index; return g; } return null; }
addEventListener('gamepadconnected', e => {
  padIdx = e.gamepad.index; padType = /054c|dualsense|dualshock|wireless controller|playstation|ps4|ps5/i.test(e.gamepad.id) ? 'ps' : 'xb';
  setInputMode('pad'); $('touch').hidden = true;
  showToast((padType === 'ps' ? 'PlayStation' : 'Xbox / standard') + ' controller connected', 2.2);
});
addEventListener('gamepaddisconnected', e => { if (e.gamepad.index === padIdx){ padIdx = -1; padIn.mx = padIn.mz = padIn.lx = padIn.ly = 0; padIn.block = padIn.sprint = false; if (mode === 'play' && P.alive) openMenu('pause'); } });
const DZ = v => Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82;
let navRep = { dir: '', t: 0 };
function pollPad(dt){
  const gp = activePad(); if (!gp) return;
  const b = i => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5));
  const down = i => b(i) && !padPrev[i];
  const ax = i => DZ(gp.axes[i] || 0);
  let any = false; for (let i = 0; i < gp.buttons.length; i++) if (b(i)) any = true;
  if (any || Math.abs(ax(0)) + Math.abs(ax(1)) + Math.abs(ax(2)) + Math.abs(ax(3)) > 0.2){ if (inputMode !== 'pad'){ setInputMode('pad'); $('touch').hidden = true; } }
  if (Menu.isOpen()){
    padIn.mx = padIn.mz = padIn.lx = padIn.ly = 0; padIn.block = padIn.sprint = false;
    const scr = SCR[Menu.top().id];
    if (scr.anyKey){ if (any && !padPrev.some(Boolean)) scr.anyKey(); }
    else {
      let dir = '';
      if (b(12) || ax(1) < -0.6) dir = 'u'; else if (b(13) || ax(1) > 0.6) dir = 'd'; else if (b(14) || ax(0) < -0.6) dir = 'l'; else if (b(15) || ax(0) > 0.6) dir = 'r';
      if (dir){ if (dir !== navRep.dir){ navRep = { dir, t: 0.38 }; navGo(dir); } else { navRep.t -= dt; if (navRep.t <= 0){ navRep.t = 0.11; navGo(dir); } } } else navRep.dir = '';
      if (down(0)){ const el = document.activeElement; if (el && el.tagName === 'INPUT') el.blur(); Menu.activate(); }
      else if (down(1)) Menu.back();
      else if (down(4) || down(6)) Menu.tab(-1);
      else if (down(5) || down(7)) Menu.tab(1);
      else if (down(9) && mode === 'menu') Menu.closeAll();
    }
  } else if (mode === 'play'){
    padIn.mx = ax(0); padIn.mz = -ax(1); padIn.lx = ax(2); padIn.ly = ax(3);
    padIn.block = b(4) || b(6);
    if (b(1)){ padHold.b = (padHold.b || 0) + dt; padIn.sprint = padHold.b > 0.28; }
    else { if (padPrev[1] && (padHold.b || 0) <= 0.28) press('roll'); padHold.b = 0; padIn.sprint = false; }
    if (down(5)) press('attack');
    if (down(7)) press('heavy');
    if (down(2)) press('use');
    if (down(0)) interact();
    if (down(13)) cycleQuick();
    if (down(12)) { const pk = nearPick(); if (pk) interact(); }
    if (down(11) || down(3)) toggleLock();
    if (down(9)) openMenu('pause');
    if (down(8)) openMenu('map');
  } else if (mode === 'title' && !Menu.isOpen()) {}
  for (let i = 0; i < gp.buttons.length; i++) padPrev[i] = b(i);
}
function navGo(d){ if (d === 'u') Menu.move(0, -1); else if (d === 'd') Menu.move(0, 1); else Menu.adjust(d === 'l' ? -1 : 1); }

// ================= HUD update =================
const ebarEls = [];
function ebar(i){ while (ebarEls.length <= i){ const d = document.createElement('div'); d.className = 'ebar'; d.innerHTML = '<i></i><span></span><b></b>'; $('ebars').appendChild(d); ebarEls.push(d); } return ebarEls[i]; }
const tmpV = new V3();
let crossT = 0, objT = 0;
const hudExtra = (() => {
  const core = $('hudCore');
  const ail = document.createElement('div'); ail.id = 'ail'; ail.innerHTML = '<div class="ab rot"><i></i><span>Rot</span></div><div class="ab frost"><i></i><span>Frost</span></div>'; core.appendChild(ail);
  const obj = document.createElement('div'); obj.id = 'objective'; core.appendChild(obj);
  const pt = document.createElement('div'); pt.id = 'partyHud'; core.appendChild(pt);
  return { ail, rot: ail.children[0], frost: ail.children[1], obj, pt };
})();
function updateUI(dt){
  $('hpBar').style.width = Math.min(P.maxHp * 0.62, innerWidth * 0.62) + 'px';
  $('stBar').style.width = Math.min(P.maxSt * 1.6, innerWidth * 0.5) + 'px';
  const hpP = (P.hp / P.maxHp * 100) + '%';
  $('hpFill').style.width = hpP; $('hpLoss').style.width = hpP;
  $('stFill').style.width = (Math.max(0, P.st) / P.maxSt * 100) + '%';
  $('emberN').textContent = num(P.embers);
  // ailments and buffs
  const ab = (el, v, active) => { el.style.display = v > 0.5 || active ? 'flex' : 'none'; el.firstChild.style.width = (active ? 100 : v) + '%'; el.classList.toggle('on', !!active); };
  ab(hudExtra.rot, P.rotB, P.rotT > 0); ab(hudExtra.frost, P.frostB, P.frostT > 0);
  let bf = '';
  if (P.grease > 0) bf += `<span class="buff">${icon('grease', elemCol(P.greaseElem) ? '#' + new THREE.Color(...elemCol(P.greaseElem)).getHexString() : '#c98a3a', 18)}${Math.ceil(P.grease)}s</span>`;
  if (P.warm > 0) bf += `<span class="buff">${icon('vial', '#e86a2a', 18)}${Math.ceil(P.warm)}s</span>`;
  if (worldTier) bf += `<span class="buff tier">${['', 'II', 'III', 'IV', 'V'][worldTier]}</span>`;
  $('buffs').innerHTML = bf;
  crossT -= dt; if (crossT <= 0){ crossT = 0.25; const q = eq.quick[P.qi]; const n = $('csQ').querySelector('.n'); if (q && n) n.textContent = count(q); }
  // objective and party
  objT -= dt; if (objT <= 0){ objT = 0.5; const c = curChapter(); hudExtra.obj.innerHTML = c ? `<b>Ch. ${c.n}</b> ${esc(c.goal)}` : ''; hudExtra.pt.innerHTML = party.map(a => `<div><span>${esc(a.def.name.split(' ')[0])}</span><i style="width:${a.life / SPIRIT_TIME * 100}%"></i></div>`).join(''); }
  // boss / field champion bar
  const bb = fightA ? fightA.boss : fieldBoss;
  if (bb){ const f = Math.max(0, bb.hp) / bb.maxHp * 100; $('bossFill').style.width = f + '%'; $('bossLoss').style.width = f + '%'; $('bossDmg').textContent = SET.dmgNums && now - bb.dmgT < 1.4 && bb.dmgShow ? bb.dmgShow : ''; }
  let pr = null;
  if (mode === 'play' && P.alive && P.state === 'move'){
    const pk = nearPick(), npc = nearNpc(), dr = nearDoor(), si = nearestShrine(), g = nearGate();
    if (nearRemnant()) pr = 'Reclaim lost embers';
    else if (pk) pr = 'Pick up';
    else if (npc) pr = 'Talk to ' + npc.def.name;
    else if (si !== null) pr = SHRINES[si].lit ? 'Rest at lantern' : 'Kindle lantern';
    else if (dr) pr = dr.out ? 'Climb back to the surface' : 'Descend into ' + dr.D.name;
    else if (g) pr = 'Traverse the mist';
  }
  const pe = $('prompt');
  if (pr){ pe.hidden = false; pe.innerHTML = `${keyCap('interact')} ${esc(pr)}`; } else pe.hidden = true;
  if (toastT > 0){ toastT -= dt; if (toastT <= 0) $('toast').style.opacity = 0; }
  if (bigT > 0){ bigT -= dt; if (bigT <= 0) $('bigText').style.opacity = 0; }
  if (areaT > 0){ areaT -= dt; if (areaT <= 0) $('area').style.opacity = 0; }
  hurtV = Math.max(0, hurtV - dt * 2.2); $('hurt').style.opacity = hurtV;
  let bi = 0;
  const W2 = innerWidth / 2, H2 = innerHeight / 2;
  if (SET.enemyBars) for (const e of enemies){
    if (e.dead || e === bb || !e.mesh.visible || !(now - e.lastHit < 6 || lockT === e)) continue;
    const sc = e.rig.root.scale.x;
    tmpV.copy(e.pos); tmpV.y += e.def.barY || (e.isHound ? 1.5 * sc : 2.25 * sc); tmpV.project(camera);
    if (tmpV.z > 1 || Math.abs(tmpV.x) > 1.1 || Math.abs(tmpV.y) > 1.1) continue;
    const el = ebar(bi++); el.style.display = 'block'; el.style.left = (tmpV.x * W2 + W2) + 'px'; el.style.top = (-tmpV.y * H2 + H2) + 'px';
    el.children[0].style.width = (Math.max(0, e.hp) / e.maxHp * 100) + '%';
    el.children[1].textContent = SET.dmgNums && now - e.dmgT < 1.4 && e.dmgShow ? e.dmgShow : '';
    el.children[2].textContent = lockT === e ? `${e.def.name} · ${e.def.rank}` : '';
    el.classList.toggle('elite', RANKS.indexOf(e.def.rank) >= 2);
  }
  for (let i = bi; i < ebarEls.length; i++) ebarEls[i].style.display = 'none';
  const ld = $('lockDot');
  if (lockT && !lockT.dead){
    tmpV.copy(lockT.pos); tmpV.y += lockT.isBoss ? 3.2 : (lockT.isHound ? 0.75 : 1.3) * lockT.rig.root.scale.x; tmpV.project(camera);
    if (tmpV.z < 1){ ld.style.display = 'block'; ld.style.left = (tmpV.x * W2 + W2) + 'px'; ld.style.top = (-tmpV.y * H2 + H2) + 'px'; } else ld.style.display = 'none';
  } else ld.style.display = 'none';
}
let regionT = 0, autoT = 0;
// ---- soundtrack director: picks the track for the current moment ----
let musicT = 0;
const MENU_TRACK = { create: 'create', about: 'credits', grace: 'lantern', levelup: 'lantern', reinforce: 'lantern', spirits: 'lantern', tier: 'lantern', flask: 'lantern', shop: 'shop', npc: 'shop', quest: 'shop' };
function updateMusic(dt){
  const tnow = performance.now(); if (tnow < musicT || !AC) return; musicT = tnow + 300;
  const top = Menu.top();
  if (top && top.id === 'read' && top.st.title === 'Epilogue') return Music.play('credits');
  if (mode === 'title' || (mode === 'loading' && !eq)){ const id = top && (top.id === 'create' ? 'create' : top.id === 'about' ? (top.st.tr || 'credits') : null); return Music.play(id || 'title'); }
  if (!P.alive || mode === 'loading') return;
  if (Music.cur && Music.cur.t.bars) return;          // let victory stingers finish
  if (fightA) return Music.play(bossTrack(fightA.boss));
  if (fieldBoss) return Music.play(bossTrack(fieldBoss));
  if (top && top.id === 'about' && top.st.tr) return Music.play(top.st.tr);
  for (let i = Menu.stack.length - 1; i >= 0; i--){ const t = MENU_TRACK[Menu.stack[i].id]; if (t && t !== 'create') return Music.play(t); }
  Music.play(ambientTrack());
}
function updateRegion(dt){
  regionT -= dt; if (regionT > 0) return; regionT = 0.5;
  const r = regionAt(P.pos.x, P.pos.z);
  if (r.id !== currentRegion){
    const prevMacro = currentRegion && REG[currentRegion] ? REG[currentRegion].macro : null;
    currentRegion = r.id;
    if (!regions.has(r.id)){ regions.add(r.id); showArea(r.name, r.dun ? 'Dungeon · ' + kingdomOf(r).name : r.exp ? 'Expansion · ' + kingdomOf(r).name : kingdomOf(r).name); }
    else if (prevMacro && prevMacro !== r.macro && !r.dun) showArea(kingdomOf(r).name, '');
  }
}
function updateFieldBoss(){
  if (fightA) return;
  if (fieldBoss && (fieldBoss.dead || !fieldBoss.engaged || fieldBoss.pos.distanceTo(P.pos) > 60)){ fieldBoss = null; $('bossBar').hidden = true; }
  if (!fieldBoss) for (const e of enemies){
    if (e.isField && !e.dead && e.engaged && e.pos.distanceTo(P.pos) < 40){
      fieldBoss = e; $('bossBar').hidden = false; $('bossName').innerHTML = `${esc(e.def.name)}<small>${esc(e.def.rank)}</small>`; Music.play(bossTrack(e)); break;
    }
  }
}

// ================= Main loop =================
let last = performance.now(), titleT = 0, visT = 0;
const remMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: 0xff7a5a }));
remMesh.visible = false; scene.add(remMesh);
function frame(ts){
  requestAnimationFrame(frame);
  const rdt = Math.min(0.05, (ts - last) / 1000); last = ts;
  let dt = rdt;
  if (hitstop > 0){ hitstop -= rdt; dt = rdt * 0.06; }
  pollPad(rdt); updateMusic(rdt);
  ARENAS.forEach(A => { const o = A.open() ? 0 : 1; A.fogs.forEach(f => { const u = f.material.uniforms; u.t.value += rdt; u.op.value = lerp(u.op.value, o, rdt * 1.5); f.visible = u.op.value > 0.02; }); });
  crown.rotation.z += rdt * 0.004;
  const titleLike = mode === 'title' || (mode === 'loading' && !eq);
  const creating = Menu.isOpen() && Menu.top().id === 'create';
  let fx;
  if (titleLike){
    titleT += rdt;
    if (creating){
      const px = prig.root.position;
      camera.position.set(px.x + Math.sin(0.4) * 3.6, px.y + 1.6, px.z + Math.cos(0.4) * 3.6); camera.lookAt(px.x - 0.9, px.y + 1.1, px.z);
      prig.root.rotation.y += rdt * 0.3;
    } else {
      const a = titleT * 0.05, cx = pathX(100);
      camera.position.set(cx + Math.sin(a) * 20, H(cx, 100) + 7, 100 + Math.cos(a) * 20);
      camera.lookAt(cx, H(cx, 80) + 8, 40);
      prig.root.visible = false;
    }
    fx = camera.position;
    updateChunks(rdt, fx.x, fx.z); updateGrass(fx.x, fx.z); updateAtmosphere(rdt, fx.x, fx.z);
  } else if (mode === 'play'){
    prig.root.visible = true;
    now += dt; playTime += rdt;
    updatePlayer(dt);
    for (const e of enemies){
      if (e.dead && e.deadT > 4.5) continue;
      if (e.state === 'dormant' && !(fightA && fightA.boss === e)) continue;
      const d = Math.abs(e.pos.x - P.pos.x) + Math.abs(e.pos.z - P.pos.z);
      if (d < 120 || (fightA && fightA.boss === e) || e.state !== 'idle') e.update(dt);
    }
    if (lockT && (lockT.dead || lockT.pos.distanceTo(P.pos) > 34)) lockT = lockT.dead && SET.lockSwitch ? findLockTarget(lockT) : null;
    updateParty(dt);
    updateProjectiles(dt);
    updateCamera(rdt);
    updateRegion(rdt); updateFieldBoss(); updateStory(rdt); updateQuests(rdt);
    autoT += rdt; if (autoT > 60 && P.alive && !fightA){ autoT = 0; writeSave(); }
    fx = P.pos;
  } else {
    prig.root.visible = true;
    if (mode === 'menu') updateCamera(rdt);
    fx = P.pos;
  }
  if (!titleLike){ updateChunks(rdt, fx.x, fx.z); updateGrass(fx.x, fx.z); updateAtmosphere(rdt, fx.x, fx.z); }
  updateLamps(rdt, ts, fx);
  // visibility culling for foes, pickups and people
  visT -= rdt;
  if (visT <= 0){
    visT = 0.25; const dd = drawDist() * 0.75;
    for (const e of enemies){ const far = Math.abs(e.pos.x - fx.x) > dd || Math.abs(e.pos.z - fx.z) > dd; e.mesh.visible = !far && !(e.dead && e.deadT > 4) && !(e.def.unique && felled.has(e.type) && e.deadT > 4); }
    for (const p of PICKS) p.mesh.visible = !taken.has(p.id) && Math.abs(p.x - fx.x) < dd && Math.abs(p.z - fx.z) < dd;
    NPCS.forEach(n => n.rig.root.visible = Math.abs(n.x - fx.x) < dd && Math.abs(n.z - fx.z) < dd);
  }
  if (mode !== 'menu') ambientParticles(fx, dunAt(fx.x) ? -1 : biomeAt(fx.x, fx.z));
  SHRINES.forEach(s => {
    s.flame.visible = s.lit; s.ember.visible = !s.lit;
    if (s.lit && rnd() < 0.5 && Math.abs(s.x - fx.x) < 60 && Math.abs(s.z - fx.z) < 60) spawnP(s.x + rr(-.1, .1), s.y + 2.95, s.z + rr(-.1, .1), rr(-.2, .2), rr(0.8, 1.6), rr(-.2, .2), 1.1, C_EMBER, -0.5, 0.5);
  });
  for (const p of allPicks()){
    if (!p.mesh.visible) continue;
    p.mesh.position.y = Math.max(H(p.x, p.z), WATER_Y) + 0.6 + Math.sin(ts * 0.003 + p.x) * 0.08;
    if (rnd() < 0.25 && Math.abs(p.x - fx.x) < 60 && Math.abs(p.z - fx.z) < 60) spawnP(p.x + rr(-.15, .15), p.mesh.position.y - 0.3, p.z + rr(-.15, .15), 0, rr(0.4, 0.9), 0, 1.2, C_GOLD, -0.2);
  }
  NPCS.forEach(n => { if (!n.rig.root.visible) return; const d = Math.hypot(P.pos.x - n.x, P.pos.z - n.z); const ty = d < 10 ? Math.atan2(P.pos.x - n.x, P.pos.z - n.z) : n.yaw; n.rig.root.rotation.y = turnTo(n.rig.root.rotation.y, ty, rdt * 3); n.rig.torso.position.y = (n.rig.torso.userData.y0 = n.rig.torso.userData.y0 ?? n.rig.torso.position.y) + Math.sin(ts * 0.002 + n.x) * 0.012; });
  if (remnant){
    remMesh.visible = true; remMesh.position.set(remnant.pos.x, remnant.pos.y + 0.7 + Math.sin(ts * 0.002) * 0.1, remnant.pos.z); remMesh.rotation.y += rdt * 2;
    if (rnd() < 0.6) spawnP(remnant.pos.x + rr(-.3, .3), remnant.pos.y + 0.3, remnant.pos.z + rr(-.3, .3), 0, rr(0.6, 1.4), 0, 1.2, [1, 0.35, 0.25], -0.3);
  } else remMesh.visible = false;
  const bb = fightA ? fightA.boss : fieldBoss;
  if (bb && bb.phase2 && !bb.dead && rnd() < 0.8){ const s = bb.rig.root.scale.x; spawnP(bb.pos.x + rr(-1, 1), bb.pos.y + rr(0.5, 2.4) * s, bb.pos.z + rr(-1, 1), rr(-.3, .3), rr(1, 2.5), rr(-.3, .3), 0.9, bb.def.elem ? elemCol(bb.def.elem) : C_EMBER, -0.5); }
  if (mode !== 'menu'){ updateParticles(dt); updateRings(dt); }
  const sp = fx;
  sun.position.set(sp.x + SUN_DIR.x * 100, sp.y + SUN_DIR.y * 100, sp.z + SUN_DIR.z * 100); sun.target.position.set(sp.x, sp.y, sp.z);
  sky.position.copy(camera.position); sky.material.uniforms.t.value += rdt;
  fill.position.copy(camera.position); fill.position.y += 4; fill.target.position.copy(sp);
  if (eq && (mode === 'play' || mode === 'menu')) updateUI(rdt);
  renderFrame();
}

// ================= Boot =================
loadSettings();
applySettings();
updateAtmosphere(1, pathX(100), 100, true);
ensureChunks(pathX(100), 100, 260);
Menu.open('press');
requestAnimationFrame(frame);
