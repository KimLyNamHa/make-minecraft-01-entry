// Everything the browser sees: the renderer and camera, the gradient sky with its stars and low
// sun, one mesh per 16x16 chunk (rebuilt when a block changes), the crystal halos, the aiming
// outline, the block held in the first-person hand, and the beacon beam. Chunk shading is baked
// into vertex colours in mesher.js, so the block world needs no lights; the creatures and the NPC
// are lit by the hemisphere and sun added here.
import * as THREE from '../vendor/three.module.min.js';
import { BLOCKS, PLAYER, SKY, WORLD } from './config.js';
import { buildChunk, CHUNK } from './mesher.js';
import { createRandom } from './random.js';

const FACE_TILES = ['side', 'side', 'top', 'bottom', 'side', 'side'];
const FACE_SHADE = [0.84, 0.74, 1.0, 0.56, 0.9, 0.78];
const ATLAS = 4;

function glowCanvas(inner, outer) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function atlasUv(tile, u, v) {
  const col = tile % ATLAS;
  const row = Math.floor(tile / ATLAS);
  const inset = 0.002;
  return [
    (col + inset + u * (1 - inset * 2)) / ATLAS,
    (row + inset + v * (1 - inset * 2)) / ATLAS,
  ];
}

/** Give a 1x1x1 box the atlas faces and baked shading of block `id` (for the held block). */
function paintHandBox(geometry, id) {
  const uv = geometry.attributes.uv;
  const faces = FACE_TILES;
  const cornerUv = [[0, 1], [1, 1], [1, 0], [0, 0]];
  for (let f = 0; f < 6; f += 1) {
    const tile = BLOCKS[id].tiles[faces[f]];
    for (let c = 0; c < 4; c += 1) {
      const [u, v] = atlasUv(tile, cornerUv[c][0], cornerUv[c][1]);
      uv.setXY(f * 4 + c, u, v);
    }
  }
  uv.needsUpdate = true;
  const colors = [];
  for (let f = 0; f < 6; f += 1) {
    const shade = FACE_SHADE[f];
    for (let c = 0; c < 4; c += 1) colors.push(shade, shade, shade);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
}

export function createScene(canvas, atlas, world) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x0b0f2b, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(SKY.fog, SKY.fogDensity);

  const camera = new THREE.PerspectiveCamera(74, 1, 0.08, 900);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  scene.add(new THREE.HemisphereLight(0xd6e4ff, 0x3c2d4c, 2.0));
  const sunLight = new THREE.DirectionalLight(0xffd9b2, 2.1);
  sunLight.position.set(-40, 90, -60);
  scene.add(sunLight);
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));

  const blockMaterial = new THREE.MeshBasicMaterial({ map: atlas.texture, vertexColors: true, fog: true });
  const waterMaterial = new THREE.MeshBasicMaterial({
    map: atlas.texture, vertexColors: true, transparent: true, opacity: 0.68, depthWrite: false, fog: true,
  });

  // --- sky -----------------------------------------------------------------
  const sunDir = new THREE.Vector3(-0.52, 0.34, -0.68).normalize();
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uSun: { value: sunDir } },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uSun;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 below = vec3(0.055, 0.065, 0.135);
        vec3 horizon = vec3(0.50, 0.28, 0.27);
        vec3 mid = vec3(0.115, 0.10, 0.245);
        vec3 zenith = vec3(0.030, 0.038, 0.105);
        vec3 col = mix(below, horizon, smoothstep(-0.55, 0.0, h));
        col = mix(col, mid, smoothstep(0.0, 0.33, h));
        col = mix(col, zenith, smoothstep(0.28, 0.92, h));
        float glow = pow(max(dot(d, normalize(uSun)), 0.0), 26.0);
        col += vec3(1.0, 0.55, 0.24) * glow * 0.85;
        float band = sin(d.x * 6.3 + d.z * 4.1 + d.y * 3.7) * 0.5 + 0.5;
        col += vec3(0.055, 0.04, 0.085) * band * smoothstep(0.05, 0.7, h);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(560, 32, 20), skyMaterial);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);

  const starRandom = createRandom(0x51a2);
  const starPositions = [];
  for (let i = 0; i < 1100; i += 1) {
    const angle = starRandom() * Math.PI * 2;
    const y = starRandom() * 2 - 1;
    if (Math.abs(y) < 0.05) continue;
    const r = Math.sqrt(1 - y * y);
    const radius = 470;
    starPositions.push(Math.cos(angle) * r * radius, y * radius, Math.sin(angle) * r * radius);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({
    color: 0xd8e6ff, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0.9, depthWrite: false, fog: false,
  }));
  stars.frustumCulled = false;
  scene.add(stars);

  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowCanvas('rgba(255,244,214,1)', 'rgba(255,168,92,0.55)'),
    color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  sunSprite.position.copy(sunDir).multiplyScalar(460);
  sunSprite.scale.setScalar(90);
  scene.add(sunSprite);

  // --- chunks ---------------------------------------------------------------
  const chunkGroup = new THREE.Group();
  scene.add(chunkGroup);
  const chunks = new Map();
  let currentWorld = world;

  function chunkKey(cx, cz) {
    return `${cx},${cz}`;
  }

  function dropChunk(key) {
    const entry = chunks.get(key);
    if (!entry) return;
    chunkGroup.remove(entry.group);
    entry.solid?.geometry.dispose();
    entry.water?.geometry.dispose();
    chunks.delete(key);
  }

  function rebuildChunk(cx, cz) {
    if (cx < 0 || cz < 0 || cx * CHUNK >= WORLD.width || cz * CHUNK >= WORLD.depth) return;
    const key = chunkKey(cx, cz);
    dropChunk(key);
    const { solid, water } = buildChunk(currentWorld, cx, cz);
    const group = new THREE.Group();
    let solidMesh = null;
    let waterMesh = null;
    if (solid) {
      solidMesh = new THREE.Mesh(solid, blockMaterial);
      solidMesh.matrixAutoUpdate = false;
      group.add(solidMesh);
    }
    if (water) {
      waterMesh = new THREE.Mesh(water, waterMaterial);
      waterMesh.renderOrder = 2;
      waterMesh.matrixAutoUpdate = false;
      group.add(waterMesh);
    }
    chunkGroup.add(group);
    chunks.set(key, { group, solid: solidMesh, water: waterMesh });
  }

  function rebuildWorld(nextWorld) {
    if (nextWorld) currentWorld = nextWorld;
    for (const key of [...chunks.keys()]) dropChunk(key);
    const nx = Math.ceil(WORLD.width / CHUNK);
    const nz = Math.ceil(WORLD.depth / CHUNK);
    for (let cz = 0; cz < nz; cz += 1) for (let cx = 0; cx < nx; cx += 1) rebuildChunk(cx, cz);
  }

  /** Rebuild the chunk holding a cell, plus a neighbour when the cell sits on a chunk seam. */
  function rebuildAround(x, z) {
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    rebuildChunk(cx, cz);
    if (x % CHUNK === 0) rebuildChunk(cx - 1, cz);
    if (x % CHUNK === CHUNK - 1) rebuildChunk(cx + 1, cz);
    if (z % CHUNK === 0) rebuildChunk(cx, cz - 1);
    if (z % CHUNK === CHUNK - 1) rebuildChunk(cx, cz + 1);
    if (x % CHUNK === 0 && z % CHUNK === 0) rebuildChunk(cx - 1, cz - 1);
    if (x % CHUNK === CHUNK - 1 && z % CHUNK === 0) rebuildChunk(cx + 1, cz - 1);
    if (x % CHUNK === 0 && z % CHUNK === CHUNK - 1) rebuildChunk(cx - 1, cz + 1);
    if (x % CHUNK === CHUNK - 1 && z % CHUNK === CHUNK - 1) rebuildChunk(cx + 1, cz + 1);
  }

  // --- aiming outline -------------------------------------------------------
  const highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, fog: false }),
  );
  highlight.visible = false;
  scene.add(highlight);

  // --- crystal halos --------------------------------------------------------
  const haloMaterial = new THREE.SpriteMaterial({
    map: glowCanvas('rgba(220,255,255,0.95)', 'rgba(90,232,255,0.42)'),
    color: 0x9ff4ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const halos = new Map();
  function syncCrystals(crystals) {
    for (const crystal of crystals) {
      const key = `${crystal.x},${crystal.y},${crystal.z}`;
      const halo = halos.get(key);
      if (crystal.alive && !halo) {
        const sprite = new THREE.Sprite(haloMaterial);
        sprite.position.set(crystal.x + 0.5, crystal.y + 0.5, crystal.z + 0.5);
        sprite.scale.setScalar(2.1);
        scene.add(sprite);
        halos.set(key, sprite);
      } else if (!crystal.alive && halo) {
        scene.remove(halo);
        halos.delete(key);
      }
    }
  }

  // --- first-person held block ---------------------------------------------
  const handMaterial = new THREE.MeshBasicMaterial({ map: atlas.texture, vertexColors: true, fog: false });
  const handGeometry = new THREE.BoxGeometry(1, 1, 1);
  paintHandBox(handGeometry, 3);
  const hand = new THREE.Mesh(handGeometry, handMaterial);
  hand.scale.setScalar(0.22);
  hand.position.set(0.33, -0.25, -0.92);
  hand.rotation.set(0.25, -0.62, 0.12);
  hand.visible = false;
  camera.add(hand);
  let swingTime = 0;
  let handId = 3;

  function setHand(id) {
    if (id === handId) return;
    handId = id;
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    paintHandBox(geometry, id);
    hand.geometry.dispose();
    hand.geometry = geometry;
  }

  function swingHand() {
    swingTime = 0.001;
  }

  // --- beacon ---------------------------------------------------------------
  let beacon = null;
  function igniteBeacon(x, y, z) {
    clearBeacon();
    const group = new THREE.Group();
    group.position.set(x + 0.5, y + 0.5, z + 0.5);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 1.1, 90, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x9ff6ff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false,
      }),
    );
    beam.position.y = 45;
    group.add(beam);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.28, 90, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false,
      }),
    );
    core.position.y = 45;
    group.add(core);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowCanvas('rgba(255,255,255,1)', 'rgba(120,240,255,0.5)'),
      color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    glow.scale.setScalar(11);
    group.add(glow);
    scene.add(group);
    beacon = { group, beam, core };
  }

  function clearBeacon() {
    if (!beacon) return;
    scene.remove(beacon.group);
    beacon.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
    beacon = null;
  }

  // --- camera ---------------------------------------------------------------
  function applyPlayerCamera(player) {
    const eye = player.eye();
    camera.position.set(eye.x, eye.y + player.bob, eye.z);
    camera.rotation.set(player.pitch, player.yaw, player.roll);
  }

  function lookFrom(position, target) {
    camera.position.set(position[0], position[1], position[2]);
    camera.up.set(0, 1, 0);
    camera.lookAt(target[0], target[1], target[2]);
  }

  function setTarget(hit) {
    if (!hit) {
      highlight.visible = false;
      return;
    }
    highlight.visible = true;
    highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  }

  function setHandVisible(visible) {
    hand.visible = visible;
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function tick(time, dt, player) {
    haloMaterial.opacity = 0.72 + Math.sin(time * 2.2) * 0.16;
    for (const halo of halos.values()) halo.scale.setScalar(2.0 + Math.sin(time * 2.6 + halo.position.x) * 0.22);
    if (hand.visible && player) {
      const walk = player.grounded ? Math.sin(player.walkPhase) * 0.014 : 0;
      if (swingTime > 0) {
        swingTime = Math.min(1, swingTime + dt * 6.5);
        const k = Math.sin(swingTime * Math.PI);
        hand.position.set(0.33 - k * 0.1, -0.25 - k * 0.12, -0.92 - k * 0.05);
        hand.rotation.set(0.25 + k * 0.8, -0.62 + k * 0.2, 0.12);
        if (swingTime >= 1) swingTime = 0;
      } else {
        hand.position.set(0.33, -0.25 + walk, -0.92);
        hand.rotation.set(0.25, -0.62, 0.12);
      }
    }
    if (beacon) {
      beacon.beam.rotation.y += dt * 0.5;
      beacon.core.rotation.y -= dt * 0.8;
      beacon.beam.material.opacity = 0.24 + Math.sin(time * 3) * 0.07;
    }
  }

  function render() {
    renderer.render(scene, camera);
  }

  return {
    scene,
    camera,
    renderer,
    blockMaterial,
    waterMaterial,
    rebuildWorld,
    rebuildAround,
    setTarget,
    setHand,
    swingHand,
    setHandVisible,
    syncCrystals,
    igniteBeacon,
    clearBeacon,
    applyPlayerCamera,
    lookFrom,
    resize,
    tick,
    render,
    halos,
  };
}
