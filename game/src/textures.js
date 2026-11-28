// All of Flipstone's art is drawn here, at load, into one 64x64 pixel atlas: sixteen 16px
// tiles of chunky, hand-speckled block faces. Nothing is fetched; the atlas is a canvas.
import * as THREE from '../vendor/three.module.min.js';
import { TILE } from './config.js';

export const ATLAS_COLS = 4;
export const ATLAS_ROWS = 4;
export const TILE_PX = 16;

const rand = seeded(0x5eed);

function seeded(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where tile `index` sits in the atlas, in pixels. */
export function tileRect(index) {
  return { x: (index % ATLAS_COLS) * TILE_PX, y: Math.floor(index / ATLAS_COLS) * TILE_PX, size: TILE_PX };
}

function paintTile(g, index, base, colors, amount = 22) {
  const { x, y } = tileRect(index);
  g.fillStyle = base;
  g.fillRect(x, y, TILE_PX, TILE_PX);
  for (let i = 0; i < amount; i += 1) {
    g.fillStyle = colors[Math.floor(rand() * colors.length)];
    g.fillRect(x + Math.floor(rand() * TILE_PX), y + Math.floor(rand() * TILE_PX), 1, 1);
  }
}

function paintGrassTop(g) {
  paintTile(g, TILE.grassTop, '#5fa94f', ['#71bd5c', '#4c9342', '#3f8438', '#7fc768'], 46);
  // a few blades reading as small upward dashes
  for (let i = 0; i < 5; i += 1) {
    g.fillStyle = '#78c25f';
    g.fillRect(2 + Math.floor(rand() * 12), 2 + Math.floor(rand() * 11), 1, 2);
  }
}

function paintGrassSide(g) {
  paintTile(g, TILE.grassSide, '#8a5a3a', ['#7a4c30', '#9c6a46', '#6f452c'], 28);
  const { x, y } = tileRect(TILE.grassSide);
  for (let px = 0; px < TILE_PX; px += 1) {
    const depth = 3 + Math.floor(rand() * 3);
    g.fillStyle = px % 3 === 0 ? '#4c9342' : '#5fa94f';
    g.fillRect(x + px, y, 1, depth);
    g.fillStyle = '#3f8438';
    g.fillRect(x + px, y + depth, 1, 1);
  }
}

function paintDirt(g) {
  paintTile(g, TILE.dirt, '#8a5a3a', ['#7a4c30', '#9c6a46', '#6f452c', '#a3714b'], 34);
}

function paintStone(g) {
  paintTile(g, TILE.stone, '#7b7f8b', ['#6b6f7b', '#8c909c', '#5f636e', '#9498a4'], 40);
  const { x, y } = tileRect(TILE.stone);
  g.fillStyle = '#686c78';
  g.fillRect(x + 3, y + 10, 6, 1);
  g.fillRect(x + 9, y + 5, 4, 1);
  g.fillRect(x + 1, y + 6, 2, 1);
  g.fillStyle = '#9296a2';
  g.fillRect(x + 5, y + 2, 1, 4);
}

function paintSand(g) {
  paintTile(g, TILE.sand, '#dec67e', ['#cdb36b', '#ecd898', '#d6bd74'], 44);
}

function paintWoodSide(g) {
  paintTile(g, TILE.woodSide, '#8f6238', ['#a2734a', '#7d542f'], 18);
  const { x, y } = tileRect(TILE.woodSide);
  for (const px of [2, 5, 9, 13]) {
    g.fillStyle = '#6f4a29';
    g.fillRect(x + px, y, 1, TILE_PX);
  }
  g.fillStyle = '#b98a5c';
  g.fillRect(x + 7, y + 4, 1, 6);
}

function paintWoodTop(g) {
  paintTile(g, TILE.woodTop, '#b08150', ['#a2734a', '#bd9059'], 16);
  const { x, y } = tileRect(TILE.woodTop);
  g.strokeStyle = '#7a5230';
  g.lineWidth = 1;
  g.beginPath();
  g.arc(x + 8, y + 8, 5.5, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(x + 8, y + 8, 2.5, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#6b4728';
  g.fillRect(x + 7, y + 7, 2, 2);
}

function paintLeaves(g) {
  paintTile(g, TILE.leaves, '#3d8b45', ['#2f7038', '#55a85a', '#276a32', '#62b264'], 62);
  const { x, y } = tileRect(TILE.leaves);
  for (let i = 0; i < 4; i += 1) {
    g.fillStyle = '#1f5527';
    g.fillRect(x + Math.floor(rand() * 14), y + Math.floor(rand() * 14), 2, 2);
  }
}

function paintCrystal(g) {
  paintTile(g, TILE.crystal, '#173f57', ['#215a70', '#2f7d92', '#113344'], 30);
  const { x, y } = tileRect(TILE.crystal);
  g.fillStyle = '#3fd6ec';
  g.beginPath();
  g.moveTo(x + 8, y + 1);
  g.lineTo(x + 14, y + 8);
  g.lineTo(x + 8, y + 15);
  g.lineTo(x + 2, y + 8);
  g.closePath();
  g.fill();
  g.fillStyle = '#9ff8ff';
  g.beginPath();
  g.moveTo(x + 8, y + 3);
  g.lineTo(x + 11, y + 8);
  g.lineTo(x + 8, y + 12);
  g.closePath();
  g.fill();
  g.fillStyle = '#ffffff';
  g.fillRect(x + 7, y + 4, 1, 3);
}

function paintWater(g) {
  paintTile(g, TILE.water, '#3f7ec9', ['#4f8fd8', '#326cb5', '#5b9ae0'], 26);
  const { x, y } = tileRect(TILE.water);
  g.fillStyle = '#7fb8ee';
  for (let i = 0; i < 3; i += 1) {
    const wy = y + 4 + i * 4;
    g.fillRect(x + 2, wy, 5 + i, 1);
    g.fillRect(x + 10, wy + 2, 4, 1);
  }
}

function paintSlate(g) {
  paintTile(g, TILE.slate, '#413d5c', ['#4d4a6a', '#37334d', '#5a557c'], 34);
  const { x, y } = tileRect(TILE.slate);
  g.fillStyle = '#7a74a8';
  g.fillRect(x + 3, y + 7, 4, 1);
  g.fillRect(x + 9, y + 7, 4, 1);
  g.fillRect(x + 7, y + 3, 1, 9);
  g.fillStyle = '#8f88bd';
  g.fillRect(x + 7, y + 6, 1, 1);
}

function paintEmber(g) {
  paintTile(g, TILE.ember, '#b8642a', ['#d07b32', '#9c4f21', '#e08f3c'], 26);
  const { x, y } = tileRect(TILE.ember);
  g.fillStyle = '#ffd27a';
  g.fillRect(x + 5, y + 5, 6, 6);
  g.fillStyle = '#fff3c4';
  g.fillRect(x + 7, y + 7, 2, 2);
  g.fillStyle = '#ffb347';
  g.fillRect(x + 2, y + 2, 1, 1);
  g.fillRect(x + 13, y + 11, 1, 1);
}

/** Build the atlas canvas and its three.js texture (pixel-sharp, no mipmaps). */
export function createAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * TILE_PX;
  canvas.height = ATLAS_ROWS * TILE_PX;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;

  paintGrassTop(g);
  paintGrassSide(g);
  paintDirt(g);
  paintStone(g);
  paintSand(g);
  paintWoodSide(g);
  paintWoodTop(g);
  paintLeaves(g);
  paintCrystal(g);
  paintWater(g);
  paintSlate(g);
  paintEmber(g);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  // The mesher's UVs start at the atlas canvas's top row, so do not flip the image.
  texture.flipY = false;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;

  return { canvas, texture };
}
