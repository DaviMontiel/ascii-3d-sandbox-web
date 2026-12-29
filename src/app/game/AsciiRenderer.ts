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
  brightness: 1.5,
  contrast: 1.3,
  jitter: 0.38,
  gain: 1.15,
};

/** Píxeles de ancho por celda nominal cuando la rejilla es automática (~91x32 en 1280x720). */
const AUTO_CELL_PX = 14.0;
const MIN_COLS = 32;
const MAX_COLS = 112;
/** Lado de la celda ASCII en el mundo, en metros: los glifos van pegados a las superficies. */
const CELL_WORLD = 0.14;
/** Caracteres nominales por fila cuando el ajuste es automático (referencia para la densidad). */
const AUTO_REF_COLS = 91;
const CAMERA_NEAR = 0.1;
const CAMERA_FAR = 110;
/** Subceldas de la escena por celda nominal para conservar detalle fino. */
const SCENE_SUPERSAMPLE = 8;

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
uniform vec2 uTexel;
uniform float uNear;
uniform float uFar;
uniform float uAtlasCols;
uniform float uAtlasRows;
uniform float uRampRows;
uniform float uBrightness;
uniform float uContrast;
uniform float uJitter;
uniform float uGain;
uniform float uCellWorld;
uniform mat4 uViewProj;
uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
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

