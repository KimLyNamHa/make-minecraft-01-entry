// The rules of a Flipstone run: the world, the player and the mode (title, play, paused, won,
// lost). It owns mining and placing, the six sky-crystals, the summit beacon, the fall that costs
// a crystal, and the clock. It emits small events that main.js turns into sound, sparks, rebuilt
// chunks and HUD updates, so the rules stay readable on their own.
import { AIR, CRYSTAL, CRYSTAL_GOAL, DAIS, EMBER, HOTBAR, PLAYER, VOID } from './config.js';
import { createPlayer } from './player.js';
import { createWorld } from './world.js';

export const MODE = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSED: 'paused',
  WON: 'won',
  LOST: 'lost',
};

export function createGame(seed = 7) {
  const world = createWorld(seed);
  const player = createPlayer(world, world.state.spawn);
  const run = {
    mode: MODE.TITLE,
    time: 0,
    crystals: 0,
    collected: [],
    placed: 0,
    broken: 0,
    slot: 0,
    target: null,
    message: '',
    messageLeft: 0,
    falls: 0,
    lostCrystal: null,
    npcCrystals: 0,
    seed,
  };
  const events = [];

  function setMessage(text, seconds = 2.6) {
    run.message = text;
    run.messageLeft = seconds;
  }

  function reset() {
    world.generate();
    player.spawnAt(world.state.spawn);
    Object.assign(run, {
      time: 0,
      crystals: 0,
      collected: [],
      placed: 0,
      broken: 0,
      slot: 0,
      target: null,
      message: '',
      messageLeft: 0,
      falls: 0,
      lostCrystal: null,
      npcCrystals: 0,
    });
    events.push({ type: 'reset' });
  }

  function start() {
    reset();
    run.mode = MODE.PLAY;
    setMessage('Six sky-crystals are out there. Press G to flip gravity.', 5);
  }

  function pause() {
    if (run.mode === MODE.PLAY) run.mode = MODE.PAUSED;
  }

  function resume() {
    if (run.mode === MODE.PAUSED) run.mode = MODE.PLAY;
  }

  function respawn() {
    player.spawnAt(world.state.spawn);
    player.pitch = 0;
    run.mode = MODE.PLAY;
    run.lostCrystal = null;
    setMessage('Back on your feet. The lost crystal is back on its perch.', 4);
    events.push({ type: 'respawn' });
  }

  function updateAim() {
    const eye = player.eye();
    const dir = player.lookDir();
    run.target = world.raycast(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, PLAYER.reach);
  }

  /** Whether a cell would intersect the player's body (no placing blocks inside yourself). */
  function overlapsPlayer(x, y, z) {
    const p = player.pos;
    return x + 1 > p.x - PLAYER.halfWidth && x < p.x + PLAYER.halfWidth
      && y + 1 > p.y - PLAYER.halfHeight && y < p.y + PLAYER.halfHeight
      && z + 1 > p.z - PLAYER.halfWidth && z < p.z + PLAYER.halfWidth;
  }

  function gainCrystal(crystal, byNpc) {
    if (!crystal || !crystal.alive) return false;
    crystal.alive = false;
    world.set(crystal.x, crystal.y, crystal.z, AIR);
    run.crystals += 1;
    run.collected.push(crystal);
    if (byNpc) run.npcCrystals += 1;
    events.push({ type: 'crystal', x: crystal.x, y: crystal.y, z: crystal.z, count: run.crystals, byNpc });
    if (run.crystals >= CRYSTAL_GOAL) setMessage('All six! Build a beacon on the summit dais to win.', 7);
    else setMessage(`Sky-crystal ${run.crystals} of ${CRYSTAL_GOAL}`, 2.4);
    return true;
  }

  function mine() {
    const hit = run.target;
    if (!hit) return false;
    const crystal = world.crystalAt(hit.x, hit.y, hit.z);
    if (crystal) {
      gainCrystal(crystal, false);
      return true;
    }
    const id = world.dig(hit.x, hit.y, hit.z);
    if (id === AIR) return false;
    run.broken += 1;
    events.push({ type: 'mine', id, x: hit.x, y: hit.y, z: hit.z });
    return true;
  }

  function beaconSpot(cell) {
    return Math.abs(cell.x - world.state.dais.x) <= DAIS.radius
      && Math.abs(cell.z - world.state.dais.z) <= DAIS.radius
      && cell.y === world.state.dais.y + 1;
  }

  function place() {
    const hit = run.target;
    if (!hit) return false;
    const cell = { x: hit.x + hit.nx, y: hit.y + hit.ny, z: hit.z + hit.nz };
    if (hit.nx === 0 && hit.ny === 0 && hit.nz === 0) return false;
    if (overlapsPlayer(cell.x, cell.y, cell.z)) return false;
    const id = HOTBAR[run.slot].id;
    if (!world.place(cell.x, cell.y, cell.z, id)) return false;
    run.placed += 1;
    events.push({ type: 'place', id, x: cell.x, y: cell.y, z: cell.z });
    if (run.crystals >= CRYSTAL_GOAL && beaconSpot(cell)) ignite(cell);
    return true;
  }

  function ignite(cell) {
    world.set(cell.x, cell.y, cell.z, EMBER);
    run.mode = MODE.WON;
    run.target = null;
    events.push({ type: 'beacon', x: cell.x, y: cell.y, z: cell.z });
    events.push({ type: 'win' });
  }

  function voidFall() {
    run.falls += 1;
    let restored = null;
    if (run.collected.length > 0) {
      restored = run.collected.pop();
      restored.alive = true;
      run.crystals = Math.max(0, run.crystals - 1);
      world.set(restored.x, restored.y, restored.z, CRYSTAL);
    }
    run.lostCrystal = restored;
    run.mode = MODE.LOST;
    run.target = null;
    events.push({ type: 'void', restored, crystals: run.crystals });
  }

  /** Advance one fixed step. `intent` holds forward/strafe, jump, look deltas, flip, slot, mine, place. */
  function step(dt, intent) {
    if (run.mode !== MODE.PLAY) return;
    run.time += dt;
    if (intent.slot !== undefined && intent.slot >= 0) run.slot = intent.slot;
    if (intent.flip) {
      player.flipGravity();
      events.push({ type: 'flip', dir: player.gravityDir });
      setMessage(player.gravityDir > 0 ? 'Gravity flipped: falling skyward' : 'Gravity flipped: falling home', 2.2);
    }
    player.look(intent.lookX || 0, intent.lookY || 0);
    player.update(dt, { forward: intent.forward || 0, strafe: intent.strafe || 0, jump: !!intent.jump });
    updateAim();
    if (intent.mine) mine();
    if (intent.place) place();
    if (run.messageLeft > 0) {
      run.messageLeft -= dt;
      if (run.messageLeft <= 0) run.message = '';
    }
    if (player.pos.y < VOID.low || player.pos.y > VOID.high) voidFall();
  }

  // -------------------------------------------------------------------------
  // The fellow builder (npc.js) borrows the same rules, so its mining and building make the
  // same sounds, sparks and rebuilt chunks as the player's.
  // -------------------------------------------------------------------------

  function npcMine(x, y, z) {
    const crystal = world.crystalAt(x, y, z);
    if (crystal) {
      gainCrystal(crystal, true);
      return CRYSTAL;
    }
    const id = world.dig(x, y, z);
    if (id !== AIR) events.push({ type: 'mine', id, x, y, z, byNpc: true });
    return id;
  }

  function npcPlace(x, y, z, id) {
    if (!world.place(x, y, z, id)) return false;
    events.push({ type: 'place', id, x, y, z, byNpc: true });
    return true;
  }

  // A fresh world is generated by createWorld already; expose a first aim so the loop can draw it.
  updateAim();

  return {
    world,
    player,
    run,
    events,
    reset,
    start,
    pause,
    resume,
    respawn,
    step,
    mine,
    place,
    updateAim,
    setMessage,
    npcMine,
    npcPlace,
    overlapsPlayer,
  };
}
