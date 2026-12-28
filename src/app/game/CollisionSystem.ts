// Colisiones del personaje: círculo en planta contra cajas, cilindros y bordes del mapa.
// Módulo puro (sin Three.js) para poder probarlo con node.

import { terrainHeight, type BoxObstacle, type WorldColliders } from './terrain.ts';

export const PLAYER_RADIUS = 0.36;
export const PLAYER_HEIGHT = 1.78;
/** Altura que el personaje puede subir de golpe sin saltar. */
export const STEP_HEIGHT = 0.32;

export interface Body {
  x: number;
  y: number;
  z: number;
  vy: number;
  onGround: boolean;
}

function hitsBoxXZ(x: number, z: number, radius: number, box: BoxObstacle): boolean {
  const nx = Math.max(box.minX, Math.min(x, box.maxX));
  const nz = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - nx;
  const dz = z - nz;
  return dx * dx + dz * dz < radius * radius;
}

/** Empuja el cuerpo fuera de cajas y cilindros en el plano XZ. Respeta la altura de los pies. */
export function resolveHorizontal(
  x: number,
  z: number,
  feetY: number,
  radius: number,
  colliders: WorldColliders,
): { x: number; z: number; blocked: boolean } {
  let px = x;
  let pz = z;
  let blocked = false;
  const headY = feetY + PLAYER_HEIGHT;

  for (const box of colliders.boxes) {
    // Si el cuerpo está por encima de la caja, la puede pisar o pasar por encima.
    if (feetY >= box.maxY - STEP_HEIGHT) {
      continue;
    }
    if (headY <= box.minY) {
      continue;
    }
    const nx = Math.max(box.minX, Math.min(px, box.maxX));
    const nz = Math.max(box.minZ, Math.min(pz, box.maxZ));
    let dx = px - nx;
    let dz = pz - nz;
    const distSq = dx * dx + dz * dz;
    if (distSq >= radius * radius) {
      continue;
    }
    blocked = true;
    if (distSq > 1e-8) {
      const dist = Math.sqrt(distSq);
      const push = radius - dist;
      px += (dx / dist) * push;
      pz += (dz / dist) * push;
    } else {
      // Centro dentro de la caja: salir por el lado más corto.
      const left = px - box.minX;
      const right = box.maxX - px;
      const back = pz - box.minZ;
      const front = box.maxZ - pz;
      const m = Math.min(left, right, back, front);
      if (m === left) {
        px = box.minX - radius;
      } else if (m === right) {
        px = box.maxX + radius;
      } else if (m === back) {
        pz = box.minZ - radius;
      } else {
        pz = box.maxZ + radius;
      }
    }
    dx = 0;
    dz = 0;
  }

  for (const cyl of colliders.cylinders) {
    if (feetY >= cyl.maxY - STEP_HEIGHT || headY <= cyl.minY) {
      continue;
    }
    const dx = px - cyl.x;
    const dz = pz - cyl.z;
    const minDist = radius + cyl.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist) {
      continue;
    }
    blocked = true;
    const dist = Math.sqrt(distSq);
    if (dist > 1e-6) {
      px = cyl.x + (dx / dist) * minDist;
      pz = cyl.z + (dz / dist) * minDist;
    } else {
      px = cyl.x + minDist;
    }
  }

  // Límites del mapa.
  const limit = colliders.half - radius;
  if (px < -limit) {
    px = -limit;
    blocked = true;
  } else if (px > limit) {
    px = limit;
    blocked = true;
  }
  if (pz < -limit) {
    pz = -limit;
    blocked = true;
  } else if (pz > limit) {
    pz = limit;
    blocked = true;
  }

  return { x: px, z: pz, blocked };
}

/** Altura del suelo bajo los pies: terreno o techo de una plataforma pisable. */
export function groundHeightAt(x: number, z: number, feetY: number, colliders: WorldColliders): number {
  let ground = terrainHeight(x, z);
  for (const box of colliders.boxes) {
    if (!box.walkable) {
      continue;
    }
    if (x < box.minX - PLAYER_RADIUS * 0.5 || x > box.maxX + PLAYER_RADIUS * 0.5) {
      continue;
    }
    if (z < box.minZ - PLAYER_RADIUS * 0.5 || z > box.maxZ + PLAYER_RADIUS * 0.5) {
      continue;
    }
    if (box.maxY <= feetY + STEP_HEIGHT + 0.05) {
      ground = Math.max(ground, box.maxY);
    }
  }
  return ground;
}

/** Aplica gravedad y resolución de suelo tras mover en horizontal. */
export function settleVertical(body: Body, dt: number, colliders: WorldColliders): { landed: boolean } {
  const ground = groundHeightAt(body.x, body.z, body.y, colliders);
  body.y += body.vy * dt;
  let landed = false;
  if (body.y <= ground) {
    if (!body.onGround && body.vy < -1.2) {
      landed = true;
    }
    body.y = ground;
    body.vy = 0;
    body.onGround = true;
  } else if (body.y > ground + 0.06) {
    body.onGround = false;
  } else {
    // Pegado al suelo en pendientes suaves.
    body.y = ground;
    body.vy = 0;
    body.onGround = true;
  }
  return { landed };
}

/** Hace que el personaje baje pegado a una pendiente al caminar sin saltar. */
export function snapToGround(body: Body, colliders: WorldColliders, maxSnap: number): void {
  if (!body.onGround) {
    return;
  }
  const ground = groundHeightAt(body.x, body.z, body.y, colliders);
  if (body.y - ground <= maxSnap && body.y > ground) {
    body.y = ground;
  }
}

export function overlapsAnyBox(x: number, z: number, radius: number, feetY: number, colliders: WorldColliders): boolean {
  return colliders.boxes.some((box) => feetY < box.maxY - STEP_HEIGHT && hitsBoxXZ(x, z, radius, box));
}
