// The valley: its shape (the height rule), its contents (houses, trees, rivers, clouds,
// hills) and how it is drawn. The height rule and the drawing share one data set, so a
// mountain that looks tall is tall where the plane flies. A page holds exactly one
// terrain, so createTerrain also installs it as the active one for terrainHeightAt.
import { PALETTE, RUNWAY, VALLEY } from './config.js';

let activeTerrain = null;

/** The valley's contents, laid out once from the seed: ridges, houses, trees, rivers,
 * clouds and the runway's edge lights. */
export function createTerrain(random) {
  const hills = [];
  const hillCount = 6 + Math.floor(random() * 3);
  for (let i = 0; i < hillCount; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const l =
      side * (VALLEY.floorHalfWidth + 20 + random() * (VALLEY.hillHalfWidth - VALLEY.floorHalfWidth - 20));
    hills.push({ l, w: 40 + random() * 50, h: 60 + random() * 190 });
  }
  const houses = [];
  const houseCount = 5 + Math.floor(random() * 3);
  for (let i = 0; i < houseCount; i += 1) {
    houses.push({
      d: 300 + random() * 3400,
      l: (random() < 0.5 ? -1 : 1) * (60 + random() * 100),
      w: 20 + random() * 10,
      h: 12 + random() * 8,
    });
  }
  const trees = [];
  const treeCount = 12 + Math.floor(random() * 5);
  for (let i = 0; i < treeCount; i += 1) {
    trees.push({ d: 200 + random() * 3600, l: (random() * 2 - 1) * 170, r: 6 + random() * 6 });
  }
  const rivers = [];
  const riverCount = 1 + Math.floor(random() * 2);
  for (let i = 0; i < riverCount; i += 1) {
    rivers.push({ d: 800 + i * 1400 + random() * 300, w: 30 + random() * 20 });
  }
  const clouds = [];
  for (let i = 0; i < 10; i += 1) {
    clouds.push({
      d: 300 + random() * 3600,
      l: (random() * 2 - 1) * 250,
      h: 450 + random() * 200,
      s: 40 + random() * 40,
    });
  }
  const lights = [];
  for (let d = RUNWAY.d; d <= RUNWAY.d + RUNWAY.length; d += 100) {
    lights.push({ d, l: -RUNWAY.width / 2 - 8 });
    lights.push({ d, l: RUNWAY.width / 2 + 8 });
  }
  activeTerrain = { hills, houses, trees, rivers, clouds, lights };
  return activeTerrain;
}

/** The ground's height at a lateral offset: the tallest ridge whose triangle covers it,
 * or the valley floor (0) between the ridges. */
function heightFor(l, terrain) {
  let h = 0;
  for (const hill of terrain.hills) {
    const t = 1 - Math.abs(l - hill.l) / hill.w;
    if (t > 0) h = Math.max(h, hill.h * t);
  }
  return h;
}

/** The ground's height under a point: 0 on the runway strip and the valley floor, the
 * ridge height where the hills rise. */
export function terrainHeightAt(l, d) {
  if (!activeTerrain) return 0;
  if (Math.abs(l) <= RUNWAY.width / 2 && d >= RUNWAY.d && d <= RUNWAY.d + RUNWAY.length) return 0;
  return heightFor(l, activeTerrain);
}

/** The camera for one frame: a chase view from behind the plane. project() turns a
 * valley point into a screen point and a scale; points behind the plane return null. */
export function makeView(plane) {
  const horizonY = 380;
  return {
    cx: 640,
    cy: 360,
    horizonY,
    project(l, h, d) {
      const rel = d - plane.d;
      if (rel < -60) return null;
      const f = 1 / (1 + Math.max(0, rel) / 400);
      return { x: 640 + (l - plane.l) * 2.0 * f, y: horizonY + (plane.h - h) * 0.5 * f, s: f, rel };
    },
  };
}

