// Lantern Duel — Festival of Four Suits.
// A lane card battler: play cards into three lanes, end your turn, your
// rival answers, then every lane clashes. Unblocked cards strike the
// opposing hero. Scenes: title, ladder, gallery, help and the duel table.

import { CARDS, CARD_BY_ID, SUITS, KEYWORDS, RIVALS, DIFFICULTIES, buildDeck, makeRng } from './cards.js';
import { W, H, SERIF, SANS, rr, text, drawBackdrop, drawLantern, drawSuitGlyph,
  drawCard, drawCardBack, drawPortrait } from './art.js';
import { sfx, unlockAudio, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const BASE_SEED = Number(params.get('seed')) || 20261218;

const LANE_X = [385, 640, 895];
const ENEMY_LANE_Y = 122;
const PLAYER_LANE_Y = 308;
const LANE_CARD_W = 124;
const LANE_CARD_H = 174;
const HAND_Y = 524;
const HAND_W = 122;
const HAND_H = 171;
const SAVE_KEY = 'lantern-duel-save-v1';

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { unlocked: 1, wins: 0, losses: 0, bestRounds: null, muted: false, ...JSON.parse(raw) };
  } catch { /* private mode etc. — play without saving */ }
  return { unlocked: 1, wins: 0, losses: 0, bestRounds: null, muted: false };
}

const G = {
  scene: 'title',          // title | ladder | gallery | help | duel
  overlay: null,           // null | pause | help
  helpFrom: 'title',
  gallerySuit: 'all',
  duel: null,
  save: loadSave(),
  mouse: { x: -99, y: -99 },
  areas: [],               // clickable rects rebuilt every frame
  particles: [],
  floaters: [],
  banner: null,
  t: 0,
  frozen: false,
  duelCount: 0,
  shake: 0,
  flashRed: 0,
};
setMuted(G.save.muted);

function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.save)); } catch { /* ignore */ }
}

function announce(msg) { statusEl.textContent = msg; }

// ---------------------------------------------------------------- effects
function burst(x, y, colour, count = 16, speed = 190) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    G.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.55 + Math.random() * 0.5, age: 0, r: 2 + Math.random() * 3.5,
      colour, shape: 'dot', rot: Math.random() * 6.28, vr: 0,
    });
  }
}

function confetti(count = 130) {
  const colours = ['#ff6b57', '#ffd166', '#7be0c3', '#8ecbff', '#ff9ecb', '#c99aff'];
  for (let i = 0; i < count; i++) {
    G.particles.push({
      x: Math.random() * W, y: -20 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 70, vy: 90 + Math.random() * 130,
      life: 3.2 + Math.random() * 1.6, age: 0, r: 4 + Math.random() * 5,
      colour: colours[i % colours.length], shape: 'rect',
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 9,
    });
  }
}

function floater(x, y, str, colour = '#fff', size = 30) {
  G.floaters.push({ x, y, str, colour, size, age: 0, life: 1.15 });
}

function showBanner(str, sub = '') {
  G.banner = { str, sub, born: G.t };
  announce(sub ? `${str}. ${sub}` : str);
}

// ------------------------------------------------------------------- duel
let uidCounter = 1;
function makeInstance(defId, side) {
  const def = CARD_BY_ID[defId];
  return {
    uid: uidCounter++, def, side,
    atk: def.atk, hp: def.hp,
    shieldUp: def.keyword === 'shield',
    x: 640, y: side === 'player' ? 640 : 40, tx: 640, ty: 640,
    flip: side === 'player' ? 1 : 0,
    lunge: 0, lungeDir: side === 'player' ? -1 : 1,
    shakeT: 0, dead: false, fade: 1, born: G.t,
  };
}

function startDuel({ mode, difficulty = 'adept', rivalIndex = null }) {
  const rival = rivalIndex !== null ? RIVALS[rivalIndex] : null;
  const spec = rival
    ? { name: rival.name, title: rival.title, life: rival.life, skill: rival.skill, power: rival.power, bias: rival.suit }
    : { name: `${DIFFICULTIES[difficulty].name} Rival`, title: 'Festival Challenger',
        life: DIFFICULTIES[difficulty].life, skill: DIFFICULTIES[difficulty].skill,
        power: DIFFICULTIES[difficulty].power, bias: null };
  const rng = makeRng(BASE_SEED + G.duelCount * 7919);
  G.duelCount++;
  const duel = {
    mode, difficulty, rivalIndex, rival, spec,
    rng,
    round: 1,
    maxEnergy: 2,
    energy: { player: 2, enemy: 2 },
    life: { player: 20, enemy: spec.life },
    maxLife: { player: 20, enemy: spec.life },
    deck: { player: buildDeck(rng, 1.0), enemy: buildDeck(rng, spec.power, spec.bias) },
    hand: { player: [], enemy: [] },
    lanes: [{ player: null, enemy: null }, { player: null, enemy: null }, { player: null, enemy: null }],
    dying: [],
    phase: 'play', // play | ai | combat | over
    selected: null,
    laneFocus: 1,
    queue: [],
    queueTimer: 0,
    log: rival ? `${rival.name}: “${rival.taunt}”` : 'Play cards into lanes, then press End Turn.',
    stats: { played: 0, damageDealt: 0, damageTaken: 0, kills: 0 },
    result: null,
    saved: false,
    fatigue: { player: 0, enemy: 0 },
  };
  G.duel = duel;
  G.scene = 'duel';
  G.overlay = null;
  G.particles = [];
  G.floaters = [];
  for (let i = 0; i < 5; i++) { drawCardToHand(duel, 'player'); drawCardToHand(duel, 'enemy'); }
  snapPositions(duel);
  showBanner(rival ? `Duel — ${rival.name}` : 'Lantern Duel', 'Round 1 · your turn');
  sfx.deal();
}

function drawCardToHand(duel, side) {
  if (duel.hand[side].length >= 8) return null;
  const id = duel.deck[side].pop();
  if (!id) {
    duel.fatigue[side]++;
    duel.life[side] -= duel.fatigue[side];
    duel.log = `${side === 'player' ? 'Your' : 'The rival'} deck is empty — fatigue bites for ${duel.fatigue[side]}!`;
    return null;
  }
  const inst = makeInstance(id, side);
  inst.x = side === 'player' ? 1145 : 1145;
  inst.y = side === 'player' ? 470 : 150;
  duel.hand[side].push(inst);
  return inst;
}

function handCentres(count) {
  if (count === 0) return [];
  const spacing = Math.min(132, 780 / count);
  const startX = 640 - ((count - 1) * spacing) / 2;
  return Array.from({ length: count }, (_, i) => startX + i * spacing);
}

function laneCardPos(lane, side) {
  return {
    x: LANE_X[lane] - LANE_CARD_W / 2,
    y: side === 'player' ? PLAYER_LANE_Y : ENEMY_LANE_Y,
  };
}

function layoutTargets(duel) {
  const centres = handCentres(duel.hand.player.length);
  duel.hand.player.forEach((inst, i) => {
    inst.tx = centres[i] - HAND_W / 2;
    inst.ty = HAND_Y - (duel.selected === i ? 26 : 0);
  });
  const eCentres = handCentres(duel.hand.enemy.length).map((x) => 640 + (x - 640) * 0.42);
  duel.hand.enemy.forEach((inst, i) => {
    inst.tx = eCentres[i] - 29;
    inst.ty = 14;
  });
  duel.lanes.forEach((lane, i) => {
    for (const side of ['player', 'enemy']) {
      const inst = lane[side];
      if (inst) { const p = laneCardPos(i, side); inst.tx = p.x; inst.ty = p.y; }
    }
  });
}

function snapPositions(duel) {
  layoutTargets(duel);
  const all = [...duel.hand.player, ...duel.hand.enemy];
  duel.lanes.forEach((lane) => { if (lane.player) all.push(lane.player); if (lane.enemy) all.push(lane.enemy); });
  for (const inst of all) { inst.x = inst.tx; inst.y = inst.ty; }
}

function neighboursOf(duel, inst) {
  const lane = duel.lanes.findIndex((l) => l[inst.side] === inst);
  if (lane < 0) return [];
  return [lane - 1, lane + 1]
    .filter((i) => i >= 0 && i < 3)
    .map((i) => duel.lanes[i][inst.side])
    .filter(Boolean);
}

