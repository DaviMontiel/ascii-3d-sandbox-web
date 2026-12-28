export interface DebugStats {
  fps: number;
  x: number;
  y: number;
  z: number;
  speed: number;
  state: string;
  onGround: boolean;
  vy: number;
  cols: number;
  rows: number;
  animated: number;
  wind: number;
}

const STATE_LABEL: Record<string, string> = {
  idle: 'quieto',
  walk: 'caminando',
  run: 'corriendo',
  jump: 'saltando',
  fall: 'cayendo',
  land: 'aterrizando',
};

/** Panel de depuración y ayuda de teclas. DOM mínimo, fuera del bucle de Angular. */
export class DebugPanel {
  private readonly panel: HTMLDivElement;
  private readonly help: HTMLDivElement;
  private readonly stats: HTMLPreElement;
  private visible = true;
  private helpVisible = true;

  constructor(container: HTMLElement) {
    this.panel = document.createElement('div');
    this.panel.className = 'hud-panel';
    this.stats = document.createElement('pre');
    this.panel.appendChild(this.stats);

    this.help = document.createElement('div');
    this.help.className = 'hud-help';
    this.help.innerHTML = [
      '<b>W A S D</b> moverse · <b>SHIFT</b> correr · <b>ESPACIO</b> saltar',
      '<b>Q / E</b> girar cámara · <b>Z / X</b> distancia · <b>C / V</b> altura',
      '<b>[ ]</b> densidad ASCII · <b>H</b> ayuda · <b>P</b> panel · <b>R</b> reiniciar',
    ].join('<br>');

    container.appendChild(this.panel);
    container.appendChild(this.help);
  }

  update(s: DebugStats, frameMs: number): void {
    const jump = s.onGround ? 'en suelo' : s.vy > 0.8 ? 'subiendo' : 'bajando';
    this.stats.textContent =
      `FPS ${s.fps.toFixed(0)} (${frameMs.toFixed(1)} ms)\n` +
      `POS ${s.x.toFixed(1)} / ${s.y.toFixed(2)} / ${s.z.toFixed(1)}\n` +
      `VEL ${s.speed.toFixed(2)} m/s · ${STATE_LABEL[s.state] ?? s.state}\n` +
      `SALTO ${jump} (vy ${s.vy.toFixed(1)})\n` +
      `ASCII ${s.cols}×${s.rows}\n` +
      `ANIMADOS ${s.animated} · viento ${s.wind.toFixed(2)}`;
  }

  togglePanel(): void {
    this.visible = !this.visible;
    this.panel.style.display = this.visible ? 'block' : 'none';
  }

  toggleHelp(): void {
    this.helpVisible = !this.helpVisible;
    this.help.style.display = this.helpVisible ? 'block' : 'none';
  }

  dispose(): void {
    this.panel.remove();
    this.help.remove();
  }
}
