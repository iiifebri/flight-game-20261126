// Every tuning number and colour of Langit Biru in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. Distances are metres, speeds km/h, fuel in units, time in seconds.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One sortie lasts four minutes; then the flight is scored and the day is over. */
export const SORTIE_SECONDS = 240;

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'langit-biru.best';

/** Speed, in km/h, the plane settles at for a throttle setting from 0 to 1. */
export const SPEED = { min: 90, max: 240, airbrakeCap: 100 };
/** Below this speed the wing stops flying and the nose drops. */
export const STALL_SPEED = 90;
/** How fast the plane's speed chases its throttle target, per second. */
export const SPEED_RESPONSE = 0.8;
/** How fast the bank chases the steering input, in degrees per second. */
export const BANK_RATE = 60;
/** The steepest bank steering can ask for, in degrees. */
export const BANK_MAX = 18;
/** Lateral speed at full steering, in metres per second. */
export const STEER_RATE = 55;
/** Vertical speed at full climb input, in metres per second, up or down. */
export const CLIMB_RATE = 12;
/** How much the nose drops, in m/s of extra sink, while stalled. */
export const STALL_SINK = 8;

/** Fuel the plane starts a sortie with. */
export const FUEL_START = 100;
/** Fuel burned per second: idle 0.15, full throttle 0.60, cruise in between. */
export const FUEL_BURN = { idle: 0.15, full: 0.6 };
/** Fuel a ring gives back when the plane flies through it. */
export const FUEL_RING_BONUS = 3;
/** Below this fuel the LOW FUEL lamp starts flashing. */
export const FUEL_LOW = 25;

/** The eight golden rings of the course, in order: distance, height, lateral offset, radius. */
export const RING_COURSE = [
  { d: 400, h: 300, l: 0, r: 45 },
  { d: 800, h: 420, l: -60, r: 45 },
  { d: 1250, h: 350, l: 80, r: 45 },
  { d: 1700, h: 550, l: 0, r: 45 },
  { d: 2150, h: 480, l: -100, r: 38 },
  { d: 2600, h: 380, l: 120, r: 38 },
  { d: 3050, h: 600, l: 0, r: 38 },
  { d: 3500, h: 320, l: -40, r: 38 },
];
/** Rings this far into the course and later fly through the storm. */
export const STORM_FROM_RING = 5;
/** Passing within this far of a ring's centre is a perfect pass. */
export const PERFECT_RADIUS = 15;
/** Points for a ring, and the extra points for a perfect pass through its centre. */
export const RING_POINTS = 100;
export const PERFECT_BONUS = 50;
/** Points for touching down on the runway. */
export const LAND_POINTS = 500;

/** The runway at the end of the valley: distance, length, width, painted name. */
export const RUNWAY = { d: 4000, length: 600, width: 45, name: 'RWY 05' };
/** A landing counts only inside this speed window (km/h) and sink rate (m/s). */
export const LAND_SPEED_MIN = 90;
export const LAND_SPEED_MAX = 160;
export const LAND_MAX_SINK = 6;
/** The landing gear drops by itself this close to the ground near the runway. */
export const GEAR_HEIGHT = 150;

/** How far a storm gust can push the plane sideways or up/down, in m/s. */
export const WIND = { lateral: 12, vertical: 3 };

/** The valley's shape: flat floor out to this lateral distance, then hills climb. */
export const VALLEY = { floorHalfWidth: 180, hillTop: 250, hillHalfWidth: 300 };

export const PALETTE = {
  skyTop: '#2E7CD6',
  skyBottom: '#A8D4F0',
  sun: '#FFD84D',
  cloud: '#FFFFFF',
  mountainFar: '#7A9CC0',
  mountainNear: '#5B7FA8',
  fieldLight: '#7CC24A',
  fieldDark: '#5AA838',
  river: '#3FA7D6',
  road: '#9A938A',
  roof: '#C65A3C',
  wall: '#F2E3C6',
  runway: '#4A4A52',
  runwayLine: '#FFFFFF',
  runwayLight: '#FFE9A8',
  ring: '#FFC93C',
  ringGlow: '#FFD84D',
  ringEdge: '#E8A800',
  plane: '#FFC93C',
  planeRed: '#D63A2F',
  planeWhite: '#FFFFFF',
  canopy: '#BFE3F2',
  panel: 'rgba(10, 20, 35, 0.55)',
  text: '#FFFFFF',
  gold: '#FFD84D',
  fuel: '#FFB020',
  horizonSky: '#2E7CD6',
  horizonGround: '#8B5A2B',
  stormSky: '#4A5568',
  lightning: '#FFE95E',
  danger: '#E8442E',
  warning: '#FF7A1A',
  good: '#7CC24A',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
