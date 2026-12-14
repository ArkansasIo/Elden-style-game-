'use strict';
// =====================================================================
//  Cinderveil — procedural soundtrack: 30 original tracks synthesised live
//  with the Web Audio API. A lookahead sequencer schedules drones, pads,
//  arpeggios, melodies, bells, choirs, string ostinati and drums from a
//  per-track recipe; tracks crossfade as you move between places and fights.
// =====================================================================
const SCALES = {
  aeolian: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11],
  lydian: [0, 2, 4, 6, 7, 9, 11], ionian: [0, 2, 4, 5, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], locrian: [0, 1, 3, 5, 6, 8, 10],
};
// root: MIDI note of the tonic · L: layers with a level 0–1 · prog: chord roots as scale degrees, one per bar
const TRACKS = [
  { id: 'title', name: 'Cinderveil', mood: 'Main theme', root: 50, scale: 'aeolian', bpm: 64, prog: [0, 5, 2, 6], L: { drone: 0.7, pad: 0.8, choir: 0.6, melody: 0.7, bell: 0.4 } },
  { id: 'create', name: 'The Unkindled', mood: 'Character creation', root: 55, scale: 'dorian', bpm: 70, prog: [0, 3, 0, 4], L: { pad: 0.7, arp: 0.5, bell: 0.5, melody: 0.4 } },
  { id: 'reach', name: 'The Hollow Reach', mood: 'Open world', root: 52, scale: 'aeolian', bpm: 72, prog: [0, 3, 5, 4], L: { drone: 0.5, pad: 0.6, arp: 0.35, melody: 0.45 } },
  { id: 'town', name: 'Emberhold', mood: 'Town', root: 57, scale: 'lydian', bpm: 84, prog: [0, 4, 1, 4], L: { pad: 0.6, arp: 0.6, melody: 0.55, bell: 0.35, perc: 0.2 } },
  { id: 'fen', name: 'Mirewater', mood: 'Open world', root: 47, scale: 'phrygian', bpm: 60, prog: [0, 1, 0, 6], L: { drone: 0.8, pad: 0.5, choir: 0.35, bell: 0.3 } },
  { id: 'heights', name: 'Frostmantle', mood: 'Open world', root: 54, scale: 'dorian', bpm: 66, prog: [0, 6, 3, 4], L: { drone: 0.5, pad: 0.6, bell: 0.6, choir: 0.4, melody: 0.35 } },
  { id: 'city', name: 'Orl, the Hollow City', mood: 'Open world', root: 51, scale: 'harmonic', bpm: 76, prog: [0, 5, 3, 4], L: { pad: 0.6, arp: 0.5, melody: 0.55, bell: 0.3, drone: 0.3 } },
  { id: 'crown', name: 'The Crown Domain', mood: 'Expansion', root: 49, scale: 'phrygian', bpm: 68, prog: [0, 1, 5, 4], L: { drone: 0.7, pad: 0.6, choir: 0.6, melody: 0.4, perc: 0.15 } },
  { id: 'dais', name: 'Approach to the Dais', mood: 'Expansion', root: 46, scale: 'harmonic', bpm: 58, prog: [0, 5, 1, 4], L: { drone: 0.8, choir: 0.8, pad: 0.5, bell: 0.4 } },
  { id: 'catacomb', name: 'Catacombs of the Unlit', mood: 'Dungeon', root: 45, scale: 'locrian', bpm: 54, prog: [0, 1, 0, 4], L: { drone: 0.9, bell: 0.45, choir: 0.4 } },
  { id: 'cistern', name: 'The Sunken Cistern', mood: 'Dungeon', root: 43, scale: 'phrygian', bpm: 56, prog: [0, 6, 1, 0], L: { drone: 0.9, pad: 0.4, perc: 0.15, bell: 0.25 } },
  { id: 'grotto', name: 'Hollowfrost Grotto', mood: 'Dungeon', root: 56, scale: 'aeolian', bpm: 60, prog: [0, 5, 6, 4], L: { drone: 0.5, bell: 0.8, pad: 0.5, arp: 0.25 } },
  { id: 'gaol', name: 'The Gaol of Orl', mood: 'Dungeon', root: 44, scale: 'harmonic', bpm: 62, prog: [0, 1, 4, 0], L: { drone: 0.8, perc: 0.3, strings: 0.35, bell: 0.25 } },
  { id: 'lantern', name: 'Lantern’s Rest', mood: 'Rest', root: 55, scale: 'ionian', bpm: 58, prog: [0, 4, 5, 3], L: { pad: 0.8, bell: 0.5, melody: 0.35 } },
  { id: 'shop', name: 'A Trader’s Fire', mood: 'Vendor', root: 57, scale: 'mixolydian', bpm: 92, prog: [0, 6, 3, 0], L: { arp: 0.7, pad: 0.4, melody: 0.5, perc: 0.25 } },
  { id: 'b_boss', name: 'Vaelith, Warden of the Cinder Gate', mood: 'Great Enemy', root: 38, scale: 'harmonic', bpm: 128, prog: [0, 5, 3, 4], L: { drone: 0.6, strings: 0.8, perc: 0.9, choir: 0.7, melody: 0.5 }, battle: true },
  { id: 'b_aurenne', name: 'Aurenne, the Shattered Crown', mood: 'Final battle', root: 41, scale: 'phrygian', bpm: 140, prog: [0, 1, 5, 4, 0, 1, 6, 4], L: { drone: 0.6, strings: 0.9, perc: 1, choir: 0.9, melody: 0.6, bell: 0.4 }, battle: true },
  { id: 'b_ossric', name: 'Ossric, Lord of the Ossuary', mood: 'Dungeon Lord', root: 40, scale: 'locrian', bpm: 118, prog: [0, 1, 0, 6], L: { strings: 0.7, perc: 0.8, choir: 0.6, bell: 0.5 }, battle: true },
  { id: 'b_gorrow', name: 'Gorrow, the Silt Mother', mood: 'Dungeon Lord', root: 36, scale: 'phrygian', bpm: 112, prog: [0, 1, 3, 1], L: { drone: 0.9, strings: 0.6, perc: 0.9 }, battle: true },
  { id: 'b_kaldrith', name: 'Kaldrith, the Rime Colossus', mood: 'Dungeon Lord', root: 42, scale: 'aeolian', bpm: 120, prog: [0, 5, 6, 4], L: { strings: 0.7, perc: 0.9, bell: 0.7, choir: 0.5 }, battle: true },
  { id: 'b_vesk', name: 'Vesk, Keeper of Chains', mood: 'Dungeon Lord', root: 39, scale: 'harmonic', bpm: 132, prog: [0, 1, 4, 5], L: { strings: 0.8, perc: 1, drone: 0.5, melody: 0.4 }, battle: true },
  { id: 'b_morrow', name: 'Morrow, the Drowned Knight', mood: 'Champion', root: 38, scale: 'dorian', bpm: 122, prog: [0, 6, 3, 4], L: { strings: 0.7, perc: 0.8, choir: 0.4, drone: 0.5 }, battle: true },
  { id: 'b_ysolde', name: 'Ysolde of the White Vigil', mood: 'Champion', root: 43, scale: 'aeolian', bpm: 126, prog: [0, 3, 5, 4], L: { strings: 0.8, perc: 0.8, bell: 0.5, melody: 0.6 }, battle: true },
  { id: 'b_cassien', name: 'Cassien, the Hollow Heir', mood: 'Champion', root: 40, scale: 'harmonic', bpm: 130, prog: [0, 5, 1, 4], L: { strings: 0.8, perc: 0.7, choir: 0.6, melody: 0.6 }, battle: true },
  { id: 'b_orvek', name: 'Thane Orvek, Crown-Seneschal', mood: 'Champion', root: 37, scale: 'phrygian', bpm: 134, prog: [0, 1, 6, 4], L: { strings: 0.9, perc: 0.9, choir: 0.7, drone: 0.4 }, battle: true },
  { id: 'b_wyrm', name: 'Ysgarath, the Ashen Wyrm', mood: 'Great Enemy', root: 34, scale: 'harmonic', bpm: 136, prog: [0, 1, 5, 4, 0, 6, 1, 4], L: { drone: 0.9, strings: 0.9, perc: 1, choir: 0.9, bell: 0.3 }, battle: true },
  { id: 'elite', name: 'Steel in the Ash', mood: 'Elite battle', root: 45, scale: 'aeolian', bpm: 116, prog: [0, 5, 6, 4], L: { strings: 0.6, perc: 0.7, drone: 0.4 }, battle: true },
  { id: 'victory', name: 'Felled', mood: 'Victory', root: 48, scale: 'ionian', bpm: 66, prog: [0, 3, 4, 0], L: { pad: 0.9, choir: 0.7, bell: 0.6 }, bars: 4 },
  { id: 'death', name: 'The Ember Gutters', mood: 'Defeat', root: 45, scale: 'locrian', bpm: 50, prog: [0, 1], L: { drone: 1, choir: 0.6 }, bars: 2 },
  { id: 'credits', name: 'The Road Home', mood: 'Credits & epilogue', root: 53, scale: 'ionian', bpm: 74, prog: [0, 5, 3, 4, 0, 2, 3, 4], L: { pad: 0.7, arp: 0.5, melody: 0.7, bell: 0.4, choir: 0.4 } },
];
const TRACK = Object.fromEntries(TRACKS.map(t => [t.id, t]));
const BOSS_TRACK = { boss: 'b_boss', aurenne: 'b_aurenne', ossric: 'b_ossric', gorrow: 'b_gorrow', kaldrith: 'b_kaldrith', vesk: 'b_vesk', morrow: 'b_morrow', ysolde: 'b_ysolde', cassien: 'b_cassien', orvek: 'b_orvek', wyrm: 'b_wyrm' };

