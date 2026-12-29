import * as THREE from 'three';
import { CELL_ASPECT, createGlyphAtlas, type GlyphAtlas } from './GlyphAtlas';

export interface AsciiSettings {
  /** Columnas de caracteres. 0 = automático según el ancho. */
  cols: number;
  brightness: number;
  contrast: number;
  /** Variación de glifos entre celdas vecinas (0 = regular, 1 = muy variado). */
  jitter: number;
  gain: number;
}

export const DEFAULT_ASCII_SETTINGS: AsciiSettings = {
  cols: 0,
  brightness: 1.15,
  contrast: 1.35,
  jitter: 0.6,
  gain: 1.1,
};

/** Píxeles de ancho por celda de carácter cuando la rejilla es automática (~91x32 en 1280x720). */
const AUTO_CELL_PX = 14.0;
const MIN_COLS = 32;
const MAX_COLS = 112;
const CAMERA_NEAR = 0.1;
const CAMERA_FAR = 110;
/** Más lejos que esto, cada glifo ocupa 2x2 celdas (textura media). */
const COARSE_DIST = 20.0;
/** Más lejos que esto, cada glifo ocupa 3x3 celdas (letras del fondo). */
const FAR_DIST = 45.0;
/** Subceldas de la escena por celda ASCII para conservar detalle fino. */
const SCENE_SUPERSAMPLE = 4;

const VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
precision highp float;
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform sampler2D tAtlas;
uniform sampler2D tRamp;
uniform vec2 uGrid;
uniform float uNear;
uniform float uFar;
uniform float uAtlasCols;
uniform float uAtlasRows;
uniform float uRampRows;
uniform float uBrightness;
uniform float uContrast;
uniform float uJitter;
uniform float uGain;
uniform float uCoarseDist;
uniform float uFarDist;
varying vec2 vUv;

const vec3 LUMW = vec3(0.2126, 0.7152, 0.0722);
const float SKY_DIST = 900.0;
/** Fila de la rampa de glifos reservada al cielo. */
const float SKY_ROW = 5.0;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float hueOf(vec3 c, out float sat, out float mx) {
  mx = max(c.r, max(c.g, c.b));
  float mn = min(c.r, min(c.g, c.b));
  float d = mx - mn;
  sat = mx > 1e-4 ? d / mx : 0.0;
  if (d < 1e-4) return 0.0;
  float h;
  if (mx == c.r) h = mod((c.g - c.b) / d + 6.0, 6.0);
  else if (mx == c.g) h = (c.b - c.r) / d + 2.0;
  else h = (c.r - c.g) / d + 4.0;
  return h / 6.0;
}

float depthDist(vec2 uv) {
  float raw = texture2D(tDepth, uv).r;
  if (raw > 0.9995) return SKY_DIST;
  float ndc = raw * 2.0 - 1.0;
  float viewZ = 2.0 * uNear * uFar / (uFar + uNear - ndc * (uFar - uNear));
  return -viewZ;
}

float distAtCell(vec2 c, vec2 grid) {
  return depthDist((c + 0.5) / grid);
}

/** La escena se renderiza en espacio lineal: se pasa a espacio de pantalla. */
vec3 toScreen(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(0.4545));
}

float glyphCov(float gi, vec2 f, float shift) {
  // Desplazamiento horizontal por celda: evita que los trazos verticales de filas
  // consecutivas se alineen y parezcan rayas continuas.
  f.x = fract(f.x + shift);
  float ax = mod(gi, uAtlasCols);
  float ay = floor(gi / uAtlasCols);
  vec2 auv = vec2((ax + f.x) / uAtlasCols, (ay + 1.0 - f.y) / uAtlasRows);
  return texture2D(tAtlas, auv).r;
}

float pickGlyph(float t, float row) {
  vec2 ruv = vec2(clamp(t, 0.002, 0.998), (row + 0.5) / uRampRows);
  return floor(texture2D(tRamp, ruv).r * 255.0 + 0.5);
}

