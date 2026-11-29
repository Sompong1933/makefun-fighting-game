// Synthesized sound effects: every sound is built from WebAudio oscillators
// and filtered noise at play time, so the game ships no audio files at all.
// The context is created lazily on the first user gesture (browsers block
// audio before one) and every call is safe before that.

let context = null;
let master = null;

export function ensureAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume().catch(() => {});
    return;
  }
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.35;
    master.connect(context.destination);
  } catch {
    context = null;
  }
}

function tone(freqFrom, freqTo, seconds, type, volume, when = 0) {
  if (!context || !master) return;
  const start = context.currentTime + when;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(1, freqFrom), start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), start + seconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(gain).connect(master);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

function noise(seconds, filterFreq, volume, when = 0) {
  if (!context || !master) return;
  const start = context.currentTime + when;
  const length = Math.max(1, Math.floor(context.sampleRate * seconds));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.8;
  const gain = context.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  source.connect(filter).connect(gain).connect(master);
  source.start(start);
}

/** A swing whoosh: airy noise, higher for a light jab, lower for a heavy. */
export function playSwing(heavy) {
  noise(0.12, heavy ? 500 : 1100, heavy ? 0.5 : 0.3);
}

/** A landed blow: a low thud plus a bright crack. */
export function playHit(heavy) {
  tone(heavy ? 220 : 260, 55, 0.16, 'sine', heavy ? 0.9 : 0.7);
  noise(0.08, 2400, heavy ? 0.5 : 0.35);
}

/** A blocked blow: a metallic clink, no thud. */
export function playBlock() {
  tone(1250, 900, 0.07, 'square', 0.22);
  tone(1870, 1500, 0.05, 'square', 0.12);
}

/** A jump: a quick rising chirp. */
export function playJump() {
  tone(280, 620, 0.12, 'sine', 0.25);
}

/** A special move firing: a rising zap and a burst of noise. */
export function playSpecial() {
  tone(180, 1400, 0.28, 'sawtooth', 0.3);
  noise(0.3, 900, 0.4);
}

/** The round bell: two clear strikes. */
export function playBell() {
  tone(1180, 1180, 0.5, 'sine', 0.4);
  tone(1180, 1180, 0.5, 'sine', 0.3, 0.25);
  tone(1760, 1760, 0.4, 'sine', 0.18);
}

/** A knockout: a deep boom that falls away. */
export function playKO() {
  tone(140, 28, 0.7, 'sine', 1.0);
  noise(0.5, 220, 0.6);
}