/** The sky: gradient, sun and clouds. Clouds are drawn in the sky layer, behind the hills. */
export function drawSky(ctx, view, state, terrain) {
  const gradient = ctx.createLinearGradient(0, 0, 0, view.horizonY);
  if (state.storm) {
    gradient.addColorStop(0, PALETTE.stormSky);
    gradient.addColorStop(1, '#6B7A8F');
  } else {
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyBottom);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1280, view.horizonY + 1);
  if (!state.storm) {
    const glow = ctx.createRadialGradient(1050, 110, 8, 1050, 110, 130);
    glow.addColorStop(0, PALETTE.sun);
    glow.addColorStop(1, 'rgba(255, 216, 77, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(900, 0, 300, 260);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(1050, 110, 34, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = state.storm ? 'rgba(220, 228, 238, 0.75)' : 'rgba(255, 255, 255, 0.92)';
  for (const cloud of terrain.clouds) {
    const p = view.project(cloud.l, cloud.h, cloud.d);
    if (!p || p.s < 0.05) continue;
    const w = cloud.s * 2 * p.s;
    const h = w * 0.38;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.x - w * 0.45, p.y + h * 0.2, w * 0.6, h * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.x + w * 0.45, p.y + h * 0.2, w * 0.6, h * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The ground and everything on it: the valley floor, the ridges on the horizon, the
 * rivers, the village road, the runway with its lights and number, houses and trees. */
export function drawGround(ctx, view, state, terrain) {
  const plane = state.plane;
  const ground = ctx.createLinearGradient(0, view.horizonY, 0, 720);
  ground.addColorStop(0, PALETTE.fieldLight);
  ground.addColorStop(1, PALETTE.fieldDark);
  ctx.fillStyle = ground;
  ctx.fillRect(0, view.horizonY, 1280, 720 - view.horizonY);

  for (let i = 0; i < terrain.hills.length; i += 1) {
    const hill = terrain.hills[i];
    const x = 640 + (hill.l - plane.l) * 1.6;
    const baseY = view.horizonY + 4;
    const apexY = view.horizonY + 4 - hill.h * 0.55;
    const halfW = hill.w * 1.6;
    ctx.fillStyle = i % 2 === 0 ? PALETTE.mountainFar : PALETTE.mountainNear;
    ctx.beginPath();
    ctx.moveTo(x - halfW, baseY);
    ctx.lineTo(x, apexY);
    ctx.lineTo(x + halfW, baseY);
    ctx.closePath();
    ctx.fill();
  }

  for (const river of terrain.rivers) {
    const a = view.project(-180, 0, river.d - river.w / 2);
    const b = view.project(180, 0, river.d - river.w / 2);
    const c = view.project(180, 0, river.d + river.w / 2);
    const d = view.project(-180, 0, river.d + river.w / 2);
    if (!a || !b || !c || !d) continue;
    ctx.fillStyle = PALETTE.river;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = PALETTE.road;
  ctx.lineCap = 'round';
  const roadStart = Math.max(0, plane.d - 100);
  const roadEnd = plane.d + 1500;
  let prev = null;
  for (let d = roadStart; d <= roadEnd; d += 100) {
    const l = -100 + 30 * Math.sin(d / 300);
    const p = view.project(l, 0, d);
    if (!p) continue;
    if (prev) {
      ctx.lineWidth = Math.max(1, 10 * p.s);
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    prev = p;
  }

  if (RUNWAY.d + RUNWAY.length > plane.d - 60 && RUNWAY.d < plane.d + 3000) {
    const left = [];
    const right = [];
    const start = Math.max(RUNWAY.d, plane.d - 50);
    for (let d = start; d <= RUNWAY.d + RUNWAY.length; d += 100) {
      const rel = d - plane.d;
      const f = 1 / (1 + Math.max(0, rel) / 400);
      const y = view.horizonY + plane.h * 0.5 * f;
      const halfW = (RUNWAY.width / 2) * 2.0 * f;
      left.push({ x: 640 - halfW, y });
      right.push({ x: 640 + halfW, y });
    }
    // Past the runway's far end there is no strip left to draw; the dashes, the
    // number and the lights below are each safe on their own.
    if (left.length > 0) {
      ctx.fillStyle = PALETTE.runway;
      ctx.beginPath();
      ctx.moveTo(left[0].x, left[0].y);
      for (const p of left) ctx.lineTo(p.x, p.y);
      for (let i = right.length - 1; i >= 0; i -= 1) ctx.lineTo(right[i].x, right[i].y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = PALETTE.runwayLine;
    for (let d = RUNWAY.d + 50; d < RUNWAY.d + RUNWAY.length; d += 100) {
      const rel = d - plane.d;
      if (rel < 0) continue;
      const f = 1 / (1 + rel / 400);
      const y1 = view.horizonY + plane.h * 0.5 * f;
      const rel2 = d + 50 - plane.d;
      const f2 = 1 / (1 + Math.max(0, rel2) / 400);
      const y2 = view.horizonY + plane.h * 0.5 * f2;
      ctx.lineWidth = Math.max(1, 3 * f);
      ctx.beginPath();
      ctx.moveTo(640, y1);
      ctx.lineTo(640, y2);
      ctx.stroke();
    }
    const numRel = RUNWAY.d + 60 - plane.d;
    if (numRel > 0) {
      const f = 1 / (1 + numRel / 400);
      if (f > 0.15) {
        ctx.fillStyle = PALETTE.runwayLine;
        ctx.font = `bold ${Math.round(60 * f)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('05', 640, view.horizonY + plane.h * 0.5 * f + 30 * f);
      }
    }
    for (const light of terrain.lights) {
      const p = view.project(light.l, 0, light.d);
      if (!p || p.s < 0.08) continue;
      ctx.fillStyle = PALETTE.runwayLight;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3 * p.s + 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const billboards = [];
  for (const house of terrain.houses) billboards.push({ kind: 'house', ...house });
  for (const tree of terrain.trees) billboards.push({ kind: 'tree', ...tree });
  billboards.sort((a, b) => b.d - a.d);
  for (const item of billboards) {
    const p = view.project(item.l, 0, item.d);
    if (!p || p.s < 0.05) continue;
    if (item.kind === 'house') {
      const w = item.w * 2 * p.s;
      const h = item.h * 2 * p.s;
      ctx.fillStyle = PALETTE.wall;
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = PALETTE.roof;
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2 - 2, p.y - h);
      ctx.lineTo(p.x, p.y - h - h * 0.55);
      ctx.lineTo(p.x + w / 2 + 2, p.y - h);
      ctx.closePath();
      ctx.fill();
    } else {
      const r = item.r * 2 * p.s;
      ctx.fillStyle = '#6B4A2F';
      ctx.fillRect(p.x - r * 0.12, p.y - r * 0.7, r * 0.24, r * 0.7);
      ctx.fillStyle = PALETTE.fieldDark;
      ctx.beginPath();
      ctx.arc(p.x, p.y - r * 0.9, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
