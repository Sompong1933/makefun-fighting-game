// One fighter: its body in the world, its move state machine, and how it is
// drawn. Two fighters share this code; everything that makes Kira and Bram
// different lives in their FIGHTERS definitions in config.js.
//
// States: idle, walk, jump, attack (light/heavy/special), block, hurt,
// ko, win. An attack runs startup -> active -> recovery; only the active
// window can land a hit, and the world asks `attackHitbox()` for it.

import { FIELD, GRAVITY } from './config.js';

export const FIGHTER_IDLE = 'idle';
export const FIGHTER_WALK = 'walk';
export const FIGHTER_JUMP = 'jump';
export const FIGHTER_ATTACK = 'attack';
export const FIGHTER_BLOCK = 'block';
export const FIGHTER_HURT = 'hurt';
export const FIGHTER_KO = 'ko';
export const FIGHTER_WIN = 'win';

export function createFighter(def, index, x, facing) {
  return {
    def,
    index,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    hp: 100,
    meter: 0,
    roundsWon: 0,
    state: FIGHTER_IDLE,
    stateT: 0,
    move: null,
    moveKind: null,
    moveHit: false,
    hasSpecialWave: false,
    airborne: false,
    walkPhase: 0,
    flash: 0,
  };
}

export function resetFighter(f, x, facing) {
  f.x = x;
  f.y = FIELD.groundY;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.hp = 100;
  f.meter = 0;
  f.state = FIGHTER_IDLE;
  f.stateT = 0;
  f.move = null;
  f.moveKind = null;
  f.moveHit = false;
  f.hasSpecialWave = false;
  f.airborne = false;
  f.flash = 0;
}

/** True while the fighter can be told to move or attack. */
export function fighterReady(f) {
  return f.state === FIGHTER_IDLE || f.state === FIGHTER_WALK || f.state === FIGHTER_BLOCK;
}

/** True while the fighter is holding a guard that faces the other way. */
export function fighterBlocking(f) {
  return f.state === FIGHTER_BLOCK;
}

export function startMove(f, kind) {
  const move = kind === 'special' ? f.def.special : f.def[kind];
  f.move = move;
  f.moveKind = kind;
  f.moveHit = false;
  f.hasSpecialWave = false;
  f.state = FIGHTER_ATTACK;
  f.stateT = 0;
  f.vx = 0;
  if (kind === 'special' && move.kind === 'dash') f.vx = f.facing * move.dashSpeed;
}

/** The attack's reach box while its active window runs, else null. */
export function attackHitbox(f) {
  if (f.state !== FIGHTER_ATTACK || !f.move) return null;
  const elapsed = f.stateT;
  if (elapsed < f.move.startup || elapsed > f.move.startup + f.move.active) return null;
  const reach = f.move.range + f.def.width / 2;
  const x0 = f.facing > 0 ? f.x : f.x - reach;
  return { x: x0, y: f.y - f.def.height, w: reach, h: f.def.height * 0.9 };
}

/** The fighter's body box, used for overlap and for blocking checks. */
export function bodyBox(f) {
  return {
    x: f.x - f.def.width / 2,
    y: f.y - f.def.height,
    w: f.def.width,
    h: f.def.height,
  };
}

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * Advance one fighter one fixed step. `control` is {move (-1/0/1), jump,
 * block, light, heavy, special} for this frame; `opponent` is the other
 * fighter, used only to keep the two from walking through each other.
 * Returns 'swing' when a move starts, 'jump' on a jump, 'wave' when a
 * special shockwave should spawn, else null.
 */
