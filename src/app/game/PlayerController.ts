import * as THREE from 'three';
import { createPlayerModel, type PlayerModel } from './PlayerModel';
import { AnimationController } from './AnimationController';
import { createMotion, stepMotion, TUNING, type MoveInput, type PlayerMotion } from './MovementSystem';
import { PLAYER_START, terrainHeight, type WorldColliders } from './terrain';
import type { MoveInputRaw } from './InputManager';

/** Personaje jugable: modelo, animación y física de movimiento. */
export class PlayerController {
  readonly motion: PlayerMotion;
  readonly model: PlayerModel;
  private readonly animation = new AnimationController();
  private readonly colliders: WorldColliders;

  constructor(scene: THREE.Scene, colliders: WorldColliders) {
    this.colliders = colliders;
    this.model = createPlayerModel();
    scene.add(this.model.rig.root);
    this.motion = createMotion(PLAYER_START.x, terrainHeight(PLAYER_START.x, PLAYER_START.z), PLAYER_START.z);
    this.motion.yaw = Math.PI;
    this.applyTransform();
  }

  reset(): void {
    const m = this.motion;
    m.x = PLAYER_START.x;
    m.z = PLAYER_START.z;
    m.y = terrainHeight(m.x, m.z);
    m.vx = 0;
    m.vy = 0;
    m.vz = 0;
    m.onGround = true;
    m.yaw = Math.PI;
    m.state = 'idle';
    m.speed = 0;
    m.landingTimer = 0;
    m.jumpQueued = false;
    this.animation.reset();
    this.applyTransform();
  }

  /** Coloca los pies sobre el terreno en la posición actual. */
  snapToTerrain(): void {
    const m = this.motion;
    m.y = terrainHeight(m.x, m.z);
    m.onGround = true;
    m.vy = 0;
    this.applyTransform();
  }

  private applyTransform(): void {
    const m = this.motion;
    this.model.rig.root.position.set(m.x, m.y, m.z);
    this.model.rig.root.rotation.y = m.yaw;
  }

  /** Convierte la entrada relativa a la cámara en dirección del mundo y avanza la física. */
  update(dt: number, time: number, raw: MoveInputRaw, cameraAzimuth: number): void {
    const fwdX = -Math.sin(cameraAzimuth);
    const fwdZ = -Math.cos(cameraAzimuth);
    const rightX = Math.cos(cameraAzimuth);
    const rightZ = -Math.sin(cameraAzimuth);

    const forwardAmount = -raw.z;
    const input: MoveInput = {
      x: rightX * raw.x + fwdX * forwardAmount,
      z: rightZ * raw.x + fwdZ * forwardAmount,
      run: raw.run,
      jump: raw.jump,
    };
    stepMotion(this.motion, dt, input, raw.jump, this.colliders);
    this.applyTransform();
    this.animation.update(dt, time, this.motion, this.model.rig);
  }

  get speedRatio(): number {
    return Math.min(1, this.motion.speed / TUNING.runSpeed);
  }
}
