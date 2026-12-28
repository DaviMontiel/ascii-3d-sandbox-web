import * as THREE from 'three';

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  shoulderL: THREE.Group;
  foreL: THREE.Group;
  shoulderR: THREE.Group;
  foreR: THREE.Group;
  hipL: THREE.Group;
  shinL: THREE.Group;
  footL: THREE.Group;
  hipR: THREE.Group;
  shinR: THREE.Group;
  footR: THREE.Group;
}

export interface PlayerModel {
  rig: PlayerRig;
  triangleCount: number;
  dispose(): void;
}

/**
 * Humanoide articulado: cabeza, cuello, torso, brazos con mano, piernas y pies.
 * Camiseta de manga corta, pantalón largo y zapatos, cada uno con su color para que
 * el renderizador ASCII los distinga por su rampa de glifos.
 */
export function createPlayerModel(): PlayerModel {
  const root = new THREE.Group();
  root.name = 'player';

  let triangles = 0;
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];

  const mat = (r: number, g: number, b: number): THREE.MeshLambertMaterial => {
    const m = new THREE.MeshLambertMaterial({
      color: new THREE.Color(r, g, b),
      emissive: new THREE.Color(r * 0.3, g * 0.3, b * 0.3),
    });
    materials.push(m);
    return m;
  };
  const shirtMat = mat(0.18, 0.17, 0.24);
  const trimMat = mat(0.74, 0.73, 0.86);
  const hatMat = mat(0.88, 0.87, 0.95);
  const trouserMat = mat(0.46, 0.46, 0.6);
  const shoeMat = mat(0.08, 0.08, 0.11);
  const skinMat = mat(0.82, 0.76, 0.72);
  const hairMat = mat(0.1, 0.09, 0.1);

  const box = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const geo = new THREE.BoxGeometry(w, h, d);
    geometries.push(geo);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    const idx = geo.getIndex();
    const posAttr = geo.getAttribute('position');
    triangles += (idx ? idx.count : posAttr.count) / 3;
    return mesh;
  };

  const sphere = (radius: number, material: THREE.Material, x: number, y: number, z: number, scaleY = 1): THREE.Mesh => {
    const geo = new THREE.SphereGeometry(radius, 14, 10);
    geometries.push(geo);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.scale.y = scaleY;
    mesh.castShadow = true;
    const idx = geo.getIndex();
    const posAttr = geo.getAttribute('position');
    triangles += (idx ? idx.count : posAttr.count) / 3;
    return mesh;
  };

  // Cuerpo (pelvis) a la altura de la cadera.
  const body = new THREE.Group();
  body.position.set(0, 0.95, 0);
  root.add(body);
  body.add(box(0.34, 0.2, 0.22, trouserMat, 0, 0.02, 0));
  // Abrigo largo hasta las rodillas y cinturón claro.
  body.add(box(0.5, 0.44, 0.31, shirtMat, 0, -0.16, 0));
  body.add(box(0.52, 0.06, 0.33, trimMat, 0, 0.05, 0));

  const torso = new THREE.Group();
  torso.position.set(0, 0.12, 0);
  body.add(torso);
  torso.add(box(0.46, 0.52, 0.26, shirtMat, 0, 0.28, 0));
  // Hombros redondeados.
  torso.add(box(0.56, 0.14, 0.24, shirtMat, 0, 0.5, 0));
  // Cuello.
  torso.add(box(0.14, 0.12, 0.14, skinMat, 0, 0.6, 0));

  const head = new THREE.Group();
  head.position.set(0, 0.66, 0);
  torso.add(head);
  head.add(sphere(0.175, skinMat, 0, 0.14, 0, 1.12));
  // Pelo: casquete superior y nuca.
  const hair = sphere(0.185, hairMat, 0, 0.19, -0.025, 0.82);
  head.add(hair);
  // Sombrero redondo de ala ancha.
  const brimGeo = new THREE.CylinderGeometry(0.36, 0.4, 0.05, 18);
  geometries.push(brimGeo);
  const brim = new THREE.Mesh(brimGeo, hatMat);
  brim.position.set(0, 0.28, 0);
  brim.castShadow = true;
  head.add(brim);
  const crownGeo = new THREE.CylinderGeometry(0.17, 0.2, 0.2, 16);
  geometries.push(crownGeo);
  const crown = new THREE.Mesh(crownGeo, hatMat);
  crown.position.set(0, 0.4, 0);
  crown.castShadow = true;
  head.add(crown);

  // Brazos: manga corta, brazo, antebrazo y mano.
  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; fore: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.35, 0.5, 0);
    torso.add(shoulder);
    shoulder.add(box(0.14, 0.26, 0.16, shirtMat, 0, -0.09, 0));
    shoulder.add(box(0.1, 0.22, 0.105, shirtMat, 0, -0.26, 0));
    const fore = new THREE.Group();
    fore.position.set(0, -0.38, 0);
    shoulder.add(fore);
    fore.add(box(0.095, 0.2, 0.1, trimMat, 0, -0.1, 0));
    fore.add(box(0.1, 0.11, 0.11, skinMat, 0, -0.28, 0));
    return { shoulder, fore };
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // Piernas: muslo, pantorrilla y zapato.
  const makeLeg = (side: -1 | 1): { hip: THREE.Group; shin: THREE.Group; foot: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, -0.02, 0);
    body.add(hip);
    hip.add(box(0.17, 0.46, 0.18, trouserMat, 0, -0.23, 0));
    const shin = new THREE.Group();
    shin.position.set(0, -0.46, 0);
    hip.add(shin);
    shin.add(box(0.14, 0.42, 0.15, trouserMat, 0, -0.21, 0));
    const foot = new THREE.Group();
    foot.position.set(0, -0.42, 0);
    shin.add(foot);
    foot.add(box(0.15, 0.1, 0.29, shoeMat, 0, -0.03, 0.06));
    return { hip, shin, foot };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  const rig: PlayerRig = {
    root,
    body,
    torso,
    head,
    shoulderL: armL.shoulder,
    foreL: armL.fore,
    shoulderR: armR.shoulder,
    foreR: armR.fore,
    hipL: legL.hip,
    shinL: legL.shin,
    footL: legL.foot,
    hipR: legR.hip,
    shinR: legR.shin,
    footR: legR.foot,
  };

  return {
    rig,
    triangleCount: triangles,
    dispose(): void {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
