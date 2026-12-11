// shots.js — one job: stage the four screenshot scenes. It plays the real
// game — real movement, real pickups, real fights — with a small autopilot,
// so every screenshot is the game itself, not a mock-up. When the scene is
// set it sets window.__shotReady so the render script can shoot.

import { movePlayer, encounterChoice, eatRations, findPath, enemyAt, itemAt, tileAt, hasGear } from './world.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Walk toward a tile with the real rules, re-pathing every step because
// foes move. Stops early on a win or a death. If foes block every road,
// the autopilot bumps the nearest one and fights through instead of
// standing still forever. When stopOnEncounter is set, the walk freezes
// the instant an encounter opens — the choice menu stays on screen,
// untouched — instead of fighting it out; that is how the encounter
// screenshot is staged.
async function walkTo(game, redraw, target, stopOnEncounter = false) {
  for (let i = 0; i < 900; i++) {
    if (game.phase === 'encounter') {
      if (stopOnEncounter) return 'encounter';
      await resolveEncounter(game, redraw);
      continue;
    }
    if (game.phase !== 'play') return game.phase;
    if (game.player.x === target.x && game.player.y === target.y) return 'arrived';
    // Never walk past a foe standing next to you taking free blows:
    // turn and settle it first.
    const adjacent = game.enemies.find((e) => Math.abs(e.x - game.player.x) + Math.abs(e.y - game.player.y) === 1);
    if (adjacent) {
      movePlayer(game, Math.sign(adjacent.x - game.player.x), Math.sign(adjacent.y - game.player.y));
      redraw(game);
      await sleep(12);
      continue;
    }
    // Eat on the trail when hurt and carrying food.
    if (game.player.hp <= 10 && hasGear(game, 'rations')) {
      eatRations(game);
      redraw(game);
      await sleep(12);
      continue;
    }
    const path = findPath(game, game.player, target);
    if (!path || path.length === 0) {
      const foe = nearestFoe(game);
      if (!foe) return 'blocked';
      const step = stepToward(game, foe);
      if (!step) return 'blocked';
      movePlayer(game, step.dx, step.dy);
      redraw(game);
      await sleep(12);
      continue;
    }
    const step = path[0];
    movePlayer(game, Math.sign(step.x - game.player.x), Math.sign(step.y - game.player.y));
    redraw(game);
    await sleep(12);
  }
  return 'timeout';
}

function nearestFoe(game) {
  let best = null;
  let bestDist = Infinity;
  for (const foe of game.enemies) {
    const d = Math.abs(foe.x - game.player.x) + Math.abs(foe.y - game.player.y);
    if (d < bestDist) {
      bestDist = d;
      best = foe;
    }
  }
  return best;
}

// One step toward a tile: the axis with the larger gap first, never into
// a wall, void, rubble or a rope-less chasm. Stepping onto a foe is fine —
// that is how a fight starts.
function stepToward(game, target) {
  const p = game.player;
  const dx = Math.sign(target.x - p.x);
  const dy = Math.sign(target.y - p.y);
  const options = [];
  if (dx !== 0) options.push([dx, 0]);
  if (dy !== 0) options.push([0, dy]);
  if (Math.abs(target.x - p.x) < Math.abs(target.y - p.y)) options.reverse();
  for (const [sx, sy] of options) {
    const t = tileAt(game, p.x + sx, p.y + sy);
    if (t === '#' || t === ' ' || t === 'X') continue;
    if (t === '=' && !hasGear(game, 'rope')) continue;
    return { dx: sx, dy: sy };
  }
  return null;
}

// Fight an open encounter the cheap way: torch for beast-kind, rations
// when hurt, fists and sword otherwise.
async function resolveEncounter(game, redraw) {
  let guard = 0;
  while (game.phase === 'encounter' && guard++ < 80) {
    const foe = game.encounter.foe;
    if (game.player.hp <= 8 && hasGear(game, 'rations')) {
      if (!game.encounter.gearOpen) encounterChoice(game, '3');
      redraw(game);
      await sleep(12);
      encounterChoice(game, 'e');
    } else if ((foe.kind === 'wolf' || foe.kind === 'wraith' || foe.kind === 'beast') && hasGear(game, 'torch')) {
      if (!game.encounter.gearOpen) encounterChoice(game, '3');
      redraw(game);
      await sleep(12);
      encounterChoice(game, 't');
    } else {
      encounterChoice(game, '1');
    }
    redraw(game);
    await sleep(12);
  }
}

// Walk to the nearest foe and bump it, leaving the choice menu open.
// The walk stops the moment the first encounter opens — no option is
// picked and no fight is resolved — so the screenshot catches the
// tactical choice itself, with the player still standing.
async function stageEncounter(game, redraw) {
  for (let attempt = 0; attempt < 4; attempt++) {
    let best = null;
    let bestLen = Infinity;
    for (const foe of game.enemies) {
      const path = findPath(game, game.player, foe);
      if (path && path.length < bestLen) {
        bestLen = path.length;
        best = foe;
      }
    }
    if (!best) return;
    const result = await walkTo(game, redraw, best, true);
    if (result === 'encounter') return;
    if (result !== 'arrived') return;
    // We arrived on the foe's tile without a bump only if it moved away.
  }
}

// The full road: gather the gear in gate order, settle the quest, then
// walk part of the way home through the changed pass.
async function playQuest(game, redraw, stepsHome) {
  const gearOrder = ['rope', 'crampons', 'lantern', 'sword', 'torch', 'cloak'];
  for (const gear of gearOrder) {
    if (game.phase !== 'play') return;
    if (hasGear(game, gear)) continue;
    const it = game.items.find((i) => i.gear === gear);
    if (!it) continue;
    const result = await walkTo(game, redraw, it);
    if (result === 'encounter') await resolveEncounter(game, redraw);
    if (game.phase !== 'play') return;
  }
  // Settle the quest on the summit.
  if (game.phase === 'play') {
    const result = await walkTo(game, redraw, game.questTile);
    if (result === 'encounter') await resolveEncounter(game, redraw);
  }
  if (game.phase !== 'play' || !game.quest.done) return;
  // Walk home, but only a few steps, so the changed pass is on screen.
  let walked = 0;
  while (walked < stepsHome && game.phase === 'play') {
    const path = findPath(game, game.player, game.start);
    if (!path || path.length === 0) break;
    const step = path[0];
    movePlayer(game, Math.sign(step.x - game.player.x), Math.sign(step.y - game.player.y));
    redraw(game);
    await sleep(12);
    if (game.phase === 'encounter') await resolveEncounter(game, redraw);
    walked++;
  }
}

export async function stageShot(shot, game, redraw) {
  if (shot === 'start') {
    redraw(game);
  } else if (shot === 'encounter') {
    await stageEncounter(game, redraw);
  } else if (shot === 'return') {
    await playQuest(game, redraw, 12);
  } else if (shot === 'end') {
    await playQuest(game, redraw, 9999);
  } else {
    redraw(game);
  }
  redraw(game);
  window.__shotReady = true;
}
