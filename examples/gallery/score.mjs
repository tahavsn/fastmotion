// "Clementine" — original 15-bar score for update.tsx. Run with Node and FFmpeg.
// All instruments are synthesized here. One bar = 2 seconds at 120 BPM.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const sr = 48000, frames = 30 * sr;
const left = new Float32Array(frames), right = new Float32Array(frames);
const beat = new Float32Array(frames);
const { exp, sin, tanh, PI } = Math;
const tau = PI * 2;
let seed = 193;
const noise = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2147483648) - 1;
const hz = n => 440 * 2 ** ((n - 69) / 12);

function play(start, length, volume, pan, wave, drums = false) {
  const offset = Math.round(start * sr);
  for (let j = 0; j < length * sr && offset + j < frames; j++) {
    const t = j / sr, i = j + offset;
    const value = volume * wave(t) * Math.min(1, (length - t) * 55, t * 850);
    if (drums) beat[i] += value;
    else {
      left[i] += value * Math.sqrt(1 - pan);
      right[i] += value * Math.sqrt(1 + pan);
    }
  }
}

function keys(at, notes, length, gain) {
  notes.forEach((note, i) => {
    const w = tau * hz(note);
    const pan = (i % 2 ? .4 : -.4) + noise() * .1;
    play(at + i * .006, length + .13, gain, pan, t => {
      const phase = w*t + .018*sin(31*t);
      const tine = sin(phase + (1.45*exp(-16*t)+.18)*sin(2.003*phase));
      return (tine + .34*sin(phase*1.004) + .18*sin(phase*2)) *
        (.48*exp(-6*t)+.52*exp(-1.3*t)) * exp(-24*Math.max(0,t-length));
    });
  });
}

function lead(at, note, length = .45, volume = .17) {
  const w = tau * hz(note);
  for (const [delay, level, pan] of [[0,1,0],[.375,.21,-.55],[.75,.095,.6]]) {
    play(at + delay, length + .38, volume*level, pan, t => {
      const p = w*t + .09*sin(32*t) + .24*exp(-65*t);
      return (sin(p + .52*exp(-12*t)*sin(3*p)) + .33*sin(2.002*p) + .13*sin(3.99*p)) *
        (1-exp(-180*t)) * exp(-3*t - 12*Math.max(0,t-length));
    });
  }
}

function bass(at, note, length, level = 1) {
  const w = tau * hz(note);
  play(at, length, .32*level, 0, t => {
    const p = w*t - .28*exp(-80*t);
    return tanh(sin(p)*1.3 + (.34 + .4*exp(-14*t))*sin(2*p) + .17*sin(3*p)) *
      (1-exp(-280*t))*exp(-1.9*t)*Math.min(1,(length-t)*22);
  });
}

const kicks = [];
function kick(at, gain = 1) {
  kicks.push(at);
  play(at, .32, .76*gain, 0, t => sin(tau*(49*t + 2.85*(1-exp(-42*t))))*exp(-12*t) + noise()*.17*exp(-330*t), true);
}
function snap(at, gain) {
  let low = 0;
  play(at, .23, .26*gain, 0, t => {
    const n = noise();
    low += .47*(n-low);
    return (n-low*.85)*(exp(-85*t)+exp(-100*Math.abs(t-.012))+exp(-21*Math.abs(t-.022))) +
      .61*sin(tau*193*t)*exp(-32*t);
  }, true);
}
function hat(at, length, gain) {
  let last = 0;
  play(at, length, gain, noise()*.55, t => {
    const n = noise(), high = n-last;
    last = n;
    return high * exp(-5*t/length);
  });
}