function onPlayEffects(duel, inst, lane) {
  const cx = LANE_X[lane];
  const cy = (inst.side === 'player' ? PLAYER_LANE_Y : ENEMY_LANE_Y) + LANE_CARD_H / 2;
  burst(cx, cy, SUITS[inst.def.suit].main, 18, 160);
  if (inst.def.keyword === 'surge') {
    inst.atk += 2;
    floater(cx, cy - 60, '+2 ATK', '#ffd166', 26);
  } else if (inst.def.keyword === 'rally') {
    for (const ally of neighboursOf(duel, inst)) {
      ally.atk += 1;
      floater(ally.x + LANE_CARD_W / 2, ally.y + 30, '+1 ATK', '#7be0c3', 24);
    }
  } else if (inst.def.keyword === 'mend') {
    healHero(duel, inst.side, 3);
  }
}

function healHero(duel, side, amount) {
  const before = duel.life[side];
  duel.life[side] = Math.min(duel.maxLife[side], duel.life[side] + amount);
  const healed = duel.life[side] - before;
  if (healed > 0) {
    const p = heroPanelPos(side);
    floater(p.x + 98, p.y + 40, `+${healed}`, '#7be08a', 28);
    burst(p.x + 98, p.y + 64, '#7be08a', 12, 110);
    sfx.heal();
  }
  return healed;
}

function playFromHand(duel, side, handIndex, lane) {
  const inst = duel.hand[side][handIndex];
  if (!inst || duel.lanes[lane][side] || duel.energy[side] < inst.def.cost) return false;
  duel.energy[side] -= inst.def.cost;
  duel.hand[side].splice(handIndex, 1);
  duel.lanes[lane][side] = inst;
  inst.flipTarget = 1;
  if (side === 'player') {
    duel.stats.played++;
    duel.selected = null;
    sfx.play();
  } else {
    sfx.flip();
    setTimeout(() => sfx.play(), 160);
  }
  duel.log = `${side === 'player' ? 'You play' : `${duel.spec.name} plays`} ${inst.def.name} in lane ${lane + 1}.`;
  onPlayEffects(duel, inst, lane);
  return true;
}

// --------------------------------------------------------------- AI brain
function aiChoosePlay(duel) {
  const options = [];
  duel.hand.enemy.forEach((inst, handIndex) => {
    if (inst.def.cost > duel.energy.enemy) return;
    for (let lane = 0; lane < 3; lane++) {
      if (duel.lanes[lane].enemy) continue;
      const foe = duel.lanes[lane].player;
      let score = inst.atk * 1.35 + inst.hp * 0.8 - inst.def.cost * 0.25;
      const kwBonus = { shield: 1.6, swift: 1.2, splash: 1.4, drain: 1.3, surge: 1.8, guard: 1.5, rally: 1.0, mend: 1.1 };
      score += kwBonus[inst.def.keyword] || 0;
      if (foe) {
        if (inst.atk >= foe.hp) score += 4.5;                 // clean kill
        if (inst.hp > foe.atk) score += 2.2;                  // survives the clash
        if (inst.atk < foe.hp && inst.hp <= foe.atk) score -= 3; // dies for nothing
        if (foe.def.keyword === 'drain') score += 1.2;        // stop the healing
      } else {
        score += inst.atk * 0.75;                             // hero pressure
        if (inst.atk >= duel.life.player) score += 30;        // lethal!
      }
      if (inst.def.keyword === 'guard' && lane === 1) score += 1.6;
      if (inst.def.keyword === 'rally') {
        score += neighboursOf(duel, { side: 'enemy' }).length; // rough; refined below
        score += [lane - 1, lane + 1].filter((i) => i >= 0 && i < 3 && duel.lanes[i].enemy).length * 1.4;
      }
      if (inst.def.keyword === 'splash') {
        score += [lane - 1, lane + 1].filter((i) => i >= 0 && i < 3 && duel.lanes[i].player).length * 1.6;
      }
      if (inst.def.keyword === 'mend' && duel.life.enemy > duel.maxLife.enemy - 3) score -= 1.5;
      options.push({ handIndex, lane, score });
    }
  });
  if (!options.length) return null;
  options.sort((a, b) => b.score - a.score);
  const skill = duel.spec.skill;
  if (duel.rng() > skill) {
    // A mistake: a random affordable play, or sometimes passing entirely.
    if (duel.rng() < 0.22) return null;
    return options[Math.floor(duel.rng() * options.length)];
  }
  return options[0];
}

// ----------------------------------------------------------------- combat
function heroPanelPos(side) {
  return side === 'enemy' ? { x: 18, y: 96 } : { x: 18, y: 372 };
}

function damageHero(duel, side, amount, source) {
  duel.life[side] -= amount;
  const p = heroPanelPos(side);
  floater(p.x + 140, p.y + 52, `-${amount}`, side === 'player' ? '#ff7a6b' : '#ffd166', 36);
  burst(p.x + 98, p.y + 64, '#ff6b57', 20, 200);
  if (side === 'player') { G.flashRed = 0.55; G.shake = Math.max(G.shake, 7); duel.stats.damageTaken += amount; }
  else duel.stats.damageDealt += amount;
  sfx.hurt();
  if (source && source.def.keyword === 'drain') healHero(duel, source.side, amount);
}

function damageCard(duel, inst, amount, source) {
  const cx = inst.x + LANE_CARD_W / 2;
  const cy = inst.y + LANE_CARD_H / 2;
  if (inst.shieldUp && amount > 0) {
    inst.shieldUp = false;
    floater(cx, cy - 40, 'BLOCKED', '#9fd4ff', 26);
    burst(cx, cy, '#9fd4ff', 16, 150);
    sfx.shield();
    return 0;
  }
  const guarded = neighboursOf(duel, inst).some((a) => a.def.keyword === 'guard');
  const dealt = Math.max(0, amount - (guarded ? 1 : 0));
  if (guarded && amount > 0) floater(cx, cy - 66, 'Guard -1', '#ffd98a', 20);
  inst.hp -= dealt;
  inst.shakeT = 0.35;
  floater(cx, cy - 34, `-${dealt}`, '#ff7a6b', 34);
  burst(cx, cy, SUITS[inst.def.suit].main, 18, 210);
  if (source && source.def.keyword === 'drain' && dealt > 0) healHero(duel, source.side, dealt);
  if (inst.hp <= 0 && !inst.dead) {
    inst.dead = true;
    const lane = duel.lanes.findIndex((l) => l[inst.side] === inst);
    if (lane >= 0) duel.lanes[lane][inst.side] = null;
    duel.dying.push(inst);
    burst(cx, cy, '#fff3d0', 30, 260);
    floater(cx, cy + 6, 'KO!', '#ffd166', 30);
    if (inst.side === 'enemy') duel.stats.kills++;
    sfx.death();
  }
  return dealt;
}

function strike(duel, attacker, lane) {
  const foeSide = attacker.side === 'player' ? 'enemy' : 'player';
  const defender = duel.lanes[lane][foeSide];
  attacker.lunge = 0.38;
  sfx.clash();
  if (defender) {
    damageCard(duel, defender, attacker.atk, attacker);
    duel.log = `${attacker.def.name} hits ${defender.def.name} for ${attacker.atk}.`;
  } else {
    damageHero(duel, foeSide, attacker.atk, attacker);
    duel.log = `${attacker.def.name} strikes ${foeSide === 'player' ? 'you' : duel.spec.name} for ${attacker.atk}!`;
  }
  if (attacker.def.keyword === 'splash') {
    for (const i of [lane - 1, lane + 1]) {
      if (i < 0 || i > 2) continue;
      const neighbour = duel.lanes[i][foeSide];
      if (neighbour) damageCard(duel, neighbour, 2, attacker);
    }
  }
}

function clashLane(duel, lane) {
  const p = duel.lanes[lane].player;
  const e = duel.lanes[lane].enemy;
  if (!p && !e) return 0.12;
  if (p && !e) { strike(duel, p, lane); return 0.8; }
  if (e && !p) { strike(duel, e, lane); return 0.8; }
  const pSwift = p.def.keyword === 'swift';
  const eSwift = e.def.keyword === 'swift';
  if (pSwift !== eSwift) {
    const first = pSwift ? p : e;
    const second = pSwift ? e : p;
    strike(duel, first, lane);
    if (!second.dead && second.hp > 0) {
      duel.queue.unshift({ delay: 0.42, fn: () => { if (!second.dead) strike(duel, second, lane); return 0.5; } });
    }
    return 0.55;
  }
  // Simultaneous clash: both lunges land before either falls.
  p.lunge = 0.38; e.lunge = 0.38;
  sfx.clash();
  const pAtk = p.atk, eAtk = e.atk;
  damageCard(duel, e, pAtk, p);
  if (!p.dead || true) damageCard(duel, p, eAtk, e);
  for (const [att, foeSide] of [[p, 'enemy'], [e, 'player']]) {
    if (att.def.keyword === 'splash') {
      for (const i of [lane - 1, lane + 1]) {
        if (i < 0 || i > 2) continue;
        const n = duel.lanes[i][foeSide];
        if (n) damageCard(duel, n, 2, att);
      }
    }
  }
  duel.log = `${p.def.name} and ${e.def.name} clash in lane ${lane + 1}!`;
  return 0.85;
}

