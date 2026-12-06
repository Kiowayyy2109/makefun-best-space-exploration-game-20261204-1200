/* shots.js — deterministic demo flights for the screenshots.
   Each shot fast-forwards the real simulation through the real code
   paths (autopilot, scan, mine, dock, relic recovery), then freezes
   the scene and raises window.__shotReady for the capture script.
   Shot 1 is the cover: the Kestrel beside Cinder after a scan.
   Shot 2 is the system map. Shot 3 is a station trade. Shot 4 is a
   relic recovery. */
'use strict';

const SHOT_SEED = 1;

/* Fly the autopilot toward a body until it arrives (or the budget ends).
   Recomputes the body's position every tick: planets move. Planets and
   stations are approached to a standoff ring, not flown into. */
function approachPoint(G, body) {
  const pos = bodyPos(G, body);
  if (body.kind === 'planet') {
    const d = Math.max(1, dist(0, 0, pos.x, pos.y));
    const k = (body.radius + 100) / d;
    return { x: pos.x + pos.x * k, y: pos.y + pos.y * k };
  }
  if (body.kind === 'station') {
    const d = Math.max(1, dist(0, 0, pos.x, pos.y));
    const k = (body.radius + 70) / d;
    return { x: pos.x + pos.x * k, y: pos.y + pos.y * k };
  }
  return pos;
}

function driveTo(G, body, maxTicks) {
  let ticks = 0;
  while (ticks < maxTicks) {
    const aim = approachPoint(G, body);
    const nav = { x: aim.x, y: aim.y, kind: body.kind, name: body.name, ref: null };
    G.ship.navTarget = nav;
    stepGame(G, 1 / 60);
    ticks++;
    const d = dist(G.ship.x, G.ship.y, aim.x, aim.y);
    if (d < 40) return ticks;
  }
  return ticks;
}

/* Hold position for a number of ticks (lets a scan finish, lets dust settle). */
function driveHold(G, ticks) {
  for (let i = 0; i < ticks; i++) stepGame(G, 1 / 60);
}

/* The shared opening every shot plays: scan Cinder, mine two rocks.
   Leaves the ship with ore, data and a log worth showing. */
function drivePrelude(G) {
  const cinder = G.world.planets[0];
  driveTo(G, cinder, 2400);
  selectTarget(G, cinder);
  tryScan(G);
  driveHold(G, 150);
  let mined = 0, guard = 0;
  while (mined < 2 && guard < 40) {
    guard++;
    let best = null, bestD = 1e9;
    for (const rock of G.world.belt) {
      if (rock.mined) continue;
      const d = dist(G.ship.x, G.ship.y, rock.x, rock.y);
      if (d < bestD) { best = rock; bestD = d; }
    }
    if (!best) break;
    driveTo(G, best, 1200);
    const before = G.res.ore;
    tryMine(G);
    if (G.res.ore > before) mined++;
  }
}

/* Run one shot, then freeze the scene for the screenshot. */
function runShot(G, n) {
  drivePrelude(G);
  if (n === 2) {
    /* System map: wide camera on the star, ship near the gate. */
    G.camera.x = 0; G.camera.y = 0; G.camera.zoom = 0.32;
    G.camera.fixed = true;
  } else if (n === 3) {
    /* Station trade: dock at Wayfarer Gate, sell ore, refuel. */
    const gate = G.world.stations[0];
    driveTo(G, gate, 2400);
    selectTarget(G, gate);
    tryDock(G);
    driveHold(G, 30);
    G.camera.zoom = 0.85;
  } else if (n === 4) {
    /* Relic recovery: fly to the Choir Bell and pick it up. */
    const relic = G.world.relics[0];
    driveTo(G, relic, 3000);
    driveHold(G, 90);
    selectTarget(G, relic);
    G.camera.zoom = 1.0;
  } else {
    /* Cover: back beside Cinder, engines warm, log full. */
    const cinder = G.world.planets[0];
    driveTo(G, cinder, 2400);
    selectTarget(G, cinder);
    G.camera.zoom = 1.0;
  }
  G.frozen = true;
  updateHUD(G);
  logRender(G.log);
  updateTargetPanel(G);
  window.__shotReady = true;
}
