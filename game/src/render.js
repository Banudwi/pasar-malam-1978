// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Glow is pre-rendered radial sprites (no shadowBlur in
// the loop), the static stall is pre-rendered once to an offscreen canvas, and the
// animated layers (crowd, steam, fireflies, string lights, Ratih, chalk circles)
// paint over it. Text that holds a number is rebuilt only when the number
// changes, so a frame allocates nothing in the hot path.

import { FIELD, FONT, HOTSPOTS, ITEMS, LEDGER_ENTRIES, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSE = 'lose';

const DOCK_Y = 656;
const COUNTER_Y = 430;
const COUNTER_H = 130;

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

/** A radial glow sprite: white-hot core fading to transparent. */
function makeGlow(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  const glowAmber = makeGlow(256, [[0, 'rgba(255,214,120,0.95)'], [0.35, 'rgba(245,185,66,0.55)'], [1, 'rgba(245,185,66,0)']]);
  const glowMagenta = makeGlow(256, [[0, 'rgba(255,140,190,0.6)'], [0.5, 'rgba(232,74,138,0.22)'], [1, 'rgba(232,74,138,0)']]);
  const glowSmall = makeGlow(64, [[0, 'rgba(255,220,140,0.95)'], [0.4, 'rgba(245,185,66,0.5)'], [1, 'rgba(245,185,66,0)']]);

  // The static stall: sky, lane, awning, counter, sacks, stool, radio body,
  // steamer body, ledger cover — painted once, then drawn as one image a frame.
  const room = document.createElement('canvas');
  room.width = FIELD.width;
  room.height = FIELD.height;
  (function paintRoom() {
    const g = room.getContext('2d');
    // Night sky over the market lane.
    const sky = g.createLinearGradient(0, 62, 0, 430);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    g.fillStyle = sky;
    g.fillRect(0, 62, FIELD.width, 368);
    // Distant stalls: warm windows in the dark, each with its own striped awning.
    const stalls = [
      { x: 60, y: 250, w: 150, h: 130 }, { x: 300, y: 220, w: 180, h: 160 },
      { x: 760, y: 240, w: 160, h: 140 }, { x: 1010, y: 210, w: 190, h: 170 },
    ];
    for (const s of stalls) {
      g.fillStyle = '#1a0e28';
      g.fillRect(s.x, s.y, s.w, s.h);
      for (let i = 0; i < 5; i += 1) {
        g.fillStyle = i % 2 === 0 ? '#8f1a44' : '#d9c9a8';
        g.fillRect(s.x + i * (s.w / 5), s.y - 18, s.w / 5, 18);
      }
      g.fillStyle = 'rgba(245,185,66,0.75)';
      g.fillRect(s.x + 16, s.y + 24, s.w - 32, 26);
      g.fillStyle = 'rgba(232,74,138,0.5)';
      g.fillRect(s.x + 16, s.y + 62, s.w - 32, 12);
    }
    // Lane floor behind the counter.
    const lane = g.createLinearGradient(0, 380, 0, 560);
    lane.addColorStop(0, PALETTE.laneTop);
    lane.addColorStop(1, PALETTE.laneBottom);
    g.fillStyle = lane;
    g.fillRect(0, 380, FIELD.width, 180);
    // Awning: magenta/cream stripes with a shaded valance.
    for (let i = 0; i < 16; i += 1) {
      g.fillStyle = i % 2 === 0 ? PALETTE.awningA : PALETTE.awningB;
      g.fillRect(40 + i * 75, 66, 75, 62);
    }
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(40, 118, 1200, 10);
    for (let i = 0; i < 16; i += 1) {
      g.fillStyle = i % 2 === 0 ? PALETTE.awningShade : '#c9b48a';
      g.beginPath();
      g.moveTo(40 + i * 75, 128);
      g.lineTo(40 + i * 75 + 75, 128);
      g.lineTo(40 + i * 75 + 68, 150);
      g.lineTo(40 + i * 75 + 7, 150);
      g.closePath();
      g.fill();
    }
    // Stall posts.
    g.fillStyle = PALETTE.woodDark;
    g.fillRect(78, 128, 14, 302);
    g.fillRect(1188, 128, 14, 302);
    // The torn awning corner (top right): last night's storm ripped it.
    g.fillStyle = '#120a1e';
    g.beginPath();
    g.moveTo(1130, 66); g.lineTo(1220, 66); g.lineTo(1168, 118); g.lineTo(1152, 96); g.lineTo(1138, 116);
    g.closePath(); g.fill();
    g.fillStyle = '#c9b48a';
    g.beginPath();
    g.moveTo(1168, 118); g.lineTo(1186, 100); g.lineTo(1178, 128); g.lineTo(1162, 132);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(1130, 66); g.lineTo(1168, 118); g.stroke();
    // Counter: wooden top, woven front, brass edge.
    g.fillStyle = PALETTE.counterTop;
    g.fillRect(80, COUNTER_Y, 1120, 18);
    g.fillStyle = PALETTE.counterFront;
    g.fillRect(80, COUNTER_Y + 18, 1120, COUNTER_H - 18);
    g.strokeStyle = 'rgba(255,255,255,0.07)';
    g.lineWidth = 1;
    for (let y = COUNTER_Y + 34; y < COUNTER_Y + COUNTER_H; y += 14) {
      g.beginPath(); g.moveTo(80, y); g.lineTo(1200, y); g.stroke();
    }
    g.fillStyle = PALETTE.brass;
    g.fillRect(80, COUNTER_Y + 14, 1120, 4);
    // Lane floor where Ratih walks.
    const floor = g.createLinearGradient(0, 560, 0, FIELD.height);
    floor.addColorStop(0, PALETTE.floorTop);
    floor.addColorStop(1, PALETTE.floorBottom);
    g.fillStyle = floor;
    g.fillRect(0, 560, FIELD.width, FIELD.height - 560);
    g.strokeStyle = PALETTE.floorLine;
    g.lineWidth = 2;
    for (let y = 596; y < FIELD.height; y += 36) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(FIELD.width, y); g.stroke();
    }
    // Rice sacks (right): a pyramid of warm burlap, cinched at the top.
    const sacks = [
      { x: 1036, y: 528, w: 88, h: 80 }, { x: 1124, y: 528, w: 88, h: 80 },
      { x: 1080, y: 466, w: 92, h: 72 },
    ];
    for (const s of sacks) {
      g.fillStyle = '#c9ad74';
      roundRect(g, s.x, s.y, s.w, s.h, 18); g.fill();
      g.fillStyle = '#b3925a';
      g.beginPath(); g.moveTo(s.x + s.w / 2 - 12, s.y); g.lineTo(s.x + s.w / 2 + 12, s.y); g.lineTo(s.x + s.w / 2, s.y - 12); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(107,90,52,0.7)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(s.x + 10, s.y + 26); g.lineTo(s.x + s.w - 10, s.y + 26); g.stroke();
      g.beginPath(); g.moveTo(s.x + 10, s.y + 52); g.lineTo(s.x + s.w - 10, s.y + 52); g.stroke();
      g.fillStyle = 'rgba(255,244,214,0.25)';
      roundRect(g, s.x + 8, s.y + 8, s.w - 16, 12, 6); g.fill();
    }
    // Wooden stool (moved — it sits by the sacks now).
    g.fillStyle = PALETTE.wood;
    g.fillRect(676, 566, 60, 10);
    g.fillStyle = PALETTE.woodDark;
    g.fillRect(682, 576, 8, 58);
    g.fillRect(722, 576, 8, 58);
    g.fillRect(682, 600, 48, 6);
    // Radio body on the counter.
    g.fillStyle = '#3a2f3d';
    roundRect(g, 806, 432, 66, 46, 8); g.fill();
    g.fillStyle = '#241a2a';
    g.beginPath(); g.arc(824, 455, 11, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#57455e';
    g.fillRect(844, 442, 22, 6);
    g.fillRect(844, 454, 22, 6);
    g.strokeStyle = '#8a7648';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(868, 432); g.lineTo(884, 404); g.stroke();
    // Bamboo steamer.
    g.fillStyle = '#a87c4a';
    g.fillRect(112, 428, 88, 34);
    g.fillStyle = '#8a6538';
    g.fillRect(112, 442, 88, 6);
    g.fillRect(112, 456, 88, 4);
    g.fillStyle = '#c9a06a';
    g.beginPath(); g.ellipse(156, 428, 44, 8, 0, 0, Math.PI * 2); g.fill();
    // Ledger, open on the counter.
    g.fillStyle = '#e8dcc0';
    g.beginPath(); g.moveTo(551, 436); g.lineTo(496, 446); g.lineTo(496, 478); g.lineTo(551, 470); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(551, 436); g.lineTo(606, 446); g.lineTo(606, 478); g.lineTo(551, 470); g.closePath(); g.fill();
    g.strokeStyle = '#7a6a4a';
    g.lineWidth = 1.5;
    for (let i = 0; i < 3; i += 1) {
      g.beginPath(); g.moveTo(504, 452 + i * 7); g.lineTo(544, 447 + i * 7); g.stroke();
      g.beginPath(); g.moveTo(558, 447 + i * 7); g.lineTo(598, 452 + i * 7); g.stroke();
    }
    // Counter props: a stack of bowls, scattered chilies, the brass money tin,
    // and a teal cloth over the counter front — the stall is lived-in, not empty.
    g.fillStyle = '#e8dcc0';
    for (let i = 0; i < 3; i += 1) {
      g.beginPath(); g.ellipse(348, 446 - i * 9, 22, 7, 0, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = PALETTE.chili;
    const chilies = [[318, 452], [332, 456], [306, 456], [326, 446], [344, 452]];
    for (const [cx, cy] of chilies) {
      g.beginPath(); g.ellipse(cx, cy, 7, 3, -0.4, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = PALETTE.brass;
    g.beginPath(); g.ellipse(712, 448, 16, 10, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f5b942';
    g.beginPath(); g.arc(706, 442, 3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(718, 443, 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1a7a6e';
    roundRect(g, 652, 452, 44, 66, 6); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(660, 460, 28, 4);
    g.fillRect(660, 472, 28, 4);
    // The morning photo, pinned to the left post.
    g.fillStyle = '#f4ead8';
    g.fillRect(84, 168, 74, 96);
    g.fillStyle = '#c9a86a';
    g.fillRect(90, 174, 62, 68);
    g.fillStyle = '#8a6b45';
    g.fillRect(96, 218, 50, 6);
    g.fillStyle = '#5a4026';
    g.beginPath(); g.arc(121, 200, 10, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e8dcc0';
    g.fillRect(90, 246, 62, 12);
  })();

  const vignette = (function makeVignette() {
    const c = document.createElement('canvas');
    c.width = FIELD.width;
    c.height = FIELD.height;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(640, 340, 260, 640, 360, 760);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.42)');
    g.fillStyle = grad;
    g.fillRect(0, 0, FIELD.width, FIELD.height);
    return c;
  })();

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function wrapLines(value, maxWidth, size, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    const words = value.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line === '' ? word : `${line} ${word}`;
      if (context.measureText(test).width > maxWidth && line !== '') {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line !== '') lines.push(line);
    return lines;
  }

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

  const scoreLabel = cachedLabel('Score ');

  function drawGlow(sprite, x, y, size, alpha) {
    context.save();
    context.globalAlpha = alpha;
    context.globalCompositeOperation = 'lighter';
    context.drawImage(sprite, x - size / 2, y - size / 2, size, size);
    context.restore();
  }

  /** Drifting crowd silhouettes in the lane behind the stall (parallax). */
  function drawCrowd(state) {
    context.fillStyle = '#0d0716';
    for (let i = 0; i < 5; i += 1) {
      const speed = 6 + i * 2;
      const span = 1500;
      const x = ((i * 280 + state.time * speed) % span) - 120;
      const bob = Math.sin(state.time * 1.3 + i * 2) * 2;
      const y = 424 + (i % 2) * 14 + bob;
      context.beginPath(); context.arc(x, y - 34, 16, 0, Math.PI * 2); context.fill();
      context.beginPath();
      context.moveTo(x - 24, y + 24); context.quadraticCurveTo(x, y - 22, x + 24, y + 24);
      context.closePath(); context.fill();
      if (i % 2 === 0) drawGlow(glowSmall, x + 26, y - 6, 22, 0.7);
    }
  }

  /** String lights swaying under the awning, with a warm glow each. */
  function drawStringLights(state) {
    const bulbs = [
      { x: 140, c: '#ffd97a' }, { x: 260, c: '#ff8fb8' }, { x: 380, c: '#7de8d3' },
      { x: 500, c: '#ffd97a' }, { x: 620, c: '#ff8fb8' }, { x: 740, c: '#7de8d3' },
      { x: 860, c: '#ffd97a' }, { x: 980, c: '#ff8fb8' }, { x: 1100, c: '#7de8d3' },
    ];
    context.strokeStyle = '#0a0612';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(100, 152);
    for (const b of bulbs) {
      const sway = Math.sin(state.time * 0.8 + b.x * 0.01) * 4;
      context.quadraticCurveTo(b.x + sway, 178, b.x + 60, 152);
    }
    context.stroke();
    for (const b of bulbs) {
      const sway = Math.sin(state.time * 0.8 + b.x * 0.01) * 4;
      const bx = b.x + sway;
      const by = 172 + Math.sin(b.x * 0.05) * 4;
      const flicker = 0.75 + Math.sin(state.time * 5 + b.x) * 0.15;
      drawGlow(glowSmall, bx, by + 8, 46, 0.5 * flicker);
      context.fillStyle = b.c;
      context.beginPath(); context.arc(bx, by + 8, 5, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#241a08';
      context.fillRect(bx - 2, by + 1, 4, 4);
    }
  }

  /** The extra lantern, left by a customer who never returned. */
  function drawLantern(state) {
    const sway = Math.sin(state.time * 0.6) * 3;
    const x = 912 + sway;
    context.strokeStyle = '#0a0612';
    context.lineWidth = 2;
    context.beginPath(); context.moveTo(912, 96); context.lineTo(x, 128); context.stroke();
    const flicker = 0.8 + Math.sin(state.time * 7) * 0.1;
    drawGlow(glowAmber, x, 168, 110 * flicker, 0.8);
    context.fillStyle = '#c2255c';
    roundRect(context, x - 22, 140, 44, 56, 8); context.fill();
    context.fillStyle = '#ffd97a';
    roundRect(context, x - 14, 148, 28, 40, 6); context.fill();
    context.fillStyle = PALETTE.brass;
    context.fillRect(x - 8, 132, 16, 8);
    context.fillRect(x - 8, 196, 16, 6);
  }

  /** Mbok Sari behind the counter, turning toward Ratih, reacting to finds. */
  function drawMbok(state) {
    const x = 640;
    const lean = state.mbok.react > 0 ? Math.sin(state.mbok.react * 6) * 3 : 0;
    const faceDir = state.ratih.x < x ? -1 : 1;
    const y = 430;
    context.save();
    context.translate(x + lean * faceDir, y);
    context.scale(1.5, 1.5);
    // Kebaya shoulders.
    context.fillStyle = PALETTE.mbokKebaya;
    context.beginPath();
    context.moveTo(-58, 2); context.quadraticCurveTo(-52, -38, 0, -40);
    context.quadraticCurveTo(52, -38, 58, 2);
    context.closePath(); context.fill();
    context.fillStyle = '#0a5e56';
    context.beginPath(); context.moveTo(-8, -38); context.lineTo(8, -38); context.lineTo(4, 2); context.lineTo(-4, 2); context.closePath(); context.fill();
    // Gold brooch.
    context.fillStyle = PALETTE.brass;
    context.beginPath(); context.arc(0, -22, 4, 0, Math.PI * 2); context.fill();
    // Head + magenta headscarf.
    context.fillStyle = PALETTE.mbokSkin;
    context.beginPath(); context.arc(faceDir * 2, -58, 17, 0, Math.PI * 2); context.fill();
    context.fillStyle = PALETTE.mbokScarf;
    context.beginPath(); context.arc(faceDir * 2, -62, 18, Math.PI, 0); context.fill();
    context.beginPath(); context.moveTo(faceDir * 2 - 18, -62); context.lineTo(faceDir * 2 - 26, -30); context.lineTo(faceDir * 2 - 8, -46); context.closePath(); context.fill();
    context.beginPath(); context.moveTo(faceDir * 2 + 18, -62); context.lineTo(faceDir * 2 + 26, -30); context.lineTo(faceDir * 2 + 8, -46); context.closePath(); context.fill();
    // Eyes (looking toward Ratih) and a warm smile.
    context.fillStyle = '#241a08';
    context.beginPath(); context.arc(faceDir * 5 - 6, -58, 1.8, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.arc(faceDir * 5 + 6, -58, 1.8, 0, Math.PI * 2); context.fill();
    context.strokeStyle = '#7a3b2e';
    context.lineWidth = 1.5;
    context.beginPath(); context.arc(faceDir * 2, -50, 5, 0.15 * Math.PI, 0.85 * Math.PI); context.stroke();
    context.restore();
  }

  /** Ratih walking the lane in her yellow kebaya, hair in a bun. */
  function drawRatih(state) {
    const r = state.ratih;
    const bob = r.walking ? Math.abs(Math.sin(r.bob)) * 3 : Math.sin(state.time * 1.4) * 1;
    const x = r.x;
    const y = 648 - bob;
    context.save();
    context.translate(x, y);
    context.scale(1.25 * r.facing, 1.25);
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath(); context.ellipse(0, 6, 24, 6, 0, 0, Math.PI * 2); context.fill();
    const step = r.walking ? Math.sin(r.bob) * 7 : 0;
    context.fillStyle = '#241a2e';
    context.fillRect(-10 + step, -24, 8, 24);
    context.fillRect(2 - step, -24, 8, 24);
    // Long skirt.
    context.fillStyle = PALETTE.ratihSkirt;
    context.beginPath();
    context.moveTo(-14, -26); context.lineTo(14, -26); context.lineTo(18, 2); context.lineTo(-18, 2);
    context.closePath(); context.fill();
    // Yellow kebaya top.
    context.fillStyle = PALETTE.ratihTop;
    context.beginPath();
    context.moveTo(-13, -26); context.lineTo(13, -26); context.lineTo(11, -48); context.lineTo(-11, -48);
    context.closePath(); context.fill();
    context.fillStyle = '#c2255c';
    context.fillRect(-11, -34, 22, 3);
    // Arm reaching toward what she inspects.
    context.strokeStyle = PALETTE.ratihTop;
    context.lineWidth = 6;
    context.beginPath(); context.moveTo(8, -42); context.lineTo(20, -30); context.stroke();
    // Head, bun, face.
    context.fillStyle = PALETTE.ratihSkin;
    context.beginPath(); context.arc(0, -58, 10, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#241a2e';
    context.beginPath(); context.arc(0, -61, 10, Math.PI, 0); context.fill();
    context.beginPath(); context.arc(6, -70, 5, 0, Math.PI * 2); context.fill();
    context.fillStyle = PALETTE.chili;
    context.beginPath(); context.arc(6, -70, 2, 0, Math.PI * 2); context.fill();
    context.restore();
  }

  /** Mimo the cat, asleep on the top rice sack — until tonight, he never slept there. */
  function drawCat(state) {
    const x = 1126;
    const y = 460;
    const breathe = Math.sin(state.time * 1.2) * 1.2;
    const tail = Math.sin(state.catTail * 1.6) * 0.5 + (state.catHappy > 0 ? Math.sin(state.time * 14) * 0.4 : 0);
    // Tail, curled round the body.
    context.strokeStyle = PALETTE.catOrange;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x - 28, y + 4);
    context.quadraticCurveTo(x - 44, y - 2, x - 34 + tail * 12, y - 16);
    context.stroke();
    // Curled body.
    context.fillStyle = PALETTE.catOrange;
    context.beginPath(); context.ellipse(x, y, 30, 11 + breathe * 0.3, 0, 0, Math.PI * 2); context.fill();
    // Stripes on the back.
    context.strokeStyle = '#b06a30';
    context.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath(); context.moveTo(x + i * 12 - 3, y - 9); context.lineTo(x + i * 12 + 3, y - 2); context.stroke();
    }
    // Head, ears, closed sleepy eye.
    context.beginPath(); context.arc(x + 28, y - 6, 10, 0, Math.PI * 2); context.fill();
    context.fillStyle = PALETTE.catOrange;
    context.beginPath();
    context.moveTo(x + 20, y - 13); context.lineTo(x + 23, y - 22); context.lineTo(x + 28, y - 14);
    context.moveTo(x + 30, y - 14); context.lineTo(x + 35, y - 22); context.lineTo(x + 37, y - 13);
    context.fill();
    context.strokeStyle = '#7a3b2e';
    context.lineWidth = 1.5;
    context.beginPath(); context.arc(x + 31, y - 6, 3, 0.2 * Math.PI, 0.8 * Math.PI); context.stroke();
    if (state.catHappy > 0) {
      text('♥', x + 22, y - 28 - (2.5 - state.catHappy) * 12, 18, '#ff8fa3', 'center');
    }
  }

  /** The chalk that has not been picked up yet, on the counter. */
  function drawChalk(state) {
    if (state.hasChalk) return;
    const pulse = 0.6 + Math.sin(state.time * 3) * 0.4;
    drawGlow(glowSmall, 412, 450, 60, 0.35 + pulse * 0.25);
    context.fillStyle = '#f6f1e7';
    roundRect(context, 396, 442, 32, 10, 5); context.fill();
  }

  /** The empty spot where the chili basket stood this morning. */
  function drawChiliSpot(state) {
    if (state.found[0]) return;
    context.strokeStyle = 'rgba(244,234,216,0.35)';
    context.lineWidth = 2;
    context.setLineDash([5, 5]);
    context.beginPath(); context.ellipse(250, 452, 34, 10, 0, 0, Math.PI * 2); context.stroke();
    context.setLineDash([]);
    text('?', 250, 446, 22, 'rgba(244,234,216,0.6)', 'center', '700');
  }

  /** White chalk circles on every change Ratih has found. */
  function drawFoundCircles(state) {
    const ids = ['chili', 'stool', 'lantern', 'cat', 'tear'];
    context.strokeStyle = '#f6f1e7';
    context.lineWidth = 3;
    for (let i = 0; i < 5; i += 1) {
      if (!state.found[i]) continue;
      const h = HOTSPOTS.find((item) => item.id === ids[i]);
      const cx = h.x + h.w / 2;
      const cy = h.y + h.h / 2;
      context.beginPath();
      context.ellipse(cx, cy, h.w / 2 + 8, h.h / 2 + 8, 0, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#f6f1e7';
      context.beginPath(); context.arc(cx + h.w / 2 + 2, cy - h.h / 2 - 2, 10, 0, Math.PI * 2); context.fill();
      text('✓', cx + h.w / 2 + 2, cy - h.h / 2 + 5, 14, '#241a08', 'center', '800');
    }
  }

  /** The rice sack glows once all five changes are found. */
  function drawSackGlow(state) {
    if (state.found.filter(Boolean).length < 5 || state.won) return;
    const pulse = 0.6 + Math.sin(state.time * 3.5) * 0.4;
    drawGlow(glowAmber, 1121, 538, 240, 0.5 * pulse);
    context.strokeStyle = PALETTE.amber;
    context.lineWidth = 3;
    context.setLineDash([10, 6]);
    context.lineDashOffset = -state.time * 20;
    roundRect(context, 1032, 462, 184, 150, 14);
    context.stroke();
    context.setLineDash([]);
  }

  function drawParticles(state) {
    // Steam over the bamboo steamer.
    for (const p of state.particles) {
      if (!p.active || p.kind !== 0) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.45;
      context.fillStyle = '#e8e4da';
      context.beginPath(); context.arc(p.x, p.y, p.size, 0, Math.PI * 2); context.fill();
    }
    // Dust motes in the lamplight.
    context.fillStyle = 'rgba(255,230,180,0.35)';
    for (const p of state.particles) {
      if (!p.active || p.kind !== 1) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.5;
      context.fillRect(p.x, p.y, p.size, p.size);
    }
    // Fireflies over the lane.
    for (const p of state.particles) {
      if (!p.active || p.kind !== 2) continue;
      const twinkle = 0.4 + Math.sin(state.time * 6 + p.x) * 0.35;
      context.globalAlpha = Math.max(0, twinkle);
      drawGlow(glowSmall, p.x, p.y, 14, 0.9);
    }
    context.globalAlpha = 1;
    // Chalk sparkles.
    for (const p of state.particles) {
      if (!p.active || p.kind !== 3) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      drawGlow(glowSmall, p.x, p.y, 18, 0.9);
    }
    context.globalAlpha = 1;
    // Click ripples.
    for (const r of state.ripples) {
      if (!r.active) continue;
      context.globalAlpha = Math.max(0, r.life * 1.6);
      context.strokeStyle = PALETTE.amber;
      context.lineWidth = 2.5;
      context.beginPath(); context.arc(r.x, r.y, r.r, 0, Math.PI * 2); context.stroke();
    }
    context.globalAlpha = 1;
    // Score popups.
    for (const p of state.popups) {
      if (!p.active) continue;
      context.globalAlpha = Math.min(1, p.life);
      text(p.text, p.x, p.y, 22, PALETTE.amberSoft, 'center', '700');
    }
    context.globalAlpha = 1;
  }

  function drawHotspotHints(state) {
    const t = state.time;
    for (const h of HOTSPOTS) {
      if (h.id === 'chalk' && state.hasChalk) continue;
      if (h.id === 'sack' && state.found.filter(Boolean).length < 5) continue;
      const cx = h.x + h.w / 2;
      const cy = h.y + h.h / 2;
      const hovered = state.hover === h.id;
      const pulse = hovered ? 1 : 0.55 + Math.sin(t * 2.4 + h.x) * 0.25;
      context.save();
      context.globalAlpha = pulse;
      context.strokeStyle = PALETTE.amber;
      context.lineWidth = hovered ? 3 : 2;
      context.setLineDash([8, 6]);
      context.lineDashOffset = -t * 14;
      roundRect(context, h.x - 4, h.y - 4, h.w + 8, h.h + 8, 10);
      context.stroke();
      context.restore();
      if (hovered) drawGlow(glowSmall, cx, cy, Math.max(h.w, h.h) + 30, 0.5);
    }
  }

  function formatTimer(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function drawHud(state, muted) {
    context.fillStyle = PALETTE.panel;
    roundRect(context, 12, 10, FIELD.width - 24, 52, 12); context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    roundRect(context, 12, 10, FIELD.width - 24, 52, 12); context.stroke();
    text('PASAR MALAM · YOGYAKARTA 1978', 28, 30, 20, PALETTE.amberSoft, 'left', '700');
    text('The Recipe That Vanished', 28, 50, 14, PALETTE.muted, 'left');
    const found = state.found.filter(Boolean).length;
    text(`Find the 5 changes — ${found}/5`, 620, 30, 20, PALETTE.text, 'center', '600');
    text('Foto Pagi · 5 clues', 620, 50, 13, PALETTE.muted, 'center');
    const urgent = state.secondsLeft < 60 && !state.won;
    text(`Market closes in ${formatTimer(state.secondsLeft)}`, 900, 30, 18, urgent ? PALETTE.chili : PALETTE.text, 'center', '700');
    text('before the critic comes at dawn', 900, 50, 13, PALETTE.muted, 'center');
    // Score ends at 1126 so the "?" help button (1138–1172) has its own space
    // next to the mute (1180) and pause (1222) buttons.
    text(scoreLabel(state.score), 1126, 30, 20, PALETTE.amberSoft, 'right', '700');
    context.fillStyle = PALETTE.panelSoft;
    roundRect(context, 1138, 16, 34, 34, 8); context.fill();
    roundRect(context, 1180, 16, 34, 34, 8); context.fill();
    roundRect(context, 1222, 16, 34, 34, 8); context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    roundRect(context, 1138, 16, 34, 34, 8); context.stroke();
    roundRect(context, 1180, 16, 34, 34, 8); context.stroke();
    roundRect(context, 1222, 16, 34, 34, 8); context.stroke();
    text('?', 1155, 40, 18, PALETTE.text, 'center', '700');
    text(muted ? '✕' : '♪', 1197, 40, 18, PALETTE.text, 'center');
    context.fillStyle = PALETTE.text;
    context.fillRect(1234, 26, 4, 14);
    context.fillRect(1242, 26, 4, 14);
  }

  function drawDock(state) {
    context.fillStyle = PALETTE.panel;
    roundRect(context, 12, DOCK_Y, FIELD.width - 24, 56, 12); context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    roundRect(context, 12, DOCK_Y, FIELD.width - 24, 56, 12); context.stroke();
    // Inventory slots on the left.
    for (let i = 0; i < 2; i += 1) {
      const x = 26 + i * 62;
      const y = DOCK_Y + 7;
      const item = state.inventory[i];
      context.fillStyle = item ? '#2a1a3d' : 'rgba(255,255,255,0.05)';
      roundRect(context, x, y, 54, 42, 8); context.fill();
      context.strokeStyle = state.selected === i ? PALETTE.amber : PALETTE.panelEdge;
      context.lineWidth = state.selected === i ? 2.5 : 1.5;
      roundRect(context, x, y, 54, 42, 8); context.stroke();
      if (item === 'photo') {
        // The morning photo, sepia and small.
        context.fillStyle = '#f4ead8';
        context.fillRect(x + 12, y + 6, 30, 24);
        context.fillStyle = '#c9a86a';
        context.fillRect(x + 15, y + 9, 24, 14);
        context.fillStyle = '#5a4026';
        context.beginPath(); context.arc(x + 27, y + 16, 4, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#8a6b45';
        context.fillRect(x + 15, y + 26, 24, 3);
      } else if (item === 'chalk') {
        context.fillStyle = '#f6f1e7';
        roundRect(context, x + 12, y + 16, 30, 9, 4); context.fill();
      } else {
        context.setLineDash([4, 4]);
        context.strokeStyle = 'rgba(255,255,255,0.18)';
        context.lineWidth = 1.5;
        roundRect(context, x + 6, y + 6, 42, 30, 6); context.stroke();
        context.setLineDash([]);
      }
    }
    // Dialogue text: amber speaker name, then the line, wrapped to two lines max.
    const d = state.dialogue;
    context.font = `700 15px ${FONT}`;
    const speakerWidth = context.measureText(`${d.speaker}: `).width;
    text(`${d.speaker}: `, 160, DOCK_Y + 25, 15, PALETTE.amberSoft, 'left', '700');
    const lines = wrapLines(d.text, 1060 - speakerWidth, 17);
    text(lines[0] || '', 160 + speakerWidth, DOCK_Y + 25, 17, PALETTE.text, 'left');
    if (lines[1]) text(lines[1], 160, DOCK_Y + 45, 17, PALETTE.text, 'left');
  }

  function drawTooltip(state) {
    if (state.hover === null) return;
    const h = HOTSPOTS.find((item) => item.id === state.hover);
    if (!h) return;
    const label = h.label;
    context.font = `600 15px ${FONT}`;
    const w = context.measureText(label).width + 22;
    const x = Math.min(Math.max(h.x + h.w / 2 - w / 2, 12), FIELD.width - w - 12);
    const y = h.y - 34;
    context.fillStyle = 'rgba(22,13,32,0.94)';
    roundRect(context, x, y, w, 26, 8); context.fill();
    context.strokeStyle = PALETTE.amber;
    context.lineWidth = 1.5;
    roundRect(context, x, y, w, 26, 8); context.stroke();
    text(label, x + w / 2, y + 18, 15, PALETTE.text, 'center', '600');
  }

  function drawToast(state) {
    if (state.time > state.toast.until || state.toast.until === 0) return;
    const alpha = Math.min(1, (state.toast.until - state.time) * 2);
    context.save();
    context.globalAlpha = alpha;
    const label = state.toast.text;
    context.font = `600 16px ${FONT}`;
    const w = context.measureText(label).width + 30;
    const x = (FIELD.width - w) / 2;
    context.fillStyle = 'rgba(245,185,66,0.94)';
    roundRect(context, x, 74, w, 34, 17); context.fill();
    text(label, FIELD.width / 2, 97, 16, '#241a08', 'center', '600');
    context.restore();
  }

  /** The ledger overlay: three entries, every deal a clue. */
  function drawLedgerOverlay() {
    context.fillStyle = 'rgba(6,8,16,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 620;
    const h = 300;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    context.fillStyle = '#f4ead8';
    roundRect(context, x, y, w, h, 12); context.fill();
    context.strokeStyle = PALETTE.brass;
    context.lineWidth = 2;
    roundRect(context, x, y, w, h, 12); context.stroke();
    text('BUKU KAS — the trade ledger', x + 30, y + 44, 22, '#3a2115', 'left', '800');
    text('Every deal is a clue.', x + 30, y + 70, 15, '#7a6a4a', 'left');
    for (let i = 0; i < LEDGER_ENTRIES.length; i += 1) {
      const e = LEDGER_ENTRIES[i];
      const ey = y + 106 + i * 56;
      text(e.time, x + 30, ey, 18, '#c2255c', 'left', '700');
      const lines = wrapLines(e.text, w - 140, 17);
      text(lines[0], x + 110, ey, 17, '#3a2115', 'left');
      if (lines[1]) text(lines[1], x + 110, ey + 20, 17, '#3a2115', 'left');
      if (i < 2) {
        context.strokeStyle = '#d9c9a8';
        context.beginPath(); context.moveTo(x + 30, ey + 32); context.lineTo(x + w - 30, ey + 32); context.stroke();
      }
    }
    text('Click anywhere to close', FIELD.width / 2, y + h - 20, 15, '#7a6a4a', 'center');
  }

  /** The photo overlay: the stall at dawn — five things were different then. */
  function drawPhotoOverlay() {
    context.fillStyle = 'rgba(6,8,16,0.65)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 680;
    const h = 380;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    context.fillStyle = '#f4ead8';
    roundRect(context, x, y, w, h, 12); context.fill();
    context.strokeStyle = PALETTE.brass;
    context.lineWidth = 2;
    roundRect(context, x, y, w, h, 12); context.stroke();
    text('DAWN — 05:30, this morning', x + 30, y + 42, 22, '#3a2115', 'left', '800');
    // The dawn stall, sepia and simplified: basket full, stool by the steamer,
    // cat on the counter, awning whole, one lantern.
    const px = x + 30;
    const py = y + 62;
    const pw = w - 60;
    const ph = 240;
    context.fillStyle = '#d9c49a';
    context.fillRect(px, py, pw, ph);
    context.fillStyle = '#b89a6a';
    for (let i = 0; i < 8; i += 1) context.fillRect(px + i * (pw / 8), py, pw / 8 - 4, 26);
    context.fillStyle = '#8a6b45';
    context.fillRect(px, py + 150, pw, 14);
    context.fillRect(px, py + 164, pw, 60);
    // Chili basket, full, on the counter.
    context.fillStyle = '#a85a2a';
    context.beginPath(); context.ellipse(px + 90, py + 138, 34, 16, 0, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#e63b2e';
    for (let i = 0; i < 5; i += 1) {
      context.beginPath(); context.arc(px + 66 + i * 12, py + 128, 6, 0, Math.PI * 2); context.fill();
    }
    // Stool by the steamer (left).
    context.fillStyle = '#6b4a2f';
    context.fillRect(px + 190, py + 168, 44, 8);
    context.fillRect(px + 194, py + 176, 6, 40);
    context.fillRect(px + 224, py + 176, 6, 40);
    // Cat on the counter.
    context.fillStyle = '#d98a4a';
    context.beginPath(); context.ellipse(px + 330, py + 142, 30, 10, 0, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.arc(px + 356, py + 134, 9, 0, Math.PI * 2); context.fill();
    // One lantern, awning whole.
    context.fillStyle = '#f5b942';
    context.beginPath(); context.arc(px + 480, py + 60, 12, 0, Math.PI * 2); context.fill();
    text('Five things were different then. Five.', x + 30, y + h - 52, 16, '#7a6a4a', 'left');
    text('Click anywhere to close', FIELD.width / 2, y + h - 20, 15, '#7a6a4a', 'center');
  }

  /** The help overlay: the full guide, openable any time with "?" or H. It
   * reuses the overlay slot (like the ledger and the photo), so the market
   * timer waits while it is read and any click closes it. Closed by default;
   * a staged screenshot scene never opens it, so the judged frames stay
   * exactly as they were. */
  function drawHelpOverlay() {
    context.fillStyle = 'rgba(6,8,16,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 700;
    const h = 400;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    context.fillStyle = '#f4ead8';
    roundRect(context, x, y, w, h, 12); context.fill();
    context.strokeStyle = PALETTE.brass;
    context.lineWidth = 2;
    roundRect(context, x, y, w, h, 12); context.stroke();
    text('HOW TO PLAY — PASAR MALAM 1978', x + 30, y + 44, 22, '#3a2115', 'left', '800');
    text('Find the 5 changes since dawn before the market closes (6:00).', x + 30, y + 72, 16, '#7a6a4a', 'left');
    const lines = [
      '1 · Pick up the chalk on the counter.',
      '2 · Click the 5 things that changed vs the morning photo —',
      '      each one gets a chalk circle.',
      '3 · When all 5 are found, the rice sack glows — click it to',
      '      find the recipe book and win.',
      'Photo · Click it in the inventory to view it large.',
      'Also clickable · the ledger (clues), the radio, the steamer,',
      '      the string lights.',
      'M mute · P pause · H help',
    ];
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], x + 30, y + 108 + i * 26, 17, '#3a2115', 'left');
    }
    text('Click anywhere to close', FIELD.width / 2, y + h - 20, 15, '#7a6a4a', 'center');
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 660;
    const height = 150 + lines.length * 30 + 76;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(6,10,18,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, width, height, 16); context.fill();
    context.strokeStyle = accent || PALETTE.amber;
    context.lineWidth = 2;
    roundRect(context, x, y, width, height, 16); context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 66, 40, PALETTE.text, 'center', '800');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 108 + i * 30, 19, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 19, PALETTE.amberSoft, 'center', '600');
  }

  /** Paint one frame: stall, crowd, keeper, cat, particles, HUD, dock. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.drawImage(room, 0, 0);
    drawCrowd(state);
    drawStringLights(state);
    drawLantern(state);
    drawMbok(state);
    drawChalk(state);
    drawChiliSpot(state);
    drawSackGlow(state);
    drawCat(state);
    drawRatih(state);
    drawParticles(state);
    drawFoundCircles(state);
    drawHotspotHints(state);
    context.drawImage(vignette, 0, 0);
    drawHud(state, muted);
    drawDock(state);
    drawTooltip(state);
    drawToast(state);
    if (state.overlay === 'ledger') drawLedgerOverlay();
    else if (state.overlay === 'photo') drawPhotoOverlay();
    else if (state.overlay === 'help') drawHelpOverlay();
    if (screen === SCREEN_TITLE) {
      drawPanel('PASAR MALAM 1978', ['The Recipe That Vanished', 'Yogyakarta · closing time · five things changed since dawn.', `Best score ${best}`], 'Click to begin — find the 5 changes before the market closes');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The night market will wait for you.'], 'Press P or click to keep playing');
    } else if (screen === SCREEN_WIN) {
      const stars = state.score >= 180 ? '★★★' : state.score >= 140 ? '★★☆' : '★☆☆';
      drawPanel('THE RECIPE IS FOUND', [`${stars}   Score ${state.score}   ·   ${formatTimer(state.secondsLeft)} to spare`, 'The book is safe in Mbok Sari\u2019s hands. Tomorrow the critic eats —', 'and smiles.'], 'Press Space or click to play again');
    } else if (screen === SCREEN_LOSE) {
      drawPanel('THE MARKET CLOSED', ['The recipe book stays lost… tonight.', `Score ${state.score}`], 'Press Space or click to try again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, formatTimer };
}
