// The voxel world under Flipstone: one 64 x 96 x 64 block grid holding a ground island and its
// upside-down twin. Generation raises the terrain from seeded noise, plants trees, sinks ponds,
// hangs the ceiling island by mirroring the ground, then adds crystal shrines and the summit dais.
// Everything else (players, animals, the NPC) reads and edits the grid through the methods here.
import {
  AIR, BLOCKS, CRYSTAL, DAIS, DIRT, EMBER, GRASS, ISLAND, LEAVES, PLAYER, SAND, SLATE, STONE, WATER, WOOD, WORLD,
} from './config.js';
import { createNoise2D, createRandom, fbm2D } from './random.js';

/** Everything at or below this height belongs to the ground island; above it, the ceiling island. */
const MID = 48;

export function createWorld(seed = 7) {
  const { width: W, depth: D, height: H } = WORLD;
  const cells = new Uint8Array(W * D * H);
  // Rebuilt on every generate() so the same seed always grows the same world, restart included.
  let random = createRandom(seed);
  let noise = createNoise2D(random);
  let rough = createNoise2D(random);

  function reseed() {
    random = createRandom(seed);
    noise = createNoise2D(random);
    rough = createNoise2D(random);
  }

  const state = {
    seed,
    crystals: [],
    trees: [],
    ponds: [],
    dais: { x: DAIS.centerX, y: 30, z: DAIS.centerZ },
    spawn: { x: 32.5, y: 32, z: 38.5 },
    fallClock: 0,
  };

  const index = (x, y, z) => (y * D + z) * W + x;
  const inside = (x, y, z) => x >= 0 && x < W && y >= 0 && y < H && z >= 0 && z < D;

  function get(x, y, z) {
    return inside(x, y, z) ? cells[index(x, y, z)] : AIR;
  }

  function set(x, y, z, id) {
    if (inside(x, y, z)) cells[index(x, y, z)] = id;
  }

  const solid = (x, y, z) => BLOCKS[get(x, y, z)].solid;
  const isWater = (x, y, z) => get(x, y, z) === WATER;

  /** The y of the highest solid block in a column of the ground island, or -1. */
  function topSolid(x, z) {
    for (let y = MID - 1; y >= 0; y -= 1) if (solid(x, y, z)) return y;
    return -1;
  }

  /** The y of the lowest solid block in a column of the ceiling island, or -1. */
  function underSolid(x, z) {
    for (let y = MID; y < H; y += 1) if (solid(x, y, z)) return y;
    return -1;
  }

  /** Height of the first air block above the ground island at a column (its walkable surface). */
  function surfaceHeight(x, z) {
    return topSolid(Math.floor(x), Math.floor(z)) + 1;
  }

  /** Height of the first air block below the ceiling island (its walkable underside). */
  function ceilingHeight(x, z) {
    return underSolid(Math.floor(x), Math.floor(z)) - 1;
  }

  // -------------------------------------------------------------------------
  // Generation
  // -------------------------------------------------------------------------

  function growTerrain() {
    for (let x = 0; x < W; x += 1) {
      for (let z = 0; z < D; z += 1) {
        const nx = (x + 0.5 - ISLAND.centerX) / ISLAND.radius;
        const nz = (z + 0.5 - ISLAND.centerZ) / ISLAND.radius;
        const r2 = nx * nx + nz * nz;
        if (r2 > 1) continue;
        const edge = Math.max(0, 1 - r2);
        const ripple = (fbm2D(noise, x * 0.07, z * 0.07) - 0.5) * 5.4;
        const top = Math.round(ISLAND.base + edge * ISLAND.crown + ripple);
        const thick = Math.max(3, Math.round(3 + edge * 14 + (rough(x * 0.14, z * 0.14) - 0.5) * 4));
        for (let y = top; y > top - thick; y -= 1) {
          const depth = top - y;
          set(x, y, z, depth === 0 ? GRASS : depth <= 2 ? DIRT : STONE);
        }
      }
    }
  }

  function sinkPonds() {
    for (let i = 0; i < 3; i += 1) {
      const angle = i * 2.2 + 0.6 + random() * 0.8;
      const dist = 11 + random() * 7;
      const cx = Math.round(ISLAND.centerX + Math.cos(angle) * dist);
      const cz = Math.round(ISLAND.centerZ + Math.sin(angle) * dist);
      const level = topSolid(cx, cz);
      if (level < 20) continue;
      for (let dx = -5; dx <= 5; dx += 1) {
        for (let dz = -5; dz <= 5; dz += 1) {
          const rr = Math.hypot(dx, dz);
          if (rr > 4.4) continue;
          const t = topSolid(cx + dx, cz + dz);
          if (t < 0) continue;
          if (rr <= 3.2) {
            set(cx + dx, t, cz + dz, WATER);
            set(cx + dx, t - 1, cz + dz, WATER);
            set(cx + dx, t - 2, cz + dz, SAND);
          } else {
            set(cx + dx, t, cz + dz, SAND);
          }
        }
      }
      state.ponds.push({ x: cx + 0.5, z: cz + 0.5, level: level - 1, radius: 3.2 });
    }
  }

  function plantTree(x, z) {
    const top = topSolid(x, z);
    if (top < 0) return;
    if (get(x, top, z) !== GRASS) return;
    const height = 4 + Math.floor(random() * 3);
    for (let i = 1; i <= height; i += 1) set(x, top + i, z, WOOD);
    const crownY = top + height;
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        for (let dz = -2; dz <= 2; dz += 1) {
          if (dx * dx + dy * dy + dz * dz > 5.6) continue;
          if (dx === 0 && dz === 0 && dy < 1) continue;
          if (get(x + dx, crownY + dy, z + dz) === AIR) set(x + dx, crownY + dy, z + dz, LEAVES);
        }
      }
    }
    state.trees.push({ x: x + 0.5, z: z + 0.5, top, height });
  }

  function plantForest() {
    const taken = [];
    for (let i = 0; i < 26 && state.trees.length < 15; i += 1) {
      const angle = random() * Math.PI * 2;
      const dist = 8 + random() * 18;
      const x = Math.round(ISLAND.centerX + Math.cos(angle) * dist);
      const z = Math.round(ISLAND.centerZ + Math.sin(angle) * dist);
      if (Math.hypot(x - ISLAND.centerX, z - ISLAND.centerZ) > ISLAND.radius - 3) continue;
      if (Math.hypot(x - DAIS.centerX, z - DAIS.centerZ) < 7) continue;
      if (Math.hypot(x - ISLAND.centerX, z - (ISLAND.centerZ + 6)) < 4) continue;
      if (taken.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 5)) continue;
      if (get(x, topSolid(x, z), z) !== GRASS) continue;
      taken.push([x, z]);
      plantTree(x, z);
    }
  }

  function mirrorIsland() {
    const carried = new Set([GRASS, DIRT, STONE, SAND, WOOD, LEAVES]);
    for (let y = 0; y < MID; y += 1) {
      for (let z = 0; z < D; z += 1) {
        for (let x = 0; x < W; x += 1) {
          const id = get(x, y, z);
          if (carried.has(id)) set(x, H - 1 - y, z, id);
        }
      }
    }
  }

  function floatRocks() {
    const spots = [[18, 42, 20], [45, 47, 24], [26, 44, 47], [48, 40, 45]];
    for (const [sx, sy, sz] of spots) {
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          if (Math.abs(dx) + Math.abs(dz) > 1) continue;
          set(sx + dx, sy, sz + dz, STONE);
          if (Math.abs(dx) + Math.abs(dz) === 0) {
            set(sx, sy + 1, sz, GRASS);
            set(sx, sy - 1, sz, SLATE);
          }
        }
      }
    }
  }

  function buildDais() {
    const y = topSolid(ISLAND.centerX, ISLAND.centerZ);
    if (y < 0) return;
    state.dais = { x: ISLAND.centerX, y, z: ISLAND.centerZ };
    for (let dx = -4; dx <= 4; dx += 1) {
      for (let dz = -4; dz <= 4; dz += 1) {
        const px = ISLAND.centerX + dx;
        const pz = ISLAND.centerZ + dz;
        for (let cy = y + 1; cy <= y + 9; cy += 1) set(px, cy, pz, AIR);
        for (let cy = y; cy >= y - 4; cy -= 1) if (!solid(px, cy, pz)) set(px, cy, pz, cy === y ? DIRT : STONE);
      }
    }
    for (let dx = -DAIS.radius; dx <= DAIS.radius; dx += 1) {
      for (let dz = -DAIS.radius; dz <= DAIS.radius; dz += 1) {
        set(ISLAND.centerX + dx, y, ISLAND.centerZ + dz, SLATE);
      }
    }
    for (const [dx, dz] of [[-3, -3], [-3, 3], [3, -3], [3, 3]]) set(ISLAND.centerX + dx, y, ISLAND.centerZ + dz, EMBER);
    set(ISLAND.centerX, y, ISLAND.centerZ, EMBER);

    // Spawn just south of the dais, on the natural ground, facing it.
    const spawnZ = ISLAND.centerZ + 6;
    state.spawn = {
      x: ISLAND.centerX + 0.5,
      y: topSolid(ISLAND.centerX, spawnZ) + 1 + PLAYER.halfHeight + 0.04,
      z: spawnZ + 0.5,
    };
  }

  function clearPocket(x, y, z, up) {
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dy = 1; dy <= 5; dy += 1) set(x + dx, y + dy * up, z + dz, AIR);
      }
    }
  }

  function raiseCrystalShrine(x, z) {
    const top = topSolid(x, z);
    if (top < 0) return false;
    clearPocket(x, top, z, 1);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        if (get(x + dx, top, z + dz) === WATER) set(x + dx, top, z + dz, STONE);
        set(x + dx, top + 1, z + dz, STONE);
      }
    }
    set(x, top + 1, z, SLATE);
    set(x, top + 2, z, CRYSTAL);
    state.crystals.push({ x, y: top + 2, z, island: 'ground', alive: true });
    return true;
  }

  function hangCrystalShrine(x, z) {
    const low = underSolid(x, z);
    if (low < 0) return false;
    clearPocket(x, low, z, -1);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) set(x + dx, low - 1, z + dz, STONE);
    }
    set(x, low - 1, z, SLATE);
    set(x, low - 2, z, CRYSTAL);
    state.crystals.push({ x, y: low - 2, z, island: 'sky', alive: true });
    return true;
  }

  function placeCrystals() {
    const ground = [[21, 23], [45, 28], [29, 45]];
    for (const [x, z] of ground) {
      let placed = raiseCrystalShrine(x, z);
      for (let attempt = 0; !placed && attempt < 5; attempt += 1) placed = raiseCrystalShrine(x + 2 + attempt, z);
    }
    const sky = [[41, 44], [18, 35], [26, 18]];
    for (const [x, z] of sky) {
      let placed = hangCrystalShrine(x, z);
      for (let attempt = 0; !placed && attempt < 5; attempt += 1) placed = hangCrystalShrine(x + 2 + attempt, z);
    }
  }

  function generate() {
    reseed();
    cells.fill(AIR);
    state.crystals.length = 0;
    state.trees.length = 0;
    state.ponds.length = 0;
    growTerrain();
    sinkPonds();
    plantForest();
    mirrorIsland();
    floatRocks();
    buildDais();
    placeCrystals();
  }

  // -------------------------------------------------------------------------
  // Player-facing edits and queries
  // -------------------------------------------------------------------------

  /** Break a block; returns the id that was removed (or AIR). Water and the bedrock-less void stay. */
  function dig(x, y, z) {
    const id = get(x, y, z);
    if (id === AIR || id === WATER) return AIR;
    set(x, y, z, AIR);
    return id;
  }

  /** Put a block in an empty or watery cell; false when the cell is occupied by something solid. */
  function place(x, y, z, id) {
    const current = get(x, y, z);
    if (!inside(x, y, z) || (current !== AIR && current !== WATER)) return false;
    set(x, y, z, id);
    return true;
  }

  /**
   * Walk the voxel grid along a ray (Amanatides & Woo) and return the first solid block it meets,
   * with the face normal it entered through. Used for aiming, mining and placing.
   */
  function raycast(ox, oy, oz, dx, dy, dz, maxDist = 64) {
    let x = Math.floor(ox);
    let y = Math.floor(oy);
    let z = Math.floor(oz);
    const stepX = Math.sign(dx);
    const stepY = Math.sign(dy);
    const stepZ = Math.sign(dz);
    const invX = dx === 0 ? Infinity : Math.abs(1 / dx);
    const invY = dy === 0 ? Infinity : Math.abs(1 / dy);
    const invZ = dz === 0 ? Infinity : Math.abs(1 / dz);
    let tMaxX = dx === 0 ? Infinity : (stepX > 0 ? x + 1 - ox : ox - x) * invX;
    let tMaxY = dy === 0 ? Infinity : (stepY > 0 ? y + 1 - oy : oy - y) * invY;
    let tMaxZ = dz === 0 ? Infinity : (stepZ > 0 ? z + 1 - oz : oz - z) * invZ;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (let i = 0; i < 256; i += 1) {
      if (inside(x, y, z)) {
        const id = get(x, y, z);
        if (id !== AIR && id !== WATER && BLOCKS[id].solid) {
          return { x, y, z, nx, ny, nz, dist: Math.min(tMaxX, tMaxY, tMaxZ) };
        }
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        if (tMaxX > maxDist) break;
        x += stepX;
        tMaxX += invX;
        nx = -stepX;
        ny = 0;
        nz = 0;
      } else if (tMaxY < tMaxZ) {
        if (tMaxY > maxDist) break;
        y += stepY;
        tMaxY += invY;
        nx = 0;
        ny = -stepY;
        nz = 0;
      } else {
        if (tMaxZ > maxDist) break;
        z += stepZ;
        tMaxZ += invZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }
    }
    return null;
  }

  /** The crystal shrine at a cell, if one is there. */
  function crystalAt(x, y, z) {
    return state.crystals.find((c) => c.alive && c.x === x && c.y === y && c.z === z) ?? null;
  }

  generate();

  return {
    state,
    get,
    set,
    solid,
    isWater,
    topSolid,
    underSolid,
    surfaceHeight,
    ceilingHeight,
    generate,
    dig,
    place,
    raycast,
    crystalAt,
    width: W,
    depth: D,
    height: H,
  };
}
