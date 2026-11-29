// The match: two fighters, rounds, the timer, hit resolution, particles and
// projectiles. The world knows nothing about keys or pixels — main.js feeds
// it controls and render.js paints its state.
//
// Flow: intro banner ("ROUND n — FIGHT!") -> fighting -> a KO or the timer
// -> round banner ("K.O.! KIRA TAKES THE ROUND") -> next round, or the match
// banner ("KIRA WINS THE MATCH") when a fighter has taken two rounds.

import {
  FIELD,
  FIGHTERS,
  HITSTOP_HEAVY,
  HITSTOP_LIGHT,
  HITSTOP_SPECIAL,
  METER,
  ROUNDS_TO_WIN,
  ROUND_SECONDS,
  START_GAP,
  STEP,
} from './config.js';
import {
  attackHitbox,
  bodyBox,
  blockFighter,
  boxesOverlap,
  createFighter,
  fighterBlocking,
  hurtFighter,
  resetFighter,
  updateFighter,
} from './fighters.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_SWING_LIGHT = 16;
export const EVENT_SWING_HEAVY = 32;
export const EVENT_JUMP = 64;
export const EVENT_SPECIAL = 128;

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_SECONDS = 1.6;
const ROUND_END_SECONDS = 2.6;
const MATCH_END_SECONDS = 4.0;

export function createWorld(random) {
  const world = {
    random,
    fighters: [
      createFighter(FIGHTERS[0], 0, FIELD.width / 2 - START_GAP / 2, 1),
      createFighter(FIGHTERS[1], 1, FIELD.width / 2 + START_GAP / 2, -1),
    ],
    phase: PHASE_INTRO,
    phaseT: 0,
    round: 1,
    timer: ROUND_SECONDS,
    hitstop: 0,
    slowmo: 0,
    time: 0,
    particles: [],
    waves: [],
    shake: 0,
    roundWinner: -1,
    matchWinner: -1,
    banner: '',
    subBanner: '',
  };
  startRound(world);
  return world;
}

function startRound(world) {
  const [a, b] = world.fighters;
  resetFighter(a, FIELD.width / 2 - START_GAP / 2, 1);
  resetFighter(b, FIELD.width / 2 + START_GAP / 2, -1);
  world.phase = PHASE_INTRO;
  world.phaseT = 0;
  world.timer = ROUND_SECONDS;
  world.hitstop = 0;
  world.slowmo = 0;
  world.particles = [];
  world.waves = [];
  world.roundWinner = -1;
  world.banner = `ROUND ${world.round}`;
  world.subBanner = 'First to two rounds takes the match';
}

/** Spawn a burst of hit sparks at a point. */
export function spawnSparks(world, x, y, count, color, speed = 320) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.random.next() * Math.PI * 2;
    const v = speed * (0.4 + world.random.next() * 0.8);
    world.particles.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 60,
      life: 0.28 + world.random.next() * 0.22,
      age: 0,
      size: 2 + world.random.next() * 4,
      color,
    });
  }
}

export function spawnDust(world, x, y, count = 6) {
  for (let i = 0; i < count; i += 1) {
    world.particles.push({
      kind: 'dust',
      x: x + (world.random.next() - 0.5) * 36,
      y: y - world.random.next() * 6,
      vx: (world.random.next() - 0.5) * 90,
      vy: -20 - world.random.next() * 50,
      life: 0.4 + world.random.next() * 0.3,
      age: 0,
      size: 4 + world.random.next() * 6,
      color: 'dust',
    });
  }
}

function spawnEmber(world, x, y) {
  world.particles.push({
    kind: 'ember',
    x,
    y,
    vx: (world.random.next() - 0.5) * 24,
    vy: -30 - world.random.next() * 40,
    life: 1.2 + world.random.next(),
    age: 0,
    size: 2 + world.random.next() * 2,
    color: 'ember',
  });
}

/**
 * Resolve one attacker's active hitbox against the defender. Returns an
 * event bit: EVENT_HIT, EVENT_BLOCK, or EVENT_KO when the blow finishes
 * the defender.
 */