function checkDuelEnd(duel) {
  if (duel.phase === 'over') return true;
  if (duel.life.enemy <= 0 || duel.life.player <= 0) {
    duel.phase = 'over';
    duel.queue = [];
    duel.result = duel.life.enemy <= 0 && duel.life.player > 0 ? 'win'
      : duel.life.player <= 0 && duel.life.enemy > 0 ? 'lose' : 'draw';
    if (!duel.saved) {
      duel.saved = true;
      if (duel.result === 'win') {
        G.save.wins++;
        if (G.save.bestRounds === null || duel.round < G.save.bestRounds) G.save.bestRounds = duel.round;
        if (duel.mode === 'ladder' && duel.rivalIndex !== null) {
          G.save.unlocked = Math.max(G.save.unlocked, Math.min(RIVALS.length, duel.rivalIndex + 2));
        }
      } else if (duel.result === 'lose') G.save.losses++;
      persist();
    }
    if (duel.result === 'win') { confetti(150); sfx.win(); }
    else if (duel.result === 'lose') sfx.lose();
    announce(duel.result === 'win' ? 'Victory!' : duel.result === 'lose' ? 'Defeat.' : 'A draw.');
    return true;
  }
  return false;
}

function endTurn() {
  const duel = G.duel;
  if (!duel || duel.phase !== 'play') return;
  duel.selected = null;
  duel.phase = 'ai';
  showBanner(`${duel.spec.name}'s turn`, '');
  sfx.turn();
  const aiStep = () => {
    if (checkDuelEnd(duel)) return 0;
    const choice = aiChoosePlay(duel);
    if (!choice) {
      duel.phase = 'combat';
      showBanner('The lanes clash!', '');
      duel.queue.push(
        { delay: 0.55, fn: () => clashLane(duel, 0) },
        { delay: 0.1, fn: () => clashLane(duel, 1) },
        { delay: 0.1, fn: () => clashLane(duel, 2) },
        { delay: 0.55, fn: () => { nextRound(duel); return 0; } },
      );
      return 0.2;
    }
    playFromHand(duel, 'enemy', choice.handIndex, choice.lane);
    duel.queue.unshift({ delay: 0.62, fn: aiStep });
    return 0.62;
  };
  duel.queue.push({ delay: 0.7, fn: aiStep });
  duel.queueTimer = 0.7;
}

function nextRound(duel) {
  if (checkDuelEnd(duel)) return;
  duel.round++;
  duel.maxEnergy = Math.min(8, duel.round + 1);
  duel.energy.player = duel.maxEnergy;
  duel.energy.enemy = duel.maxEnergy;
  drawCardToHand(duel, 'player');
  drawCardToHand(duel, 'enemy');
  duel.phase = 'play';
  duel.selected = null;
  if (checkDuelEnd(duel)) return;
  showBanner(`Round ${duel.round}`, 'Your turn — lanterns refilled');
  duel.log = `Round ${duel.round}: you draw a card and your lanterns refill to ${duel.maxEnergy}.`;
  sfx.turn();
  sfx.deal();
}

// ------------------------------------------------------------------ input
function registerArea(id, x, y, w, h) {
  G.areas.push({ id, x, y, w, h, cx: x + w / 2, cy: y + h / 2 });
}

function drawButton(id, x, y, w, h, label, opts = {}) {
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  const disabled = !!opts.disabled;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = hover && !disabled ? 18 : 8;
  ctx.shadowOffsetY = 4;
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (disabled) { grad.addColorStop(0, '#4a4a63'); grad.addColorStop(1, '#33334a'); }
  else if (opts.primary) { grad.addColorStop(0, '#ffb03a'); grad.addColorStop(1, '#e8492f'); }
  else if (hover) { grad.addColorStop(0, '#4a3a8f'); grad.addColorStop(1, '#33256e'); }
  else { grad.addColorStop(0, '#3a2c72'); grad.addColorStop(1, '#261b52'); }
  ctx.fillStyle = grad;
  rr(ctx, x, y, w, h, Math.min(14, h / 2.6)); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = disabled ? 'rgba(255,255,255,0.18)' : 'rgba(255,205,120,0.85)';
  ctx.lineWidth = 2;
  rr(ctx, x + 1, y + 1, w - 2, h - 2, Math.min(13, h / 2.6)); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + (opts.fontSize || 20) * 0.36, {
    font: `bold ${opts.fontSize || 20}px ${opts.serif ? SERIF : SANS}`,
    colour: disabled ? '#9a9ab0' : opts.primary ? '#fff8ec' : '#ffe9c4',
    align: 'center', shadow: 'rgba(0,0,0,0.45)',
  });
  if (opts.sub) {
    text(ctx, opts.sub, x + w / 2, y + h - 10, {
      font: `13px ${SANS}`, colour: disabled ? '#7d7d94' : 'rgba(255,233,196,0.85)', align: 'center',
    });
  }
  ctx.restore();
  if (!disabled) registerArea(id, x, y, w, h);
  return hover;
}

function handleAction(id) {
  unlockAudio();
  const duel = G.duel;
  if (id.startsWith('quick:')) {
    sfx.click();
    startDuel({ mode: 'quick', difficulty: id.slice(6) });
  } else if (id === 'ladder') { sfx.click(); G.scene = 'ladder'; }
  else if (id === 'gallery') { sfx.click(); G.scene = 'gallery'; }
  else if (id === 'help') {
    sfx.click();
    if (G.scene === 'duel') G.overlay = 'help';
    else { G.helpFrom = G.scene; G.scene = 'help'; }
  } else if (id === 'back') {
    sfx.click();
    if (G.overlay) G.overlay = null;
    else G.scene = G.scene === 'help' ? G.helpFrom : 'title';
  } else if (id.startsWith('rival:')) {
    sfx.click();
    startDuel({ mode: 'ladder', rivalIndex: Number(id.slice(6)) });
  } else if (id.startsWith('suit:')) { sfx.click(); G.gallerySuit = id.slice(5); }
  else if (id === 'end-turn') endTurn();
  else if (id.startsWith('hand:') && duel && duel.phase === 'play') {
    const i = Number(id.slice(5));
    if (duel.hand.player[i] && duel.hand.player[i].def.cost > duel.energy.player) {
      sfx.error();
      duel.log = `${duel.hand.player[i].def.name} costs ${duel.hand.player[i].def.cost} lanterns — you have ${duel.energy.player}.`;
      return;
    }
    duel.selected = duel.selected === i ? null : i;
    sfx.select();
  } else if (id.startsWith('lane:') && duel && duel.phase === 'play') {
    const lane = Number(id.slice(5));
    duel.laneFocus = lane;
    if (duel.selected !== null) {
      if (duel.lanes[lane].player) {
        sfx.error();
        duel.log = `Lane ${lane + 1} is occupied — choose an empty lane.`;
      } else if (!playFromHand(duel, 'player', duel.selected, lane)) {
        sfx.error();
      }
    }
  } else if (id === 'pause') { sfx.click(); G.overlay = 'pause'; }
  else if (id === 'resume') { sfx.click(); G.overlay = null; }
  else if (id === 'mute') {
    setMuted(!isMuted());
    G.save.muted = isMuted();
    persist();
    if (!isMuted()) sfx.click();
  } else if (id === 'restart' && duel) {
    sfx.click();
    startDuel({ mode: duel.mode, difficulty: duel.difficulty, rivalIndex: duel.rivalIndex });
  } else if (id === 'quit') { sfx.click(); G.overlay = null; G.scene = 'title'; G.duel = null; }
  else if (id === 'rematch' && duel) {
    sfx.click();
    startDuel({ mode: duel.mode, difficulty: duel.difficulty, rivalIndex: duel.rivalIndex });
  } else if (id === 'next-rival' && duel) {
    sfx.click();
    startDuel({ mode: 'ladder', rivalIndex: Math.min(RIVALS.length - 1, duel.rivalIndex + 1) });
  } else if (id === 'to-ladder') { sfx.click(); G.scene = 'ladder'; G.duel = null; }
}