void main() {
  vec2 g = vUv * uGrid;
  vec2 cell0 = floor(g);
  float dCell = distAtCell(cell0, uGrid);

  // Cielo: renglones de letras grandes, con huecos negros entre palabras y filas.
  if (dCell > SKY_DIST) {
    vec2 sg = g / 3.0;
    vec2 sc = floor(sg);
    vec2 sf = fract(sg);
    float band = hash21(vec2(floor(sc.y * 0.5), 4.3));
    float word = vnoise(vec2(sc.x * 0.12 + floor(sc.y * 0.5) * 0.37, floor(sc.y * 0.5) * 0.83 + 1.4));
    float rowOn = step(0.28, hash21(vec2(floor(sc.y * 0.5), 1.1)));
    float tS = smoothstep(0.34, 0.78, word) * (0.5 + 0.5 * band) * rowOn;
    float gi = pickGlyph(0.34 + 0.64 * hash21(sc + 7.0), SKY_ROW);
    float cov = glyphCov(gi, sf, 0.0);
    vec3 sky = mix(vec3(0.34, 0.33, 0.5), vec3(0.88, 0.86, 1.0), clamp(tS * 1.2, 0.0, 1.0));
    vec3 outCol = sky * uGain * cov * (0.45 + 0.75 * tS) + sky * 0.012 * tS;
    gl_FragColor = vec4(min(outCol, vec3(1.0)), 1.0);
    return;
  }

  // Escala tipográfica por capas de distancia: 1, 2x2 o 3x3 celdas por glifo.
  float k = 1.0;
  if (dCell > uCoarseDist) k = 2.0;
  if (dCell > uFarDist) k = 3.0;
  vec2 grid = uGrid / k;
  vec2 bg = g / k;
  vec2 cell = floor(bg);
  vec2 frac = fract(bg);

  // Cinco tomas dentro de la celda efectiva: centro y cuatro esquinas.
  vec2 base = (cell + 0.5) / grid;
  vec2 h = vec2(0.34, 0.34) / grid;
  vec3 s0 = toScreen(texture2D(tScene, base).rgb);
  vec3 s1 = toScreen(texture2D(tScene, base + vec2(-h.x, -h.y)).rgb);
  vec3 s2 = toScreen(texture2D(tScene, base + vec2(h.x, -h.y)).rgb);
  vec3 s3 = toScreen(texture2D(tScene, base + vec2(-h.x, h.y)).rgb);
  vec3 s4 = toScreen(texture2D(tScene, base + vec2(h.x, h.y)).rgb);
  vec3 avg = (s0 * 2.0 + s1 + s2 + s3 + s4) / 6.0;

  float l0 = dot(s0, LUMW);
  float l1 = dot(s1, LUMW);
  float l2 = dot(s2, LUMW);
  float l3 = dot(s3, LUMW);
  float l4 = dot(s4, LUMW);
  float lAvg = dot(avg, LUMW);
  float lMax = max(l0, max(max(l1, l2), max(l3, l4)));
  float lMin = min(l0, min(min(l1, l2), min(l3, l4)));
  float spread = lMax - lMin;

  // Chispas y brillos pequeños se conservan: mezcla de media y máximo.
  vec3 col = avg;
  float lumMix = mix(lAvg, lMax, 0.4);
  if (lAvg > 1e-5) col *= lumMix / lAvg;

  float sat;
  float mx;
  float hue = hueOf(col, sat, mx);
  float group = 0.0;
  if (sat > 0.14) {
    if (hue < 0.12 || hue > 0.95) group = 1.0;   // cálido: ventanas, chispas, madera
    else if (hue < 0.52) group = 2.0;             // vegetación: verdes y cianes
    else if (hue < 0.64) group = 4.0;             // azul: agua, hierba fría
    else if (hue < 0.95) group = 3.0;             // violeta/lavanda: casa, valla, suelo
  }

  // Contorno: un salto de profundidad marca el borde del objeto y oscurece lo de detrás.
  float dist = depthDist(base);
  float dL = distAtCell(cell + vec2(-1.0, 0.0), grid);
  float dR = distAtCell(cell + vec2(1.0, 0.0), grid);
  float dU = distAtCell(cell + vec2(0.0, 1.0), grid);
  float dD = distAtCell(cell + vec2(0.0, -1.0), grid);
  float rim = clamp((abs(dL - dR) + abs(dU - dD)) * 0.3, 0.0, 1.0);
  float dNear = min(min(dL, dR), min(dU, dD));
  float occl = smoothstep(0.3, 1.2, dist - dNear);

  // Contorno por luminancia: el borde oscuro que separa la figura del fondo.
  float lum = dot(avg, LUMW);
  float lumL = dot(texture2D(tScene, (cell + vec2(-1.0, 0.0) + 0.5) / grid).rgb, LUMW);
  float lumR = dot(texture2D(tScene, (cell + vec2(1.0, 0.0) + 0.5) / grid).rgb, LUMW);
  float lumU = dot(texture2D(tScene, (cell + vec2(0.0, 1.0) + 0.5) / grid).rgb, LUMW);
  float lumD = dot(texture2D(tScene, (cell + vec2(0.0, -1.0) + 0.5) / grid).rgb, LUMW);
  float lumMaxN = max(max(lumL, lumR), max(lumU, lumD));
  float edge = smoothstep(0.10, 0.32, lumMaxN - lum);

  float nearK = 1.0 - smoothstep(4.0, 22.0, dist);

  // Densidad: luminosidad + relieve dentro de la celda + textura del material.
  // Las zonas oscuras quedan vacías (espacio) para que la figura y los objetos se lean.
  float t = clamp(lum * uBrightness, 0.0, 1.0);
  t = pow(t, 0.85);
  t = clamp((t - 0.5) * uContrast + 0.5, 0.0, 1.0);
  t += clamp(spread * 0.8, 0.0, 0.22);
  float grain = vnoise(cell * vec2(0.12, 0.31) + 5.0) * 0.6 + vnoise(cell * 0.87 + 11.0) * 0.4;
  t += (grain - 0.5) * 0.18 * uJitter;
  // Ruido por celda: rompe las columnas de glifos iguales, sin convertir la trama en ruido.
  t += (hash21(cell * vec2(1.37, 2.11) + 3.7) - 0.5) * 0.1 * uJitter;
  t += rim * 0.1;
  t *= 1.0 - 0.75 * occl;
  t *= 1.0 - 0.5 * edge;
  // Lo muy claro (figura, ventanas) sube a lo más alto, con variación por celda para
  // que la figura tenga textura interna (letras y signos densos) en vez de un bloque liso.
  float bright = smoothstep(0.5, 0.8, lum);
  t = max(t, bright * (0.62 + 0.38 * hash21(cell * vec2(0.73, 1.41) + 17.2)));
  // Claras entre caracteres en las zonas no brillantes: filas de signos con aire,
  // como en la referencia; la figura y lo muy claro siguen llenos.
  float gap = vnoise(vec2(cell.x * 0.5, cell.y * 1.35) + 2.0);
  t *= mix(smoothstep(0.14, 0.34, gap), 1.0, bright);
  t = clamp(t, 0.0, 1.0);

  float gi = pickGlyph(t, group);
  float cov = glyphCov(gi, frac, (hash21(cell * vec2(2.71, 1.93) + 9.1) - 0.5) * 0.34 * uJitter);

  // Color: trama gris/blanca hecha de glifos; los acentos saturados (ventanas, valla, árbol,
  // chispas) conservan su color. El brillo del glifo sale de la densidad t, no del color.
  vec3 cnorm = col / max(mx, 1e-4);
  float keep = smoothstep(0.32, 0.58, sat);
  vec3 inkHue = mix(vec3(1.0), cnorm, keep);
  // Tinte lavanda suave en la trama neutra, como en la referencia.
  inkHue *= mix(vec3(0.86, 0.84, 0.98), vec3(1.0), smoothstep(0.25, 0.55, sat));
  // Brillo del glifo según la luz real de la superficie: el personaje (lum alta) queda
  // blanco y el fondo en grises más apagados.
  float inkLum = mix(0.22, 1.15, clamp(lum * 1.25, 0.0, 1.0)) * (1.0 + 0.35 * nearK);
  vec3 glow = inkHue * 0.03 * t;
  vec3 outCol = inkHue * inkLum * uGain * cov * (0.9 + 0.2 * nearK) * (1.0 - 0.7 * occl) * (1.0 - 0.7 * edge) + glow;

  gl_FragColor = vec4(min(outCol, vec3(1.0)), 1.0);
}
`;

export class AsciiRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly settings: AsciiSettings;
  atlas: GlyphAtlas;

  private sceneTarget: THREE.WebGLRenderTarget;
  private postScene: THREE.Scene;
  private postCamera: THREE.OrthographicCamera;
  private postMaterial: THREE.ShaderMaterial;
  private width = 1;
  private height = 1;
  private gridCols = 100;
  private gridRows = 60;

  constructor(canvas: HTMLCanvasElement, settings: AsciiSettings = { ...DEFAULT_ASCII_SETTINGS }) {
    this.settings = settings;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 1);

    this.atlas = createGlyphAtlas();

    this.sceneTarget = this.createTarget(2, 2);
    this.postMaterial = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tScene: { value: this.sceneTarget.texture },
        tDepth: { value: this.sceneTarget.depthTexture },
        tAtlas: { value: this.atlas.texture },
        tRamp: { value: this.atlas.rampTexture },
        uGrid: { value: new THREE.Vector2(100, 60) },
        uNear: { value: CAMERA_NEAR },
        uFar: { value: CAMERA_FAR },
        uAtlasCols: { value: this.atlas.atlasCols },
        uAtlasRows: { value: this.atlas.atlasRows },
        uRampRows: { value: this.atlas.rampRows },
        uBrightness: { value: settings.brightness },
        uContrast: { value: settings.contrast },
        uJitter: { value: settings.jitter },
        uGain: { value: settings.gain },
        uCoarseDist: { value: COARSE_DIST },
        uFarDist: { value: FAR_DIST },
      },
    });
    this.postScene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMaterial);
    quad.frustumCulled = false;
    this.postScene.add(quad);
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  private createTarget(width: number, height: number): THREE.WebGLRenderTarget {
    const depthTexture = new THREE.DepthTexture(width, height);
    depthTexture.type = THREE.UnsignedIntType;
    depthTexture.format = THREE.DepthFormat;
    depthTexture.minFilter = THREE.NearestFilter;
    depthTexture.magFilter = THREE.NearestFilter;
    const target = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
      depthTexture,
    });
    target.texture.colorSpace = THREE.SRGBColorSpace;
    return target;
  }

  get cols(): number {
    return this.gridCols;
  }

  get rows(): number {
    return this.gridRows;
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  /** Ajusta el lienzo al tamaño CSS indicado y recalcula la rejilla ASCII. */
  resize(width: number, height: number): void {
    if (width < 1 || height < 1) {
      return;
    }
    this.width = width;
    this.height = height;
    this.renderer.setSize(Math.round(width), Math.round(height), false);

    const autoCols = Math.max(MIN_COLS, Math.min(MAX_COLS, Math.round(width / AUTO_CELL_PX)));
    const cols = this.settings.cols > 0 ? this.settings.cols : autoCols;
    const rows = Math.max(24, Math.min(360, Math.round((cols * (height / width)) / CELL_ASPECT)));

    if (cols !== this.gridCols || rows !== this.gridRows) {
      this.gridCols = cols;
      this.gridRows = rows;
      const rw = cols * SCENE_SUPERSAMPLE;
      const rh = rows * SCENE_SUPERSAMPLE;
      this.sceneTarget.dispose();
      this.sceneTarget = this.createTarget(rw, rh);
      this.postMaterial.uniforms['tScene'].value = this.sceneTarget.texture;
      this.postMaterial.uniforms['tDepth'].value = this.sceneTarget.depthTexture;
      this.postMaterial.uniforms['uGrid'].value.set(cols, rows);
    }
  }

  /** Cambia la resolución fija de columnas (0 = automática según ancho). */
  setCols(cols: number): void {
    this.settings.cols = Math.max(0, Math.round(cols));
    this.gridCols = 0;
    this.resize(this.width, this.height);
  }

  syncSettings(): void {
    const u = this.postMaterial.uniforms;
    u['uBrightness'].value = this.settings.brightness;
    u['uContrast'].value = this.settings.contrast;
    u['uJitter'].value = this.settings.jitter;
    u['uGain'].value = this.settings.gain;
  }

  /** Renderiza la escena Three.js y la convierte en caracteres ASCII. */
  render(scene: THREE.Scene, camera: THREE.Camera): void {
    this.renderer.setRenderTarget(this.sceneTarget);
    this.renderer.clear();
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.clear();
    this.renderer.render(this.postScene, this.postCamera);
  }

  dispose(): void {
    this.sceneTarget.dispose();
    this.atlas.texture.dispose();
    this.atlas.rampTexture.dispose();
    this.postMaterial.dispose();
    this.renderer.dispose();
  }
}
