// Boot and the one loop. It wires the world, renderer, HUD, sound, wildlife and Wren together,
// runs the simulation in fixed 1/60 s steps, drains the game's events into sparks, sounds,
// rebuilt chunks and HUD updates, and paints the frame. ?seed=N fixes the world;
// ?shot=title|mine|flip|beacon stages a screenshot scene and sets window.__shotReady.
import { CRYSTAL_GOAL, HOTBAR, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createCreatures } from './creatures.js';
import { createGame, MODE } from './game.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createNpc } from './npc.js';
import { createParticles } from './particles.js';
import { createScene } from './scene.js';
import { stageShot } from './shots.js';
import { createAtlas } from './textures.js';

const NPC_HINT = 'Flip gravity with G to reach the sky crystals!';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 1000000);
const shot = params.get('shot');

const canvas = document.getElementById('scene');
const atlas = createAtlas();
const game = createGame(seed);
const scene = createScene(canvas, atlas, game.world);
const particles = createParticles(scene.scene);
const audio = createAudio();
const creatures = createCreatures(scene.scene, game.world);
const npc = createNpc(scene.scene, game);

const hud = createHud({
  atlas,
  handlers: {
    start: startGame,
    restart: restartGame,
    resume: resumeGame,
    respawn: respawnGame,
  },
});

const input = createInput(canvas);

function startGame() {
  game.start();
  scene.clearBeacon();
  particles.clear();
  scene.setHand(HOTBAR[game.run.slot].id);
  hud.setMode(MODE.PLAY, game);
  hud.setNpcHint(null);
  input.clear();
  input.requestLock();
  audio.unlock();
}

function restartGame() {
  startGame();
}

function resumeGame() {
  game.resume();
  hud.setMode(MODE.PLAY, game);
  input.requestLock();
  audio.unlock();
}

function respawnGame() {
  game.respawn();
  hud.setMode(MODE.PLAY, game);
  input.requestLock();
  audio.unlock();
}

/** Turn the game's one-shot events into sound, sparks, rebuilt geometry and HUD changes. */
function drainEvents() {
  for (const event of game.events) {
    switch (event.type) {
      case 'mine':
        scene.rebuildAround(event.x, event.z);
        particles.burstBlock(event.x, event.y, event.z, event.id, event.byNpc ? 9 : 14);
        audio.mine(event.id);
        if (!event.byNpc) scene.swingHand();
        break;
      case 'place':
        scene.rebuildAround(event.x, event.z);
        particles.burst(event.x, event.y, event.z, '#d9cdb4', event.byNpc ? 6 : 8, 1.9, 0.4);
        audio.place();
        break;
      case 'crystal':
        scene.rebuildAround(event.x, event.z);
        particles.burst(event.x, event.y, event.z, '#8ef4ff', 26, 4.4, 1.2);
        audio.crystal();
        hud.crystalPop();
        if (event.byNpc) hud.toastMessage('Wren chips a sky-crystal loose and tosses it to you.', 4.5);
        break;
      case 'flip':
        audio.flip(event.dir);
        hud.flash(event.dir > 0 ? 'crystal' : '');
        break;
      case 'beacon':
        scene.rebuildAround(event.x, event.z);
        scene.igniteBeacon(event.x, event.y, event.z);
        particles.burst(event.x, event.y, event.z, '#a8f8ff', 40, 5.4, 2.2);
        break;
      case 'win': {
        audio.win();
        hud.setMode(MODE.WON, game);
        input.exitLock();
        break;
      }
      case 'void':
        audio.fall();
        hud.flash('void');
        if (event.restored) scene.rebuildAround(event.restored.x, event.restored.z);
        hud.setMode(MODE.LOST, game);
        input.exitLock();
        break;
      case 'reset':
        scene.clearBeacon();
        particles.clear();
        scene.rebuildWorld(game.world);
        creatures.reset();
        npc.reset();
        break;
      case 'respawn':
        hud.setMode(MODE.PLAY, game);
        break;
      default:
        break;
    }
  }
  game.events.length = 0;
}

