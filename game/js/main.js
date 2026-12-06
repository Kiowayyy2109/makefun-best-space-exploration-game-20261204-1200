/* main.js — Ember Reach: game state, the fixed-step loop, the survey
   actions (scan / mine / dock), the HUD, and win / lose. */
'use strict';

const STEP = 1 / 60;
const SCAN_RANGE = 280;
const MINE_RANGE = 230;
const DOCK_RANGE = 260;
const RELIC_RANGE = 70;
const STAR_SCOOP_RANGE = 430;

/* Build a fresh game. seed picks the star system. */
function createGame(seed) {
  const world = buildWorld(seed);
  const G = {
    seed, world,
    ship: createShip(world),
    res: createResources(),
    log: createLog(),
    input: createInput(),
    camera: { x: 0, y: 0, zoom: 1.0, fixed: false },
    time: 0, state: 'playing', endReason: '',
    surveyed: 0, relicsFound: 0, winReady: false,
    particles: [], selected: null,
    frozen: false, adriftTimer: 0, warnTimer: 0,
    stats: { scans: 0, mines: 0, trades: 0 },
  };
  G.camera.x = G.ship.x;
  G.camera.y = G.ship.y;
  logAdd(G.log, 0, 'Kestrel away from Wayfarer Gate. The Reach is open.', 'info');
  logAdd(G.log, 0, 'Survey 7 planets, recover 3 relics, file the survey at the Gate.', 'info');
  return G;
}

/* One simulation step. overrideInput replaces live input (demo flights). */
function stepGame(G, dt, overrideInput) {
  if (G.state !== 'playing' || G.frozen) return;
  G.time += dt;

  /* Steering: manual keys win; otherwise the autopilot flies the nav target. */
  let input = overrideInput || G.input;
  const manual = input.up || input.down || input.left || input.right || input.brake;
  if (!manual && !overrideInput && G.ship.navTarget) {
    const t = G.ship.navTarget;
    const pos = t.ref ? bodyPos(G, t.ref) : { x: t.x, y: t.y };
    const auto = autopilotInput(G.ship, pos.x, pos.y);
    input = auto.input;
    if (auto.arrived) G.ship.navTarget = null;
  }
  shipStep(G.ship, G.res, input, dt);

  /* Thrust particles. */
  if (G.ship.thrusting) {
    G.particles.push({
      x: G.ship.x - Math.cos(G.ship.angle) * 12,
      y: G.ship.y - Math.sin(G.ship.angle) * 12,
      vx: -Math.cos(G.ship.angle) * 60, vy: -Math.sin(G.ship.angle) * 60,
      life: 0.4, maxLife: 0.4, size: 2.5, color: '#ffb042',
    });
  }

  /* The star: scoop plasma inside the scoop ring, at a cost in hull. */
  const dStar = dist(G.ship.x, G.ship.y, 0, 0);
  if (dStar < STAR_SCOOP_RANGE) {
    scoopFuel(G.res, dt);
    if (G.warnTimer <= 0) {
      G.warnTimer = 10;
      logAdd(G.log, G.time, 'Scooping plasma off Ember — fuel up, hull cooking.', 'warn');
    }
  }
  if (G.warnTimer > 0) G.warnTimer -= dt;

  /* Asteroid collisions. */
  for (const rock of G.world.belt) {
    if (rock.mined) continue;
    const d = dist(G.ship.x, G.ship.y, rock.x, rock.y);
    if (d < rock.radius + SHIP_RADIUS) {
      const dmg = shipHitAsteroid(G.ship, G.res, rock);
      if (dmg > 0) {
        spawnBurst(G, rock.x, rock.y, '#9aa5b8');
        logAdd(G.log, G.time, 'Hull scrape on a belt rock. −' + dmg + ' hull.', 'warn');
        sfxHit();
      }
    }
  }

  /* Relic recovery by proximity. */
  for (const r of G.world.relics) {
    if (r.found) continue;
    if (dist(G.ship.x, G.ship.y, r.x, r.y) < RELIC_RANGE) {
      r.found = true;
      G.relicsFound++;
      G.res.relics++;
      logAdd(G.log, G.time, 'RELIC RECOVERED: ' + r.name + '. ' + r.blurb, 'found');
      sfxFound();
      showBanner('RELIC RECOVERED', r.name);
      checkWinReady(G);
    }
  }

  /* A scan in progress finishes when its timer runs out in range. */
  if (G.ship.scanTarget) {
    const t = G.ship.scanTarget;
    const pos = bodyPos(G, t);
    if (dist(G.ship.x, G.ship.y, pos.x, pos.y) > SCAN_RANGE + 40) {
      G.ship.scanTarget = null;
      G.ship.scanProgress = 0;
    } else {
      G.ship.scanProgress += dt / 1.2;
      if (G.ship.scanProgress >= 1) {
        completeScan(G, t);
        G.ship.scanTarget = null;
        G.ship.scanProgress = 0;
      }
    }
  }

  /* Adrift: out of fuel and barely moving. */
  if (shipIsAdrift(G.ship, G.res)) {
    G.adriftTimer += dt;
    if (G.adriftTimer > 6) endGame(G, false, 'adrift');
  } else {
    G.adriftTimer = 0;
  }
  if (G.res.hull <= 0) endGame(G, false, 'wrecked');
  if (G.res.fuel <= 0 && G.state === 'playing' && G.adriftTimer > 3) {
    showBanner('FUEL EMPTY', 'The Kestrel is drifting. Find a station — or a star.');
  }

  /* File the survey: win when the full survey is done and the ship is
     back at Wayfarer Gate. */
  if (G.winReady) {
    const gate = G.world.stations[0];
    if (dist(G.ship.x, G.ship.y, gate.x, gate.y) < DOCK_RANGE) {
      endGame(G, true, 'survey');
    }
  }

  /* Particles fade. */
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) G.particles.splice(i, 1);
  }

  /* Camera follows the ship unless a shot fixed it. */
  if (!G.camera.fixed) {
    G.camera.x += (G.ship.x - G.camera.x) * Math.min(1, dt * 4);
    G.camera.y += (G.ship.y - G.camera.y) * Math.min(1, dt * 4);
  }
}

