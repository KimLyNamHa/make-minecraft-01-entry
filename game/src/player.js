// The player's body: an axis-aligned box that walks, jumps and falls through the voxel grid, with
// gravity that can point down or up. Collision is resolved one axis at a time; yaw and pitch turn
// with the mouse, and when gravity flips the whole view rolls so the ceiling island becomes a floor.
import { PLAYER, WATER } from './config.js';

const EPS = 1e-5;

/** Does the player's box at (x, y, z) overlap any solid block? */
function collides(world, x, y, z) {
  const hw = PLAYER.halfWidth;
  const hh = PLAYER.halfHeight;
  const x0 = Math.floor(x - hw);
  const x1 = Math.floor(x + hw - EPS);
  const y0 = Math.floor(y - hh);
  const y1 = Math.floor(y + hh - EPS);
  const z0 = Math.floor(z - hw);
  const z1 = Math.floor(z + hw - EPS);
  for (let cy = y0; cy <= y1; cy += 1) {
    for (let cz = z0; cz <= z1; cz += 1) {
      for (let cx = x0; cx <= x1; cx += 1) {
        if (world.solid(cx, cy, cz)) return true;
      }
    }
  }
  return false;
}

export function createPlayer(world, spawn) {
  const player = {
    pos: { x: spawn.x, y: spawn.y, z: spawn.z },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    gravityDir: -1,
    roll: 0,
    grounded: false,
    inWater: false,
    walkPhase: 0,
    bob: 0,
    origin: { x: spawn.x, y: spawn.y, z: spawn.z },
    justFlipped: false,
  };

  function spawnAt(point) {
    player.pos.x = point.x;
    player.pos.y = point.y;
    player.pos.z = point.z;
    player.vel.x = 0;
    player.vel.y = 0;
    player.vel.z = 0;
    player.gravityDir = -1;
    player.roll = 0;
    player.grounded = false;
    player.pitch = 0;
    player.yaw = 0;
    player.bob = 0;
    player.walkPhase = 0;
  }

  /** Turn the view from a mouse delta. Upside down, both axes invert so the looking feels normal. */
  function look(dx, dy) {
    const orient = -player.gravityDir;
    player.yaw -= dx * PLAYER.lookSensitivity * orient;
    player.pitch -= dy * PLAYER.lookSensitivity * orient;
    const limit = Math.PI / 2 - 0.02;
    player.pitch = Math.max(-limit, Math.min(limit, player.pitch));
  }

  /** Swap gravity: down becomes up and the horizon rolls over a moment later. */
  function flipGravity() {
    player.gravityDir *= -1;
    player.vel.y = 0;
    player.grounded = false;
    player.justFlipped = true;
  }

  function submerged() {
    const px = Math.floor(player.pos.x);
    const pz = Math.floor(player.pos.z);
    for (const dy of [-0.6, 0, 0.5]) {
      if (world.get(px, Math.floor(player.pos.y + dy), pz) === WATER) return true;
    }
    return false;
  }

  /** Advance the body one step. `intent` carries forward/strafe (-1..1), jump and whether we walk. */
  function update(dt, intent) {
    player.inWater = submerged();
    const speed = player.inWater ? PLAYER.speed * 0.62 : PLAYER.speed;

    const sin = Math.sin(player.yaw);
    const cos = Math.cos(player.yaw);
    const forwardX = -sin;
    const forwardZ = -cos;
    const rightX = cos;
    const rightZ = -sin;
    // Upside down the screen's right is the world's other right, so strafe mirrors with gravity.
    const strafeSide = player.gravityDir < 0 ? 1 : -1;
    let mx = forwardX * intent.forward + rightX * intent.strafe * strafeSide;
    let mz = forwardZ * intent.forward + rightZ * intent.strafe * strafeSide;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    const targetX = mx * speed;
    const targetZ = mz * speed;
    const grip = Math.min(1, dt * (player.grounded ? 18 : 7));
    player.vel.x += (targetX - player.vel.x) * grip;
    player.vel.z += (targetZ - player.vel.z) * grip;

    if (intent.jump) {
      if (player.inWater) {
        player.vel.y = -player.gravityDir * 3.6;
      } else if (player.grounded) {
        player.vel.y = -player.gravityDir * PLAYER.jump;
        player.grounded = false;
      }
    }

    if (player.inWater) {
      player.vel.y += player.gravityDir * PLAYER.gravity * 0.12 * dt;
      player.vel.y += -player.gravityDir * 24 * dt;
      player.vel.y *= Math.max(0, 1 - 3.4 * dt);
    } else {
      player.vel.y += player.gravityDir * PLAYER.gravity * dt;
      const cap = PLAYER.maxFall;
      player.vel.y = Math.max(-cap, Math.min(cap, player.vel.y));
    }

    // X axis
    const nx = player.pos.x + player.vel.x * dt;
    if (!collides(world, nx, player.pos.y, player.pos.z)) player.pos.x = nx;
    else player.vel.x = 0;

    // Z axis
    const nz = player.pos.z + player.vel.z * dt;
    if (!collides(world, player.pos.x, player.pos.y, nz)) player.pos.z = nz;
    else player.vel.z = 0;

    // Y axis: snap to the face we hit, and stand on it when it is the side gravity pulls from.
    const ny = player.pos.y + player.vel.y * dt;
    const wasGrounded = player.grounded;
    player.grounded = false;
    if (collides(world, player.pos.x, ny, player.pos.z)) {
      if (player.vel.y < 0) {
        player.pos.y = Math.floor(ny - PLAYER.halfHeight) + 1 + PLAYER.halfHeight + EPS;
        if (player.gravityDir < 0) player.grounded = true;
      } else {
        player.pos.y = Math.floor(ny + PLAYER.halfHeight) - PLAYER.halfHeight - EPS;
        if (player.gravityDir > 0) player.grounded = true;
      }
      player.vel.y = 0;
    } else {
      player.pos.y = ny;
    }
    if (collides(world, player.pos.x, player.pos.y, player.pos.z)) player.pos.y -= player.gravityDir * 0.01;

    const moving = Math.hypot(player.vel.x, player.vel.z) > 0.6 && player.grounded;
    if (moving) player.walkPhase += dt * (player.inWater ? 5 : 9);
    player.bob = moving ? Math.sin(player.walkPhase) * 0.035 : player.bob * (1 - Math.min(1, dt * 8));

    // The view rolls to 180 degrees when gravity points up, and back again when it points down.
    const targetRoll = player.gravityDir > 0 ? Math.PI : 0;
    const rollStep = Math.min(1, dt * 6.5);
    player.roll += (targetRoll - player.roll) * rollStep;
    if (Math.abs(targetRoll - player.roll) < 0.002) player.roll = targetRoll;

    player.justFlipped = false;
    return { jumped: !wasGrounded && player.grounded === false && intent.jump };
  }

  /** Where the eyes are, in world space. */
  function eye() {
    return {
      x: player.pos.x,
      y: player.pos.y - player.gravityDir * PLAYER.eyeOffset + player.bob,
      z: player.pos.z,
    };
  }

  /** The unit vector the crosshair points along. */
  function lookDir() {
    const cp = Math.cos(player.pitch);
    return {
      x: -Math.sin(player.yaw) * cp,
      y: Math.sin(player.pitch),
      z: -Math.cos(player.yaw) * cp,
    };
  }

  player.spawnAt = spawnAt;
  player.look = look;
  player.flipGravity = flipGravity;
  player.update = update;
  player.eye = eye;
  player.lookDir = lookDir;
  return player;
}
