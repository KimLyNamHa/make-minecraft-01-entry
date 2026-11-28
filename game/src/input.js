// Keyboard and mouse: WASD and arrows move, Space jumps, 1-5 pick a block, G flips gravity, M
// mutes, clicks mine and place. Mouse look reads pointer-lock movement so it never leaves the
// window. One-shot presses (flip, slot, mute) are queued and taken once per fixed step.
export function createInput(canvas) {
  const held = new Set();
  let lookX = 0;
  let lookY = 0;
  let mines = 0;
  let places = 0;
  let slot = -1;
  let flip = false;
  let muted = false;
  let locked = false;
  const lockListeners = [];

  const notifyLock = () => {
    for (const listener of lockListeners) listener(locked);
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      held.add(event.code);
      return;
    }
    held.add(event.code);
    if (/^Digit[1-5]$/.test(event.code)) slot = Number(event.code.slice(5)) - 1;
    if (event.code === 'KeyG') flip = true;
    if (event.code === 'KeyM') muted = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('mousedown', (event) => {
    if (!locked) return;
    if (event.button === 0) mines += 1;
    if (event.button === 2) places += 1;
  });

  document.addEventListener('mousemove', (event) => {
    if (!locked) return;
    lookX += event.movementX || 0;
    lookY += event.movementY || 0;
  });

  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
    notifyLock();
  });

  return {
    isDown: (code) => held.has(code),
    move() {
      const forward = (held.has('KeyW') || held.has('ArrowUp') ? 1 : 0) - (held.has('KeyS') || held.has('ArrowDown') ? 1 : 0);
      const strafe = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0);
      return { forward, strafe };
    },
    jump() {
      return held.has('Space');
    },
    takeLook() {
      const taken = { x: lookX, y: lookY };
      lookX = 0;
      lookY = 0;
      return taken;
    },
    takeMine() {
      const taken = mines;
      mines = 0;
      return taken > 0;
    },
    takePlace() {
      const taken = places;
      places = 0;
      return taken > 0;
    },
    takeSlot() {
      const taken = slot;
      slot = -1;
      return taken;
    },
    takeFlip() {
      const taken = flip;
      flip = false;
      return taken;
    },
    takeMute() {
      const taken = muted;
      muted = false;
      return taken;
    },
    get locked() {
      return locked;
    },
    requestLock() {
      if (locked) return;
      const result = canvas.requestPointerLock?.();
      if (result && typeof result.catch === 'function') result.catch(() => {});
    },
    exitLock() {
      if (document.pointerLockElement) document.exitPointerLock();
    },
    onLockChange(listener) {
      lockListeners.push(listener);
    },
    clear() {
      held.clear();
      lookX = 0;
      lookY = 0;
      mines = 0;
      places = 0;
      flip = false;
      slot = -1;
    },
  };
}
