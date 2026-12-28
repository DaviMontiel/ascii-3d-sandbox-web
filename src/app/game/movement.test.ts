import test from 'node:test';
import assert from 'node:assert/strict';
import { buildColliders, terrainHeight, WORLD_HALF, HOUSE, PLATFORMS } from './terrain.ts';
import { resolveHorizontal, groundHeightAt, PLAYER_RADIUS } from './CollisionSystem.ts';
import { createMotion, stepMotion, TUNING, type MoveInput } from './MovementSystem.ts';

const colliders = buildColliders();
const idle: MoveInput = { x: 0, z: 0, run: false, jump: false };

function run(m: ReturnType<typeof createMotion>, seconds: number, input: MoveInput, jumpAt = -1): void {
  const dt = 1 / 60;
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    const pressed = jumpAt >= 0 && i === Math.round(jumpAt / dt);
    stepMotion(m, dt, input, pressed, colliders);
  }
}

test('el personaje acelera caminando y frena por fricción', () => {
  const m = createMotion(0.5, 0, 6);
  m.y = terrainHeight(m.x, m.z);
  run(m, 0.1, { x: 0, z: 1, run: false, jump: false });
  assert.ok(m.speed > 0.5 && m.speed < TUNING.walkSpeed, `velocidad inicial ${m.speed}`);
  run(m, 1.2, { x: 0, z: 1, run: false, jump: false });
  assert.ok(Math.abs(m.speed - TUNING.walkSpeed) < 0.2, `velocidad de caminar ${m.speed}`);
  assert.equal(m.state, 'walk');
  run(m, 1.0, idle);
  assert.ok(m.speed < 0.05, `tras soltar ${m.speed}`);
  assert.equal(m.state, 'idle');
});

test('correr con shift es más rápido que caminar', () => {
  const walker = createMotion(0.5, 0, 6);
  walker.y = terrainHeight(walker.x, walker.z);
  run(walker, 1.5, { x: 0, z: 1, run: false, jump: false });
  const runner = createMotion(0.5, 0, 6);
  runner.y = terrainHeight(runner.x, runner.z);
  run(runner, 1.5, { x: 0, z: 1, run: true, jump: false });
  assert.ok(runner.speed > walker.speed + 2, `correr ${runner.speed} vs caminar ${walker.speed}`);
  assert.equal(runner.state, 'run');
});

test('se puede caminar en las cuatro direcciones y el cuerpo gira hacia el movimiento', () => {
  for (const [x, z] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const m = createMotion(1.5, 0, 7.5);
    m.y = terrainHeight(m.x, m.z);
    const sx = m.x;
    const sz = m.z;
    run(m, 0.6, { x, z, run: false, jump: false });
    assert.ok((m.x - sx) * x + (m.z - sz) * z > 0.2, `no se movió hacia ${x},${z}`);
    const expected = Math.atan2(x, z);
    const diff = Math.abs(Math.atan2(Math.sin(m.yaw - expected), Math.cos(m.yaw - expected)));
    assert.ok(diff < 0.2, `orientación ${m.yaw} frente a ${expected}`);
  }
});

test('salto con gravedad, aterrizaje y sin salto infinito en el aire', () => {
  const m = createMotion(1.5, 0, 7.5);
  m.y = terrainHeight(m.x, m.z);
  const groundY = m.y;
  stepMotion(m, 1 / 60, idle, true, colliders);
  assert.equal(m.onGround, false);
  let peak = m.y;
  let landed = false;
  for (let i = 0; i < 180; i++) {
    stepMotion(m, 1 / 60, idle, false, colliders);
    peak = Math.max(peak, m.y);
    // Intentar saltar en el aire no debe impulsar.
    if (i === 20) {
      const vyBefore = m.vy;
      stepMotion(m, 1 / 60, idle, true, colliders);
      assert.ok(m.vy < vyBefore, 'un salto en el aire no debe dar impulso');
    }
    if (m.onGround) {
      landed = true;
      break;
    }
  }
  assert.ok(landed, 'no aterrizó');
  assert.ok(peak - groundY > 0.8 && peak - groundY < 2.2, `altura de salto ${peak - groundY}`);
  assert.ok(m.y <= groundY + 0.05);
});

test('la física no depende del refresco: 30 y 120 fps llegan al mismo sitio', () => {
  // Sale por el hueco de la valla (x 5.0..7.2) hacia la casa.
  const a = createMotion(6.1, 0, 7.5);
  a.y = terrainHeight(a.x, a.z);
  const b = createMotion(6.1, 0, 7.5);
  b.y = terrainHeight(b.x, b.z);
  const input: MoveInput = { x: 0, z: -1, run: true, jump: false };
  for (let i = 0; i < 24; i++) {
    stepMotion(a, 1 / 30, input, i === 5, colliders);
  }
  for (let i = 0; i < 96; i++) {
    stepMotion(b, 1 / 120, input, i === 20, colliders);
  }
  assert.ok(Math.abs(a.x - b.x) < 0.05 && Math.abs(a.z - b.z) < 0.12, `diferencia ${a.z - b.z}`);
  assert.equal(a.onGround, b.onGround);
});

test('no atraviesa la pared de la casa ni los bordes del mapa', () => {
  // Empuja contra la fachada desde delante en pasos pequeños.
  let x = 5;
  let z = HOUSE.maxZ + 1.2;
  for (let i = 0; i < 240; i++) {
    const next = resolveHorizontal(x, z - 0.1, 0, PLAYER_RADIUS, colliders);
    x = next.x;
    z = next.z;
  }
  assert.ok(z >= HOUSE.maxZ + 0.25 + PLAYER_RADIUS - 0.01, `atravesó la fachada: z=${z}`);

  const edge = resolveHorizontal(WORLD_HALF + 5, 0, 0, PLAYER_RADIUS, colliders);
  assert.equal(edge.x, WORLD_HALF - PLAYER_RADIUS);
  assert.equal(edge.blocked, true);
});

test('se puede subir a una plataforma saltando, pero no caminando', () => {
  const p = PLATFORMS[0];
  // Caminando de frente contra la plataforma de 0.5.
  const walker = createMotion(p.x - p.size / 2 - 1.2, 0, p.z);
  walker.y = terrainHeight(walker.x, walker.z);
  run(walker, 1.0, { x: 1, z: 0, run: false, jump: false });
  assert.ok(walker.y < 0.2, `subió andando: y=${walker.y}`);

  // Saltando encima.
  const jumper = createMotion(p.x - p.size / 2 - 0.95, 0, p.z);
  jumper.y = terrainHeight(jumper.x, jumper.z);
  run(jumper, 0.5, { x: 1, z: 0, run: false, jump: false }, 0);
  run(jumper, 1.0, { x: 0, z: 0, run: false, jump: false });
  assert.ok(jumper.y > 0.4, `no quedó encima: y=${jumper.y}`);
});

test('el terreno tiene una colina y el estanque está hundido', () => {
  assert.ok(terrainHeight(-13, -11) > 1.5, 'la colina debe levantarse');
  assert.ok(groundHeightAt(-8, 11, 0, colliders) < 0, 'el estanque debe estar hundido');
});
