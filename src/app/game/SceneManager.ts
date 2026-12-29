import * as THREE from 'three';
import { LightingSystem } from './LightingSystem';
import { EnvironmentManager } from './EnvironmentManager';
import { VegetationSystem } from './VegetationSystem';
import { WeatherSystem } from './WeatherSystem';
import { SparkSystem } from './SparkSystem';

/** Escena, luces, entorno, vegetación, clima y chispas del protagonista. */
export class SceneManager {
  readonly scene = new THREE.Scene();
  readonly lighting: LightingSystem;
  readonly environment: EnvironmentManager;
  readonly vegetation: VegetationSystem;
  readonly weather: WeatherSystem;
  readonly sparks: SparkSystem;

  constructor() {
    this.scene.background = new THREE.Color(0x000000);
    this.scene.fog = new THREE.FogExp2(0x05070d, 0.017);

    this.lighting = new LightingSystem(this.scene);
    this.environment = new EnvironmentManager(this.scene, this.lighting);
    this.vegetation = new VegetationSystem(this.scene);
    this.weather = new WeatherSystem(this.scene);
    this.sparks = new SparkSystem(this.scene);
  }

  get animatedCount(): number {
    return this.vegetation.count + this.weather.moteCount + this.sparks.count;
  }

  update(dt: number, time: number, playerX: number, playerY: number, playerZ: number): number {
    const wind = this.weather.wind;
    this.weather.update(dt, time, playerX, playerZ);
    this.vegetation.update(time, this.weather.wind, playerX, playerZ);
    this.environment.update(time, this.weather.wind);
    this.lighting.update(time, wind, playerX, playerZ);
    this.sparks.update(dt, time, playerX, playerY, playerZ);
    return this.weather.wind;
  }

  dispose(): void {
    this.environment.dispose();
    this.vegetation.dispose();
    this.weather.dispose();
    this.sparks.dispose();
  }
}
