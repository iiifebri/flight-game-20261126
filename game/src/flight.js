// The flight model: throttle, steering, climb, stall and storm wind. It moves Si Kuning
// through the valley and leaves every rule decision (rings, terrain, landing) to world.js.
import {
  BANK_MAX,
  BANK_RATE,
  CLIMB_RATE,
  FUEL_BURN,
  GEAR_HEIGHT,
  LAND_MAX_SINK,
  LAND_SPEED_MAX,
  LAND_SPEED_MIN,
  PERFECT_RADIUS,
  RUNWAY,
  SPEED,
  SPEED_RESPONSE,
  STALL_SINK,
  STALL_SPEED,
  STEER_RATE,
  WIND,
} from './config.js';
import { terrainHeightAt } from './terrain.js';

/** One step of flying: speed chases the throttle, the bank chases the steering, the nose
 * chases the climb input, and the storm shoves the plane around while it lasts. */
export function updateFlight(state, controls, dt, random) {
  const plane = state.plane;
  plane.throttle = Math.min(1, Math.max(0, controls.throttle));
  const outOfFuel = state.fuel <= 0;
  let target = outOfFuel ? 60 : SPEED.min + plane.throttle * (SPEED.max - SPEED.min);
  if (controls.airbrake) target = Math.min(target, SPEED.airbrakeCap);
  plane.speed += (target - plane.speed) * Math.min(1, dt * SPEED_RESPONSE);

  const wantBank = controls.steer * BANK_MAX;
  const bankStep = Math.max(-BANK_RATE * dt, Math.min(BANK_RATE * dt, wantBank - plane.bank));
  plane.bank += bankStep;
  plane.l = Math.min(280, Math.max(-280, plane.l + controls.steer * STEER_RATE * dt));

  const wantVs = controls.climb * CLIMB_RATE;
  plane.vs += (wantVs - plane.vs) * Math.min(1, dt * 2);
  plane.stalled = plane.speed < STALL_SPEED;
  if (plane.stalled) plane.vs -= STALL_SINK * dt;
  plane.h = Math.max(0, plane.h + plane.vs * dt);

  if (state.storm) {
    state.wind.timer -= dt;
    if (state.wind.timer <= 0) {
      state.wind.lat = (random() * 2 - 1) * WIND.lateral;
      state.wind.vert = (random() * 2 - 1) * WIND.vertical;
      state.wind.timer = 1 + random() * 1.5;
    }
    plane.l = Math.min(280, Math.max(-280, plane.l + state.wind.lat * dt));
    plane.h = Math.max(0, plane.h + state.wind.vert * dt);
  }

  plane.d += (plane.speed / 3.6) * dt;
  plane.heading = 45 + controls.steer * 8;

  if (!outOfFuel) {
    const burn = FUEL_BURN.idle + plane.throttle * (FUEL_BURN.full - FUEL_BURN.idle);
    state.fuel = Math.max(0, state.fuel - burn * dt);
  }

  plane.gear = plane.h < GEAR_HEIGHT && plane.d > RUNWAY.d - 800;
  plane.flap = plane.gear;
  if (plane.stalled) state.shake = 0.25;
  else if (state.storm) state.shake = 0.12;
  else state.shake = 0;
}

/** What happened when the plane crossed the active ring's distance: 'perfect' through its
 * centre, 'pass' through the ring, 'miss' past it, or null when no ring was crossed. */
export function checkRingPass(state, prevD) {
  const ring = state.rings[state.ringIndex];
  if (!ring) return null;
  if (prevD < ring.d && state.plane.d >= ring.d) {
    const off = Math.hypot(state.plane.l - ring.l, state.plane.h - ring.h);
    if (off <= PERFECT_RADIUS) return 'perfect';
    if (off <= ring.r) return 'pass';
    return 'miss';
  }
  return null;
}

/** Whether the plane has touched the valley: the mountain's name when high, the ground's
 * when low, or null while still in the air. The runway strip is judged by checkLanding. */
export function checkTerrainHit(state) {
  const plane = state.plane;
  const ground = terrainHeightAt(plane.l, plane.d);
  if (plane.h <= ground) return ground >= 100 ? 'HIT THE MOUNTAIN' : 'HIT THE GROUND';
  return null;
}

/** Whether the plane has reached the runway strip low enough to land: 'land' for a good
 * touchdown, 'too-hard' for a heavy one, 'too-fast' outside the landing window, or null
 * while still flying toward it. */
export function checkLanding(state) {
  const plane = state.plane;
  const onStrip =
    plane.d >= RUNWAY.d &&
    plane.d <= RUNWAY.d + RUNWAY.length &&
    Math.abs(plane.l) <= RUNWAY.width / 2;
  if (!onStrip || plane.h > 1.5) return null;
  if (Math.abs(plane.vs) > LAND_MAX_SINK) return 'too-hard';
  if (plane.speed < LAND_SPEED_MIN || plane.speed > LAND_SPEED_MAX) return 'too-fast';
  return 'land';
}
