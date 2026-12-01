// Emberfall Vale — tuning numbers and the warm autumn palette, all in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds for one full day/night cycle. */
export const DAY_LEN = 90;

export const PLAYER = {
  radius: 16,
  speed: 230,
  gatherRange: 84,
  buildRange: 70,
};

export const COST = {
  fire: { wood: 5, stone: 3 },
  wall: { wood: 3, stone: 0 },
  bench: { wood: 4, stone: 2 },
  axe: { wood: 3, stone: 2 },
  torch: { wood: 1, stone: 0 },
};

export const PALETTE = {
  grass: '#7d8f3e',
  grassDark: '#6b7d34',
  grassLight: '#93a24b',
  leafOrange: '#e07b2e',
  leafRed: '#c94f2e',
  leafGold: '#e8a83c',
  trunk: '#6b4a2b',
  trunkDark: '#54371f',
  stone: '#8d8d94',
  stoneDark: '#6e6e75',
  bush: '#4d7a35',
  berry: '#d9392e',
  rabbit: '#cfc8bd',
  wolf: '#3c3f4a',
  wolfDark: '#2b2e38',
  playerCloak: '#2e6f6a',
  playerHood: '#245954',
  playerSkin: '#e8b98a',
  fireCore: '#ffd23e',
  fireMid: '#ff7b2e',
  fireEdge: '#e8491d',
  wood: '#a9713d',
  woodDark: '#7d5230',
  hudBg: 'rgba(20, 16, 10, 0.72)',
  hudBorder: '#e8a83c',
  text: '#fff3d6',
  muted: '#d8c49a',
  heart: '#e8493d',
  heartEmpty: '#5a3a34',
  hunger: '#8fce4d',
  night: 'rgba(10, 12, 42, 0.78)',
  dawn: '#f2a65a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall-vale.best-days';
