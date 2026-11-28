// Wren, the fellow builder: a blocky character who lives on the island beside you. Wren wanders,
// mines the ground with the same sparks and thuds you get, stacks little walls and steps out of
// stone and timber, and now and then chips a sky-crystal loose and tosses it your way. Come close
// and Wren stops, turns to face you and offers a hint. Same rules, same events: main.js turns
// Wren's edits into rebuilt chunks, sound and particles just like the player's.
import * as THREE from '../vendor/three.module.min.js';
import { CRYSTAL_GOAL, DIRT, GRASS, ISLAND, STONE, SAND, WOOD } from './config.js';

const HINT = 'Flip gravity with G to reach the sky crystals!';
const HOME_OFFSET = { x: 5.5, z: -5.5 };
const BUILDS = [STONE, WOOD, STONE, DIRT];

const material = new Map();
function paint(hex) {
  if (!material.has(hex)) material.set(hex, new THREE.MeshLambertMaterial({ color: hex }));
  return material.get(hex);
}

function part(parent, sx, sy, sz, color, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), paint(color));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/** Build Wren from boxes, facing +Z, and keep the limbs for the walk and mine cycles. */
function buildWren() {
  const group = new THREE.Group();
  const rig = new THREE.Group();
  group.add(rig);

  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftLeg.position.set(-0.16, 0.72, 0);
  rightLeg.position.set(0.16, 0.72, 0);
  part(leftLeg, 0.22, 0.72, 0.26, '#3c405c', 0, -0.36, 0);
  part(rightLeg, 0.22, 0.72, 0.26, '#3c405c', 0, -0.36, 0);
  part(leftLeg, 0.24, 0.12, 0.32, '#262833', 0, -0.68, 0.03);
  part(rightLeg, 0.24, 0.12, 0.32, '#262833', 0, -0.68, 0.03);
  rig.add(leftLeg, rightLeg);

  part(rig, 0.62, 0.7, 0.36, '#3f8f8a', 0, 1.08, 0);
  part(rig, 0.66, 0.12, 0.4, '#a5703f', 0, 0.76, 0);
  part(rig, 0.18, 0.26, 0.12, '#a5703f', 0.34, 0.92, -0.1);
  part(rig, 0.5, 0.5, 0.5, '#d9a06b', 0, 1.68, 0);
  part(rig, 0.54, 0.14, 0.54, '#4a3a2e', 0, 1.9, 0);
  part(rig, 0.54, 0.2, 0.14, '#4a3a2e', 0, 1.82, -0.24);
  part(rig, 0.1, 0.1, 0.05, '#23262e', -0.12, 1.74, 0.26);
  part(rig, 0.1, 0.1, 0.05, '#23262e', 0.12, 1.74, 0.26);
  part(rig, 0.08, 0.06, 0.05, '#c98d5d', 0, 1.6, 0.26);

  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  leftArm.position.set(-0.4, 1.34, 0);
  rightArm.position.set(0.4, 1.34, 0);
  part(leftArm, 0.18, 0.62, 0.22, '#3f8f8a', 0, -0.28, 0);
  part(leftArm, 0.16, 0.16, 0.2, '#d9a06b', 0, -0.6, 0);
  part(rightArm, 0.18, 0.62, 0.22, '#3f8f8a', 0, -0.28, 0);
  part(rightArm, 0.16, 0.16, 0.2, '#d9a06b', 0, -0.6, 0);

  const pick = new THREE.Group();
  pick.position.set(0, -0.62, 0.08);
  pick.rotation.x = -0.5;
  part(pick, 0.06, 0.8, 0.06, '#8a5c38', 0, 0.16, 0);
  part(pick, 0.42, 0.1, 0.1, '#9aa3b0', 0, 0.52, 0);
  part(pick, 0.1, 0.16, 0.12, '#7d8694', 0.16, 0.46, 0);
  part(pick, 0.1, 0.16, 0.12, '#7d8694', -0.16, 0.46, 0);
  rightArm.add(pick);
  rig.add(leftArm, rightArm);

  return { group, rig, leftLeg, rightLeg, leftArm, rightArm };
}

function makeBubble() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, 512, 192);
  const draw = () => {
    g.clearRect(0, 0, 512, 192);
    g.fillStyle = 'rgba(20, 18, 30, 0.92)';
    g.strokeStyle = 'rgba(142, 244, 255, 0.9)';
    g.lineWidth = 4;
    const x = 18;
    const y = 12;
    const w = 476;
    const h = 150;
    const r = 22;
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + 150, y + h);
    g.lineTo(x + 118, y + h + 18);
    g.lineTo(x + 116, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#8ef4ff';
    g.font = 'bold 26px system-ui, -apple-system, "Segoe UI", sans-serif';
    g.fillText('WREN', 44, 58);
    g.fillStyle = '#fff4df';
    g.font = '600 30px system-ui, -apple-system, "Segoe UI", sans-serif';
    g.fillText('Flip gravity with G', 44, 98);
    g.fillText('to reach the sky crystals!', 44, 136);
  };
  draw();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(3.4, 1.28, 1);
  return sprite;
}