export function updateFighter(f, control, opponent, dt) {
  let event = null;
  f.stateT += dt;
  if (f.flash > 0) f.flash -= dt;

  if (f.state === FIGHTER_KO || f.state === FIGHTER_WIN) {
    f.vx = 0;
    // A fighter knocked out mid-jump still falls to the floor.
    if (f.y < FIELD.groundY) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y >= FIELD.groundY) {
        f.y = FIELD.groundY;
        f.vy = 0;
        f.airborne = false;
      }
    }
    return event;
  }

  if (f.state === FIGHTER_HURT) {
    f.x += f.vx * dt;
    if (f.stateT >= f.hurtTime) {
      f.state = FIGHTER_IDLE;
      f.stateT = 0;
      f.vx = 0;
    }
  } else if (f.state === FIGHTER_ATTACK) {
    const move = f.move;
    if (f.moveKind === 'special' && move.kind === 'dash') {
      // The ember rush carries the fighter forward through the active window.
      if (f.stateT < move.startup + move.active) f.x += f.vx * dt;
      else f.vx = 0;
    } else if (f.moveKind === 'special' && move.kind === 'wave' && !f.hasSpecialWave) {
      if (f.stateT >= move.startup) {
        f.hasSpecialWave = true;
        event = 'wave';
      }
    }
    if (f.stateT >= move.startup + move.active + move.recovery) {
      f.state = FIGHTER_IDLE;
      f.stateT = 0;
      f.move = null;
      f.moveKind = null;
      f.vx = 0;
    }
  } else {
    // Idle, walk, jump or block: steering.
    const wantBlock = control.block && !f.airborne;
    if (wantBlock) {
      f.state = FIGHTER_BLOCK;
      f.vx = 0;
    } else {
      const speed = f.def.walk;
      f.vx = control.move * speed;
      f.x += f.vx * dt;
      if (f.airborne) {
        f.state = FIGHTER_JUMP;
      } else if (control.move !== 0) {
        f.state = FIGHTER_WALK;
        f.walkPhase += dt * 11;
      } else {
        f.state = FIGHTER_IDLE;
      }
      if (control.jump && !f.airborne) {
        f.airborne = true;
        f.vy = -f.def.jump;
        f.state = FIGHTER_JUMP;
        event = 'jump';
      }
      if (control.light) {
        startMove(f, 'light');
        event = 'swing-light';
      } else if (control.heavy) {
        startMove(f, 'heavy');
        event = 'swing-heavy';
      } else if (control.special && f.meter >= 50) {
        f.meter -= 50;
        startMove(f, 'special');
        event = 'special';
      }
    }
  }

  // Gravity and the floor.
  if (f.airborne || f.y < FIELD.groundY) {
    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;
    if (f.y >= FIELD.groundY) {
      f.y = FIELD.groundY;
      f.vy = 0;
      f.airborne = false;
      if (f.state === FIGHTER_JUMP) {
        f.state = FIGHTER_IDLE;
        f.stateT = 0;
      }
    }
  }

  // The stage walls.
  const half = f.def.width / 2;
  f.x = Math.max(60 + half, Math.min(FIELD.width - 60 - half, f.x));

  // Bodies never pass through each other: push apart horizontally.
  if (opponent) {
    const gap = (f.def.width + opponent.def.width) / 2 - 6;
    const dx = f.x - opponent.x;
    if (Math.abs(dx) < gap && Math.abs(f.y - opponent.y) < 80) {
      const push = (gap - Math.abs(dx)) / 2;
      const dir = dx === 0 ? (f.index === 0 ? -1 : 1) : Math.sign(dx);
      f.x += dir * push;
      opponent.x -= dir * push;
    }
  }
  return event;
}

/** Put a fighter into hitstun from a landed blow. */
export function hurtFighter(f, damage, knock, hitstun, fromX) {
  f.hp = Math.max(0, f.hp - damage);
  f.flash = 0.12;
  if (f.hp <= 0) {
    f.state = FIGHTER_KO;
    f.stateT = 0;
    f.vx = 0;
    return;
  }
  f.state = FIGHTER_HURT;
  f.stateT = 0;
  f.hurtTime = hitstun;
  f.vx = (f.x >= fromX ? 1 : -1) * knock;
}

/** Put a fighter into blockstun: chip damage, a small shove, no health loss. */
export function blockFighter(f, knock, fromX) {
  f.hp = Math.max(0, f.hp - 1);
  f.flash = 0.08;
  f.state = FIGHTER_HURT;
  f.stateT = 0;
  f.hurtTime = 0.16;
  f.vx = (f.x >= fromX ? 1 : -1) * knock * 0.35;
}

