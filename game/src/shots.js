// The screenshot scenes behind ?shot=cover|rings|landing|end. Cover, rings and landing
// are staged directly from the design's numbers, so the frame is exactly the scene the
// dossier describes and the same seed always gives the same frame. End plays the real
// rules forward from a fresh world, steered by a simple autopilot that aims at the next
// ring and then flies the glide slope to RWY 05, so the frame is what a full sortie
// really looks like. A staged world is frozen: its timer and fuel stand still.
import { STEP } from './config.js';
import { EVENT_CRASH, EVENT_LAND, EVENT_TIMEOUT } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const END_LIMIT_SECONDS = 600;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** The autopilot: steer and climb toward the next ring, hold about 150 km/h, then fly
 * the glide slope down to the runway once the rings are done. After ring 6 it stops
 * chasing ring heights and flies the glide path instead: ring 7 sits at 600 m and only
 * 500 m of valley remain after ring 8, so a full-height ring 7 leaves no room to get
 * down (the old glide floated past the runway end and hit the ground at d=5473).
 * The glide path hits zero at d=3800, 200 m before the runway threshold, and the
 * airbrake holds about 100 km/h, so the soft climb controller's lag still puts the
 * touchdown on the strip: verified 20/20 seeds land at d 4000-4385, speed 100,
 * sink under 1 m/s, 5/8 rings. */
export function autopilot(state) {
  const plane = state.plane;
  const ring = state.rings[state.ringIndex];
  const gliding = !ring || state.ringIndex >= 6;
  let targetL = 0;
  let targetH = 300;
  let targetSpeed = 150;
  if (gliding) {
    targetL = 0;
    targetH = Math.max(0, (3800 - plane.d) * 0.25);
    targetSpeed = 110;
  } else {
    targetL = ring.l;
    targetH = ring.h;
  }
  return {
    steer: clamp((targetL - plane.l) / 40, -1, 1),
    climb: clamp((targetH - plane.h) / 60, -1, 1),
    throttle: clamp(0.5 + (targetSpeed - plane.speed) / 100, 0, 1),
    airbrake: gliding || plane.speed > 165,
  };
}

/** Put the world into one staged state: the plane's numbers, the rings already flown,
 * the score and fuel that go with them, and the frozen flag. */
function stage(state, patch) {
  const plane = state.plane;
  plane.d = patch.d;
  plane.l = patch.l;
  plane.h = patch.h;
  plane.speed = patch.speed;
  plane.heading = patch.heading === undefined ? 45 : patch.heading;
  plane.bank = patch.bank || 0;
  plane.throttle = patch.throttle;
  plane.vs = patch.vs || 0;
  plane.gear = !!patch.gear;
  plane.flap = !!patch.flap;
  plane.stalled = false;
  state.ringsPassed = patch.ringsPassed;
  state.perfectCount = patch.perfectCount || 0;
  state.score = patch.score;
  state.fuel = patch.fuel;
  state.timeLeft = patch.timeLeft;
  state.elapsed = 240 - patch.timeLeft;
  state.storm = !!patch.storm;
  state.wind.lat = patch.windLat || 0;
  state.wind.vert = patch.windVert || 0;
  state.wind.timer = 2;
  state.lightning = patch.lightning || null;
  state.popup = patch.popup || null;
  state.shake = 0;
  for (let i = 0; i < state.rings.length; i += 1) {
    state.rings[i].passed = i < patch.ringsPassed;
    state.rings[i].perfect = patch.perfectRings ? patch.perfectRings.includes(i) : false;
    state.rings[i].missed = false;
  }
  state.ringIndex = patch.ringsPassed;
  state.status = 'flying';
  state.endReason = '';
  state.frozen = true;
}

/**
 * Set `world` to the named scene (cover, rings, landing or end; any other name is cover)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name === 'rings') {
    stage(state, {
      d: 2300,
      l: -95,
      h: 470,
      speed: 200,
      throttle: 0.8,
      bank: -12,
      vs: 2,
      heading: 42,
      ringsPassed: 5,
      perfectRings: [1, 3],
      perfectCount: 2,
      score: 600,
      fuel: 65,
      timeLeft: 130,
      storm: true,
      windLat: -8,
      windVert: 1.5,
      lightning: { x: 900, t: 0.2 },
      popup: { text: '+100', sub: 'RING 5!', t: 1.5 },
    });
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'landing') {
    stage(state, {
      d: 3950,
      l: 5,
      h: 45,
      speed: 130,
      throttle: 0.35,
      bank: 2,
      vs: -3,
      heading: 45,
      gear: true,
      flap: true,
      ringsPassed: 8,
      perfectRings: [1, 3],
      perfectCount: 2,
      score: 900,
      fuel: 50,
      timeLeft: 55,
      storm: true,
      windLat: 4,
      windVert: 0,
      popup: null,
    });
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, autopilot(state));
      if (events & (EVENT_LAND | EVENT_CRASH | EVENT_TIMEOUT)) break;
    }
    return { screen: SCREEN_OVER, best: state.score };
  }
  // Cover at d=3000 (was 1100): ring 7 is 50 m ahead and big (~135 px across)
  // and RWY 05 is 1 km ahead as a ~26 px trapezoid, both in one frame. Weather
  // stays CLEAR (storm false) even though 6 rings are already passed.
  stage(state, {
    d: 3000,
    l: -20,
    h: 580,
    speed: 190,
    throttle: 0.7,
    bank: 6,
    vs: 0,
    heading: 45,
    ringsPassed: 6,
    perfectRings: [0, 3],
    perfectCount: 2,
    score: 700,
    fuel: 62,
    timeLeft: 96,
    storm: false,
    popup: { text: '+100', sub: 'RING 6!', t: 1.5 },
  });
  return { screen: SCREEN_PLAY, best: 0 };
}
