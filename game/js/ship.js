/* ship.js — the survey vessel Kestrel: thrust, drift, damage and the
   autopilot that flies it to a clicked target. */
'use strict';

const SHIP_ACCEL = 260;      /* px per second squared at full thrust */
const SHIP_MAX_SPEED = 430;  /* px per second */
const SHIP_DRAG = 0.55;      /* velocity retained per second of coasting */
const SHIP_RADIUS = 12;

/* Fresh ship, parked beside Wayfarer Gate. */
function createShip(world) {
  const gate = world.stations[0];
  return {
    x: gate.x + 90, y: gate.y + 60, vx: 0, vy: 0, angle: -0.6,
    thrusting: false, brake: false, navTarget: null, scanProgress: 0,
    scanTarget: null, collideCooldown: 0, heatCooldown: 0,
  };
}

/* Apply one physics step. input: {up,down,left,right,brake}. */
function shipStep(ship, res, input, dt) {
  let ax = 0, ay = 0;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  const mag = Math.sqrt(ax * ax + ay * ay);
  ship.thrusting = false;
  if (mag > 0 && res.fuel > 0) {
    ax /= mag; ay /= mag;
    ship.vx += ax * SHIP_ACCEL * dt;
    ship.vy += ay * SHIP_ACCEL * dt;
    ship.angle = Math.atan2(ay, ax);
    ship.thrusting = true;
    burnFuel(res, dt, 1);
  }
  if (input.brake) {
    ship.vx *= Math.pow(0.02, dt);
    ship.vy *= Math.pow(0.02, dt);
  } else {
    const drag = Math.pow(SHIP_DRAG, dt);
    ship.vx *= drag;
    ship.vy *= drag;
  }
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx *= SHIP_MAX_SPEED / speed;
    ship.vy *= SHIP_MAX_SPEED / speed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.collideCooldown > 0) ship.collideCooldown -= dt;
  if (ship.heatCooldown > 0) ship.heatCooldown -= dt;
}

/* Steer toward a target point: returns synthetic input for shipStep.
   Slows down inside the arrival radius so the ship settles on target. */
function autopilotInput(ship, tx, ty) {
  const dx = tx - ship.x, dy = ty - ship.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  const stopDist = 90 + speed * 0.9;
  const input = { up: false, down: false, left: false, right: false, brake: false };
  if (d < 26) {
    input.brake = speed > 24;
    return { input, arrived: true, dist: d };
  }
  if (d < stopDist && speed > 60) {
    /* Bleed speed: thrust against the velocity, not toward the target. */
    const ivx = -ship.vx / speed, ivy = -ship.vy / speed;
    if (ivy < -0.3) input.up = true;
    if (ivy > 0.3) input.down = true;
    if (ivx < -0.3) input.left = true;
    if (ivx > 0.3) input.right = true;
    return { input, arrived: false, dist: d };
  }
  const nx = dx / d, ny = dy / d;
  if (ny < -0.3) input.up = true;
  if (ny > 0.3) input.down = true;
  if (nx < -0.3) input.left = true;
  if (nx > 0.3) input.right = true;
  return { input, arrived: false, dist: d };
}

/* Bounce off an asteroid: damage, a shove and a short invulnerability. */
function shipHitAsteroid(ship, res, rock) {
  if (ship.collideCooldown > 0) return 0;
  ship.collideCooldown = 0.6;
  const d = Math.max(1, dist(ship.x, ship.y, rock.x, rock.y));
  const nx = (ship.x - rock.x) / d, ny = (ship.y - rock.y) / d;
  ship.vx = nx * 190;
  ship.vy = ny * 190;
  res.hull = Math.max(0, res.hull - 8);
  return 8;
}

/* The ship is adrift: out of fuel and barely moving. */
function shipIsAdrift(ship, res) {
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  return res.fuel <= 0 && speed < 12;
}

/* Draw the Kestrel: a dart hull, cockpit glint and engine flame. */
function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5;
    ctx.beginPath();
    ctx.moveTo(-10, 5);
    ctx.lineTo(-10 - flick, 0);
    ctx.lineTo(-10, -5);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 176, 66, 0.9)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-10, 3);
    ctx.lineTo(-10 - flick * 0.55, 0);
    ctx.lineTo(-10, -3);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 236, 170, 0.95)';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, 9);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, -9);
  ctx.closePath();
  ctx.fillStyle = '#e8eefc';
  ctx.fill();
  ctx.strokeStyle = '#8fa8d8';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-2, 4);
  ctx.lineTo(-2, -4);
  ctx.closePath();
  ctx.fillStyle = '#ffcf7a';
  ctx.fill();
  ctx.restore();
}
