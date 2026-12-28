import * as THREE from 'three';
import type { WorldColliders } from './terrain';

/** Cámara en tercera persona elevada y oblicua, con seguimiento suave y sin atravesar obstáculos. */
export class CameraController {
  readonly camera: THREE.PerspectiveCamera;
  azimuth = -0.34;
  elevation = 0.56;
  distance = 15.5;

  private readonly smoothTarget = new THREE.Vector3();
  private readonly smoothPos = new THREE.Vector3();
  private initialized = false;
  private static readonly BASE_AZIMUTH = -0.34;
  private static readonly BASE_ELEVATION = 0.56;
  private static readonly BASE_DISTANCE = 15.5;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 110);
    this.camera.position.set(0, 10, 14);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  reset(): void {
    this.azimuth = CameraController.BASE_AZIMUTH;
    this.elevation = CameraController.BASE_ELEVATION;
    this.distance = CameraController.BASE_DISTANCE;
    this.initialized = false;
  }

  /** Dirección "adelante" del personaje según la cámara (en el plano XZ). */
  forward(): { x: number; z: number } {
    return { x: -Math.sin(this.azimuth), z: -Math.cos(this.azimuth) };
  }

  private pointBlocked(x: number, y: number, z: number, colliders: WorldColliders): boolean {
    const margin = 0.45;
    for (const box of colliders.boxes) {
      if (x > box.minX - margin && x < box.maxX + margin && z > box.minZ - margin && z < box.maxZ + margin && y < box.maxY + margin) {
        return true;
      }
    }
    for (const cyl of colliders.cylinders) {
      if (Math.hypot(x - cyl.x, z - cyl.z) < cyl.radius + margin && y < cyl.maxY + margin) {
        return true;
      }
    }
    return false;
  }

  update(dt: number, targetX: number, targetY: number, targetZ: number, colliders: WorldColliders): void {
    const desiredTarget = new THREE.Vector3(targetX, targetY + 1.35, targetZ);
    if (!this.initialized) {
      this.smoothTarget.copy(desiredTarget);
      this.initialized = true;
    } else {
      const k = 1 - Math.exp(-10 * dt);
      this.smoothTarget.lerp(desiredTarget, k);
    }

    const cosEl = Math.cos(this.elevation);
    const offset = new THREE.Vector3(
      Math.sin(this.azimuth) * cosEl,
      Math.sin(this.elevation),
      Math.cos(this.azimuth) * cosEl,
    );

    // Acercar la cámara si un obstáculo queda entre ella y el personaje.
    let chosen = this.distance;
    for (let t = this.distance; t >= 2.4; t -= 0.55) {
      const px = this.smoothTarget.x + offset.x * t;
      const py = this.smoothTarget.y + offset.y * t;
      const pz = this.smoothTarget.z + offset.z * t;
      if (!this.pointBlocked(px, py, pz, colliders)) {
        chosen = t;
        break;
      }
      chosen = 2.4;
    }
    const desiredPos = this.smoothTarget.clone().addScaledVector(offset, chosen);
    // Nunca por debajo del terreno.
    desiredPos.y = Math.max(desiredPos.y, 0.9);

    if (this.smoothPos.lengthSq() === 0) {
      this.smoothPos.copy(desiredPos);
    } else {
      const k = 1 - Math.exp(-8 * dt);
      this.smoothPos.lerp(desiredPos, k);
    }

    this.camera.position.copy(this.smoothPos);
    this.camera.lookAt(this.smoothTarget.x, this.smoothTarget.y + 0.15, this.smoothTarget.z);
  }
}
