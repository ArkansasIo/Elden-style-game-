'use strict';
// =====================================================================
//  Cinderveil — story campaign (12 acts, 50 chapters) and ember-spirit companions
// =====================================================================
const lit = i => SHRINES[i] && SHRINES[i].lit;
const been = id => regions.has(id);
const fell = t => felled.has(t);
const killed = (t, n) => (slain[t] || 0) >= n;
const maxUpg = () => Object.values(upg).reduce((m, v) => Math.max(m, v), 0);
const ACTS = [
  ['I', 'The Unkindled', 'You wake on the old road with a cold lantern in your hand and no memory of the walk that brought you here. North, the sky is the colour of a dying coal.'],
  ['II', 'The Ashbound', 'The ruins ahead still have a garrison. Its oath outlived its purpose, and its captain outlived his name.'],
  ['III', 'Beneath the Reach', 'Under the Hollow Reach lie the Unlit, who were buried without a lantern. Something down there is still counting them.'],
  ['IV', 'The Cinder Gate', 'The only road north runs through a gate that will not open while its warden stands.'],
  ['V', 'Mirewater Fen', 'West of the Reach the land sinks into black water and green rot. The fen folk still live on their stilts, after a fashion.'],
  ['VI', 'The Drowned', 'A knight walks the bottom of the fen, and beneath the stilt village something vast is breeding.'],
  ['VII', 'Frostmantle', 'East, the road climbs into the mountains, where the cold is old and the wolves are older.'],
  ['VIII', 'The White Vigil', 'The Vigil kept watch on the passes for a thousand years. Its last commander is still on the wall.'],
  ['IX', 'Orl, the Hollow City', 'South lies the capital that sent the pilgrims north. Its people stayed home, and kept going about their business long after they forgot how to stop.'],
  ['X', 'The Hollow Heir', 'Orl has a prince who would not be crowned, and a gaol full of prisoners who were never released.'],
  ['XI', 'The Crownlands', 'Beyond the Cinder Gate the land is cracked and burning where the Crown came down. Its household still guards the pieces.'],
  ['XII', 'The Shattered Crown', 'At the end of the road stands the one who held the Crown together. She is still holding the pieces.'],
];
// [act, title, objective, condition]
const CHAPTERS = [
  [0, 'A Cold Lantern', 'Kindle the Lantern of the Old Road', () => lit(0)],
  [0, 'The Road North', 'Walk the Road of Fallen Pillars', () => been('road')],
  [0, 'Among the Pillars', 'Kindle the Lantern of the Fallen Pillars', () => lit(1)],
  [0, 'Hollow Pilgrims', 'Fell 5 Husks', () => killed('husk', 5)],
  [1, 'The Ruined Garrison', 'Enter the Ashbound Ruins', () => been('ruins')],
  [1, 'An Oath Outlived', 'Fell the Ashbound Captain', () => fell('elite')],
  [1, 'Embers to Strength', 'Reach level 6', () => pLevel() >= 6],
  [2, 'The Stair Down', 'Find the Catacombs of the Unlit', () => been('catacomb')],
  [2, 'Honour Guard', 'Fell a Crypt Knight', () => fell('cryptknight')],
  [2, 'The Counter of Bones', 'Fell Ossric, Lord of the Ossuary', () => fell('ossric')],
  [3, 'Before the Gate', 'Kindle the Lantern before the Gate', () => lit(2)],
  [3, 'A Warmer Flask', 'Strengthen your Cinder Flask', () => P.maxFlasks >= 5],
  [3, 'The Warden Falls', 'Fell Vaelith, Warden of the Cinder Gate', () => fell('boss')],
  [4, 'Into the Mire', 'Enter Mirewater Fen', () => been('fen')],
  [4, 'Life on Stilts', 'Kindle the Lantern of the Stilt Village', () => lit(4)],
  [4, 'The Witch’s Bargain', 'Fell a Fen Witch', () => fell('fenwitch')],
  [4, 'Bells Under Water', 'Reach the Drowned Chapel', () => been('chapel')],
  [5, 'The Drowned Knight', 'Fell Morrow, the Drowned Knight', () => fell('morrow')],
  [5, 'What the Fen Drains Into', 'Enter the Sunken Cistern', () => been('cistern')],
  [5, 'The Silt Mother', 'Fell Gorrow, the Silt Mother', () => fell('gorrow')],
  [6, 'The Climb', 'Enter Frostmantle Heights', () => been('heights')],
  [6, 'Rime Pass', 'Kindle the Lantern of the Rime Pass', () => lit(6)],
  [6, 'Hoarfrost', 'Fell a Hoarfrost Templar', () => fell('templar')],
  [6, 'Tempered Steel', 'Reinforce an armament to +3', () => maxUpg() >= 3],
  [7, 'The Wall Across the Pass', 'Reach the White Vigil', () => been('vigil')],
  [7, 'The Last Commander', 'Fell Ysolde of the White Vigil', () => fell('ysolde')],
  [7, 'The Walking Ice', 'Enter Hollowfrost Grotto', () => been('grotto')],
  [7, 'The Uncut Block', 'Fell Kaldrith, the Rime Colossus', () => fell('kaldrith')],
  [8, 'The Broken Arch', 'Enter Orl, the Hollow City', () => been('city')],
  [8, 'Market of Ash', 'Kindle the Lantern of the Market of Ash', () => lit(10)],
  [8, 'A Dance Without Music', 'Fell a Hollow Courtier', () => fell('courtier')],
  [8, 'Gilded Guard', 'Fell a Gilded Sentinel', () => fell('gilded')],
  [9, 'The Palace Steps', 'Reach the Palace of the Hollow Heir', () => been('palace')],
  [9, 'Swallowed Keys', 'Enter the Gaol of Orl', () => been('gaol')],
  [9, 'Keeper of Chains', 'Fell Vesk, Keeper of Chains', () => fell('vesk')],
  [9, 'The Prince Who Would Not Be Crowned', 'Fell Cassien, the Hollow Heir', () => fell('cassien')],
  [10, 'Through the Gate', 'Enter the Ashfields of the Crown', () => been('crown')],
  [10, 'In the Crown’s Shadow', 'Kindle the Lantern of the Crown’s Shadow', () => lit(12)],
  [10, 'Knights of the Household', 'Fell 3 Crownguard Knights', () => killed('crownguard', 3)],
  [10, 'Censer-bearers', 'Fell an Emberwraith', () => fell('wraith')],
  [10, 'The Burning Fields', 'Kindle the Lantern of the Ashfields', () => lit(13)],
  [10, 'The Seneschal', 'Fell Thane Orvek, Crown-Seneschal', () => fell('orvek')],
  [11, 'Ready for the End', 'Reach level 30', () => pLevel() >= 30],
  [11, 'Edge of the Dais', 'Kindle the Lantern of the Shattered Dais', () => lit(14)],
  [11, 'Her Words', 'Read all three notes of the Crownlands', () => ['note_crown1', 'note_crown2', 'note_crown3'].every(n => notes.includes(n))],
  [11, 'Crown-tempered', 'Reinforce an armament to +6', () => maxUpg() >= 6],
  [11, 'Every Light Kindled', 'Kindle 15 lanterns', () => SHRINES.filter(s => s.lit).length >= 15],
  [11, 'The Shattered Crown', 'Fell Aurenne, the Shattered Crown', () => fell('aurenne')],
  [11, 'Lords of the Deep', 'Fell all four Dungeon Lords', () => ['ossric', 'gorrow', 'kaldrith', 'vesk'].every(fell)],
  [11, 'The Road Home', 'Rest once more at the Lantern of the Old Road', () => fell('aurenne') && P.lastShrine === 0 && P.state === 'rest'],
].map(([act, title, goal, cond], i) => ({ n: i + 1, act, title, goal, cond, reward: 120 + act * 180 + i * 20 }));
const EPILOGUE = ['The lantern burns steady. North, for the first time in a long time, the sky is only the sky.', 'The Crown is broken. It will stay broken. You find that you do not mind.'];

