// world.js — one job: the mountain itself. It builds a seeded pass of nine
// connected regions, runs the turn rules (movement, hazards, gear, foes),
// holds the one quest and its true clue, and changes the pass behind the
// player once the quest is done. It knows nothing about the DOM.

import {
  MAP_W, MAP_H, REGION_COLS, REGION_ROWS, REGION_W, REGION_H,
  REGION_COUNT, SPINE, SPINE_GATE_HAZARDS, DARK_REGION, REGION_NAMES,
  GEAR, GEAR_PLACEMENT, FOES, QUESTS, PLAYER_MAX_HP, PLAYER_DMG,
  SNEAK_CHANCE, RATION_HEAL, IDOL_SMASH_DMG, WIND_DMG, SNARE_TURNS,
} from './config.js';
import { makeRng, int, pick, shuffle } from './random.js';

// Region index from map coordinates.
export function regionAt(x, y) {
  const col = Math.min(REGION_COLS - 1, Math.max(0, Math.floor(x / REGION_W)));
  const row = Math.min(REGION_ROWS - 1, Math.max(0, Math.floor(y / REGION_H)));
  return row * REGION_COLS + col;
}

function regionBounds(r) {
  const col = r % REGION_COLS;
  const row = Math.floor(r / REGION_COLS);
  return { x0: col * REGION_W + 1, y0: row * REGION_H + 1, x1: (col + 1) * REGION_W - 2, y1: (row + 1) * REGION_H - 2 };
}

// ---- building the pass -------------------------------------------------

function emptyGrid() {
  const g = [];
  for (let y = 0; y < MAP_H; y++) g.push(new Array(MAP_W).fill(' '));
  return g;
}

// Carve an L corridor between two room centres, remembering every tile.
// It cuts through void and through room walls alike, so every region is
// reachable from every other.
function carveCorridor(grid, ax, ay, bx, by, path) {
  let x = ax;
  let y = ay;
  const stepX = bx > ax ? 1 : -1;
  while (x !== bx) {
    if (grid[y][x] !== '.') grid[y][x] = '.';
    path.push({ x, y });
    x += stepX;
  }
  const stepY = by > ay ? 1 : -1;
  while (y !== by) {
    if (grid[y][x] !== '.') grid[y][x] = '.';
    path.push({ x, y });
    y += stepY;
  }
  if (grid[y][x] !== '.') grid[y][x] = '.';
  path.push({ x, y });
}

