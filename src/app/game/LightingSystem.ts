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
  private readonly keyLight: THREE.PointLight;

  constructor(scene: THREE.Scene) {
    const ambient = new THREE.AmbientLight(0x3a4770, 0.28);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0x6074b0, 0x10141d, 0.26);
    scene.add(hemi);

    // Luz de protagonista: foco frío que sigue al personaje y lo separa del fondo.
    this.keyLight = new THREE.PointLight(0xf2f5ff, 22, 3.0, 2.0);
    this.keyLight.position.set(1.4, 2.8, 1.8);
    scene.add(this.keyLight);

    this.moon = new THREE.DirectionalLight(0xdbe4ff, 1.55);
    this.moon.position.set(-10, 22, 18);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(2048, 2048);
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
    this.moon.intensity = 1.55 + Math.sin(time * 0.4) * 0.08;
    // La luna sigue al personaje para que la sombra tenga siempre resolución.
    this.moon.position.set(playerX - 10, 22, playerZ + 18);
    this.moon.target.position.set(playerX, 0, playerZ);
    this.moon.target.updateMatrixWorld();

    // Foco del protagonista: arriba y a un lado, siempre en la misma posición relativa.
    this.keyLight.position.set(playerX + 0.9, 2.7, playerZ + 1.3);
    this.keyLight.intensity = 22 + Math.sin(time * 0.9) * 1.5;

    for (const f of this.flicker) {
      const flick = 0.86 + 0.09 * Math.sin(time * f.speed + f.phase) + 0.05 * Math.sin(time * f.speed * 2.7 + f.phase * 2.1);
      f.light.intensity = f.base * flick * (0.88 + wind * 0.12);
    }
  }
}
