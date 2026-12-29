import * as THREE from 'three';
import {
  BUSHES,
  FENCES,
  HOUSE,
  PATH_SLABS,
  PLATFORMS,
  ROCKS,
  TREES,
  WATER,
  WORLD_HALF,
  terrainHeight,
} from './terrain';
import type { LightingSystem } from './LightingSystem';

interface WaterUniforms {
  [key: string]: THREE.IUniform;
  uTime: { value: number };
  uWind: { value: number };
}

/** Construye el escenario: terreno, casa tradicional, valla, camino, rocas, árboles, arbustos y estanque. */
export class EnvironmentManager {
  readonly waterUniforms: WaterUniforms = { uTime: { value: 0 }, uWind: { value: 0.4 } };
  private readonly waterMaterial: THREE.ShaderMaterial;
  private readonly disposables: Array<{ dispose(): void }> = [];

  constructor(scene: THREE.Scene, lighting: LightingSystem) {
    this.buildGround(scene);
    this.buildPath(scene);
    this.buildHouse(scene, lighting);
    this.buildFence(scene);
    this.buildRocks(scene);
    this.buildPlatforms(scene);
    this.buildTrees(scene);
    this.buildBushes(scene);
    this.waterMaterial = this.buildWater(scene);
  }

  private track<T extends { dispose(): void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private material(params: THREE.MeshLambertMaterialParameters): THREE.MeshLambertMaterial {
    return this.track(new THREE.MeshLambertMaterial(params));
  }

  private buildGround(scene: THREE.Scene): void {
    const size = WORLD_HALF * 2 + 14;
    const segments = 80;
    const geometry = this.track(new THREE.PlaneGeometry(size, size, segments, segments));
    geometry.rotateX(-Math.PI / 2);
    const pos = geometry.getAttribute('position') as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = terrainHeight(x, z);
      pos.setY(i, y);

      // Hierba azul verdosa con manchas de tierra cálida.
      const n = 0.5 + 0.5 * Math.sin(x * 0.83 + z * 0.41) * Math.cos(x * 0.37 - z * 0.59);
      const dirt = Math.max(0, Math.sin(x * 0.21 + 1.2) * Math.cos(z * 0.19 - 0.4) - 0.42) * 2.2;
      const near = Math.hypot(x, z) < 1 ? 1 : 0;
      let r = 0.17 + n * 0.04;
      let g = 0.2 + n * 0.04;
      let b = 0.18 + n * 0.04;
      // Tierra: tono pardo que el renderizador convierte en glifos cálidos.
      r += dirt * 0.13 + near * 0;
      g += dirt * 0.09;
      b += dirt * 0.03;
      // Fuera del mapa, oscurecer un poco.
      const edge = Math.max(Math.abs(x), Math.abs(z));
      if (edge > WORLD_HALF) {
        const k = Math.max(0.25, 1 - (edge - WORLD_HALF) / 9);
        r *= k;
        g *= k;
        b *= k;
      }
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }
    pos.needsUpdate = true;
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const material = this.material({ vertexColors: true, emissive: new THREE.Color(0.01, 0.012, 0.014) });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.name = 'ground';
    scene.add(mesh);
  }

  private buildPath(scene: THREE.Scene): void {
    const slabGeo = this.track(new THREE.BoxGeometry(0.85, 0.07, 0.62));
    const slabMat = this.material({ color: new THREE.Color(0.5, 0.44, 0.32), emissive: new THREE.Color(0.03, 0.024, 0.015) });
    for (const slab of PATH_SLABS) {
      const mesh = new THREE.Mesh(slabGeo, slabMat);
      mesh.position.set(slab.x, terrainHeight(slab.x, slab.z) + 0.04, slab.z);
      mesh.rotation.y = slab.angle;
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      scene.add(mesh);
    }
  }

  private archedWindowGeometry(width: number, height: number): THREE.BufferGeometry {
    const r = width / 2;
    const rectH = height - r;
    const shape = new THREE.Shape();
    shape.moveTo(-r, 0);
    shape.lineTo(r, 0);
    shape.lineTo(r, rectH);
    shape.absarc(0, rectH, r, 0, Math.PI, false);
    shape.lineTo(-r, 0);
    const geometry = new THREE.ShapeGeometry(shape, 16);
    return this.track(geometry);
  }

