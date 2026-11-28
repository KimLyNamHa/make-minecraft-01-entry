// Flipstone's tuning table and block catalogue: every number the world, the player and the
// look depend on lives here, so the rest of the source reads as rules rather than magic values.
// Lengths are blocks (1 block = 1 metre), time is seconds.

/** Fixed simulation step. */
export const STEP = 1 / 60;

/** The one floating world, in blocks. Y grows upward. */
export const WORLD = { width: 64, depth: 64, height: 96 };

/** The ground island's footprint: a round shelf whose centre rises `crown` blocks above its rim. */
export const ISLAND = { centerX: 32, centerZ: 32, radius: 30, base: 23, crown: 7 };

/** A first-person body: half extents of its box and where the eyes sit. */
export const PLAYER = {
  halfWidth: 0.3,
  halfHeight: 0.86,
  eyeOffset: 0.74,
  speed: 4.7,
  jump: 8.3,
  gravity: 25,
  maxFall: 34,
  reach: 6.2,
  lookSensitivity: 0.0022,
};

/** Fall past either of these and you have dropped off the world. */
export const VOID = { low: 5, high: 91 };

/** Six sky-crystals win the run; three sit on each island. */
export const CRYSTAL_GOAL = 6;

/** The summit is a flat slate dais at the middle of the ground island, `dais.y` is its top layer. */
export const DAIS = { radius: 2, centerX: 32, centerZ: 32 };

// ---------------------------------------------------------------------------
// Blocks. Tile numbers index the 4x4 procedural atlas in textures.js.
// ---------------------------------------------------------------------------

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const SAND = 4;
export const WOOD = 5;
export const LEAVES = 6;
export const WATER = 7;
export const CRYSTAL = 8;
export const SLATE = 9;
export const EMBER = 10;

export const TILE = {
  grassTop: 0,
  grassSide: 1,
  dirt: 2,
  stone: 3,
  sand: 4,
  woodSide: 5,
  woodTop: 6,
  leaves: 7,
  crystal: 8,
  water: 9,
  slate: 10,
  ember: 11,
};

/** One entry per block id: its name, its three face tiles, solidity and colour used for debris. */
export const BLOCKS = [
  { name: 'Air', tiles: { top: 0, side: 0, bottom: 0 }, solid: false, glow: false, debris: '#888888' },
  { name: 'Grass', tiles: { top: TILE.grassTop, side: TILE.grassSide, bottom: TILE.dirt }, solid: true, glow: false, debris: '#5a9b4c', headline: 'cool moss and warm loam' },
  { name: 'Dirt', tiles: { top: TILE.dirt, side: TILE.dirt, bottom: TILE.dirt }, solid: true, glow: false, debris: '#8a5a3a' },
  { name: 'Stone', tiles: { top: TILE.stone, side: TILE.stone, bottom: TILE.stone }, solid: true, glow: false, debris: '#82868f' },
  { name: 'Sand', tiles: { top: TILE.sand, side: TILE.sand, bottom: TILE.sand }, solid: true, glow: false, debris: '#dec67e' },
  { name: 'Timber', tiles: { top: TILE.woodTop, side: TILE.woodSide, bottom: TILE.woodTop }, solid: true, glow: false, debris: '#9a6a3e' },
  { name: 'Leaves', tiles: { top: TILE.leaves, side: TILE.leaves, bottom: TILE.leaves }, solid: true, glow: false, debris: '#43904a' },
  { name: 'Water', tiles: { top: TILE.water, side: TILE.water, bottom: TILE.water }, solid: false, liquid: true, glow: false, debris: '#5b96e0' },
  { name: 'Sky-crystal', tiles: { top: TILE.crystal, side: TILE.crystal, bottom: TILE.crystal }, solid: true, glow: true, debris: '#8ef4ff' },
  { name: 'Slate', tiles: { top: TILE.slate, side: TILE.slate, bottom: TILE.slate }, solid: true, glow: false, debris: '#4b4866' },
  { name: 'Emberstone', tiles: { top: TILE.ember, side: TILE.ember, bottom: TILE.ember }, solid: true, glow: true, debris: '#ffcf7a', headline: 'warm light you can carry' },
];

/** The five blocks on the number keys; building is unlimited, so the hotbar is a palette. */
export const HOTBAR = [
  { id: STONE, key: '1', label: 'Stone' },
  { id: DIRT, key: '2', label: 'Dirt' },
  { id: SAND, key: '3', label: 'Sand' },
  { id: WOOD, key: '4', label: 'Timber' },
  { id: EMBER, key: '5', label: 'Emberstone' },
];

/** Sky and light: a warm horizon under a deep violet zenith, cool starlight above. */
export const SKY = {
  zenith: '#0b0f2b',
  mid: '#241f47',
  horizon: '#c4866a',
  below: '#121630',
  fog: 0x2a2342,
  fogDensity: 0.0034,
  crystal: '#8ef4ff',
  warm: '#ffc07a',
};

export const BEST_KEY = 'flipstone-best';