export function createNpc(scene, game) {
  const world = game.world;
  const { group, rig, leftLeg, rightLeg, leftArm, rightArm } = buildWren();
  const bubble = makeBubble();
  bubble.position.set(0, 2.6, 0);
  bubble.visible = false;
  group.add(bubble);
  scene.add(group);

  const npc = {
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    speed: 0,
    walk: 0,
    mode: 'wander',
    timer: 1.5,
    home: { x: ISLAND.centerX + HOME_OFFSET.x, z: ISLAND.centerZ + HOME_OFFSET.z },
    target: null,
    buildQueue: [],
    mineCell: null,
    swing: 0,
    crystalCooldown: 22,
    crystalsFound: 0,
    greet: false,
    bubbleTimer: 0,
  };

  function surfaceY(x, z) {
    return world.surfaceHeight(x, z);
  }

  function reset() {
    npc.home = {
      x: Math.round(world.state.spawn.x + HOME_OFFSET.x),
      z: Math.round(world.state.spawn.z + HOME_OFFSET.z),
    };
    npc.x = npc.home.x + 0.5;
    npc.z = npc.home.z + 0.5;
    npc.y = surfaceY(npc.x, npc.z);
    npc.heading = Math.PI;
    npc.speed = 0;
    npc.mode = 'wander';
    npc.timer = 1.2;
    npc.target = null;
    npc.buildQueue = [];
    npc.mineCell = null;
    npc.swing = 0;
    npc.crystalCooldown = 18;
    npc.crystalsFound = 0;
    npc.greet = false;
    npc.bubbleTimer = 0;
    group.position.set(npc.x, npc.y, npc.z);
    group.rotation.set(0, npc.heading, 0);
    bubble.visible = false;
  }

  /** A random walk target on the island, a short stroll from Wren's home. */
  function pickWanderTarget() {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 3 + Math.random() * 10;
      const x = npc.home.x + Math.cos(angle) * distance;
      const z = npc.home.z + Math.sin(angle) * distance;
      if (Math.hypot(x - ISLAND.centerX, z - ISLAND.centerZ) > ISLAND.radius - 6) continue;
      if (Math.hypot(x - game.world.state.dais.x, z - game.world.state.dais.z) < 4) continue;
      npc.target = { x, z };
      return;
    }
    npc.target = { x: npc.home.x - 3, z: npc.home.z + 2 };
  }

  /** Pick a natural surface block near Wren to take apart. */
  function chooseMineCell() {
    const angle = npc.heading + (Math.random() - 0.5) * 1.4;
    for (let step = 2; step <= 4; step += 1) {
      const x = Math.floor(npc.x + Math.sin(angle) * step);
      const z = Math.floor(npc.z + Math.cos(angle) * step);
      if (Math.hypot(x - game.world.state.dais.x, z - game.world.state.dais.z) < 6) continue;
      const top = world.topSolid(x, z);
      if (top < 0) continue;
      const id = world.get(x, top, z);
      if (![GRASS, DIRT, STONE, SAND, WOOD].includes(id)) continue;
      return { x, y: top, z };
    }
    return null;
  }

  /** Queue a two-block-wide, up-to-three-high wall a couple of steps ahead. */
  function planWall() {
    npc.buildQueue = [];
    const angle = npc.heading;
    const cellX = Math.floor(npc.x + Math.sin(angle) * 2.4);
    const cellZ = Math.floor(npc.z + Math.cos(angle) * 2.4);
    const sideX = Math.round(Math.cos(angle));
    const sideZ = Math.round(-Math.sin(angle));
    const base = world.surfaceHeight(cellX, cellZ);
    if (Math.hypot(cellX - game.world.state.dais.x, cellZ - game.world.state.dais.z) < 4) return;
    const height = 2 + Math.floor(Math.random() * 2);
    for (let row = 0; row < height; row += 1) {
      for (let side = 0; side < 2; side += 1) {
        const x = cellX + sideX * side;
        const z = cellZ + sideZ * side;
        if (world.get(x, base + row, z) !== 0) continue;
        if (world.surfaceHeight(x, z) > base + row) continue;
        npc.buildQueue.push({ x, y: base + row, z, id: BUILDS[(row + side) % BUILDS.length] });
      }
    }
  }

  /** Find a ground crystal Wren could walk to; the ceiling ones stay out of reach. */
  function chooseCrystal() {
    if (npc.crystalCooldown > 0 || game.run.crystals >= CRYSTAL_GOAL) return null;
    const options = world.state.crystals.filter((c) => c.alive && c.island === 'ground');
    if (options.length === 0) return null;
    options.sort((a, b) => Math.hypot(a.x - npc.x, a.z - npc.z) - Math.hypot(b.x - npc.x, b.z - npc.z));
    const crystal = options[0];
    if (Math.hypot(crystal.x - npc.x, crystal.z - npc.z) > 22) return null;
    return crystal;
  }

  function startAction() {
    const player = game.player;
    const roll = Math.random();
    if (npc.crystalCooldown <= 0 && roll < 0.16) {
      const crystal = chooseCrystal();
      if (crystal) {
        npc.mode = 'crystal';
        npc.crystalTarget = crystal;
        npc.target = { x: crystal.x + 0.5, z: crystal.z + 0.5 };
        npc.timer = 16;
        return;
      }
    }
    if (roll < 0.36) {
      const cell = chooseMineCell();
      if (cell) {
        npc.mode = 'mine';
        npc.mineCell = cell;
        npc.target = null;
        npc.timer = 3;
        return;
      }
    }
    if (roll < 0.72) {
      planWall();
      if (npc.buildQueue.length > 0) {
        npc.mode = 'build';
        npc.target = null;
        npc.timer = 6;
        return;
      }
    }
    if (player && Math.hypot(player.pos.x - npc.x, player.pos.z - npc.z) < 12) {
      const around = Math.random() * Math.PI * 2;
      const reachBoy = 4.8 + Math.random() * 1.4;
      npc.target = { x: player.pos.x + Math.cos(around) * reachBoy, z: player.pos.z + Math.sin(around) * reachBoy };
      const angle = Math.random() * Math.PI * 2;
      if (Math.hypot(npc.target.x - ISLAND.centerX, npc.target.z - ISLAND.centerZ) > ISLAND.radius - 6) {
        npc.target = { x: ISLAND.centerX + Math.cos(angle) * 12, z: ISLAND.centerZ + Math.sin(angle) * 12 };
      }
    } else {
      pickWanderTarget();
    }
    npc.mode = 'wander';
    npc.timer = 4 + Math.random() * 4;
  }

  function facePlayer() {
    const player = game.player;
    npc.heading = Math.atan2(player.pos.x - npc.x, player.pos.z - npc.z);
  }

  function mineNow(cell) {
    npc.swing = 1;
    if (cell.isCrystal) {
      const crystal = world.crystalAt(cell.x, cell.y, cell.z);
      if (crystal) {
        game.npcMine(cell.x, cell.y, cell.z);
        npc.crystalsFound += 1;
        npc.crystalCooldown = 40;
      }
      return;
    }
    game.npcMine(cell.x, cell.y, cell.z);
  }

  function update(dt, elapsed) {
    const player = game.player;
    if (!player) return;
    const distanceToPlayer = Math.hypot(player.pos.x - npc.x, player.pos.z - npc.z);
    const near = distanceToPlayer < 3.0 && Math.abs(player.pos.y - npc.y) < 4;
    npc.greet = near;
    npc.crystalCooldown = Math.max(0, npc.crystalCooldown - dt);
    npc.bubbleTimer = Math.max(0, npc.bubbleTimer - dt);

    if (near) {
      facePlayer();
      npc.speed = 0;
      npc.mode = 'greet';
      leftArm.rotation.z = 0.12;
      leftArm.rotation.x = Math.sin(elapsed * 6) * -0.35 - 1.5;
      rightArm.rotation.x = 0;
      bubble.visible = true;
      bubble.position.y = 2.6 + Math.sin(elapsed * 2) * 0.05;
    } else {
      if (npc.mode === 'greet') {
        npc.mode = 'wander';
        npc.timer = 0.8;
        npc.target = null;
        leftArm.rotation.set(0, 0, 0);
      }
      bubble.visible = false;
      npc.timer -= dt;

      if (npc.mode === 'mine') {
        npc.speed = 0;
        if (npc.mineCell) {
          npc.heading = Math.atan2(npc.mineCell.x + 0.5 - npc.x, npc.mineCell.z + 0.5 - npc.z);
          npc.swing += dt * 5.5;
          if (npc.swing >= 2.4) {
            npc.swing = 0;
            mineNow(npc.mineCell);
            npc.mineCell = null;
            npc.mode = 'wander';
            npc.timer = 1.6;
            npc.target = null;
          }
        }
      } else if (npc.mode === 'build') {
        npc.speed = 0;
        const cell = npc.buildQueue[0];
        if (cell) {
          npc.heading = Math.atan2(cell.x + 0.5 - npc.x, cell.z + 0.5 - npc.z);
          npc.swing += dt * 5.5;
          if (npc.swing >= 2.0) {
            npc.swing = 0;
            const tooCloseToPlayer = Math.hypot(cell.x + 0.5 - player.pos.x, cell.z + 0.5 - player.pos.z) < 1.4;
            if (!tooCloseToPlayer) game.npcPlace(cell.x, cell.y, cell.z, cell.id);
            npc.buildQueue.shift();
          }
        } else {
          npc.mode = 'wander';
          npc.timer = 1.5;
        }
      } else if (npc.mode === 'crystal' && npc.crystalTarget) {
        const crystal = npc.crystalTarget;
        const reach = Math.hypot(crystal.x + 0.5 - npc.x, crystal.z + 0.5 - npc.z);
        npc.target = { x: crystal.x + 0.5, z: crystal.z + 0.5 };
        if (reach < 2.6) {
          npc.speed = 0;
          npc.heading = Math.atan2(crystal.x + 0.5 - npc.x, crystal.z + 0.5 - npc.z);
          npc.swing += dt * 5.5;
          if (npc.swing >= 2.2) {
            npc.swing = 0;
            const cell = { x: crystal.x, y: crystal.y, z: crystal.z, isCrystal: true };
            mineNow(cell);
            npc.crystalTarget = null;
            npc.mode = 'wander';
            npc.timer = 2.4;
            npc.target = null;
          }
        } else if (npc.timer <= 0 || !crystal.alive) {
          npc.crystalTarget = null;
          npc.mode = 'wander';
          npc.timer = 1.5;
          npc.target = null;
        }
      } else {
        // wander toward the current target, or choose one
        if (!npc.target || Math.hypot(npc.target.x - npc.x, npc.target.z - npc.z) < 0.8 || npc.timer <= 0) {
          npc.target = null;
          startAction();
        }
        if (npc.target) {
          const dx = npc.target.x - npc.x;
          const dz = npc.target.z - npc.z;
          const distance = Math.hypot(dx, dz);
          if (distance > 0.4) {
            npc.heading = Math.atan2(dx, dz);
            npc.speed = 2.1;
            npc.x += (dx / distance) * npc.speed * dt;
            npc.z += (dz / distance) * npc.speed * dt;
          } else {
            npc.speed = 0;
            npc.target = null;
            npc.timer = Math.min(npc.timer, 1.2);
          }
        } else {
          npc.speed = 0;
        }
      }
    }

    // Stay on the island shelf, never in a pond.
    const turned = surfaceY(npc.x, npc.z);
    const pond = world.state.ponds.find((p) => Math.hypot(p.x - npc.x, p.z - npc.z) < p.radius + 0.4);
    if (pond || Math.hypot(npc.x - ISLAND.centerX, npc.z - ISLAND.centerZ) > ISLAND.radius - 2) {
      npc.heading += Math.PI * 0.5;
      npc.x -= Math.sin(npc.heading) * 0.08;
      npc.z -= Math.cos(npc.heading) * 0.08;
    }
    npc.y += (Math.max(turned, 0) - npc.y) * Math.min(1, dt * 12);

    // Animate: olive-swinging walk, mining arm, idle sway.
    npc.walk += npc.speed * dt * 3.2;
    const stride = npc.speed > 0.1 ? Math.sin(npc.walk) * 0.55 : 0;
    leftLeg.rotation.x = stride;
    rightLeg.rotation.x = -stride;
    if (npc.mode === 'mine' || npc.mode === 'build' || npc.mode === 'crystal' || npc.swing > 0) {
      const swing = Math.sin(Math.min(npc.swing, 2.4) * 3.2) * 1.0;
      rightArm.rotation.x = -1.25 + swing;
      leftArm.rotation.x = -0.2 - swing * 0.2;
    } else {
      rightArm.rotation.x = -stride * 0.7;
      if (!near) leftArm.rotation.x = stride * 0.7;
      leftArm.rotation.z = 0;
    }

    group.position.set(npc.x, npc.y, npc.z);
    const turn = Math.atan2(Math.sin(npc.heading - group.rotation.y), Math.cos(npc.heading - group.rotation.y));
    group.rotation.y += turn * Math.min(1, dt * 9);
    bubble.visible = near;
  }

  /** Put Wren somewhere for a staged screenshot, optionally showing the hint. */
  function placeAt(x, z, heading, showHint) {
    npc.x = x;
    npc.z = z;
    npc.y = surfaceY(x, z);
    npc.heading = heading;
    npc.target = null;
    npc.speed = 0;
    group.position.set(x, npc.y, z);
    group.rotation.y = heading;
    bubble.visible = !!showHint;
  }

  reset();

  return {
    group,
    bubble,
    reset,
    update,
    placeAt,
    get x() { return npc.x; },
    get z() { return npc.z; },
    npc,
  };
}
