// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over. On the title screen Si Kuning
// flies itself as a demo, steered by the same autopilot that stages the end screenshot.
//
// ?seed=N fixes the valley. ?shot=cover|rings|landing|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createTerrain } from './terrain.js';
import { createWorld, EVENT_CRASH, EVENT_LAND, EVENT_RING, EVENT_TIMEOUT } from './world.js';
import {
  ACTION_AIRBRAKE,
  ACTION_CONFIRM,
  ACTION_PAUSE,
  ACTION_THROTTLE_DOWN,
  ACTION_THROTTLE_UP,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { autopilot, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** One W or S press moves the throttle by this much. */
const THROTTLE_STEP = 0.1;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
// The terrain first: it installs itself as the active valley, so the flight model and the
// renderer agree on where the mountains are.
const terrain = createTerrain(createRandom(seed));
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, terrain);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let throttle = 0.5;
  let airbrake = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each ring.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    throttle = 0.5;
    airbrake = false;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Fly the eight rings and land on RWY 05.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    const state = world.state;
    announce(`${state.endReason} Score ${state.score}. Rings ${state.ringsPassed} of 8. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_THROTTLE_UP) throttle = Math.min(1, throttle + THROTTLE_STEP);
    if (actions & ACTION_THROTTLE_DOWN) throttle = Math.max(0, throttle - THROTTLE_STEP);
    if (actions & ACTION_AIRBRAKE) airbrake = !airbrake;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      if (world.state.status !== 'flying') world.reset();
      else world.step(STEP, autopilot(world.state));
      return;
    }
    const controls = { steer: input.steer(), climb: input.climb(), throttle, airbrake };
    const events = world.step(STEP, controls);
    if (events & (EVENT_LAND | EVENT_CRASH | EVENT_TIMEOUT)) endGame();
    else if (events & EVENT_RING) {
      announce(`Ring ${world.state.ringsPassed} of 8. Score ${world.state.score}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, terrain);
  }

  // Leaving the tab pauses a running game rather than letting Si Kuning fly unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Langit Biru. Press Enter or click to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