canvas.addEventListener('pointermove', (ev) => {
  const rect = canvas.getBoundingClientRect();
  G.mouse.x = (ev.clientX - rect.left) * (W / rect.width);
  G.mouse.y = (ev.clientY - rect.top) * (H / rect.height);
});

canvas.addEventListener('pointerdown', (ev) => {
  unlockAudio();
  const rect = canvas.getBoundingClientRect();
  const x = (ev.clientX - rect.left) * (W / rect.width);
  const y = (ev.clientY - rect.top) * (H / rect.height);
  G.mouse.x = x; G.mouse.y = y;
  // Last registered wins (overlays and hand cards sit on top).
  for (let i = G.areas.length - 1; i >= 0; i--) {
    const a = G.areas[i];
    if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) {
      handleAction(a.id);
      return;
    }
  }
  if (G.scene === 'duel' && G.duel && G.duel.phase === 'play') G.duel.selected = null;
});

window.addEventListener('keydown', (ev) => {
  unlockAudio();
  const duel = G.duel;
  const key = ev.key.toLowerCase();
  if (key === 'm') { handleAction('mute'); return; }
  if (G.scene !== 'duel' || !duel) {
    if (key === 'escape' && G.scene !== 'title') handleAction('back');
    return;
  }
  if (key === 'escape') {
    if (G.overlay) G.overlay = null;
    else if (duel.selected !== null) duel.selected = null;
    else if (duel.phase !== 'over') G.overlay = 'pause';
    return;
  }
  if (G.overlay) {
    if (key === 'r') handleAction('restart');
    return;
  }
  if (key === 'h') { G.overlay = 'help'; return; }
  if (duel.phase !== 'play') return;
  if (/^[1-8]$/.test(key)) {
    const i = Number(key) - 1;
    if (duel.hand.player[i]) handleAction(`hand:${i}`);
  } else if (key === 'arrowleft') { duel.laneFocus = Math.max(0, duel.laneFocus - 1); ev.preventDefault(); }
  else if (key === 'arrowright') { duel.laneFocus = Math.min(2, duel.laneFocus + 1); ev.preventDefault(); }
  else if (key === 'enter') {
    if (duel.selected !== null) handleAction(`lane:${duel.laneFocus}`);
    ev.preventDefault();
  } else if (key === ' ' || key === 'e') { endTurn(); ev.preventDefault(); }
});

function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ----------------------------------------------------------------- scenes
function panel(x, y, w, h, fill = 'rgba(22,16,52,0.82)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(255,205,120,0.55)';
  ctx.lineWidth = 2;
  rr(ctx, x + 1, y + 1, w - 2, h - 2, 15); ctx.stroke();
  ctx.restore();
}

function drawTitle() {
  drawBackdrop(ctx, G.t);
  // Logo.
  text(ctx, 'LANTERN DUEL', W / 2, 104, {
    font: `bold 82px ${SERIF}`, colour: '#ffd98a', align: 'center', shadow: 'rgba(232,73,47,0.65)',
  });
  text(ctx, 'FESTIVAL OF FOUR SUITS', W / 2, 142, {
    font: `bold 24px ${SANS}`, colour: '#ffe9c4', align: 'center', shadow: 'rgba(0,0,0,0.6)',
  });
  ['ember', 'tide', 'gale', 'stone'].forEach((suit, i) => {
    drawSuitGlyph(ctx, suit, W / 2 - 66 + i * 44, 172, 13, SUITS[suit].soft);
  });

  // Fanned epic cards, gently bobbing.
  const fanIds = ['pyre-serpent', 'abyss-lantern', 'sky-whale', 'old-mountain'];
  fanIds.forEach((id, i) => {
    const def = CARD_BY_ID[id];
    const angle = (i - 1.5) * 0.16;
    const bob = Math.sin(G.t * 1.4 + i * 1.3) * 5;
    drawCard(ctx, { def, atk: def.atk, hp: def.hp, shieldUp: false },
      W / 2 - 52 + (i - 1.5) * 92, 196 + bob + Math.abs(i - 1.5) * 12, 104, 146, { rotate: angle });
  });

  // Menu panels.
  panel(196, 392, 420, 196);
  text(ctx, 'QUICK DUEL', 406, 428, { font: `bold 26px ${SERIF}`, colour: '#ffd98a', align: 'center' });
  const diffs = ['novice', 'adept', 'master'];
  diffs.forEach((d, i) => {
    drawButton(`quick:${d}`, 226, 444 + i * 46, 360, 40,
      `${DIFFICULTIES[d].name} — ${DIFFICULTIES[d].blurb}`, { fontSize: 17, primary: d === 'adept' });
  });
  panel(664, 392, 420, 196);
  text(ctx, 'THE FESTIVAL', 874, 428, { font: `bold 26px ${SERIF}`, colour: '#ffd98a', align: 'center' });
  drawButton('ladder', 694, 444, 360, 40, 'Festival Ladder — 5 rivals', { fontSize: 18, primary: true });
  drawButton('gallery', 694, 490, 174, 40, 'Card Gallery', { fontSize: 17 });
  drawButton('help', 880, 490, 174, 40, 'How to Play', { fontSize: 17 });
  const stats = `Wins ${G.save.wins} · Losses ${G.save.losses}` +
    (G.save.bestRounds ? ` · Best win ${G.save.bestRounds} rounds` : '') +
    ` · Ladder ${Math.min(G.save.unlocked, 5)}/5`;
  text(ctx, stats, 874, 562, { font: `14px ${SANS}`, colour: 'rgba(255,233,196,0.9)', align: 'center' });

  // Ladder rivals preview strip.
  RIVALS.forEach((rival, i) => {
    const x = W / 2 + (i - 2) * 150;
    const locked = i + 1 > G.save.unlocked;
    ctx.save();
    if (locked) ctx.globalAlpha = 0.45;
    ctx.fillStyle = 'rgba(22,16,52,0.75)';
    ctx.beginPath(); ctx.arc(x, 648, 34, 0, 6.29); ctx.fill();
    ctx.strokeStyle = locked ? 'rgba(255,255,255,0.3)' : '#ffc94d';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, 648, 34, 0, 6.29); ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(x, 648, 32, 0, 6.29); ctx.clip();
    drawPortrait(ctx, x, 652, 34, rival.colours, rival.hat);
    ctx.restore();
    ctx.restore();
    text(ctx, locked ? '???' : rival.name, x, 704, {
      font: `bold 15px ${SANS}`, colour: locked ? '#9a9ab0' : '#ffe9c4', align: 'center',
      shadow: 'rgba(0,0,0,0.7)',
    });
  });
  drawButton('mute', W - 64, 16, 48, 48, isMuted() ? '♪̸' : '♪', { fontSize: 24 });
}

