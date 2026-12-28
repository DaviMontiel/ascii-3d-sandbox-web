export type DebugAction =
  | 'toggleHelp'
  | 'togglePanel'
  | 'reset'
  | 'camCloser'
  | 'camFarther'
  | 'camUp'
  | 'camDown'
  | 'camLeft'
  | 'camRight'
  | 'densityUp'
  | 'densityDown'
  | 'densityAuto';

export interface MoveInputRaw {
  x: number;
  z: number;
  run: boolean;
  jump: boolean;
}

/** Teclado, controles táctiles y teclas de depuración. */
export class InputManager {
  private readonly keys = new Set<string>();
  private jumpQueued = false;
  private touchX = 0;
  private touchZ = 0;
  private touchRun = false;
  private readonly pendingActions: DebugAction[] = [];
  private readonly listeners: Array<{ target: EventTarget; type: string; handler: EventListener }> = [];

  constructor(target: Window) {
    this.bind(target, 'keydown', (event) => this.onKeyDown(event as KeyboardEvent));
    this.bind(target, 'keyup', (event) => this.onKeyUp(event as KeyboardEvent));
    this.bind(target, 'blur', () => {
      this.keys.clear();
      this.touchRun = false;
    });
  }

  private bind(target: EventTarget, type: string, handler: (event: Event) => void): void {
    const wrapped = handler as EventListener;
    target.addEventListener(type, wrapped);
    this.listeners.push({ target, type, handler: wrapped });
  }

  private actionFor(code: string): DebugAction | null {
    switch (code) {
      case 'KeyH':
        return 'toggleHelp';
      case 'KeyP':
        return 'togglePanel';
      case 'KeyR':
        return 'reset';
      case 'KeyZ':
        return 'camCloser';
      case 'KeyX':
        return 'camFarther';
      case 'KeyC':
        return 'camUp';
      case 'KeyV':
        return 'camDown';
      case 'KeyQ':
        return 'camLeft';
      case 'KeyE':
        return 'camRight';
      case 'BracketRight':
        return 'densityUp';
      case 'BracketLeft':
        return 'densityDown';
      case 'KeyB':
        return 'densityAuto';
      default:
        return null;
    }
  }

  private onKeyDown(event: KeyboardEvent): void {
    const code = event.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      event.preventDefault();
    }
    if (event.repeat) {
      return;
    }
    const action = this.actionFor(code);
    if (action) {
      this.pendingActions.push(action);
      return;
    }
    if (code === 'Space') {
      this.jumpQueued = true;
      return;
    }
    this.keys.add(code);
  }

  private onKeyUp(event: KeyboardEvent): void {
    this.keys.delete(event.code);
  }

  /** Teclas de depuración acumuladas desde el último fotograma. */
  consumeActions(): DebugAction[] {
    return this.pendingActions.splice(0, this.pendingActions.length);
  }

  /** Movimiento táctil (palanca virtual) y botones. */
  setTouchMove(x: number, z: number): void {
    this.touchX = x;
    this.touchZ = z;
  }

  setTouchRun(run: boolean): void {
    this.touchRun = run;
  }

  queueJump(): void {
    this.jumpQueued = true;
  }

  read(): MoveInputRaw {
    const k = this.keys;
    let x = 0;
    let z = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) z -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) z += 1;

    x += this.touchX;
    z += this.touchZ;
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    const run = k.has('ShiftLeft') || k.has('ShiftRight') || this.touchRun;
    const jump = this.jumpQueued;
    this.jumpQueued = false;
    return { x, z, run, jump };
  }

  dispose(): void {
    for (const l of this.listeners) {
      l.target.removeEventListener(l.type, l.handler);
    }
    this.listeners.length = 0;
    this.keys.clear();
  }
}
