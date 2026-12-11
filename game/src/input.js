// input.js — one job: turn key presses into game actions. One key is one
// turn: move, wait, or answer an encounter. It never draws anything.

import { movePlayer, encounterChoice, eatRations } from './world.js';

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
};

// getGame: () => current game, redraw: (game) => void,
// restart: (seed) => void. The game object is replaced on restart, so the
// handler always asks for the current one.
export function bindInput(getGame, redraw, restart) {
  document.addEventListener('keydown', (ev) => {
    const game = getGame();
    const key = ev.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) {
      ev.preventDefault();
    }
    // A finished run: R starts a fresh mountain on the next seed.
    if (game.phase === 'won' || game.phase === 'dead') {
      if (key === 'r' || key === 'R') restart(String(Number(game.seed) + 1 || 1));
      return;
    }
    // Inside an encounter only the choice keys count.
    if (game.phase === 'encounter') {
      if (['1', '2', '3', '4', 't', 'T', 'r', 'R', 'e', 'E'].includes(key)) {
        encounterChoice(game, key.toLowerCase());
        redraw(game);
      }
      return;
    }
    if (key === '.' || key === ' ') {
      // Wait a turn in place (the wind still bites, foes still close in).
      movePlayer(game, 0, 0);
      redraw(game);
      return;
    }
    if (key === 'e' || key === 'E') {
      // Eat rations on the trail, when hurt and carrying food.
      if (eatRations(game)) redraw(game);
      return;
    }
    const move = MOVES[key];
    if (move) {
      movePlayer(game, move[0], move[1]);
      redraw(game);
    }
  });
}
