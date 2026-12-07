// The game's rules and state, with no drawing and no browser in it: Ratih's
// walk, the Foto Pagi quest (chalk → five changes → the rice sack), the market
// timer, the inventory, Mbok Sari's memory of what the player found, and the
// pooled particles. step() advances one fixed step. Everything time-based runs
// off world.time, so a staged screenshot scene is deterministic for its seed.

import { DIFFERENCES, FIELD, HOTSPOTS, LINES, PARTICLES, SCORE, STEP, STORM_SECONDS, WALK_SPEED } from './config.js';

export const EVENT_WIN = 1;
export const EVENT_LOSE = 2;

const KIND_STEAM = 0;
const KIND_DUST = 1;
const KIND_FIREFLY = 2;
const KIND_SPARK = 3;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createWorld(random, sounds) {
  const ratih = { x: 300, targetX: 300, facing: 1, walking: false, bob: 0 };
  const particles = [];
  for (let i = 0; i < PARTICLES.max; i += 1) {
    particles.push({ active: false, kind: KIND_DUST, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2 });
  }
  const ripples = [];
  for (let i = 0; i < 8; i += 1) ripples.push({ active: false, x: 0, y: 0, r: 0, life: 0 });
  const popups = [];
  for (let i = 0; i < 8; i += 1) popups.push({ active: false, x: 0, y: 0, text: '', life: 0 });

  const state = {
    time: 0,
    ratih,
    mbok: { facing: -1, react: 0 },
    inventory: ['photo', null],
    selected: -1,
    found: [false, false, false, false, false],
    hasChalk: false,
    overlay: null,
    radioUntil: 0,
    dialogue: { speaker: 'Mbok Sari', text: LINES.intro, until: 0 },
    toast: { text: LINES.hint, until: 0 },
    score: 0,
    secondsLeft: STORM_SECONDS,
    timerRunning: false,
    won: false,
    lost: false,
    winTimer: 0,
    catHappy: 0,
    catTail: 0,
    pending: null,
    hover: null,
    particles,
    ripples,
    popups,
  };

  function freeParticle() {
    for (let i = 0; i < particles.length; i += 1) if (!particles[i].active) return particles[i];
    return null;
  }

  function spawn(kind, x, y, vx, vy, life, size) {
    const p = freeParticle();
    if (p === null) return;
    p.active = true; p.kind = kind; p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.maxLife = life; p.size = size;
  }

  function burst(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const s = 40 + random() * 120;
      spawn(KIND_SPARK, x, y, Math.cos(a) * s, Math.sin(a) * s - 40, 0.5 + random() * 0.3, 2 + random() * 2);
    }
  }

  function ripple(x, y) {
    for (let i = 0; i < ripples.length; i += 1) {
      if (ripples[i].active) continue;
      ripples[i].active = true; ripples[i].x = x; ripples[i].y = y; ripples[i].r = 4; ripples[i].life = 0.5;
      return;
    }
  }

  function popup(x, y, text) {
    for (let i = 0; i < popups.length; i += 1) {
      if (popups[i].active) continue;
      popups[i].active = true; popups[i].x = x; popups[i].y = y; popups[i].text = text; popups[i].life = 1.1;
      return;
    }
  }

  function say(text, seconds) {
    state.dialogue = { speaker: 'Mbok Sari', text, until: state.time + (seconds || 4.5) };
  }

  function addScore(points, x, y) {
    state.score += points;
    popup(x, y, `+${points}`);
  }

  function evidenceCount() {
    let n = 0;
    for (const f of state.found) if (f) n += 1;
    return n;
  }

  function giveItem(id) {
    for (let i = 0; i < state.inventory.length; i += 1) {
      if (state.inventory[i] === null) {
        state.inventory[i] = id;
        return true;
      }
    }
    return false;
  }

  function hasItem(id) {
    return state.inventory[0] === id || state.inventory[1] === id;
  }

  const DIFF_LINES = [LINES.diffChili, LINES.diffStool, LINES.diffLantern, LINES.diffCat, LINES.diffTear];

  /** The quest action for a hotspot, run when Ratih arrives at its walk point. */
  function act(hotspot) {
    switch (hotspot.use) {
      case 'pickup-chalk': {
        if (state.hasChalk) { say(LINES.chalkAgain); return; }
        state.hasChalk = true;
        giveItem('chalk');
        sounds.pickup();
        burst(hotspot.x + 20, hotspot.y + 10, 12);
        addScore(SCORE.chalk, hotspot.x + 20, hotspot.y);
        say(LINES.chalkFirst);
        break;
      }
      case 'difference': {
        const idx = hotspot.diff;
        if (state.found[idx]) { say(DIFF_LINES[idx]); return; }
        if (!state.hasChalk) {
          say(LINES.needChalk);
          sounds.use();
          return;
        }
        state.found[idx] = true;
        state.mbok.react = 1.6;
        sounds.use();
        burst(hotspot.x + hotspot.w / 2, hotspot.y + hotspot.h / 2, 14);
        addScore(SCORE.difference, hotspot.x + hotspot.w / 2, hotspot.y);
        if (idx === 3) state.catHappy = 2.5;
        if (evidenceCount() >= 5) {
          say(LINES.allFound, 6);
        } else {
          say(DIFF_LINES[idx]);
        }
        break;
      }
      case 'sack': {
        if (state.won) { say(LINES.sackWin); return; }
        if (evidenceCount() < 5) { say(LINES.sackLocked); sounds.use(); return; }
        state.won = true;
        state.winTimer = 1.4;
        state.timerRunning = false;
        sounds.win();
        burst(hotspot.x + 75, hotspot.y + 40, 26);
        addScore(SCORE.win + Math.floor(state.secondsLeft / 10), hotspot.x + 75, hotspot.y + 20);
        say(LINES.sackWin, 6);
        break;
      }
      case 'ledger': {
        state.overlay = 'ledger';
        say(LINES.ledger);
        sounds.use();
        break;
      }
      case 'photo': {
        state.overlay = 'photo';
        say(LINES.photo);
        sounds.use();
        break;
      }
      case 'steamer': {
        say(LINES.steamer);
        sounds.use();
        break;
      }
      case 'radio': {
        state.radioUntil = state.time + 4;
        say(LINES.radio);
        sounds.use();
        setTimeout(() => sounds.pickup(), 120);
        break;
      }
      default:
        break;
    }
  }

  /** Click on the floor or a hotspot: walk there, then act if it was a hotspot. */
  function clickAt(x, y) {
    if (state.won || state.lost || state.overlay !== null) return;
    ripple(x, y);
    for (let i = 0; i < HOTSPOTS.length; i += 1) {
      const h = HOTSPOTS[i];
      if (h.id === 'chalk' && state.hasChalk) continue;
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        ratih.targetX = clamp(h.walkX, 90, 1190);
        state.pending = h;
        sounds.click();
        return;
      }
    }
    ratih.targetX = clamp(x, 90, 1190);
    state.pending = null;
    sounds.click();
  }

  function reset() {
    ratih.x = 300;
    ratih.targetX = 300;
    ratih.facing = 1;
    ratih.walking = false;
    ratih.bob = 0;
    state.mbok = { facing: -1, react: 0 };
    state.inventory = ['photo', null];
    state.selected = -1;
    state.found = [false, false, false, false, false];
    state.hasChalk = false;
    state.overlay = null;
    state.radioUntil = 0;
    state.dialogue = { speaker: 'Mbok Sari', text: LINES.intro, until: 0 };
    state.toast = { text: LINES.hint, until: 0 };
    state.score = 0;
    state.secondsLeft = STORM_SECONDS;
    state.timerRunning = false;
    state.won = false;
    state.lost = false;
    state.winTimer = 0;
    state.catHappy = 0;
    state.catTail = 0;
    state.pending = null;
    state.hover = null;
    for (const p of particles) p.active = false;
    for (const r of ripples) r.active = false;
    for (const p of popups) p.active = false;
    // Seed the stall's ambient life so the first frame is already alive.
    for (let i = 0; i < PARTICLES.steam; i += 1) {
      spawn(KIND_STEAM, 130 + random() * 50, 380 + random() * 40, (random() - 0.5) * 8, -22 - random() * 18, 1.5 + random(), 3 + random() * 3);
    }
    for (let i = 0; i < PARTICLES.dust; i += 1) {
      spawn(KIND_DUST, 60 + random() * 1160, 200 + random() * 340, 4 + random() * 8, 2 + random() * 4, 6 + random() * 6, 1.5);
    }
    for (let i = 0; i < PARTICLES.fireflies; i += 1) {
      spawn(KIND_FIREFLY, 60 + random() * 1160, 180 + random() * 200, (random() - 0.5) * 14, (random() - 0.5) * 10, 3 + random() * 3, 2);
    }
  }

  /** One fixed step. Returns EVENT_WIN / EVENT_LOSE when the game ends. */
  function step(dt, running) {
    state.time += dt;
    if (state.mbok.react > 0) state.mbok.react = Math.max(0, state.mbok.react - dt);
    if (state.catHappy > 0) state.catHappy = Math.max(0, state.catHappy - dt);
    state.catTail += dt;

    // Ambient particles keep their numbers topped up.
    let steam = 0;
    let dust = 0;
    let flies = 0;
    for (const p of particles) {
      if (!p.active) continue;
      if (p.kind === KIND_STEAM) steam += 1;
      else if (p.kind === KIND_DUST) dust += 1;
      else if (p.kind === KIND_FIREFLY) flies += 1;
    }
    if (steam < PARTICLES.steam) spawn(KIND_STEAM, 130 + random() * 50, 410, (random() - 0.5) * 8, -22 - random() * 18, 1.5 + random(), 3 + random() * 3);
    if (dust < PARTICLES.dust) spawn(KIND_DUST, 60 + random() * 1160, 200, 4 + random() * 8, 2 + random() * 4, 6 + random() * 6, 1.5);
    if (flies < PARTICLES.fireflies) spawn(KIND_FIREFLY, 60 + random() * 1160, 180 + random() * 200, (random() - 0.5) * 14, (random() - 0.5) * 10, 3 + random() * 3, 2);

    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === KIND_SPARK) p.vy += 260 * dt;
      if (p.kind === KIND_STEAM && p.y < 330) { p.active = false; continue; }
      if (p.kind === KIND_DUST && (p.y > 540 || p.x > 1220)) { p.active = false; continue; }
      if (p.kind === KIND_FIREFLY) {
        p.vx += (random() - 0.5) * 20 * dt;
        p.vy += (random() - 0.5) * 16 * dt;
        if (p.x < 40 || p.x > 1240 || p.y < 160 || p.y > 420) { p.active = false; continue; }
      }
    }
    for (const r of ripples) {
      if (!r.active) continue;
      r.life -= dt;
      r.r += 130 * dt;
      if (r.life <= 0) r.active = false;
    }
    for (const p of popups) {
      if (!p.active) continue;
      p.life -= dt;
      p.y -= 26 * dt;
      if (p.life <= 0) p.active = false;
    }

    if (!running) return 0;

    if (state.timerRunning && !state.won) {
      state.secondsLeft -= dt;
      if (state.secondsLeft <= 0) {
        state.secondsLeft = 0;
        state.lost = true;
        state.timerRunning = false;
        sounds.lose();
        return EVENT_LOSE;
      }
    }

    // Ratih walks toward her target, then does the pending action at once.
    const dx = ratih.targetX - ratih.x;
    if (Math.abs(dx) > 4) {
      const dir = dx > 0 ? 1 : -1;
      ratih.facing = dir;
      ratih.walking = true;
      ratih.x += dir * WALK_SPEED * dt;
      ratih.bob += dt * 11;
      if (Math.abs(ratih.targetX - ratih.x) <= 4) {
        ratih.x = ratih.targetX;
        ratih.walking = false;
        if (state.pending !== null) {
          const job = state.pending;
          state.pending = null;
          act(job);
        }
      }
    } else {
      ratih.walking = false;
    }
    // Ratih was already standing at the target: act at once instead of waiting
    // for a walk that never starts (e.g. clicking the same hotspot twice).
    if (state.pending !== null && !ratih.walking && Math.abs(ratih.targetX - ratih.x) <= 4) {
      const job = state.pending;
      state.pending = null;
      act(job);
    }

    if (state.won) {
      state.winTimer -= dt;
      if (state.winTimer <= 0) return EVENT_WIN;
    }
    return 0;
  }

  reset();
  return { state, reset, step, clickAt, say, act, evidenceCount, hasItem };
}
