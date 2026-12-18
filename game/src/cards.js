// Lantern Duel — card pool, suits, rivals and deck building.
// Every card is an original festival-night creature or object; all art is
// drawn from vector shapes in art.js, keyed by the `icon` name below.

export const SUITS = {
  ember: { name: 'Ember', shape: 'flame',   main: '#e8492f', deep: '#8f1f12', soft: '#ffb37a', ink: '#fff3e4' },
  tide:  { name: 'Tide',  shape: 'wave',    main: '#2470c9', deep: '#123a6e', soft: '#9fd4ff', ink: '#eaf6ff' },
  gale:  { name: 'Gale',  shape: 'spiral',  main: '#159a7c', deep: '#0a5546', soft: '#a7ecd2', ink: '#eafff6' },
  stone: { name: 'Stone', shape: 'diamond', main: '#c98a1d', deep: '#6e4a0d', soft: '#ffd98a', ink: '#fff8e6' },
};

export const KEYWORDS = {
  shield: { name: 'Shield', text: 'Blocks the first hit it takes.' },
  swift:  { name: 'Swift',  text: 'Strikes first in its lane.' },
  splash: { name: 'Splash', text: 'Neighbours take 2 when it strikes.' },
  drain:  { name: 'Drain',  text: 'Damage dealt heals your hero.' },
  surge:  { name: 'Surge',  text: '+2 Attack when played.' },
  guard:  { name: 'Guard',  text: 'Neighbouring allies take 1 less.' },
  rally:  { name: 'Rally',  text: 'When played, neighbours +1 ATK.' },
  mend:   { name: 'Mend',   text: 'Heal your hero 3 when played.' },
};

// id, name, suit, cost, attack, health, keyword, rarity, icon, flavour
const RAW = [
  ['cinder-sprite',  'Cinder Sprite',   'ember', 1, 2, 1, 'swift',  'common', 'flame',   'First to the festival, first to the fight.'],
  ['lantern-fox',    'Lantern Fox',     'ember', 2, 3, 2, 'surge',  'common', 'fox',     'It carries its own little sunrise.'],
  ['ember-drummer',  'Ember Drummer',   'ember', 3, 3, 3, 'splash', 'rare',   'drum',    'Every beat throws sparks.'],
  ['flame-kite',     'Flame Kite',      'ember', 4, 4, 3, 'swift',  'rare',   'kite',    'It dives before the wind decides.'],
  ['magma-mask',     'Magma Mask',      'ember', 5, 5, 5, 'shield', 'rare',   'mask',    'The dancer behind it never blinks.'],
  ['pyre-serpent',   'Pyre Serpent',    'ember', 7, 8, 6, 'splash', 'epic',   'serpent', 'The bonfire learned to swim.'],

  ['puddle-sprite',  'Puddle Sprite',   'tide', 1, 1, 3, 'drain',  'common', 'drop',    'Small, patient, always thirsty.'],
  ['river-crane',    'River Crane',     'tide', 2, 2, 3, 'swift',  'common', 'crane',   'It strikes between ripples.'],
  ['tide-bell',      'Tide Bell',       'tide', 3, 2, 5, 'guard',  'rare',   'bell',    'Its toll steadies the whole shore.'],
  ['mist-boatman',   'Mist Boatman',    'tide', 4, 3, 5, 'drain',  'rare',   'boat',    'He ferries strength back to you.'],
  ['wave-dancer',    'Wave Dancer',     'tide', 5, 5, 4, 'splash', 'rare',   'wave',    'One step, three splashes.'],
  ['abyss-lantern',  'Abyss Lantern',   'tide', 7, 6, 9, 'drain',  'epic',   'lantern', 'A light the deep sea keeps for itself.'],

  ['breeze-sparrow', 'Breeze Sparrow',  'gale', 1, 2, 2, 'swift',  'common', 'bird',    'Gone before the lanterns sway.'],
  ['paper-crane',    'Paper Crane',     'gale', 2, 2, 2, 'rally',  'common', 'crane',   'A wish that lifts its neighbours.'],
  ['kite-runner',    'Kite Runner',     'gale', 3, 4, 2, 'swift',  'rare',   'kite',    'Faster than its own shadow.'],
  ['wind-chime',     'Wind Chime',      'gale', 4, 3, 5, 'rally',  'rare',   'chime',   'Its song sharpens every blade nearby.'],
  ['storm-dancer',   'Storm Dancer',    'gale', 5, 6, 3, 'surge',  'rare',   'spiral',  'She arrives already spinning.'],
  ['sky-whale',      'Sky Whale',       'gale', 7, 7, 8, 'splash', 'epic',   'whale',   'Clouds part when it exhales.'],

  ['pebble-pup',     'Pebble Pup',      'stone', 1, 1, 4, 'guard',  'common', 'pup',     'Loyal, round, surprisingly heavy.'],
  ['stone-lantern',  'Stone Lantern',   'stone', 2, 1, 6, 'guard',  'common', 'lantern', 'It has guarded this path for a century.'],
  ['mountain-monk',  'Mountain Monk',   'stone', 3, 3, 4, 'mend',   'rare',   'monk',    'Tea first. Then, perhaps, mercy.'],
  ['granite-turtle', 'Granite Turtle',  'stone', 4, 2, 8, 'guard',  'rare',   'turtle',  'The festival moves around it.'],
  ['amber-golem',    'Amber Golem',     'stone', 6, 6, 7, 'shield', 'rare',   'golem',   'Ancient light, set in stone.'],
  ['old-mountain',   'Old Mountain Spirit', 'stone', 7, 7, 10, 'guard', 'epic', 'mountain', 'It woke up for the fireworks.'],
];

