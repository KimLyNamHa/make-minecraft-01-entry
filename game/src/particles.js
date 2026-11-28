// Break, place, crystal and flip sparkles: a small pool of instanced cubes, each with its own
// velocity and lifespan. One draw call, no textures, and gravity follows whichever way it points.
import * as THREE from '../vendor/three.module.min.js';
import { BLOCKS } from './config.js';

const MAX = 260;

export function createParticles(scene) {
  const geometry = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  const material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95 });
  const mesh = new THREE.InstancedMesh(geometry, material, MAX);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const bits = [];
  for (let i = 0; i < MAX; i += 1) {
    bits.push({ life: 0, maxLife: 1, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, size: 1, spin: 0 });
    dummy.position.set(0, -999, 0);
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.set('#ffffff'));
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;

  let cursor = 0;

  /** Throw a handful of coloured chips out of a block face. `hex` is the block's debris colour. */
  function burst(x, y, z, hex, count = 14, power = 3.2, lift = 0.6) {
    color.set(hex);
    for (let i = 0; i < count; i += 1) {
      const index = cursor;
      const bit = bits[index];
      cursor = (cursor + 1) % MAX;
      const angle = Math.random() * Math.PI * 2;
      const speed = power * (0.35 + Math.random() * 0.9);
      bit.x = x + 0.5 + (Math.random() - 0.5) * 0.6;
      bit.y = y + 0.5 + (Math.random() - 0.5) * 0.6;
      bit.z = z + 0.5 + (Math.random() - 0.5) * 0.6;
      bit.vx = Math.cos(angle) * speed;
      bit.vz = Math.sin(angle) * speed;
      bit.vy = lift + Math.random() * power * 0.7;
      bit.life = 0.55 + Math.random() * 0.5;
      bit.maxLife = bit.life;
      bit.size = 0.55 + Math.random() * 1.1;
      bit.spin = (Math.random() - 0.5) * 9;
      mesh.setColorAt(index, color.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.14));
    }
    mesh.instanceColor.needsUpdate = true;
  }

  function burstBlock(x, y, z, id, count = 14) {
    burst(x, y, z, BLOCKS[id]?.debris ?? '#cccccc', count, 3.0, 0.4);
  }

  function update(dt, gravityDir) {
    let changed = false;
    for (let i = 0; i < MAX; i += 1) {
      const bit = bits[i];
      if (bit.life <= 0) continue;
      bit.life -= dt;
      bit.vy += gravityDir * 22 * dt;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      bit.z += bit.vz * dt;
      dummy.position.set(bit.x, bit.y, bit.z);
      const fade = Math.max(0, bit.life / bit.maxLife);
      dummy.rotation.set(bit.spin * (1 - fade), bit.spin * fade, 0);
      dummy.scale.setScalar(fade > 0 ? bit.size * (0.4 + fade * 0.6) : 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      changed = true;
    }
    if (changed) mesh.instanceMatrix.needsUpdate = true;
  }

  function clear() {
    for (let i = 0; i < MAX; i += 1) {
      bits[i].life = 0;
      dummy.position.set(0, -999, 0);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  return { burst, burstBlock, update, clear };
}