function drawLadder() {
  drawBackdrop(ctx, G.t);
  text(ctx, 'FESTIVAL LADDER', W / 2, 84, {
    font: `bold 52px ${SERIF}`, colour: '#ffd98a', align: 'center', shadow: 'rgba(0,0,0,0.6)',
  });
  text(ctx, 'Beat each rival to unlock the next. The Lantern Keeper waits at the top.',
    W / 2, 120, { font: `18px ${SANS}`, colour: '#ffe9c4', align: 'center', shadow: 'rgba(0,0,0,0.6)' });
  RIVALS.forEach((rival, i) => {
    const x = 64 + i * 236;
    const y = 158;
    const w = 216, h = 420;
    const locked = i + 1 > G.save.unlocked;
    const beaten = i + 1 < G.save.unlocked;
    panel(x, y, w, h, locked ? 'rgba(18,16,40,0.88)' : 'rgba(30,20,66,0.88)');
    ctx.save();
    if (locked) ctx.globalAlpha = 0.4;
    ctx.fillStyle = SUITS[rival.suit].deep;
    ctx.beginPath(); ctx.arc(x + w / 2, y + 92, 62, 0, 6.29); ctx.fill();
    ctx.strokeStyle = beaten ? '#7be08a' : '#ffc94d';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + w / 2, y + 92, 62, 0, 6.29); ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(x + w / 2, y + 92, 60, 0, 6.29); ctx.clip();
    drawPortrait(ctx, x + w / 2, y + 100, 62, rival.colours, rival.hat);
    ctx.restore();
    ctx.restore();
    drawSuitGlyph(ctx, rival.suit, x + w / 2, y + 182, 13, SUITS[rival.suit].soft);
    text(ctx, locked ? '???' : rival.name, x + w / 2, y + 222, {
      font: `bold ${rival.name.length > 12 ? 19 : 24}px ${SERIF}`, colour: '#ffd98a', align: 'center',
    });
    text(ctx, locked ? 'Locked rival' : rival.title, x + w / 2, y + 248, {
      font: `15px ${SANS}`, colour: '#ffe9c4', align: 'center',
    });
    if (!locked) {
      text(ctx, `♥ ${rival.life} life · ${SUITS[rival.suit].name} deck`, x + w / 2, y + 276, {
        font: `bold 15px ${SANS}`, colour: '#fff', align: 'center',
      });
      ctx.fillStyle = 'rgba(255,233,196,0.85)';
      ctx.font = `italic 14.5px ${SERIF}`;
      ctx.textAlign = 'center';
      const words = `“${rival.taunt}”`.split(' ');
      let line = ''; let ly = y + 304;
      for (const word of words) {
        if (ctx.measureText(`${line} ${word}`).width > w - 36 && line) {
          ctx.fillText(line, x + w / 2, ly); ly += 19; line = word;
        } else line = line ? `${line} ${word}` : word;
      }
      if (line) ctx.fillText(line, x + w / 2, ly);
    } else {
      text(ctx, 'Beat the previous', x + w / 2, y + 292, { font: `15px ${SANS}`, colour: '#9a9ab0', align: 'center' });
      text(ctx, 'rival to unlock', x + w / 2, y + 314, { font: `15px ${SANS}`, colour: '#9a9ab0', align: 'center' });
    }
    if (beaten) {
      text(ctx, '★ BEATEN', x + w / 2, y + 352, { font: `bold 16px ${SANS}`, colour: '#7be08a', align: 'center' });
    }
    drawButton(`rival:${i}`, x + 28, y + h - 62, w - 56, 44,
      locked ? 'Locked' : beaten ? 'Rematch' : 'Duel!', { fontSize: 19, primary: !locked, disabled: locked });
  });
  drawButton('back', 64, 616, 180, 52, '← Title', { fontSize: 19 });
  text(ctx, `Unlocked ${Math.min(G.save.unlocked, 5)} of 5 rivals`, W / 2, 650, {
    font: `17px ${SANS}`, colour: '#ffe9c4', align: 'center', shadow: 'rgba(0,0,0,0.6)',
  });
}

function drawGallery() {
  drawBackdrop(ctx, G.t);
  text(ctx, 'CARD GALLERY', W / 2, 66, {
    font: `bold 46px ${SERIF}`, colour: '#ffd98a', align: 'center', shadow: 'rgba(0,0,0,0.6)',
  });
  const tabs = [['all', 'All 24'], ['ember', 'Ember'], ['tide', 'Tide'], ['gale', 'Gale'], ['stone', 'Stone']];
  tabs.forEach(([id, label], i) => {
    drawButton(`suit:${id}`, W / 2 - 330 + i * 136, 88, 124, 42, label,
      { fontSize: 17, primary: G.gallerySuit === id });
  });
  const shown = G.gallerySuit === 'all' ? CARDS : CARDS.filter((c) => c.suit === G.gallerySuit);
  if (G.gallerySuit === 'all') {
    shown.forEach((def, i) => {
      const col = i % 8, row = Math.floor(i / 8);
      drawCard(ctx, { def, atk: def.atk, hp: def.hp, shieldUp: def.keyword === 'shield' },
        92 + col * 140, 150 + row * 172, 116, 162);
    });
  } else {
    shown.forEach((def, i) => {
      drawCard(ctx, { def, atk: def.atk, hp: def.hp, shieldUp: def.keyword === 'shield' },
        118 + i * 182, 190, 160, 224);
    });
    text(ctx, `${SUITS[G.gallerySuit].name} — ${shown.length} cards. Every keyword is printed right on its card.`,
      W / 2, 472, { font: `17px ${SANS}`, colour: '#ffe9c4', align: 'center', shadow: 'rgba(0,0,0,0.6)' });
  }
  drawButton('back', 64, 640, 180, 52, '← Title', { fontSize: 19 });
}

