import * as THREE from 'three';

interface FlickerLight {
  light: THREE.PointLight;
  base: number;
  phase: number;
  speed: number;
}

/** Luces de la escena: noche azulada con luna que proyecta sombra y luces cálidas en ventanas. */
export class LightingSystem {
  private readonly flicker: FlickerLight[] = [];
  private readonly moon: THREE.DirectionalLight;

  constructor(scene: THREE.Scene) {
    const ambient = new THREE.AmbientLight(0x3a4770, 1.35);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0x6074b0, 0x151a26, 1.3);
    scene.add(hemi);

    this.moon = new THREE.DirectionalLight(0x9db4ff, 1.55);
    this.moon.position.set(-12, 24, 14);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(1024, 1024);
    this.moon.shadow.camera.near = 1;
    this.moon.shadow.camera.far = 70;
    const extent = 26;
    this.moon.shadow.camera.left = -extent;
    this.moon.shadow.camera.right = extent;
    this.moon.shadow.camera.top = extent;
    this.moon.shadow.camera.bottom = -extent;
    this.moon.shadow.bias = -0.0012;
    this.moon.shadow.normalBias = 0.04;
    scene.add(this.moon);
    scene.add(this.moon.target);
  }

  /** Añade una luz cálida con parpadeo suave (ventanas, farolillo). */
  addWarmLight(scene: THREE.Scene, x: number, y: number, z: number, intensity: number, distance: number): THREE.PointLight {
    const light = new THREE.PointLight(0xffa64d, intensity, distance, 2);
    light.position.set(x, y, z);
    scene.add(light);
    this.flicker.push({ light, base: intensity, phase: this.flicker.length * 1.7, speed: 1.6 + this.flicker.length * 0.23 });
    return light;
  }

  update(time: number, wind: number, playerX: number, playerZ: number): void {
    this.moon.intensity = 1.55 + Math.sin(time * 0.4) * 0.1;
    // La luna sigue al personaje para que la sombra tenga siempre resolución.
    this.moon.position.set(playerX - 12, 24, playerZ + 14);
    this.moon.target.position.set(playerX, 0, playerZ);
    this.moon.target.updateMatrixWorld();

    for (const f of this.flicker) {
      const flick = 0.86 + 0.09 * Math.sin(time * f.speed + f.phase) + 0.05 * Math.sin(time * f.speed * 2.7 + f.phase * 2.1);
      f.light.intensity = f.base * flick * (0.88 + wind * 0.12);
    }
  }
}
