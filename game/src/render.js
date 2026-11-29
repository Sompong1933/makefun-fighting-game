// Everything on screen: the lantern-festival stage, the fighters, the HUD
// (health bars, names, round pips, timer, meters), particles, shockwaves and
// the title / pause / banner screens. The canvas is a fixed 1280x720 logical
// area scaled to the window with letterboxing.

import { FIELD, FIGHTERS, PALETTE } from './config.js';
import { drawFighter } from './fighters.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const LANTERNS = [
  { x: 120, y: 96, r: 26, sway: 0.9 },
  { x: 300, y: 64, r: 20, sway: 1.3 },
  { x: 520, y: 110, r: 24, sway: 0.7 },
  { x: 760, y: 70, r: 20, sway: 1.1 },
  { x: 980, y: 104, r: 26, sway: 0.8 },
  { x: 1160, y: 66, r: 20, sway: 1.4 },
];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, ox: 0, oy: 0 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    view.scale = Math.min(w / FIELD.width, h / FIELD.height) * dpr;
    view.ox = (canvas.width - FIELD.width * view.scale) / 2;
    view.oy = (canvas.height - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    draw(state, screen) {
      drawScene(ctx, view, state, screen);
    },
  };
}

function drawScene(ctx, view, state, screen) {
  const { world } = state;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d0916';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const shakeX = world.shake ? (Math.random() - 0.5) * world.shake : 0;
  const shakeY = world.shake ? (Math.random() - 0.5) * world.shake : 0;
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox + shakeX * view.scale, view.oy + shakeY * view.scale);

  drawStage(ctx, world.time);
  for (const wave of world.waves) drawWave(ctx, wave, world.time);
  const [a, b] = world.fighters;
  // The fighter further back (higher y is lower on screen) draws first.
  if (a.y <= b.y) {
    drawFighter(ctx, a, world.time);
    drawFighter(ctx, b, world.time);
  } else {
    drawFighter(ctx, b, world.time);
    drawFighter(ctx, a, world.time);
  }
  drawParticles(ctx, world.particles);
  drawHud(ctx, world);

  if (screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (screen === SCREEN_PAUSED) drawPaused(ctx);
  if (screen !== SCREEN_TITLE && (world.phase === PHASE_INTRO || world.phase === PHASE_FIGHT)) drawBanner(ctx, world);
  if (world.phase === PHASE_ROUND_END) drawRoundEnd(ctx, world);
  if (world.phase === PHASE_MATCH_END) drawMatchEnd(ctx, world);
}