const Music = {
  cur: null, timer: null, verb: null, out: null, last: '',
  mtof: m => 440 * Math.pow(2, (m - 69) / 12),
  ensureFx(){
    if (this.verb || !AC) return;
    const len = AC.sampleRate * 3.2, ir = AC.createBuffer(2, len, AC.sampleRate);
    for (let c = 0; c < 2; c++){ const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    this.verb = AC.createConvolver(); this.verb.buffer = ir;
    const wet = AC.createGain(); wet.gain.value = 0.42; this.verb.connect(wet); wet.connect(bus.music);
  },
  play(id){
    if (!AC || !TRACK[id]) return;
    if (this.cur && this.cur.t.id === id) return;
    this.ensureFx();
    this.fadeOut(id.startsWith('b_') || id === 'elite' ? 0.8 : 2.5);
    const t = TRACK[id], g = AC.createGain(); g.gain.value = 0.0001; g.connect(bus.music); g.connect(this.verb);
    g.gain.exponentialRampToValueAtTime(t.battle ? 0.85 : 0.7, AC.currentTime + (t.battle ? 1 : 3));
    const rng = mulberry32([...id].reduce((h, c) => h * 31 + c.charCodeAt(0) | 0, 7));
    this.cur = { t, g, rng, step: 0, next: AC.currentTime + 0.1, mel: 4, bar: 0, nodes: new Set() };
    this.last = id;
    if (!this.timer) this.timer = setInterval(() => this.tick(), 60);
  },
  fadeOut(sec = 2.5){
    const c = this.cur; if (!c) return; this.cur = null;
    const now0 = AC.currentTime; c.g.gain.cancelScheduledValues(now0); c.g.gain.setValueAtTime(Math.max(0.0001, c.g.gain.value), now0); c.g.gain.exponentialRampToValueAtTime(0.0001, now0 + sec);
    setTimeout(() => { c.nodes.forEach(n => { try { n.stop(); } catch (e) {} }); c.g.disconnect(); }, sec * 1000 + 400);
  },
  stop(sec){ this.fadeOut(sec); },
  // a short voice: oscillator(s) through an optional filter and an envelope
  voice(c, time, freq, dur, o){
    const t = c.t, g = AC.createGain(), a = o.a || 0.01, r = o.r || dur * 0.6, peak = o.vol;
    g.gain.setValueAtTime(0.0001, time); g.gain.exponentialRampToValueAtTime(peak, time + a);
    g.gain.setValueAtTime(peak, time + Math.max(a, dur - r)); g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.02);
    let dest = g;
    if (o.filter){ const f = AC.createBiquadFilter(); f.type = o.filter; f.frequency.value = o.cut || 900; f.Q.value = o.q || 0.7; f.connect(g); dest = f; }
    (o.detune || [0]).forEach(dt => {
      const os = AC.createOscillator(); os.type = o.type || 'sine'; os.frequency.value = freq; os.detune.value = dt;
      if (o.vib){ const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = 5; lg.gain.value = o.vib; l.connect(lg); lg.connect(os.frequency); l.start(time); l.stop(time + dur + 0.1); c.nodes.add(l); }
      os.connect(dest); os.start(time); os.stop(time + dur + 0.1); c.nodes.add(os); os.onended = () => c.nodes.delete(os);
    });
    g.connect(c.g);
  },
  noise(c, time, dur, o){
    const s = AC.createBufferSource(); s.buffer = noiseBuf; const f = AC.createBiquadFilter(); f.type = o.filter; f.frequency.value = o.cut; f.Q.value = o.q || 0.8;
    const g = AC.createGain(); g.gain.setValueAtTime(0.0001, time); g.gain.exponentialRampToValueAtTime(o.vol, time + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    s.connect(f); f.connect(g); g.connect(c.g); s.start(time, Math.random()); s.stop(time + dur + 0.05); c.nodes.add(s); s.onended = () => c.nodes.delete(s);
  },
  kick(c, time, v){
    const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(120, time); o.frequency.exponentialRampToValueAtTime(38, time + 0.25);
    g.gain.setValueAtTime(v, time); g.gain.exponentialRampToValueAtTime(0.0001, time + 0.45); o.connect(g); g.connect(c.g); o.start(time); o.stop(time + 0.5); c.nodes.add(o);
  },
  tick(){
    const c = this.cur; if (!c || !AC) return;
    const t = c.t, sc = SCALES[t.scale], L = t.L, s16 = 60 / t.bpm / 4;
    while (c.next < AC.currentTime + 0.25){
      const st = c.step % 16, bar = Math.floor(c.step / 16), deg = t.prog[bar % t.prog.length], time = c.next, R = c.rng;
      if (t.bars && bar >= t.bars){ this.fadeOut(3); setTimeout(() => { if (!this.cur) this.play(ambientTrack()); }, 2600); return; }
      const note = (d, oct = 0) => { const n = sc.length, i = ((d % n) + n) % n, o = Math.floor(d / n); return t.root + sc[i] + 12 * (o + oct); };
      const chord = [note(deg), note(deg + 2), note(deg + 4)];
      const barLen = s16 * 16;
      if (st === 0){
        if (L.drone){ this.voice(c, time, this.mtof(note(0, -1)), barLen * 1.05, { type: 'sawtooth', detune: [-7, 6], filter: 'lowpass', cut: 260, vol: 0.05 * L.drone, a: 0.6, r: 0.6 }); }
        if (L.pad) chord.forEach((m, i) => this.voice(c, time + i * 0.02, this.mtof(m), barLen * 1.1, { type: i ? 'triangle' : 'sawtooth', detune: [-5, 5], filter: 'lowpass', cut: 1100, vol: 0.028 * L.pad, a: barLen * 0.35, r: barLen * 0.45 }));
        if (L.choir) [chord[0] + 12, chord[1] + 12].forEach(m => this.voice(c, time, this.mtof(m), barLen * 1.1, { type: 'sawtooth', detune: [-9, 0, 9], filter: 'bandpass', cut: 760, q: 3.5, vol: 0.05 * L.choir, a: barLen * 0.4, r: barLen * 0.4 }));
      }
      if (L.arp && st % 2 === 0){ const m = chord[(st / 2) % 3] + 12 + (st >= 8 && st % 4 === 2 ? 12 : 0); this.voice(c, time, this.mtof(m), s16 * 1.6, { type: 'triangle', filter: 'lowpass', cut: 2200, vol: 0.05 * L.arp, a: 0.005, r: s16 * 1.4 }); }
      if (L.strings && st % 2 === 0){ const m = chord[st % 4 === 0 ? 0 : 2] - 12 + (st % 8 === 6 ? 12 : 0); this.voice(c, time, this.mtof(m), s16 * 1.8, { type: 'sawtooth', detune: [-6, 6], filter: 'lowpass', cut: 1300, vol: 0.04 * L.strings, a: 0.01, r: s16 }); }
      if (L.melody && st % (t.battle ? 2 : 4) === 0 && R() < (t.battle ? 0.55 : 0.6)){
        c.mel = clamp(c.mel + Math.round((R() - 0.5) * 4), 0, 9);
        if (st === 0) c.mel = [0, 2, 4][Math.floor(R() * 3)] + 2;
        const len = s16 * (R() < 0.4 ? 8 : 4);
        this.voice(c, time, this.mtof(note(deg + c.mel - 2, 1)), len, { type: t.battle ? 'sawtooth' : 'triangle', filter: 'lowpass', cut: t.battle ? 1800 : 2600, vol: 0.045 * L.melody, a: 0.04, r: len * 0.5, vib: 3 });
      }
      if (L.bell && (st === 0 || st === 10) && R() < 0.5 * L.bell + 0.2){ const m = note(deg + [0, 2, 4, 7][Math.floor(R() * 4)], 2); this.voice(c, time, this.mtof(m), 2.4, { type: 'sine', vol: 0.03 * L.bell, a: 0.003, r: 2.2 }); this.voice(c, time, this.mtof(m) * 2.76, 1.2, { type: 'sine', vol: 0.012 * L.bell, a: 0.003, r: 1.1 }); }
      if (L.perc){
        const P = L.perc;
        if (t.battle){
          if (st % 4 === 0 || (st === 14 && R() < 0.6)) this.kick(c, time, 0.5 * P);
          if (st === 4 || st === 12) this.noise(c, time, 0.18, { filter: 'bandpass', cut: 1800, q: 0.9, vol: 0.12 * P });
          if (st % 2 === 1 && R() < 0.5) this.noise(c, time, 0.05, { filter: 'highpass', cut: 6000, vol: 0.04 * P });
          if (st === 0 && bar % 4 === 0) this.noise(c, time, 1.2, { filter: 'lowpass', cut: 180, vol: 0.4 * P });
        } else {
          if (st === 0 || st === 10) this.noise(c, time, 0.5, { filter: 'lowpass', cut: 160, vol: 0.25 * P });
          if (st % 4 === 2 && R() < 0.5) this.noise(c, time, 0.06, { filter: 'highpass', cut: 5000, vol: 0.03 * P });
        }
      }
      c.step++; c.next += s16;
    }
  },
};
// what should play right now, outside of battle
function ambientTrack(){
  if (mode === 'title' || !eq) return 'title';
  const D = dunAt(P.pos.x); if (D) return D.id;
  const r = regionAt(P.pos.x, P.pos.z);
  if (r.id === 'town') return 'town';
  if (r.id === 'dais') return 'dais';
  return { core: 'reach', fen: 'fen', heights: 'heights', city: 'city', crown: 'crown' }[r.macro] || 'reach';
}
const bossTrack = e => BOSS_TRACK[e.type] || 'elite';
