// Pointer and keyboard input. Pointer positions are converted to the 1280x720
// logical field by the caller (the renderer owns the scale), so this module only
// reports raw client positions and one-shot actions. Clicks queue up and are taken
// once by the loop, so a click between two frames is never lost.

import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_HELP = 8;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  let actions = 0;
  const clicks = [];
  let hoverX = -1;
  let hoverY = -1;

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (event.code === 'KeyH') {
      if (!event.repeat) actions |= ACTION_HELP;
    } else if (event.code === 'Digit1' || event.code === 'Digit2') {
      clicks.push({ kind: 'slot', slot: event.code === 'Digit1' ? 0 : 1 });
    } else {
      return;
    }
    event.preventDefault();
  });

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (event.clientX - rect.left - ox) / scale,
      y: (event.clientY - rect.top - oy) / scale,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    hoverX = p.x;
    hoverY = p.y;
  });
  canvas.addEventListener('pointerleave', () => {
    hoverX = -1;
    hoverY = -1;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    clicks.push({ kind: 'point', x: p.x, y: p.y });
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The queued clicks since the last call, in order. */
    takeClicks() {
      if (clicks.length === 0) return clicks;
      const taken = clicks.slice();
      clicks.length = 0;
      return taken;
    },
    hover() {
      return { x: hoverX, y: hoverY };
    },
  };
}
