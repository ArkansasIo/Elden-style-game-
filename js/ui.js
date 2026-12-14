'use strict';
// =====================================================================
//  Cinderveil — HUD, menus, saving, world flow, input and main loop
// =====================================================================
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtTime = t => { t = Math.floor(t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`; };
const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

// ================= HUD helpers =================
let toastT = 0, bigT = 0, hurtV = 0, areaT = 0, currentRegion = null;
function showToast(msg, dur = 2.5){ if (!msg) return; const t = $('toast'); t.textContent = msg; t.style.opacity = 1; toastT = dur; }
function showBig(h, cls, p, dur){ const b = $('bigText'); $('bigH').textContent = h; $('bigP').textContent = p || ''; b.className = cls; b.style.opacity = 1; bigT = dur; }
function flashHurt(){ hurtV = 1; }
function showArea(name){ $('areaName').textContent = name; $('area').style.opacity = 1; areaT = 4; }
function gainEmbers(n){
  P.embers += n;
  const g = $('emberGain'); g.textContent = '+' + n.toLocaleString(); g.style.opacity = 1;
  clearTimeout(g._t); g._t = setTimeout(() => g.style.opacity = 0, 1600);
}
function obtain(id, qty = 1, silent = false){
  const it = ITEMS[id]; if (!it) return;
  inv[id] = (inv[id] || 0) + qty;
  if (it.read && !notes.includes(id)) notes.push(id);
  // first tool picked up goes onto a free quick slot
  if (it.cat === 'tool' && !eq.quick.includes(id)){ const j = eq.quick.indexOf(null); if (j >= 0) eq.quick[j] = id; }
  updateCross();
  if (silent) return;
  sfx.pickup();
  const row = document.createElement('div'); row.className = 'lootrow';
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

// ================= Save / load =================
const store = () => { try { return window.localStorage; } catch (e) { return null; } };
function freshState(){
  return {
    v: 1, vig: 10, end: 10, str: 10, embers: 0,
    inv: { flask: 1, longsword: 1, heater: 1, wand_head: 1, wand_chest: 1, wand_arms: 1, wand_legs: 1, pot: 3, moss: 2 },
    eq: { rh: 'longsword', lh: 'heater', head: 'wand_head', chest: 'wand_chest', arms: 'wand_arms', legs: 'wand_legs', tal: [null, null], quick: ['flask', 'pot', 'moss', null, null] },
    qi: 0, maxFlasks: 4, flasks: 4, lit: SHRINES.map(() => false), lastShrine: -1, bossDefeated: false, eliteDrop: false,
    taken: [], notes: [], regions: [], remnant: null, playTime: 0, kills: 0, pos: null, yaw: Math.PI,
  };
}
function snapshot(){
  return {
    v: 1, vig: P.vig, end: P.end, str: P.str, embers: P.embers, inv: Object.assign({}, inv), eq: JSON.parse(JSON.stringify(eq)), qi: P.qi,
    maxFlasks: P.maxFlasks, flasks: P.flasks, lit: SHRINES.map(s => s.lit), lastShrine: P.lastShrine, bossDefeated, eliteDrop,
    taken: [...taken], notes: [...notes], regions: [...regions], playTime, kills,
    remnant: remnant ? { x: remnant.pos.x, z: remnant.pos.z, amount: remnant.amount } : null,
    pos: P.alive ? { x: P.pos.x, z: P.pos.z } : null, yaw: P.yaw, region: currentRegion,
    level: pLevel(), savedAt: Date.now(),
  };
}
function writeSave(){
  const s = store(); if (!s) return false;
  try { s.setItem(SAVE_KEY, JSON.stringify(snapshot())); savePulse(); return true; } catch (e) { return false; }
}
function readSave(){ try { const s = store(); const t = s && s.getItem(SAVE_KEY); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
function applyState(S){
  const F = freshState();
  S = Object.assign(F, S);
  P.vig = S.vig; P.end = S.end; P.str = S.str; P.embers = S.embers; P.maxFlasks = S.maxFlasks;
  inv = Object.assign({}, S.inv); inv.flask = 1;
  eq = JSON.parse(JSON.stringify(S.eq)); P.qi = S.qi || 0;
  SHRINES.forEach((s, i) => s.lit = !!S.lit[i]); P.lastShrine = S.lastShrine;
  bossDefeated = S.bossDefeated; eliteDrop = S.eliteDrop;
  taken = new Set(S.taken); notes = [...S.notes]; regions = new Set(S.regions); playTime = S.playTime; kills = S.kills;
  remnant = S.remnant ? { pos: new V3(S.remnant.x, H(S.remnant.x, S.remnant.z), S.remnant.z), amount: S.remnant.amount } : null;
  syncPicks();
  P.hp = 1e9; P.st = 1e9; recalcStats(); P.hp = P.maxHp; P.st = P.maxSt; P.flasks = clamp(S.flasks, 0, P.maxFlasks);
  refreshPlayerLook(); prig.wMat.emissive.setHex(0); P.grease = 0;
  inArenaFight = false; stopMusic(); $('bossBar').hidden = true; lockT = null; cine = null;
  enemies.forEach(e => e.reset());
  gateClosed = !bossDefeated;
  if (bossDefeated){ boss.dead = true; boss.deadT = 99; boss.state = 'dead'; boss.mesh.visible = false; }
  let px, pz;
  const inArena = p => Math.hypot(p.x - ARENA.x, p.z - ARENA.z) < ARENA.R + 1;
  if (S.pos && !inArena(S.pos)){ px = S.pos.x; pz = S.pos.z; }
  else if (P.lastShrine >= 0){ const s = SHRINES[P.lastShrine]; px = s.x - 2; pz = s.z + 1.5; }
  else { px = pathX(114); pz = 114; }
  placePlayer(px, pz, S.yaw);
  currentRegion = null; areaT = 0;
  updateCross();
}
function placePlayer(x, z, yaw = Math.PI){
  P.pos.set(x, H(x, z), z); P.yaw = yaw; cam.yaw = yaw; cam.pitch = 0.22;
  cam.tgt.set(x, P.pos.y + 1.6, z); cam.look.copy(cam.tgt);
  P.alive = true; setPState('move'); P.kb.set(0, 0, 0); P.invuln = 1.2; buf = null;
  prig.root.position.copy(P.pos); prig.root.rotation.y = yaw; applyRig(prig, basePose(), 1);
}

// ================= Settings =================
function saveSettings(){ try { localStorage.setItem(SET_KEY, JSON.stringify(SET)); } catch (e) {} }
function applySettings(){
  camera.fov = SET.fov; camera.updateProjectionMatrix();
  canvas.style.filter = `brightness(${0.6 + SET.bright * 0.08})`;
  const en = SET.shadows > 0;
  if (renderer.shadowMap.enabled !== en){
    renderer.shadowMap.enabled = en;
    scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); });
  }
  sun.castShadow = en;
  const size = SET.shadows === 1 ? 1024 : 2048;
  if (sun.shadow.mapSize.x !== size){ sun.shadow.mapSize.set(size, size); if (sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map = null; } }
  $('hudCore').hidden = !SET.hud;
  applyVolumes();
}

// ================= World flow =================
function killPlayer(){
  P.alive = false; setPState('dead'); lockT = null; sfx.death();
  remnant = P.embers > 0 ? { pos: P.pos.clone(), amount: P.embers } : null;
  if (inArenaFight && remnant){ remnant.pos.set(ARENA.x, 0, ARENA.z + ARENA.R + 3); remnant.pos.y = H(remnant.pos.x, remnant.pos.z); }
  P.embers = 0;
  setTimeout(() => showBig('THE EMBER GUTTERS', 'red', '', 3.2), 900);
  setTimeout(() => loading(respawn), 4300);
}
function respawn(){
  const s = SHRINES[P.lastShrine];
  if (s) placePlayer(s.x - 2, s.z + 1.5); else placePlayer(pathX(114), 114);
  P.hp = P.maxHp; P.st = P.maxSt; P.flasks = P.maxFlasks;
  resetWorld(); writeSave();
}
function resetWorld(){
  enemies.forEach(e => { if (!e.isBoss || !bossDefeated) e.reset(); });
  endBossFight();
}
function beginBossFight(){
  inArenaFight = true; boss.setState('intro');
  $('bossBar').hidden = false; $('bossName').textContent = boss.def.name;
  startMusic(); sfx.boom(); camShake(0.4);
  lockT = boss;
}
function endBossFight(){ inArenaFight = false; $('bossBar').hidden = true; stopMusic(); }
function onBossDefeated(){
  bossDefeated = true; gateClosed = false;
  setTimeout(() => {
    endBossFight(); showBig('WARDEN FELLED', 'gold', 'The Cinder Gate lies open.', 5); sfx.victory();
    setTimeout(() => { obtain('hammer'); obtain('seal'); obtain('seed'); obtain('note_crown'); writeSave(); }, 2500);
  }, 1200);
}
function nearestShrine(){ let b = null, bd = 3.2; SHRINES.forEach((s, i) => { const d = Math.hypot(s.x - P.pos.x, s.z - P.pos.z); if (d < bd){ bd = d; b = i; } }); return b; }
function nearGate(){ return !bossDefeated && !inArenaFight && Math.hypot(P.pos.x - ARENA.x, P.pos.z - (ARENA.z + ARENA.R + 2)) < 3.4 && P.pos.z > ARENA.z + ARENA.R; }
function nearRemnant(){ return remnant && Math.hypot(remnant.pos.x - P.pos.x, remnant.pos.z - P.pos.z) < 2.2; }
const foesNear = r => enemies.some(e => !e.dead && !e.isBoss && (e.state === 'chase' || e.state === 'attack') && e.pos.distanceTo(P.pos) < r);
function interact(){
  if (mode !== 'play' || !P.alive || P.state !== 'move') return;
  if (nearRemnant()){ gainEmbers(remnant.amount); burst(remnant.pos.clone().add(new V3(0, 0.8, 0)), 40, 3, C_GOLD, 1, -1, 1); remnant = null; sfx.heal(); showToast('Lost embers reclaimed', 1.8); return; }
  const pk = nearPick(); if (pk){ takePick(pk); writeSave(); return; }
  const si = nearestShrine();
  if (si !== null){
    if (foesNear(22)){ showToast('You cannot rest while foes are near', 2); return; }
    const s = SHRINES[si];
    if (!s.lit){ s.lit = true; showBig('LANTERN KINDLED', 'gold', s.name, 2.6); }
    restAt(si);
    return;
  }
  if (nearGate()){ cine = { from: P.pos.clone(), to: new V3(ARENA.x, 0, ARENA.z + ARENA.R - 5) }; setPState('cine'); lockT = null; }
}
function restAt(si){
  P.lastShrine = si; P.hp = P.maxHp; P.st = P.maxSt; P.flasks = P.maxFlasks;
  enemies.forEach(e => { if (!e.isBoss) e.reset(); });
  sfx.rest(); setPState('rest'); P.yaw = Math.atan2(SHRINES[si].x - P.pos.x, SHRINES[si].z - P.pos.z);
  updatePlayer(0.001); applyRig(prig, (() => { const T = basePose(); T.kL = 1.6; T.kR = 0.1; T.lL = 1.2; T.lR = -0.2; T.bodyY = 0.6; T.head = 0.3; T.aRx = -0.5; T.aLx = -0.4; return T; })(), 1);
  writeSave(); updateCross();
  openMenu('grace', { si });
}
function canTravel(){
  if (inArenaFight) return 'You cannot travel during this battle';
  if (foesNear(30)) return 'You cannot travel while foes are near';
  return null;
}
function travelTo(i){
  Menu.closeAll(true);
  loading(() => { const s = SHRINES[i]; placePlayer(s.x - 2, s.z + 1.5); writeSave(); });
}
function loading(cb, dur = 1600){
  const L = $('loading');
  const pool = TIPS.filter(id => ITEMS[id]);
  const id = pool[(Math.random() * pool.length) | 0], it = ITEMS[id];
  $('lIc').innerHTML = icon(it.icon, it.tint, 110); $('lName').textContent = it.name; $('lDesc').textContent = it.desc;
  L.hidden = false; mode = 'loading';
  setTimeout(() => { cb(); setTimeout(() => { L.hidden = true; mode = 'play'; if (!isTouch && !pointerLocked) showToast('Click to take control', 2.5); }, 350); }, dur);
}
function startGame(state){
  Menu.closeAll(true);
  initAudio();
  loading(() => {
    applyState(state);
    $('hud').hidden = false; if (isTouch) $('touch').hidden = false;
    applySettings();
    if (!state.savedAt) setTimeout(() => showToast('Follow the old road north. Kindle the lantern ahead.', 4.5), 1200);
  }, 1800);
}
function returnToTitle(){
  if (P.alive) writeSave();
  endBossFight(); lockT = null;
  $('hud').hidden = true; $('touch').hidden = true;
  if (document.pointerLockElement){ suppressUnlock = true; document.exitPointerLock(); }
  mode = 'title'; Menu.stack = []; Menu.open('title');
}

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
    cmpRow('Guard', a.guardPct, b && b.guardPct, true, v => v + '%'),
    cmpRow('Absorption', a.absPct, b && b.absPct, true, v => v + '%'),
    cmpRow('Poise', a.poise, b && b.poise),
    cmpRow('Max HP', a.maxHp, b && b.maxHp),
    cmpRow('Equip load', a.load, b && b.load, false, v => fmt1(v) + ' / ' + fmt1(a.maxLoad)),
  ];
  const ra = a.rollType, rb = b ? b.rollType : ra;
  const order = ['Light', 'Medium', 'Heavy', 'Overloaded'];
  rows.push(`<div class="sr"><span>Roll</span><span>${ra}${rb !== ra ? `<i class="ar">→</i><b class="${order.indexOf(rb) < order.indexOf(ra) ? 'up' : 'down'}">${rb}</b>` : ''}</span></div>`);
  return rows.join('');
}
const speedWord = s => s >= 1.15 ? 'Swift' : s >= 0.95 ? 'Standard' : s >= 0.75 ? 'Slow' : 'Ponderous';
function itemDetail(id, extra = ''){
  if (!id) return `<div class="det"><div class="dtop"><div class="dic">${icon('none', '#5a4a32', 50)}</div><div><h3>Empty</h3><div class="dcat">Nothing equipped</div></div></div>${extra}</div>`;
  const it = ITEMS[id]; let rows = '';
  const held = it.cat === 'tool' || it.cat === 'key' ? `<div class="sr"><span>Held</span><span>${count(id)}${id === 'flask' ? ' / ' + P.maxFlasks : ''}</span></div>` : '';
  if (it.cat === 'weapon'){
    const s = computeStats(P, Object.assign({}, eq, { rh: id }));
    rows = `<div class="sr"><span>Attack power</span><span>${s.atkPower}${it.fire ? ' + ' + it.fire + ' fire' : ''}</span></div><div class="sr"><span>Speed</span><span>${speedWord(it.spd)}</span></div><div class="sr"><span>Reach</span><span>${it.range > 0.3 ? 'Long' : it.range < -0.2 ? 'Short' : 'Standard'}</span></div><div class="sr"><span>Stamina per swing</span><span>${Math.round(17 * it.st)}</span></div><div class="sr"><span>Weight</span><span>${fmt1(it.weight)}</span></div>`;
  } else if (it.cat === 'shield'){
    rows = `<div class="sr"><span>Damage blocked</span><span>${Math.round(it.guard * 100)}%</span></div><div class="sr"><span>Guard boost</span><span>${Math.round(it.stab * 40)}</span></div><div class="sr"><span>Weight</span><span>${fmt1(it.weight)}</span></div>`;
  } else if (it.cat === 'armor'){
    rows = `<div class="sr"><span>Slot</span><span>${SLOT_LABEL[it.slot]}</span></div><div class="sr"><span>Absorption</span><span>${(it.abs * 100).toFixed(1)}%</span></div><div class="sr"><span>Poise</span><span>${it.poise}</span></div><div class="sr"><span>Weight</span><span>${fmt1(it.weight)}</span></div>`;
  } else if (it.cat === 'talisman'){
    rows = `<div class="sr"><span>Effect</span><span>${it.effect}</span></div><div class="sr"><span>Weight</span><span>${fmt1(it.weight)}</span></div>`;
  } else if (it.cat === 'tool'){
    rows = held + `<div class="sr"><span>Effect</span><span>${it.effect}</span></div>`;
  } else rows = held;
  return `<div class="det"><div class="dtop"><div class="dic">${icon(it.icon, it.tint, 60)}</div><div><h3>${esc(it.name)}</h3><div class="dcat">${CAT_LABEL[it.cat]}</div></div></div>${rows}<p class="ddesc">${esc(it.desc)}</p>${extra}</div>`;
}
function cellHtml(id, attrs = '', opts = {}){
  const it = id && ITEMS[id];
  const ph = !it;
  const ic = it ? icon(it.icon, it.tint, 40) : icon(opts.ph || 'none', '#d6b260', 40);
  const q = it && (it.cat === 'tool' || it.cat === 'key') && opts.qty !== false ? `<span class="q">${count(id)}</span>` : '';
  const eqd = opts.eqd ? '<span class="eqd"></span>' : '';
  return `<div class="cell${ph ? ' ph' : ''}" data-nav ${attrs}>${ic}${q}${eqd}</div>`;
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
  if (slot.startsWith('tal')){ const i = +slot[3]; if (id && e.tal[1 - i] === id) e.tal[1 - i] = null; e.tal[i] = id; }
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
  if (it.cat === 'talisman') return eq.tal[0] && !eq.tal[1] ? 'tal1' : 'tal0';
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
    if (mode === 'menu'){ mode = 'play'; if (P.state === 'rest') setPState('move'); if (!isTouch) requestLock(); }
  },
  render(){
    const s = this.top(); if (!s) return;
    const scr = SCR[s.id];
    uiRoot.hidden = false; document.body.classList.add('inmenu');
    const keys = scr.keys ? scr.keys(s.st) : [['E', 'Select', 'sel'], ['Esc', 'Back', 'back']];
    uiRoot.innerHTML = scr.html(s.st, s) + (keys.length ? `<div class="keys">${keys.map(([k, l, a]) => `<span data-key="${a || ''}"><span class="k">${k}</span>${l}</span>`).join('')}</div>` : '');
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
    if (best < 0 && dy !== 0 && n.length > 1){ // wrap vertically in lists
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
  const el = e.target.closest('[data-nav]'); if (!el) return;
  const i = Menu.navs().indexOf(el); if (i >= 0 && i !== Menu.top().focus) Menu.setFocus(i);
});
uiRoot.addEventListener('click', e => {
  const s = Menu.top(); if (!s) return;
  const scr = SCR[s.id];
  if (scr.anyKey){ scr.anyKey(); return; }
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
  for (const k in keys) keys[k] = false; mouse.block = false; touchBlock = false;
  if (document.pointerLockElement){ suppressUnlock = true; document.exitPointerLock(); }
  sfx.mOpen();
  Menu.open(id, st);
}
const hdr = (t, sub) => `<div class="hd"><h2>${t}</h2>${sub ? `<span class="sub">${sub}</span>` : ''}</div>`;
const optH = (label, attrs = '', right = '', cls = '', note = '') => `<div class="opt ${cls}" data-nav ${attrs}><span>${label}${note ? `<span class="note">${note}</span>` : ''}</span>${right ? `<span class="r">${right}</span>` : ''}</div>`;
const regionName = () => (REGIONS.find(r => r.id === currentRegion) || REGIONS[0]).name;

// ================= Screens =================
const PAUSE_TILES = [['equip', 'Equipment', 'equip'], ['inventory', 'Inventory', 'pouch'], ['status', 'Status', 'status'], ['map', 'Map', 'map'], ['journal', 'Journal', 'book'], ['manual', 'Controls', 'keys'], ['system', 'System', 'gear']];
const INV_TABS = [['tool', 'Tools'], ['weapon', 'Armaments'], ['shield', 'Shields'], ['armor', 'Armor'], ['talisman', 'Talismans'], ['key', 'Key Items']];
const SET_TABS = Object.keys(SETTINGS);
const SCR = {
  // ---------- title ----------
  press: {
    noBack: true, keys: () => [],
    html: () => `<div class="scr ttl clear"><div class="logo"><h1>CINDERVEIL</h1><div class="orn"></div></div><div class="pressany">Press any button</div><div class="legal">An original action RPG · Progress saves in this browser</div></div>`,
    anyKey(){ initAudio(); sfx.mOpen(); Menu.replace('title'); },
  },
  title: {
    noBack: true, keys: () => [['E', 'Select', 'sel']],
    html(){
      const sv = readSave();
      const cont = sv ? optH('Continue', 'data-a="cont"', '', '', `Level ${sv.level} · ${esc((REGIONS.find(r => r.id === sv.region) || REGIONS[0]).name)} · ${fmtTime(sv.playTime)}`) : optH('Continue', 'data-a="cont" data-why="No saved journey yet"', '', 'dis');
      return `<div class="scr ttl"><div class="logo"><h1>CINDERVEIL</h1><div class="orn"></div></div><div class="list">${cont}${optH('New Game', 'data-a="new"')}${optH('Settings', 'data-a="set"')}${optH('Controls', 'data-a="man"')}</div><div class="legal">An original action RPG · Progress saves in this browser</div></div>`;
    },
    act(el){
      const a = el.dataset.a;
      if (a === 'cont'){ const sv = readSave(); if (sv) startGame(sv); }
      if (a === 'new'){
        if (readSave()) Menu.open('confirm', { msg: 'Begin a new journey? Your saved progress will be lost.', yes(){ try { localStorage.removeItem(SAVE_KEY); } catch (e) {} startGame(freshState()); } });
        else startGame(freshState());
      }
      if (a === 'set') Menu.open('settings', { tab: 0 });
      if (a === 'man') Menu.open('manual');
    },
  },
  confirm: {
    html: st => `<div class="scr dim"><div class="dlg"><p>${esc(st.msg)}</p>${optH('Yes', 'data-a="y"')}${optH('No', 'data-a="n"')}</div></div>`,
    after(st, s){ if (s.focus === 0 && !st.init){ st.init = true; Menu.setFocus(1, true); } },
    act(el, st){ if (el.dataset.a === 'y'){ const f = st.yes; Menu.stack.pop(); f(); if (Menu.isOpen() && Menu.top().id !== 'title') Menu.render(); else if (Menu.isOpen()) Menu.render(); } else Menu.back(); },
  },
  // ---------- pause ----------
  pause: {
    html(){
      const s = P.stats;
      return `<div class="scr">${hdr(regionName(), 'Level ' + pLevel() + ' · ' + fmtTime(playTime))}<div class="mbody"><div class="mcol main"><div class="tiles">${PAUSE_TILES.map(([id, l, ic]) => `<div class="tile" data-nav data-go="${id}" data-label="${l}">${icon(ic, '#d6b260', 44)}</div>`).join('')}</div><div class="tlabel" id="tlabel"></div></div>
      <div class="mcol side"><div class="panel"><div class="sl">Character</div>
      <div class="sr"><span>HP</span><span>${P.hp} / ${P.maxHp}</span></div><div class="sr"><span>Stamina</span><span>${Math.round(Math.max(0, P.st))} / ${P.maxSt}</span></div>
      <div class="sr"><span>Embers held</span><span>${P.embers.toLocaleString()}</span></div><div class="sr"><span>Cinder Flask</span><span>${P.flasks} / ${P.maxFlasks}</span></div>
      <div class="sr"><span>Attack power</span><span>${s.atkPower}</span></div><div class="sr"><span>Equip load</span><span>${fmt1(s.load)} / ${fmt1(s.maxLoad)} · ${s.rollType}</span></div>
      ${remnant ? `<div class="sr"><span>Lost embers</span><span>${remnant.amount.toLocaleString()}</span></div>` : ''}</div></div></div></div>`;
    },
    focus(el){ $('tlabel').textContent = el.dataset.label; },
    act(el){ Menu.open(el.dataset.go, el.dataset.go === 'settings' ? { tab: 0 } : {}); },
  },
  // ---------- equipment ----------
  equip: {
    html(){
      const sec = (label, slots) => `<div><div class="sl">${label}</div><div class="slotrow">${slots.map(sl => cellHtml(slotItem(sl), `data-slot="${sl}"`, { ph: SLOT_ICON[sl] })).join('')}</div></div>`;
      return `<div class="scr">${hdr('Equipment')}<div class="mbody"><div class="mcol main"><div class="slots">
        ${sec('Armaments', ['rh', 'lh'])}${sec('Armor', ['head', 'chest', 'arms', 'legs'])}${sec('Talismans', ['tal0', 'tal1'])}${sec('Quick Items', ['q0', 'q1', 'q2', 'q3', 'q4'])}
        <div class="slotname" id="slotname"></div></div></div>
        <div class="mcol side"><div class="panel" id="det"></div><div class="panel"><div class="sl">Character</div><div id="sum"></div></div></div></div></div>`;
    },
    focus(el){ const sl = el.dataset.slot, id = slotItem(sl); $('slotname').textContent = SLOT_LABEL[sl] + (id ? ' · ' + ITEMS[id].name : ''); $('det').innerHTML = itemDetail(id); $('sum').innerHTML = charRows(P.stats); },
    act(el){ Menu.open('equipPick', { slot: el.dataset.slot }); },
  },
  equipPick: {
    list(st){
      const ids = Object.keys(inv).filter(id => inv[id] > 0 && ITEMS[id] && slotFits(st.slot, ITEMS[id]));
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
      $('slotname').textContent = id ? ITEMS[id].name : 'Unequip';
      $('det').innerHTML = itemDetail(id);
      $('sum').innerHTML = charRows(P.stats, st.slot[0] === 'q' ? undefined : computeStats(P, eqWith(st.slot, id)));
    },
    act(el, st){ equip(st.slot, el.dataset.id || null); Menu.back(); },
  },
  // ---------- inventory ----------
  inventory: {
    ids(st){ const cat = INV_TABS[st.tab || 0][0]; return Object.keys(inv).filter(id => ITEMS[id] && ITEMS[id].cat === cat && (inv[id] > 0)); },
    html(st){
      st.tab = st.tab || 0;
      const ids = this.ids(st);
      return `<div class="scr">${hdr('Inventory')}<div class="mbody"><div class="mcol main"><div class="tabs">${INV_TABS.map(([, l], i) => `<span class="tab${i === st.tab ? ' on' : ''}" data-tab="${i}">${l}</span>`).join('')}</div>
        ${ids.length ? `<div class="grid">${ids.map(id => cellHtml(id, `data-id="${id}"`, { eqd: isEquipped(id) || eq.quick.includes(id) })).join('')}</div>` : `<p class="dcat" style="font-style:italic;color:var(--ash)">Nothing here yet.</p>`}
        <div class="slotname" id="slotname"></div></div><div class="mcol side"><div class="panel" id="det">${ids.length ? '' : itemDetail(null)}</div></div></div></div>`;
    },
    keys: () => [['Tab', 'Category', 'tab'], ['E', 'Select', 'sel'], ['Esc', 'Back', 'back']],
    focus(el){ const id = el.dataset.id; $('slotname').textContent = ITEMS[id].name; $('det').innerHTML = itemDetail(id); },
    tab(d, st, s){ st.tab = (st.tab + d + INV_TABS.length) % INV_TABS.length; s.focus = 0; Menu.render(); },
    tabTo(i, st, s){ st.tab = i; s.focus = 0; Menu.render(); },
    act(el){ Menu.open('itemAct', { id: el.dataset.id }); },
  },
  itemAct: {
    opts(st){
      const it = ITEMS[st.id], o = [];
      if (it.cat === 'tool'){
        o.push(['use', 'Use', count(st.id) > 0 ? '' : 'You have none left']);
        o.push(['reg', eq.quick.includes(st.id) ? 'Remove from quick items' : 'Register to quick items']);
      } else if (it.read) o.push(['read', 'Read']);
      else if (st.id === 'seed') o.push(['info', 'Offer it at a lantern']);
      else if (slotForItem(st.id)) o.push(isEquipped(st.id) ? ['uneq', 'Unequip', it.cat === 'weapon' ? 'You need an armament in hand' : ''] : ['eq', 'Equip']);
      o.push(['x', 'Cancel']);
      return o;
    },
    html(st){
      const it = ITEMS[st.id];
      return `<div class="scr dim"><div class="dlg"><div style="display:flex;gap:14px;align-items:center;justify-content:center;margin-bottom:14px">${icon(it.icon, it.tint, 44)}<span style="font:500 20px var(--f-display)">${esc(it.name)}</span></div>${this.opts(st).map(([a, l, why]) => optH(l, `data-a="${a}"${why ? ` data-why="${esc(why)}"` : ''}`, '', why ? 'dis' : '')).join('')}</div></div>`;
    },
    act(el, st){
      const a = el.dataset.a, id = st.id;
      if (a === 'use'){ const j = eq.quick.indexOf(id); Menu.closeAll(); if (j < 0){ const free = eq.quick.indexOf(null); if (free >= 0) eq.quick[free] = id; } P.qi = Math.max(0, eq.quick.indexOf(id)); updateCross(); if (eq.quick[P.qi] === id) useQuick(); return; }
      if (a === 'reg'){
        if (eq.quick.includes(id)) equip('q' + eq.quick.indexOf(id), null);
        else { const free = eq.quick.indexOf(null); equip('q' + (free >= 0 ? free : P.qi), id); }
      }
      if (a === 'read'){ Menu.replace('read', { id }); return; }
      if (a === 'eq') equip(slotForItem(id), id);
      if (a === 'uneq'){ const sl = ['lh', 'head', 'chest', 'arms', 'legs'].find(s => eq[s] === id) || (eq.tal[0] === id ? 'tal0' : 'tal1'); equip(sl, null); }
      if (a === 'info') showToast('Rest at a lantern and choose “Strengthen Flask”', 2.5);
      Menu.back();
    },
  },
  read: {
    html(st){
      const it = st.id ? ITEMS[st.id] : null;
      const title = it ? it.name : st.title, text = it ? it.text : st.text;
      return `<div class="scr dim"><div class="parch"><h3>${esc(title)}</h3>${text.map(p => `<p>${esc(p)}</p>`).join('')}<div data-nav style="height:1px"></div></div></div>`;
    },
    keys: () => [['Esc', 'Close', 'back']],
    act(){ Menu.back(); },
  },
  // ---------- status ----------
  status: {
    html(){
      const s = P.stats, lv = pLevel();
      return `<div class="scr">${hdr('Status', 'Level ' + lv)}<div class="mbody"><div class="mcol main"><div class="panel"><div class="sl">Attributes</div>
        <div class="sr"><span>Level</span><span>${lv}</span></div><div class="sr"><span>Embers held</span><span>${P.embers.toLocaleString()}</span></div><div class="sr"><span>Embers for next level</span><span>${lvCost(lv).toLocaleString()}</span></div>
        <div class="sr"><span>Vigor</span><span>${P.vig}</span></div><div class="sr"><span>Endurance</span><span>${P.end}</span></div><div class="sr"><span>Strength</span><span>${P.str}</span></div></div>
        <div class="panel"><div class="sl">Record</div><div class="sr"><span>Play time</span><span>${fmtTime(playTime)}</span></div><div class="sr"><span>Foes felled</span><span>${kills}</span></div><div class="sr"><span>Lanterns kindled</span><span>${SHRINES.filter(x => x.lit).length} / ${SHRINES.length}</span></div><div class="sr"><span>Warden</span><span>${bossDefeated ? 'Felled' : 'Waiting'}</span></div></div></div>
        <div class="mcol side"><div class="panel"><div class="sl">Base stats</div>
        <div class="sr"><span>HP</span><span>${P.hp} / ${P.maxHp}</span></div><div class="sr"><span>Stamina</span><span>${P.maxSt}</span></div><div class="sr"><span>Stamina recovery</span><span>${Math.round(s.stRegen)} / s</span></div>
        <div class="sr"><span>Attack power</span><span>${s.atkPower}</span></div><div class="sr"><span>Damage blocked</span><span>${s.guardPct}%</span></div><div class="sr"><span>Absorption</span><span>${s.absPct}%</span></div>
        <div class="sr"><span>Poise</span><span>${s.poise}</span></div><div class="sr"><span>Equip load</span><span>${fmt1(s.load)} / ${fmt1(s.maxLoad)}</span></div><div class="sr"><span>Roll</span><span>${s.rollType}</span></div>
        <div class="sr"><span>Flask restores</span><span>${Math.round(P.maxHp * s.flaskHeal)} HP</span></div></div><div data-nav style="height:1px"></div></div></div></div>`;
    },
    keys: () => [['Esc', 'Back', 'back']],
    act(){},
  },
  // ---------- map ----------
  map: {
    html(st){
      const why = canTravel();
      const lit = SHRINES.map((s, i) => [s, i]).filter(([s]) => s.lit);
      return `<div class="scr">${hdr('Map', regionName())}<div class="mbody"><div class="mcol main" style="flex:1 1 60%"><div class="mapwrap"><canvas id="mapC"></canvas></div></div>
        <div class="mcol side" style="flex:0 1 320px"><div class="sl">Lanterns</div><div class="list">${lit.length ? lit.map(([s, i]) => optH(esc(s.name), `data-i="${i}"${why ? ` data-why="${why}"` : ''}`, i === P.lastShrine ? 'Last rested' : '', why ? 'dis' : '')).join('') : `<p style="color:var(--ash);font-style:italic">Kindle a lantern to travel to it.</p><div data-nav></div>`}</div>
        <div class="panel" style="margin-top:8px"><div class="sr"><span>Gold diamond</span><span>Lantern</span></div><div class="sr"><span>Arrow</span><span>You</span></div><div class="sr"><span>Red mark</span><span>Lost embers</span></div><div class="sr"><span>Red ring</span><span>Cinder Gate</span></div></div></div></div></div>`;
    },
    keys: () => [['E', 'Travel', 'sel'], ['Esc', 'Back', 'back']],
    after(st, s){ drawMap($('mapC'), s.focus); },
    focus(el, st, s){ const c = $('mapC'); if (c) drawMap(c, el.dataset.i !== undefined ? +el.dataset.i : -1); },
    act(el){ if (el.dataset.i === undefined) return; const i = +el.dataset.i; Menu.open('confirm', { msg: `Travel to ${SHRINES[i].name}?`, yes(){ travelTo(i); } }); },
  },
  // ---------- journal ----------
  journal: {
    html(){
      return `<div class="scr">${hdr('Journal')}<div class="mbody"><div class="mcol main"><div class="sl">Notes found</div><div class="list">${notes.length ? notes.map(id => optH(esc(ITEMS[id].name), `data-n="${id}"`)).join('') : '<p style="color:var(--ash);font-style:italic;margin:0 18px">No notes yet. Look for them near lanterns and ruins.</p>'}</div></div>
        <div class="mcol side"><div class="sl">Tutorials</div><div class="list">${TUTORIALS.map(([t], i) => optH(t, `data-t="${i}"`)).join('')}</div></div></div></div>`;
    },
    act(el){ if (el.dataset.n) Menu.open('read', { id: el.dataset.n }); else { const [t, x] = TUTORIALS[+el.dataset.t]; Menu.open('read', { title: t, text: x }); } },
  },
  manual: {
    html(){
      const rows = [['Move', 'W A S D'], ['Sprint', 'Shift (hold)'], ['Look', 'Mouse · Arrow keys'], ['Light attack', 'Left click · J'], ['Heavy attack', 'F · K'], ['Guard', 'Right click · L (hold)'], ['Roll', 'Space'], ['Lock on', 'Q · Middle click'], ['Use quick item', 'R'], ['Cycle quick items', 'C'], ['Interact · Rest · Pick up', 'E'], ['Menu', 'Esc · Tab'], ['Inventory', 'I'], ['Map', 'M']];
      const mrows = [['Navigate', 'Arrows · W S'], ['Adjust values', 'A D · ← →'], ['Select', 'E · Enter'], ['Back', 'Esc · Q'], ['Switch tab', 'Tab · Z X']];
      return `<div class="scr">${hdr('Controls', isTouch ? 'On touch screens, use the on-screen pad and buttons' : '')}<div class="mbody"><div class="mcol main"><div class="panel"><div class="sl">In the world</div>${rows.map(([a, b]) => `<div class="sr"><span>${a}</span><span>${b}</span></div>`).join('')}</div></div>
        <div class="mcol side"><div class="panel"><div class="sl">In menus</div>${mrows.map(([a, b]) => `<div class="sr"><span>${a}</span><span>${b}</span></div>`).join('')}</div><div data-nav style="height:1px"></div></div></div></div>`;
    },
    keys: () => [['Esc', 'Back', 'back']],
    act(){},
  },
  // ---------- system / settings ----------
  system: {
    html: () => `<div class="scr">${hdr('System')}<div class="mbody"><div class="mcol main"><div class="list">${optH('Settings', 'data-a="set"')}${optH('Save game', 'data-a="save"', '', '', 'Progress also saves when you rest, pick up items and travel')}${optH('Return to title', 'data-a="title"')}</div></div></div></div>`,
    act(el){
      const a = el.dataset.a;
      if (a === 'set') Menu.open('settings', { tab: 0 });
      if (a === 'save'){ showToast(writeSave() ? 'Game saved' : 'Saving is blocked in this browser', 1.8); }
      if (a === 'title') Menu.open('confirm', { msg: 'Return to the title screen? Your progress will be saved.', yes(){ returnToTitle(); } });
    },
  },
  settings: {
    val(d){ const v = SET[d.k]; if (d.ch) return d.ch[d.bool ? (v ? 1 : 0) : v]; return String(v); },
    html(st){
      const tab = SET_TABS[st.tab];
      return `<div class="scr">${hdr('Settings')}<div class="mbody"><div class="mcol main"><div class="tabs">${SET_TABS.map((t, i) => `<span class="tab${i === st.tab ? ' on' : ''}" data-tab="${i}">${t}</span>`).join('')}</div><div class="list">
        ${SETTINGS[tab].map((d, i) => `<div class="opt" data-nav data-adj data-i="${i}"><span>${d.label}</span><span class="adj"><i data-d="-1">◀</i><span id="sv${i}">${this.val(d)}</span><i data-d="1">▶</i></span></div>`).join('')}
        ${optH('Restore defaults', 'data-a="reset"')}</div></div><div class="mcol side"><div class="panel"><p class="ddesc" id="sdesc" style="margin:0"></p></div></div></div></div>`;
    },
    keys: () => [['Tab', 'Category', 'tab'], ['A D', 'Adjust'], ['Esc', 'Back', 'back']],
    focus(el, st){ const d = SETTINGS[SET_TABS[st.tab]][+el.dataset.i]; $('sdesc').textContent = d ? d.desc : 'Return every setting in this category to its default.'; },
    adjust(el, dir, st){
      const d = SETTINGS[SET_TABS[st.tab]][+el.dataset.i];
      if (d.bool) SET[d.k] = !SET[d.k];
      else if (d.ch) SET[d.k] = (SET[d.k] + dir + d.ch.length) % d.ch.length;
      else SET[d.k] = clamp(SET[d.k] + dir * d.step, d.min, d.max);
      $('sv' + el.dataset.i).textContent = this.val(d);
      saveSettings(); applySettings();
    },
    act(el, st){
      if (el.dataset.a === 'reset'){ SETTINGS[SET_TABS[st.tab]].forEach(d => SET[d.k] = SET_DEF[d.k]); saveSettings(); applySettings(); Menu.render(); return; }
      this.adjust(el, 1, st);
    },
    tab(d, st, s){ st.tab = (st.tab + d + SET_TABS.length) % SET_TABS.length; s.focus = 0; Menu.render(); },
    tabTo(i, st, s){ st.tab = i; s.focus = 0; Menu.render(); },
  },
  // ---------- lantern ----------
  grace: {
    html(st){
      const s = SHRINES[st.si];
      return `<div class="scr" style="background:linear-gradient(90deg,rgba(4,3,2,.82),rgba(4,3,2,.35) 60%,transparent)">${hdr(esc(s.name), 'You rest by the lantern')}<div class="mbody"><div class="mcol main"><div class="list" style="max-width:400px">
        ${optH('Level up', 'data-a="lv"', P.embers >= lvCost(pLevel()) ? 'Ready' : '')}${optH('Travel', 'data-a="map"')}${optH('Strengthen flask', 'data-a="flask"', (inv.seed || 0) ? (inv.seed + ' seed' + (inv.seed > 1 ? 's' : '')) : '')}${optH('Equipment', 'data-a="eq"')}${optH('Inventory', 'data-a="inv"')}${optH('Rise', 'data-a="leave"')}</div></div></div></div>`;
    },
    act(el){
      const a = el.dataset.a;
      if (a === 'lv') Menu.open('levelup', { add: { vig: 0, end: 0, str: 0 } });
      if (a === 'map') Menu.open('map');
      if (a === 'flask') Menu.open('flask');
      if (a === 'eq') Menu.open('equip');
      if (a === 'inv') Menu.open('inventory', {});
      if (a === 'leave') Menu.closeAll();
    },
  },
  levelup: {
    cost(st){ let c = 0, lv = pLevel(); const n = st.add.vig + st.add.end + st.add.str; for (let i = 0; i < n; i++) c += lvCost(lv + i); return c; },
    html(st){
      const A = st.add, n = A.vig + A.end + A.str, lv = pLevel(), cost = this.cost(st), next = lvCost(lv + n);
      const after = { vig: P.vig + A.vig, end: P.end + A.end, str: P.str + A.str };
      const s0 = P.stats, s1 = computeStats(after, eq);
      const attr = (k, l, d) => `<div class="opt" data-nav data-adj data-k="${k}"><span>${l}<span class="note">${d}</span></span><span class="adj"><i data-d="-1">◀</i><span>${P[k]}${A[k] ? `<i class="ar" style="color:var(--gold-dim)">→</i><b class="up">${after[k]}</b>` : ''}</span><i data-d="1">▶</i></span></div>`;
      return `<div class="scr">${hdr('Level Up')}<div class="mbody"><div class="mcol main"><div class="lvhead"><span>Level <b>${lv}</b>${n ? ` → <b class="up">${lv + n}</b>` : ''}</span><span>Embers held <b>${(P.embers - cost).toLocaleString()}</b></span><span>Next level <b class="${P.embers - cost >= next ? '' : 'down'}">${next.toLocaleString()}</b></span></div>
        <div class="list">${attr('vig', 'Vigor', 'Raises maximum HP')}${attr('end', 'Endurance', 'Raises stamina and equip load')}${attr('str', 'Strength', 'Raises attack power')}${optH('Confirm', 'data-a="ok"', n ? cost.toLocaleString() + ' embers' : '', n ? '' : 'dis')}</div></div>
        <div class="mcol side"><div class="panel"><div class="sl">Base stats</div>${cmpRow('HP', s0.maxHp, n ? s1.maxHp : undefined)}${cmpRow('Stamina', s0.maxSt, n ? s1.maxSt : undefined)}${cmpRow('Equip load capacity', s0.maxLoad, n ? s1.maxLoad : undefined, true, fmt1)}${cmpRow('Attack power', s0.atkPower, n ? s1.atkPower : undefined)}
        <div class="sr"><span>Roll</span><span>${s0.rollType}${n && s1.rollType !== s0.rollType ? `<i class="ar">→</i><b class="up">${s1.rollType}</b>` : ''}</span></div></div></div></div></div>`;
    },
    keys: () => [['A D', 'Adjust'], ['E', 'Select', 'sel'], ['Esc', 'Back', 'back']],
    adjust(el, d, st, s){
      const k = el.dataset.k;
      if (d > 0){ const n = st.add.vig + st.add.end + st.add.str; if (P.embers - this.cost(st) < lvCost(pLevel() + n) || P[k] + st.add[k] >= 60){ sfx.mErr(); return false; } st.add[k]++; }
      else { if (!st.add[k]) return false; st.add[k]--; }
      Menu.render(); return true;
    },
    act(el, st){
      if (el.dataset.k){ this.adjust(el, 1, st); return; }
      const c = this.cost(st); if (!c) return;
      P.embers -= c; P.vig += st.add.vig; P.end += st.add.end; P.str += st.add.str;
      st.add = { vig: 0, end: 0, str: 0 };
      recalcStats(); P.hp = P.maxHp; P.st = P.maxSt; sfx.heal(); sfx.rest(); writeSave();
      Menu.render();
    },
  },
  flask: {
    html(){
      const n = inv.seed || 0;
      return `<div class="scr">${hdr('Strengthen Flask')}<div class="mbody"><div class="mcol main"><div class="panel" style="max-width:520px"><div class="dtop" style="display:flex;gap:16px;align-items:center">${icon('flask', '#e8892e', 60)}<div><div class="sr" style="border:0"><span>Cinder Flask uses</span><span>${P.maxFlasks}${n ? ` <i class="ar">→</i> <b class="up">${P.maxFlasks + 1}</b>` : ''}</span></div><div class="sr" style="border:0"><span>Cinder Seeds held</span><span>${n}</span></div></div></div></div>
        <div class="list" style="margin-top:12px">${optH('Offer a Cinder Seed', 'data-a="seed"' + (n ? '' : ' data-why="You have no Cinder Seeds"'), '', n ? '' : 'dis')}</div><p class="ddesc">${esc(ITEMS.seed.desc)}</p></div></div></div>`;
    },
    act(){ inv.seed--; P.maxFlasks++; P.flasks = P.maxFlasks; sfx.rest(); showToast('The flask grows warmer', 1.8); writeSave(); updateCross(); Menu.render(); },
  },
};

// ================= Map =================
let mapImg = null;
function buildMapImg(){
  const S = 300, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), img = x.createImageData(S, S), d = img.data;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++){
    const wx = -240 + (i + 0.5) / S * 480, wz = -240 + (j + 0.5) / S * 480;
    const h = H(wx, wz), sh = clamp((H(wx - 1.6, wz - 1.6) - h) * 0.35, -0.35, 0.35);
    const hk = clamp(1.02 - Math.max(0, h - 6) * 0.011, 0.5, 1.05);
    let r = 200 * hk, g = 176 * hk, b = 128 * hk;
    const dp = Math.abs(wx - pathX(wz));
    if (dp < 2.4){ r *= 0.72; g *= 0.66; b *= 0.6; }
    const R = Math.hypot(wx, wz); if (R > 232){ r *= 0.55; g *= 0.5; b *= 0.45; }
    const k = (1 + sh) * (0.93 + hash(i, j) * 0.07);
    const o = (j * S + i) * 4; d[o] = r * k; d[o + 1] = g * k; d[o + 2] = b * k; d[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  x.strokeStyle = 'rgba(70,50,30,.7)'; x.lineWidth = 1.5;
  ruinCenters.forEach(rc => { const [px, py] = w2m(rc.x, rc.z, S); x.strokeRect(px - 4, py - 4, 8, 8); });
  return c;
}
const w2m = (wx, wz, S) => [(wx + 240) / 480 * S, (wz + 240) / 480 * S];
function drawMap(c, hi){
  if (!c) return;
  if (!mapImg) mapImg = buildMapImg();
  const wrap = c.parentElement, sz = Math.max(220, Math.min(wrap.clientWidth, wrap.clientHeight || 600, 720));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = sz * dpr; c.height = sz * dpr; c.style.width = sz + 'px'; c.style.height = sz + 'px';
  const x = c.getContext('2d'); x.scale(dpr, dpr);
  x.drawImage(mapImg, 0, 0, sz, sz);
  // unexplored regions
  REGIONS.forEach(r => {
    if (regions.has(r.id)) return;
    const y0 = w2m(0, Math.min(r.z0, 240), sz)[1], y1 = w2m(0, Math.max(r.z1, -240), sz)[1];
    x.fillStyle = 'rgba(14,11,8,.86)'; x.fillRect(0, Math.min(y0, y1), sz, Math.abs(y1 - y0));
  });
  x.font = `500 ${Math.max(11, sz / 40)}px Cinzel, Georgia, serif`; x.textAlign = 'center';
  REGIONS.forEach(r => { if (!regions.has(r.id)) return; const mz = (Math.min(r.z0, 230) + Math.max(r.z1, -230)) / 2; const [, py] = w2m(0, mz, sz); x.fillStyle = 'rgba(60,40,20,.85)'; x.fillText(r.name.toUpperCase(), sz * 0.78, py); });
  const [ax, ay] = w2m(ARENA.x, ARENA.z, sz);
  if (regions.has('gate')){ x.strokeStyle = bossDefeated ? 'rgba(90,70,40,.8)' : '#a3302a'; x.lineWidth = 2.5; x.beginPath(); x.arc(ax, ay, ARENA.R / 480 * sz, 0, TAU); x.stroke(); }
  SHRINES.forEach((s, i) => {
    if (!s.lit) return;
    const [px, py] = w2m(s.x, s.z, sz), r = i === hi ? 9 : 6;
    if (i === hi){ x.fillStyle = 'rgba(255,200,100,.35)'; x.beginPath(); x.arc(px, py, 16, 0, TAU); x.fill(); }
    x.save(); x.translate(px, py); x.rotate(Math.PI / 4); x.fillStyle = '#f0c060'; x.strokeStyle = '#5a3a10'; x.lineWidth = 1.5; x.fillRect(-r / 2, -r / 2, r, r); x.strokeRect(-r / 2, -r / 2, r, r); x.restore();
  });
  if (remnant){ const [px, py] = w2m(remnant.pos.x, remnant.pos.z, sz); x.fillStyle = '#c0392b'; x.beginPath(); x.arc(px, py, 5, 0, TAU); x.fill(); }
  const [px, py] = w2m(P.pos.x, P.pos.z, sz);
  x.save(); x.translate(px, py); x.rotate(Math.atan2(Math.cos(P.yaw), Math.sin(P.yaw)));
  x.fillStyle = '#2a6fb8'; x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(10, 0); x.lineTo(-7, 6); x.lineTo(-3, 0); x.lineTo(-7, -6); x.closePath(); x.fill(); x.stroke(); x.restore();
}

// ================= Input =================
let pointerLocked = false, suppressUnlock = false, lastTouch = -1e9;
function requestLock(){
  try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
}
document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === canvas;
  if (!pointerLocked && mode === 'play' && !Menu.isOpen() && !suppressUnlock && P.alive) openMenu('pause');
  suppressUnlock = false;
});
addEventListener('keydown', e => {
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
  }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.block = false; });
addEventListener('touchstart', () => { lastTouch = performance.now(); }, { passive: true });
canvas.addEventListener('mousedown', e => {
  if (mode !== 'play' || performance.now() - lastTouch < 900) return;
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

// ================= HUD update =================
const ebarEls = [];
function ebar(i){ while (ebarEls.length <= i){ const d = document.createElement('div'); d.className = 'ebar'; d.innerHTML = '<i></i><span></span>'; $('ebars').appendChild(d); ebarEls.push(d); } return ebarEls[i]; }
const tmpV = new V3();
let crossT = 0;
function updateUI(dt){
  $('hpBar').style.width = Math.min(P.maxHp * 0.62, innerWidth * 0.62) + 'px';
  $('stBar').style.width = Math.min(P.maxSt * 1.6, innerWidth * 0.5) + 'px';
  const hpP = (P.hp / P.maxHp * 100) + '%';
  $('hpFill').style.width = hpP; $('hpLoss').style.width = hpP;
  $('stFill').style.width = (Math.max(0, P.st) / P.maxSt * 100) + '%';
  $('emberN').textContent = P.embers.toLocaleString();
  $('buffs').innerHTML = P.grease > 0 ? `<span class="buff">${icon('grease', '#c98a3a', 18)}${Math.ceil(P.grease)}s</span>` : '';
  crossT -= dt; if (crossT <= 0){ crossT = 0.25; const q = eq.quick[P.qi]; const n = $('csQ').querySelector('.n'); if (q && n) n.textContent = count(q); }
  if (inArenaFight){ const f = Math.max(0, boss.hp) / boss.maxHp * 100; $('bossFill').style.width = f + '%'; $('bossLoss').style.width = f + '%'; $('bossDmg').textContent = SET.dmgNums && now - boss.dmgT < 1.4 && boss.dmgShow ? boss.dmgShow : ''; }
  let pr = null;
  if (mode === 'play' && P.alive && P.state === 'move'){
    const pk = nearPick();
    if (nearRemnant()) pr = 'Reclaim lost embers';
    else if (pk) pr = 'Pick up';
    else if (nearestShrine() !== null) pr = SHRINES[nearestShrine()].lit ? 'Rest at lantern' : 'Kindle lantern';
    else if (nearGate()) pr = 'Traverse the mist';
  }
  const pe = $('prompt');
  if (pr){ pe.hidden = false; pe.innerHTML = `<span class="k">${isTouch ? 'Use' : 'E'}</span> ${pr}`; } else pe.hidden = true;
  if (toastT > 0){ toastT -= dt; if (toastT <= 0) $('toast').style.opacity = 0; }
  if (bigT > 0){ bigT -= dt; if (bigT <= 0) $('bigText').style.opacity = 0; }
  if (areaT > 0){ areaT -= dt; if (areaT <= 0) $('area').style.opacity = 0; }
  hurtV = Math.max(0, hurtV - dt * 2.2); $('hurt').style.opacity = hurtV;
  let bi = 0;
  const W2 = innerWidth / 2, H2 = innerHeight / 2;
  if (SET.enemyBars) for (const e of enemies){
    if (e.dead || e.isBoss || !(now - e.lastHit < 6 || lockT === e)) continue;
    tmpV.copy(e.pos); tmpV.y += (e.type === 'elite' ? 2.9 : e.type === 'hound' ? 1.5 : 2.25); tmpV.project(camera);
    if (tmpV.z > 1 || Math.abs(tmpV.x) > 1.1 || Math.abs(tmpV.y) > 1.1) continue;
    const el = ebar(bi++); el.style.display = 'block'; el.style.left = (tmpV.x * W2 + W2) + 'px'; el.style.top = (-tmpV.y * H2 + H2) + 'px';
    el.firstChild.style.width = (Math.max(0, e.hp) / e.maxHp * 100) + '%';
    el.lastChild.textContent = SET.dmgNums && now - e.dmgT < 1.4 && e.dmgShow ? e.dmgShow : '';
  }
  for (let i = bi; i < ebarEls.length; i++) ebarEls[i].style.display = 'none';
  const ld = $('lockDot');
  if (lockT && !lockT.dead){
    tmpV.copy(lockT.pos); tmpV.y += lockT.isBoss ? 3.2 : lockT.type === 'hound' ? 0.8 : lockT.type === 'elite' ? 1.7 : 1.3; tmpV.project(camera);
    if (tmpV.z < 1){ ld.style.display = 'block'; ld.style.left = (tmpV.x * W2 + W2) + 'px'; ld.style.top = (-tmpV.y * H2 + H2) + 'px'; } else ld.style.display = 'none';
  } else ld.style.display = 'none';
}
let regionT = 0, autoT = 0;
function updateRegion(dt){
  regionT -= dt; if (regionT > 0) return; regionT = 0.5;
  const r = regionAt(P.pos.z);
  if (r.id !== currentRegion){
    currentRegion = r.id;
    if (!regions.has(r.id)){ regions.add(r.id); showArea(r.name); }
  }
}

// ================= Main loop =================
let last = performance.now(), titleT = 0;
function frame(ts){
  requestAnimationFrame(frame);
  const rdt = Math.min(0.05, (ts - last) / 1000); last = ts;
  let dt = rdt;
  if (hitstop > 0){ hitstop -= rdt; dt = rdt * 0.06; }
  fogMat.uniforms.t.value += rdt;
  fogMat.uniforms.op.value = lerp(fogMat.uniforms.op.value, bossDefeated ? 0 : 1, rdt * 1.5);
  fogGate.visible = fogMat.uniforms.op.value > 0.02;
  crown.rotation.z += rdt * 0.004;
  const titleLike = mode === 'title' || (mode === 'loading' && !eq);
  if (titleLike){
    titleT += rdt;
    const a = titleT * 0.05, cx = pathX(100);
    camera.position.set(cx + Math.sin(a) * 20, H(cx, 100) + 7, 100 + Math.cos(a) * 20);
    camera.lookAt(cx, H(cx, 80) + 8, 40);
    prig.root.visible = false;
  } else if (mode === 'play'){
    prig.root.visible = true;
    now += dt; playTime += rdt;
    updatePlayer(dt);
    for (const e of enemies){ if (e.dead && e.deadT > 4.5) continue; if (e.pos.distanceTo(P.pos) < 90 || e.isBoss || e.state !== 'idle') e.update(dt); }
    if (lockT && (lockT.dead || lockT.pos.distanceTo(P.pos) > 32)) lockT = lockT.dead && SET.lockSwitch ? findLockTarget(lockT) : null;
    updateProjectiles(dt);
    updateCamera(rdt);
    updateRegion(rdt);
    autoT += rdt; if (autoT > 60 && P.alive && !inArenaFight){ autoT = 0; writeSave(); }
  } else {
    prig.root.visible = true;
    if (mode === 'menu') updateCamera(rdt);
  }
  const fx = titleLike ? camera.position : P.pos;
  if (rnd() < 0.55) spawnP(fx.x + rr(-28, 28), H(fx.x, fx.z) + rr(0, 4), fx.z + rr(-28, 28), rr(-0.3, 0.6), rr(0.3, 0.9), rr(-0.3, 0.3), rr(3, 6), C_EMBER, -0.05, 0.1);
  SHRINES.forEach(s => {
    s.flame.visible = s.lit; s.ember.visible = !s.lit;
    s.light.intensity = s.lit ? 2.2 + Math.sin(ts * 0.009) * 0.25 + Math.sin(ts * 0.023) * 0.15 : 0.35;
    if (s.lit && rnd() < 0.5) spawnP(s.x + rr(-.1, .1), s.y + 2.95, s.z + rr(-.1, .1), rr(-.2, .2), rr(0.8, 1.6), rr(-.2, .2), 1.1, C_EMBER, -0.5, 0.5);
  });
  for (const p of allPicks()){
    if (!p.mesh.visible) continue;
    p.mesh.position.y = H(p.x, p.z) + 0.6 + Math.sin(ts * 0.003 + p.x) * 0.08;
    if (rnd() < 0.25 && Math.abs(p.x - fx.x) < 60 && Math.abs(p.z - fx.z) < 60) spawnP(p.x + rr(-.15, .15), p.mesh.position.y - 0.3, p.z + rr(-.15, .15), 0, rr(0.4, 0.9), 0, 1.2, C_GOLD, -0.2);
  }
  if (remnant){
    remMesh.visible = true; remMesh.position.set(remnant.pos.x, remnant.pos.y + 0.7 + Math.sin(ts * 0.002) * 0.1, remnant.pos.z); remMesh.rotation.y += rdt * 2;
    if (rnd() < 0.6) spawnP(remnant.pos.x + rr(-.3, .3), remnant.pos.y + 0.3, remnant.pos.z + rr(-.3, .3), 0, rr(0.6, 1.4), 0, 1.2, [1, 0.35, 0.25], -0.3);
  } else remMesh.visible = false;
  if (boss.phase2 && !boss.dead && inArenaFight && rnd() < 0.8) spawnP(boss.pos.x + rr(-1, 1), boss.pos.y + rr(1, 5.5), boss.pos.z + rr(-1, 1), rr(-.3, .3), rr(1, 2.5), rr(-.3, .3), 0.9, C_EMBER, -0.5);
  if (mode !== 'menu'){ updateParticles(dt); updateRings(dt); }
  const sp = titleLike ? camera.position : P.pos;
  sun.position.set(sp.x + SUN_DIR.x * 100, sp.y + SUN_DIR.y * 100, sp.z + SUN_DIR.z * 100); sun.target.position.set(sp.x, sp.y, sp.z);
  sky.position.copy(camera.position);
  fill.position.copy(camera.position); fill.position.y += 4; fill.target.position.copy(sp);
  if (eq && (mode === 'play' || mode === 'menu')) updateUI(rdt);
  renderer.render(scene, camera);
}
const remMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: 0xff7a5a }));
remMesh.visible = false; scene.add(remMesh);

// ================= Boot =================
applySettings();
Menu.open('press');
requestAnimationFrame(frame);
