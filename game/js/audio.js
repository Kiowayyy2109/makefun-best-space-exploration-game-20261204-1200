/* audio.js — synthesized sound: no audio files ship with the game.
   A soft drone beds the flight, a ping answers a scan, a chime lands a
   discovery. Audio starts only after the first key or click, as browsers
   require, and stays silent in screenshot mode. */
'use strict';

let audioCtx = null;
let droneNodes = null;

/* Create the audio context on the first user gesture. */
function ensureAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    startDrone();
  } catch (e) {
    audioCtx = null;
  }
}

/* Low ambient drone: two detuned sines through a slow tremolo. */
function startDrone() {
  if (!audioCtx || droneNodes) return;
  try {
    const gain = audioCtx.createGain();
    gain.gain.value = 0.035;
    gain.connect(audioCtx.destination);
    const o1 = audioCtx.createOscillator();
    o1.type = 'sine'; o1.frequency.value = 55;
    const o2 = audioCtx.createOscillator();
    o2.type = 'sine'; o2.frequency.value = 55.7;
    o1.connect(gain); o2.connect(gain);
    o1.start(); o2.start();
    droneNodes = { gain, o1, o2 };
  } catch (e) {
    droneNodes = null;
  }
}

/* One short tone: frequency, duration, shape and volume. */
function blip(freq, dur, type, vol, slideTo) {
  if (!audioCtx) return;
  try {
    const t = audioCtx.currentTime;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch (e) { /* sound is decoration; never break the game */ }
}

/* Named game sounds. */
function sfxScan() { blip(880, 0.5, 'sine', 0.12, 1320); }
function sfxFound() { blip(660, 0.18, 'triangle', 0.14); setTimeout(() => blip(990, 0.3, 'triangle', 0.14), 110); }
function sfxMine() { blip(220, 0.12, 'square', 0.07, 160); }
function sfxTrade() { blip(520, 0.15, 'triangle', 0.12); setTimeout(() => blip(780, 0.22, 'triangle', 0.12), 90); }
function sfxHit() { blip(140, 0.25, 'sawtooth', 0.16, 70); }
function sfxWin() {
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.4, 'triangle', 0.13), i * 130));
}
function sfxLose() { blip(330, 0.8, 'sawtooth', 0.1, 110); }
