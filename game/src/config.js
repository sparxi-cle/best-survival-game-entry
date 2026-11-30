// Emberhollow — tuning numbers and colours in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 75 s of daylight, then 45 s of night. */
export const DAY_LENGTH = 120;
export const NIGHT_START = 75;

export const PLAYER = {
  radius: 16,
  speed: 210,
  maxHp: 100,
  maxHunger: 100,
  /** Hunger points lost per second. 100 hunger lasts about four minutes. */
  hungerDrain: 0.42,
  /** Health lost per second while starving. */
  starveDrain: 2,
  /** Health regained per second while standing by your shelter. */
  shelterHeal: 2,
  attackRange: 78,
  attackArc: 1.1,
  attackCooldown: 0.45,
  gatherRange: 72,
  gatherTime: 0.45,
  hurtCooldown: 0.8,
};

export const GATHER = {
  tree: { hits: 3, wood: 2, stone: 0, food: 0 },
  rock: { hits: 3, wood: 0, stone: 2, food: 0 },
  bush: { hits: 1, wood: 0, stone: 0, food: 3 },
};

export const BUILD = {
  fire: { wood: 3, stone: 2, light: 175, keepOut: 150 },
  shelter: { wood: 5, stone: 2, healRange: 100 },
};

export const EAT_HUNGER = 30;

export const WOLF = {
  radius: 15,
  speed: 135,
  hp: 2,
  bite: 8,
  biteCooldown: 1.2,
  /** Wolves will not step closer than this to a lit campfire. */
  fireKeepOut: 150,
  /** Food dropped when a wolf is driven off. */
  foodDrop: 2,
  points: 10,
};

export const SCORE = { perDay: 100, perGather: 1, perWolf: 10 };

export const WORLD_GEN = { trees: 11, rocks: 7, bushes: 7 };

export const PALETTE = {
  grassDay: '#5d8a4a',
  grassNight: '#2c4630',
  clearing: '#7a9a58',
  dirt: '#8a6f4d',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2f6b33',
  treeLeafLight: '#4a8a3f',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berry: '#d43d4e',
  bushLeaf: '#3a7a35',
  playerCloak: '#c98f2e',
  playerHood: '#8a5a1d',
  lantern: '#ffd76a',
  wolf: '#3d3a44',
  wolfEye: '#ffb02e',
  fireCore: '#ffcf4d',
  fireMid: '#ff7a2e',
  fireOuter: '#e53d1e',
  shelterWood: '#7a5a38',
  shelterRoof: '#a8763e',
  hudPanel: 'rgba(16, 20, 14, 0.78)',
  hudText: '#f2ead8',
  hudMuted: '#b8ac8e',
  hpBar: '#d43d4e',
  hungerBar: '#e8912e',
  nightVeil: 'rgba(8, 12, 34, 0.62)',
  duskVeil: 'rgba(64, 32, 8, 0.28)',
  title: '#ffd76a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'emberhollow.bestDays';
