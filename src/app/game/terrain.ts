// Terreno y disposición del mundo. Módulo puro: sin Three.js ni DOM, para poder probarlo con node.

export const WORLD_HALF = 22;
export const WATER = { x: -8, z: 11, radius: 3.2, level: -0.22 };
export const HOUSE = { minX: 0, maxX: 10, minZ: -10.5, maxZ: -3.5, wallHeight: 3.6, roofHeight: 3.0 };
export const FENCE_Z = 4.6;

export interface BoxObstacle {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  walkable: boolean;
}

export interface CylinderObstacle {
  id: string;
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
}

export interface WorldColliders {
  boxes: BoxObstacle[];
  cylinders: CylinderObstacle[];
  half: number;
}

export interface Vec2 {
  x: number;
  z: number;
}

function gauss(x: number, z: number, cx: number, cz: number, r: number): number {
  const dx = x - cx;
  const dz = z - cz;
  return Math.exp(-(dx * dx + dz * dz) / (2 * r * r));
}

/** Altura del terreno en un punto. La zona central es casi plana; hay una colina suave y el estanque hundido. */
export function terrainHeight(x: number, z: number): number {
  let h = 0.09 * Math.sin(x * 0.33) * Math.cos(z * 0.29) + 0.05 * Math.sin((x + z) * 0.61);
  // Colina para probar pendientes, al noroeste.
  h += 2.1 * gauss(x, z, -13, -11, 4.6);
  // Pequeña elevación al este.
  h += 0.55 * gauss(x, z, 15, 2, 4.2);
  // Estanque: se hunde el terreno bajo el nivel del agua.
  const dw = Math.hypot(x - WATER.x, z - WATER.z);
  if (dw < WATER.radius + 1.2) {
    const t = Math.min(1, Math.max(0, 1 - (dw - WATER.radius * 0.55) / (WATER.radius * 0.65 + 1.2)));
    h = h * (1 - t) + (WATER.level - 0.55) * t;
  }
  // Zona de la casa y camino: se aplana suavemente.
  if (x > HOUSE.minX - 2 && x < HOUSE.maxX + 2 && z > HOUSE.minZ - 2 && z < HOUSE.maxZ + 1) {
    h *= 0.15;
  }
  return h;
}

/** Posición inicial del personaje. */
export const PLAYER_START: Vec2 = { x: 6.1, z: 7.5 };
/** Hueco en la valla para pasar al jardín. */
export const FENCE_GATE = { minX: 5.0, maxX: 7.2 };

/** Colina para la prueba de pendiente. */
export const SLOPE_HILL: Vec2 = { x: -13, z: -11 };

/** Plataformas de la zona de saltos. */
export const PLATFORMS: Array<{ x: number; z: number; size: number; height: number }> = [
  { x: 10.2, z: 8.2, size: 2.0, height: 0.5 },
  { x: 12.6, z: 8.8, size: 1.8, height: 1.0 },
  { x: 10.4, z: 10.8, size: 1.8, height: 1.45 },
];

export const ROCKS: Array<{ x: number; z: number; radius: number; scale: number }> = [
  { x: 2.6, z: 1.8, radius: 0.55, scale: 0.8 },
  { x: 9.0, z: 2.2, radius: 0.75, scale: 1.1 },
  { x: -2.4, z: 0.4, radius: 0.45, scale: 0.6 },
  { x: 13.2, z: 11.6, radius: 0.8, scale: 1.2 },
  { x: -3.6, z: 16.4, radius: 0.7, scale: 1.0 },
  { x: 16.2, z: -2.4, radius: 0.9, scale: 1.35 },
  { x: -16.8, z: 3.2, radius: 0.6, scale: 0.9 },
  { x: 6.4, z: 13.6, radius: 0.5, scale: 0.75 },
  { x: -1.8, z: -1.0, radius: 0.4, scale: 0.55 },
  { x: 17.0, z: 7.2, radius: 0.6, scale: 0.9 },
];