float depthDist(vec2 uv) {
  float raw = texture2D(tDepth, uv).r;
  if (raw > 0.9995) return SKY_DIST;
  float ndc = raw * 2.0 - 1.0;
  float viewZ = 2.0 * uNear * uFar / (uFar + uNear - ndc * (uFar - uNear));
  return -viewZ;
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

/** Posición en el mundo de un píxel de pantalla a partir de su profundidad. */
vec3 worldAt(vec2 uv, float raw) {
  vec4 ndc = vec4(uv * 2.0 - 1.0, raw * 2.0 - 1.0, 1.0);
  vec4 wh = uInvViewProj * ndc;
  return wh.xyz / wh.w;
}

vec3 worldUV(vec2 uv) {
  return worldAt(uv, texture2D(tDepth, uv).r);
}

/** Color de la escena en el punto del mundo dado (proyectado a pantalla), o el reserva. */
vec3 sampleWorld(vec3 wp, vec3 fallback) {
  vec4 clip = uViewProj * vec4(wp, 1.0);
  if (clip.w <= 0.001) return fallback;
  vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
  if (uv.x < 0.002 || uv.x > 0.998 || uv.y < 0.002 || uv.y > 0.998) return fallback;
  float d = depthDist(uv);
  float distC = length(wp - uCamPos);
  // Si en ese píxel hay otra superficie delante o detrás, la muestra no sirve.
  if (abs(d - distC) > 0.6) return fallback;
  return toScreen(texture2D(tScene, uv).rgb);
}

void main() {
  float raw = texture2D(tDepth, vUv).r;
  vec3 wPos = worldAt(vUv, raw);

  // Cielo: letras grandes pegadas a la dirección del mundo, con huecos negros.
  if (raw > 0.9995) {
    vec3 dir = normalize(wPos - uCamPos);
    vec2 ss = vec2(atan(dir.x, dir.z) * 14.0, dir.y * 16.0);
    vec2 sc = floor(ss);
    vec2 sf = fract(ss);
    float band = hash21(vec2(floor(sc.y * 0.5), 4.3));
    float word = vnoise(vec2(sc.x * 0.12 + floor(sc.y * 0.5) * 0.37, floor(sc.y * 0.5) * 0.83 + 1.4));
    float rowOn = step(0.28, hash21(vec2(floor(sc.y * 0.5), 1.1)));
    float tS = smoothstep(0.34, 0.78, word) * (0.5 + 0.5 * band) * rowOn;
    float gi = pickGlyph(0.34 + 0.64 * hash21(sc + 7.0), SKY_ROW);
    float cov = glyphCov(gi, sf, 0.0);
    float ink = ((0.16 + 0.8 * tS) * cov + 0.008 * tS) * uGain;
    gl_FragColor = vec4(min(vec3(ink), vec3(1.0)), 1.0);
    return;
  }

  // Normal suavizada de la superficie: se toma sobre un radio de 5 px para que la hierba
  // y los detalles finos no rompan la rejilla de la superficie a la que pertenecen.
  vec2 rx = vec2(5.0 * uTexel.x, 0.0);
  vec2 ry = vec2(0.0, 5.0 * uTexel.y);
  vec3 dxw = worldUV(vUv + rx) - worldUV(vUv - rx);
  vec3 dyw = worldUV(vUv + ry) - worldUV(vUv - ry);
  vec3 nn = cross(dxw, dyw);
  float nl = length(nn);
  vec3 n = (nl > 1e-9 && nl < 1e4) ? nn / nl : vec3(0.0, 1.0, 0.0);
  vec3 an = abs(n);

  // Proyección triplanar: cada superficie lleva su propia rejilla de caracteres pegada.
  // En el suelo la celda es más larga en profundidad para que, vista en perspectiva,
  // el carácter conserve proporciones legibles (filas anchas y claras, como la referencia).
  const float GROUND_STRETCH = 2.0;
  vec2 puv;
  float axis;
  if (an.y >= an.x && an.y >= an.z) {
    puv = vec2(wPos.x, -wPos.z / GROUND_STRETCH);
    axis = 0.0;
  } else if (an.x >= an.z) {
    puv = wPos.zy;
    axis = 1.0;
  } else {
    puv = wPos.xy;
    axis = 2.0;
  }

  // Escalón de detalle: los glifos lejanos (menos de 11 px) crecen a 2x2, 4x4 u 8x8
  // celdas para que nunca se conviertan en puntos ilegibles.
  float footprint = max(fwidth(puv.x), fwidth(puv.y));
  float cs = uCellWorld;
  float pxPerCell = cs / max(footprint, 1e-5);
  cs *= exp2(clamp(ceil(log2(max(1.0, 11.0 / max(pxPerCell, 1e-5)))), 0.0, 3.0));

  vec2 cuv = puv / cs;
  vec2 cell = floor(cuv);
  vec2 local = fract(cuv);
  vec2 ctr = (cell + 0.5) * cs;

  // Centro de la celda en el mundo y ejes en el plano de la superficie.
  vec3 cw = wPos;
  vec3 ea;
  vec3 eb;
  if (axis < 0.5) {
    cw.x = ctr.x;
    cw.z = -ctr.y * GROUND_STRETCH;
    ea = vec3(1.0, 0.0, 0.0);
    eb = vec3(0.0, 0.0, GROUND_STRETCH);
  } else if (axis < 1.5) {
    cw.z = ctr.x;
    cw.y = ctr.y;
    ea = vec3(0.0, 0.0, 1.0);
    eb = vec3(0.0, 1.0, 0.0);
  } else {
    cw.x = ctr.x;
    cw.y = ctr.y;
    ea = vec3(1.0, 0.0, 0.0);
    eb = vec3(0.0, 1.0, 0.0);
  }

  // Tomar el color en el centro de la celda (y cuatro puntos alrededor) para que todos
  // los píxeles del glifo compartan la misma muestra y el carácter quede fijo al objeto.
  vec3 fallback = toScreen(texture2D(tScene, vUv).rgb);
  vec3 s0 = sampleWorld(cw, fallback);
  float off = cs * 0.3;
  vec3 s1 = sampleWorld(cw - ea * off, s0);
  vec3 s2 = sampleWorld(cw + ea * off, s0);
  vec3 s3 = sampleWorld(cw - eb * off, s0);
  vec3 s4 = sampleWorld(cw + eb * off, s0);
  vec3 avg = (s0 * 2.0 + s1 + s2 + s3 + s4) / 6.0;

  float lum = dot(avg, LUMW);
  float dist = length(wPos - uCamPos);
  float nearK = 1.0 - smoothstep(4.0, 22.0, dist);

  // Contorno: si un píxel vecino está bastante más lejos, este píxel está en el borde del
  // objeto (el umbral alto ignora la hierba y los detalles finos).
  float dC = depthDist(vUv);
  vec2 ex = vec2(3.0 * uTexel.x, 0.0);
  vec2 ey = vec2(0.0, 3.0 * uTexel.y);
  float dN = max(
    max(depthDist(vUv + ex), depthDist(vUv - ex)),
    max(depthDist(vUv + ey), depthDist(vUv - ey))
  );
  float edge = smoothstep(1.1, 2.4, dN - dC);

  // Densidad: luminosidad + textura por celda de mundo (fija a la superficie).
  float t = clamp(lum * uBrightness, 0.0, 1.0);
  t = pow(t, 0.85);
  t = clamp((t - 0.5) * uContrast + 0.5, 0.0, 1.0);
  float grain = vnoise(cell * vec2(0.21, 0.13) + 5.0 + axis * 3.0) * 0.6
    + vnoise(cell * 0.87 + 11.0 + axis * 2.0) * 0.4;
  t += (grain - 0.5) * 0.16 * uJitter;
  t += (hash21(cell * vec2(1.37, 2.11) + 3.7 + axis) - 0.5) * 0.1 * uJitter;
  // Lo muy claro (figura, ventanas) sube arriba, con variación por celda para que la
  // figura tenga letras densas y textura en vez de un bloque liso.
  float bright = smoothstep(0.5, 0.8, lum);
  t = max(t, bright * (0.62 + 0.38 * hash21(cell * vec2(0.73, 1.41) + 17.2)));
  // Claras entre caracteres en las zonas no brillantes: filas de signos con aire.
  float gap = vnoise(vec2(cell.x * 0.5, cell.y * 1.35) + 2.0 + axis * 5.0);
  t *= mix(smoothstep(0.08, 0.28, gap), 1.0, bright);
  t *= 1.0 - 0.5 * edge;
  // Techo algo por debajo de 1 para que la figura use letras densas variadas (# H N I 8)
  // y no solo los signos más pesados (@).
  t = clamp(t, 0.0, 0.93);

  float gi = pickGlyph(t, 0.0);
  float cov = glyphCov(gi, local, (hash21(cell * vec2(2.71, 1.93) + 9.1 + axis) - 0.5) * 0.3 * uJitter);

  // Todo sin color: glifos blancos y grises sobre negro, con brillo según la luz.
  float inkLum = mix(0.42, 1.12, clamp(lum * 1.25, 0.0, 1.0)) * (1.0 + 0.35 * nearK);
  float ink = inkLum * uGain * cov * (0.9 + 0.2 * nearK) * (1.0 - 0.7 * edge) + 0.03 * t;
  gl_FragColor = vec4(min(vec3(ink), vec3(1.0)), 1.0);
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
  private gridCols = 91;
  private gridRows = 32;
  private readonly viewProj = new THREE.Matrix4();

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
        uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
        uNear: { value: CAMERA_NEAR },
        uFar: { value: CAMERA_FAR },
        uAtlasCols: { value: this.atlas.atlasCols },
        uAtlasRows: { value: this.atlas.atlasRows },
        uRampRows: { value: this.atlas.rampRows },
        uBrightness: { value: settings.brightness },
        uContrast: { value: settings.contrast },
        uJitter: { value: settings.jitter },
        uGain: { value: settings.gain },
        uCellWorld: { value: CELL_WORLD },
        uViewProj: { value: new THREE.Matrix4() },
        uInvViewProj: { value: new THREE.Matrix4() },
        uCamPos: { value: new THREE.Vector3() },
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

  /** Ajusta el lienzo al tamaño CSS indicado y recalcula la rejilla nominal del HUD. */
  resize(width: number, height: number): void {
    if (width < 1 || height < 1) {
      return;
    }
    this.width = width;
    this.height = height;
    this.renderer.setSize(Math.round(width), Math.round(height), false);
    this.postMaterial.uniforms['uTexel'].value.set(1 / Math.round(width), 1 / Math.round(height));

    const autoCols = Math.max(MIN_COLS, Math.min(MAX_COLS, Math.round(width / AUTO_CELL_PX)));
    const cols = this.settings.cols > 0 ? this.settings.cols : autoCols;
    const rows = Math.max(24, Math.min(360, Math.round(cols * (height / width))));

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
    // La densidad manual (teclas [ y ]) agranda o encoge la celda en el mundo.
    this.postMaterial.uniforms['uCellWorld'].value = CELL_WORLD * (AUTO_REF_COLS / Math.max(1, cols));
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

  /** Renderiza la escena Three.js y la convierte en caracteres ASCII pegados al mundo. */
  render(scene: THREE.Scene, camera: THREE.Camera): void {
    this.renderer.setRenderTarget(this.sceneTarget);
    this.renderer.clear();
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.clear();

    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    const persp = camera as THREE.PerspectiveCamera;
    this.viewProj.multiplyMatrices(persp.projectionMatrix, camera.matrixWorldInverse);
    const u = this.postMaterial.uniforms;
    u['uViewProj'].value.copy(this.viewProj);
    u['uInvViewProj'].value.copy(this.viewProj).invert();
    u['uCamPos'].value.setFromMatrixPosition(camera.matrixWorld);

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
