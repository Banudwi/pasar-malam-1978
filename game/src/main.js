// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play, paused,
// win and lose. Clicks on the HUD buttons and the inventory strip are handled
// here; clicks on the stall go to the world, which walks Ratih over and acts.
// An open ledger/photo overlay eats the next click to close, and pauses the
// market timer while it is read.
//
// ?seed=N fixes the random pattern. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. window.__fps holds a rolling frames-per-
// second average, and window.__game exposes the state for play-testing.

import { BEST_KEY, HOTSPOTS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createSounds } from './sounds.js';
import { createWorld, EVENT_LOSE, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_HELP, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_LOSE, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const MUTE_BUTTON = { x: 1180, y: 16, w: 34, h: 34 };
const PAUSE_BUTTON = { x: 1222, y: 16, w: 34, h: 34 };
const HELP_BUTTON = { x: 1138, y: 16, w: 34, h: 34 };
const SLOT_Y = 663;
const SLOT_H = 42;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const sounds = createSounds();
const world = createWorld(createRandom(seed), sounds);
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
    renderer.draw(world.state, scene.screen, scene.best, sounds.muted);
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
  let fpsFrames = 0;
  let fpsSince = performance.now();
  window.__fps = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    world.state.timerRunning = true;
    world.state.toast.until = world.state.time + 8;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Find the five changes before the market closes.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_LOSE;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(won
      ? `The recipe book is found. Score ${world.state.score}. Best ${best}.`
      : `The market closed. Score ${world.state.score}. Best ${best}.`);
  }

  function slotAt(x, y) {
    if (y < SLOT_Y || y > SLOT_Y + SLOT_H) return -1;
    for (let i = 0; i < 2; i += 1) {
      const sx = 26 + i * 62;
      if (x >= sx && x <= sx + 54) return i;
    }
    return -1;
  }

  function buttonAt(x, y, b) {
    return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      if (click.kind === 'slot') {
        if (screen !== SCREEN_PLAY) continue;
        const item = world.state.inventory[click.slot];
        world.state.selected = item === null ? -1 : (world.state.selected === click.slot ? -1 : click.slot);
        sounds.click();
        continue;
      }
      const { x, y } = click;
      if (buttonAt(x, y, MUTE_BUTTON)) {
        sounds.unlock();
        sounds.toggleMute();
        continue;
      }
      if (buttonAt(x, y, PAUSE_BUTTON)) {
        if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
        else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
        continue;
      }
      // The "?" button toggles the help overlay (and replaces any open
      // ledger/photo overlay). It is checked before the overlay-eats-click
      // rule below, so "?" always opens help instead of just closing one.
      if (buttonAt(x, y, HELP_BUTTON)) {
        if (screen === SCREEN_PLAY) {
          world.state.overlay = world.state.overlay === 'help' ? null : 'help';
          sounds.click();
        }
        continue;
      }
      // An open overlay eats the click to close; the market timer waits.
      if (world.state.overlay !== null) {
        world.state.overlay = null;
        sounds.click();
        continue;
      }
      if (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_LOSE) {
        startGame();
        continue;
      }
      if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
        continue;
      }
      if (screen !== SCREEN_PLAY) continue;
      const slot = slotAt(x, y);
      if (slot >= 0) {
        const item = world.state.inventory[slot];
        world.state.selected = item === null ? -1 : (world.state.selected === slot ? -1 : slot);
        sounds.click();
        continue;
      }
      // A click on the dialogue dock does nothing; a click on the stall walks Ratih.
      if (y >= 656) continue;
      sounds.unlock();
      world.clickAt(x, y);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      sounds.unlock();
      sounds.toggleMute();
    }
    // H toggles the help overlay in play; P closes an open help panel
    // instead of pausing, like a modal that yields to its own close key.
    if (actions & ACTION_HELP && screen === SCREEN_PLAY) {
      world.state.overlay = world.state.overlay === 'help' ? null : 'help';
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY && world.state.overlay === 'help') {
      world.state.overlay = null;
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_LOSE)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function hover() {
    const h = input.hover();
    if (screen !== SCREEN_PLAY || h.x < 0 || world.state.overlay !== null) {
      world.state.hover = null;
      canvas.style.cursor = screen === SCREEN_PLAY ? 'default' : 'pointer';
      return;
    }
    let found = null;
    for (const hotspot of HOTSPOTS) {
      if (hotspot.id === 'chalk' && world.state.hasChalk) continue;
      if (hotspot.id === 'sack' && world.state.found.filter(Boolean).length < 5) continue;
      if (h.x >= hotspot.x && h.x <= hotspot.x + hotspot.w && h.y >= hotspot.y && h.y <= hotspot.y + hotspot.h) {
        found = hotspot.id;
        break;
      }
    }
    world.state.hover = found;
    canvas.style.cursor = found !== null ? 'pointer' : 'default';
  }

  function step() {
    if (screen !== SCREEN_PLAY || world.state.overlay !== null) {
      world.step(STEP, false);
      return;
    }
    const events = world.step(STEP, true);
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_LOSE) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    fpsFrames += 1;
    if (now - fpsSince >= 1000) {
      window.__fps = Math.round((fpsFrames * 1000) / (now - fpsSince));
      fpsFrames = 0;
      fpsSince = now;
    }
    handleActions();
    handleClicks();
    hover();
    while (accumulator >= STEP && screen !== SCREEN_PAUSED) {
      step();
      accumulator -= STEP;
      if (screen !== SCREEN_PLAY && screen !== SCREEN_TITLE) break;
    }
    if (screen === SCREEN_PAUSED) accumulator = 0;
    renderer.draw(world.state, screen, best, sounds.muted);
  }

  // Leaving the tab pauses a running game rather than letting the market close unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A handle for play-testing: state, flags and the world itself.
  window.__game = { world, get screen() { return screen; }, get best() { return best; } };

  announce('Pasar Malam 1978. Click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