function drawStage(ctx, time) {
  // Night sky, moon and distant hills.
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);

  ctx.fillStyle = PALETTE.moonGlow;
  ctx.beginPath();
  ctx.arc(1060, 130, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.moon;
  ctx.beginPath();
  ctx.arc(1060, 130, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.skyMid;
  ctx.beginPath();
  ctx.arc(1046, 118, 9, 0, Math.PI * 2);
  ctx.arc(1072, 142, 12, 0, Math.PI * 2);
  ctx.arc(1078, 112, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = PALETTE.farHill;
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.quadraticCurveTo(320, 380, 640, 460);
  ctx.quadraticCurveTo(960, 530, 1280, 440);
  ctx.lineTo(1280, FIELD.groundY);
  ctx.lineTo(0, FIELD.groundY);
  ctx.closePath();
  ctx.fill();

  // A dark torii-style gate frames the middle of the stage.
  ctx.fillStyle = PALETTE.gate;
  ctx.fillRect(560, 250, 16, 220);
  ctx.fillRect(704, 250, 16, 220);
  ctx.fillRect(520, 236, 240, 16);
  ctx.fillRect(544, 268, 192, 10);

  // Paper lanterns sway gently from their strings.
  for (const lamp of LANTERNS) {
    const sway = Math.sin(time * lamp.sway + lamp.x) * 6;
    const x = lamp.x + sway;
    ctx.strokeStyle = '#1c1420';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lamp.x, 0);
    ctx.lineTo(x, lamp.y - lamp.r);
    ctx.stroke();
    ctx.fillStyle = PALETTE.lanternGlow;
    ctx.beginPath();
    ctx.arc(x, lamp.y, lamp.r + 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath();
    ctx.ellipse(x, lamp.y, lamp.r * 0.72, lamp.r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.lanternPaper;
    ctx.beginPath();
    ctx.ellipse(x, lamp.y, lamp.r * 0.4, lamp.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a1520';
    ctx.fillRect(x - 4, lamp.y - lamp.r - 4, 8, 6);
    ctx.fillRect(x - 4, lamp.y + lamp.r - 2, 8, 6);
  }

  // The wooden bridge floor.
  ctx.fillStyle = PALETTE.floor;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = PALETTE.floorTop;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
  ctx.fillStyle = PALETTE.floorLine;
  for (let x = 0; x < FIELD.width; x += 86) {
    ctx.fillRect(x, FIELD.groundY + 10, 3, FIELD.height - FIELD.groundY - 10);
  }
  ctx.fillRect(0, FIELD.groundY + 52, FIELD.width, 3);
}

function drawWave(ctx, wave, time) {
  const flicker = 0.75 + 0.25 * Math.sin(time * 30);
  ctx.save();
  ctx.globalAlpha = flicker;
  ctx.fillStyle = '#8fe3d8';
  ctx.beginPath();
  ctx.moveTo(wave.x - 26 * Math.sign(wave.vx), FIELD.groundY);
  ctx.quadraticCurveTo(wave.x, FIELD.groundY - 74, wave.x + 26 * Math.sign(wave.vx), FIELD.groundY);
  ctx.quadraticCurveTo(wave.x, FIELD.groundY - 30, wave.x - 26 * Math.sign(wave.vx), FIELD.groundY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#eafffb';
  ctx.beginPath();
  ctx.moveTo(wave.x - 12 * Math.sign(wave.vx), FIELD.groundY);
  ctx.quadraticCurveTo(wave.x, FIELD.groundY - 44, wave.x + 12 * Math.sign(wave.vx), FIELD.groundY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const left = 1 - p.age / p.life;
    if (p.kind === 'spark') {
      ctx.globalAlpha = left;
      ctx.fillStyle = p.color === 'block' ? PALETTE.blockSpark : p.color === 'special' ? PALETTE.sparkHot : PALETTE.spark;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    } else if (p.kind === 'dust') {
      ctx.globalAlpha = left * 0.5;
      ctx.fillStyle = PALETTE.dust;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = left * 0.9;
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function healthBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = PALETTE.hudBack;
  ctx.beginPath();
  ctx.roundRect(x - 3, y - 3, w + 6, h + 6, 6);
  ctx.fill();
  ctx.fillStyle = '#3a1420';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * frac);
  ctx.fillStyle = frac < 0.25 ? '#ff3b30' : color;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  // Damage flash: the pale trail where health was a moment ago.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y, w, 3);
}

function drawHud(ctx, world) {
  const [a, b] = world.fighters;
  const barW = 480;
  const barH = 22;

  // Player 1 (left): name row, then health bar, then meter and round pips.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 24px ' + "'system-ui', sans-serif";
  ctx.fillStyle = PALETTE.p1;
  ctx.fillText(FIGHTERS[0].name, 40, 28);
  const nameW0 = ctx.measureText(FIGHTERS[0].name).width;
  ctx.font = '400 15px ' + "'system-ui', sans-serif";
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(FIGHTERS[0].title, 40 + nameW0 + 14, 28);
  healthBar(ctx, 40, 36, barW, barH, a.hp / 100, PALETTE.p1, false);
  drawMeter(ctx, 40, 66, barW * 0.62, a.meter, PALETTE.p1);
  drawPips(ctx, 40, 92, a.roundsWon, PALETTE.p1);

  // Player 2 (right, mirrored).
  ctx.textAlign = 'right';
  ctx.font = '700 24px ' + "'system-ui', sans-serif";
  ctx.fillStyle = PALETTE.p2;
  ctx.fillText(FIGHTERS[1].name, FIELD.width - 40, 28);
  const nameW1 = ctx.measureText(FIGHTERS[1].name).width;
  ctx.font = '400 15px ' + "'system-ui', sans-serif";
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(FIGHTERS[1].title, FIELD.width - 40 - nameW1 - 14, 28);
  healthBar(ctx, FIELD.width - 40 - barW, 36, barW, barH, b.hp / 100, PALETTE.p2, true);
  drawMeter(ctx, FIELD.width - 40 - barW * 0.62, 66, barW * 0.62, b.meter, PALETTE.p2);
  drawPips(ctx, FIELD.width - 40 - 38, 92, b.roundsWon, PALETTE.p2);

  // Timer in the middle.
  const cx = FIELD.width / 2;
  ctx.fillStyle = PALETTE.timerBack;
  ctx.beginPath();
  ctx.arc(cx, 47, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 30px ' + "'system-ui', sans-serif";
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(world.timer)), cx, 58);

  // Round label under the timer.
  ctx.font = '700 14px ' + "'system-ui', sans-serif";
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`ROUND ${world.round}`, cx, 100);
}

function drawMeter(ctx, x, y, w, meter, color) {
  ctx.fillStyle = 'rgba(10, 8, 18, 0.72)';
  ctx.fillRect(x, y, w, 9);
  const fw = (w * Math.min(100, meter)) / 100;
  ctx.fillStyle = meter >= 50 ? PALETTE.meterFull : PALETTE.meter;
  ctx.fillRect(x, y, fw, 9);
  if (meter >= 50) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 11px ' + "'system-ui', sans-serif";
    ctx.textAlign = 'left';
    ctx.fillText('SPECIAL READY', x + w + 8, y + 9);
  }
}

function drawPips(ctx, x, y, won, color) {
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < won ? color : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(x + i * 22 + 8, y, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function bannerText(ctx, text, y, size, color) {
  ctx.font = `800 ${size}px 'system-ui', sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(20, 10, 26, 0.85)';
  ctx.strokeText(text, FIELD.width / 2, y);
  ctx.fillStyle = color;
  ctx.fillText(text, FIELD.width / 2, y);
}

function drawBanner(ctx, world) {
  if (world.phase === PHASE_INTRO) {
    const t = Math.min(1, world.phaseT / 0.4);
    ctx.save();
    ctx.globalAlpha = t;
    bannerText(ctx, world.banner, 250, 64, PALETTE.banner);
    bannerText(ctx, world.subBanner, 292, 22, PALETTE.text);
    ctx.restore();
  } else if (world.phase === PHASE_FIGHT && world.phaseT < 0.9 && world.banner === 'FIGHT!') {
    const t = world.phaseT < 0.15 ? world.phaseT / 0.15 : 1 - Math.max(0, world.phaseT - 0.55) / 0.35;
    ctx.save();
    ctx.globalAlpha = Math.max(0, t);
    bannerText(ctx, 'FIGHT!', 250, 72, PALETTE.bannerRed);
    ctx.restore();
  }
}

function drawRoundEnd(ctx, world) {
  ctx.fillStyle = 'rgba(10, 6, 16, 0.45)';
  ctx.fillRect(0, 150, FIELD.width, 180);
  bannerText(ctx, world.banner, 250, 76, world.banner === 'K.O.!' ? PALETTE.bannerRed : PALETTE.banner);
  bannerText(ctx, world.subBanner, 296, 24, PALETTE.text);
}

function drawMatchEnd(ctx, world) {
  ctx.fillStyle = 'rgba(10, 6, 16, 0.55)';
  ctx.fillRect(0, 130, FIELD.width, 230);
  const winner = world.fighters[world.matchWinner];
  bannerText(ctx, world.banner, 240, 58, PALETTE.banner);
  ctx.font = "400 22px 'system-ui', sans-serif";
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`${winner.def.name} ${winner.def.title} — ${winner.roundsWon} rounds to ${world.fighters[1 - world.matchWinner].roundsWon}`, FIELD.width / 2, 286);
  ctx.fillText(world.subBanner, FIELD.width / 2, 322);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(12, 7, 20, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  bannerText(ctx, 'EMBER CLASH', 190, 84, PALETTE.banner);
  ctx.font = "400 26px 'system-ui', sans-serif";
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('A lantern-festival duel — two fighters, one bridge', FIELD.width / 2, 232);

  // Fighter cards.
  drawFighterCard(ctx, 330, 300, FIGHTERS[0], 'PLAYER 1', 'A / D move · W jump · S block', 'F light · G heavy · H special');
  drawFighterCard(ctx, 950, 300, FIGHTERS[1], 'PLAYER 2', '← / → move · ↑ jump · ↓ block', ', light · . heavy · / special');

  ctx.font = "700 24px 'system-ui', sans-serif";
  ctx.fillStyle = PALETTE.banner;
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS ENTER TO FIGHT', FIELD.width / 2, 560);
  ctx.globalAlpha = 1;
  ctx.font = "400 17px 'system-ui', sans-serif";
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Best of 3 rounds · 60 seconds a round · P pauses · M mutes', FIELD.width / 2, 596);
  ctx.fillText('Original game: Kira the Ember Fox vs Bram the Stone Badger', FIELD.width / 2, 624);
}

function drawFighterCard(ctx, cx, y, def, label, line1, line2) {
  ctx.fillStyle = 'rgba(10, 8, 18, 0.72)';
  ctx.beginPath();
  ctx.roundRect(cx - 210, y, 420, 190, 14);
  ctx.fill();
  ctx.strokeStyle = def.body;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = def.body;
  ctx.font = "700 20px 'system-ui', sans-serif";
  ctx.fillText(label, cx, y + 30);
  ctx.fillStyle = PALETTE.text;
  ctx.font = "800 34px 'system-ui', sans-serif";
  ctx.fillText(def.name, cx, y + 72);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "400 17px 'system-ui', sans-serif";
  ctx.fillText(def.title, cx, y + 100);
  ctx.fillStyle = def.accent;
  ctx.font = "700 17px 'system-ui', sans-serif";
  ctx.fillText(`Special: ${def.special.name}`, cx, y + 130);
  ctx.fillStyle = PALETTE.text;
  ctx.font = "400 15px 'system-ui', sans-serif";
  ctx.fillText(line1, cx, y + 158);
  ctx.fillText(line2, cx, y + 180);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10, 6, 16, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  bannerText(ctx, 'PAUSED', 330, 64, PALETTE.text);
  ctx.font = "400 20px 'system-ui', sans-serif";
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press P or Escape to keep fighting', FIELD.width / 2, 380);
}
