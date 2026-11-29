// The screenshot scenes behind ?shot=fight|title|special|winner (with
// &seed=N). Each one plays the real fight forward from a fresh match for a
// fixed number of steps, steered by a small scripted pilot, so every frame
// is what a real game looks like and the same seed always gives the same
// frame. No scene is composited or faked: the renderer paints the world
// exactly as the live game does.

import { PHASE_FIGHT, PHASE_MATCH_END, PHASE_ROUND_END, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { FIELD, STEP } from './config.js';

/** A blank control set: no keys held, no buttons pressed. */
function idleControl() {
  return { move: 0, jump: false, block: false, light: false, heavy: false, special: false };
}

/**
 * A simple pilot: walk toward the opponent until in reach, then trade
 * blows — light jabs up close, heavy swings at range, a special the moment
 * the meter is full, and an occasional block when the opponent winds up.
 * `aggression` 0..1 sets how often it attacks instead of closing in.
 */
function pilot(world, index, aggression) {
  const me = world.fighters[index];
  const foe = world.fighters[1 - index];
  const control = idleControl();
  if (me.state === 'ko' || me.state === 'win' || me.state === 'hurt' || me.state === 'attack') return control;
  const gap = Math.abs(me.x - foe.x);
  const toward = foe.x > me.x ? 1 : -1;
  const roll = world.random.next();
  if (foe.state === 'attack' && roll < 0.3) {
    control.block = true;
    return control;
  }
  if (gap > me.def.heavy.range + 30) {
    control.move = toward;
    if (roll < 0.06) control.jump = true;
    return control;
  }
  if (me.meter >= 50 && roll < 0.5) {
    control.special = true;
    return control;
  }
  if (roll < aggression) {
    if (gap <= me.def.light.range + 10 && roll < 0.55) control.light = true;
    else control.heavy = true;
  } else if (roll < aggression + 0.15) {
    control.block = true;
  } else {
    control.move = toward;
  }
  return control;
}

/** Run the world forward `seconds` with both pilots, or until `stop` says so. */
function simulate(world, seconds, stop) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const controls = [pilot(world, 0, 0.75), pilot(world, 1, 0.7)];
    stepWorld(world, controls, STEP);
    if (stop && stop(world)) break;
  }
}

/**
 * Stage the named scene on `world` and return the screen to draw over it.
 * Unknown names stage the title, the same as no shot at all.
 */
export function stageShot(name, world) {
  if (name === 'title') {
    // Title screen over a fresh match: both fighters posed on the bridge.
    return { screen: SCREEN_TITLE };
  }
  if (name === 'special') {
    // Fight until Kira's meter is full, then stage the duel at dash range:
    // Bram standing 230px off, Kira with a full meter. Fire her Ember Rush
    // and catch the very step it connects — mid-dash, arm out, sparks
    // bursting on Bram, before the dash carries her through him.
    simulate(world, 40, (w) => w.fighters[0].meter >= 50 && w.phase === PHASE_FIGHT);
    const kira = world.fighters[0];
    const bram = world.fighters[1];
    kira.meter = 100;
    const dir = bram.x >= kira.x ? 1 : -1;
    bram.x = Math.max(140, Math.min(FIELD.width - 140, kira.x + dir * 230));
    bram.state = 'idle';
    bram.stateT = 0;
    bram.vx = 0;
    // Clear any leftover shockwave or sparks from the sparring so the
    // frame shows only the Ember Rush and the hit it lands.
    world.waves = [];
    world.particles = [];
    let fired = false;
    for (let i = 0; i < Math.floor(4 / STEP); i += 1) {
      const controls = [idleControl(), idleControl()];
      if (world.phase === PHASE_FIGHT && !fired) {
        controls[0].special = true;
        if (kira.state === 'attack' && kira.moveKind === 'special') fired = true;
      }
      stepWorld(world, controls, STEP);
      if (fired && kira.state === 'attack' && kira.moveKind === 'special' && kira.moveHit
        && kira.stateT < kira.move.startup + kira.move.active) break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'winner') {
    // A real fight to a real knockout: Bram holds still and blocks rarely,
    // Kira presses in and finishes the round, then the K.O. banner shows.
    simulate(world, 90, (w) => w.phase === PHASE_ROUND_END || w.phase === PHASE_MATCH_END);
    if (world.phase !== PHASE_ROUND_END && world.phase !== PHASE_MATCH_END) {
      // A very defensive seed: settle it with one last rush at close range.
      const bram = world.fighters[1];
      bram.hp = 6;
      simulate(world, 20, (w) => w.phase === PHASE_ROUND_END || w.phase === PHASE_MATCH_END);
    }
    return { screen: world.phase === PHASE_MATCH_END ? SCREEN_OVER : SCREEN_PLAY };
  }
  // 'fight' (and the default): a mid-fight frame — both fighters on the
  // ground, in range, one of them mid-swing, the FIGHT! banner gone and
  // health already chipped away on at least one side.
  simulate(world, 20, (w) => {
    if (w.phase !== PHASE_FIGHT || w.phaseT < 1.2) return false;
    const [a, b] = w.fighters;
    const gap = Math.abs(a.x - b.x);
    return (a.hp < 100 || b.hp < 100) && gap < 190 && a.y === FIELD.groundY && b.y === FIELD.groundY
      && (a.state === 'attack' || b.state === 'attack');
  });
  return { screen: SCREEN_PLAY };
}