// Bass roots and upper voicings. Leave space for the UI sounds at 8, 18 and 22s.
const D = [38,[54,57,61,64]], A = [33,[52,56,59,61]], B = [35,[54,57,61,62]];
const F = [30,[52,56,57,61]], E = [40,[56,59,62,66]], G = [31,[54,57,59,62]];
const chart = [D,F,B,E,D,A,B,G,E,D,F,B,E,A,A];
chart.forEach(([root, chord], bar) => {
  const at = bar*2;
  if (bar === 14) {
    kick(at,.8); bass(at,33,1.35); keys(at,[49,52,56,59,64,69],1.7,.095); lead(at,81,1,.12);
    return;
  }
  const sparse = [0,7,11].includes(bar);
  const build = [3,6,8,12].includes(bar);
  keys(at, chord, sparse ? 1.65 : .48, .091);
  if (!sparse) {
    keys(at+.775, chord, .16, .066);
    keys(at+1.26, chord.slice(1), build ? .29 : .57, .079);
  }
  if (bar === 0) return;
  bass(at,root,.4);
  if (!sparse) {
    bass(at+.64,root+12,.15,.65);
    bass(at+.886,root+7,.26,.8);
    bass(at+1.25,root,.28);
    if (!build) bass(at+1.76,chart[bar+1][0]-1,.18,.65);
  }
  kick(at);
  if (sparse) { snap(at+1,.7); return; }
  kick(at+1,.84);
  if (bar%2) kick(at+.765,.56);
  snap(at+.508,.92); snap(at+1.51,.97);
  for (let j=0; j < 16; j++) {
    if (build && j > 12) break;
    hat(at+j*.125+(j%2 ? .014 : 0), j%4===2 ? .135 : .049, j%4===2 ? .069 : .029+noise()*.009);
  }
  if (build) for (let j=0;j<3;j++) snap(at+1.75+j*.068,.24+j*.12);
});

// A call and response, four one-second preset hits, then a short resolving tag.
for (const [at,note,length] of [
  [.03,73],[.39,76],[.75,81,.66],[1.51,78],[2,76],[2.76,73],[3.25,69],
  [4.02,71],[4.39,73],[4.75,78],[5.5,76],[5.77,73],[6.26,71],[6.77,68],[7.25,71],
  [8.25,73],[9,76],[9.39,78],[9.76,81],[10.5,80],[11,76],[11.76,73],[12.25,71],[12.76,73],[13.25,78],
  [14,83,.8],[14.75,81],[15.25,78],[15.64,74],[16,71],[16.4,74],[16.76,76],[17.25,80],
  [18,78],[18.39,73],[19,81],[19.39,76],[20,85],[20.39,80],[21,88],[21.39,85],
  [22.25,78],[23,73],[23.51,71],[24,68],[24.75,71],[25,74],[25.38,76],
  [26,73],[26.39,76],[26.75,81],[27.5,80],[27.76,76],
]) lead(at,note,length);

const output = new Float32Array(frames*2);
let duck = 0;
const attacks = new Set(kicks.map(t => Math.round(t*sr)));
for (let i=0;i<frames;i++) {
  if (attacks.has(i)) duck = .29;
  duck *= .99975;
  // Short stereo room around the melodic instruments.
  for (const [bus, taps] of [[left,[1447,2371,3583]],[right,[1553,2131,3347]]]) {
    for (const tap of taps) if (i>=tap) bus[i] += .148*bus[i-tap];
  }
  const fade = Math.min(1,(frames-i)/(.84*sr));
  output[2*i] = .91*fade*tanh((beat[i]+left[i]*(1-duck))*1.28);
  output[2*i+1] = .91*fade*tanh((beat[i]+right[i]*(1-duck))*1.28);
}
const file = fileURLToPath(new URL("./clementine.m4a", import.meta.url));
const result = spawnSync("ffmpeg", ["-y","-v","error","-f","f32le","-ar","48000","-ac","2","-i","pipe:0","-c:a","aac","-b:a","256k",file], {input: Buffer.from(output.buffer), stdio:["pipe","inherit","inherit"]});
if (result.status !== 0) throw result.error ?? new Error("Audio encoding failed");
