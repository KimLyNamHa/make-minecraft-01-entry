// The four staged scenes behind ?shot=title|mine|flip|beacon. Each one resets the real world and
// moves the real player, then plays the real rules forward far enough to show the scene. Rendered
// by main.js and captured to screenshots/, so they are pictures of the game, never mock-ups.
import { AIR, CRYSTAL_GOAL, EMBER, HOTBAR, PLAYER } from './config.js';
import { MODE } from './game.js';

function aimAt(player, x, y, z) {
  const eye = player.eye();
  const dx = x - eye.x;
  const dy = y - eye.y;
  const dz = z - eye.z;
  player.yaw = Math.atan2(-dx, -dz);
  player.pitch = Math.atan2(dy, Math.hypot(dx, dz));
}

function standOn(player, world, x, z) {
  player.pos.x = x;
  player.pos.z = z;
  player.pos.y = world.surfaceHeight(x, z) + PLAYER.halfHeight + 0.02;
  player.vel.x = 0;
  player.vel.y = 0;
  player.vel.z = 0;
  player.gravityDir = -1;
  player.roll = 0;
  player.grounded = true;
}

/** Quietly take a crystal out of the world as if the player had already banked it. */
function bankCrystal(game, crystal) {
  if (!crystal || !crystal.alive) return;
  crystal.alive = false;
  game.world.set(crystal.x, crystal.y, crystal.z, AIR);
  game.run.collected.push(crystal);
  game.run.crystals += 1;
}

function crystalsOf(world, island) {
  return world.state.crystals.filter((crystal) => crystal.island === island);
}

export function stageShot(name, ctx) {
  const { game, scene, particles, npc, creatures, hud } = ctx;
  const world = game.world;
  const run = game.run;
  const player = game.player;

  game.reset();
  creatures.reset();
  npc.reset();
  // Let the wildlife take up its first positions (birds, fish and butterflies are placed by their update).
  for (let i = 0; i < 2; i += 1) creatures.update(1 / 60, 1.4, player);
  scene.clearBeacon();
  particles.clear();
  run.mode = MODE.PLAY;
  run.slot = name === 'mine' ? 3 : 4;

  if (name === 'title') {
    run.mode = MODE.TITLE;
    scene.lookFrom([30, 45.5, 105], [35.5, 45, 32]);
    scene.setHandVisible(false);
    scene.setTarget(null);
    hud.setMode(MODE.TITLE, game);
    hud.update(game);
    return;
  }

  if (name === 'mine') {
    const ground = crystalsOf(world, 'ground');
    bankCrystal(game, ground[1]);
    bankCrystal(game, ground[2]);
    const target = ground[0];
    // Stand on the high ledge to the north-west, where the crystal's cliff edge and the dusk sky meet.
    const px = target.x + 0.5 + 3.9;
    const pz = target.z + 0.5 - 3.9;
    standOn(player, world, px, pz);
    aimAt(player, target.x + 0.5, target.y + 0.5, target.z + 0.5);
    scene.rebuildWorld(world);
    scene.syncCrystals(world.state.crystals);
    game.updateAim();
    scene.setTarget(run.target);
    particles.burst(target.x + 0.5, target.y + 0.4, target.z + 0.5, '#8ef4ff', 18, 3.4, 1.0);
    for (let i = 0; i < 3; i += 1) particles.update(1 / 60, -1);
    scene.applyPlayerCamera(player);
    scene.setHand(HOTBAR[run.slot].id);
    scene.setHandVisible(true);
    hud.setMode(MODE.PLAY, game);
    hud.update(game);
    return;
  }

  if (name === 'flip') {
    const ground = crystalsOf(world, 'ground');
    const sky = crystalsOf(world, 'sky');
    for (const crystal of ground) bankCrystal(game, crystal);
    bankCrystal(game, sky[0]);
    const target = sky[1];
    const outward = Math.atan2(target.z - 32, target.x - 32);
    const px = target.x + 0.5 + Math.cos(outward) * 4.4;
    const pz = target.z + 0.5 + Math.sin(outward) * 4.4;
    const underside = world.underSolid(Math.floor(px), Math.floor(pz));
    player.pos.x = px;
    player.pos.z = pz;
    player.pos.y = underside - PLAYER.halfHeight - 0.01;
    player.vel.x = 0;
    player.vel.y = 0;
    player.vel.z = 0;
    player.gravityDir = 1;
    player.roll = Math.PI;
    player.grounded = true;
    aimAt(player, 32.5, 24, 32.5);
    player.pitch = -0.62;
    player.yaw += 0.14;
    npc.placeAt(px + 1.2, pz + 2.6, Math.atan2(player.pos.x - (px + 1.2), player.pos.z - (pz + 2.6)), false);
    scene.rebuildWorld(world);
    scene.syncCrystals(world.state.crystals);
    game.updateAim();
    scene.setTarget(null);
    particles.burst(target.x + 0.5, target.y + 0.5, target.z + 0.5, '#8ef4ff', 10, 2.4, 0.8);
    for (let i = 0; i < 3; i += 1) particles.update(1 / 60, 1);
    scene.applyPlayerCamera(player);
    scene.setHand(HOTBAR[run.slot].id);
    scene.setHandVisible(true);
    hud.setMode(MODE.PLAY, game);
    hud.update(game);
    return;
  }

  // beacon: six crystals banked, the summit lit, the win card up.
  for (const crystal of world.state.crystals) bankCrystal(game, crystal);
  run.crystals = CRYSTAL_GOAL;
  run.time = 341;
  run.placed = 46;
  run.broken = 31;
  run.npcCrystals = 1;
  const dais = world.state.dais;
  standOn(player, world, dais.x + 0.5, dais.z + 7.4);
  world.set(dais.x, dais.y + 1, dais.z, EMBER);
  aimAt(player, dais.x + 0.5, dais.y + 6.4, dais.z + 0.5);
  player.pitch = Math.max(player.pitch, 0.16);
  npc.placeAt(dais.x + 2.2, dais.z + 2.2, Math.atan2(player.pos.x - (dais.x + 2.2), player.pos.z - (dais.z + 2.2)), false);
  scene.rebuildWorld(world);
  scene.syncCrystals(world.state.crystals);
  scene.igniteBeacon(dais.x, dais.y + 1, dais.z);
  particles.burst(dais.x + 0.5, dais.y + 1.5, dais.z + 0.5, '#b8fbff', 34, 4.6, 1.8);
  for (let i = 0; i < 4; i += 1) particles.update(1 / 60, -1);
  scene.applyPlayerCamera(player);
  scene.setHandVisible(false);
  scene.setTarget(null);
  run.mode = MODE.WON;
  hud.setMode(MODE.WON, game);
  hud.update(game);
}
