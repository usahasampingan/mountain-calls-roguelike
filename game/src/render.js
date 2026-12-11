// render.js — one job: draw the game state into the page. It reads the
// world and writes DOM; it never changes the world. The map is a <pre> of
// coloured spans, the HUD is plain text panels, and the encounter and
// outcome are overlays on top of the map.

import { MAP_W, MAP_H, REGION_NAMES, GEAR, DARK_REGION } from './config.js';
import { regionAt, tileAt, enemyAt, itemAt, hasGear } from './world.js';

const $ = (id) => document.getElementById(id);

// What a tile looks like, and its colour class.
const TILE_CLASS = {
  '#': 'c-wall',
  '.': 'c-floor',
  '=': 'c-chasm',
  ',': 'c-ice',
  '^': 'c-wind',
  X: 'c-rubble',
  ' ': 'c-void',
};

function esc(ch) {
  return ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '&' ? '&amp;' : ch;
}

function mapHtml(game) {
  const rows = [];
  const dark = !hasGear(game, 'lantern');
  for (let y = 0; y < MAP_H; y++) {
    let row = '';
    for (let x = 0; x < MAP_W; x++) {
      const p = game.player;
      if (p.x === x && p.y === y) {
        row += '<span class="c-player">@</span>';
        continue;
      }
      const foe = enemyAt(game, x, y);
      if (foe) {
        // In the dark stair, foes you cannot see are not drawn.
        if (dark && regionAt(x, y) === DARK_REGION) {
          row += '<span class="c-dark">.</span>';
        } else {
          row += `<span class="c-foe">${esc(foe.glyph)}</span>`;
        }
        continue;
      }
      const it = itemAt(game, x, y);
      if (it) {
        row += `<span class="c-gear">${esc(GEAR[it.gear].glyph)}</span>`;
        continue;
      }
      const t = tileAt(game, x, y);
      if (t === '*' || t === 'Y') {
        row += `<span class="c-quest">${esc(t)}</span>`;
        continue;
      }
      if (t === ' ' && isRegionCorner(game, x, y)) {
        row += `<span class="c-label">${regionNumberAt(x, y)}</span>`;
        continue;
      }
      const cls = TILE_CLASS[t] || 'c-floor';
      const shown = dark && regionAt(x, y) === DARK_REGION && t === '.' ? 'c-dark' : cls;
      row += `<span class="${shown}">${esc(t)}</span>`;
    }
    rows.push(row);
  }
  return rows.join('\n');
}

function isRegionCorner(game, x, y) {
  const r = regionAt(x, y);
  const b = game.regions[r];
  return x === b.x0 && y === b.y0;
}

function regionNumberAt(x, y) {
  return String(regionAt(x, y) + 1);
}

function gearLine(game) {
  if (game.player.gear.length === 0) return '— none yet —';
  return game.player.gear.map((g) => `${GEAR[g].glyph} ${GEAR[g].name}`).join(' · ');
}

function hpBar(game) {
  const p = game.player;
  const shown = Math.max(0, p.hp);
  const pct = Math.round((shown / p.maxHp) * 100);
  const filled = Math.round(pct / 10);
  return `[${'█'.repeat(filled)}${'░'.repeat(10 - filled)}] ${shown}/${p.maxHp}`;
}

export function render(game) {
  const p = game.player;
  const region = regionAt(p.x, p.y);

  $('title-seed').textContent = `SEED ${game.seed}`;
  $('banner').style.display = game.changed ? 'block' : 'none';
  if (game.changed) $('banner').textContent = '⚠ THE PASS HAS CHANGED — ' + game.changeNote;

  $('map').innerHTML = mapHtml(game);

  $('h-region').textContent = `REGION ${region + 1}/9 — ${REGION_NAMES[region].toUpperCase()}`;
  $('h-quest').textContent = `QUEST: ${game.quest.name}${game.quest.done ? ' ✓ DONE — return to the trailhead!' : ''}`;
  $('h-clue').textContent = game.clue;
  $('h-gear').textContent = 'GEAR: ' + gearLine(game);
  $('h-hp').textContent = 'HP ' + hpBar(game);
  $('h-turns').textContent = `TURNS ${p.turns} · FOES SLAIN ${p.kills} · DRIVEN OFF ${p.drivenOff} · REGIONS ${game.visited.size}/9`;

  const logEl = $('h-log');
  logEl.innerHTML = game.log.slice(-7).map((m) => `<div>${esc(m)}</div>`).join('');

  // Encounter overlay: the tactical choice, front and centre.
  const enc = $('encounter');
  if (game.phase === 'encounter' && game.encounter) {
    const foe = game.encounter.foe;
    $('e-title').textContent = `ENCOUNTER — ${foe.name.toUpperCase()}`;
    $('e-stats').textContent = `${foe.name}: ${Math.max(0, foe.hp)}/${foe.maxHp} HP · hits ${foe.dmg[0]}–${foe.dmg[1]}   |   You: ${p.hp}/${p.maxHp} HP${hasGear(game, 'sword') ? ' · sword +2' : ''}`;
    $('e-lines').innerHTML = game.encounter.lines.slice(-4).map((m) => `<div>${esc(m)}</div>`).join('');
    $('e-choices').innerHTML =
      '<div><b>[1] Fight</b> — trade blows (your hit 2–4' + (hasGear(game, 'sword') ? ', +2 sword' : '') + ')</div>' +
      '<div><b>[2] Sneak</b> — 65% to slip past unseen; spotted and it hits you</div>' +
      '<div><b>[3] Use gear</b> — torch drives off beasts · rope snares · rations heal 5</div>' +
      '<div><b>[4] Retreat</b> — fall back to where you stood; the foe presses after you</div>';
    enc.style.display = 'block';
  } else {
    enc.style.display = 'none';
  }

  // Outcome overlay: death ends the run, home ends it in victory.
  const out = $('outcome');
  if (game.phase === 'won' || game.phase === 'dead') {
    const won = game.phase === 'won';
    $('o-title').textContent = won ? '★ THE PASS IS YOURS ★' : '✝ YOU DIED';
    $('o-title').className = won ? 'o-won' : 'o-dead';
    $('o-text').textContent = won
      ? `${game.quest.name} — done. You walked home through a changed pass.`
      : game.causeOfDeath;
    $('o-stats').innerHTML =
      `<div>Turns: ${p.turns}</div>` +
      `<div>Foes slain: ${p.kills} · Driven off: ${p.drivenOff}</div>` +
      `<div>Regions visited: ${game.visited.size}/9 · Gear found: ${p.gear.length}</div>` +
      `<div>Quest: ${game.quest.name} — ${game.quest.done ? 'DONE' : 'unfinished'}</div>`;
    $('o-hint').textContent = 'Press R for a new run (next seed).';
    out.style.display = 'block';
  } else {
    out.style.display = 'none';
  }

  $('status').textContent = `Region ${region + 1} of 9. ${game.quest.name}. HP ${p.hp} of ${p.maxHp}. ${game.log[game.log.length - 1] || ''}`;
}