let storyCh = 0, storyT = 0;
const curChapter = () => CHAPTERS[storyCh] || null;
function updateStory(dt){
  storyT -= dt; if (storyT > 0) return; storyT = 1;
  const c = curChapter(); if (!c || !P.alive) return;
  let ok = false; try { ok = c.cond(); } catch (e) { ok = false; }
  if (!ok) return;
  storyCh++;
  gainEmbers(c.reward); sfx.victory && sfx.rest();
  const next = curChapter();
  if (!next) { showBig('CAMPAIGN COMPLETE', 'gold', 'The road north is ended.', 6); setTimeout(() => { if (mode === 'play') openMenu('read', { title: 'Epilogue', text: EPILOGUE }); }, 4000); }
  else if (next.act !== c.act) showBig('ACT ' + ACTS[next.act][0] + ' · ' + ACTS[next.act][1].toUpperCase(), 'gold', 'Chapter ' + c.n + ' complete: ' + c.title, 4.5);
  else showToast(`Chapter ${c.n} complete: ${c.title}  ·  +${c.reward} embers`, 3);
  storyT = 2.5; writeSave();
}

// =====================================================================
//  Ember spirits: offline companions (a party of up to four)
// =====================================================================
const SPIRIT_TIME = 240;
const party = [];
class Ally {
  constructor(def){
    this.def = def; this.rig = buildRig(def.look); this.mesh = this.rig.root; scene.add(this.mesh);
    this.rig.root.traverse(m => { if (m.isMesh && m.material && m.material.color){ m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.82; m.material.emissive && m.material.emissive.setHex(0x1a3050); } });
    this.pos = P.pos.clone(); this.pos.x += rr(-2, 2); this.pos.z += rr(-2, 2); this.yaw = P.yaw; this.t = 0; this.atkT = -1; this.cd = rr(0.3, 1); this.walkPh = 0; this.moveAmt = 0;
    this.life = SPIRIT_TIME; this.target = null; this.radius = 0.45;
    burst(new V3(this.pos.x, H(this.pos.x, this.pos.z) + 1, this.pos.z), 40, 3, [0.6, 0.8, 1], 1.2, -1, 1);
  }
  remove(){ scene.remove(this.mesh); burst(new V3(this.pos.x, this.pos.y + 1, this.pos.z), 30, 2, [0.6, 0.8, 1], 1, -1, 1); }
  findTarget(){
    let best = null, bd = this.def.ranged ? 20 : 16;
    for (const e of enemies){
      if (e.dead || e.state === 'dormant' || !e.mesh.visible) continue;
      if (!e.engaged && e.pos.distanceTo(P.pos) > 12) continue;
      const d = e.pos.distanceTo(this.pos); if (d < bd){ bd = d; best = e; }
    }
    return best;
  }
  update(dt){
    this.life -= dt; this.t += dt; this.cd -= dt;
    if (this.target && (this.target.dead || this.target.state === 'dormant')) this.target = null;
    if (!this.target || rnd() < dt * 0.5) this.target = this.findTarget() || this.target;
    const tg = this.target; let spd = 0, mYaw = this.yaw;
    const T = basePose();
    if (this.atkT >= 0){
      this.atkT += dt;
      const ph = this.atkT < 0.4 ? 0 : this.atkT < 0.55 ? 1 : 2;
      attackPose(T, this.def.ranged ? 'throw' : this.def.id === 'iselde' ? 'thrust' : 'slashR', ph, clamp(ph === 0 ? this.atkT / 0.4 : ph === 1 ? (this.atkT - 0.4) / 0.15 : (this.atkT - 0.55) / 0.5, 0, 1), false);
      if (ph >= 1 && !this.hit && tg){
        this.hit = true;
        const dmg = P.stats.atkPower * this.def.power;
        if (this.def.ranged){
          const a = new V3(this.pos.x, this.pos.y + 1.6, this.pos.z), b = new V3(tg.pos.x, tg.pos.y + 1.2, tg.pos.z);
          for (let i = 0; i <= 12; i++){ const p = a.clone().lerp(b, i / 12); spawnP(p.x, p.y, p.z, rr(-.3, .3), rr(0, .6), rr(-.3, .3), 0.5, C_FIRE, -0.5); }
          tg.takeHit(dmg, 20, false, 'fire', 12 * regionMul()); sfx.fire();
        } else if (tg.pos.distanceTo(this.pos) < this.def.range + tg.radius){ tg.takeHit(dmg, 30, false, null, 0); sfx.hit(); }
      }
      if (this.atkT > 1.05){ this.atkT = -1; this.cd = this.def.cd * rr(0.8, 1.3); }
    } else if (tg){
      const d = tg.pos.distanceTo(this.pos), toYaw = Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
      this.yaw = turnTo(this.yaw, toYaw, 8 * dt);
      const want = this.def.ranged ? 9 : this.def.range + tg.radius - 0.4;
      if (d > want){ spd = this.def.speed; mYaw = toYaw; }
      else if (this.def.ranged && d < 5){ spd = this.def.speed * 0.7; mYaw = toYaw + Math.PI; }
      else if (this.cd <= 0){ this.atkT = 0; this.hit = false; }
    } else {
      const d = Math.hypot(P.pos.x - this.pos.x, P.pos.z - this.pos.z);
      if (d > 30){ this.pos.set(P.pos.x - Math.sin(P.yaw) * 2, 0, P.pos.z - Math.cos(P.yaw) * 2); }
      else if (d > 4){ mYaw = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z); spd = d > 9 ? this.def.speed * 1.5 : this.def.speed; this.yaw = turnTo(this.yaw, mYaw, 8 * dt); }
    }
    const ox = this.pos.x, oz = this.pos.z;
    if (spd > 0){ this.pos.x += Math.sin(mYaw) * spd * dt; this.pos.z += Math.cos(mYaw) * spd * dt; }
    collide(this.pos, this.radius, false); keepWalkable(this.pos, ox, oz);
    if (fightA){ const A = fightA, ax = this.pos.x - A.x, az = this.pos.z - A.z, ad = Math.hypot(ax, az); if (Math.hypot(P.pos.x - A.x, P.pos.z - A.z) < A.R && ad > A.R - 1.5){ this.pos.x = A.x + ax / ad * (A.R - 1.5); this.pos.z = A.z + az / ad * (A.R - 1.5); } }
    this.pos.y = H(this.pos.x, this.pos.z);
    this.moveAmt = lerp(this.moveAmt, spd > 0.1 ? 1 : 0, 1 - Math.exp(-dt * 10)); this.walkPh += dt * spd * 2.3;
    if (this.atkT < 0) walkPose(T, this.walkPh, this.moveAmt, spd > 5);
    applyRig(this.rig, T, this.atkT >= 0 ? 1 - Math.exp(-dt * 18) : 1 - Math.exp(-dt * 12));
    this.mesh.position.copy(this.pos); this.mesh.rotation.y = this.yaw;
    if (rnd() < 0.3) spawnP(this.pos.x + rr(-.3, .3), this.pos.y + rr(0.3, 1.8), this.pos.z + rr(-.3, .3), 0, rr(0.3, 0.8), 0, 0.8, [0.55, 0.75, 1], -0.3);
  }
}
function summonSpirits(ids){
  dismissSpirits(true);
  ids.slice(0, 3).forEach(id => { const d = ALLIES.find(a => a.id === id); if (d) party.push(new Ally(d)); });
  if (party.length){ sfx.rest(); showToast(party.length === 1 ? party[0].def.name + ' answers your call' : 'Your party of ' + (party.length + 1) + ' is ready', 2.2); }
}
function dismissSpirits(silent){ while (party.length) party.pop().remove(); if (!silent) showToast('The spirits fade', 1.4); }
function updateParty(dt){
  for (let i = party.length - 1; i >= 0; i--){
    const a = party[i]; a.update(dt);
    if (a.life <= 0){ a.remove(); party.splice(i, 1); showToast(a.def.name + ' fades', 1.4); }
  }
}

