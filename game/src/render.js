// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The chase view is sky, valley, rings and Si Kuning, with the instruments and the
// big ALT / SPD / HDG numbers over it. Text that holds a number is rebuilt only when the
// number changes, so a frame allocates nothing.
import { FIELD, FONT, PALETTE } from './config.js';
import { drawGround, drawSky, makeView } from './terrain.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 140, line: 34, bottom: 72 };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const ringsLabel = cachedLabel('RINGS ');
  const timeLabel = cachedLabel('TIME ');
  const altLabel = cachedLabel('ALT ');
  const spdLabel = cachedLabel('SPD ');
  const hdgLabel = cachedLabel('HDG ');
  const fuelLabel = cachedLabel('FUEL ');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function font(size, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, weight) {
    context.font = font(size, weight);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function mmss(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const minutes = Math.floor(total / 60);
    const rest = total - minutes * 60;
    return `${minutes}:${rest < 10 ? '0' : ''}${rest}`;
  }

  /** The next three rings ahead of the plane, drawn as glowing gold circles in the sky. */
  function drawRings(state, camera) {
    for (let offset = 0; offset < 3; offset += 1) {
      const ring = state.rings[state.ringIndex + offset];
      if (!ring) continue;
      const p = camera.project(ring.l, ring.h, ring.d);
      if (!p || p.s < 0.04) continue;
      const radius = ring.r * 2.0 * p.s;
      const active = offset === 0;
      context.fillStyle = 'rgba(255, 216, 77, 0.22)';
      context.beginPath();
      context.arc(p.x, p.y, radius * 1.35, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255, 201, 60, 0.10)';
      context.beginPath();
      context.arc(p.x, p.y, radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = active ? PALETTE.ring : PALETTE.ringEdge;
      context.lineWidth = Math.max(2, 7 * p.s);
      context.beginPath();
      context.arc(p.x, p.y, radius, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = PALETTE.ringEdge;
      context.lineWidth = Math.max(1, 2 * p.s);
      context.beginPath();
      context.arc(p.x, p.y, radius * 0.82, 0, Math.PI * 2);
      context.stroke();
      if (active && p.s > 0.2) {
        context.font = font(Math.max(12, Math.round(22 * p.s)), 'bold');
        context.fillStyle = PALETTE.gold;
        context.textAlign = 'center';
        context.fillText(`RING ${state.ringIndex + 1}`, p.x, p.y - radius - 10);
      }
    }
  }

  /** Si Kuning from the side, nose to the right, banking with the steering. Drawn at the
   * centre of the screen in play, lower and tilted when the sortie is over. */
  function drawPlane(state, screen) {
    const plane = state.plane;
    const over = screen === SCREEN_OVER;
    const cx = 640;
    const cy = over ? 520 : 360;
    const tilt = over ? (state.status === 'crashed' ? -0.6 : 0) : (plane.bank * Math.PI) / 180 / 2;
    const jitter = state.shake > 0 && !over ? Math.sin(state.elapsed * 40) * state.shake * 8 : 0;
    if (!over) {
      const shadow = makeView(plane).project(plane.l, 0, plane.d + 30);
      if (shadow && plane.h > 20) {
        const alpha = 0.22 * Math.max(0, 1 - plane.h / 800);
        context.fillStyle = `rgba(20, 30, 20, ${alpha})`;
        context.beginPath();
        context.ellipse(shadow.x, shadow.y, 60 * shadow.s + 12, 8 * shadow.s + 3, 0, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.save();
    context.translate(cx + jitter, cy);
    context.rotate(tilt);
    context.scale(1.15, 1.15);
    if (plane.gear) {
      context.strokeStyle = '#3A3A42';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(-30, 8);
      context.lineTo(-30, 24);
      context.moveTo(35, 8);
      context.lineTo(35, 24);
      context.stroke();
      context.fillStyle = '#222228';
      context.beginPath();
      context.arc(-30, 28, 7, 0, Math.PI * 2);
      context.arc(35, 28, 7, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.planeWhite;
    context.fillRect(-72, -4, 26, 5);
    context.fillStyle = PALETTE.planeRed;
    context.beginPath();
    context.moveTo(-56, -10);
    context.lineTo(-78, -46);
    context.lineTo(-40, -8);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.planeWhite;
    context.fillRect(-16, 9, 56, 5);
    if (plane.flap) {
      context.fillStyle = PALETTE.planeRed;
      context.fillRect(28, 12, 14, 4);
    }
    context.save();
    context.beginPath();
    context.ellipse(0, 0, 75, 13, 0, 0, Math.PI * 2);
    context.clip();
    context.fillStyle = PALETTE.plane;
    context.fillRect(-75, -13, 150, 26);
    context.fillStyle = PALETTE.planeRed;
    context.fillRect(-75, 2, 150, 8);
    context.fillStyle = PALETTE.planeWhite;
    for (const wx of [-32, -12, 8, 28]) {
      context.beginPath();
      context.arc(wx, -6, 3.2, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    context.fillStyle = PALETTE.canopy;
    context.beginPath();
    context.ellipse(32, -12, 22, 9, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.planeWhite;
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(32, -12, 22, 9, 0, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = 'rgba(255, 255, 255, 0.35)';
    context.beginPath();
    context.ellipse(79, 0, 3, 34, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.planeWhite;
    context.beginPath();
    context.arc(79, 0, 5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    if (over && state.status === 'crashed') {
      context.fillStyle = 'rgba(120, 120, 120, 0.5)';
      for (const [dx, dy, r] of [[-90, -30, 16], [-70, -48, 22], [-46, -62, 14]]) {
        context.beginPath();
        context.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  /** One small dial: dark face, glowing rim, a needle and a digital readout under it. */
  function drawDial(x, y, radius, label, value, min, max, unit) {
    context.fillStyle = 'rgba(10, 20, 35, 0.72)';
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.stroke();
    const frac = Math.min(1, Math.max(0, (value - min) / (max - min)));
    const angle = -Math.PI * 0.75 + frac * Math.PI * 1.5;
    context.strokeStyle = PALETTE.text;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + Math.cos(angle) * (radius - 8), y + Math.sin(angle) * (radius - 8));
    context.stroke();
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(x, y, 4, 0, Math.PI * 2);
    context.fill();
    context.font = font(13, 'bold');
    context.fillStyle = PALETTE.text;
    context.textAlign = 'center';
    context.fillText(label, x, y + radius + 16);
    context.font = font(15, 'bold');
    context.fillText(`${Math.round(value)}${unit}`, x, y + radius + 32);
  }

  /** The artificial horizon: sky and ground split by the bank, with a fixed aircraft mark. */
  function drawAttitude(x, y, radius, bank, vs) {
    context.save();
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.clip();
    context.fillStyle = 'rgba(10, 20, 35, 0.72)';
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    context.translate(x, y);
    context.rotate((-bank * Math.PI) / 180);
    context.translate(0, Math.max(-radius, Math.min(radius, vs * 2)));
    context.fillStyle = PALETTE.skyBottom;
    context.fillRect(-radius, -radius, radius * 2, radius);
    context.fillStyle = PALETTE.fieldDark;
    context.fillRect(-radius, 0, radius * 2, radius);
    context.strokeStyle = PALETTE.text;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-radius, 0);
    context.lineTo(radius, 0);
    context.stroke();
    context.restore();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = PALETTE.text;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x - 22, y);
    context.lineTo(x - 6, y);
    context.moveTo(x + 6, y);
    context.lineTo(x + 22, y);
    context.beginPath();
    context.arc(x, y, 4, 0, Math.PI * 2);
    context.stroke();
    context.font = font(13, 'bold');
    context.fillStyle = PALETTE.text;
    context.textAlign = 'center';
    context.fillText('ATT', x, y + radius + 16);
  }

  /** The instruments: big ALT / SPD / HDG numbers bottom left, the dials and the attitude
   * indicator bottom right, score and rings top left, the clock top centre, fuel top right. */
  function drawHud(state) {
    const plane = state.plane;
    context.textBaseline = 'alphabetic';
    context.fillStyle = PALETTE.panel;
    context.fillRect(16, 14, 300, 64);
    text(scoreLabel(state.score), 32, 42, 26, PALETTE.text, 'left', 'bold');
    text(ringsLabel(`${state.ringsPassed}/8`), 32, 68, 20, PALETTE.gold, 'left', 'bold');
    text(`PERFECT ${state.perfectCount}`, 200, 68, 20, PALETTE.text, 'left');

    context.fillStyle = PALETTE.panel;
    context.fillRect(540, 14, 200, 52);
    text(timeLabel(mmss(state.timeLeft)), 640, 50, 28, PALETTE.text, 'center', 'bold');
    if (state.storm) {
      context.fillStyle = PALETTE.warning;
      context.beginPath();
      context.arc(762, 40, 16, 0, Math.PI * 2);
      context.fill();
      text('!', 762, 46, 22, PALETTE.text, 'center', 'bold');
      text('STORM', 786, 47, 18, PALETTE.warning, 'left', 'bold');
    }

    context.fillStyle = PALETTE.panel;
    context.fillRect(964, 14, 300, 64);
    const low = state.fuel < 25;
    const blink = low && Math.floor(state.elapsed * 2) % 2 === 0;
    text(fuelLabel(`${Math.round(state.fuel)}%`), 980, 42, 26, blink ? PALETTE.danger : PALETTE.text, 'left', 'bold');
    if (low) text('LOW FUEL', 1244, 42, 20, PALETTE.danger, 'right', 'bold');
    // The bar lives BELOW the label now: it used to sit on the same line (y 28)
    // and the "FUEL xx%" text ran straight into it in every screenshot.
    context.fillStyle = 'rgba(255, 255, 255, 0.18)';
    context.fillRect(980, 52, 264, 12);
    context.fillStyle = state.fuel > 50 ? PALETTE.good : state.fuel > 25 ? PALETTE.fuel : PALETTE.danger;
    context.fillRect(980, 52, 264 * (state.fuel / 100), 12);

    context.fillStyle = PALETTE.panel;
    context.fillRect(16, 606, 460, 98);
    text(altLabel(`${Math.round(plane.h)} m`), 32, 646, 30, PALETTE.text, 'left', 'bold');
    text(spdLabel(`${Math.round(plane.speed)} km/h`), 32, 684, 30, PALETTE.text, 'left', 'bold');
    text(hdgLabel(`${String(Math.round(plane.heading)).padStart(3, '0')}°`), 300, 646, 30, PALETTE.text, 'left', 'bold');
    const thr = `THR ${Math.round(plane.throttle * 100)}%`;
    text(thr, 300, 684, 24, PALETTE.gold, 'left', 'bold');

    // GEAR / FLAP used to sit at x 420 on the same lines as HDG / THR, and the
    // HDG number ("HDG 045°") runs to about x 445, so GEAR printed over it.
    // They now get their own panel bottom right, clear of every number.
    if (plane.gear || plane.flap) {
      context.fillStyle = PALETTE.panel;
      context.fillRect(964, 606, 300, 98);
      if (plane.gear) text('GEAR', 980, 646, 20, PALETTE.good, 'left', 'bold');
      if (plane.flap) text('FLAP', 980, 684, 20, PALETTE.good, 'left', 'bold');
    }

    // The dial row sits higher and smaller than before (centres y 630, radius 30):
    // the old row (y 648, radius 34) put the value readouts on baseline 718,
    // half off the bottom of the 720 frame.
    drawDial(560, 630, 30, 'V/S', plane.vs, -15, 15, '');
    drawDial(660, 630, 30, 'SPD', plane.speed, 0, 260, '');
    drawAttitude(790, 630, 38, plane.bank, plane.vs);
    drawDial(900, 630, 30, 'FUEL', state.fuel, 0, 100, '%');
    // The wind readout used to live bottom right (y 640/666), which is now the
    // GEAR / FLAP panel's home; it moves to one centred line under the top strip.
    if (state.storm) {
      const arrow = state.wind.lat >= 0 ? '→' : '←';
      text(`WIND ${arrow} ${Math.abs(Math.round(state.wind.lat))} m/s · GUSTS`, 640, 92, 20, PALETTE.warning, 'center', 'bold');
    }

    if (state.popup) {
      context.font = font(54, 'bold');
      context.fillStyle = PALETTE.gold;
      context.textAlign = 'center';
      context.fillText(state.popup.text, 640, 220);
      context.font = font(30, 'bold');
      context.fillStyle = PALETTE.text;
      context.fillText(state.popup.sub, 640, 262);
    }
    if (plane.stalled && state.status === 'flying') {
      const show = Math.floor(state.elapsed * 3) % 2 === 0;
      if (show) {
        context.font = font(34, 'bold');
        context.fillStyle = PALETTE.danger;
        context.textAlign = 'center';
        context.fillText('STALL — NOSE DOWN', 640, 320);
      }
    }
  }

  /** The storm's rain: slanted streaks, placed from the elapsed time so the same frame
   * always shows the same rain. */
  function drawRain(state) {
    context.strokeStyle = 'rgba(200, 220, 240, 0.28)';
    context.lineWidth = 1.5;
    context.beginPath();
    for (let i = 0; i < 40; i += 1) {
      const x = (i * 137 + state.elapsed * 300) % 1280;
      const y = (i * 89 + state.elapsed * 500) % 720;
      context.moveTo(x, y);
      context.lineTo(x - 8, y + 22);
    }
    context.stroke();
  }

  /** A lightning bolt from the sky at the flash's x, plus the flash that lights the frame. */
  function drawLightning(state) {
    const bolt = state.lightning;
    if (!bolt) return;
    context.fillStyle = 'rgba(255, 255, 230, 0.12)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    let x = bolt.x;
    let y = 0;
    context.strokeStyle = PALETTE.lightning;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x, y);
    while (y < 380) {
      x += Math.sin(x * 12.9898 + y * 78.233) * 30;
      y += 55;
      context.lineTo(x, y);
    }
    context.stroke();
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 50, PALETTE.text, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.text, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 42, 24, PALETTE.gold, 'center', 'bold');
  }

  const TITLE_LINES = [
    'Terbang di Lembah Hijau. Lewati 8 cincin emas,',
    'atur throttle dan bahan bakar, lalu mendarat di RWY 05',
    'sebelum 4 menit habis.',
    '',
    '← → belok    ↑ ↓ naik / turun    W / S throttle',
    'Space airbrake    P jeda',
  ];
  const PAUSED_LINES = ['Si Kuning menunggu di udara.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the valley, the rings and the plane, then the HUD or a panel. */
  function draw(state, screen, best, terrain) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0b0d12';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const camera = makeView(state.plane);
    drawSky(context, camera, state, terrain);
    drawGround(context, camera, state, terrain);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawRings(state, camera);
    drawPlane(state, screen);
    if (state.storm) {
      drawRain(state);
      drawLightning(state);
    }
    if (screen === SCREEN_TITLE) {
      const lines = TITLE_LINES.slice();
      lines.push(best > 0 ? bestLabel(best) : '');
      drawPanel('LANGIT BIRU', lines, 'Tekan Enter atau klik untuk terbang');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Jeda', PAUSED_LINES, 'Tekan P untuk lanjut');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = state.endReason;
      OVER_LINES[1] = `${finalLabel(state.score)}   RINGS ${state.ringsPassed}/8   PERFECT ${state.perfectCount}`;
      OVER_LINES[2] = bestLabel(best);
      drawPanel(state.status === 'landed' ? 'Mendarat!' : 'Sortie selesai', OVER_LINES, 'Tekan Enter atau klik untuk terbang lagi');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