// ---- drawing ----

/** Draw one fighter at its current pose. All art is canvas vector shapes. */
export function drawFighter(ctx, f, time) {
  const d = f.def;
  const h = d.height;
  const w = d.width;
  const bob = f.state === FIGHTER_IDLE ? Math.sin(time * 3 + f.index * 2) * 2 : 0;
  const top = f.y - h + bob;
  const cx = f.x;
  const dir = f.facing;

  ctx.save();
  ctx.translate(cx, f.y);
  ctx.scale(dir, 1);

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, w * 0.72, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  if (f.state === FIGHTER_KO) {
    drawKnockedOut(ctx, d, w, h);
    ctx.restore();
    return;
  }

  const lean = f.state === FIGHTER_HURT ? -0.28 : f.state === FIGHTER_ATTACK ? 0.14 : 0;
  const crouch = f.state === FIGHTER_BLOCK ? 10 : 0;
  ctx.translate(0, -h + crouch);
  ctx.rotate(lean);

  const legSwing = f.state === FIGHTER_WALK ? Math.sin(f.walkPhase) * 14 : 0;
  const flashOn = f.flash > 0 && Math.floor(f.flash * 30) % 2 === 0;
  const body = flashOn ? '#ffffff' : d.body;
  const dark = flashOn ? '#e8e8e8' : d.dark;

  // Back leg, front leg.
  ctx.fillStyle = dark;
  ctx.fillRect(-w * 0.28 - 7 + legSwing * 0.4, h - 26, 15, 26);
  ctx.fillStyle = body;
  ctx.fillRect(w * 0.05 - 7 - legSwing * 0.4, h - 26, 15, 26);

  // Kira's tail: a flame-tipped fox tail that sweeps behind her.
  if (d.id === 'kira') {
    const wag = Math.sin(time * 5 + f.index) * 8;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, h * 0.42);
    ctx.quadraticCurveTo(-w * 1.15, h * 0.3 + wag, -w * 0.95, h * 0.02 + wag);
    ctx.quadraticCurveTo(-w * 0.55, h * 0.18, -w * 0.3, h * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = d.trim;
    ctx.beginPath();
    ctx.moveTo(-w * 0.95, h * 0.02 + wag);
    ctx.quadraticCurveTo(-w * 1.12, h * 0.22 + wag, -w * 0.82, h * 0.3 + wag);
    ctx.closePath();
    ctx.fill();
  }

  // Torso.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(-w * 0.42, h * 0.34, w * 0.84, h * 0.42, 10);
  ctx.fill();
  // Chest trim.
  ctx.fillStyle = d.trim;
  ctx.beginPath();
  ctx.roundRect(-w * 0.3, h * 0.36, w * 0.6, h * 0.16, 6);
  ctx.fill();
  // Bram's stone shoulder pads.
  if (d.id === 'bram') {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(-w * 0.34, h * 0.36, 13, 0, Math.PI * 2);
    ctx.arc(w * 0.34, h * 0.36, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.trim;
    ctx.beginPath();
    ctx.arc(-w * 0.34, h * 0.36, 5, 0, Math.PI * 2);
    ctx.arc(w * 0.34, h * 0.36, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Arms: guard up when blocking, extended on an attack, tucked otherwise.
  drawArms(ctx, f, d, body, dark, w, h);

  // Head.
  const headY = h * 0.2;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(w * 0.08, headY, w * 0.34, 0, Math.PI * 2);
  ctx.fill();
  // Ears / head stripe.
  if (d.id === 'kira') {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-w * 0.08, headY - w * 0.2);
    ctx.lineTo(w * 0.02, headY - w * 0.62);
    ctx.lineTo(w * 0.22, headY - w * 0.22);
    ctx.closePath();
    ctx.moveTo(w * 0.2, headY - w * 0.2);
    ctx.lineTo(w * 0.36, headY - w * 0.58);
    ctx.lineTo(w * 0.46, headY - w * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = d.trim;
    ctx.beginPath();
    ctx.moveTo(w * 0.05, headY - w * 0.3);
    ctx.lineTo(w * 0.1, headY - w * 0.52);
    ctx.lineTo(w * 0.18, headY - w * 0.28);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = d.trim;
    ctx.fillRect(-w * 0.06, headY - w * 0.36, w * 0.24, w * 0.72);
  }
  // Eye: narrowed when blocking, wide otherwise; X when hurt.
  ctx.fillStyle = '#1c1420';
  if (f.state === FIGHTER_HURT) {
    ctx.fillRect(w * 0.22, headY - 4, 12, 3);
    ctx.fillRect(w * 0.22, headY - 4, 3, 12);
  } else if (f.state === FIGHTER_BLOCK) {
    ctx.fillRect(w * 0.2, headY - 2, 12, 3);
  } else {
    ctx.beginPath();
    ctx.arc(w * 0.26, headY - 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Scarf / jaw.
  ctx.fillStyle = d.accent;
  ctx.fillRect(-w * 0.2, headY + w * 0.22, w * 0.62, 7);

  // Special glow: a fighter with a full meter burns at the edges.
  if (f.meter >= 50 && f.state !== FIGHTER_KO) {
    ctx.strokeStyle = d.accent;
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 6);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-w * 0.55, -4, w * 1.1, h + 4, 12);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function drawArms(ctx, f, d, body, dark, w, h) {
  const attacking = f.state === FIGHTER_ATTACK && f.move;
  const blocking = f.state === FIGHTER_BLOCK;
  ctx.fillStyle = dark;
  if (blocking) {
    // Both forearms up in front of the face.
    ctx.fillRect(w * 0.3, h * 0.08, 12, h * 0.34);
    ctx.fillRect(w * 0.3, h * 0.3, 12, h * 0.2);
    ctx.fillStyle = d.trim;
    ctx.fillRect(w * 0.3, h * 0.08, 12, 8);
    return;
  }
  if (attacking) {
    const progress = Math.min(1, f.stateT / (f.move.startup + f.move.active));
    const reach = 14 + progress * (f.move.range * 0.55);
    ctx.fillStyle = body;
    ctx.fillRect(w * 0.2, h * 0.4, reach, 13);
    // Fist.
    ctx.fillStyle = d.trim;
    ctx.beginPath();
    ctx.arc(w * 0.2 + reach, h * 0.46, 11, 0, Math.PI * 2);
    ctx.fill();
    if (f.moveKind === 'heavy' || f.moveKind === 'special') {
      ctx.fillStyle = d.accent;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(w * 0.2 + reach, h * 0.46, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // Rear arm tucked.
    ctx.fillStyle = dark;
    ctx.fillRect(-w * 0.42, h * 0.44, 16, 12);
    return;
  }
  // Relaxed arms at the sides, swinging with the walk.
  const swing = f.state === FIGHTER_WALK ? Math.sin(f.walkPhase) * 5 : 0;
  ctx.fillRect(-w * 0.48, h * 0.4 + swing, 12, h * 0.26);
  ctx.fillStyle = body;
  ctx.fillRect(w * 0.36, h * 0.4 - swing, 12, h * 0.26);
}

function drawKnockedOut(ctx, d, w, h) {
  // Lying flat on the floor, stars circling.
  ctx.fillStyle = d.body;
  ctx.beginPath();
  ctx.roundRect(-w * 0.9, -16, w * 1.8, 22, 10);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w * 0.95, -6, w * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1420';
  ctx.fillRect(w * 0.88, -12, 10, 3);
  ctx.fillRect(w * 0.88, -12, 3, 10);
  if (d.id === 'kira') {
    ctx.fillStyle = d.trim;
    ctx.beginPath();
    ctx.moveTo(-w * 0.9, -12);
    ctx.lineTo(-w * 1.25, -30);
    ctx.lineTo(-w * 0.95, -2);
    ctx.closePath();
    ctx.fill();
  }
  // No restore here: drawFighter restores the transform it set up.
}