function resolveHit(world, attacker, defender) {
  const box = attackHitbox(attacker);
  if (!box || attacker.moveHit) return EVENT_NONE;
  const body = bodyBox(defender);
  if (!boxesOverlap(box, body)) return EVENT_NONE;
  attacker.moveHit = true;
  const move = attacker.move;
  const blocked = fighterBlocking(defender) && defender.facing !== attacker.facing;
  const hitX = defender.x - defender.facing * defender.def.width * 0.4;
  const hitY = defender.y - defender.def.height * 0.6;

  if (blocked) {
    blockFighter(defender, move.knock, attacker.x);
    defender.meter = Math.min(100, defender.meter + METER.onBlock);
    spawnSparks(world, hitX, hitY, 8, 'block', 220);
    world.hitstop = HITSTOP_LIGHT * 0.5;
    return EVENT_BLOCK;
  }

  hurtFighter(defender, move.damage, move.knock, move.hitstun, attacker.x);
  attacker.meter = Math.min(100, attacker.meter + METER.onHit);
  defender.meter = Math.min(100, defender.meter + METER.onHurt);
  const heavy = attacker.moveKind !== 'light';
  const special = attacker.moveKind === 'special';
  spawnSparks(world, hitX, hitY, special ? 26 : heavy ? 16 : 10, special ? 'special' : 'spark', special ? 520 : 360);
  world.hitstop = special ? HITSTOP_SPECIAL : heavy ? HITSTOP_HEAVY : HITSTOP_LIGHT;
  world.shake = special ? 9 : heavy ? 6 : 3;
  if (defender.hp <= 0) {
    world.slowmo = 0.9;
    return EVENT_KO;
  }
  return EVENT_HIT;
}

function resolveWaveHit(world, wave, defender) {
  if (wave.hit) return EVENT_NONE;
  const body = bodyBox(defender);
  const box = { x: wave.x - 26, y: FIELD.groundY - 70, w: 52, h: 70 };
  if (!boxesOverlap(box, body)) return EVENT_NONE;
  wave.hit = true;
  const blocked = fighterBlocking(defender) && defender.facing !== Math.sign(wave.vx);
  const hitX = defender.x;
  const hitY = defender.y - defender.def.height * 0.5;
  if (blocked) {
    blockFighter(defender, 300, wave.x);
    spawnSparks(world, hitX, hitY, 8, 'block', 220);
    return EVENT_BLOCK;
  }
  hurtFighter(defender, wave.damage, 380, 0.55, wave.x);
  spawnSparks(world, hitX, hitY, 22, 'special', 480);
  world.hitstop = HITSTOP_SPECIAL;
  world.shake = 9;
  if (defender.hp <= 0) {
    world.slowmo = 0.9;
    return EVENT_KO;
  }
  return EVENT_HIT;
}

function endRound(world, winnerIndex, reason) {
  const winner = world.fighters[winnerIndex];
  const loser = world.fighters[1 - winnerIndex];
  winner.roundsWon += 1;
  winner.state = 'win';
  winner.stateT = 0;
  world.roundWinner = winnerIndex;
  world.phaseT = 0;
  if (winner.roundsWon >= ROUNDS_TO_WIN) {
    world.matchWinner = winnerIndex;
    world.phase = PHASE_MATCH_END;
    world.banner = `${winner.def.name} WINS THE MATCH`;
    world.subBanner = `${winner.roundsWon} — ${loser.roundsWon} · Press Enter for a rematch`;
  } else {
    world.phase = PHASE_ROUND_END;
    world.banner = reason === 'ko' ? 'K.O.!' : 'TIME!';
    world.subBanner = `${winner.def.name} takes round ${world.round}`;
  }
}

function endRoundDraw(world) {
  world.phase = PHASE_ROUND_END;
  world.phaseT = 0;
  world.roundWinner = -1;
  world.banner = 'DRAW';
  world.subBanner = `Round ${world.round} goes again — no one takes it`;
}

/**
 * Advance the match one fixed step. `controls` is an array of two control
 * objects ({move, jump, block, light, heavy, special}) or null while a
 * banner is showing. Returns an event bitmask for sounds.
 */
