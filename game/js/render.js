/* render.js — draws the Ember Reach: starfield, star, planets, belt,
   stations, relics, the ship, particles and the minimap. All art is
   procedural canvas drawing; the game ships no image assets. */
'use strict';

/* Draw the whole scene for the current camera. */
function renderScene(ctx, G, view) {
  const cam = G.camera;
  ctx.save();
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  drawNebulae(ctx, G, cam);
  drawStarfield(ctx, G, cam);
  drawStar(ctx, G.world.star);
  drawBelt(ctx, G.world.belt);
  for (const p of G.world.planets) drawPlanet(ctx, p, G.time);
  for (const s of G.world.stations) drawStation(ctx, s, G.time);
  for (const r of G.world.relics) drawRelic(ctx, r, G.time);
  for (const s of G.world.signals) drawSignal(ctx, s, G.time);
  drawNavLine(ctx, G);
  drawParticles(ctx, G);
  drawShip(ctx, G.ship, G.time);
  drawScanRing(ctx, G);
  drawLabels(ctx, G, cam);
  ctx.restore();
  drawMinimap(G);
}

/* Soft nebula washes, drawn behind the starfield at low alpha. */
function drawNebulae(ctx, G, cam) {
  for (const n of G.world.nebulae) {
    const px = n.x * 0.4 + cam.x * 0.6;
    const py = n.y * 0.4 + cam.y * 0.6;
    if (Math.abs(px - cam.x) > 900 / cam.zoom + n.r) continue;
    if (Math.abs(py - cam.y) > 600 / cam.zoom + n.r) continue;
    const g = ctx.createRadialGradient(px, py, 0, px, py, n.r);
    g.addColorStop(0, 'rgba(' + n.color + ', ' + n.alpha + ')');
    g.addColorStop(1, 'rgba(' + n.color + ', 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* Parallax starfield: two layers drifting against the camera. */
function drawStarfield(ctx, G, cam) {
  for (const layer of [0.25, 0.55]) {
    for (const s of G.world.stars) {
      const px = s.x * layer + cam.x * (1 - layer);
      const py = s.y * layer + cam.y * (1 - layer);
      if (Math.abs(px - cam.x) > 700 / cam.zoom + 60) continue;
      if (Math.abs(py - cam.y) > 450 / cam.zoom + 60) continue;
      const tw = 0.6 + 0.4 * Math.sin(G.time * 1.5 + s.tw);
      ctx.globalAlpha = s.bright * tw;
      ctx.fillStyle = '#cfe0ff';
      ctx.fillRect(px, py, s.size, s.size);
    }
  }
  ctx.globalAlpha = 1;
}

/* The red dwarf Ember with a hot glow. */
function drawStar(ctx, star) {
  const glow = ctx.createRadialGradient(star.x, star.y, star.radius * 0.4, star.x, star.y, star.radius * 2.6);
  glow.addColorStop(0, 'rgba(255, 140, 66, 0.55)');
  glow.addColorStop(0.4, 'rgba(255, 110, 50, 0.18)');
  glow.addColorStop(1, 'rgba(255, 110, 50, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius * 2.6, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(star.x - 40, star.y - 40, 20, star.x, star.y, star.radius);
  body.addColorStop(0, '#ffd9a0');
  body.addColorStop(0.55, '#ff8c42');
  body.addColorStop(1, '#c14a12');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
  ctx.fill();
}

/* The asteroid belt: grey tumbling rocks, dimmer once mined. */
function drawBelt(ctx, belt) {
  for (const rock of belt) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = rock.radius * (0.75 + ((i * 37) % 10) / 28);
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = rock.mined ? '#2c3448' : '#6b7280';
    ctx.fill();
    ctx.strokeStyle = '#3a4152';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

/* A planet: shaded sphere, surface spots, rings for Aurelia, orbit path. */
function drawPlanet(ctx, p, time) {
  const pos = planetPos(p, time);
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 150, 220, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, p.orbitR, 0, Math.PI * 2);
  ctx.stroke();
  if (p.hasRings) {
    ctx.translate(pos.x, pos.y);
    ctx.rotate(-0.4);
    ctx.strokeStyle = 'rgba(232, 182, 76, 0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.9, p.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(0.4);
    ctx.translate(-pos.x, -pos.y);
  }
  const g = ctx.createRadialGradient(pos.x - p.radius * 0.4, pos.y - p.radius * 0.4, p.radius * 0.1, pos.x, pos.y, p.radius);
  g.addColorStop(0, p.color);
  g.addColorStop(1, p.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  for (const s of p.spots) {
    const sx = pos.x + Math.cos(s.a) * s.r * p.radius;
    const sy = pos.y + Math.sin(s.a) * s.r * p.radius;
    ctx.beginPath();
    ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = p.scanned ? 'rgba(126, 226, 160, 0.9)' : 'rgba(160, 180, 230, 0.35)';
  ctx.lineWidth = p.scanned ? 2 : 1;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, p.radius + 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/* A station: a lit ring dock with spokes. */
function drawStation(ctx, s, time) {
  const pulse = 0.7 + 0.3 * Math.sin(time * 2);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.strokeStyle = '#8fa8d8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1b2c4e';
  ctx.beginPath();
  ctx.arc(0, 0, s.radius - 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffcf7a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, s.radius - 6, time * 0.3, time * 0.3 + Math.PI * 1.2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 207, 122, ' + pulse.toFixed(2) + ')';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * s.radius, Math.sin(a) * s.radius, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* A lost relic: a pulsing amber diamond, brighter once found, ringed by
   the debris of the ship that carried it. */
function drawRelic(ctx, r, time) {
  const pulse = 0.6 + 0.4 * Math.sin(time * 3);
  const drng = makeRng(hashSeed(r.id));
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.strokeStyle = 'rgba(120, 130, 150, 0.7)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 7; i++) {
    const a = drng() * Math.PI * 2;
    const d = 30 + drng() * 55;
    const w = 6 + drng() * 12, h = 3 + drng() * 5;
    ctx.save();
    ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
    ctx.rotate(drng() * Math.PI);
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }
  ctx.rotate(Math.PI / 4);
  ctx.globalAlpha = r.found ? 0.35 : 0.55 + 0.45 * pulse;
  ctx.fillStyle = r.found ? '#7ee2a0' : '#ffcf7a';
  ctx.fillRect(-7, -7, 14, 14);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = r.found ? '#7ee2a0' : '#ffcf7a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-12, -12, 24, 24);
  ctx.restore();
}

/* A faint signal: a small cyan cross that blinks. */
function drawSignal(ctx, s, time) {
  if (s.scanned) return;
  const on = Math.sin(time * 4) > 0;
  if (!on) return;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.strokeStyle = '#9be8ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, 0); ctx.lineTo(8, 0);
  ctx.moveTo(0, -8); ctx.lineTo(0, 8);
  ctx.stroke();
  ctx.restore();
}

/* Dotted line from the ship to its navigation target. */
function drawNavLine(ctx, G) {
  const t = G.ship.navTarget;
  if (!t) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 207, 122, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(G.ship.x, G.ship.y);
  ctx.lineTo(t.x, t.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/* Thrust and impact particles. */
function drawParticles(ctx, G) {
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/* Expanding ring while a scan is running. */
function drawScanRing(ctx, G) {
  if (G.ship.scanProgress <= 0 || !G.ship.scanTarget) return;
  const t = G.ship.scanTarget;
  const r = 30 + G.ship.scanProgress * 130;
  ctx.save();
  ctx.strokeStyle = 'rgba(155, 232, 255, ' + (1 - G.ship.scanProgress).toFixed(2) + ')';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/* Name labels above bodies, scaled so they stay readable. */
function drawLabels(ctx, G, cam) {
  const scale = 1 / cam.zoom;
  ctx.save();
  ctx.font = '600 ' + Math.round(13 * scale) + 'px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  for (const p of G.world.planets) {
    const pos = planetPos(p, G.time);
    ctx.fillStyle = p.scanned ? '#7ee2a0' : '#dfe8ff';
    ctx.fillText(p.name, pos.x, pos.y - p.radius - 10 * scale);
  }
  for (const s of G.world.stations) {
    ctx.fillStyle = '#ffcf7a';
    ctx.fillText(s.name, s.x, s.y - s.radius - 10 * scale);
  }
  for (const r of G.world.relics) {
    if (r.found) continue;
    ctx.fillStyle = '#ffcf7a';
    ctx.fillText('?', r.x, r.y - 22 * scale);
  }
  ctx.restore();
}

/* Corner minimap: the whole system, the ship and the objectives. */
function drawMinimap(G) {
  const mm = document.getElementById('minimap');
  if (!mm) return;
  const ctx = mm.getContext('2d');
  const W = mm.width, H = mm.height, C = W / 2;
  const scale = (W / 2 - 8) / G.world.systemRadius;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath();
  ctx.arc(C, C, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 150, 220, 0.25)';
  for (const p of G.world.planets) {
    ctx.beginPath();
    ctx.arc(C, C, p.orbitR * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of G.world.planets) {
    const pos = planetPos(p, G.time);
    ctx.fillStyle = p.scanned ? '#7ee2a0' : p.color;
    ctx.beginPath();
    ctx.arc(C + pos.x * scale, C + pos.y * scale, p.scanned ? 3 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of G.world.stations) {
    ctx.fillStyle = '#ffcf7a';
    ctx.fillRect(C + s.x * scale - 2, C + s.y * scale - 2, 4, 4);
  }
  for (const r of G.world.relics) {
    if (r.found) continue;
    ctx.fillStyle = '#ffcf7a';
    ctx.beginPath();
    ctx.arc(C + r.x * scale, C + r.y * scale, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(C + G.ship.x * scale, C + G.ship.y * scale, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.arc(C + G.ship.x * scale, C + G.ship.y * scale, 5, 0, Math.PI * 2);
  ctx.stroke();
}
