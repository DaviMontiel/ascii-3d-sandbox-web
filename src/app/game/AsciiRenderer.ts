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
  brightness: 1.85,
  contrast: 1.35,
  jitter: 0.65,
  gain: 1.45,
};

/** Píxeles de ancho por celda de carácter cuando la rejilla es automática. */
const AUTO_CELL_PX = 10.4;
const MIN_COLS = 72;
const MAX_COLS = 140;
const CELL_ASPECT = 1.55;
const CAMERA_NEAR = 0.1;
const CAMERA_FAR = 110;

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
uniform vec2 uSceneSize;
uniform float uNear;
uniform float uFar;
uniform float uAtlasCols;
uniform float uAtlasRows;
uniform float uRampRows;
uniform float uBrightness;
uniform float uContrast;
uniform float uJitter;
uniform float uGain;
varying vec2 vUv;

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

vec3 sampleCell(vec2 cell) {
  // Cuatro tomas dentro de la celda para conservar detalle fino (vallas, hierba).
  vec2 c = (cell + 0.5) / uGrid;
  vec2 h = 0.25 / uGrid;
  vec3 a = texture2D(tScene, c + vec2(-h.x, -h.y)).rgb;
  vec3 b = texture2D(tScene, c + vec2(h.x, -h.y)).rgb;
  vec3 d = texture2D(tScene, c + vec2(-h.x, h.y)).rgb;
  vec3 e = texture2D(tScene, c + vec2(h.x, h.y)).rgb;
  return (a + b + d + e) * 0.25;
}

void main() {
  vec2 cell = floor(vUv * uGrid);
  vec2 frac = fract(vUv * uGrid);

  vec3 base = sampleCell(cell);
  vec3 col = (base * uBrightness - 0.5) * uContrast + 0.5;
  col = max(col, 0.0);

  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));

  float sat;
  float mx;
  float hue = hueOf(base, sat, mx);

  // Grupo de color: cada material tiene su rampa de glifos.
  float group = 0.0;
  if (sat > 0.14) {
    if (hue < 0.13) group = 1.0;            // cálido: ventanas, chispas, madera
    else if (hue < 0.50) group = 2.0;       // vegetación: verdes y cianes
    else if (hue < 0.63) group = 4.0;       // azul: agua, pantalón
    else if (hue < 0.95) group = 3.0;       // violeta/lavanda: suelo, casa, valla
    else group = 1.0;
  }

  // Distancia del centro de la celda a la cámara, sacada de la profundidad.
  vec2 cc = (cell + 0.5) / uGrid;
  float rawDepth = texture2D(tDepth, cc).r;
  float ndc = rawDepth * 2.0 - 1.0;
  float viewZ = 2.0 * uNear * uFar / (uFar + uNear - ndc * (uFar - uNear));
  float dist = -viewZ;
  // Cerca: glifos sólidos y densos. Lejos: glifos escasos (- . ~).
  float nearK = 1.0 - smoothstep(8.0, 30.0, dist);
  float distK = mix(0.52, 1.18, nearK);

  // Densidad a partir de la luminosidad, con variación determinista por celda.
  float t = pow(clamp(lum, 0.0, 1.0), 0.55);
  float n = hash21(cell + 17.0);
  float jit = (n - 0.5) * 0.14 * uJitter;
  // La textura del material: manchas suaves y filas horizontales, no huecos aleatorios.
  float grain = vnoise(cell * vec2(0.055, 0.16) + 3.1);
  grain = mix(1.0, 0.78 + 0.5 * grain, 0.75);
  float band = sin(cell.y * 1.9 + n * 0.8) * 0.045 * uJitter;
  t = clamp(t * grain * distK + jit + band, 0.0, 1.0);
  if (lum < 0.012) t = 0.0;

  float gi = floor(texture2D(tRamp, vec2(t, (group + 0.5) / uRampRows)).r * 255.0 + 0.5);
  float ax = mod(gi, uAtlasCols);
  float ay = floor(gi / uAtlasCols);

  // El atlas se dibuja de arriba abajo: se invierte la Y para que el glifo quede derecho.
  vec2 auv = vec2((ax + frac.x) / uAtlasCols, (ay + 1.0 - frac.y) / uAtlasRows);
  float cov = texture2D(tAtlas, auv).r;

  // Color del glifo: mismo tono del material, algo más saturado y más vivo cerca.
  vec3 tint = max(mix(vec3(lum), col, group == 1.0 ? 1.25 : 0.82), 0.0);
  vec3 outCol = pow(tint, vec3(0.72)) * uGain * cov * (0.85 + 0.3 * nearK) + tint * 0.04;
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
        uSceneSize: { value: new THREE.Vector2(200, 120) },
        uNear: { value: CAMERA_NEAR },
        uFar: { value: CAMERA_FAR },
        uAtlasCols: { value: this.atlas.atlasCols },
        uAtlasRows: { value: this.atlas.atlasRows },
        uRampRows: { value: this.atlas.rampRows },
        uBrightness: { value: settings.brightness },
        uContrast: { value: settings.contrast },
        uJitter: { value: settings.jitter },
        uGain: { value: settings.gain },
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
    if (cols !== this.gridCols || rows !== this.gridRows) {
      this.gridCols = cols;
      this.gridRows = rows;
      const rw = cols * 2;
      const rh = rows * 2;
      this.sceneTarget.dispose();
      this.sceneTarget = this.createTarget(rw, rh);
      this.postMaterial.uniforms['tScene'].value = this.sceneTarget.texture;
      this.postMaterial.uniforms['tDepth'].value = this.sceneTarget.depthTexture;
      this.postMaterial.uniforms['uSceneSize'].value.set(rw, rh);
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