export function createGame(seed) {
  const rng = makeRng(seed);
  const questType = ['relic', 'curse', 'beast'][Number(hashNum(seed)) % 3];
  const quest = QUESTS[questType];
  const grid = emptyGrid();
  const regions = [];
  const centres = [];

  // One room per region, random rectangle inside its bounds.
  for (let r = 0; r < REGION_COUNT; r++) {
    const b = regionBounds(r);
    const rw = int(rng, 10, b.x1 - b.x0);
    const rh = int(rng, 5, b.y1 - b.y0);
    const rx = int(rng, b.x0, b.x1 - rw + 1);
    const ry = int(rng, b.y0, b.y1 - rh + 1);
    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) grid[y][x] = '.';
    }
    // Room walls: a '#' ring around the floor.
    for (let x = rx - 1; x <= rx + rw; x++) {
      if (grid[ry - 1] && grid[ry - 1][x] === ' ') grid[ry - 1][x] = '#';
      if (grid[ry + rh] && grid[ry + rh][x] === ' ') grid[ry + rh][x] = '#';
    }
    for (let y = ry - 1; y <= ry + rh; y++) {
      if (grid[y] && grid[y][rx - 1] === ' ') grid[y][rx - 1] = '#';
      if (grid[y] && grid[y][rx + rw] === ' ') grid[y][rx + rw] = '#';
    }
    const cx = rx + (rw >> 1);
    const cy = ry + (rh >> 1);
    centres.push({ x: cx, y: cy });
    regions.push({ ...b, cx, cy, name: REGION_NAMES[r], dark: r === DARK_REGION });
  }

  // Corridors between neighbouring regions (right and down), and remember
  // each corridor's tiles so the spine gates can be marked with hazards.
  const corridors = {};
  const link = (a, b) => {
    const path = [];
    carveCorridor(grid, centres[a].x, centres[a].y, centres[b].x, centres[b].y, path);
    corridors[`${a}-${b}`] = path;
    corridors[`${b}-${a}`] = path;
  };
  for (let r = 0; r < REGION_COUNT; r++) {
    if (r % REGION_COLS < REGION_COLS - 1) link(r, r + 1);
    if (r + REGION_COLS < REGION_COUNT) link(r, r + REGION_COLS);
  }

  // Spine gates: mark the middle of each spine corridor with its hazard.
  // The dark gate is region 6 itself, not a tile.
  const gateTiles = {};
  for (let i = 0; i < SPINE.length - 1; i++) {
    const a = SPINE[i];
    const b = SPINE[i + 1];
    const hazard = SPINE_GATE_HAZARDS[i];
    const path = corridors[`${a}-${b}`];
    const mid = path[Math.floor(path.length / 2)];
    if (hazard === 'chasm') {
      const tiles = [mid, path[Math.floor(path.length / 2) - 1], path[Math.floor(path.length / 2) + 1]].filter(Boolean);
      for (const t of tiles) grid[t.y][t.x] = '=';
      gateTiles[`${a}-${b}`] = { hazard, tiles };
    } else if (hazard === 'ice') {
      const tiles = [mid, path[Math.floor(path.length / 2) - 1], path[Math.floor(path.length / 2) + 1]].filter(Boolean);
      for (const t of tiles) grid[t.y][t.x] = ',';
      gateTiles[`${a}-${b}`] = { hazard, tiles };
    } else if (hazard === 'wind') {
      const tiles = [mid, path[Math.floor(path.length / 2) - 1], path[Math.floor(path.length / 2) + 1]].filter(Boolean);
      for (const t of tiles) grid[t.y][t.x] = '^';
      gateTiles[`${a}-${b}`] = { hazard, tiles };
    } else {
      gateTiles[`${a}-${b}`] = { hazard: 'dark', tiles: [mid] };
    }
  }

  // Gear on the floor, in its region's room, before the gate it opens.
  // It must land on real floor, never on void or a wall.
  const floorIn = (r) => {
    const b = regionBounds(r);
    const spots = [];
    for (let y = b.y0; y <= b.y1; y++) {
      for (let x = b.x0; x <= b.x1; x++) {
        if (grid[y][x] === '.') spots.push({ x, y });
      }
    }
    return spots;
  };
  const items = [];
  for (const place of GEAR_PLACEMENT) {
    const spots = floorIn(place.region);
    const spot = spots.length ? pick(rng, spots) : { x: centres[place.region].x, y: centres[place.region].y };
    items.push({ x: spot.x, y: spot.y, gear: place.gear });
  }

  // The quest target waits in the summit room (region 9).
  const summit = regions[8];
  const questTile = { x: summit.cx, y: summit.cy };
  if (questType !== 'beast') {
    grid[questTile.y][questTile.x] = quest.targetGlyph;
  }

  // Foes: one or two per region past the trailhead, types fit the height.
  const enemies = [];
  const foeKinds = Object.keys(FOES).filter((k) => k !== 'beast');
  for (let r = 1; r < REGION_COUNT; r++) {
    const spots = floorIn(r);
    const count = int(rng, 1, 2);
    for (let i = 0; i < count; i++) {
      const fitting = foeKinds.filter((k) => FOES[k].regions.includes(r));
      const kind = pick(rng, fitting.length ? fitting : foeKinds);
      const def = FOES[kind];
      const spot = spots.length ? pick(rng, spots) : { x: centres[r].x, y: centres[r].y };
      let { x, y } = spot;
      if (x === questTile.x && y === questTile.y) x += 1;
      enemies.push({ x, y, kind, name: def.name, glyph: def.glyph, hp: def.hp, maxHp: def.hp, dmg: def.dmg, snared: 0 });
    }
  }
  // The beast, when it is the quest, stands on the summit itself.
  if (questType === 'beast') {
    const def = FOES.beast;
    enemies.push({ x: questTile.x, y: questTile.y, kind: 'beast', name: def.name, glyph: def.glyph, hp: def.hp, maxHp: def.hp, dmg: def.dmg, snared: 0, boss: true });
  }

  // The true clue: it names the target, its region and the gear the road needs.
  const hazardNames = ['a chasm', 'black ice', 'the lightless dark', 'the cutting wind'];
  const clue = `CLUE — ${quest.targetName} waits in REGION 9, the Summit Shrine, past ${hazardNames.join(', ')}. Carry rope, crampons, lantern and cloak.`;

  const start = { x: centres[0].x, y: centres[0].y };
  const game = {
    seed: String(seed),
    rng,
    grid,
    regions,
    centres,
    corridors,
    gateTiles,
    items,
    enemies,
    questTile,
    questType,
    quest,
    clue,
    player: { x: start.x, y: start.y, hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP, gear: [], kills: 0, drivenOff: 0, turns: 0 },
    start,
    phase: 'play', // play | encounter | won | dead
    encounter: null,
    prevPos: null,
    changed: false,
    changeNote: '',
    log: [`Seed ${seed}. ${quest.name}.`, 'The mountain calls. Find the way up.'],
    visited: new Set([0]),
    causeOfDeath: '',
    stats: { moves: 0, fights: 0, sneaks: 0, retreats: 0 },
  };
  return game;
}