export const CARDS = RAW.map(([id, name, suit, cost, atk, hp, keyword, rarity, icon, flavour]) =>
  ({ id, name, suit, cost, atk, hp, keyword, rarity, icon, flavour }));
export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// The five Festival Ladder rivals, in order. `bias` weights their deck
// toward one suit; `skill` 0..1 is how rarely the AI makes a mistake.
export const RIVALS = [
  { name: 'Pip',    title: 'Lantern Apprentice', suit: 'gale',  life: 18, skill: 0.25, power: 0.7,
    colours: ['#159a7c', '#a7ecd2', '#f2c79b'], hat: 'cap',
    taunt: 'I lit every lantern on this street!' },
  { name: 'Maren',  title: 'Tide Caller',        suit: 'tide',  life: 20, skill: 0.5,  power: 0.9,
    colours: ['#2470c9', '#9fd4ff', '#e8b48f'], hat: 'hood',
    taunt: 'The river always collects its due.' },
  { name: 'Boro',   title: 'Stone Warden',       suit: 'stone', life: 22, skill: 0.65, power: 1.0,
    colours: ['#c98a1d', '#ffd98a', '#c98d64'], hat: 'helm',
    taunt: 'Move me, if the mountain lets you.' },
  { name: 'Sable',  title: 'Ember Dancer',       suit: 'ember', life: 24, skill: 0.8,  power: 1.1,
    colours: ['#e8492f', '#ffb37a', '#8a5a3b'], hat: 'mask',
    taunt: 'Careful, darling. I burn bright.' },
  { name: 'The Lantern Keeper', title: 'Keeper of Four Suits', suit: 'ember', life: 26, skill: 0.95, power: 1.25,
    colours: ['#5b3a9e', '#c9a7ff', '#e8c39b'], hat: 'crown',
    taunt: 'Four suits. One flame. Show me yours.' },
];

export const DIFFICULTIES = {
  novice: { name: 'Novice', life: 18, skill: 0.2,  power: 0.7,  blurb: 'A gentle first duel' },
  adept:  { name: 'Adept',  life: 20, skill: 0.6,  power: 1.0,  blurb: 'A fair festival fight' },
  master: { name: 'Master', life: 22, skill: 0.95, power: 1.2,  blurb: 'No mistakes, big lanterns' },
};

// Build a 20-card deck. `power` shifts the cost curve: weak decks are full
// of cheap commons, strong decks carry more rares and epics. `biasSuit`
// (optional) makes about half the deck that suit.
export function buildDeck(rng, power = 1, biasSuit = null) {
  const deck = [];
  const weights = CARDS.map((c) => {
    let w = c.rarity === 'epic' ? 0.35 : c.rarity === 'rare' ? 1 : 1.7;
    // Power slides weight from cheap cards toward expensive ones.
    w *= Math.pow(1 + (power - 1) * 0.55, c.cost - 3);
    if (biasSuit && c.suit === biasSuit) w *= 2.6;
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  const counts = {};
  while (deck.length < 20) {
    let r = rng() * total;
    let pick = CARDS[CARDS.length - 1];
    for (let i = 0; i < CARDS.length; i++) {
      r -= weights[i];
      if (r <= 0) { pick = CARDS[i]; break; }
    }
    if ((counts[pick.id] || 0) >= 3) continue; // at most three copies
    counts[pick.id] = (counts[pick.id] || 0) + 1;
    deck.push(pick.id);
  }
  // Guarantee a playable opening: at least five cards costing 2 or less.
  let cheap = deck.filter((id) => CARD_BY_ID[id].cost <= 2).length;
  const cheapPool = CARDS.filter((c) => c.cost <= 2);
  for (let i = deck.length - 1; i >= 0 && cheap < 5; i--) {
    if (CARD_BY_ID[deck[i]].cost > 2) {
      deck[i] = cheapPool[Math.floor(rng() * cheapPool.length)].id;
      cheap++;
    }
  }
  // Fisher–Yates with the seeded rng.
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// Deterministic PRNG so ?seed=N reproduces a duel exactly.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
