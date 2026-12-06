// Tiny synthesized sound kit: no files, nothing downloaded. Soft and short, like a good menu in a game.
// Off until the person turns it on or taps once (browsers need a gesture), remembered on this device.

let ctx: AudioContext | null = null;
let on = typeof localStorage !== "undefined" ? localStorage.getItem("sixpence.attire.sound") !== "off" : true;

function ac() {
  if (!on) return null;
  if (!ctx) {
    try { ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export const soundOn = () => on;
export function setSound(v: boolean) {
  on = v;
  try { localStorage.setItem("sixpence.attire.sound", v ? "on" : "off"); } catch { /* private mode */ }
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, glide?: number) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + when;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol: number, from: number, to: number) {
  const a = ac();
  if (!a) return;
  const n = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, n, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / n);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 0.8;
  f.frequency.setValueAtTime(from, a.currentTime);
  f.frequency.exponentialRampToValueAtTime(to, a.currentTime + dur);
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
}

export const sfx = {
  /** Choosing an option. */
  tick: () => tone(1320, 0.07, "sine", 0.05),
  /** Changing step. */
  step: () => { tone(660, 0.09, "triangle", 0.04); tone(990, 0.12, "triangle", 0.035, 0.05); },
  /** Fabric changing: a soft swish. */
  swish: () => noise(0.32, 0.12, 900, 3200),
  /** The twirl. */
  twirl: () => { noise(1.4, 0.16, 500, 2600); tone(523, 0.5, "sine", 0.03, 0.2, 784); },
  /** Something sparkles (beading, sequins, tiara). */
  sparkle: () => [0, 0.06, 0.12, 0.2].forEach((w, i) => tone(1760 + i * 330, 0.18, "sine", 0.025, w)),
  /** The reveal: a warm rising chord. */
  reveal: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 1.6, "sine", 0.035, i * 0.12)),
  /** Camera shutter. */
  shutter: () => { noise(0.05, 0.25, 4000, 2000); noise(0.06, 0.18, 2500, 1200); },
};
