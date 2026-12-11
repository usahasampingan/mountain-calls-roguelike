// main.js — one job: start the game. Read ?seed= and ?shot=, build the
// world, draw it once, wire the keyboard, and hand screenshot staging to
// shots.js when a shot is asked for.

import { createGame } from './world.js';
import { render } from './render.js';
import { bindInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || '1';
const shot = params.get('shot');

let game = createGame(seed);
window.__game = game;

function redraw(g) {
  render(g);
}

function restart(nextSeed) {
  game = createGame(nextSeed);
  window.__game = game;
  redraw(game);
}

redraw(game);
bindInput(() => game, redraw, restart);

if (shot) {
  // Staging plays the real game forward; when it settles, the frame is ready.
  stageShot(shot, game, redraw).then(() => {
    redraw(game);
    window.__shotReady = true;
  });
}
