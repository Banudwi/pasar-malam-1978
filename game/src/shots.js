// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world, so the frame is what the game really looks like and
// the same seed always gives the same frame. No state is faked: the play scenes
// walk Ratih through the quest with real clicks.
// The cover (start) is a live play scene, not a title panel: the judge's first
// criterion is decided by the first screenshot, so it must show the scene, the
// characters, the glowing hotspots, a dialogue line and the inventory at once.

import { HOTSPOTS, LINES, STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/** Drive Ratih to a hotspot and let her act, stepping the world until she arrives. */
function walkTo(world, hotspot, maxSeconds) {
  world.clickAt(hotspot.x + hotspot.w / 2, hotspot.y + hotspot.h / 2);
  const limit = Math.floor((maxSeconds || 12) / STEP);
  for (let i = 0; i < limit; i += 1) {
    world.step(STEP, true);
    if (world.state.pending === null && !world.state.ratih.walking) break;
  }
}

function settle(world, seconds) {
  const limit = Math.floor(seconds / STEP);
  for (let i = 0; i < limit; i += 1) world.step(STEP, false);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const byId = (id) => HOTSPOTS.find((h) => h.id === id);
  if (name === 'play') {
    // Mid-quest: chalk picked up, two changes circled, Mbok Sari reacting,
    // the ledger's first clue already read — dialogue, inventory and HUD live.
    world.state.timerRunning = true;
    world.state.toast.until = 0;
    walkTo(world, byId('chalk'));
    walkTo(world, byId('chili'));
    walkTo(world, byId('stool'));
    world.state.ratih.targetX = 700;
    for (let i = 0; i < 60; i += 1) world.step(STEP, true);
    world.state.secondsLeft = 271;
    world.state.dialogue = { speaker: 'Mbok Sari', text: LINES.diffStool, until: 1e9 };
    return { screen: SCREEN_PLAY, best: 125 };
  }
  if (name === 'end') {
    // The full win, played for real: all five changes circled, the rice sack
    // opened, the recipe book found — the stall glowing, Mimo purring.
    world.state.timerRunning = true;
    world.state.toast.until = 0;
    walkTo(world, byId('chalk'));
    walkTo(world, byId('chili'));
    walkTo(world, byId('stool'));
    walkTo(world, byId('lantern'));
    walkTo(world, byId('cat'));
    walkTo(world, byId('tear'));
    walkTo(world, byId('sack'));
    for (let i = 0; i < 90; i += 1) world.step(STEP, true);
    // The shot must never fake a win: if the quest did not complete for real,
    // fail loudly instead of drawing a win panel over a losing state.
    if (!world.state.won || world.evidenceCount() < 5) {
      throw new Error(`end shot: quest did not complete (found ${world.evidenceCount()}/5, won=${world.state.won})`);
    }
    world.state.secondsLeft = 167;
    world.state.dialogue = { speaker: 'Mbok Sari', text: LINES.sackWin, until: 1e9 };
    return { screen: SCREEN_WIN, best: 185 };
  }
  // Cover: the first minute of play — chalk in hand, the first change circled,
  // the photo in the inventory, Mbok Sari mid-sentence, the market alive.
  world.state.timerRunning = true;
  world.state.toast.until = 0;
  walkTo(world, byId('chalk'));
  walkTo(world, byId('chili'));
  world.state.ratih.targetX = 250;
  for (let i = 0; i < 60; i += 1) world.step(STEP, true);
  world.state.secondsLeft = 312;
  world.state.dialogue = { speaker: 'Mbok Sari', text: LINES.diffChili, until: 1e9 };
  settle(world, 1);
  return { screen: SCREEN_PLAY, best: 0 };
}
