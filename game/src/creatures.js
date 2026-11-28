// Flipstone's wildlife, all built from a handful of shared boxes: mossbacks (blocky grazers that
// wander the ground island and bolt when you come near), birds that circle above, butterflies
// that flutter around the trees, and fish that loop through the ponds. Each creature is a small
// group of lit boxes with a cheap state machine; nothing is simulated that the camera cannot see.
import * as THREE from '../vendor/three.module.min.js';
import { ISLAND, WATER } from './config.js';
import { createRandom } from './random.js';

const materials = new Map();
function paint(hex) {
  if (!materials.has(hex)) materials.set(hex, new THREE.MeshLambertMaterial({ color: hex }));
  return materials.get(hex);
}

const boxGeometry = new Map();
function box(material, sx, sy, sz, x = 0, y = 0, z = 0) {
  const key = `${sx}x${sy}x${sz}`;
  if (!boxGeometry.has(key)) boxGeometry.set(key, new THREE.BoxGeometry(sx, sy, sz));
  const mesh = new THREE.Mesh(boxGeometry.get(key), paint(material));
  mesh.position.set(x, y, z);
  return mesh;
}

/** A four-legged mossback, facing +Z. Returns its legs for the walk cycle. */
function buildMossback() {
  const group = new THREE.Group();
  const hide = '#e7dcc4';
  const moss = '#7fa86b';
  const dark = '#4b4138';
  group.add(box(hide, 1.1, 0.66, 1.6, 0, 0.86, 0));
  group.add(box(moss, 0.74, 0.1, 1.0, 0, 1.21, 0.08));
  group.add(box(hide, 0.52, 0.52, 0.5, 0, 1.02, 0.92));
  group.add(box('#c9a98e', 0.34, 0.24, 0.16, 0, 0.92, 1.2));
  group.add(box(hide, 0.12, 0.2, 0.12, -0.2, 1.32, 0.86));
  group.add(box(hide, 0.12, 0.2, 0.12, 0.2, 1.32, 0.86));
  group.add(box('#2a2320', 0.09, 0.09, 0.06, -0.17, 1.06, 1.17));
  group.add(box('#2a2320', 0.09, 0.09, 0.06, 0.17, 1.06, 1.17));
  group.add(box(moss, 0.5, 0.08, 0.22, 0, 1.16, -0.72));
  const legs = [];
  for (const [lx, lz] of [[-0.34, 0.52], [0.34, 0.52], [-0.34, -0.52], [0.34, -0.52]]) {
    const leg = box(dark, 0.22, 0.62, 0.24, lx, 0.34, lz);
    group.add(leg);
    legs.push(leg);
  }
  return { group, legs };
}

/** A bird that never lands, facing +Z. Wings hinge at the body. */
function buildBird() {
  const group = new THREE.Group();
  group.add(box('#4f729f', 0.32, 0.3, 0.62, 0, 0, 0));
  group.add(box('#6288b6', 0.24, 0.22, 0.22, 0, 0.06, 0.4));
  group.add(box('#e7a254', 0.09, 0.08, 0.16, 0, 0.03, 0.55));
  group.add(box('#3d5c82', 0.16, 0.06, 0.24, 0, 0.02, -0.38));
  const wings = [];
  for (const side of [-1, 1]) {
    const wing = box('#7ba0cc', 0.78, 0.06, 0.32, side * 0.5, 0.08, -0.02);
    group.add(wing);
    wings.push({ mesh: wing, side });
  }
  return { group, wings };
}

/** A butterfly, two hinged wings on either side of a tiny body. */
function buildButterfly(color) {
  const group = new THREE.Group();
  group.add(box('#3b2f2a', 0.07, 0.07, 0.26, 0, 0, 0));
  const wings = [];
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(side * 0.04, 0.02, 0);
    hinge.add(box(color, 0.34, 0.03, 0.24, side * 0.18, 0, 0.02));
    hinge.add(box(color, 0.22, 0.03, 0.16, side * 0.12, 0.01, -0.15));
    group.add(hinge);
    wings.push({ hinge, side });
  }
  return { group, wings };
}