  private buildHouse(scene: THREE.Scene, lighting: LightingSystem): void {
    const { minX, maxX, minZ, maxZ, wallHeight, roofHeight } = HOUSE;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const width = maxX - minX;
    const depth = maxZ - minZ;

    // Paredes.
    const wallMat = this.material({ color: new THREE.Color(0.24, 0.24, 0.35), emissive: new THREE.Color(0.018, 0.018, 0.03) });
    const wallGeo = this.track(new THREE.BoxGeometry(width, wallHeight, depth));
    const walls = new THREE.Mesh(wallGeo, wallMat);
    walls.position.set(cx, wallHeight / 2, cz);
    walls.castShadow = true;
    walls.receiveShadow = true;
    scene.add(walls);

    // Zócalo de piedra.
    const baseMat = this.material({ color: new THREE.Color(0.14, 0.14, 0.21), emissive: new THREE.Color(0.012, 0.012, 0.019) });
    const baseGeo = this.track(new THREE.BoxGeometry(width + 0.3, 0.5, depth + 0.3));
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.set(cx, 0.25, cz);
    base.castShadow = true;
    base.receiveShadow = true;
    scene.add(base);

    // Tejado a dos aguas con el hastial triangular de frente (cumbrera paralela al eje Z).
    const slopeLen = Math.hypot(width / 2, roofHeight) + 0.6;
    const angle = Math.atan2(roofHeight, width / 2);
    const roofMat = this.material({ color: new THREE.Color(0.2, 0.21, 0.3), emissive: new THREE.Color(0.015, 0.016, 0.024) });
    const roofGeo = this.track(new THREE.BoxGeometry(slopeLen, 0.22, depth + 1.0));
    for (const side of [1, -1]) {
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.set(cx + (side * width) / 4, wallHeight + roofHeight / 2 - 0.02, cz);
      roof.rotation.z = -side * angle;
      roof.castShadow = true;
      roof.receiveShadow = true;
      scene.add(roof);
    }
    // Cumbrera: viga clara a lo largo del tejado para marcar la arista superior.
    const ridgeMat = this.material({ color: new THREE.Color(0.34, 0.35, 0.44), emissive: new THREE.Color(0.03, 0.03, 0.045) });
    const ridge = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.24, 0.18, depth + 1.1)), ridgeMat);
    ridge.position.set(cx, wallHeight + roofHeight + 0.05, cz);
    ridge.castShadow = true;
    ridge.receiveShadow = true;
    scene.add(ridge);

    // Tablones del borde del tejado en los frontones: marcan la silueta de la casa.
    for (const side of [1, -1]) {
      for (const zSide of [1, -1]) {
        const barge = new THREE.Mesh(this.track(new THREE.BoxGeometry(slopeLen, 0.16, 0.12)), ridgeMat);
        barge.position.set(cx + (side * width) / 4, wallHeight + roofHeight / 2 + 0.05, cz + (zSide * (depth + 1.0)) / 2);
        barge.rotation.z = -side * angle;
        barge.castShadow = true;
        scene.add(barge);
      }
    }

    // Frontones triangulares en la fachada frontal y trasera.
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-width / 2, 0);
    gableShape.lineTo(width / 2, 0);
    gableShape.lineTo(0, roofHeight);
    gableShape.lineTo(-width / 2, 0);
    const gableGeo = this.track(new THREE.ShapeGeometry(gableShape));
    const gableMat = this.material({ color: new THREE.Color(0.22, 0.22, 0.32), side: THREE.DoubleSide, emissive: new THREE.Color(0.016, 0.017, 0.028) });
    for (const side of [1, -1]) {
      const gable = new THREE.Mesh(gableGeo, gableMat);
      gable.position.set(cx, wallHeight, cz + (side * depth) / 2 + side * 0.012);
      if (side < 0) gable.rotation.y = Math.PI;
      scene.add(gable);
    }

    // Chimenea en la ladera izquierda.
    const chimneyGeo = this.track(new THREE.BoxGeometry(0.7, 1.9, 0.7));
    const chimney = new THREE.Mesh(chimneyGeo, baseMat);
    chimney.position.set(cx - 2.6, wallHeight + roofHeight * 0.6, cz - 1.2);
    chimney.castShadow = true;
    scene.add(chimney);

    // Ventanas arqueadas iluminadas en la fachada frontal.
    const frontZ = maxZ + 0.05;
    const windowGeo = this.archedWindowGeometry(0.95, 1.8);
    const frameMat = this.material({ color: new THREE.Color(0.26, 0.25, 0.34), emissive: new THREE.Color(0.02, 0.02, 0.03) });
    const glowMat = this.track(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.38, 0.1) }));
    const barMat = this.material({ color: new THREE.Color(0.12, 0.1, 0.14) });
    const windowXs = [1.8, 3.35, 4.9];
    for (const wx of windowXs) {
      const sillY = 0.95;
      const frame = new THREE.Mesh(this.track(new THREE.PlaneGeometry(1.22, 2.06)), frameMat);
      frame.position.set(wx, sillY + 0.9, frontZ);
      scene.add(frame);

      const glow = new THREE.Mesh(windowGeo, glowMat);
      glow.position.set(wx, sillY, frontZ + 0.03);
      scene.add(glow);

      // Parteluz y travesaños: retícula oscura sobre el cristal cálido.
      const vBar = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.12, 1.8, 0.05)), barMat);
      vBar.position.set(wx, sillY + 0.9, frontZ + 0.06);
      scene.add(vBar);
      for (const hy of [0.34, 0.68, 1.02, 1.36, 1.62]) {
        const hBar = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.98, 0.12, 0.05)), barMat);
        hBar.position.set(wx, sillY + hy, frontZ + 0.06);
        scene.add(hBar);
      }
      lighting.addWarmLight(scene, wx, sillY + 1.0, maxZ + 0.9, 2.6, 4.2);
    }

    // Puerta a la derecha, con marco y farolillo.
    const doorX = 7.6;
    const doorFrame = new THREE.Mesh(this.track(new THREE.BoxGeometry(1.7, 2.9, 0.12)), frameMat);
    doorFrame.position.set(doorX, 1.4, frontZ);
    scene.add(doorFrame);
    const door = new THREE.Mesh(this.track(new THREE.BoxGeometry(1.35, 2.65, 0.12)), this.material({ color: new THREE.Color(0.11, 0.1, 0.14), emissive: new THREE.Color(0.02, 0.02, 0.03) }));
    door.position.set(doorX, 1.33, frontZ + 0.05);
    scene.add(door);
    const lantern = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.22, 0.3, 0.22)), glowMat);
    lantern.position.set(doorX + 1.15, 2.55, frontZ + 0.16);
    scene.add(lantern);
    lighting.addWarmLight(scene, doorX + 1.15, 2.45, maxZ + 0.8, 1.8, 3.2);

    // Ventanas laterales tenues.
    const sideGlow = this.track(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.72, 0.33, 0.09) }));
    for (const sx of [minX + 3.2, maxX - 3.2]) {
      const sideWindow = new THREE.Mesh(this.track(new THREE.PlaneGeometry(1.0, 1.3)), sideGlow);
      sideWindow.position.set(minX - 0.05, 2.0, sx === minX + 3.2 ? cz - 1.4 : cz + 1.2);
      sideWindow.rotation.y = -Math.PI / 2;
      scene.add(sideWindow);
    }
  }

  private buildFence(scene: THREE.Scene): void {
    const postGeo = this.track(new THREE.BoxGeometry(0.16, 1.18, 0.16));
    const railGeo = this.track(new THREE.BoxGeometry(1, 0.09, 0.09));
    const postMat = this.material({ color: new THREE.Color(0.8, 0.72, 1.1), emissive: new THREE.Color(0.1, 0.09, 0.19) });
    const railMat = this.material({ color: new THREE.Color(0.74, 0.67, 1.05), emissive: new THREE.Color(0.09, 0.08, 0.17) });
    const spacing = 1.55;

    for (const fence of FENCES) {
      const dx = fence.x2 - fence.x1;
      const dz = fence.z2 - fence.z1;
      const length = Math.hypot(dx, dz);
      const segments = Math.max(1, Math.round(length / spacing));
      const railYaw = Math.atan2(-dz, dx);

      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const px = fence.x1 + dx * t;
        const pz = fence.z1 + dz * t;
        const py = terrainHeight(px, pz);
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(px, py + 0.59, pz);
        post.castShadow = true;
        scene.add(post);
      }
      for (const railY of [0.42, 0.86]) {
        const rail = new THREE.Mesh(railGeo, railMat);
        const midX = (fence.x1 + fence.x2) / 2;
        const midZ = (fence.z1 + fence.z2) / 2;
        rail.scale.x = length;
        rail.position.set(midX, terrainHeight(midX, midZ) + railY, midZ);
        rail.rotation.y = railYaw;
        rail.castShadow = true;
        scene.add(rail);
      }
    }
  }

  private buildRocks(scene: THREE.Scene): void {
    const geo = this.track(new THREE.DodecahedronGeometry(1, 0));
    const mat = this.material({ color: new THREE.Color(0.3, 0.31, 0.38), flatShading: true, emissive: new THREE.Color(0.015, 0.016, 0.022) });
    for (const rock of ROCKS) {
      const mesh = new THREE.Mesh(geo, mat);
      const y = terrainHeight(rock.x, rock.z);
      mesh.position.set(rock.x, y + rock.radius * 0.45, rock.z);
      mesh.scale.set(rock.scale * rock.radius * 1.15, rock.scale * rock.radius * 0.9, rock.scale * rock.radius * 1.05);
      mesh.rotation.set(0.3, rock.x * 1.3, 0.15);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }

  private buildPlatforms(scene: THREE.Scene): void {
    const stoneMat = this.material({ color: new THREE.Color(0.32, 0.32, 0.4), emissive: new THREE.Color(0.018, 0.018, 0.026) });
    PLATFORMS.forEach((p, i) => {
      const geo = this.track(new THREE.BoxGeometry(p.size, p.height + 0.4, p.size));
      const mesh = new THREE.Mesh(geo, stoneMat);
      const groundY = terrainHeight(p.x, p.z);
      mesh.position.set(p.x, p.height - (p.height + 0.4) / 2, p.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      // Borde cálido para distinguir las plataformas de salto.
      const capMat = this.material({ color: new THREE.Color(0.45, 0.36, 0.24), emissive: new THREE.Color(0.1, 0.07, 0.04) });
      const cap = new THREE.Mesh(this.track(new THREE.BoxGeometry(p.size * 0.82, 0.06, p.size * 0.82)), capMat);
      cap.position.set(p.x, p.height + 0.02, p.z);
      scene.add(cap);
      void groundY;
      void i;
    });
  }

  private buildTrees(scene: THREE.Scene): void {
    const trunkMat = this.material({ color: new THREE.Color(0.26, 0.2, 0.15), emissive: new THREE.Color(0.05, 0.035, 0.02) });
    const leafMat = this.material({ color: new THREE.Color(0.2, 0.64, 0.6), flatShading: true, emissive: new THREE.Color(0.03, 0.09, 0.085) });
    const leafMat2 = this.material({ color: new THREE.Color(0.15, 0.52, 0.54), flatShading: true, emissive: new THREE.Color(0.025, 0.075, 0.08) });
    for (const tree of TREES) {
      const groundY = terrainHeight(tree.x, tree.z);
      const trunk = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(0.24, 0.38, tree.height * 0.62, 7)),
        trunkMat,
      );
      trunk.position.set(tree.x, groundY + tree.height * 0.31, tree.z);
      trunk.castShadow = true;
      scene.add(trunk);

      const blobs = [
        [0, 0.86, 0, 1.0],
        [0.75, 0.72, 0.25, 0.7],
        [-0.68, 0.74, 0.3, 0.72],
        [0.15, 0.7, -0.72, 0.68],
        [-0.3, 1.02, -0.2, 0.62],
      ];
      blobs.forEach((b, i) => {
        const blob = new THREE.Mesh(this.track(new THREE.IcosahedronGeometry(tree.crown * (b[3] as number), 1)), i % 2 ? leafMat2 : leafMat);
        blob.position.set(
          tree.x + tree.crown * (b[0] as number),
          groundY + tree.height * (b[1] as number),
          tree.z + tree.crown * (b[2] as number),
        );
        blob.rotation.set(i * 0.7, i * 1.3, 0);
        blob.castShadow = true;
        scene.add(blob);
      });
    }
  }

  private buildBushes(scene: THREE.Scene): void {
    const mat = this.material({ color: new THREE.Color(0.16, 0.46, 0.38), flatShading: true, emissive: new THREE.Color(0.02, 0.05, 0.04) });
    for (const bush of BUSHES) {
      const geo = this.track(new THREE.IcosahedronGeometry(bush.radius, 1));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(bush.x, terrainHeight(bush.x, bush.z) + bush.radius * 0.62, bush.z);
      mesh.scale.set(1.15, 0.85, 1.1);
      mesh.rotation.y = bush.x * 0.9;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }

  private buildWater(scene: THREE.Scene): THREE.ShaderMaterial {
    const geometry = this.track(new THREE.CircleGeometry(WATER.radius + 0.9, 56));
    const material = new THREE.ShaderMaterial({
      uniforms: this.waterUniforms,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uWind;
        varying vec2 vPos;
        varying float vWave;
        void main() {
          vPos = position.xy;
          float w = sin(position.x * 1.3 + uTime * 1.2) * 0.5 + sin(position.y * 1.9 - uTime * 0.9 + position.x * 0.4) * 0.5;
          vWave = w;
          vec3 p = position;
          p.z += w * 0.05 * (0.5 + uWind);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uTime;
        uniform float uWind;
        varying vec2 vPos;
        varying float vWave;
        void main() {
          float ripple = sin(vPos.x * 3.4 + uTime * (1.0 + uWind * 1.6)) * sin(vPos.y * 3.1 - uTime * (0.8 + uWind * 1.3));
          float crest = smoothstep(0.25, 0.95, vWave * 0.5 + 0.5 + ripple * 0.25);
          vec3 deep = vec3(0.06, 0.14, 0.24);
          vec3 light = vec3(0.36, 0.64, 0.82);
          vec3 col = mix(deep, light, crest * (0.35 + uWind * 0.65));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(WATER.x, WATER.level, WATER.z);
    scene.add(mesh);
    return material;
  }

  update(time: number, wind: number): void {
    this.waterUniforms.uTime.value = time;
    this.waterUniforms.uWind.value = wind;
  }

  dispose(): void {
    for (const item of this.disposables) {
      item.dispose();
    }
    this.waterMaterial.dispose();
  }
}