function drawHelpBody(x, y, w) {
  const lines = [
    ['Goal', 'Reduce the rival hero to 0 life before they do the same to you.'],
    ['Your turn', 'You gain lanterns (energy) each round, up to 8. Click a card in your hand, then click an empty lane to play it.'],
    ['The clash', 'Press End Turn: the rival plays, then each lane clashes. Cards in a lane fight each other; a card with no opponent strikes the hero.'],
    ['Cards stay', 'Surviving cards remain in their lane and clash again next round.'],
  ];
  let cy = y;
  for (const [head, body] of lines) {
    text(ctx, head, x, cy, { font: `bold 19px ${SERIF}`, colour: '#ffd98a' });
    ctx.fillStyle = '#f5ecd8';
    ctx.font = `16.5px ${SANS}`;
    ctx.textAlign = 'left';
    const words = body.split(' ');
    let line = '';
    cy += 24;
    for (const word of words) {
      if (ctx.measureText(`${line} ${word}`).width > w && line) {
        ctx.fillText(line, x, cy); cy += 21; line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    if (line) { ctx.fillText(line, x, cy); cy += 34; }
  }
  return cy;
}

function drawHelp() {
  drawBackdrop(ctx, G.t);
  panel(150, 60, 980, 600);
  text(ctx, 'HOW TO PLAY', W / 2, 118, { font: `bold 44px ${SERIF}`, colour: '#ffd98a', align: 'center' });
  drawHelpBody(210, 162, 860);
  text(ctx, 'KEYWORDS', 210, 452, { font: `bold 21px ${SERIF}`, colour: '#ffd98a' });
  Object.values(KEYWORDS).forEach((kw, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 210 + col * 450, y = 486 + row * 34;
    text(ctx, kw.name, x, y, { font: `bold 16.5px ${SANS}`, colour: '#7be0c3' });
    text(ctx, kw.text, x + 92, y, { font: `15.5px ${SANS}`, colour: '#f5ecd8' });
  });
  text(ctx, 'Keys: 1–8 select card · ←/→ choose lane · Enter play · Space end turn · H help · M mute · Esc pause',
    W / 2, 632, { font: `15.5px ${SANS}`, colour: 'rgba(255,233,196,0.9)', align: 'center' });
  drawButton('back', W / 2 - 110, 664, 220, 46, '← Back', { fontSize: 18, primary: true });
}

// ---------------------------------------------------------------- duel UI
function drawEnergyLanterns(x, y, current, max) {
  const spacing = Math.min(30, 158 / Math.max(1, max - 1));
  const r = max > 6 ? 9.5 : 11;
  for (let i = 0; i < max; i++) {
    const lx = x + i * spacing;
    if (i < current) drawLantern(ctx, lx, y, r, '#ffb03a', 0.65);
    else {
      ctx.save();
      ctx.globalAlpha = 0.32;
      drawLantern(ctx, lx, y, r, '#8a8fa3', 0.1);
      ctx.restore();
    }
  }
}

function drawHeroPanel(duel, side) {
  const { x, y } = heroPanelPos(side);
  const w = 196, h = 128;
  const isEnemy = side === 'enemy';
  const life = Math.max(0, duel.life[side]);
  const low = life <= 6 && duel.phase !== 'over';
  panel(x, y, w, h, low ? 'rgba(74,18,28,0.88)' : 'rgba(22,16,52,0.85)');
  if (low) {
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(G.t * 5);
    ctx.strokeStyle = '#ff5a47';
    ctx.lineWidth = 3;
    rr(ctx, x + 2, y + 2, w - 4, h - 4, 14); ctx.stroke();
    ctx.restore();
  }
  // Portrait in a ring.
  const px = x + 46, py = y + 52;
  ctx.fillStyle = isEnemy ? SUITS[duel.rival ? duel.rival.suit : 'ember'].deep : '#0a5546';
  ctx.beginPath(); ctx.arc(px, py, 38, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#ffc94d';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(px, py, 38, 0, 6.29); ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(px, py, 36, 0, 6.29); ctx.clip();
  if (isEnemy && duel.rival) drawPortrait(ctx, px, py + 6, 38, duel.rival.colours, duel.rival.hat);
  else if (isEnemy) drawPortrait(ctx, px, py + 6, 38, ['#e8492f', '#ffb37a', '#e8b48f'], 'mask');
  else drawPortrait(ctx, px, py + 6, 38, ['#159a7c', '#a7ecd2', '#f2c79b'], 'hero');
  ctx.restore();

  const name = isEnemy ? duel.spec.name : 'You';
  text(ctx, name, x + 94, y + 36, {
    font: `bold ${name.length > 12 ? 16 : 20}px ${SERIF}`, colour: '#ffd98a',
  });
  text(ctx, isEnemy ? duel.spec.title : 'Challenger', x + 94, y + 56, {
    font: `12.5px ${SANS}`, colour: 'rgba(255,233,196,0.85)',
  });
  // Life heart + number + bar.
  ctx.fillStyle = low ? '#ff5a47' : '#ff7a8a';
  ctx.beginPath();
  const hx = x + 104, hy = y + 82;
  ctx.moveTo(hx, hy + 10);
  ctx.bezierCurveTo(hx - 16, hy - 4, hx - 9, hy - 16, hx, hy - 7);
  ctx.bezierCurveTo(hx + 9, hy - 16, hx + 16, hy - 4, hx, hy + 10);
  ctx.fill();
  text(ctx, String(life), x + 126, y + 90, {
    font: `bold 30px ${SANS}`, colour: low ? '#ff8a7a' : '#fff', shadow: 'rgba(0,0,0,0.5)',
  });
  const barW = w - 24;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  rr(ctx, x + 12, y + h - 18, barW, 9, 4.5); ctx.fill();
  ctx.fillStyle = low ? '#ff5a47' : '#51c878';
  const frac = Math.max(0, Math.min(1, life / duel.maxLife[side]));
  if (frac > 0) { rr(ctx, x + 12, y + h - 18, barW * frac, 9, 4.5); ctx.fill(); }
  if (isEnemy) {
    text(ctx, `Deck ${duel.deck.enemy.length}`, x + w - 12, y + 20, {
      font: `bold 13px ${SANS}`, colour: 'rgba(255,233,196,0.9)', align: 'right',
    });
  }
}

function drawDuel() {
  const duel = G.duel;
  drawBackdrop(ctx, G.t, { table: true });

  // Lane slots.
  for (let i = 0; i < 3; i++) {
    for (const side of ['enemy', 'player']) {
      const p = laneCardPos(i, side);
      const occupied = !!duel.lanes[i][side];
      const isTarget = side === 'player' && duel.phase === 'play' && duel.selected !== null && !occupied;
      const isFocus = side === 'player' && duel.laneFocus === i && duel.phase === 'play';
      ctx.save();
      ctx.fillStyle = isTarget
        ? `rgba(255,201,77,${0.16 + 0.1 * Math.sin(G.t * 5)})`
        : 'rgba(8,26,24,0.42)';
      rr(ctx, p.x - 8, p.y - 8, LANE_CARD_W + 16, LANE_CARD_H + 16, 16); ctx.fill();
      ctx.strokeStyle = isTarget ? '#ffd166' : isFocus ? 'rgba(255,233,196,0.65)' : 'rgba(255,205,120,0.3)';
      ctx.lineWidth = isTarget ? 3 : 2;
      ctx.setLineDash(occupied ? [] : [7, 6]);
      rr(ctx, p.x - 8, p.y - 8, LANE_CARD_W + 16, LANE_CARD_H + 16, 16); ctx.stroke();
      ctx.restore();
      if (!occupied) {
        text(ctx, side === 'player' ? `LANE ${i + 1}` : '·', LANE_X[i],
          p.y + LANE_CARD_H / 2 + 6, {
            font: `bold 17px ${SANS}`, colour: isTarget ? '#ffd166' : 'rgba(255,233,196,0.4)', align: 'center',
          });
      }
      if (side === 'player') registerArea(`lane:${i}`, p.x - 8, p.y - 8, LANE_CARD_W + 16, LANE_CARD_H + 16);
    }
    // Clash marker between the rows.
    drawSuitGlyph(ctx, ['ember', 'gale', 'tide'][i], LANE_X[i], (ENEMY_LANE_Y + LANE_CARD_H + PLAYER_LANE_Y) / 2,
      9, 'rgba(255,205,120,0.55)');
  }

  drawHeroPanel(duel, 'enemy');
  drawHeroPanel(duel, 'player');

  // Round + energy panel (left rail, middle).
  panel(18, 240, 196, 116);
  text(ctx, `ROUND ${duel.round}`, 116, 272, {
    font: `bold 24px ${SERIF}`, colour: '#ffd98a', align: 'center',
  });
  text(ctx, duel.phase === 'play' ? 'Your turn' : duel.phase === 'ai' ? `${duel.spec.name} plays…`
    : duel.phase === 'combat' ? 'Lanes clashing!' : 'Duel over', 116, 296, {
    font: `bold 16px ${SANS}`, colour: '#7be0c3', align: 'center',
  });
  text(ctx, 'Lanterns', 36, 326, { font: `bold 14px ${SANS}`, colour: 'rgba(255,233,196,0.9)' });
  text(ctx, `${duel.energy.player}/${duel.maxEnergy}`, 196, 326, {
    font: `bold 17px ${SANS}`, colour: '#ffd166', align: 'right',
  });
  drawEnergyLanterns(48, 342, duel.energy.player, duel.maxEnergy);

  // Right rail: icon buttons, decks, log, End Turn.
  drawButton('pause', 1066, 96, 44, 44, '❚❚', { fontSize: 17 });
  drawButton('mute', 1118, 96, 44, 44, isMuted() ? '♪̸' : '♪', { fontSize: 22 });
  drawButton('help', 1170, 96, 44, 44, '?', { fontSize: 24 });
  drawButton('restart', 1222, 96, 44, 44, '↻', { fontSize: 24 });
  panel(1066, 156, 200, 150);
  text(ctx, 'DECKS', 1166, 184, { font: `bold 17px ${SERIF}`, colour: '#ffd98a', align: 'center' });
  drawCardBack(ctx, 1092, 196, 52, 73);
  text(ctx, `You: ${duel.deck.player.length}`, 1188, 228, { font: `bold 17px ${SANS}`, colour: '#fff' });
  text(ctx, `Rival: ${duel.deck.enemy.length}`, 1188, 254, { font: `bold 17px ${SANS}`, colour: '#fff' });
  text(ctx, `Hand: ${duel.hand.enemy.length} cards`, 1188, 280, { font: `14px ${SANS}`, colour: 'rgba(255,233,196,0.85)' });

  panel(1066, 322, 200, 196, 'rgba(22,16,52,0.78)');
  text(ctx, 'FESTIVAL LOG', 1166, 350, { font: `bold 16px ${SERIF}`, colour: '#ffd98a', align: 'center' });
  ctx.fillStyle = '#f5ecd8';
  ctx.font = `15.5px ${SANS}`;
  ctx.textAlign = 'left';
  const words = duel.log.split(' ');
  let line = ''; let ly = 380;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > 168 && line) {
      ctx.fillText(line, 1082, ly); ly += 21; line = word;
      if (ly > 500) break;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line && ly <= 500) ctx.fillText(line, 1082, ly);

  const endLabel = duel.phase === 'play' ? 'END TURN ▸'
    : duel.phase === 'ai' ? 'RIVAL PLAYING…' : duel.phase === 'combat' ? 'CLASHING!' : 'DUEL OVER';
  drawButton('end-turn', 1066, 536, 200, 76, endLabel, {
    fontSize: 23, primary: duel.phase === 'play', disabled: duel.phase !== 'play',
    sub: duel.phase === 'play' ? 'rival plays, then lanes clash' : '',
  });
  text(ctx, 'Click card → click lane', 1166, 640, {
    font: `14px ${SANS}`, colour: 'rgba(255,233,196,0.85)', align: 'center', shadow: 'rgba(0,0,0,0.6)',
  });
  text(ctx, 'Keys 1–8 · ←/→ · Enter · Space', 1166, 662, {
    font: `13px ${SANS}`, colour: 'rgba(255,233,196,0.65)', align: 'center', shadow: 'rgba(0,0,0,0.6)',
  });

  // Opponent hand, face down along the top.
  for (const inst of duel.hand.enemy) {
    drawCardBack(ctx, inst.x, inst.y, 58, 82);
  }
  text(ctx, `${duel.spec.name}'s hand`, 640, 110, {
    font: `bold 13px ${SANS}`, colour: 'rgba(255,233,196,0.75)', align: 'center', shadow: 'rgba(0,0,0,0.7)',
  });

  // Lane cards (and the dying, fading out).
  const drawInst = (inst, w, h) => {
    const lungeY = inst.lunge > 0 ? Math.sin((0.38 - inst.lunge) / 0.38 * Math.PI) * 34 * inst.lungeDir : 0;
    const shakeX = inst.shakeT > 0 ? Math.sin(G.t * 70) * 5 * (inst.shakeT / 0.35) : 0;
    ctx.save();
    ctx.globalAlpha = inst.fade;
    if (inst.flip < 0.5) {
      const squeeze = Math.max(0.08, 1 - inst.flip * 2);
      ctx.translate(inst.x + w / 2, 0);
      ctx.scale(squeeze, 1);
      drawCardBack(ctx, -w / 2, inst.y + lungeY, w, h);
    } else {
      const squeeze = Math.max(0.08, (inst.flip - 0.5) * 2);
      ctx.translate(inst.x + w / 2 + shakeX, 0);
      ctx.scale(squeeze, 1);
      drawCard(ctx, inst, -w / 2, inst.y + lungeY, w, h, { glow: inst.lunge > 0 });
    }
    ctx.restore();
  };
  for (const lane of duel.lanes) {
    if (lane.enemy) drawInst(lane.enemy, LANE_CARD_W, LANE_CARD_H);
    if (lane.player) drawInst(lane.player, LANE_CARD_W, LANE_CARD_H);
  }
  for (const inst of duel.dying) drawInst(inst, LANE_CARD_W, LANE_CARD_H);

  // Player hand.
  duel.hand.player.forEach((inst, i) => {
    const affordable = inst.def.cost <= duel.energy.player && duel.phase === 'play';
    const hover = G.mouse.x >= inst.x && G.mouse.x <= inst.x + HAND_W &&
      G.mouse.y >= inst.ty && G.mouse.y <= inst.ty + HAND_H;
    const lift = hover && duel.phase === 'play' ? -14 : 0;
    drawCard(ctx, inst, inst.x, inst.y + lift, HAND_W, HAND_H, {
      selected: duel.selected === i,
      glow: duel.selected === i || (hover && affordable),
      dim: !affordable && duel.phase === 'play',
    });
    text(ctx, String(i + 1), inst.x + HAND_W / 2, inst.y + lift + HAND_H + 20, {
      font: `bold 14px ${SANS}`, colour: 'rgba(255,233,196,0.8)', align: 'center', shadow: 'rgba(0,0,0,0.7)',
    });
    registerArea(`hand:${i}`, inst.x, inst.ty - 6, HAND_W, HAND_H + 12);
  });
  if (duel.hand.player.length === 0 && duel.phase === 'play') {
    text(ctx, 'Your hand is empty — press End Turn.', 640, 612, {
      font: `bold 20px ${SANS}`, colour: '#ffe9c4', align: 'center', shadow: 'rgba(0,0,0,0.7)',
    });
  }

  drawEffects();

  // Turn banner.
  if (G.banner && G.t - G.banner.born < 1.5) {
    const age = G.t - G.banner.born;
    const alpha = age < 0.18 ? age / 0.18 : age > 1.15 ? Math.max(0, (1.5 - age) / 0.35) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(16,10,40,0.72)';
    rr(ctx, 340, 282, 600, G.banner.sub ? 84 : 62, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(255,201,77,0.8)';
    ctx.lineWidth = 2;
    rr(ctx, 341, 283, 598, (G.banner.sub ? 84 : 62) - 2, 17); ctx.stroke();
    text(ctx, G.banner.str, 640, 326, {
      font: `bold 38px ${SERIF}`, colour: '#ffd98a', align: 'center', shadow: 'rgba(0,0,0,0.6)',
    });
    if (G.banner.sub) {
      text(ctx, G.banner.sub, 640, 354, { font: `17px ${SANS}`, colour: '#ffe9c4', align: 'center' });
    }
    ctx.restore();
  }

  if (G.flashRed > 0) {
    ctx.save();
    ctx.globalAlpha = G.flashRed * 0.5;
    const grad = ctx.createRadialGradient(640, 360, 300, 640, 360, 760);
    grad.addColorStop(0, 'rgba(255,60,40,0)');
    grad.addColorStop(1, 'rgba(255,60,40,0.85)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  if (duel.phase === 'over') drawDuelEnd(duel);
  if (G.overlay === 'pause') drawPause();
  if (G.overlay === 'help') drawHelpOverlay();
}

function drawEffects() {
  for (const p of G.particles) {
    const alpha = Math.max(0, 1 - p.age / p.life);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.colour;
    if (p.shape === 'rect') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
    }
    ctx.restore();
  }
  for (const f of G.floaters) {
    const alpha = f.age < 0.12 ? f.age / 0.12 : Math.max(0, 1 - (f.age - 0.55) / 0.6);
    text(ctx, f.str, f.x, f.y - f.age * 46, {
      font: `bold ${f.size}px ${SANS}`, colour: f.colour, align: 'center',
      shadow: 'rgba(0,0,0,0.75)', alpha,
    });
  }
}

function drawDuelEnd(duel) {
  ctx.save();
  ctx.fillStyle = duel.result === 'win' ? 'rgba(20,14,48,0.45)' : 'rgba(10,8,30,0.66)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  drawEffects();
  const title = duel.result === 'win' ? 'VICTORY!' : duel.result === 'lose' ? 'DEFEAT' : 'A DRAW';
  const colour = duel.result === 'win' ? '#ffd98a' : duel.result === 'lose' ? '#ff8a7a' : '#c8cede';
  text(ctx, title, W / 2, 218, {
    font: `bold 92px ${SERIF}`, colour, align: 'center', shadow: 'rgba(0,0,0,0.75)',
  });
  const sub = duel.result === 'win'
    ? (duel.mode === 'ladder' ? `${duel.spec.name} bows to your lanterns.` : 'Your lanterns burn brightest tonight.')
    : duel.result === 'lose' ? `${duel.spec.name} keeps the festival crown — this time.`
    : 'Both heroes fall together. The lanterns dim.';
  text(ctx, sub, W / 2, 262, {
    font: `italic 21px ${SERIF}`, colour: '#ffe9c4', align: 'center', shadow: 'rgba(0,0,0,0.7)',
  });
  panel(440, 296, 400, 168);
  const rows = [
    ['Rounds', String(duel.round)],
    ['Cards played', String(duel.stats.played)],
    ['Damage dealt', String(duel.stats.damageDealt)],
    ['Enemy cards felled', String(duel.stats.kills)],
    ['Your life left', String(Math.max(0, duel.life.player))],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 486, 334 + i * 27, { font: `17px ${SANS}`, colour: 'rgba(255,233,196,0.9)' });
    text(ctx, v, 794, 334 + i * 27, { font: `bold 18px ${SANS}`, colour: '#fff', align: 'right' });
  });
  const hasNext = duel.mode === 'ladder' && duel.result === 'win' && duel.rivalIndex < RIVALS.length - 1;
  if (hasNext) {
    drawButton('next-rival', 400, 492, 228, 58, 'Next Rival ▸', { fontSize: 20, primary: true });
    drawButton('rematch', 644, 492, 228, 58, 'Rematch', { fontSize: 19 });
  } else {
    drawButton('rematch', 452, 492, 228, 58, duel.result === 'win' ? 'Play Again' : 'Try Again', { fontSize: 20, primary: true });
    drawButton(duel.mode === 'ladder' ? 'to-ladder' : 'quit', 696, 492, 228, 58,
      duel.mode === 'ladder' ? 'Ladder' : 'Title', { fontSize: 20 });
  }
  if (hasNext) drawButton('to-ladder', 526, 564, 228, 50, 'Ladder', { fontSize: 18 });
  else drawButton('quit', 526, 564, 228, 50, 'Title Screen', { fontSize: 18 });
}

function drawPause() {
  ctx.fillStyle = 'rgba(10,8,30,0.66)';
  ctx.fillRect(0, 0, W, H);
  panel(440, 180, 400, 360);
  text(ctx, 'PAUSED', W / 2, 248, { font: `bold 48px ${SERIF}`, colour: '#ffd98a', align: 'center' });
  drawButton('resume', 510, 282, 260, 54, 'Resume', { fontSize: 21, primary: true });
  drawButton('restart', 510, 350, 260, 54, 'Restart Duel', { fontSize: 20 });
  drawButton('mute', 510, 418, 260, 54, isMuted() ? 'Sound: Off' : 'Sound: On', { fontSize: 20 });
  drawButton('quit', 510, 486, 260, 54, 'Quit to Title', { fontSize: 20 });
}

function drawHelpOverlay() {
  ctx.fillStyle = 'rgba(10,8,30,0.72)';
  ctx.fillRect(0, 0, W, H);
  panel(240, 84, 800, 552);
  text(ctx, 'HOW TO PLAY', W / 2, 142, { font: `bold 40px ${SERIF}`, colour: '#ffd98a', align: 'center' });
  drawHelpBody(300, 182, 680);
  text(ctx, 'KEYWORDS', 300, 452, { font: `bold 20px ${SERIF}`, colour: '#ffd98a' });
  Object.values(KEYWORDS).forEach((kw, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 300 + col * 360, y = 484 + row * 30;
    text(ctx, kw.name, x, y, { font: `bold 15.5px ${SANS}`, colour: '#7be0c3' });
    text(ctx, kw.text, x + 86, y, { font: `14px ${SANS}`, colour: '#f5ecd8' });
  });
  drawButton('back', W / 2 - 110, 612, 220, 46, '← Close', { fontSize: 18, primary: true });
}

// ----------------------------------------------------------------- update
function update(dt) {
  G.t += dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
  if (G.flashRed > 0) G.flashRed = Math.max(0, G.flashRed - dt * 1.6);

  for (const p of G.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.shape === 'rect' ? 26 : 320) * dt;
    p.vx *= 1 - dt * 1.4;
    p.rot += p.vr * dt;
  }
  G.particles = G.particles.filter((p) => p.age < p.life && p.y < H + 40);
  for (const f of G.floaters) f.age += dt;
  G.floaters = G.floaters.filter((f) => f.age < f.life);

  const duel = G.duel;
  if (!duel || G.overlay) return;

  // Sequenced AI plays and lane clashes.
  if (duel.queue.length && duel.phase !== 'over') {
    duel.queueTimer -= dt;
    if (duel.queueTimer <= 0) {
      const step = duel.queue.shift();
      const delay = step.fn() || 0.4;
      duel.queueTimer = Math.max(duel.queueTimer + delay, 0.05);
      checkDuelEnd(duel);
    }
  }

  layoutTargets(duel);
  const all = [...duel.hand.player, ...duel.hand.enemy, ...duel.dying];
  duel.lanes.forEach((lane) => { if (lane.player) all.push(lane.player); if (lane.enemy) all.push(lane.enemy); });
  for (const inst of all) {
    const k = Math.min(1, dt * 9);
    inst.x += (inst.tx - inst.x) * k;
    inst.y += (inst.ty - inst.y) * k;
    if (inst.flipTarget !== undefined && inst.flip < inst.flipTarget) {
      inst.flip = Math.min(inst.flipTarget, inst.flip + dt * 2.6);
    }
    if (inst.lunge > 0) inst.lunge = Math.max(0, inst.lunge - dt);
    if (inst.shakeT > 0) inst.shakeT = Math.max(0, inst.shakeT - dt);
    if (inst.dead) inst.fade = Math.max(0, inst.fade - dt * 1.7);
  }
  duel.dying = duel.dying.filter((inst) => inst.fade > 0);
}

function render() {
  G.areas = [];
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  }
  if (G.scene === 'title') drawTitle();
  else if (G.scene === 'ladder') drawLadder();
  else if (G.scene === 'gallery') drawGallery();
  else if (G.scene === 'help') drawHelp();
  else if (G.scene === 'duel' && G.duel) drawDuel();
  ctx.restore();
}

