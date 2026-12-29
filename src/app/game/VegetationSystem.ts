import * as THREE from 'three';
import { FENCE_Z, HOUSE, PATH_SLABS, TREES, WATER, WORLD_HALF, terrainHeight } from './terrain';

interface GrassUniforms {
  uTime: { value: number };
  uWind: { value: number };
  uPlayer: { value: THREE.Vector2 };
}

/** Hierba instanciada: cada brizna es una geometría fina que se dobla con el viento y al pasar el personaje. */
export class VegetationSystem {
  readonly meshes: THREE.InstancedMesh;
  readonly count: number;
  private readonly uniforms: GrassUniforms;
  private readonly material: THREE.MeshLambertMaterial;
  private readonly geometry: THREE.BufferGeometry;

  constructor(scene: THREE.Scene, count = 4600) {
    const geometry = new THREE.PlaneGeometry(0.09, 1, 1, 3);
    geometry.translate(0, 0.5, 0);
    this.geometry = geometry;

    this.uniforms = {
      uTime: { value: 0 },
      uWind: { value: 0.35 },
      uPlayer: { value: new THREE.Vector2(0, 0) },
    };

    const material = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      shader.uniforms['uTime'] = this.uniforms.uTime;
      shader.uniforms['uWind'] = this.uniforms.uWind;
      shader.uniforms['uPlayer'] = this.uniforms.uPlayer;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `#include <common>
          uniform float uTime;
          uniform float uWind;
          uniform vec2 uPlayer;`,
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `#include <begin_vertex>
          vec3 grassOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          float bladeH = position.y;
          float bendK = bladeH * bladeH;
          // Ondas de viento progresivas con fase propia por brizna.
          float phase = grassOrigin.x * 0.42 + grassOrigin.z * 0.36;
          float sway = sin(uTime * 1.7 + phase) * 0.2 + sin(uTime * 2.9 + phase * 1.9) * 0.08;
          float bend = sway * (0.45 + uWind) * 1.25;
          transformed.x += bend * bendK;
          transformed.z += (0.35 + uWind * 0.6) * bend * bendK * 0.7;
          // Al pasar el personaje: la brizna se aparta y vuelve poco a poco.
          vec2 toBlade = grassOrigin.xz - uPlayer;
          float dist = length(toBlade);
          float push = clamp(1.0 - dist / 1.6, 0.0, 1.0);
          push = push * push;
          vec2 away = dist > 0.001 ? toBlade / dist : vec2(1.0, 0.0);
          transformed.x += away.x * push * 1.35 * bendK;
          transformed.z += away.y * push * 1.35 * bendK;
          transformed.y -= push * 0.35 * bendK * bladeH;`,
        );
    };
    material.customProgramCacheKey = () => 'ascii-grass';
    this.material = material;

    let seed = 1337;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const isFree = (x: number, z: number): boolean => {
      if (Math.abs(x) > WORLD_HALF - 0.5 || Math.abs(z) > WORLD_HALF - 0.5) {
        return false;
      }
      // Casa y su zócalo.
      if (x > HOUSE.minX - 0.6 && x < HOUSE.maxX + 0.6 && z > HOUSE.minZ - 0.6 && z < HOUSE.maxZ + 0.6) {
        return false;
      }
      // Estanque.
      if (Math.hypot(x - WATER.x, z - WATER.z) < WATER.radius + 0.5) {
        return false;
      }
      // Sendero.
      for (const slab of PATH_SLABS) {
        if (Math.abs(x - slab.x) < 0.7 && Math.abs(z - slab.z) < 0.55) {
          return false;
        }
      }
      // Troncos.
      for (const tree of TREES) {
        if (Math.hypot(x - tree.x, z - tree.z) < 0.55) {
          return false;
        }
      }
      // Valla: un pasillo estrecho sin hierba.
      if (Math.abs(z - FENCE_Z) < 0.22) {
        return false;
      }
      return true;
    };

    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 6) {
      guard++;
      const x = (rand() - 0.5) * WORLD_HALF * 2;
      const z = (rand() - 0.5) * WORLD_HALF * 2;
      if (!isFree(x, z)) {
        continue;
      }
      // Zonas con más densidad y altura: cerca del árbol y en el prado delantero.
      const y = terrainHeight(x, z);
      const scale = 0.34 + rand() * 0.46;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(0.8 + rand() * 0.5, scale, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed, dummy.matrix);
      const tone = rand();
      if (tone < 0.12) {
        // Briznas secas cálidas, como las manchas de la referencia.
        color.setRGB(0.16 + rand() * 0.06, 0.14 + rand() * 0.05, 0.09);
      } else {
        color.setRGB(0.07 + rand() * 0.06, 0.15 + rand() * 0.08, 0.14 + rand() * 0.06);
      }
      mesh.setColorAt(placed, color);
      placed++;
    }
    this.count = placed;
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
    this.meshes = mesh;
    scene.add(mesh);
  }

  update(time: number, wind: number, playerX: number, playerZ: number): void {
    this.uniforms.uTime.value = time;
    this.uniforms.uWind.value = wind;
    this.uniforms.uPlayer.value.set(playerX, playerZ);
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.meshes.dispose();
  }
}