export const BUSHES: Array<{ x: number; z: number; radius: number }> = [
  { x: -4.4, z: 2.6, radius: 0.75 },
  { x: 12.4, z: 1.6, radius: 0.85 },
  { x: -14.2, z: 8.4, radius: 0.8 },
  { x: 3.6, z: 16.2, radius: 0.9 },
  { x: -12.6, z: -1.6, radius: 0.7 },
  { x: 15.4, z: 14.6, radius: 0.85 },
  { x: -6.6, z: -2.4, radius: 0.72 },
  { x: 7.2, z: 6.2, radius: 0.55 },
];

export const TREES: Array<{ x: number; z: number; height: number; crown: number }> = [
  { x: -10.5, z: -1.5, height: 5.4, crown: 2.5 },
  { x: -17.4, z: -5.6, height: 4.8, crown: 2.1 },
  { x: 17.6, z: 16.8, height: 5.0, crown: 2.3 },
  { x: 16.4, z: -10.6, height: 5.6, crown: 2.4 },
  { x: -18.2, z: 14.4, height: 4.6, crown: 2.0 },
];

/** Segmentos de valla: cada uno es una caja fina alineada con un eje. */
export const FENCES: Array<{ x1: number; z1: number; x2: number; z2: number }> = [
  { x1: -9.5, z1: FENCE_Z, x2: 5.0, z2: FENCE_Z },
  { x1: 7.2, z1: FENCE_Z, x2: 14.5, z2: FENCE_Z },
  { x1: -9.5, z1: -3.2, x2: -9.5, z2: FENCE_Z },
  { x1: 14.5, z1: -3.2, x2: 14.5, z2: FENCE_Z },
];

/** Sendero de piedra: losas desde la puerta hasta el frente. */
export const PATH_SLABS: Array<{ x: number; z: number; angle: number }> = (() => {
  const slabs: Array<{ x: number; z: number; angle: number }> = [];
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const z = -2.6 + t * 13.2;
    const x = 7.9 - t * 2.6 + Math.sin(i * 1.7) * 0.35;
    slabs.push({ x, z, angle: Math.sin(i * 2.1) * 0.5 });
  }
  return slabs;
})();

/** Construye la lista de colisionadores a partir de la disposición. */
export function buildColliders(): WorldColliders {
  const boxes: BoxObstacle[] = [];
  const cylinders: CylinderObstacle[] = [];

  // Casa: caja completa (el personaje no entra).
  boxes.push({
    id: 'house',
    minX: HOUSE.minX - 0.25,
    maxX: HOUSE.maxX + 0.25,
    minZ: HOUSE.minZ - 0.25,
    maxZ: HOUSE.maxZ + 0.25,
    minY: -5,
    maxY: HOUSE.wallHeight + HOUSE.roofHeight,
    walkable: false,
  });

  // Vallas.
  FENCES.forEach((fence, i) => {
    const thickness = 0.16;
    boxes.push({
      id: `fence-${i}`,
      minX: Math.min(fence.x1, fence.x2) - thickness,
      maxX: Math.max(fence.x1, fence.x2) + thickness,
      minZ: Math.min(fence.z1, fence.z2) - thickness,
      maxZ: Math.max(fence.z1, fence.z2) + thickness,
      minY: -1,
      maxY: 1.25,
      walkable: false,
    });
  });

  // Plataformas para saltar (se puede subir encima).
  PLATFORMS.forEach((p, i) => {
    boxes.push({
      id: `platform-${i}`,
      minX: p.x - p.size / 2,
      maxX: p.x + p.size / 2,
      minZ: p.z - p.size / 2,
      maxZ: p.z + p.size / 2,
      minY: -0.5,
      maxY: p.height,
      walkable: true,
    });
  });

  // Troncos de árbol.
  TREES.forEach((t, i) => {
    cylinders.push({
      id: `tree-${i}`,
      x: t.x,
      z: t.z,
      radius: 0.5,
      minY: -1,
      maxY: t.height,
    });
  });

  // Rocas.
  ROCKS.forEach((r, i) => {
    cylinders.push({
      id: `rock-${i}`,
      x: r.x,
      z: r.z,
      radius: r.radius,
      minY: -1,
      maxY: 0.4 + r.radius * 0.9,
    });
  });

  return { boxes, cylinders, half: WORLD_HALF };
}