// ------------------------------------------------------- staged shot states
function stageDuel({ round, energy, life, lanes, hand, enemyHand, phase = 'play', result = null }) {
  startDuel({ mode: 'ladder', rivalIndex: 3 }); // Sable, the Ember Dancer
  const duel = G.duel;
  duel.round = round;
  duel.maxEnergy = Math.min(8, round + 1);
  duel.energy.player = energy;
  duel.energy.enemy = duel.maxEnergy;
  duel.life.player = life[0];
  duel.life.enemy = life[1];
  duel.lanes = lanes.map(([p, e]) => ({
    player: p ? Object.assign(makeInstance(p[0], 'player'), { atk: p[1], hp: p[2], flip: 1 }) : null,
    enemy: e ? Object.assign(makeInstance(e[0], 'enemy'), { atk: e[1], hp: e[2], flip: 1, shieldUp: e[3] || false }) : null,
  }));
  duel.hand.player = hand.map((id) => makeInstance(id, 'player'));
  duel.hand.enemy = enemyHand.map((id) => makeInstance(id, 'enemy'));
  duel.phase = phase;
  duel.result = result;
  duel.log = 'Wave Dancer splashes the neighbouring lanes!';
  duel.stats = { played: 9, damageDealt: 13, damageTaken: 6, kills: 4 };
  snapPositions(duel);
  G.banner = null;
  return duel;
}