/* Small burst of debris particles. */
function spawnBurst(G, x, y, color) {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    G.particles.push({
      x, y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90,
      life: 0.5, maxLife: 0.5, size: 2, color,
    });
  }
}

/* --- Survey actions ------------------------------------------------ */

/* Start a scan of the selected (or nearest) planet or signal. */
function tryScan(G) {
  if (G.state !== 'playing' || G.ship.scanTarget) return;
  const t = nearestScannable(G);
  if (!t) {
    logAdd(G.log, G.time, 'Nothing in scan range. Fly closer to a planet or a signal.', 'info');
    return;
  }
  G.ship.scanTarget = t;
  G.ship.scanProgress = 0;
  sfxScan();
}

/* The nearest unscanned planet or signal inside scan range. */
function nearestScannable(G) {
  let best = null, bestD = SCAN_RANGE;
  for (const p of G.world.planets) {
    if (p.scanned) continue;
    const pos = planetPos(p, G.time);
    const d = dist(G.ship.x, G.ship.y, pos.x, pos.y);
    if (d < bestD) { best = p; bestD = d; }
  }
  for (const s of G.world.signals) {
    if (s.scanned) continue;
    const d = dist(G.ship.x, G.ship.y, s.x, s.y);
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}

/* Apply a finished scan. */
function completeScan(G, t) {
  G.stats.scans++;
  if (t.kind === 'planet') {
    t.scanned = true;
    G.surveyed++;
    const rng = makeRng(hashSeed(t.id) + Math.floor(G.time));
    const data = SCAN_DATA_MIN + Math.floor(rng() * (SCAN_DATA_MAX - SCAN_DATA_MIN + 1));
    G.res.data += data;
    logAdd(G.log, G.time, 'Scanned ' + t.name + ' (' + t.biome + '): ' + t.blurb + ' +' + data + ' data.', 'found');
    sfxFound();
    showBanner('SURVEYED: ' + t.name.toUpperCase(), t.biome + ' · +' + data + ' data · ' + t.resource);
    checkWinReady(G);
  } else if (t.kind === 'signal') {
    t.scanned = true;
    G.res.data += 8;
    logAdd(G.log, G.time, 'Decoded ' + t.name + ': an old survey echo. +8 data.', 'found');
    sfxFound();
  }
  updateTargetPanel(G);
}

/* Mine the nearest unmined asteroid in range. */
function tryMine(G) {
  if (G.state !== 'playing') return;
  let best = null, bestD = MINE_RANGE;
  for (const rock of G.world.belt) {
    if (rock.mined) continue;
    const d = dist(G.ship.x, G.ship.y, rock.x, rock.y);
    if (d < bestD) { best = rock; bestD = d; }
  }
  if (!best) {
    logAdd(G.log, G.time, 'No mineable rock in range. The belt runs between Aurelia and Tombaugh.', 'info');
    return;
  }
  best.mined = true;
  G.res.ore += best.ore;
  G.stats.mines++;
  spawnBurst(G, best.x, best.y, '#c9a06a');
  logAdd(G.log, G.time, 'Mined a belt rock: +' + best.ore + ' ore (' + G.res.ore + ' held).', 'good');
  sfxMine();
}

/* Dock at a station in range: sell, refuel, repair. */
function tryDock(G) {
  if (G.state !== 'playing') return;
  let station = null, bestD = DOCK_RANGE;
  for (const s of G.world.stations) {
    const d = dist(G.ship.x, G.ship.y, s.x, s.y);
    if (d < bestD) { station = s; bestD = d; }
  }
  if (!station) {
    logAdd(G.log, G.time, 'No station in dock range. Wayfarer Gate is the lit ring.', 'info');
    return;
  }
  G.stats.trades++;
  const lines = [];
  if (G.res.ore > 0) {
    const earned = sellOre(G.res);
    lines.push('sold ' + (earned / ORE_PRICE) + ' ore for +' + earned + ' credits');
  }
  if (G.res.relics > 0) {
    const earned = sellRelic(G.res);
    lines.push('sold a relic for +' + earned + ' credits');
  }
  if (buyFuel(G.res)) lines.push('tank refuelled (−' + REFUEL_COST + ' cr)');
  if (buyRepair(G.res)) lines.push('hull repaired (−' + REPAIR_COST + ' cr)');
  if (lines.length === 0) lines.push('topped up nothing — tanks full, hold empty');
  logAdd(G.log, G.time, 'Docked at ' + station.name + ': ' + lines.join('; ') + '.', 'good');
  sfxTrade();
  showBanner('DOCKED: ' + station.name.toUpperCase(), lines.join(' · '));
  updateTargetPanel(G);
}

/* All survey goals done: the win waits on a return to the Gate. */
function checkWinReady(G) {
  if (G.surveyed >= 7 && G.relicsFound >= 3 && !G.winReady) {
    G.winReady = true;
    logAdd(G.log, G.time, 'SURVEY COMPLETE. Return to Wayfarer Gate to file it.', 'good');
    showBanner('SURVEY COMPLETE', 'Return to Wayfarer Gate to file the survey.');
  }
  const surveyEl = document.getElementById('obj-survey');
  const relicEl = document.getElementById('obj-relic');
  if (surveyEl) surveyEl.classList.toggle('done', G.surveyed >= 7);
  if (relicEl) relicEl.classList.toggle('done', G.relicsFound >= 3);
}

/* --- HUD ------------------------------------------------------------ */

function updateHUD(G) {
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const fuelBar = document.getElementById('fuel-bar');
  const hullBar = document.getElementById('hull-bar');
  if (fuelBar) fuelBar.style.width = clamp(G.res.fuel, 0, 100) + '%';
  if (hullBar) hullBar.style.width = clamp(G.res.hull, 0, 100) + '%';
  set('fuel-num', Math.round(G.res.fuel));
  set('hull-num', Math.round(G.res.hull));
  set('ore-num', G.res.ore);
  set('credits-num', G.res.credits);
  set('data-num', G.res.data);
  set('relics-num', G.relicsFound + '/3');
  set('survey-num', G.surveyed + '/7');
  set('clock-num', formatClock(G.time));
  const s1 = document.querySelector('#obj-survey span');
  const s2 = document.querySelector('#obj-relic span');
  if (s1) s1.textContent = G.surveyed + '/7';
  if (s2) s2.textContent = G.relicsFound + '/3';
}

/* Fill the target panel with what the selection is and what it offers. */
function updateTargetPanel(G) {
  const nameEl = document.getElementById('target-name');
  const infoEl = document.getElementById('target-info');
  const actEl = document.getElementById('target-actions');
  if (!nameEl || !infoEl || !actEl) return;
  const t = G.selected;
  actEl.innerHTML = '';
  if (!t) {
    nameEl.textContent = '— none —';
    infoEl.textContent = 'Click a planet, station or signal to fly there.';
    return;
  }
  const pos = bodyPos(G, t);
  const d = Math.round(dist(G.ship.x, G.ship.y, pos.x, pos.y));
  nameEl.textContent = t.name + ' · ' + d + ' km';
  const btn = (label, fn, enabled) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.disabled = !enabled;
    b.addEventListener('click', () => { ensureAudio(); fn(); });
    actEl.appendChild(b);
    return b;
  };
  if (t.kind === 'planet') {
    infoEl.textContent = t.biome + ' — ' + t.blurb + (t.scanned ? ' Surveyed ✓' : '');
    btn('Scan planet (F)', () => tryScan(G), d < SCAN_RANGE && !t.scanned);
    btn('Fly here', () => selectTarget(G, t), true);
  } else if (t.kind === 'station') {
    infoEl.textContent = t.blurb;
    btn('Dock & trade (Q)', () => tryDock(G), d < DOCK_RANGE);
    btn('Fly here', () => selectTarget(G, t), true);
  } else if (t.kind === 'relic') {
    infoEl.textContent = t.found ? 'Recovered ✓ — ' + t.blurb : t.blurb + ' Fly within 70 km to recover it.';
    btn('Fly here', () => selectTarget(G, t), true);
  } else if (t.kind === 'signal') {
    infoEl.textContent = t.blurb + (t.scanned ? ' Decoded ✓' : '');
    btn('Decode signal (F)', () => tryScan(G), d < SCAN_RANGE && !t.scanned);
    btn('Fly here', () => selectTarget(G, t), true);
  }
}

