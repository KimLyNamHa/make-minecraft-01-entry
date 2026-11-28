// Turns a chunk of the voxel grid into two three.js geometries: one opaque mesh for every solid
// block and one translucent mesh for water. Only faces that touch air (or water) are emitted, and
// each face is tinted by its direction and by which island it belongs to: warm loam below, cool
// starlight above. Rebuilt after an edit, nothing is sent to the GPU every frame.
import * as THREE from '../vendor/three.module.min.js';
import { AIR, BLOCKS, EMBER, WATER, WORLD } from './config.js';

export const CHUNK = 16;

/** Face order: +X, -X, +Y, -Y, +Z, -Z. Corners wind counter-clockwise seen from outside. */
const FACES = [
  { dir: [1, 0, 0], which: 'side', shade: 0.84, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], uv: [[0, 1], [1, 1], [1, 0], [0, 0]] },
  { dir: [-1, 0, 0], which: 'side', shade: 0.74, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], uv: [[0, 1], [1, 1], [1, 0], [0, 0]] },
  { dir: [0, 1, 0], which: 'top', shade: 1.0, corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], uv: [[0, 0], [1, 0], [1, 1], [0, 1]] },
  { dir: [0, -1, 0], which: 'bottom', shade: 0.56, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], uv: [[0, 0], [1, 0], [1, 1], [0, 1]] },
  { dir: [0, 0, 1], which: 'side', shade: 0.9, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], uv: [[0, 1], [1, 1], [1, 0], [0, 0]] },
  { dir: [0, 0, -1], which: 'side', shade: 0.78, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], uv: [[0, 1], [1, 1], [1, 0], [0, 0]] },
];

const ATLAS = 4;
const INSET = 0.0015;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

/** A stable 0..1 hash per block, so a wall of stone is not one flat colour. */
function blockFlicker(x, y, z) {
  const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return 0.93 + (h - Math.floor(h)) * 0.14;
}

/** Warm daylight on the ground island, cool starlight on the ceiling island, blended at the gap. */
function islandTint(y) {
  const t = smooth(clamp01((y - 44) / 12));
  return [mix(1.0, 0.7, t), mix(0.95, 0.83, t), mix(0.84, 1.06, t)];
}

function uvFor(tile, faceUv) {
  const col = tile % ATLAS;
  const row = Math.floor(tile / ATLAS);
  const u0 = col / ATLAS + INSET;
  const u1 = (col + 1) / ATLAS - INSET;
  const v0 = row / ATLAS + INSET;
  const v1 = (row + 1) / ATLAS - INSET;
  return faceUv.map(([u, v]) => [mix(u0, u1, u), mix(v0, v1, v)]);
}

function geometryFrom(pos, uv, col, index) {
  if (index.length === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

/**
 * Build the visible surface of chunk (cx, cz): `solid` is every opaque block face, `water` the
 * translucent faces of ponds. Both may be null when the chunk is empty.
 */
export function buildChunk(world, cx, cz) {
  const pos = [];
  const uv = [];
  const col = [];
  const idx = [];
  const wpos = [];
  const wuv = [];
  const wcol = [];
  const widx = [];

  const x0 = cx * CHUNK;
  const x1 = Math.min(x0 + CHUNK, world.width);
  const z0 = cz * CHUNK;
  const z1 = Math.min(z0 + CHUNK, world.depth);

  for (let y = 0; y < world.height; y += 1) {
    for (let z = z0; z < z1; z += 1) {
      for (let x = x0; x < x1; x += 1) {
        const id = world.get(x, y, z);
        if (id === AIR) continue;
        const block = BLOCKS[id];
        const tint = islandTint(y);
        const flicker = block.glow ? 1.06 : blockFlicker(x, y, z);

        if (id === WATER) {
          for (let f = 0; f < FACES.length; f += 1) {
            const face = FACES[f];
            if (world.get(x + face.dir[0], y + face.dir[1], z + face.dir[2]) !== AIR) continue;
            const faceUv = uvFor(block.tiles[face.which], face.uv);
            const base = wpos.length / 3;
            for (let c = 0; c < 4; c += 1) {
              wpos.push(x + face.corners[c][0], y + face.corners[c][1], z + face.corners[c][2]);
              wuv.push(faceUv[c][0], faceUv[c][1]);
              wcol.push(0.62 * tint[0], 0.86 * tint[1], 1.12 * tint[2]);
            }
            widx.push(base, base + 1, base + 2, base, base + 2, base + 3);
          }
          continue;
        }

        for (let f = 0; f < FACES.length; f += 1) {
          const face = FACES[f];
          const neighbour = world.get(x + face.dir[0], y + face.dir[1], z + face.dir[2]);
          if (neighbour !== AIR && neighbour !== WATER) continue;
          const faceUv = uvFor(block.tiles[face.which], face.uv);
          const shade = block.glow ? 1.0 : face.shade;
          let r = tint[0] * shade * flicker;
          let g = tint[1] * shade * flicker;
          let b = tint[2] * shade * flicker;
          if (id === EMBER) {
            r = Math.min(1.35, r * 1.35);
            g = Math.min(1.2, g * 1.1);
            b = Math.min(1.0, b * 0.75);
          }
          const base = pos.length / 3;
          for (let c = 0; c < 4; c += 1) {
            pos.push(x + face.corners[c][0], y + face.corners[c][1], z + face.corners[c][2]);
            uv.push(faceUv[c][0], faceUv[c][1]);
            col.push(r, g, b);
          }
          idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
    }
  }

  return {
    solid: geometryFrom(pos, uv, col, idx),
    water: geometryFrom(wpos, wuv, wcol, widx),
  };
}

export function chunkCount() {
  return Math.ceil(WORLD.width / CHUNK) * Math.ceil(WORLD.depth / CHUNK);
}
