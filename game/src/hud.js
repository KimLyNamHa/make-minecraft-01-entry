// The DOM layer over the canvas: crystal counter, gravity arrow, goal line, hotbar of blocks,
// toast messages, the crosshair, Wren's hint, and the title, pause, lost and won cards. It only
// reads the game each frame and touches the DOM when something actually changed.
import { BLOCKS, CRYSTAL_GOAL, HOTBAR } from './config.js';
import { MODE } from './game.js';
import { tileRect } from './textures.js';

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function createHud({ atlas, handlers }) {
  const atlasCanvas = atlas.canvas ?? atlas;
  const $ = (id) => document.getElementById(id);
  const hud = $('hud');
  const crystalPill = $('pill-crystals');
  const crystalCount = $('crystal-count');
  const gravityPill = $('pill-gravity');
  const gravityArrow = $('gravity-arrow');
  const gravityLabel = $('gravity-label');
  const goal = $('goal');
  const toast = $('toast');
  const hotbar = $('hotbar');
  const npcHint = $('npc-hint');
  const npcHintText = $('npc-hint-text');
  const flashEl = $('flash');
  const screens = {
    [MODE.TITLE]: $('screen-start'),
    [MODE.PAUSED]: $('screen-pause'),
    [MODE.LOST]: $('screen-lost'),
    [MODE.WON]: $('screen-won'),
  };

  // --- hotbar with block icons cut from the atlas ---
  const slots = HOTBAR.map((entry) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    const key = document.createElement('span');
    key.className = 'key';
    key.textContent = entry.key;
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const context = canvas.getContext('2d');
    context.imageSmoothingEnabled = false;
    const rect = tileRect(BLOCKS[entry.id].tiles.side);
    context.drawImage(atlasCanvas, rect.x, rect.y, rect.size, rect.size, 0, 0, 32, 32);
    const name = document.createElement('span');
    name.className = 'slot-name';
    name.textContent = entry.label;
    slot.append(key, canvas, name);
    hotbar.appendChild(slot);
    return slot;
  });

  // --- buttons ---
  $('btn-start').addEventListener('click', handlers.start);
  $('btn-resume').addEventListener('click', handlers.resume);
  $('btn-restart').addEventListener('click', handlers.restart);
  $('btn-restart-lost').addEventListener('click', handlers.restart);
  $('btn-respawn').addEventListener('click', handlers.respawn);
  $('btn-again').addEventListener('click', handlers.restart);

  let toastOverride = '';
  let toastUntil = 0;
  const cache = { crystals: '', gravity: '', goal: '', slot: -1, message: '', screen: null };

  function setMode(mode, game) {
    for (const [key, element] of Object.entries(screens)) element?.classList.toggle('hidden', key !== mode);
    const wantHud = mode === MODE.PLAY || mode === MODE.PAUSED || mode === MODE.LOST;
    hud.classList.toggle('off', !wantHud);
    cache.screen = mode;
    if (mode === MODE.WON && game) {
      const run = game.run;
      const wren = run.npcCrystals ? ` · Wren found ${run.npcCrystals}` : '';
      $('won-stats').innerHTML = `Time <b>${formatTime(run.time)}</b> · <b>6 / 6</b> sky-crystals · <b>${run.placed}</b> blocks placed · <b>${run.broken}</b> mined${wren}`;
    }
    if (mode === MODE.LOST && game) {
      $('lost-text').textContent = game.run.lostCrystal
        ? 'You fell off the island. A sky-crystal slipped away and drifted back to its perch, so it can be found again.'
        : 'You fell off the island. You had no crystal to lose — climb back up and try again.';
    }
  }

  function setNpcHint(text) {
    npcHint.classList.toggle('hidden', !text);
    if (text) npcHintText.textContent = text;
  }

  function toastMessage(text, seconds = 4) {
    toastOverride = text;
    toastUntil = performance.now() + seconds * 1000;
  }

  function flash(kind) {
    flashEl.className = kind;
    setTimeout(() => {
      flashEl.className = '';
    }, 320);
  }

  function crystalPop() {
    crystalPill.classList.remove('pop');
    void crystalPill.offsetWidth;
    crystalPill.classList.add('pop');
    flash('crystal');
  }

  function update(game) {
    const run = game.run;
    const crystals = `${run.crystals} / ${CRYSTAL_GOAL}`;
    if (crystals !== cache.crystals) {
      crystalCount.textContent = crystals;
      cache.crystals = crystals;
    }

    const up = game.player.gravityDir > 0;
    const gravityKey = up ? 'up' : 'down';
    if (gravityKey !== cache.gravity) {
      gravityPill.classList.toggle('up', up);
      gravityArrow.textContent = up ? '▲' : '▼';
      gravityLabel.textContent = up ? 'gravity up' : 'gravity down';
      cache.gravity = gravityKey;
      $('pause-gravity').textContent = up ? 'pointing up at the ceiling island' : 'pointing down at the ground island';
    }

    let goalText;
    if (run.crystals >= CRYSTAL_GOAL) {
      const dist = Math.round(Math.hypot(game.player.pos.x - game.world.state.dais.x - 0.5, game.player.pos.z - game.world.state.dais.z - 0.5));
      goalText = `All six! Build a block on the summit dais — ${dist} m away`;
    } else {
      const left = CRYSTAL_GOAL - run.crystals;
      goalText = `Sky-crystals ${run.crystals} / ${CRYSTAL_GOAL} · ${left} left · three below, three hanging above`;
    }
    if (goalText !== cache.goal) {
      goal.textContent = goalText;
      cache.goal = goalText;
    }

    if (run.slot !== cache.slot) {
      slots.forEach((slot, index) => slot.classList.toggle('active', index === run.slot));
      cache.slot = run.slot;
    }

    const override = performance.now() < toastUntil ? toastOverride : '';
    const message = override || run.message;
    if (message !== cache.message) {
      toast.textContent = message;
      toast.classList.toggle('show', !!message);
      cache.message = message;
    }
  }

  function setSeed(seed) {
    $('seed-label').textContent = String(seed);
  }

  return { setMode, update, setSeed, setNpcHint, toastMessage, flash, crystalPop, screens };
}
