import * as THREE from 'three';

/** Caracteres disponibles para el renderizador ASCII. */
export const GLYPHS = " .,:;!|/\\-_=+<>[]{}()*#%@ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'\"~`^?&$";

/**
 * Rampas de densidad (de escaso a denso) por grupo de color. Cada grupo da a la superficie
 * su propio patrón: el suelo y las paredes usan signos de fila (<>;~+), las ventanas cálidas
 * signos densos (*x%#8@), la vegetación racimos de asteriscos y letras, y la figura neutra
 * una escala continua de grises hecha de letras y signos.
 */
export const RAMPS: Record<AsciiGroup, string> = {
  neutral: ' .,:;!|/\\-_=+<>*#HNMW&8@',
  warm: '  .,:;~-=+*x%&#8@',
  plant: '  ..,:;~-*+xXoO0#H@',
  violet: '  ..,-~:;=+<>|!*#H',
  blue: '  ..,-~:;=+<>|*#H',
};

export type AsciiGroup = 'neutral' | 'warm' | 'plant' | 'violet' | 'blue';
export const GROUP_ORDER: AsciiGroup[] = ['neutral', 'warm', 'plant', 'violet', 'blue'];

const ATLAS_COLS = 16;
const ATLAS_CELL = 64;
const RAMP_LEN = 256;

export interface GlyphAtlas {
  texture: THREE.CanvasTexture;
  atlasCols: number;
  atlasRows: number;
  count: number;
  rampTexture: THREE.DataTexture;
  rampRows: number;
}

function drawGlyph(ctx: CanvasRenderingContext2D, glyph: string, x: number, y: number): void {
  ctx.fillStyle = '#000';
  ctx.fillRect(x, y, ATLAS_CELL, ATLAS_CELL);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, x + ATLAS_CELL / 2, y + ATLAS_CELL / 2 + 2);
}

/** Construye el atlas de glifos (textura 2D) y la textura de rampas de densidad. */
export function createGlyphAtlas(): GlyphAtlas {
  const glyphs = Array.from(GLYPHS);
  const count = glyphs.length;
  const rows = Math.ceil(count / ATLAS_COLS);
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * ATLAS_CELL;
  canvas.height = rows * ATLAS_CELL;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo crear el contexto 2D para el atlas de glifos.');
  }
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = `700 ${Math.round(ATLAS_CELL * 0.86)}px Consolas, "DejaVu Sans Mono", "Liberation Mono", "Courier New", monospace`;
  glyphs.forEach((glyph, index) => {
    const cx = (index % ATLAS_COLS) * ATLAS_CELL;
    const cy = Math.floor(index / ATLAS_COLS) * ATLAS_CELL;
    drawGlyph(ctx, glyph, cx, cy);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;

  // Textura de rampas: una fila por grupo; cada texel guarda el índice de glifo (0..255).
  const rampRows = GROUP_ORDER.length;
  const data = new Uint8Array(RAMP_LEN * rampRows * 4);
  GROUP_ORDER.forEach((group, row) => {
    const ramp = Array.from(RAMPS[group]);
    for (let i = 0; i < RAMP_LEN; i++) {
      const t = i / (RAMP_LEN - 1);
      const gi = Math.min(ramp.length - 1, Math.floor(t * ramp.length));
      const glyph = ramp[gi] ?? ' ';
      // Un glifo del alfabeto de la rampa se sustituye por su índice en el atlas.
      const atlasIndex = Math.max(0, glyphs.indexOf(glyph));
      const offset = (row * RAMP_LEN + i) * 4;
      data[offset] = atlasIndex;
      data[offset + 1] = atlasIndex;
      data[offset + 2] = atlasIndex;
      data[offset + 3] = 255;
    }
  });
  const rampTexture = new THREE.DataTexture(data, RAMP_LEN, rampRows, THREE.RGBAFormat);
  rampTexture.minFilter = THREE.NearestFilter;
  rampTexture.magFilter = THREE.NearestFilter;
  rampTexture.generateMipmaps = false;
  rampTexture.flipY = false;
  rampTexture.colorSpace = THREE.NoColorSpace;
  rampTexture.needsUpdate = true;

  return {
    texture,
    atlasCols: ATLAS_COLS,
    atlasRows: rows,
    count,
    rampTexture,
    rampRows,
  };
}
