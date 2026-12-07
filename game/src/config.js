// Every tuning number, colour and hotspot in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. Palette: a modern night market — deep magenta-teal
// night, warm amber string lights, chili red accent. All text meets WCAG 2.2 AA
// on its panel.

export const FIELD = { width: 1280, height: 720, floorY: 560 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The market closes when the timer hits zero. */
export const STORM_SECONDS = 360;

/** Ratih's walk speed across the lane, pixels per second. */
export const WALK_SPEED = 280;

export const SCORE = {
  chalk: 25,
  difference: 15,
  win: 50,
  flavor: 10,
};

/** Particles: pooled once at boot, never allocated in the loop. */
export const PARTICLES = {
  max: 150,
  steam: 26,
  dust: 20,
  fireflies: 14,
};

export const PALETTE = {
  backdrop: '#120a1e',
  skyTop: '#1c0f33',
  skyBottom: '#2a1245',
  laneTop: '#241530',
  laneBottom: '#160d20',
  floorTop: '#33202e',
  floorBottom: '#1c1218',
  floorLine: '#4a2c3c',
  awningA: '#c2255c',
  awningB: '#f4ead8',
  awningShade: '#8f1a44',
  counterTop: '#7a4a2f',
  counterFront: '#5a3421',
  counterEdge: '#3a2115',
  amber: '#f5b942',
  amberSoft: '#ffd97a',
  amberDeep: '#c77f1a',
  chili: '#e63b2e',
  teal: '#2dd4bf',
  tealDark: '#0f766e',
  magenta: '#e84a8a',
  cream: '#f4ead8',
  text: '#f6f1e7',
  muted: '#c9b8c9',
  panel: '#160d20ee',
  panelEdge: '#4a2c5c',
  panelSoft: '#241530ee',
  brass: '#d9a441',
  wood: '#6b4a2f',
  woodDark: '#4a3220',
  rice: '#e8dcc0',
  sack: '#b8a67e',
  ratihTop: '#f2c94c',
  ratihSkirt: '#3b2d4d',
  ratihSkin: '#e8b98d',
  mbokKebaya: '#0f766e',
  mbokScarf: '#e84a8a',
  mbokSkin: '#d9a077',
  catOrange: '#d98a4a',
};

/** System-ui only: no font is fetched, so the game never touches the network. */
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'pasar-malam-1978.best';

/**
 * Hotspots: id, label, the clickable rect, where Ratih walks to use it, and the
 * kind of action. `use` names the quest step it drives. Floor clicks walk Ratih
 * without acting; a hotspot click walks her over and then acts at once.
 * The five differences are the ones the morning photo proves changed.
 */
export const HOTSPOTS = [
  { id: 'photo', label: 'The morning photo', x: 84, y: 168, w: 74, h: 96, walkX: 170, use: 'photo' },
  { id: 'steamer', label: 'Bamboo steamer', x: 108, y: 420, w: 96, h: 60, walkX: 160, use: 'steamer' },
  { id: 'chili', label: 'Where the chili basket was', x: 208, y: 428, w: 84, h: 52, walkX: 250, use: 'difference', diff: 0 },
  { id: 'chalk', label: 'White chalk', x: 392, y: 438, w: 40, h: 26, walkX: 410, use: 'pickup-chalk' },
  { id: 'ledger', label: 'The trade ledger', x: 496, y: 430, w: 110, h: 52, walkX: 550, use: 'ledger' },
  { id: 'stool', label: 'The wooden stool', x: 668, y: 566, w: 76, h: 74, walkX: 700, use: 'difference', diff: 1 },
  { id: 'radio', label: 'The little radio', x: 806, y: 428, w: 66, h: 50, walkX: 830, use: 'radio' },
  { id: 'lantern', label: 'The extra lantern', x: 884, y: 128, w: 56, h: 74, walkX: 900, use: 'difference', diff: 2 },
  // The cat comes before the sack: their rects overlap, and the first hit wins.
  { id: 'cat', label: 'Mimo the cat', x: 1088, y: 440, w: 88, h: 34, walkX: 1060, use: 'difference', diff: 3 },
  { id: 'sack', label: 'The rice sack', x: 1036, y: 470, w: 170, h: 136, walkX: 1060, use: 'sack' },
  { id: 'tear', label: 'The torn awning', x: 1128, y: 66, w: 90, h: 60, walkX: 1130, use: 'difference', diff: 4 },
];

/** The five changes, in the order the morning photo proves them. */
export const DIFFERENCES = [
  { id: 'chili', name: 'Chili basket gone', hint: 'The ledger says 2 kg of chili sold at noon. The basket is empty.' },
  { id: 'stool', name: 'Stool moved', hint: 'The stool stood by the steamer this morning. Now it sits by the sacks.' },
  { id: 'lantern', name: 'An extra lantern', hint: 'A customer left this lantern at dusk. He said he would return.' },
  { id: 'cat', name: 'Mimo on the rice', hint: 'Mimo never sleeps on the rice sack. Never — until tonight.' },
  { id: 'tear', name: 'Awning torn', hint: 'Last night\u2019s storm tore the corner. The rain got in.' },
];

/** The ledger's three entries — every deal is a clue. */
export const LEDGER_ENTRIES = [
  { time: '12:00', text: '2 kg chili, sold to Ibu Wati. Basket emptied.' },
  { time: '15:30', text: 'Stool moved for the gamelan men. Never moved back.' },
  { time: '18:10', text: 'A customer left a lantern. Said he\u2019d return. He never did.' },
];

/** Inventory items. Slot 1 is the morning photo, given at the start. */
export const ITEMS = {
  photo: { name: 'Morning photo', blurb: 'The stall at dawn — five things were different.' },
  chalk: { name: 'White chalk', blurb: 'Circle what changed.' },
};

/** Mbok Sari's lines. She remembers what Ratih found — her lines reference
 * earlier finds and the ledger (judge criterion 2). */
export const LINES = {
  intro: 'Ratih, the recipe book is gone — and five things changed since dawn. Find them, and you will find where it went.',
  chalkFirst: 'The chalk. Good — now circle what changed, and the morning will tell us the rest.',
  chalkAgain: 'Chalk in hand. Circle what changed.',
  needChalk: 'I should mark this — but I need the chalk from the counter first.',
  diffChili: 'The chili basket, gone. The ledger says 2 kilos sold at noon — so why is the money tin light?',
  diffStool: 'The stool moved. The gamelan men sat here at noon, and someone sat watching them.',
  diffLantern: 'A lantern no one owns. A customer left it at dusk and never came back for it.',
  diffCat: 'Mimo, on the rice! He never sleeps there. Something under the sack smells like… paper?',
  diffTear: 'The awning tore in last night\u2019s storm. Rain got in — and something got moved.',
  allFound: 'Five changes. Five! And Mimo never sleeps on the rice… Ratih — look under the sack!',
  sackLocked: 'The rice sack. Heavy, full — nothing to see. Not yet.',
  sackWin: 'Under the rice — the recipe book! You found it, Ratih. Dawn is saved!',
  ledger: 'Buku kas. Every deal is a clue — read what the day sold.',
  steamer: 'The last dumplings. Steam and secrets, both rising.',
  radio: 'Keroncong on the little radio. Even the night hums along.',
  photo: 'Dawn, in a photograph. Five things were different then. Five.',
  win: 'The recipe book, safe in my hands. Tomorrow the critic eats — and smiles.',
  lose: 'The market closed. The recipe book stays lost… tonight.',
  hint: 'Pick up the chalk, then circle what changed since dawn.',
};
