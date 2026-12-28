import * as THREE from 'three';
import { createGlyphAtlas, type GlyphAtlas } from './GlyphAtlas';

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
  brightness: 1.65,
  contrast: 1.05,
  jitter: 0.6,
  gain: 1.25,
};

/** Píxeles de ancho por celda de carácter cuando la rejilla es automática. */
const AUTO_CELL_PX = 10.4;
const MIN_COLS = 72;
const MAX_COLS = 140;
const CELL_ASPECT = 1.55;
const CAMERA_NEAR = 0.1;
const CAMERA_FAR = 110;
/** Más cerca que esto, cada celda se divide en 2x2 glifos pequeños (figura protagonista). */
const FINE_DIST = 7.0;
/** Más lejos que esto, cada glifo ocupa 2x2 celdas (filas grandes del fondo). */
const COARSE_DIST = 26.0;
/** Subceldas de la escena por celda ASCII para conservar detalle fino. */
const SCENE_SUPERSAMPLE = 4;
/** Ancho mínimo de celda en píxeles para permitir la subdivisión fina. */
const FINE_MIN_CELL_PX = 6.5;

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
uniform float uFineDist;
uniform float uCoarseDist;
varying vec2 vUv;

const vec3 LUMW = vec3(0.2126, 0.7152, 0.0722);
const float SKY_DIST = 900.0;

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

void main() {
  vec2 g = vUv * uGrid;
  vec2 cell0 = floor(g);

  // Escala tipográfica según la distancia:
  //   cerca (< uFineDist): 2x2 glifos pequeños por celda (figura protagonista).
  //   normal: un glifo por celda.
  //   lejos (> uCoarseDist): un glifo grande ocupa 2x2 celdas (fondo).
  vec2 grid = uGrid;
  vec2 cell = cell0;
  vec2 frac = fract(g);
  float dBase = distAtCell(cell0, uGrid);
  if (dBase < uFineDist) {
    grid = uGrid * 2.0;
    vec2 fg = g * 2.0;
    cell = floor(fg);
    frac = fract(fg);
  } else if (dBase > uCoarseDist) {
    vec2 bg = g * 0.5;
    vec2 bc = floor(bg);
    float db = distAtCell(bc, uGrid * 0.5);
    if (db > uCoarseDist * 0.82) {
      grid = uGrid * 0.5;
      cell = bc;
      frac = fract(bg);
    }
  }

  // Cinco tomas dentro de la celda efectiva: centro y cuatro esquinas.
  vec2 base = (cell + 0.5) / grid;
  vec2 h = 0.36 / grid;
  vec3 s0 = texture2D(tScene, base).rgb;
  vec3 s1 = texture2D(tScene, base + vec2(-h.x, -h.y)).rgb;
  vec3 s2 = texture2D(tScene, base + vec2(h.x, -h.y)).rgb;
  vec3 s3 = texture2D(tScene, base + vec2(-h.x, h.y)).rgb;
  vec3 s4 = texture2D(tScene, base + vec2(h.x, h.y)).rgb;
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

  // Las chispas y puntos brillantes pequeños se conservan: mezcla media/máximo.
  vec3 col = avg;
  float lumMix = mix(lAvg, lMax, 0.42);
  if (lAvg > 1e-5) {
    col *= lumMix / lAvg;
  }

  float dist = depthDist(base);
  bool sky = dist > SKY_DIST;

  float sat;
  float mx;
  float hue = hueOf(col, sat, mx);
  float group = 0.0;
  if (sat > 0.16) {
    if (hue < 0.12 || hue > 0.95) group = 1.0;      // cálido: ventanas, chispas, madera
    else if (hue < 0.50) group = 2.0;                // vegetación: verdes y cianes
    else if (hue < 0.64) group = 4.0;                // azul: agua, hierba fría
    else if (hue < 0.92) group = 3.0;                // violeta/lavanda: suelo, casa, valla
    else group = 1.0;
  }

  col = max((col * uBrightness - 0.5) * uContrast + 0.5, 0.0);
  float lum = dot(col, LUMW);

  float nearK = 1.0 - smoothstep(8.0, 30.0, dist);

  // Densidad: luminosidad + relieve (variación dentro de la celda) + textura del material.
  float t = pow(clamp(lum, 0.0, 1.0), 0.8);
  t *= mix(0.9, 1.05, nearK);
  t *= 1.0 + clamp(spread * 2.0, 0.0, 0.55);
  float grain = vnoise(cell * vec2(0.05, 0.17) + 3.1);
  t *= mix(1.0, 0.82 + 0.36 * grain, 0.6);
  float n = hash21(cell + 17.0);
  t += (n - 0.5) * 0.10 * uJitter;

  // Silueta: un salto de profundidad entre celdas vecinas marca el contorno.
  float dL = distAtCell(cell + vec2(-1.0, 0.0), grid);
  float dR = distAtCell(cell + vec2(1.0, 0.0), grid);
  float dU = distAtCell(cell + vec2(0.0, 1.0), grid);
  float dD = distAtCell(cell + vec2(0.0, -1.0), grid);
  float rim = clamp((abs(dL - dR) + abs(dU - dD)) * 0.3, 0.0, 1.0);
  t += rim * 0.22;

  t = clamp(t, 0.0, 1.0);
  if (sky) {
    t = 0.0;
  } else {
    // Cualquier superficie tiene al menos un glifo de densidad media-baja: nunca quedan huecos negros.
    t = mix(0.14, 1.0, t);
  }

  float gi = floor(texture2D(tRamp, vec2(t, (group + 0.5) / uRampRows)).r * 255.0 + 0.5);
  float ax = mod(gi, uAtlasCols);
  float ay = floor(gi / uAtlasCols);

  // El atlas se dibuja de arriba abajo: se invierte la Y para que el glifo quede derecho.
  vec2 auv = vec2((ax + frac.x) / uAtlasCols, (ay + 1.0 - frac.y) / uAtlasRows);
  float cov = texture2D(tAtlas, auv).r;

  // Color del glifo: tono del material calmado hacia su luminosidad; el cálido mantiene fuerza.
  vec3 tint = mix(vec3(lum), col, 0.82);
  tint *= group == 1.0 ? 1.22 : 1.08;
  tint *= 1.0 + rim * 0.55;
  vec3 baseTint = max(pow(max(tint, 0.0), vec3(0.8)), vec3(0.05));
  vec3 outCol = baseTint * uGain * cov * (0.84 + 0.3 * nearK) + tint * 0.045;
  gl_FragColor = vec4(min(outCol, vec3(1.0)), 1.0);
}
`;

export class AsciiRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly settings: AsciiSettings;
  readonly atlas: GlyphAtlas;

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
        uFineDist: { value: FINE_DIST },
        uCoarseDist: { value: COARSE_DIST },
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
    const rows = Math.max(32, Math.min(260, Math.round((cols * (height / width)) / CELL_ASPECT)));

    // La subdivisión fina solo se activa si el glifo pequeño sigue siendo legible.
    const cellPx = width / cols;
    const fine = cellPx >= FINE_MIN_CELL_PX ? FINE_DIST : 0.0;
    this.postMaterial.uniforms['uFineDist'].value = fine;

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
