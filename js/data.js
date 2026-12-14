'use strict';
// =====================================================================
//  Cinderveil — static game data: items, icons, lore, tutorials, settings
// =====================================================================

// ---------- SVG icons (48x48 viewBox) ----------
const ICON = {
  sword: c => `<path d="M40 8 L16 32" stroke="${c}" stroke-width="5"/><path d="M40 8 l-4 0 l4 4z" fill="${c}"/><path d="M11 27 L21 37" stroke="#b08c4a" stroke-width="3"/><path d="M14 34 L7 41" stroke="#6a5236" stroke-width="3.5"/>`,
  greatsword: c => `<path d="M42 6 L17 31" stroke="${c}" stroke-width="8"/><path d="M9 25 L23 39" stroke="#8f6f3a" stroke-width="3.5"/><path d="M14 34 L6 42" stroke="#5a4630" stroke-width="4"/>`,
  axe: c => `<path d="M10 42 L33 10" stroke="#7a5a36" stroke-width="3.5"/><path d="M27 7 C38 4 46 14 42 24 L34 18 L30 15 Z" fill="${c}"/>`,
  hammer: c => `<path d="M9 43 L29 20" stroke="#5a4630" stroke-width="4"/><rect x="22" y="4" width="22" height="16" transform="rotate(41 33 12)" fill="${c}"/>`,
  shield: c => `<path d="M24 5 L40 10 L38 27 C36 35 30 40 24 43 C18 40 12 35 10 27 L8 10 Z" fill="${c}" stroke="#b08c4a" stroke-width="1.6"/><path d="M24 9 V39 M12 18 H36" stroke="#b08c4a" stroke-width="1" opacity=".6"/>`,
  buckler: c => `<circle cx="24" cy="24" r="17" fill="${c}" stroke="#b08c4a" stroke-width="1.6"/><circle cx="24" cy="24" r="5" fill="#b08c4a"/>`,
  kite: c => `<path d="M24 3 L39 12 L24 45 L9 12 Z" fill="${c}" stroke="#b08c4a" stroke-width="1.6"/><path d="M24 7 V40" stroke="#b08c4a" stroke-width="1" opacity=".6"/>`,
  helm: c => `<path d="M11 32 C10 13 38 13 37 32 L37 39 L11 39 Z" fill="${c}"/><path d="M15 27 H33" stroke="#120e0a" stroke-width="2.5"/><path d="M24 10 V4" stroke="#b08c4a" stroke-width="2.5"/>`,
  chest: c => `<path d="M14 8 L34 8 L42 17 L37 22 L35 41 L13 41 L11 22 L6 17 Z" fill="${c}"/><path d="M18 14 L30 14 L28 26 L20 26 Z" fill="#b08c4a" opacity=".7"/>`,
  arms: c => `<path d="M17 5 H31 V24 L37 30 V42 H17 Z" fill="${c}"/><path d="M17 22 H31" stroke="#b08c4a" stroke-width="2"/>`,
  legs: c => `<path d="M13 5 H35 L33 25 L35 43 H27 L25 24 L23 24 L21 43 H13 L15 25 Z" fill="${c}"/>`,
  talisman: c => `<circle cx="24" cy="26" r="13" fill="none" stroke="${c}" stroke-width="3"/><path d="M24 17 L31 26 L24 35 L17 26 Z" fill="${c}"/><path d="M24 4 V13" stroke="#b08c4a" stroke-width="1.5"/>`,
  flask: c => `<path d="M18 4h12v7l8 11v13a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6V22l8-11z" fill="#4a2410" stroke="#d6b260" stroke-width="1.4"/><path d="M11 26h26v9a5 5 0 0 1-5 5H16a5 5 0 0 1-5-5z" fill="${c}"/>`,
  pot: c => `<path d="M17 9 H31 L29 15 C38 19 40 26 38 32 C36 39 30 42 24 42 C18 42 12 39 10 32 C8 26 10 19 19 15 Z" fill="${c}"/><path d="M19 9 C22 3 27 3 29 9" stroke="#e8892e" stroke-width="2" fill="none"/>`,
  grease: c => `<rect x="12" y="14" width="24" height="28" rx="4" fill="${c}"/><rect x="10" y="8" width="28" height="7" fill="#6a5236"/><path d="M17 24 H31 M17 31 H27" stroke="#6a3a10" stroke-width="2"/>`,
  moss: c => `<circle cx="18" cy="28" r="9" fill="${c}"/><circle cx="30" cy="26" r="10" fill="${c}" opacity=".85"/><circle cx="24" cy="18" r="8" fill="${c}" opacity=".7"/>`,
  shard: c => `<path d="M24 4 L34 22 L24 44 L14 22 Z" fill="${c}"/><path d="M24 4 L28 22 L24 44" fill="#fff2c0" opacity=".45"/>`,
  seed: c => `<ellipse cx="24" cy="25" rx="11" ry="16" fill="${c}"/><path d="M24 12 C20 22 20 30 24 40" stroke="#7a4a18" stroke-width="2" fill="none"/>`,
  note: c => `<path d="M11 8 H35 V40 H11 Z" fill="${c}"/><path d="M15 15 H31 M15 21 H31 M15 27 H27 M15 33 H29" stroke="#6a5236" stroke-width="1.6"/>`,
  // menu tiles
  equip: c => `<path d="M38 6 L14 30" stroke="${c}" stroke-width="4"/><path d="M9 25 L19 35" stroke="${c}" stroke-width="3"/><path d="M28 22 L42 26 L40 36 C38 41 34 43 32 44 C29 43 25 41 24 36 L22 26 Z" fill="${c}" opacity=".7"/>`,
  pouch: c => `<path d="M13 17 H35 L39 41 H9 Z" fill="${c}" opacity=".8"/><path d="M16 17 C16 9 32 9 32 17" stroke="${c}" stroke-width="2.5" fill="none"/><path d="M13 22 H35" stroke="#120e0a" stroke-width="2"/>`,
  status: c => `<circle cx="24" cy="12" r="6" fill="${c}"/><path d="M13 44 L15 24 C17 20 31 20 33 24 L35 44" fill="${c}" opacity=".8"/>`,
  map: c => `<path d="M6 12 L17 8 L31 13 L42 9 V37 L31 41 L17 36 L6 40 Z" fill="none" stroke="${c}" stroke-width="2.5"/><path d="M17 8 V36 M31 13 V41" stroke="${c}" stroke-width="1.6"/><circle cx="24" cy="24" r="2.5" fill="${c}"/>`,
  book: c => `<path d="M8 10 C16 8 21 10 24 13 C27 10 32 8 40 10 V38 C32 36 27 38 24 41 C21 38 16 36 8 38 Z" fill="none" stroke="${c}" stroke-width="2.5"/><path d="M24 13 V41" stroke="${c}" stroke-width="2"/>`,
  keys: c => `<rect x="5" y="14" width="38" height="22" rx="3" fill="none" stroke="${c}" stroke-width="2.5"/><path d="M11 21 h4 M19 21 h4 M27 21 h4 M35 21 h2 M14 29 H34" stroke="${c}" stroke-width="2.5"/>`,
  gear: c => `<circle cx="24" cy="24" r="12" fill="none" stroke="${c}" stroke-width="6" stroke-dasharray="4.4 3.4"/><circle cx="24" cy="24" r="6" fill="none" stroke="${c}" stroke-width="2.5"/>`,
  none: c => `<path d="M14 14 L34 34 M34 14 L14 34" stroke="${c}" stroke-width="3"/>`,
};
function icon(name, tint = '#d6b260', size = 40){
  return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke-linecap="square">${(ICON[name] || ICON.none)(tint)}</svg>`;
}

// ---------- items ----------
// cat: weapon | shield | armor | talisman | tool | key
const ITEMS = {
  // weapons
  longsword: { cat: 'weapon', name: 'Ashen Longsword', icon: 'sword', tint: '#cfcac0', dmg: 44, spd: 1, range: 0, st: 1, poise: 1, weight: 3.5,
    model: { kind: 'sword', len: 1.05 }, desc: 'A plain longsword blackened by road dust. Balanced, honest, and quick enough to answer most blows.' },
  hatchet: { cat: 'weapon', name: 'Husk Hatchet', icon: 'axe', tint: '#a49684', dmg: 38, spd: 1.2, range: -0.35, st: 0.8, poise: 0.9, weight: 2.5,
    model: { kind: 'axe' }, desc: 'A woodcutter’s hatchet carried north by a pilgrim who forgot the trees. Short, light and fast.' },
  greatsword: { cat: 'weapon', name: 'Ashbound Greatsword', icon: 'greatsword', tint: '#9a968c', dmg: 72, spd: 0.78, range: 0.55, st: 1.35, poise: 1.7, weight: 9,
    model: { kind: 'sword', len: 1.45, wide: true }, desc: 'Blade of the captain who held the stair. Each swing is slow, but it breaks the guard of anything that stands.' },
  hammer: { cat: 'weapon', name: 'Warden’s Cinderhammer', icon: 'hammer', tint: '#d8c9a0', dmg: 90, spd: 0.7, range: 0.6, st: 1.5, poise: 2.1, weight: 12, fire: 12,
    model: { kind: 'hammer', len: 1.3, head: 0.6 }, desc: 'The hammer Vaelith carried at the Cinder Gate. Cinders still smoulder in its head, and every blow carries a little of their heat.' },
  // shields
  heater: { cat: 'shield', name: 'Weathered Heater Shield', icon: 'shield', tint: '#5a4a32', guard: 0.72, stab: 1, weight: 3,
    model: { w: 0.5, h: 0.62, col: 0x3a3226 }, desc: 'A wooden shield banded with iron. Its paint wore away somewhere on the road.' },
  buckler: { cat: 'shield', name: 'Gloam Buckler', icon: 'buckler', tint: '#3d3a40', guard: 0.55, stab: 0.75, weight: 1.5,
    model: { round: true, r: 0.27, col: 0x2a2a30 }, desc: 'A small round shield found among gloamhound bones. Light enough to forget you carry it.' },
  kite: { cat: 'shield', name: 'Ashbound Kite Shield', icon: 'kite', tint: '#4a1c16', guard: 0.9, stab: 1.45, weight: 5.5,
    model: { w: 0.55, h: 0.9, col: 0x3a1612 }, desc: 'A tall shield bearing the cracked crown of the Ashbound. Few blows reach past it.' },
  // armor
  wand_head: { cat: 'armor', slot: 'head', set: 'wand', name: 'Wanderer’s Helm', icon: 'helm', tint: '#8b8e93', abs: 0.04, poise: 3, weight: 2.5, col: 0x8b8e93, desc: 'A dented helm with a short crest. It has seen many roads and kept its owner’s head on every one.' },
  wand_chest: { cat: 'armor', slot: 'chest', set: 'wand', name: 'Wanderer’s Hauberk', icon: 'chest', tint: '#8b8e93', abs: 0.08, poise: 8, weight: 6, col: 0x8b8e93, cloth: 0x2c3442, desc: 'Mail over a blue-grey tabard. Common armor for those who travel alone.' },
  wand_arms: { cat: 'armor', slot: 'arms', set: 'wand', name: 'Wanderer’s Gauntlets', icon: 'arms', tint: '#8b8e93', abs: 0.03, poise: 2, weight: 2, col: 0x8b8e93, desc: 'Leather gauntlets with riveted cuffs.' },
  wand_legs: { cat: 'armor', slot: 'legs', set: 'wand', name: 'Wanderer’s Greaves', icon: 'legs', tint: '#8b8e93', abs: 0.04, poise: 3, weight: 3, col: 0x8b8e93, desc: 'Plain greaves. The left one has been mended twice.' },
  husk_head: { cat: 'armor', slot: 'head', set: 'husk', name: 'Pilgrim’s Hood', icon: 'helm', tint: '#5e4d3c', abs: 0.02, poise: 1, weight: 0.8, col: 0x5e4d3c, desc: 'A hood worn by the pilgrims of the old road, before they became husks.' },
  husk_chest: { cat: 'armor', slot: 'chest', set: 'husk', name: 'Pilgrim’s Robe', icon: 'chest', tint: '#5e4d3c', abs: 0.04, poise: 3, weight: 2, col: 0x5e4d3c, cloth: 0x3a2c21, desc: 'Coarse robes, light and quiet. They offer little protection but let you roll like a leaf.' },
  husk_arms: { cat: 'armor', slot: 'arms', set: 'husk', name: 'Pilgrim’s Wraps', icon: 'arms', tint: '#5e4d3c', abs: 0.015, poise: 0, weight: 0.6, col: 0x5e4d3c, desc: 'Cloth wrapped around the forearms to keep off the ash.' },
  husk_legs: { cat: 'armor', slot: 'legs', set: 'husk', name: 'Pilgrim’s Leggings', icon: 'legs', tint: '#5e4d3c', abs: 0.02, poise: 1, weight: 1, col: 0x5e4d3c, desc: 'Worn leggings stiff with road dust.' },
  ash_head: { cat: 'armor', slot: 'head', set: 'ash', name: 'Ashbound Helm', icon: 'helm', tint: '#3b3e44', abs: 0.07, poise: 8, weight: 5, col: 0x3b3e44, desc: 'The closed helm of the Ashbound. Its visor slit glows faintly in the dark.' },
  ash_chest: { cat: 'armor', slot: 'chest', set: 'ash', name: 'Ashbound Plate', icon: 'chest', tint: '#3b3e44', abs: 0.13, poise: 22, weight: 12, col: 0x3b3e44, cloth: 0x5a1c16, desc: 'Heavy plate over a red surcoat. The Ashbound swore oaths in this armor and kept them past death.' },
  ash_arms: { cat: 'armor', slot: 'arms', set: 'ash', name: 'Ashbound Gauntlets', icon: 'arms', tint: '#3b3e44', abs: 0.05, poise: 6, weight: 4, col: 0x3b3e44, desc: 'Plated gauntlets scorched black at the knuckles.' },
  ash_legs: { cat: 'armor', slot: 'legs', set: 'ash', name: 'Ashbound Greaves', icon: 'legs', tint: '#3b3e44', abs: 0.07, poise: 9, weight: 6.5, col: 0x3b3e44, desc: 'Plated greaves made to hold a line that no longer exists.' },
  // talismans
  locket: { cat: 'talisman', name: 'Ember Locket', icon: 'talisman', tint: '#e8892e', weight: 0.6, effect: 'Raises maximum HP by 10%', desc: 'A locket holding a single cinder. It keeps its bearer a little warmer, and a little harder to kill.' },
  charm: { cat: 'talisman', name: 'Gloam Charm', icon: 'talisman', tint: '#8f8ab8', weight: 0.5, effect: 'Stamina recovers 25% faster', desc: 'A charm of braided hound hair. The gloamhounds never tire; neither, quite, will you.' },
  seal: { cat: 'talisman', name: 'Warden’s Seal', icon: 'talisman', tint: '#f0d080', weight: 0.8, effect: 'Raises attack power by 12%', desc: 'The seal of office of the Cinder Gate’s warden. It grants the strength to keep a post that cannot be kept.' },
  heart: { cat: 'talisman', name: 'Kindled Heart', icon: 'talisman', tint: '#d9483a', weight: 0.7, effect: 'Cinder Flask restores 30% more HP', desc: 'A heart-shaped stone that beats when held near a flame.' },
  // tools
  flask: { cat: 'tool', name: 'Cinder Flask', icon: 'flask', tint: '#e8892e', effect: 'Restores HP', desc: 'A flask of banked cinders. Drink to restore health. It refills whenever you rest at a lantern.' },
  pot: { cat: 'tool', name: 'Ashen Pot', icon: 'pot', tint: '#9a7a5a', effect: 'Thrown; bursts into flame', desc: 'A clay pot packed with smouldering ash. Throw it and it bursts into flame where it lands, burning anything nearby.' },
  grease: { cat: 'tool', name: 'Ember Grease', icon: 'grease', tint: '#c98a3a', effect: 'Coats armament in fire for 40s', desc: 'Tallow rendered with ember dust. Rubbed on a blade, it catches and burns for a while.' },
  moss: { cat: 'tool', name: 'Gilded Moss', icon: 'moss', tint: '#c9b048', effect: 'Restores 120 HP', desc: 'Moss that grows on old lantern posts. Chewed slowly, it restores a little health.' },
  shard: { cat: 'tool', name: 'Husk Ember Shard', icon: 'shard', tint: '#ff9a3c', effect: 'Grants 250 embers', desc: 'A splinter of ember left behind in a fallen husk. Crush it to take the embers inside.' },
  // key items
  seed: { cat: 'key', name: 'Cinder Seed', icon: 'seed', tint: '#f0c060', desc: 'A seed that sleeps in the ash. Offer it at a lantern to give the Cinder Flask one more use.' },
  note_road: { cat: 'key', name: 'Note: The Old Road', icon: 'note', tint: '#d9c9a3', read: true, desc: 'A folded note left at the first lantern.',
    text: ['To whoever walks the old road after me:', 'The husks were pilgrims once. They still walk north, though they no longer remember why. Do not pity them, and do not let them surround you.', 'Rest at the lanterns. The cinders inside keep what you are.'] },
  note_ruins: { cat: 'key', name: 'Note: The Ashbound', icon: 'note', tint: '#d9c9a3', read: true, desc: 'A page torn from a soldier’s log.',
    text: ['The Ashbound swore to hold these halls until the Crown was mended.', 'The Crown did not mend. They hold the halls still.', 'Their captain stands among the broken pillars. His blade is heavier than any oath. Watch for the long thrust; he lunges further than you think.'] },
  note_warden: { cat: 'key', name: 'Note: The Warden', icon: 'note', tint: '#d9c9a3', read: true, desc: 'A note weighted down with a stone before the gate.',
    text: ['Vaelith was the last to tend the Cinder Gate. When the Crown broke she would not leave her post, and the cinders took her instead of sleep.', 'Her hammer falls slow. Wait for it before you roll.', 'When her eyes burn orange, she will call the blaze down around her. Step away from her when she raises both arms.'] },
  note_crown: { cat: 'key', name: 'Note: The Broken Crown', icon: 'note', tint: '#d9c9a3', read: true, desc: 'Found on the Warden’s body.',
    text: ['Beyond the gate the road climbs toward the Broken Crown.', 'No one who passed has written back. Perhaps there is no one left to write to.', 'If you read this, the gate is yours. Walk on.'] },
};
const CAT_LABEL = { weapon: 'Armament', shield: 'Shield', armor: 'Armor', talisman: 'Talisman', tool: 'Tool', key: 'Key Item' };
const SLOT_LABEL = { rh: 'Right Armament', lh: 'Left Armament', head: 'Head', chest: 'Chest', arms: 'Arms', legs: 'Legs', tal0: 'Talisman', tal1: 'Talisman', q0: 'Quick Item', q1: 'Quick Item', q2: 'Quick Item', q3: 'Quick Item', q4: 'Quick Item' };
const SLOT_ICON = { rh: 'sword', lh: 'shield', head: 'helm', chest: 'chest', arms: 'arms', legs: 'legs', tal0: 'talisman', tal1: 'talisman', q0: 'flask', q1: 'flask', q2: 'flask', q3: 'flask', q4: 'flask' };

// ---------- tutorials (journal) ----------
const TUTORIALS = [
  ['Stamina', ['Attacking, rolling, sprinting and guarding all draw on stamina, the green bar beneath your health.', 'It refills when you stop. With none left you cannot attack or roll, so leave yourself a little.']],
  ['Rolling', ['Press Space to roll. For a moment during the roll, attacks pass straight through you.', 'Heavier equipment makes the roll slower and that moment shorter. Check your equip load on the Status screen.']],
  ['Guarding', ['Hold right-click or L to raise your guard. A shield blocks far more damage than a bare weapon.', 'Each blocked blow costs stamina. Run out and your guard breaks, leaving you open.']],
  ['Lock-on', ['Press Q or middle-click to lock on to the foe in front of you. You keep facing it while you move and strafe.', 'Press again to release.']],
  ['Lanterns', ['Rest at a lantern to restore your health and flasks. Resting also returns fallen foes to the Reach.', 'From a lantern you can level up, travel to other kindled lanterns, and strengthen your Cinder Flask.']],
  ['Embers', ['Felling foes earns embers. Spend them at a lantern to raise your attributes.', 'If you fall, your embers stay where you died. Return and reclaim them. Die again first, and they are gone.']],
  ['Equip load', ['Everything you equip has weight. Under 30% of your capacity you roll lightly; over 70% your roll turns heavy; over 100% you cannot roll at all.', 'Endurance raises your capacity.']],
  ['Quick items', ['Press R to use the quick item shown at the bottom left, and C to cycle through your quick items.', 'Register tools to your quick items from the Equipment or Inventory menu.']],
  ['Poise', ['Armor grants poise. With enough of it, lighter blows no longer stagger you, so you can finish a swing while being hit.']],
];

// ---------- settings ----------
const SET_KEY = 'cinderveil.settings.v1';
const SAVE_KEY = 'cinderveil.save.v1';
const SET_DEF = { foeDmg: 0, lockSwitch: true, dmgNums: true, enemyBars: true, hud: true, sens: 5, invX: false, invY: false, camDist: 1, fov: 60, bright: 5, shadows: 2, vMaster: 7, vMusic: 6, vSfx: 8, vAmb: 5 };
const SETTINGS = {
  Game: [
    { k: 'foeDmg', label: 'Foe damage', ch: ['Normal', 'Reduced'], desc: 'Reduced lowers all damage you take by a third.' },
    { k: 'lockSwitch', label: 'Auto-target on kill', ch: ['Off', 'On'], bool: true, desc: 'When a locked-on foe falls, lock on to the next one nearby.' },
    { k: 'dmgNums', label: 'Damage numbers', ch: ['Off', 'On'], bool: true, desc: 'Show the damage you deal next to a foe’s health bar.' },
    { k: 'enemyBars', label: 'Foe health bars', ch: ['Off', 'On'], bool: true, desc: 'Show health bars above foes you have struck or locked on to.' },
    { k: 'hud', label: 'HUD', ch: ['Off', 'On'], bool: true, desc: 'Show health, stamina, quick items and embers on screen.' },
  ],
  Camera: [
    { k: 'sens', label: 'Camera speed', min: 1, max: 10, step: 1, desc: 'How quickly the camera turns with the mouse or touch.' },
    { k: 'invX', label: 'Invert horizontal', ch: ['Off', 'On'], bool: true, desc: 'Reverse left and right camera movement.' },
    { k: 'invY', label: 'Invert vertical', ch: ['Off', 'On'], bool: true, desc: 'Reverse up and down camera movement.' },
    { k: 'camDist', label: 'Camera distance', ch: ['Near', 'Standard', 'Far'], desc: 'How far the camera sits behind you.' },
    { k: 'fov', label: 'Field of view', min: 50, max: 80, step: 5, desc: 'The width of your view, in degrees.' },
  ],
  Display: [
    { k: 'bright', label: 'Brightness', min: 1, max: 10, step: 1, desc: 'Overall screen brightness.' },
    { k: 'shadows', label: 'Shadow quality', ch: ['Off', 'Low', 'High'], desc: 'Lower settings run faster on modest hardware.' },
  ],
  Sound: [
    { k: 'vMaster', label: 'Master volume', min: 0, max: 10, step: 1, desc: 'Volume of all sound.' },
    { k: 'vMusic', label: 'Music', min: 0, max: 10, step: 1, desc: 'Volume of the boss music.' },
    { k: 'vSfx', label: 'Sound effects', min: 0, max: 10, step: 1, desc: 'Volume of combat and menu sounds.' },
    { k: 'vAmb', label: 'Ambience', min: 0, max: 10, step: 1, desc: 'Volume of the wind.' },
  ],
};

// ---------- loading-screen tips ----------
const TIPS = ['longsword', 'greatsword', 'hammer', 'kite', 'ash_chest', 'locket', 'charm', 'heart', 'pot', 'grease', 'seed', 'flask', 'buckler', 'husk_chest'];
