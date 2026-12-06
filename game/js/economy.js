/* economy.js — fuel, ore, credits, data and hull.
   Fuel is the route decision: every burn costs, stations sell it back.
   Ore is mined from the belt and sold at stations. Data comes from
   scans. Relics are the prize that pays the most. */
'use strict';

const FUEL_MAX = 100;
const HULL_MAX = 100;
const FUEL_BURN_PER_SEC = 0.85;   /* full thrust */
const FUEL_SCOOP_RATE = 6;        /* skimming the star is fast and hot */
const REFUEL_COST = 15;           /* credits for a full tank */
const REPAIR_COST = 20;           /* credits for a full hull */
const ORE_PRICE = 3;              /* credits per unit of ore */
const RELIC_PRICE = 60;           /* credits per relic sold at a station */
const SCAN_DATA_MIN = 10;
const SCAN_DATA_MAX = 25;

/* Fresh resource state. */
function createResources() {
  return { fuel: FUEL_MAX, hull: HULL_MAX, ore: 0, credits: 40, data: 0, relics: 0 };
}

/* Burn fuel for thrust. Returns false when the tank runs dry. */
function burnFuel(res, dt, throttle) {
  if (res.fuel <= 0) return false;
  res.fuel = Math.max(0, res.fuel - FUEL_BURN_PER_SEC * throttle * dt);
  return res.fuel > 0;
}

/* Skim plasma near the star: fuel up, hull down. */
function scoopFuel(res, dt) {
  res.fuel = Math.min(FUEL_MAX, res.fuel + FUEL_SCOOP_RATE * dt);
  res.hull = Math.max(0, res.hull - 9 * dt);
}

/* Sell all ore at a station. Returns credits earned. */
function sellOre(res) {
  const earned = res.ore * ORE_PRICE;
  res.credits += earned;
  res.ore = 0;
  return earned;
}

/* Sell one relic at a station. Returns credits earned. */
function sellRelic(res) {
  if (res.relics <= 0) return 0;
  res.relics -= 1;
  res.credits += RELIC_PRICE;
  return RELIC_PRICE;
}

/* Buy a full tank. Returns true when the deal went through. */
function buyFuel(res) {
  if (res.fuel >= FUEL_MAX) return false;
  if (res.credits < REFUEL_COST) return false;
  res.credits -= REFUEL_COST;
  res.fuel = FUEL_MAX;
  return true;
}

/* Buy a full hull repair. Returns true when the deal went through. */
function buyRepair(res) {
  if (res.hull >= HULL_MAX) return false;
  if (res.credits < REPAIR_COST) return false;
  res.credits -= REPAIR_COST;
  res.hull = HULL_MAX;
  return true;
}

/* Score at the end of a run: data, ore value, credits and relics, with a
   time bonus for finishing the survey quickly. */
function finalScore(res, surveyed, relicsFound, clockSeconds) {
  const timeBonus = Math.max(0, 1200 - Math.floor(clockSeconds));
  return res.data + res.ore * ORE_PRICE + res.credits + relicsFound * 150
    + surveyed * 100 + timeBonus;
}
