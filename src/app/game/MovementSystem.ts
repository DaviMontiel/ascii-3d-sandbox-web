// Movimiento del personaje con aceleración, fricción, salto y gravedad.
// Módulo puro: no depende del navegador ni del delta time concreto del monitor.

import {
  PLAYER_RADIUS,
  groundHeightAt,
  resolveHorizontal,
  settleVertical,
  snapToGround,
  type Body,
} from './CollisionSystem.ts';
import type { WorldColliders } from './terrain.ts';

export const TUNING = {
  walkSpeed: 3.4,
  runSpeed: 6.6,
  acceleration: 24,
  airAcceleration: 9,
  friction: 16,
  gravity: 22,
  jumpSpeed: 7.4,
  maxFallSpeed: 24,
  rotationSpeed: 12,
  maxStepSnap: 0.35,
  landRecoverTime: 0.22,
};

export interface MoveInput {
  /** Dirección deseada en el plano XZ, en longitud 0..1 (relativa a la cámara). */
  x: number;
  z: number;
  run: boolean;
  jump: boolean;
}

export type MotionState = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'land';

export interface PlayerMotion extends Body {
  vx: number;
  vz: number;
  yaw: number;
  state: MotionState;
  groundedTime: number;
  landingTimer: number;
  speed: number;
  jumpQueued: boolean;
}

export function createMotion(x: number, y: number, z: number): PlayerMotion {
  return {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    state: 'idle',
    groundedTime: 0,
    landingTimer: 0,
    speed: 0,
    onGround: true,
    jumpQueued: false,
  };
}

function shortestAngle(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) {
    diff -= Math.PI * 2;
  } else if (diff < -Math.PI) {
    diff += Math.PI * 2;
  }
  return diff;
}

/** Un paso de simulación. `jumpPressed` es un flanco (pulsación nueva), no mantenido. */
export function stepMotion(
  m: PlayerMotion,
  dt: number,
  input: MoveInput,
  jumpPressed: boolean,
  colliders: WorldColliders,
): void {
  // El delta se limita para que un tirón no rompa la física.
  const h = Math.min(dt, 0.05);

  // Dirección deseada (se normaliza si supera 1).
  let dx = input.x;
  let dz = input.z;
  const len = Math.hypot(dx, dz);
  if (len > 1) {
    dx /= len;
    dz /= len;
  }
  const moving = len > 0.02;
  const maxSpeed = input.run ? TUNING.runSpeed : TUNING.walkSpeed;
  const accel = m.onGround ? TUNING.acceleration : TUNING.airAcceleration;

  // Aceleración hacia la velocidad objetivo.
  const targetVx = dx * maxSpeed;
  const targetVz = dz * maxSpeed;
  const blend = 1 - Math.exp(-accel * (moving ? 1 : 0) * h);
  if (moving) {
    m.vx += (targetVx - m.vx) * blend;
    m.vz += (targetVz - m.vz) * blend;
  } else {
    // Fricción: la velocidad tiende a cero de forma exponencial.
    const damp = Math.exp(-TUNING.friction * h);
    m.vx *= damp;
    m.vz *= damp;
    if (Math.hypot(m.vx, m.vz) < 0.02) {
      m.vx = 0;
      m.vz = 0;
    }
  }

  // Salto: solo desde el suelo. Se encola durante un instante para no perder pulsaciones.
  if (jumpPressed) {
    m.jumpQueued = true;
  }
  if (m.jumpQueued && m.onGround) {
    m.vy = TUNING.jumpSpeed;
    m.onGround = false;
    m.groundedTime = 0;
    m.jumpQueued = false;
  }
  if (m.jumpQueued && !m.onGround) {
    // Se recuerda brevemente la pulsación (coyote/colchón corto) y se descarta.
    m.groundedTime -= h;
    if (m.groundedTime < -0.12) {
      m.jumpQueued = false;
    }
  }

  // Gravedad.
  m.vy = Math.max(-TUNING.maxFallSpeed, m.vy - TUNING.gravity * h);

  // Movimiento horizontal con colisiones.
  const nx = m.x + m.vx * h;
  const nz = m.z + m.vz * h;
  const feetForCheck = m.y;
  const resolved = resolveHorizontal(nx, nz, feetForCheck, PLAYER_RADIUS, colliders);
  if (resolved.blocked) {
    // Si choca, se anula la velocidad en la dirección del empuje para no vibrar.
    const pushX = resolved.x - nx;
    const pushZ = resolved.z - nz;
    const pl = Math.hypot(pushX, pushZ);
    if (pl > 1e-6) {
      const nxn = pushX / pl;
      const nzn = pushZ / pl;
      const into = m.vx * nxn + m.vz * nzn;
      if (into < 0) {
        m.vx -= into * nxn;
        m.vz -= into * nzn;
      }
    }
  }
  m.x = resolved.x;
  m.z = resolved.z;

  // Vertical.
  const wasGround = m.onGround;
  const res = settleVertical(m, h, colliders);
  if (res.landed) {
    m.landingTimer = TUNING.landRecoverTime;
  }
  if (m.onGround && !wasGround) {
    m.groundedTime = 0;
  }
  snapToGround(m, colliders, TUNING.maxStepSnap);
  if (m.onGround) {
    m.groundedTime += h;
  }

  // Estado de movimiento.
  m.speed = Math.hypot(m.vx, m.vz);
  if (m.landingTimer > 0) {
    m.landingTimer = Math.max(0, m.landingTimer - h);
  }
  let state: MotionState;
  if (!m.onGround) {
    state = m.vy > 0.8 ? 'jump' : 'fall';
  } else if (m.landingTimer > 0.05) {
    state = 'land';
  } else if (m.speed > TUNING.walkSpeed + 0.6) {
    state = 'run';
  } else if (m.speed > 0.25) {
    state = 'walk';
  } else {
    state = 'idle';
  }
  m.state = state;

  // Orientación: el cuerpo mira hacia donde se mueve.
  if (moving && m.speed > 0.2) {
    const targetYaw = Math.atan2(dx, dz);
    const diff = shortestAngle(m.yaw, targetYaw);
    m.yaw += diff * (1 - Math.exp(-TUNING.rotationSpeed * h));
  }
}

/** Distancia que falta hasta el suelo bajo el personaje (para el HUD). */
export function heightAboveGround(m: PlayerMotion, colliders: WorldColliders): number {
  return m.y - groundHeightAt(m.x, m.z, m.y, colliders);
}

export { PLAYER_RADIUS };