/** A small fish, facing +Z. */
function buildFish(color) {
  const group = new THREE.Group();
  group.add(box(color, 0.2, 0.28, 0.52, 0, 0, 0));
  group.add(box(color, 0.05, 0.22, 0.22, 0, 0, -0.34));
  group.add(box('#2b2b33', 0.05, 0.05, 0.03, -0.08, 0.06, 0.24));
  group.add(box('#2b2b33', 0.05, 0.05, 0.03, 0.08, 0.06, 0.24));
  return { group, tail: group.children[1] };
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createCreatures(scene, world) {
  const random = createRandom(0xf1c5);
  const animals = [];
  const birds = [];
  const butterflies = [];
  const fish = [];
  const root = new THREE.Group();
  scene.add(root);

  function addAnimal(x, z) {
    const { group, legs } = buildMossback();
    group.position.set(x, world.surfaceHeight(x, z), z);
    root.add(group);
    animals.push({
      group, legs, x, z, angle: random() * Math.PI * 2, speed: 0, target: 0, timer: 0, bob: random() * 10, baseY: world.surfaceHeight(x, z),
    });
  }

  function addBird() {
    const { group, wings } = buildBird();
    const radius = 11 + random() * 11;
    root.add(group);
    birds.push({
      group, wings, radius, height: 37 + random() * 8, angle: random() * Math.PI * 2,
      speed: 0.14 + random() * 0.12, phase: random() * 10,
    });
  }

  function addButterfly(tree) {
    const palette = ['#ffb35c', '#f6df7c', '#e68ecb', '#8bd5e8', '#f09a7c'];
    const { group, wings } = buildButterfly(palette[Math.floor(random() * palette.length)]);
    const radius = 1.2 + random() * 1.8;
    root.add(group);
    butterflies.push({
      group, wings, tree, radius, angle: random() * Math.PI * 2,
      speed: 0.5 + random() * 0.7, height: tree.height + 1.6 + random() * 2.4, phase: random() * 10,
    });
  }

  function addFish(pond) {
    const palette = ['#f0a04a', '#7ad0d8', '#e8c66a'];
    const { group, tail } = buildFish(palette[Math.floor(random() * palette.length)]);
    const radius = 0.8 + random() * 1.8;
    root.add(group);
    fish.push({
      group, tail, pond, radius, angle: random() * Math.PI * 2,
      speed: 0.35 + random() * 0.5, phase: random() * 10,
    });
  }

  function reset() {
    for (const item of [...animals, ...birds, ...butterflies, ...fish]) root.remove(item.group);
    animals.length = 0;
    birds.length = 0;
    butterflies.length = 0;
    fish.length = 0;

    for (let i = 0; i < 4; i += 1) {
      const angle = random() * Math.PI * 2;
      const dist = 9 + random() * 13;
      const x = ISLAND.centerX + Math.cos(angle) * dist;
      const z = ISLAND.centerZ + Math.sin(angle) * dist;
      if (Math.hypot(x - world.state.spawn.x, z - world.state.spawn.z) < 7) continue;
      if (Math.hypot(x - ISLAND.centerX, z - ISLAND.centerZ) > ISLAND.radius - 3) continue;
      addAnimal(x, z);
    }
    for (let i = 0; i < 5; i += 1) addBird();
    const trees = world.state.trees;
    for (let i = 0; i < Math.min(7, trees.length); i += 1) addButterfly(trees[i]);
    for (const pond of world.state.ponds) for (let i = 0; i < 2; i += 1) addFish(pond);
  }

  function surfaceBlocked(x, z) {
    const h = world.surfaceHeight(x, z);
    return world.get(Math.floor(x), h, Math.floor(z)) === WATER;
  }

  function update(dt, elapsed, player) {
    for (const animal of animals) {
      const dx = player.pos.x - animal.x;
      const dz = player.pos.z - animal.z;
      const distance = Math.hypot(dx, dz);
      const fleeing = distance < 6 && Math.abs(player.pos.y - animal.baseY) < 5;
      if (fleeing) {
        animal.angle = Math.atan2(-dx, -dz);
        animal.target = 3.8;
        animal.timer = 1.2;
      } else {
        animal.timer -= dt;
        if (animal.timer <= 0) {
          animal.timer = 2.4 + random() * 4;
          animal.angle = wrapAngle(animal.angle + (random() - 0.5) * 2.4);
          animal.target = random() < 0.35 ? 0 : 0.55 + random() * 0.8;
        }
      }
      animal.speed += (animal.target - animal.speed) * Math.min(1, dt * 8);

      const nextX = animal.x + Math.sin(animal.angle) * animal.speed * dt;
      const nextZ = animal.z + Math.cos(animal.angle) * animal.speed * dt;
      const distanceFromCenter = Math.hypot(nextX - ISLAND.centerX, nextZ - ISLAND.centerZ);
      const nextY = world.surfaceHeight(nextX, nextZ);
      const blocked = distanceFromCenter > ISLAND.radius - 3
        || Math.abs(nextY - animal.baseY) > 1.5
        || surfaceBlocked(nextX, nextZ);
      if (blocked) {
        animal.angle = wrapAngle(animal.angle + Math.PI * (0.6 + random() * 0.8));
        animal.target = 0.3 + random() * 0.6;
        animal.timer = 0.5;
      } else {
        animal.x = nextX;
        animal.z = nextZ;
        animal.baseY = nextY;
      }
      animal.group.position.x = animal.x;
      animal.group.position.z = animal.z;
      const bob = animal.speed > 0.1 ? Math.abs(Math.sin(elapsed * 9 + animal.bob)) * 0.03 : 0;
      animal.group.position.y = animal.baseY + bob;
      const targetYaw = animal.angle + (fleeing ? Math.PI : 0);
      animal.group.rotation.y = wrapAngle(animal.group.rotation.y + wrapAngle(targetYaw - animal.group.rotation.y) * Math.min(1, dt * 7));
      const stride = animal.speed > 0.1 ? Math.sin(elapsed * (6 + animal.speed * 3) + animal.bob) : 0;
      animal.legs[0].rotation.x = stride * 0.5;
      animal.legs[1].rotation.x = stride * 0.5;
      animal.legs[2].rotation.x = -stride * 0.5;
      animal.legs[3].rotation.x = -stride * 0.5;
    }

    for (const bird of birds) {
      bird.angle += bird.speed * dt;
      const x = ISLAND.centerX + Math.cos(bird.angle) * bird.radius;
      const z = ISLAND.centerZ + Math.sin(bird.angle) * bird.radius;
      bird.group.position.set(x, bird.height + Math.sin(elapsed * 0.8 + bird.phase) * 0.8, z);
      const tangentX = -Math.sin(bird.angle);
      const tangentZ = Math.cos(bird.angle);
      bird.group.rotation.y = Math.atan2(tangentX, tangentZ);
      bird.group.rotation.z = Math.sin(elapsed * 0.6 + bird.phase) * 0.12;
      const flap = Math.sin(elapsed * 12 + bird.phase) * 0.6;
      for (const wing of bird.wings) wing.mesh.rotation.z = wing.side * flap;
    }

    for (const butterfly of butterflies) {
      butterfly.angle += butterfly.speed * dt;
      const tree = butterfly.tree;
      const x = tree.x + Math.cos(butterfly.angle) * butterfly.radius;
      const z = tree.z + Math.sin(butterfly.angle) * butterfly.radius;
      const y = tree.top + butterfly.height + Math.sin(elapsed * 1.7 + butterfly.phase) * 0.45;
      butterfly.group.position.set(x, y, z);
      butterfly.group.rotation.y = Math.atan2(-Math.sin(butterfly.angle), Math.cos(butterfly.angle));
      const flap = 0.35 + Math.abs(Math.sin(elapsed * 16 + butterfly.phase)) * 0.85;
      for (const wing of butterfly.wings) wing.hinge.rotation.z = wing.side * flap;
    }

    for (const swimmer of fish) {
      swimmer.angle += swimmer.speed * dt;
      const pond = swimmer.pond;
      const x = pond.x + Math.cos(swimmer.angle) * swimmer.radius;
      const z = pond.z + Math.sin(swimmer.angle) * swimmer.radius;
      swimmer.group.position.set(x, pond.level + 0.55 + Math.sin(elapsed * 2 + swimmer.phase) * 0.1, z);
      swimmer.group.rotation.y = Math.atan2(-Math.sin(swimmer.angle), Math.cos(swimmer.angle));
      swimmer.tail.rotation.y = Math.sin(elapsed * 9 + swimmer.phase) * 0.5;
    }
  }

  reset();

  return { reset, update, animals, birds, butterflies, fish };
}
