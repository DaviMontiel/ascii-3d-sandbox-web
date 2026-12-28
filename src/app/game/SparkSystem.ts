import * as THREE from 'three';

interface Spark {
  /** Desplazamiento local respecto al punto de emisión (mano derecha del personaje). */
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phase: number;
  life: number;
  maxLife: number;
}

const COUNT = 84;
/** Zona de emisión: lado derecho del personaje, a la altura de la mano/abrigo. */
const EMIT_X = 0.52;
const EMIT_Y = 1.18;
const EMIT_Z = 0.12;

/**
 * Chispas cálidas alrededor del protagonista: ascuas que suben y se apagan.
 * Son puntos 3D aditivos; el renderizador ASCII las convierte en glifos naranjas
 * (* + x %), como los destellos de la referencia.
 */
export class SparkSystem {
  readonly points: THREE.Points;
  private readonly particles: Spark[] = [];
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly baseColors = new Float32Array(COUNT * 3);

  constructor(scene: THREE.Scene) {
    this.positions = new Float32Array(COUNT * 3);
    this.colors = new Float32Array(COUNT * 3);

    for (let i = 0; i < COUNT; i++) {
      const p = this.spawn(0);
      p.life = Math.random() * p.maxLife;
      this.particles.push(p);
      const warm = Math.random();
      this.baseColors[i * 3] = 1.0;
      this.baseColors[i * 3 + 1] = 0.52 + warm * 0.26;
      this.baseColors[i * 3 + 2] = 0.1 + warm * 0.12;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    const material = new THREE.PointsMaterial({
      size: 0.075,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  private spawn(seed: number): Spark {
    const maxLife = 0.9 + Math.random() * 1.3;
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * 0.2;
    void seed;
    return {
      x: EMIT_X + Math.cos(angle) * radius,
      y: EMIT_Y + (Math.random() - 0.5) * 0.5,
      z: EMIT_Z + Math.sin(angle) * radius * 0.8,
      vx: (Math.random() - 0.3) * 0.22,
      vy: 0.28 + Math.random() * 0.5,
      vz: (Math.random() - 0.5) * 0.16,
      phase: Math.random() * Math.PI * 2,
      life: 0,
      maxLife,
    };
  }

  get count(): number {
    return COUNT;
  }

  update(dt: number, time: number, playerX: number, playerY: number, playerZ: number): void {
    for (let i = 0; i < COUNT; i++) {
      const p = this.particles[i] as Spark;
      p.life += dt;
      if (p.life >= p.maxLife) {
        Object.assign(p, this.spawn(i));
      }
      p.x += (p.vx + Math.sin(time * 3.1 + p.phase) * 0.16) * dt;
      p.y += p.vy * dt;
      p.z += (p.vz + Math.cos(time * 2.3 + p.phase) * 0.1) * dt;
      p.vy *= 1 - 0.25 * dt;

      const k = p.life / p.maxLife;
      // Parpadeo y desvanecido: la chispa nace clara, parpadea y se apaga al final.
      const fade = Math.sin(Math.min(1, k) * Math.PI) ** 0.6;
      const flicker = 0.72 + 0.28 * Math.sin(time * 11 + p.phase * 5);

      this.positions[i * 3] = playerX + p.x;
      this.positions[i * 3 + 1] = playerY + p.y;
      this.positions[i * 3 + 2] = playerZ + p.z;

      const b = fade * flicker;
      this.colors[i * 3] = this.baseColors[i * 3] * b;
      this.colors[i * 3 + 1] = this.baseColors[i * 3 + 1] * b;
      this.colors[i * 3 + 2] = this.baseColors[i * 3 + 2] * b;
    }
    (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.points.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}