function setupShot(name) {
  G.frozen = true;
  G.t = 2.35;
  if (name === 'title') {
    G.scene = 'title';
    G.save = { unlocked: 3, wins: 7, losses: 2, bestRounds: 6, muted: true };
  } else if (name === 'cover') {
    const duel = stageDuel({
      round: 5, energy: 4, life: [14, 11],
      lanes: [
        [['lantern-fox', 5, 2], ['ember-drummer', 3, 2]],
        [['granite-turtle', 2, 6], ['magma-mask', 5, 5, true]],
        [['wave-dancer', 5, 4], ['river-crane', 2, 1]],
      ],
      hand: ['cinder-sprite', 'tide-bell', 'storm-dancer', 'mountain-monk', 'pyre-serpent'],
      enemyHand: ['breeze-sparrow', 'pebble-pup', 'flame-kite', 'paper-crane'],
    });
    duel.lanes[2].player.lunge = 0.2;
    duel.lanes[0].enemy.shakeT = 0.2;
    duel.selected = 1;
    floater(LANE_X[2] + 34, ENEMY_LANE_Y + 66, '-5', '#ff7a6b', 38);
    floater(LANE_X[0] + 34, ENEMY_LANE_Y + 70, '-3', '#ff7a6b', 34);
    floater(LANE_X[1], ENEMY_LANE_Y + 62, 'BLOCKED', '#9fd4ff', 25);
    floater(LANE_X[1] + 46, PLAYER_LANE_Y + 74, '-5', '#ff7a6b', 32);
    for (const f of G.floaters) f.age = 0.3;
    burst(LANE_X[2], ENEMY_LANE_Y + 80, '#2470c9', 22, 200);
    burst(LANE_X[0], ENEMY_LANE_Y + 80, '#e8492f', 18, 190);
    burst(LANE_X[1], PLAYER_LANE_Y + 80, '#c98a1d', 14, 170);
    for (const p of G.particles) { p.age = p.life * 0.35; p.x += p.vx * 0.22; p.y += p.vy * 0.22; }
  } else if (name === 'victory' || name === 'defeat') {
    const win = name === 'victory';
    const duel = stageDuel({
      round: win ? 7 : 8, energy: 2, life: win ? [9, 0] : [0, 6],
      lanes: [
        [['lantern-fox', 5, 2], null],
        [['granite-turtle', 2, 5], ['ember-drummer', 3, 2]],
        [['wave-dancer', 5, 3], null],
      ],
      hand: ['cinder-sprite', 'tide-bell', 'mountain-monk'],
      enemyHand: ['breeze-sparrow', 'pebble-pup'],
      phase: 'over', result: win ? 'win' : 'lose',
    });
    duel.saved = true;
    if (win) {
      confetti(150);
      for (const p of G.particles) { p.y += 180 + Math.random() * 380; p.age = p.life * 0.3; }
    }
  }
}

// ------------------------------------------------------------------- loop
let lastTime = performance.now();
let framesRendered = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!G.frozen) update(dt);
  render();
  framesRendered++;
  if (SHOT && framesRendered >= 3) window.__shotReady = true;
  requestAnimationFrame(frame);
}

if (SHOT) setupShot(SHOT);
requestAnimationFrame(frame);

// Read-only hooks for automated playtesting (state + clickable areas).
window.__lantern = {
  snapshot() {
    const duel = G.duel;
    return {
      scene: G.scene,
      overlay: G.overlay,
      phase: duel ? duel.phase : null,
      round: duel ? duel.round : null,
      life: duel ? { ...duel.life } : null,
      energy: duel ? { ...duel.energy } : null,
      maxEnergy: duel ? duel.maxEnergy : null,
      hand: duel ? duel.hand.player.map((c) => ({ name: c.def.name, cost: c.def.cost })) : [],
      enemyHand: duel ? duel.hand.enemy.length : 0,
      lanes: duel ? duel.lanes.map((l) => ({
        player: l.player ? l.player.def.name : null,
        enemy: l.enemy ? l.enemy.def.name : null,
      })) : [],
      selected: duel ? duel.selected : null,
      result: duel ? duel.result : null,
      log: duel ? duel.log : null,
      save: { ...G.save },
    };
  },
  areas() { return G.areas.map((a) => ({ ...a })); },
};
