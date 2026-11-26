// The game's rules and state, with no drawing and no browser in it: Si Kuning, the eight
// golden rings, fuel, the sortie timer, the storm and the score. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react without the world
// knowing about screens or sound.
import {
  FUEL_LOW,
  FUEL_RING_BONUS,
  FUEL_START,
  LAND_POINTS,
  PERFECT_BONUS,
  RING_COURSE,
  RING_POINTS,
  SORTIE_SECONDS,
  STORM_FROM_RING,
} from './config.js';
import { checkLanding, checkRingPass, checkTerrainHit, updateFlight } from './flight.js';

export const EVENT_RING = 1;
export const EVENT_PERFECT = 2;
export const EVENT_CRASH = 4;
export const EVENT_LAND = 8;
export const EVENT_TIMEOUT = 16;

export function createWorld(random) {
  const state = {
    plane: {
      d: 0,
      l: 0,
      h: 300,
      speed: 150,
      heading: 45,
      bank: 0,
      throttle: 0.5,
      vs: 0,
      gear: false,
      flap: false,
      stalled: false,
    },
    rings: RING_COURSE.map((ring) => ({ ...ring, passed: false, perfect: false, missed: false })),
    ringIndex: 0,
    score: 0,
    perfectCount: 0,
    ringsPassed: 0,
    fuel: FUEL_START,
    timeLeft: SORTIE_SECONDS,
    elapsed: 0,
    storm: false,
    wind: { lat: 0, vert: 0, timer: 0 },
    popup: null,
    status: 'flying',
    endReason: '',
    frozen: false,
    lightning: null,
    shake: 0,
  };

  function reset() {
    state.plane.d = 0;
    state.plane.l = 0;
    state.plane.h = 300;
    state.plane.speed = 150;
    state.plane.heading = 45;
    state.plane.bank = 0;
    state.plane.throttle = 0.5;
    state.plane.vs = 0;
    state.plane.gear = false;
    state.plane.flap = false;
    state.plane.stalled = false;
    for (const ring of state.rings) {
      ring.passed = false;
      ring.perfect = false;
      ring.missed = false;
    }
    state.ringIndex = 0;
    state.score = 0;
    state.perfectCount = 0;
    state.ringsPassed = 0;
    state.fuel = FUEL_START;
    state.timeLeft = SORTIE_SECONDS;
    state.elapsed = 0;
    state.storm = false;
    state.wind.lat = 0;
    state.wind.vert = 0;
    state.wind.timer = 0;
    state.popup = null;
    state.status = 'flying';
    state.endReason = '';
    state.frozen = false;
    state.lightning = null;
    state.shake = 0;
  }

  /** The storm arrives with the fifth ring: wind, rain and lightning from here on. */
  function startStorm() {
    if (state.storm) return;
    state.storm = true;
    state.wind.timer = 0;
  }

  /** A ring flown through: points, fuel back, a popup, and the next ring becomes active. */
  function passRing(ring, perfect) {
    ring.passed = true;
    ring.perfect = perfect;
    state.ringsPassed += 1;
    if (perfect) state.perfectCount += 1;
    state.score += RING_POINTS + (perfect ? PERFECT_BONUS : 0);
    state.fuel = Math.min(100, state.fuel + FUEL_RING_BONUS);
    state.popup = {
      text: perfect ? `+${RING_POINTS + PERFECT_BONUS}` : `+${RING_POINTS}`,
      sub: perfect ? `PERFECT RING ${state.ringIndex + 1}!` : `RING ${state.ringIndex + 1}!`,
      t: 1.5,
    };
    state.ringIndex += 1;
    if (state.ringIndex + 1 >= STORM_FROM_RING) startStorm();
  }

  /** A ring flown past outside its circle: no points, the next ring comes up anyway. */
  function missRing(ring) {
    ring.missed = true;
    state.ringIndex += 1;
    if (state.ringIndex + 1 >= STORM_FROM_RING) startStorm();
  }

  /** A good touchdown: landing points plus what the fuel and the clock have left. */
  function landPlane() {
    state.score += LAND_POINTS + Math.round(state.fuel) * 5 + Math.round(state.timeLeft) * 2;
    state.status = 'landed';
    state.endReason = 'TOUCHDOWN!';
  }

  /** A crash: the reason is shown on the crash screen. */
  function crashPlane(reason) {
    state.status = 'crashed';
    state.endReason = reason;
  }

  /**
   * One fixed step. `controls` is { steer, climb, throttle, airbrake }. A frozen world
   * (a staged screenshot) does not advance: the timer and the fuel stand still.
   */
  function step(dt, controls) {
    if (state.frozen || state.status !== 'flying') return 0;
    let events = 0;
    state.elapsed += dt;
    state.timeLeft = Math.max(0, SORTIE_SECONDS - state.elapsed);
    const prevD = state.plane.d;
    updateFlight(state, controls, dt, random);

    const crossed = checkRingPass(state, prevD);
    if (crossed === 'perfect' || crossed === 'pass') {
      passRing(state.rings[state.ringIndex], crossed === 'perfect');
      events |= EVENT_RING;
      if (crossed === 'perfect') events |= EVENT_PERFECT;
    } else if (crossed === 'miss') {
      missRing(state.rings[state.ringIndex]);
    }

    if (state.popup) {
      state.popup.t -= dt;
      if (state.popup.t <= 0) state.popup = null;
    }

    const landing = checkLanding(state);
    if (landing === 'land') {
      landPlane();
      return events | EVENT_LAND;
    }
    if (landing === 'too-hard') {
      crashPlane('TOO HARD');
      return events | EVENT_CRASH;
    }
    if (landing === 'too-fast') {
      crashPlane('TOO FAST');
      return events | EVENT_CRASH;
    }
    const hit = checkTerrainHit(state);
    if (hit) {
      crashPlane(hit);
      return events | EVENT_CRASH;
    }

    if (state.storm) {
      if (state.lightning) {
        state.lightning.t -= dt;
        if (state.lightning.t <= 0) state.lightning = null;
      } else if (random() < dt * 0.25) {
        state.lightning = { x: 200 + random() * 880, t: 0.25 };
      }
    }

    if (state.timeLeft <= 0) {
      state.status = 'timeout';
      state.endReason = 'OUT OF TIME';
      return events | EVENT_TIMEOUT;
    }
    return events;
  }

  /** Whether the fuel lamp should flash. Exported for the renderer, not a rule. */
  function lowFuel() {
    return state.fuel < FUEL_LOW;
  }

  reset();
  return { state, reset, step, passRing, missRing, landPlane, crashPlane, startStorm, lowFuel };
}
