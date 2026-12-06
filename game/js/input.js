/* input.js — keyboard and mouse. Thrust on WASD/arrows, brake on Space,
   click a body to fly there, wheel to zoom. Action keys work on the
   selected target when it is in range. */
'use strict';

/* Shared input state, read by the main loop. */
function createInput() {
  return {
    up: false, down: false, left: false, right: false, brake: false,
    mouseX: 0, mouseY: 0, clicked: null,
  };
}

/* Wire keyboard + mouse to the game. G is the live game state. */
function bindInput(G) {
  const input = G.input;
  const keyMap = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    Space: 'brake',
  };
  window.addEventListener('keydown', (e) => {
    ensureAudio();
    if (e.code === 'Space') e.preventDefault();
    const k = keyMap[e.code];
    if (k) input[k] = true;
    if (e.repeat) return;
    if (e.code === 'KeyF') tryScan(G);
    if (e.code === 'KeyE') tryMine(G);
    if (e.code === 'KeyQ') tryDock(G);
    if (e.code === 'KeyR') restartGame(G);
    if (e.code === 'Digit1') G.camera.zoom = 1.0;
    if (e.code === 'Digit2') G.camera.zoom = 0.55;
    if (e.code === 'Digit3') G.camera.zoom = 0.32;
  });
  window.addEventListener('keyup', (e) => {
    const k = keyMap[e.code];
    if (k) input[k] = false;
  });
  const canvas = document.getElementById('game');
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
  });
  canvas.addEventListener('click', (e) => {
    ensureAudio();
    const r = canvas.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    clickWorld(G, mx, my, r.width, r.height);
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.88 : 1.14;
    G.camera.zoom = clamp(G.camera.zoom * factor, 0.25, 1.6);
  }, { passive: false });
  const restartBtn = document.getElementById('end-restart');
  if (restartBtn) restartBtn.addEventListener('click', () => restartGame(G));
}

/* Convert a screen click to a world point and pick a target there. */
function clickWorld(G, mx, my, viewW, viewH) {
  const cam = G.camera;
  const wx = (mx - viewW / 2) / cam.zoom + cam.x;
  const wy = (my - viewH / 2) / cam.zoom + cam.y;
  let best = null, bestD = 120 / cam.zoom + 30;
  const consider = (body, x, y, radius) => {
    const d = dist(wx, wy, x, y);
    if (d < radius + bestD && d < bestD + radius) {
      if (!best || d - radius < bestD) { best = body; bestD = d - radius; }
    }
  };
  for (const p of G.world.planets) {
    const pos = planetPos(p, G.time);
    consider(p, pos.x, pos.y, p.radius);
  }
  for (const s of G.world.stations) consider(s, s.x, s.y, s.radius);
  for (const r of G.world.relics) consider(r, r.x, r.y, 26);
  for (const s of G.world.signals) consider(s, s.x, s.y, 22);
  if (best) {
    selectTarget(G, best);
  } else {
    /* Empty space: set a plain navigation point. */
    G.ship.navTarget = { x: wx, y: wy, kind: 'point', name: 'Nav point' };
    G.selected = null;
    updateTargetPanel(G);
  }
}

/* Make a body the selected target and fly the ship toward it. */
function selectTarget(G, body) {
  G.selected = body;
  const pos = bodyPos(G, body);
  G.ship.navTarget = { x: pos.x, y: pos.y, kind: body.kind, name: body.name, ref: body };
  updateTargetPanel(G);
}

/* Where a body is right now (planets move on their orbits). */
function bodyPos(G, body) {
  if (body.kind === 'planet') return planetPos(body, G.time);
  return { x: body.x, y: body.y };
}
