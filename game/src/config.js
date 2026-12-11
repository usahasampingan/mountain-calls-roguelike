// config.js — every fixed number and name the mountain pass is built from.
// One job: constants. No logic lives here, so tuning the game means editing
// this file only.

export const MAP_W = 78;
export const MAP_H = 32;

// The pass is a 3x3 grid of regions. Region r sits at column r%3, row (r/3)|0.
export const REGION_COLS = 3;
export const REGION_ROWS = 3;
export const REGION_W = 26;
export const REGION_H = 10;
export const REGION_COUNT = 9;

// The spine is the main road from the trailhead (region 1) to the summit
// (region 9): right, right, down, down. Its four gates carry the hazards.
export const SPINE = [0, 1, 2, 5, 8];

// Hazard glyphs and the gear that opens each one.
export const HAZARDS = {
  chasm: { glyph: '=', gear: 'rope', name: 'chasm' },
  ice: { glyph: ',', gear: 'crampons', name: 'black ice' },
  wind: { glyph: '^', gear: 'cloak', name: 'cutting wind' },
};
// Spine gates in order: 1->2 chasm, 2->3 ice, 3->6 dark, 6->9 wind.
export const SPINE_GATE_HAZARDS = ['chasm', 'ice', 'dark', 'wind'];
export const DARK_REGION = 5; // region 6, the lightless stair

export const REGION_NAMES = [
  'Trailhead Meadow', 'Goat Track', 'Pine Shelf',
  'Old Quarry', 'Hollow Crag', 'Lightless Stair',
  'Frost Hollow', 'Shepherds\' Rest', 'Summit Shrine',
];

// Gear: glyph on the map, display name, one-line use.
export const GEAR = {
  rope: { glyph: 'o', name: 'Rope', use: 'crosses chasms; snares a foe in a fight' },
  crampons: { glyph: 'n', name: 'Crampons', use: 'grip on black ice' },
  lantern: { glyph: 'L', name: 'Lantern', use: 'lights the Lightless Stair' },
  cloak: { glyph: 'k', name: 'Storm Cloak', use: 'shrugs off the cutting wind' },
  torch: { glyph: 'T', name: 'Torch', use: 'breaks the curse; drives off beasts' },
  sword: { glyph: '/', name: 'Climber\'s Sword', use: '+2 damage in a fight' },
  rations: { glyph: '%', name: 'Rations', use: 'eat to heal 5 (key E in a fight)' },
};

// Where each piece of gear waits, so the road is always passable:
// the gear for a gate lies in the region before that gate.
export const GEAR_PLACEMENT = [
  { gear: 'rope', region: 0 },
  { gear: 'crampons', region: 1 },
  { gear: 'lantern', region: 2 },
  { gear: 'cloak', region: 5 },
  { gear: 'sword', region: 3 },
  { gear: 'torch', region: 4 },
  { gear: 'rations', region: 1 },
  { gear: 'rations', region: 4 },
  { gear: 'rations', region: 7 },
];

// Foes. damage is the hit range, hp the staying power.
export const FOES = {
  imp: { glyph: 'g', name: 'crag imp', hp: 4, dmg: [1, 2], regions: [1, 2, 3] },
  wolf: { glyph: 'w', name: 'mountain wolf', hp: 5, dmg: [2, 3], regions: [2, 3, 4, 5] },
  bandit: { glyph: 'b', name: 'ridge bandit', hp: 6, dmg: [2, 3], regions: [4, 5, 6, 7] },
  wraith: { glyph: 'v', name: 'snow wraith', hp: 7, dmg: [3, 4], regions: [6, 7, 8] },
  beast: { glyph: 'B', name: 'the Pale Beast', hp: 14, dmg: [4, 5], regions: [8] },
};

// The three quests, one per seed. targetGlyph is drawn on the summit floor.
export const QUESTS = {
  relic: {
    name: 'Recover the Sun Relic',
    targetGlyph: '*',
    targetName: 'the Sun Relic',
    doneLine: 'You lift the Sun Relic. It is warm as a coal. Now get back down.',
  },
  curse: {
    name: 'Break the Mountain Curse',
    targetGlyph: 'Y',
    targetName: 'the Cursed Idol',
    doneLine: 'The idol cracks. The curse lifts like fog off the pass.',
  },
  beast: {
    name: 'Drive Out the Pale Beast',
    targetGlyph: 'B',
    targetName: 'the Pale Beast',
    doneLine: 'The Pale Beast is driven off. The summit is quiet again.',
  },
};

export const PLAYER_MAX_HP = 20;
export const PLAYER_DMG = [2, 4]; // +2 with the sword
export const SNEAK_CHANCE = 0.65;
export const RATION_HEAL = 5;
export const IDOL_SMASH_DMG = 4;
export const WIND_DMG = 1;
export const SNARE_TURNS = 5;