export function stepWorld(world, controls, dt = STEP) {
  let events = EVENT_NONE;
  world.time += dt;
  world.phaseT += dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 26);

  // Ambient embers drift up from the lanterns.
  if (world.random.next() < dt * 6) {
    spawnEmber(world, 80 + world.random.next() * (FIELD.width - 160), FIELD.groundY - 8);
  }

  // Hitstop freezes the fighters (but not the particles).
  if (world.hitstop > 0) {
    world.hitstop -= dt;
    updateParticles(world, dt);
    return events;
  }

  const scale = world.slowmo > 0 ? 0.35 : 1;
  if (world.slowmo > 0) world.slowmo -= dt;
  const step = dt * scale;

  if (world.phase === PHASE_INTRO) {
    if (world.phaseT >= INTRO_SECONDS) {
      world.phase = PHASE_FIGHT;
      world.phaseT = 0;
      world.banner = 'FIGHT!';
      world.subBanner = '';
    }
    updateParticles(world, step);
    return events;
  }

  if (world.phase === PHASE_ROUND_END) {
    updateParticles(world, step);
    if (world.phaseT >= ROUND_END_SECONDS) {
      world.round += 1;
      startRound(world);
    }
    return events;
  }

  if (world.phase === PHASE_MATCH_END) {
    updateParticles(world, step);
    return events;
  }

  // Fighting.
  world.timer -= step;
  const [a, b] = world.fighters;

  // Fighters always face each other while both are standing.
  if (a.hp > 0 && b.hp > 0 && a.state !== 'ko' && b.state !== 'ko') {
    a.facing = a.x < b.x ? 1 : -1;
    b.facing = b.x < a.x ? 1 : -1;
  }

  const controlsA = controls ? controls[0] : { move: 0, jump: false, block: false, light: false, heavy: false, special: false };
  const controlsB = controls ? controls[1] : { move: 0, jump: false, block: false, light: false, heavy: false, special: false };
  const eventA = updateFighter(a, controlsA, b, step);
  const eventB = updateFighter(b, controlsB, a, step);
  // Surface the fighters' own motion events so main.js can play sounds.
  for (const event of [eventA, eventB]) {
    if (event === 'swing-light') events |= EVENT_SWING_LIGHT;
    else if (event === 'swing-heavy') events |= EVENT_SWING_HEAVY;
    else if (event === 'jump') events |= EVENT_JUMP;
    else if (event === 'special') events |= EVENT_SPECIAL;
  }
  if (eventA === 'wave' || eventB === 'wave') {
    const owner = eventA === 'wave' ? a : b;
    world.waves.push({
      x: owner.x + owner.facing * 60,
      vx: owner.facing * owner.def.special.waveSpeed,
      damage: owner.def.special.damage,
      rangeLeft: owner.def.special.waveRange,
      hit: false,
      age: 0,
    });
    events |= EVENT_SPECIAL;
  }

  // Fists first, then shockwaves.
  events |= resolveHit(world, a, b);
  events |= resolveHit(world, b, a);
  for (const wave of world.waves) {
    wave.x += wave.vx * step;
    wave.age += step;
    wave.rangeLeft -= Math.abs(wave.vx * step);
    const target = wave.vx > 0 ? b : a;
    events |= resolveWaveHit(world, wave, target);
  }
  world.waves = world.waves.filter((w) => w.rangeLeft > 0 && w.age < 2.5);

  // A KO ends the round at once; the timer decides a draw or a winner.
  if (events & EVENT_KO) {
    const winnerIndex = a.hp <= 0 ? 1 : 0;
    endRound(world, winnerIndex, 'ko');
    return events | EVENT_ROUND;
  }
  if (world.timer <= 0) {
    world.timer = 0;
    if (a.hp === b.hp) {
      endRoundDraw(world);
    } else {
      endRound(world, a.hp > b.hp ? 0 : 1, 'time');
    }
    return events | EVENT_ROUND;
  }

  updateParticles(world, step);
  return events;
}

function updateParticles(world, dt) {
  for (const p of world.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'spark') p.vy += 900 * dt;
    if (p.kind === 'dust') p.vy -= 30 * dt;
  }
  world.particles = world.particles.filter((p) => p.age < p.life && p.y < FIELD.groundY + 40);
}

/** Back to the title screen: a fresh match, no rounds won. */
export function resetMatch(world) {
  world.round = 1;
  world.matchWinner = -1;
  world.fighters[0].roundsWon = 0;
  world.fighters[1].roundsWon = 0;
  startRound(world);
}

/**
 * Ambient-only step for the title screen: embers drift and lanterns sway,
 * but the match does not advance — no timer, no rounds, no knockouts
 * happening behind the menu.
 */
export function stepAmbient(world, dt) {
  world.time += dt;
  if (world.random.next() < dt * 6) {
    spawnEmber(world, 80 + world.random.next() * (FIELD.width - 160), FIELD.groundY - 8);
  }
  updateParticles(world, dt);
}