/* --- Flow ------------------------------------------------------------ */

let bannerTimer = null;
function showBanner(text, sub) {
  const b = document.getElementById('banner');
  if (!b) return;
  b.innerHTML = '';
  b.appendChild(document.createTextNode(text));
  if (sub) {
    const s = document.createElement('small');
    s.textContent = sub;
    b.appendChild(s);
  }
  b.classList.remove('hidden');
  if (bannerTimer) clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.add('hidden'), 2600);
}

/* End the run, won or lost, with the score and a restart. */
function endGame(G, won, reason) {
  if (G.state !== 'playing') return;
  G.state = won ? 'won' : 'lost';
  G.endReason = reason;
  const card = document.getElementById('endcard');
  const title = document.getElementById('end-title');
  const text = document.getElementById('end-text');
  const score = document.getElementById('end-score');
  const pts = finalScore(G.res, G.surveyed, G.relicsFound, G.time);
  if (won) {
    title.textContent = 'SURVEY FILED';
    text.textContent = 'All seven planets charted, all three relics home, and the Kestrel back at the Gate. The Ember Reach is mapped — and it is yours.';
    sfxWin();
  } else if (reason === 'adrift') {
    title.textContent = 'ADRIFT';
    text.textContent = 'The tank ran dry far from any dock. The Kestrel drifts in the dark, waiting for a rescue that never comes.';
    sfxLose();
  } else {
    title.textContent = 'HULL BREACH';
    text.textContent = 'The Kestrel came apart out in the Reach. The survey log survives — the ship does not.';
    sfxLose();
  }
  score.textContent = 'Score ' + pts + ' · ' + G.surveyed + '/7 surveyed · ' + G.relicsFound + '/3 relics · '
    + G.stats.scans + ' scans · ' + G.stats.mines + ' rocks mined · ' + formatClock(G.time);
  if (card) card.classList.remove('hidden');
  logAdd(G.log, G.time, won ? 'Survey filed at Wayfarer Gate. Score ' + pts + '.' : 'Run over: ' + reason + '. Score ' + pts + '.', won ? 'good' : 'warn');
  logRender(G.log);
}

