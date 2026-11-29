// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and match over.
//
// ?seed=N fixes the random pattern. ?shot=title|fight|special|winner (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCK, EVENT_HIT, EVENT_JUMP, EVENT_KO, EVENT_ROUND, EVENT_SPECIAL, EVENT_SWING_HEAVY, EVENT_SWING_LIGHT, PHASE_FIGHT, PHASE_MATCH_END, resetMatch, stepAmbient, stepWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { ensureAudio, playBell, playBlock, playHit, playJump, playKO, playSpecial, playSwing } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
let muted = false;

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw({ world }, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    ensureAudio();
    resetMatch(world);
    screen = SCREEN_PLAY;
    announce('Ember Clash. Kira versus Bram. Fight!');
  }

  function controlsFrom(pad) {
    const presses = input.takePresses(pad);
    return {
      move: (pad.held.right ? 1 : 0) - (pad.held.left ? 1 : 0),
      jump: presses.jump,
      block: pad.held.block,
      light: presses.light,
      heavy: presses.heavy,
      special: presses.special,
    };
  }

  function playSounds(events) {
    if (muted) return;
    if (events & EVENT_SWING_LIGHT) playSwing(false);
    if (events & EVENT_SWING_HEAVY) playSwing(true);
    if (events & EVENT_JUMP) playJump();
    if (events & EVENT_SPECIAL) playSpecial();
    if (events & EVENT_KO) playKO();
    else if (events & EVENT_BLOCK) playBlock();
    else if (events & EVENT_HIT) playHit(false);
    if (events & EVENT_ROUND) playBell();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      ensureAudio();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startMatch();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Fighting.');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Fighting.');
      }
    }
  }

  function step() {
    if (world.phase === PHASE_FIGHT) {
      const controls = [controlsFrom(input.pads[0]), controlsFrom(input.pads[1])];
      const events = stepWorld(world, controls, STEP);
      playSounds(events);
      if (world.phase === PHASE_MATCH_END) {
        screen = SCREEN_OVER;
        const winner = world.fighters[world.matchWinner];
        announce(`${winner.def.name} wins the match. Press Enter for a rematch.`);
      }
    } else {
      stepWorld(world, null, STEP);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      // The title idles over a live stage: embers drift, lanterns sway,
      // but the match itself does not advance behind the menu.
      stepAmbient(world, Math.min((now - last) / 1000, MAX_FRAME));
      accumulator = 0;
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw({ world }, screen);
  }

  // M mutes without pausing; leaving the tab pauses a running fight.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM') muted = !muted;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Press Enter to fight. Player 1: A D W S F G H. Player 2: arrows, comma, period, slash.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
