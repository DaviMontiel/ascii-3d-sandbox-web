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
  neutral: '   ..,,::;;~~--==++<<>>[[]]IIHH##N8@',
  warm: '   ..,,::;;~~--==++<<##XXHHNN[[II@@',
  plant: '   ..,,::;;~~--**++XX##HHNN[[]]II@@',
  violet: '   ..,,::;;~~--==++<<[[]]II##HHNN@@',
  blue: '   ..,,::;;~~--==++<<>>||IIHH##NN@@',
  sky: '   ..,,;;~~--==++<<>>[[]]||HH##NNM&8@',
};

export type AsciiGroup = 'neutral' | 'warm' | 'plant' | 'violet' | 'blue' | 'sky';
export const GROUP_ORDER: AsciiGroup[] = ['neutral', 'warm', 'plant', 'violet', 'blue', 'sky'];

const ATLAS_COLS = 16;
/** Celda del atlas: más alta que ancha, como un carácter de terminal. */
export const ATLAS_CELL_W = 40;
export const ATLAS_CELL_H = 64;
/** Alto de la celda ASCII respecto a su ancho (debe coincidir con el atlas). */
export const CELL_ASPECT = ATLAS_CELL_H / ATLAS_CELL_W;
/** Tamaño del glifo dentro de su celda: casi la ocupa entera para que la trama tenga cuerpo. */
const GLYPH_RATIO = 0.85;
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
  ctx.fillRect(x, y, ATLAS_CELL_W, ATLAS_CELL_H);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = Math.max(1, ATLAS_CELL_W * 0.06);
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Relleno y perfil: el glifo queda grueso y legible al tamaño de celda en pantalla.
  ctx.fillText(glyph, x + ATLAS_CELL_W / 2, y + ATLAS_CELL_H / 2);
  ctx.strokeText(glyph, x + ATLAS_CELL_W / 2, y + ATLAS_CELL_H / 2);
}

/**
 * Construye el atlas de glifos (textura 2D) y la textura de rampas de densidad.
 * Cada glifo se dibuja con trazo grueso en una celda grande; al pintar las celdas de
 * ~6 px se reduce con filtro lineal y conserva cuerpo (un trazo fino a 6 px desaparece).
 */
export function createGlyphAtlas(): GlyphAtlas {
  const glyphs = Array.from(GLYPHS);
  const count = glyphs.length;
  const rows = Math.ceil(count / ATLAS_COLS);
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * ATLAS_CELL_W;
  canvas.height = rows * ATLAS_CELL_H;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo crear el contexto 2D para el atlas de glifos.');
  }
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = `700 ${Math.round(ATLAS_CELL_H * GLYPH_RATIO)}px Consolas, "DejaVu Sans Mono", "Liberation Mono", "Courier New", monospace`;
  glyphs.forEach((glyph, index) => {
    const cx = (index % ATLAS_COLS) * ATLAS_CELL_W;
    const cy = Math.floor(index / ATLAS_COLS) * ATLAS_CELL_H;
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
