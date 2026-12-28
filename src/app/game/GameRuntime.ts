import { AsciiRenderer, DEFAULT_ASCII_SETTINGS, type AsciiSettings } from './AsciiRenderer';
import { SceneManager } from './SceneManager';
import { PlayerController } from './PlayerController';
import { CameraController } from './CameraController';
import { InputManager, type DebugAction } from './InputManager';
import { DebugPanel } from './DebugPanel';
import { buildColliders } from './terrain';

/** Une todos los sistemas: bucle de juego, entrada, cámara, personaje y render ASCII. */
export class GameRuntime {
  readonly ascii: AsciiRenderer;
  private readonly sceneManager: SceneManager;
  private readonly player: PlayerController;
  private readonly cameraController: CameraController;
  private readonly input: InputManager;
  private readonly debugPanel: DebugPanel;
  private readonly canvas: HTMLCanvasElement;
  private readonly resizeObserver: ResizeObserver;
  private readonly onWindowResize: () => void;

  private readonly colliders = buildColliders();
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private fpsAccumulator = 0;
  private fpsFrames = 0;
  private fps = 0;
  private frameMs = 0;
  private disposed = false;
  private lastHudUpdate = 0;

  constructor(canvas: HTMLCanvasElement, overlay: HTMLElement, settings: AsciiSettings = { ...DEFAULT_ASCII_SETTINGS }) {
    this.canvas = canvas;
    this.ascii = new AsciiRenderer(canvas, settings);
    this.sceneManager = new SceneManager();
    this.player = new PlayerController(this.sceneManager.scene, this.colliders);
    this.cameraController = new CameraController(16 / 9);
    this.input = new InputManager(window);
    this.debugPanel = new DebugPanel(overlay);

    this.onWindowResize = () => this.resize();
    window.addEventListener('resize', this.onWindowResize);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);

    this.resize();
    this.cameraController.update(0.016, this.player.motion.x, this.player.motion.y, this.player.motion.z, this.colliders);
    this.loop = this.loop.bind(this);
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
    // Acceso de depuración y para las comprobaciones automáticas del navegador.
    (window as unknown as { __asciiSandbox?: GameRuntime }).__asciiSandbox = this;
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const width = rect.width || window.innerWidth;
    const height = rect.height || window.innerHeight;
    this.ascii.resize(width, height);
    this.cameraController.resize(width / height);
  }

  private handleAction(action: DebugAction): void {
    const cam = this.cameraController;
    switch (action) {
      case 'toggleHelp':
        this.debugPanel.toggleHelp();
        break;
      case 'togglePanel':
        this.debugPanel.togglePanel();
        break;
      case 'reset':
        this.player.reset();
        cam.reset();
        break;
      case 'camCloser':
        cam.distance = Math.max(4, cam.distance - 1);
        break;
      case 'camFarther':
        cam.distance = Math.min(24, cam.distance + 1);
        break;
      case 'camUp':
        cam.elevation = Math.min(1.35, cam.elevation + 0.06);
        break;
      case 'camDown':
        cam.elevation = Math.max(0.16, cam.elevation - 0.06);
        break;
      case 'camLeft':
        cam.azimuth -= 0.09;
        break;
      case 'camRight':
        cam.azimuth += 0.09;
        break;
      case 'densityUp': {
        const next = (this.ascii.cols + 8) % 256;
        this.ascii.setCols(Math.min(240, next === 0 ? 240 : next));
        break;
      }
      case 'densityDown':
        this.ascii.setCols(Math.max(48, this.ascii.cols - 8));
        break;
      case 'densityAuto':
        this.ascii.setCols(0);
        break;
    }
  }

  /** Ajustes de cámara para las capturas comparativas. */
  setDebugCamera(opts: { distance?: number; elevation?: number; azimuth?: number }): void {
    const cam = this.cameraController;
    if (opts.distance !== undefined) cam.distance = opts.distance;
    if (opts.elevation !== undefined) cam.elevation = opts.elevation;
    if (opts.azimuth !== undefined) cam.azimuth = opts.azimuth;
  }

  /** Coloca al personaje en un punto (comprobaciones y capturas). */
  teleport(x: number, z: number, yaw?: number): void {
    const m = this.player.motion;
    m.x = x;
    m.z = z;
    m.vx = 0;
    m.vz = 0;
    m.vy = 0;
    m.y = 0;
    m.onGround = true;
    if (yaw !== undefined) m.yaw = yaw;
    this.player.snapToTerrain();
  }

  /** Controles táctiles para móvil. */
  touchMove(x: number, z: number): void {
    this.input.setTouchMove(x, z);
  }

  touchRun(run: boolean): void {
    this.input.setTouchRun(run);
  }

  touchJump(): void {
    this.input.queueJump();
  }

  private loop(now: number): void {
    if (this.disposed) {
      return;
    }
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    // Límite de delta: tras cambiar de pestaña, el primer fotograma no puede dar un salto enorme.
    const dt = Math.min(0.05, Math.max(0.0005, rawDt));
    this.elapsed += dt;
    this.frameMs = rawDt * 1000;

    for (const action of this.input.consumeActions()) {
      this.handleAction(action);
    }

    const raw = this.input.read();
    this.player.update(dt, this.elapsed, raw, this.cameraController.azimuth);
    const m = this.player.motion;
    this.cameraController.update(dt, m.x, m.y, m.z, this.colliders);
    const wind = this.sceneManager.update(dt, this.elapsed, m.x, m.y, m.z);

    this.ascii.syncSettings();
    this.ascii.render(this.sceneManager.scene, this.cameraController.camera);

    // FPS y HUD con actualización limitada a ~8 Hz.
    this.fpsAccumulator += rawDt;
    this.fpsFrames++;
    if (this.fpsAccumulator >= 0.5) {
      this.fps = this.fpsFrames / this.fpsAccumulator;
      this.fpsAccumulator = 0;
      this.fpsFrames = 0;
    }
    if (this.elapsed - this.lastHudUpdate > 0.12) {
      this.lastHudUpdate = this.elapsed;
      this.debugPanel.update(
        {
          fps: this.fps,
          x: m.x,
          y: m.y,
          z: m.z,
          speed: m.speed,
          state: m.state,
          onGround: m.onGround,
          vy: m.vy,
          cols: this.ascii.cols,
          rows: this.ascii.rows,
          animated: this.sceneManager.animatedCount,
          wind,
        },
        this.frameMs,
      );
    }
  }

  /** Estado actual para las comprobaciones del navegador. */
  inspect(): Record<string, unknown> {
    const m = this.player.motion;
    return {
      x: m.x,
      y: m.y,
      z: m.z,
      speed: m.speed,
      state: m.state,
      onGround: m.onGround,
      yaw: m.yaw,
      camera: {
        azimuth: this.cameraController.azimuth,
        elevation: this.cameraController.elevation,
        distance: this.cameraController.distance,
        x: this.cameraController.camera.position.x,
        y: this.cameraController.camera.position.y,
        z: this.cameraController.camera.position.z,
      },
      cols: this.ascii.cols,
      rows: this.ascii.rows,
      fps: this.fps,
      animated: this.sceneManager.animatedCount,
      wind: this.sceneManager.weather.wind,
      triangles: this.ascii.renderer.info.render.triangles,
      calls: this.ascii.renderer.info.render.calls,
    };
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onWindowResize);
    this.resizeObserver.disconnect();
    this.input.dispose();
    this.debugPanel.dispose();
    this.player.model.dispose();
    this.sceneManager.dispose();
    this.ascii.dispose();
  }
}