// =====================================================================
//  Side quests, given by the merchants and claimed back from them
// =====================================================================
const SIDEQUESTS = [
  { id: 'sq_husks', giver: 'hesk', title: 'Husk Cleanup', text: 'The husks keep wandering into my stock. Thin them out and I will make it worth your while.', goal: 'Fell 15 Husks', prog: () => [slain.husk || 0, 15], reward: { embers: 800, items: [['forge1', 3]] } },
  { id: 'sq_bones', giver: 'hesk', title: 'Bones for Hesk', text: 'There is a stair under the Reach. Bring back word that its bones have been put to rest, ten of them at least.', goal: 'Fell 10 Bonewalkers', prog: () => [slain.bonewalker || 0, 10], reward: { embers: 1200, items: [['shard', 3]] } },
  { id: 'sq_wyrm', giver: 'hesk', title: 'Wyrm Rumours', text: 'Travellers swear there is a dragon above the White Vigil. If it is true, someone ought to do something. Someone like you.', goal: 'Fell Ysgarath, the Ashen Wyrm', prog: () => [felled.has('wyrm') ? 1 : 0, 1], reward: { embers: 5000, items: [['crown_ember', 1], ['forge3', 3]] } },
  { id: 'sq_leech', giver: 'maud', title: 'Leech Season', text: 'The leeches are coming up out of the cistern and into the nets. Eight of them, and I will owe you.', goal: 'Fell 8 Silt Leeches', prog: () => [slain.siltleech || 0, 8], reward: { embers: 1500, items: [['forge2', 2]] } },
  { id: 'sq_witch', giver: 'maud', title: 'The Witches’ Due', text: 'Three witches took my sister’s boat and my sister. I want the boat back. I am not so sure about my sister.', goal: 'Fell 3 Fen Witches', prog: () => [slain.fenwitch || 0, 3], reward: { embers: 2000, items: [['rot_pot', 5], ['salve', 3]] } },
  { id: 'sq_wolves', giver: 'maud', title: 'Cold Comfort', text: 'I trade furs from the heights, when the wolves let anyone take them. Six pelts would see the village through the cold.', goal: 'Fell 6 Rimewolves', prog: () => [slain.rimewolf || 0, 6], reward: { embers: 2500, items: [['draught', 4]] } },
  { id: 'sq_debts', giver: 'orsolo', title: 'Debts of Orl', text: 'The courtiers owe me money. They have owed it for three hundred years. Collect, by whatever means.', goal: 'Fell 6 Hollow Courtiers', prog: () => [slain.courtier || 0, 6], reward: { embers: 4000, items: [['gold_resin', 4], ['forge3', 1]] } },
  { id: 'sq_gaol', giver: 'orsolo', title: 'Gaol Break', text: 'My partner is in the lowest cell of the Gaol. Was. Is. It is hard to say, in Orl. The keeper has the key in his belly.', goal: 'Fell Vesk, Keeper of Chains', prog: () => [felled.has('vesk') ? 1 : 0, 1], reward: { embers: 6000, items: [['coin', 1]] } },
];
let quests = {}; // id -> 'active' | 'ready' | 'done'
const questProg = q => { const [a, b] = q.prog(); return [Math.min(a, b), b]; };
function acceptQuest(id){ if (quests[id]) return; quests[id] = 'active'; const q = SIDEQUESTS.find(x => x.id === id); showToast('Quest accepted: ' + q.title, 2.2); sfx.pickup(); writeSave(); }
function claimQuest(id){
  const q = SIDEQUESTS.find(x => x.id === id); if (quests[id] !== 'ready') return;
  quests[id] = 'done'; gainEmbers(q.reward.embers); q.reward.items.forEach(([it, n]) => obtain(it, n)); sfx.rest(); showToast('Quest complete: ' + q.title, 2.4); writeSave();
}
let questT = 0;
function updateQuests(dt){
  questT -= dt; if (questT > 0) return; questT = 1.2;
  for (const q of SIDEQUESTS){
    if (quests[q.id] !== 'active') continue;
    const [a, b] = questProg(q);
    if (a >= b){ quests[q.id] = 'ready'; const m = MERCHANTS.find(x => x.id === q.giver); showToast(`${q.title}: return to ${m.name}`, 2.8); }
  }
}
