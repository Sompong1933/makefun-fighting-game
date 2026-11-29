// Keyboard input for both players on one keyboard, plus the shared menu
// keys. Held keys are read every frame; attack keys fire once per press
// (edge-triggered), so a held punch button does not mash by itself.
//
// P1: A/D move, W jump, S block, F light, G heavy, H special.
// P2: Arrows move/jump/block, Comma light, Period heavy, Slash special.
// Enter/Space confirm, P or Escape pauses. Arrow keys and Space are kept
// from scrolling the page.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  block: 'KeyS',
  light: 'KeyF',
  heavy: 'KeyG',
  special: 'KeyH',
};

const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  block: 'ArrowDown',
  light: 'Comma',
  heavy: 'Period',
  special: 'Slash',
};

const PREVENTED = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Space',
  'Slash',
]);

/** One player's live control state: held directions plus fresh presses. */
export function createPad(keys) {
  return {
    keys,
    held: { left: false, right: false, jump: false, block: false },
    pressed: { light: false, heavy: false, special: false, jump: false },
  };
}

export function createInput(canvas) {
  const pads = [createPad(P1_KEYS), createPad(P2_KEYS)];
  let actions = 0;

  function press(code) {
    for (const pad of pads) {
      if (code === pad.keys.left) pad.held.left = true;
      if (code === pad.keys.right) pad.held.right = true;
      if (code === pad.keys.jump && !pad.held.jump) pad.pressed.jump = true;
      if (code === pad.keys.jump) pad.held.jump = true;
      if (code === pad.keys.block) pad.held.block = true;
      if (code === pad.keys.light && !pad.pressed.light) pad.pressed.light = true;
      if (code === pad.keys.heavy && !pad.pressed.heavy) pad.pressed.heavy = true;
      if (code === pad.keys.special && !pad.pressed.special) pad.pressed.special = true;
    }
    if (code === 'Enter' || code === 'Space') actions |= ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE;
  }

  function release(code) {
    for (const pad of pads) {
      if (code === pad.keys.left) pad.held.left = false;
      if (code === pad.keys.right) pad.held.right = false;
      if (code === pad.keys.jump) pad.held.jump = false;
      if (code === pad.keys.block) pad.held.block = false;
    }
  }

  window.addEventListener('keydown', (event) => {
    if (PREVENTED.has(event.code)) event.preventDefault();
    if (!event.repeat) press(event.code);
  });
  window.addEventListener('keyup', (event) => release(event.code));
  window.addEventListener('blur', () => {
    for (const pad of pads) {
      pad.held.left = false;
      pad.held.right = false;
      pad.held.jump = false;
      pad.held.block = false;
    }
  });
  canvas.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    pads,
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Take and clear this frame's fresh attack/jump presses for one pad. */
    takePresses(pad) {
      const taken = { ...pad.pressed };
      pad.pressed.light = false;
      pad.pressed.heavy = false;
      pad.pressed.special = false;
      pad.pressed.jump = false;
      return taken;
    },
  };
}