/* Start over with the same seed. */
function restartGame(G) {
  const fresh = createGame(G.seed);
  const keepShot = G.shotMode;
  Object.keys(G).forEach((k) => delete G[k]);
  Object.assign(G, fresh);
  G.shotMode = keepShot;
  document.getElementById('endcard').classList.add('hidden');
  logRender(G.log);
  updateHUD(G);
  updateTargetPanel(G);
}

/* --- Boot ------------------------------------------------------------ */

let GAME = null;

function fitCanvas() {
  const c = document.getElementById('game');
  const w = window.innerWidth, h = window.innerHeight;
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  return { w, h };
}

let frameAcc = 0;
let prevFrameT = null;

function frameLoop(G, ctx, t) {
  /* dt is the gap between THIS frame's timestamp and the PREVIOUS
     frame's: comparing performance.now() with the current frame's own
     timestamp reads ~0 and starves the simulation. */
  let dt = prevFrameT === null ? STEP : (t - prevFrameT) / 1000;
  prevFrameT = t;
  if (dt > 0.25) dt = 0.25;
  if (dt < 0) dt = 0;
  /* Accumulate across frames: a single frame's dt is often a hair
     under one step at 60+ Hz, so a per-frame accumulator would starve
     the simulation and the ship would never move. */
  frameAcc += dt;
  let steps = 0;
  while (frameAcc >= STEP && steps < 5) {
    stepGame(G, STEP);
    frameAcc -= STEP;
    steps++;
  }
  if (steps === 5) frameAcc = 0;
  const view = fitCanvas();
  renderScene(ctx, G, view);
  updateHUD(G);
  requestAnimationFrame((t) => frameLoop(G, ctx, t));
}

function boot() {
  window.__gameErrors = [];
  window.addEventListener('error', (e) => window.__gameErrors.push(String(e.message || e.error)));
  const params = new URLSearchParams(window.location.search);
  const seed = parseInt(params.get('seed') || '1', 10) || 1;
  const shot = parseInt(params.get('shot') || '0', 10) || 0;
  const G = createGame(seed);
  GAME = G;
  G.shotMode = shot;
  window.__emberReach = G;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  bindInput(G);
  window.addEventListener('resize', fitCanvas);
  fitCanvas();
  logRender(G.log);
  updateHUD(G);
  updateTargetPanel(G);
  if (shot >= 1 && shot <= 4) {
    try {
      runShot(G, shot);
    } catch (e) {
      window.__gameErrors.push('shot failed: ' + e.message);
      window.__shotReady = true;
    }
    renderScene(ctx, G, fitCanvas());
    updateHUD(G);
  }
  requestAnimationFrame((t) => frameLoop(G, ctx, t));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
