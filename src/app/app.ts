import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, signal, viewChild } from '@angular/core';
import { GameRuntime } from './game/GameRuntime';

/** Aplicación: un lienzo a pantalla completa, el HUD de depuración y los controles táctiles. */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <canvas #canvas class="ascii-canvas"></canvas>
    <div #overlay class="overlay"></div>

    <div class="touch-ui" [class.active]="touchVisible()">
      <div
        #stick
        class="stick"
        aria-label="Palanca de movimiento"
        (pointerdown)="stickDown($event)"
        (pointermove)="stickMove($event)"
        (pointerup)="stickUp($event)"
        (pointercancel)="stickUp($event)"
      >
        <div class="stick-knob" [style.transform]="knobTransform()"></div>
      </div>
      <div class="touch-buttons">
        <button
          type="button"
          class="touch-btn run"
          (pointerdown)="runDown($event)"
          (pointerup)="runUp($event)"
          (pointercancel)="runUp($event)"
          (pointerleave)="runUp($event)"
        >
          CORRER
        </button>
        <button type="button" class="touch-btn jump" (pointerdown)="jumpDown($event)">SALTAR</button>
      </div>
    </div>
  `,
})
export class AppComponent implements AfterViewInit, OnDestroy {
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly overlayRef = viewChild.required<ElementRef<HTMLDivElement>>('overlay');
  private readonly stickRef = viewChild.required<ElementRef<HTMLDivElement>>('stick');

  private runtime: GameRuntime | null = null;
  private readonly stickPointerId = { value: -1 };

  readonly touchVisible = signal(false);
  readonly knobTransform = signal('translate(0px, 0px)');

  ngAfterViewInit(): void {
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    this.touchVisible.set(coarse);
    this.runtime = new GameRuntime(this.canvasRef().nativeElement, this.overlayRef().nativeElement);
  }

  ngOnDestroy(): void {
    this.runtime?.dispose();
    this.runtime = null;
  }

  stickDown(event: PointerEvent): void {
    this.stickPointerId.value = event.pointerId;
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    this.stickMove(event);
  }

  stickMove(event: PointerEvent): void {
    if (this.stickPointerId.value !== event.pointerId) {
      return;
    }
    const rect = this.stickRef().nativeElement.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const max = rect.width / 2 - 18;
    let dx = event.clientX - cx;
    let dy = event.clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    this.knobTransform.set(`translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`);
    const nx = dx / max;
    const ny = dy / max;
    // Arriba en pantalla = avanzar (z negativa).
    this.runtime?.touchMove(nx, ny);
  }

  stickUp(event: PointerEvent): void {
    if (this.stickPointerId.value !== event.pointerId) {
      return;
    }
    this.stickPointerId.value = -1;
    this.knobTransform.set('translate(0px, 0px)');
    this.runtime?.touchMove(0, 0);
  }

  runDown(event: Event): void {
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture?.(1);
    this.runtime?.touchRun(true);
  }

  runUp(event: Event): void {
    event.preventDefault();
    this.runtime?.touchRun(false);
  }

  jumpDown(event: Event): void {
    event.preventDefault();
    this.runtime?.touchJump();
  }
}
