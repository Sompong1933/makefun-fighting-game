// Ember Clash — every tuning number, colour and fighter definition in one
// place. The stage is a fixed 1280x720 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 618 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A round lasts this long before the healthier fighter takes it. */
export const ROUND_SECONDS = 60;

/** First fighter to this many round wins takes the match. */
export const ROUNDS_TO_WIN = 2;

/** Hitstop: how long the whole fight freezes when a blow lands. */
export const HITSTOP_LIGHT = 0.06;
export const HITSTOP_HEAVY = 0.11;
export const HITSTOP_SPECIAL = 0.16;

/** Meter (0-100) gained per landed hit, per hit taken, and per blocked hit. */
export const METER = { onHit: 14, onHurt: 9, onBlock: 5, specialCost: 50 };

/** Chip damage a blocked blow still deals. */
export const CHIP_DAMAGE = 1;

/** How far apart the fighters stand when a round starts. */
export const START_GAP = 340;

export const GRAVITY = 2600;
export const WALK_SPEED = 300;
export const JUMP_SPEED = 980;

/**
 * One fighter's whole identity: name, look, walk speed and the three moves.
 * A move's `range` is measured from the attacker's chest to the tip of the
 * blow, so light and heavy genuinely reach different distances; `startup`
 * is the wind-up before the blow can hit, `active` how long it can hit,
 * `recovery` the vulnerable tail, `damage` the health it takes, and
 * `knock` how far it shoves the other fighter.
 */
export const FIGHTERS = [
  {
    id: 'kira',
    name: 'KIRA',
    title: 'the Ember Fox',
    body: '#e8492f',
    dark: '#a92c17',
    trim: '#ffb347',
    accent: '#ffd166',
    height: 148,
    width: 60,
    walk: 330,
    jump: 1020,
    light: { range: 84, damage: 5, startup: 0.08, active: 0.08, recovery: 0.14, knock: 90, hitstun: 0.28 },
    heavy: { range: 112, damage: 10, startup: 0.2, active: 0.1, recovery: 0.3, knock: 260, hitstun: 0.42 },
    special: {
      name: 'EMBER RUSH',
      kind: 'dash',
      range: 150,
      damage: 16,
      startup: 0.14,
      active: 0.22,
      recovery: 0.34,
      knock: 420,
      hitstun: 0.55,
      dashSpeed: 980,
    },
  },
  {
    id: 'bram',
    name: 'BRAM',
    title: 'the Stone Badger',
    body: '#2fa39a',
    dark: '#1b6b66',
    trim: '#c9d6d3',
    accent: '#8fe3d8',
    height: 164,
    width: 78,
    walk: 255,
    jump: 900,
    light: { range: 76, damage: 7, startup: 0.11, active: 0.09, recovery: 0.17, knock: 120, hitstun: 0.32 },
    heavy: { range: 128, damage: 13, startup: 0.26, active: 0.12, recovery: 0.38, knock: 340, hitstun: 0.5 },
    special: {
      name: 'QUAKE SLAM',
      kind: 'wave',
      range: 132,
      damage: 14,
      startup: 0.24,
      active: 0.1,
      recovery: 0.42,
      knock: 380,
      hitstun: 0.55,
      waveSpeed: 560,
      waveRange: 620,
    },
  },
];

export const PALETTE = {
  skyTop: '#1a1033',
  skyMid: '#3b1d4e',
  skyLow: '#7a2e3f',
  moon: '#ffe9b8',
  moonGlow: 'rgba(255, 233, 184, 0.25)',
  farHill: '#241533',
  gate: '#2c1830',
  floorTop: '#6b4a2f',
  floor: '#4a2f1d',
  floorLine: '#2e1c10',
  lantern: '#ff5a3c',
  lanternGlow: 'rgba(255, 90, 60, 0.35)',
  lanternPaper: '#ffd166',
  hudBack: 'rgba(10, 8, 18, 0.72)',
  hudBorder: '#3d3355',
  text: '#f5efe4',
  muted: '#b8aec9',
  p1: '#e8492f',
  p2: '#2fa39a',
  meter: '#ffd166',
  meterFull: '#ffdf6b',
  timerBack: '#241a33',
  spark: '#ffd166',
  sparkHot: '#ff7a2f',
  blockSpark: '#9fd8ff',
  dust: 'rgba(214, 196, 160, 0.55)',
  banner: '#ffd166',
  bannerRed: '#ff5a3c',
  shadow: 'rgba(0, 0, 0, 0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