function simulationStep(dt) {
  const run = game.run;
  if (run.mode === MODE.PLAY) {
    const look = input.takeLook();
    const move = input.move();
    const intent = {
      forward: move.forward,
      strafe: move.strafe,
      jump: input.jump(),
      lookX: look.x,
      lookY: look.y,
      flip: input.takeFlip(),
      slot: input.takeSlot(),
      mine: input.takeMine(),
      place: input.takePlace(),
    };
    if (input.takeMute()) hud.toastMessage(audio.toggleMute() ? 'Sound off' : 'Sound on', 1.6);
    acc += dt;
    let first = true;
    let guard = 0;
    while (acc >= STEP && guard < 5 && game.run.mode === MODE.PLAY) {
      const stepIntent = first
        ? intent
        : { ...intent, lookX: 0, lookY: 0, flip: false, slot: -1, mine: false, place: false };
      game.step(STEP, stepIntent);
      first = false;
      acc -= STEP;
      guard += 1;
    }
    if (game.run.mode === MODE.PLAY) {
      creatures.update(dt, elapsed, game.player);
      npc.update(dt, elapsed);
    }
  } else {
    acc = 0;
    input.takeLook();
    input.takeMine();
    input.takePlace();
    input.takeSlot();
    input.takeFlip();
    if (game.run.mode === MODE.TITLE) creatures.update(dt, elapsed, game.player);
  }
  drainEvents();
}

function renderFrame(dt) {
  const run = game.run;
  const player = game.player;
  scene.syncCrystals(game.world.state.crystals);
  scene.setTarget(run.mode === MODE.PLAY ? run.target : null);
  scene.setHandVisible(run.mode === MODE.PLAY);
  scene.setHand(HOTBAR[run.slot].id);
  if (run.mode !== MODE.TITLE) scene.applyPlayerCamera(player);
  scene.tick(elapsed, dt, player);
  hud.update(game);
  const nearNpc = run.mode === MODE.PLAY
    && Math.hypot(player.pos.x - npc.x, player.pos.z - npc.z) < 6.5
    && Math.abs(player.pos.y - npc.group.position.y) < 5;
  hud.setNpcHint(nearNpc ? NPC_HINT : null);
  scene.render();
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

scene.resize();
scene.rebuildWorld(game.world);
scene.setHand(HOTBAR[0].id);
hud.setSeed(seed);
window.addEventListener('resize', () => scene.resize());

input.onLockChange((locked) => {
  if (!locked && game.run.mode === MODE.PLAY) {
    game.pause();
    hud.setMode(MODE.PAUSED, game);
    hud.setNpcHint(null);
  }
});

canvas.addEventListener('click', () => {
  audio.unlock();
  if (game.run.mode === MODE.PLAY && !input.locked) input.requestLock();
});
canvas.addEventListener('pointerdown', () => audio.unlock());

let elapsed = 0;
let acc = 0;
let last = performance.now();

window.__flipstone = { game, scene, npc, creatures, particles, hud };

if (shot) {
  stageShot(shot, { game, scene, particles, npc, creatures, hud, seed });
  scene.resize();
  let painted = 0;
  function shotFrame() {
    painted += 1;
    scene.tick(1.4, 1 / 60, game.player);
    scene.render();
    if (painted < 4) requestAnimationFrame(shotFrame);
    else window.__shotReady = true;
  }
  requestAnimationFrame(shotFrame);
} else {
  game.run.mode = MODE.TITLE;
  scene.lookFrom([30, 45.5, 105], [35.5, 45, 32]);
  hud.setMode(MODE.TITLE, game);
  hud.update(game);

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    elapsed += dt;
    simulationStep(dt);
    particles.update(dt, game.player.gravityDir);
    renderFrame(dt);
  }
  requestAnimationFrame(frame);
}
