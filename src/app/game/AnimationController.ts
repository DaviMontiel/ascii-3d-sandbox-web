import type { PlayerRig } from './PlayerModel';
import { TUNING, type PlayerMotion } from './MovementSystem';

interface Pose {
  bodyY: number;
  lean: number;
  twist: number;
  headPitch: number;
  armLx: number;
  armLz: number;
  foreLx: number;
  armRx: number;
  armRz: number;
  foreRx: number;
  legLx: number;
  legLz: number;
  shinLx: number;
  legRx: number;
  legRz: number;
  shinRx: number;
  footLx: number;
  footRx: number;
}

const ZERO_POSE: Pose = {
  bodyY: 0,
  lean: 0,
  twist: 0,
  headPitch: 0,
  armLx: 0.06,
  armLz: -0.08,
  foreLx: -0.16,
  armRx: 0.06,
  armRz: 0.08,
  foreRx: -0.16,
  legLx: 0,
  legLz: -0.02,
  shinLx: 0.03,
  legRx: 0,
  legRz: 0.02,
  shinRx: 0.03,
  footLx: 0,
  footRx: 0,
};

/** Animación procedural: idle, caminar, correr, saltar, caer y aterrizar con transiciones suaves. */
export class AnimationController {
  private readonly current: Pose = { ...ZERO_POSE };
  private readonly target: Pose = { ...ZERO_POSE };
  private phase = 0;

  reset(): void {
    Object.assign(this.current, ZERO_POSE);
    Object.assign(this.target, ZERO_POSE);
    this.phase = 0;
  }

  update(dt: number, time: number, motion: PlayerMotion, rig: PlayerRig): void {
    const t = { ...ZERO_POSE };
    const speed = motion.speed;
    const moving = motion.onGround && speed > 0.2;

    if (moving) {
      const runBlend = Math.min(1, Math.max(0, (speed - TUNING.walkSpeed) / (TUNING.runSpeed - TUNING.walkSpeed)));
      const cadence = 5.2 + speed * 1.45 + runBlend * 1.8;
      this.phase += dt * cadence;
      const amp = 0.42 + 0.34 * Math.min(1, speed / TUNING.runSpeed) + runBlend * 0.28;
      const s = Math.sin(this.phase);
      const c = Math.cos(this.phase);

      // Piernas: muslo y rodilla con desfase.
      t.legLx = -s * amp;
      t.legRx = s * amp;
      t.shinLx = Math.max(0, Math.sin(this.phase + 2.0)) * amp * 1.35 + 0.12;
      t.shinRx = Math.max(0, Math.sin(this.phase + 2.0 + Math.PI)) * amp * 1.35 + 0.12;
      t.footLx = -c * amp * 0.35;
      t.footRx = c * amp * 0.35;

      // Brazos opuestos a las piernas; al correr, codos más doblados.
      t.armLx = s * amp * 0.85;
      t.armRx = -s * amp * 0.85;
      t.armLz = -0.1 - runBlend * 0.12;
      t.armRz = 0.1 + runBlend * 0.12;
      t.foreLx = -(0.25 + runBlend * 0.85 + Math.max(0, s) * 0.3);
      t.foreRx = -(0.25 + runBlend * 0.85 + Math.max(0, -s) * 0.3);

      // Torso inclinado hacia delante (más al correr) y giro leve.
      t.lean = 0.06 + runBlend * 0.2;
      t.twist = s * 0.07;
      t.bodyY = -0.02 + Math.abs(c) * (0.02 + runBlend * 0.04);
      t.headPitch = -t.lean * 0.6;
    } else if (motion.onGround) {
      // Idle: respiración y micro balanceo.
      const breath = Math.sin(time * 1.7);
      t.bodyY = breath * 0.008;
      t.lean = 0.015;
      t.armLx = 0.05 + breath * 0.02;
      t.armRx = 0.05 - breath * 0.02;
      t.armLz = -0.08;
      t.armRz = 0.08;
      t.foreLx = -0.16;
      t.foreRx = -0.16;
      t.headPitch = Math.sin(time * 0.6) * 0.03;
    } else if (motion.vy > 0.2) {
      // Salto: piernas recogidas y brazos hacia arriba.
      t.lean = 0.12;
      t.legLx = -0.5;
      t.legRx = -0.25;
      t.shinLx = 0.95;
      t.shinRx = 0.6;
      t.armLx = -1.75;
      t.armRx = -1.55;
      t.armLz = -0.28;
      t.armRz = 0.28;
      t.foreLx = -0.35;
      t.foreRx = -0.35;
      t.headPitch = -0.1;
    } else {
      // Caída: brazos abiertos, piernas preparadas.
      t.lean = 0.05;
      t.legLx = -0.22;
      t.legRx = 0.16;
      t.shinLx = 0.35;
      t.shinRx = 0.45;
      t.armLx = -0.35;
      t.armRx = -0.35;
      t.armLz = -0.95;
      t.armRz = 0.95;
      t.foreLx = -0.3;
      t.foreRx = -0.3;
    }

    // Aterrizaje: flexión breve que se recupera.
    if (motion.landingTimer > 0) {
      const k = Math.min(1, motion.landingTimer / TUNING.landRecoverTime);
      t.bodyY -= 0.16 * k;
      t.lean += 0.22 * k;
      t.legLx -= 0.28 * k;
      t.legRx -= 0.28 * k;
      t.shinLx += 0.62 * k;
      t.shinRx += 0.62 * k;
      t.armLx += 0.25 * k;
      t.armRx += 0.25 * k;
    }

    // Interpolación exponencial de todos los ángulos.
    const blend = 1 - Math.exp(-13 * dt);
    const cur = this.current;
    for (const key of Object.keys(cur) as Array<keyof Pose>) {
      cur[key] += (t[key] - cur[key]) * blend;
    }

    // Aplicar al esqueleto.
    rig.body.position.y = 0.95 + cur.bodyY;
    rig.body.rotation.x = cur.lean;
    rig.torso.rotation.y = cur.twist;
    rig.head.rotation.x = cur.headPitch - cur.lean * 0.4;
    rig.head.rotation.y = -cur.twist * 0.6;

    rig.shoulderL.rotation.set(cur.armLx, 0, cur.armLz);
    rig.shoulderR.rotation.set(cur.armRx, 0, cur.armRz);
    rig.foreL.rotation.x = cur.foreLx;
    rig.foreR.rotation.x = cur.foreRx;

    rig.hipL.rotation.set(cur.legLx, 0, cur.legLz);
    rig.hipR.rotation.set(cur.legRx, 0, cur.legRz);
    rig.shinL.rotation.x = cur.shinLx;
    rig.shinR.rotation.x = cur.shinRx;
    rig.footL.rotation.x = cur.footLx;
    rig.footR.rotation.x = cur.footRx;
  }
}
