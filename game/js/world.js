/* world.js — builds the Ember Reach star system from a seed.
   One red dwarf star, seven planets worth reaching, an asteroid belt,
   two stations, three lost relics and three faint signals. Every body
   carries the flavour text the log and the target panel show. */
'use strict';

/* Static catalogue of the seven planets. Orbits and angles are rolled
   from the seed; names, biomes and resources are fixed fiction. */
const PLANET_CATALOGUE = [
  { id: 'cinder',   name: 'Cinder',   biome: 'lava plains',     resource: 'ferric ore',   color: '#e2603a', dark: '#7a2c14', radius: 46, orbit: 620,  blurb: 'Rivers of cooling basalt. Ferric ore glints in every flow.' },
  { id: 'verdant',  name: 'Verdant',  biome: 'ocean world',     resource: 'bio-data',     color: '#3fae6a', dark: '#144d2c', radius: 58, orbit: 1050, blurb: 'A single world-ocean. Something sings below the ice shelves.' },
  { id: 'kharon',   name: 'Kharon',   biome: 'ice wastes',      resource: 'cryo crystals', color: '#9fd8ef', dark: '#2e5a74', radius: 42, orbit: 1500, blurb: 'Methane glaciers grind over a buried sea. Cold that bites steel.' },
  { id: 'aurelia',  name: 'Aurelia',  biome: 'ringed giant',    resource: 'helium-3',     color: '#e8b64c', dark: '#8a6420', radius: 96, orbit: 2150, blurb: 'A banded giant wearing a bright ring. Scoop helium-3 from its skirts.' },
  { id: 'tombaugh', name: 'Tombaugh', biome: 'cratered rock',   resource: 'rare metals',   color: '#b08968', dark: '#5e4630', radius: 38, orbit: 2900, blurb: 'Impact craters full of exposed veins. The old mines are silent.' },
  { id: 'mire',     name: 'Mire',     biome: 'spore swamps',    resource: 'spore samples', color: '#7fae3f', dark: '#3c5a1c', radius: 52, orbit: 3600, blurb: 'Warm swamps breathe glowing spores. Handle the samples gently.' },
  { id: 'halo',     name: 'Halo',     biome: 'ring habitat',    resource: 'archive data',  color: '#c9a7ff', dark: '#5a3d99', radius: 62, orbit: 4400, blurb: 'A broken ring habitat, spinning dark. Its archives are intact.' },
];

const RELIC_CATALOGUE = [
  { id: 'choir-bell', name: 'The Choir Bell',    blurb: 'A bell that rings in no air. It hums when the Kestrel nears.' },
  { id: 'lens',       name: "Cartographer's Lens", blurb: 'A lens that once mapped a thousand systems. It still remembers.' },
  { id: 'beacon',     name: 'First Light Beacon',  blurb: 'The first beacon ever lit in the Reach. Its lamp is cold now.' },
];

/* Build the whole system. Returns the world object the game plays in. */
function buildWorld(seed) {
  const rng = makeRng(seed);
  const star = { x: 0, y: 0, radius: 210, name: 'Ember', color: '#ff8c42' };

  const planets = PLANET_CATALOGUE.map((p, i) => {
    const angle = rng() * Math.PI * 2;
    const orbitR = p.orbit + rngRange(rng, -60, 60);
    const orbitSpeed = (0.02 + rng() * 0.015) * (i % 2 === 0 ? 1 : -1);
    const prng = makeRng(hashSeed(p.id));
    const spots = [];
    for (let s = 0; s < 14; s++) {
      spots.push({ a: prng() * Math.PI * 2, r: prng() * 0.72, size: 2 + prng() * 5 });
    }
    return {
      kind: 'planet', id: p.id, name: p.name, biome: p.biome, resource: p.resource,
      color: p.color, dark: p.dark, radius: p.radius, orbitR, angle, orbitSpeed,
      blurb: p.blurb, spots, scanned: false, hasRings: p.id === 'aurelia',
    };
  });

  /* Asteroid belt between Aurelia and Tombaugh. */
  const belt = [];
  for (let i = 0; i < 90; i++) {
    const a = rng() * Math.PI * 2;
    const r = rngRange(rng, 2450, 2750);
    belt.push({
      kind: 'asteroid', id: 'rock-' + i,
      x: Math.cos(a) * r, y: Math.sin(a) * r,
      radius: rngRange(rng, 7, 18), ore: rngInt(rng, 5, 15),
      spin: rngRange(rng, -0.4, 0.4), rot: rng() * Math.PI * 2,
      mined: false,
    });
  }

  const stations = [
    { kind: 'station', id: 'wayfarer', name: 'Wayfarer Gate', x: Math.cos(0.6) * 1500, y: Math.sin(0.6) * 1500, radius: 34,
      blurb: 'The last lit dock in the Reach. Fuel, repairs and a fair price for ore.' },
    { kind: 'station', id: 'depot', name: 'Ember Depot', x: Math.cos(3.9) * 3800, y: Math.sin(3.9) * 3800, radius: 30,
      blurb: 'A fuel depot run by an old hauler crew. They pay well for relics.' },
  ];

  const relics = RELIC_CATALOGUE.map((r, i) => {
    const a = 1.2 + i * 2.1 + rng() * 0.5;
    const rr = 900 + i * 1400 + rngRange(rng, 0, 300);
    return {
      kind: 'relic', id: r.id, name: r.name, blurb: r.blurb,
      x: Math.cos(a) * rr, y: Math.sin(a) * rr, radius: 16, found: false,
    };
  });

  const signals = [];
  for (let i = 0; i < 3; i++) {
    const a = rng() * Math.PI * 2;
    const rr = rngRange(rng, 1200, 4600);
    signals.push({
      kind: 'signal', id: 'signal-' + (i + 1), name: 'Faint Signal ' + (i + 1),
      x: Math.cos(a) * rr, y: Math.sin(a) * rr, radius: 12, scanned: false,
      blurb: 'A narrow-band whisper on an old survey frequency.',
    });
  }

  /* Starfield backdrop, fixed to the world (parallax in the renderer). */
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: rngRange(rng, -5200, 5200), y: rngRange(rng, -5200, 5200),
      size: rng() < 0.85 ? 1 : 2, tw: rng() * Math.PI * 2,
      bright: rngRange(rng, 0.35, 1),
    });
  }

  /* Faint nebula clouds: soft colour washes that keep deep space from
     reading as empty black. */
  const nebulae = [];
  const nebulaColors = ['88, 60, 180', '40, 120, 160', '180, 110, 40', '60, 140, 90'];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rngRange(rng, -4800, 4800), y: rngRange(rng, -4800, 4800),
      r: rngRange(rng, 700, 1500), color: rngPick(rng, nebulaColors),
      alpha: rngRange(rng, 0.05, 0.1),
    });
  }

  return { seed, star, planets, belt, stations, relics, signals, stars, nebulae, systemRadius: 5200 };
}

/* Current position of a planet on its orbit. */
function planetPos(p, time) {
  const a = p.angle + p.orbitSpeed * time;
  return { x: Math.cos(a) * p.orbitR, y: Math.sin(a) * p.orbitR };
}

/* Every scannable / visitable body in one list, for targeting. */
function allBodies(world) {
  return [].concat(world.planets, world.stations, world.relics, world.signals);
}
