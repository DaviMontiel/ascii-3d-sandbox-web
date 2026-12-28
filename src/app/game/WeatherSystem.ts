import * as THREE from 'three';

interface Mote {
  x: number;
  y: number;
  z: number;
  phase: number;
  speed: number;
  rise: number;
}

/** Viento con ráfagas, partículas flotantes y motas cálidas. Todo participa en el render ASCII. */
export class WeatherSystem {
  readonly points: THREE.Points;
  private readonly motes: Mote[] = [];
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private windValue = 0.4;
  private readonly count = 160;

  constructor(scene: THREE.Scene) {
    this.positions = new Float32Array(this.count * 3);
    this.colors = new Float32Array(this.count * 3);

    for (let i = 0; i < this.count; i++) {
      const warm = i % 3 !== 0;
      this.motes.push({
        x: (Math.random() - 0.5) * 26,
        y: 0.3 + Math.random() * 5.5,
        z: (Math.random() - 0.5) * 26,
        phase: Math.random() * Math.PI * 2,
        speed: 0.3 + Math.random() * 0.8,
        rise: 0.05 + Math.random() * 0.22,
      });
      const r = warm ? 1.0 : 0.55;
      const g = warm ? 0.62 + Math.random() * 0.2 : 0.7;
      const b = warm ? 0.22 : 0.95;
      this.colors[i * 3] = r;
      this.colors[i * 3 + 1] = g;
      this.colors[i * 3 + 2] = b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    const material = new THREE.PointsMaterial({
      size: 0.16,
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

  get wind(): number {
    return this.windValue;
  }

  get moteCount(): number {
    return this.count;
  }

  /** Ráfagas suaves y ocasionales: 0.3 en calma, hasta 1.0 en ráfaga. */
  update(dt: number, time: number, playerX: number, playerZ: number): void {
    const gust = Math.max(0, Math.sin(time * 0.23) * Math.sin(time * 0.071 + 1.3));
    const target = 0.32 + 0.72 * Math.min(1, gust * 1.7);
    this.windValue += (target - this.windValue) * Math.min(1, dt * 0.9);
    const wind = this.windValue;

    for (let i = 0; i < this.count; i++) {
      const m = this.motes[i] as Mote;
      m.x += (0.35 + wind * 1.1 + Math.sin(time * 0.6 + m.phase) * 0.25) * dt * m.speed;
      m.z += Math.sin(time * 0.5 + m.phase * 1.7) * 0.22 * dt * m.speed;
      m.y += m.rise * dt * (0.6 + wind * 0.8) + Math.sin(time * 1.3 + m.phase) * 0.05 * dt;
      if (m.y > 6.5) {
        m.y = 0.25;
      }
      if (m.x > 13) {
        m.x = -13;
      }
      if (m.x < -13) {
        m.x = 13;
      }
      if (m.z > playerZ + 13) {
        m.z -= 26;
      } else if (m.z < playerZ - 13) {
        m.z += 26;
      }
      this.positions[i * 3] = m.x + (playerX - Math.floor(playerX / 13) * 13) * 0;
      this.positions[i * 3 + 1] = m.y;
      this.positions[i * 3 + 2] = m.z;
    }
    (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    void (this.points.geometry.getAttribute('color') as THREE.BufferAttribute);
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}
