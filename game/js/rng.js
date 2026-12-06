/* rng.js — deterministic seeded random numbers for Ember Reach.
   Every roll in world generation and simulation comes from here, so the
   same seed always builds the same star system. */
'use strict';

/* Mulberry32: a small, fast, seedable PRNG with a clean period. */
function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Roll a number in [min, max). */
function rngRange(rng, min, max) {
  return min + rng() * (max - min);
}

/* Roll an integer in [min, max]. */
function rngInt(rng, min, max) {
  return Math.floor(rngRange(rng, min, max + 1));
}

/* Pick one element of an array. */
function rngPick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

/* Hash a short string into a 32-bit seed (for named bodies). */
function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* Clamp a value into [min, max]. */
function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

/* Linear interpolation. */
function lerp(a, b, t) {
  return a + (b - a) * t;
}

/* Distance between two points. */
function dist(ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

/* Angle from (ax,ay) to (bx,by). */
function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

/* Format the mission clock as T+MM:SS. */
function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return 'T+' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}