function hashNum(seed) {
  let h = 0;
  for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

// ---- queries -------------------------------------------------------------

export function tileAt(game, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return '#';
  return game.grid[y][x];
}

export function hasGear(game, gear) {
  return game.player.gear.includes(gear);
}

export function enemyAt(game, x, y) {
  return game.enemies.find((e) => e.x === x && e.y === y) || null;
}

export function itemAt(game, x, y) {
  return game.items.find((it) => it.x === x && it.y === y) || null;
}

export function isWalkable(game, x, y, forEnemy) {
  const t = tileAt(game, x, y);
  if (t === '#' || t === ' ' || t === 'X') return false;
  if (t === '=' && !hasGear(game, 'rope')) return false;
  if (forEnemy && enemyAt(game, x, y)) return false;
  return true;
}

export function log(game, msg) {
  game.log.push(msg);
  if (game.log.length > 40) game.log.shift();
}

// ---- the turn ------------------------------------------------------------

function endTurn(game) {
  game.player.turns++;
  game.stats.moves++;
  moveEnemies(game);
  checkDeath(game);
}

function checkDeath(game) {
  if (game.player.hp <= 0 && game.phase === 'play') {
    game.player.hp = 0;
    game.phase = 'dead';
    game.causeOfDeath = game.causeOfDeath || 'Your strength gave out on the mountain.';
    log(game, 'You fall. The mountain keeps your bones.');
  }
}

// Foes step toward the player when close, and strike when they reach you.
function moveEnemies(game) {
  for (const e of game.enemies) {
    if (e.snared > 0) {
      e.snared--;
      continue;
    }
    const dist = Math.abs(e.x - game.player.x) + Math.abs(e.y - game.player.y);
    if (dist > 7 || dist <= 1) {
      if (dist === 1) {
        const dmg = int(game.rng, e.dmg[0], e.dmg[1]);
        game.player.hp -= dmg;
        log(game, `${cap(e.name)} strikes you for ${dmg}.`);
        if (game.player.hp <= 0) game.causeOfDeath = `Slain by ${e.name}.`;
      }
      continue;
    }
    const dx = Math.sign(game.player.x - e.x);
    const dy = Math.sign(game.player.y - e.y);
    const options = [];
    if (dx !== 0) options.push({ x: e.x + dx, y: e.y });
    if (dy !== 0) options.push({ x: e.x, y: e.y + dy });
    for (const step of shuffle(game.rng, options)) {
      if (step.x === game.player.x && step.y === game.player.y) continue;
      if (isWalkable(game, step.x, step.y, true)) {
        e.x = step.x;
        e.y = step.y;
        break;
      }
    }
  }
}

function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function afterStep(game) {
  const p = game.player;
  const region = regionAt(p.x, p.y);
  if (!game.visited.has(region)) {
    game.visited.add(region);
    log(game, `Region ${region + 1}/9 — ${game.regions[region].name}.`);
    if (game.regions[region].dark && !hasGear(game, 'lantern')) {
      log(game, 'Pitch dark here. Something moves unseen — a lantern would help.');
    }
  }
  // Pick up gear lying on the floor.
  const it = itemAt(game, p.x, p.y);
  if (it) {
    game.items = game.items.filter((i) => i !== it);
    game.player.gear.push(it.gear);
    log(game, `You take the ${GEAR[it.gear].name} — ${GEAR[it.gear].use}.`);
  }
  // The quest, when its tile is reached.
  if (p.x === game.questTile.x && p.y === game.questTile.y && !game.quest.done && game.questType !== 'beast') {
    if (game.questType === 'relic') {
      game.quest.done = true;
      log(game, game.quest.doneLine);
      changeThePass(game);
    } else if (game.questType === 'curse') {
      if (hasGear(game, 'torch')) {
        game.quest.done = true;
        log(game, 'You set the torch to the idol. ' + game.quest.doneLine);
        changeThePass(game);
      } else {
        game.player.hp -= IDOL_SMASH_DMG;
        game.quest.done = true;
        log(game, `No torch — you smash the idol bare-handed (-${IDOL_SMASH_DMG} HP). ` + game.quest.doneLine);
        if (game.player.hp <= 0) game.causeOfDeath = 'The curse took you with it as the idol broke.';
        changeThePass(game);
      }
    }
  }
  // Home again with the quest done: the run is won.
  if (game.quest.done && p.x === game.start.x && p.y === game.start.y) {
    game.phase = 'won';
    log(game, 'You are home. The pass is yours.');
  }
}

// Eat rations outside a fight: heal 5, spend a turn. Returns false when
// there is nothing to eat or nothing to heal.
export function eatRations(game) {
  if (game.phase !== 'play') return false;
  const p = game.player;
  if (!hasGear(game, 'rations') || p.hp >= p.maxHp) return false;
  p.gear.splice(p.gear.indexOf('rations'), 1);
  p.hp = Math.min(p.maxHp, p.hp + RATION_HEAL);
  log(game, `You eat rations. +${RATION_HEAL} HP — now ${p.hp}/${p.maxHp}.`);
  endTurn(game);
  return true;
}

// Move the player one tile. Returns true when a turn was spent.
export function movePlayer(game, dx, dy) {
  if (game.phase !== 'play') return false;
  const p = game.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  game.prevPos = { x: p.x, y: p.y };
  const foe = enemyAt(game, nx, ny);
  if (foe) {
    openEncounter(game, foe);
    return false;
  }
  const t = tileAt(game, nx, ny);
  if (t === '#' || t === ' ' || t === 'X') {
    if (t === 'X') log(game, 'Rubble blocks the way — the rockfall sealed this road.');
    return false;
  }
  if (t === '=' && !hasGear(game, 'rope')) {
    log(game, 'A chasm yawns across the path. You need a rope to cross.');
    return false;
  }
  p.x = nx;
  p.y = ny;
  if (t === '^' && !hasGear(game, 'cloak')) {
    p.hp -= WIND_DMG;
    log(game, `The cutting wind bites (-${WIND_DMG} HP). A storm cloak would stop it.`);
    if (p.hp <= 0) game.causeOfDeath = 'The wind on the high pass took the last of your warmth.';
  }
  // Black ice: without crampons you slide on in the same direction.
  if (t === ',' && !hasGear(game, 'crampons')) {
    let slides = 0;
    while (slides < 3) {
      const sx = p.x + dx;
      const sy = p.y + dy;
      if (tileAt(game, sx, sy) !== ',' || enemyAt(game, sx, sy)) break;
      p.x = sx;
      p.y = sy;
      slides++;
    }
    if (slides > 0) log(game, 'Black ice! You slide onward.');
  }
  afterStep(game);
  if (game.phase === 'play') endTurn(game);
  else checkDeath(game);
  return true;
}

// ---- encounters ----------------------------------------------------------

export function openEncounter(game, foe) {
  game.phase = 'encounter';
  game.encounter = {
    foe,
    lines: [`A ${foe.name} bars the way! HP ${foe.hp}/${foe.maxHp}. The ground here is ${terrainNote(game)}.`, 'Choose: [1] Fight  [2] Sneak  [3] Use gear  [4] Retreat'],
    gearOpen: false,
  };
  log(game, `A ${foe.name} bars the way.`);
}

function terrainNote(game) {
  const p = game.player;
  const t = tileAt(game, p.x, p.y);
  if (t === ',') return 'black ice — footing is treacherous';
  if (t === '^') return 'open wind — the cold bites';
  if (game.regions[regionAt(p.x, p.y)].dark) return 'darkness — the foe is half-seen';
  return 'open ground';
}

function closeEncounter(game) {
  game.phase = 'play';
  game.encounter = null;
}

function foeStrike(game, foe, bonus) {
  const dmg = int(game.rng, foe.dmg[0], foe.dmg[1]) + (bonus || 0);
  game.player.hp -= dmg;
  return dmg;
}

// One choice inside an encounter. key is '1'..'4', or 't'/'r'/'e' for gear.
export function encounterChoice(game, key) {
  if (game.phase !== 'encounter' || !game.encounter) return;
  const enc = game.encounter;
  const foe = enc.foe;
  const p = game.player;
  const say = (s) => enc.lines.push(s);

  if (key === '1') {
    game.stats.fights++;
    const bonus = hasGear(game, 'sword') ? 2 : 0;
    const dmg = int(game.rng, PLAYER_DMG[0], PLAYER_DMG[1]) + bonus;
    foe.hp -= dmg;
    say(`You strike for ${dmg}${bonus ? ' (sword +2)' : ''}. ${cap(foe.name)}: ${Math.max(0, foe.hp)}/${foe.maxHp} HP.`);
    if (foe.hp <= 0) {
      say(`${cap(foe.name)} falls.`);
      killFoe(game, foe);
      closeEncounter(game);
      endTurn(game);
      return;
    }
    const back = foeStrike(game, foe);
    say(`${cap(foe.name)} hits back for ${back}. You: ${Math.max(0, p.hp)}/${p.maxHp} HP.`);
    if (p.hp <= 0) {
      game.causeOfDeath = `Slain by ${foe.name}.`;
      game.phase = 'dead';
      game.encounter = null;
      log(game, 'You fall. The mountain keeps your bones.');
      return;
    }
    endTurn(game);
    return;
  }

  if (key === '2') {
    game.stats.sneaks++;
    if (game.rng() < SNEAK_CHANCE) {
      // Slip past: swap places with the foe.
      const ox = p.x;
      const oy = p.y;
      p.x = foe.x;
      p.y = foe.y;
      foe.x = ox;
      foe.y = oy;
      say('You slip past unseen. The foe stares at empty air.');
      closeEncounter(game);
      endTurn(game);
    } else {
      const back = foeStrike(game, foe, 1);
      say(`Spotted! ${cap(foe.name)} catches you for ${back}. You: ${Math.max(0, p.hp)}/${p.maxHp} HP.`);
      if (p.hp <= 0) {
        game.causeOfDeath = `Slain by ${foe.name} while sneaking.`;
        game.phase = 'dead';
        game.encounter = null;
        return;
      }
      endTurn(game);
    }
    return;
  }

  if (key === '3') {
    enc.gearOpen = !enc.gearOpen;
    if (enc.gearOpen) {
      const opts = [];
      if (hasGear(game, 'torch')) opts.push('[T] Torch — drive off beast-kind');
      if (hasGear(game, 'rope')) opts.push('[R] Rope — snare the foe');
      if (hasGear(game, 'rations')) opts.push('[E] Eat rations — heal 5');
      say(opts.length ? 'Gear: ' + opts.join('  ') : 'You carry no gear that fits this foe. (Torch scares beasts, rope snares, rations heal.)');
    }
    return;
  }

  if (key === 't' && enc.gearOpen && hasGear(game, 'torch')) {
    if (foe.kind === 'wolf' || foe.kind === 'wraith' || foe.kind === 'beast') {
      say(`You thrust the torch forward. ${cap(foe.name)} recoils from the flame and flees.`);
      driveOffFoe(game, foe);
      closeEncounter(game);
      endTurn(game);
    } else {
      say(`The ${foe.name} only snarls at the flame. The torch does nothing here.`);
    }
    return;
  }

  if (key === 'r' && enc.gearOpen && hasGear(game, 'rope')) {
    foe.snared = SNARE_TURNS;
    say(`You loop the rope around ${foe.name}. It is snared for ${SNARE_TURNS} turns — walk away.`);
    closeEncounter(game);
    endTurn(game);
    return;
  }

  if (key === 'e' && enc.gearOpen && hasGear(game, 'rations')) {
    p.gear.splice(p.gear.indexOf('rations'), 1);
    p.hp = Math.min(p.maxHp, p.hp + RATION_HEAL);
    say(`You eat rations. +${RATION_HEAL} HP — now ${p.hp}/${p.maxHp}.`);
    endTurn(game);
    return;
  }

  if (key === '4') {
    game.stats.retreats++;
    say('You fall back. The foe presses after you.');
    closeEncounter(game);
    if (game.prevPos) {
      p.x = game.prevPos.x;
      p.y = game.prevPos.y;
    }
    endTurn(game);
    return;
  }
}

function removeFoe(game, foe) {
  game.enemies = game.enemies.filter((e) => e !== foe);
}

function killFoe(game, foe) {
  removeFoe(game, foe);
  game.player.kills++;
  log(game, `${cap(foe.name)} falls.`);
  if (foe.boss) {
    game.quest.done = true;
    log(game, game.quest.doneLine);
    changeThePass(game);
  } else if (game.rng() < 0.3) {
    game.items.push({ x: foe.x, y: foe.y, gear: 'rations' });
    log(game, 'It dropped rations.');
  }
}

function driveOffFoe(game, foe) {
  removeFoe(game, foe);
  game.player.drivenOff++;
  log(game, `${cap(foe.name)} is driven off.`);
  if (foe.boss) {
    game.quest.done = true;
    log(game, game.quest.doneLine);
    changeThePass(game);
  }
}

// ---- the pass changes ----------------------------------------------------

// Called the moment the quest is done: the old road seals, a new trail
// opens, and the foes shift. The way home is never the way up.
export function changeThePass(game) {
  if (game.changed) return;
  game.changed = true;
  // Rockfall seals the wind gate between region 6 and region 9.
  const gate = game.gateTiles['5-8'];
  if (gate) {
    for (const t of gate.tiles) game.grid[t.y][t.x] = 'X';
    const path = game.corridors['5-8'] || [];
    for (const t of path) {
      // Rubble never buries the quest tile or the ground under the player.
      if ((t.x === game.questTile.x && t.y === game.questTile.y) || (t.x === game.player.x && t.y === game.player.y)) continue;
      if (game.grid[t.y][t.x] === '.' && game.rng() < 0.25) game.grid[t.y][t.x] = 'X';
    }
  }
  // A new trail opens: Frost Hollow (region 7) straight to the summit.
  const a = game.centres[6];
  const b = game.centres[8];
  const trail = [];
  carveCorridor(game.grid, a.x, a.y, b.x, b.y, trail);
  for (const t of trail) {
    if (game.grid[t.y][t.x] === 'X') game.grid[t.y][t.x] = '.';
    if (game.grid[t.y][t.x] === ' ') game.grid[t.y][t.x] = '.';
  }
  game.corridors['6-8'] = trail;
  // Foes stir and move to new ground.
  const floor = [];
  for (let y = 1; y < MAP_H - 1; y++) {
    for (let x = 1; x < MAP_W - 1; x++) {
      if (game.grid[y][x] === '.' && !enemyAt(game, x, y) && !(x === game.player.x && y === game.player.y)) floor.push({ x, y });
    }
  }
  const moved = shuffle(game.rng, game.enemies).slice(0, 3);
  for (const e of moved) {
    const spot = floor.pop();
    if (spot) {
      e.x = spot.x;
      e.y = spot.y;
    }
  }
  game.changeNote = 'ROCKFALL! The old road is sealed — a new trail opens through Frost Hollow. Foes have moved.';
  log(game, 'ROCKFALL! The road behind you seals shut.');
  log(game, 'A new trail opens through Frost Hollow. Foes stir in the dark.');
}

// ---- pathfinding (for the screenshot autopilot) --------------------------

export function findPath(game, from, to) {
  // Breadth-first search over tiles the player can stand on with current gear.
  const key = (x, y) => `${x},${y}`;
  const prev = new Map();
  const seen = new Set([key(from.x, from.y)]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) {
      const path = [];
      let node = cur;
      while (node) {
        path.unshift(node);
        node = prev.get(key(node.x, node.y));
      }
      return path.slice(1);
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (seen.has(key(nx, ny))) continue;
      if (!isWalkable(game, nx, ny, false)) continue;
      if (enemyAt(game, nx, ny) && !(nx === to.x && ny === to.y)) continue;
      seen.add(key(nx, ny));
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}
