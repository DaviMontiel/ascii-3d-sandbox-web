# Estado del proyecto: ASCII 3D SANDBOX

Actualizado: 2026-12-29. Versión 0.1.2. Estado: prototipo (sandbox).

## Comprobado (2026-12-29, sexta iteración visual: ASCII pegado al mundo y sin color)

- El propietario aclaró que no quería caracteres fijos en pantalla: escena 3D normal sin color
  y caracteres ASCII encima de los objetos. `AsciiRenderer.ts` pasa a espacio de mundo:
  reconstruye la posición con la profundidad, normal suavizada (radio 5 px), proyección
  triplanar (suelo XZ con celda 0,14 x 0,28 m; paredes ZY/XY), muestra de color en el centro
  de cada celda del mundo, LOD a 2x2/4x4/8x8 por debajo de 11 px, todo blanco/gris sobre
  negro y contorno por profundidad (radio 3 px, salto 1,1–2,4 m). `GlyphAtlas.ts`: celdas
  40x64 px.
- `npm run verify`: typecheck OK, 8/8 pruebas, build `main-UTLNSRVO.js`.
- `npm run check:browser`: 12/12 en Edge sin interfaz: 91x51 nominal en 1280x720, 64x85 en
  900x1200, 32x69 en móvil 390x844; W, correr, salto, colisión, cámara, panel/ayuda y
  controles táctiles; 33,4 fps en headless sin GPU (antes 45; la proyección de mundo cuesta
  más, el propietario dejó el rendimiento para más adelante).
- Capturas revisadas en `artifacts/` (01, 06, 09) y `artifacts/iter_cur/`: filas de signos
  (`< + > = - ~`) con perspectiva en el suelo y huecos negros, casa cubierta de filas de
  letras, figura blanca con letras N/H/# encima y contorno oscuro, letras grandes en el
  cielo fijadas a la dirección del mundo.
- Pendiente: zonas de hierba lejanas con textura algo ruidosa; probar en móvil físico.

## Comprobado (2026-12-29, quinta iteración visual: caracteres grandes y escena definida)

- El propietario comparó dos capturas: la nuestra (rejilla fina de puntos, todo igual) y la
  referencia (caracteres grandes, huecos negros, figura blanca con contorno y acentos de
  color). Se rehízo la escala y la densidad para parecerse a la referencia.
- `npm run verify`: typecheck sin errores, 8/8 pruebas, compilación OK (`main-YJFXJOUO.js`,
  `styles-IGC522LO.css`).
- `npm run check:browser`: 12/12 en Edge sin interfaz: rejilla 91x32 en 1280x720, 64x54 en
  900x1200 y 32x44 en móvil 390x844; W avanza, caminar, SHIFT, ESPACIO, colisión con la casa,
  cámara, panel/ayuda, controles táctiles; 45,0 fps en headless sin GPU a 91x32. La
  comprobación de móvil vertical se adaptó a la nueva rejilla (24..48 columnas y más filas
  que columnas).
- Capturas revisadas en `artifacts/` (01, 06, 09) y `artifacts/iter_cur/` (a-e): filas de
  signos legibles (`+ - = < > ; ~ [ ] I H # @`) con huecos negros, figura blanca (píxeles
  claros ~250/249/252) con contorno oscuro y textura interna, acentos ámbar (ventanas y
  chispas), cian (árbol) y lavanda (valla y trama neutra), cielo con letras grandes.
- Cambios: `AsciiRenderer.ts` (celda automática de 14 px de ancho, 32..112 columnas, sin
  suelo de cobertura, brillo de figura con variación por celda, claras por ruido, `keep` por
  saturación alta, tinte lavanda, ajustes 1.15/1.35/0.6/1.1, cielo más claro y con huecos),
  `GlyphAtlas.ts` (celdas de 24x38 px, `CELL_ASPECT` exportado, rampas con 3 espacios),
  `tools/shoot.mjs` (captura móvil `e-movil.png`), `tools/browser-check.mjs` (umbral móvil).
- Pendiente: patrón por material; probar en móvil físico.

## Comprobado (2026-12-29, cuarta iteración visual: brillo, celdas cuadradas y HUD móvil)

- `npm run verify`: typecheck sin errores, 8/8 pruebas, compilación de producción OK.
- `npm run check:browser`: 12/12 comprobaciones en Edge sin interfaz:
  - rejilla de 200x113 en escritorio 1280x720 (celdas ~6,4 px cuadradas), 150x200 en
    900x1200 y 72x156 en móvil vertical 390x844;
  - W avanza, caminar, SHIFT corre, ESPACIO salta, no atraviesa la casa, la cámara sigue,
    panel y ayuda se ocultan, controles táctiles; 45,2 fps en headless sin GPU.
- Capturas revisadas en `artifacts/` (01, 05, 06, 08, 09):
  - media de brillo ~40-46/255 (antes ~20: puntos tenues sobre negro); trama gris/blanca
    densa con glifos legibles (`+ - = I H T`), tejado en filas horizontales y ventanas ámbar;
  - el personaje es lo más claro de la escena y tiene contorno oscuro;
  - en móvil la ayuda de teclado ya no se solapa con la palanca; el panel de depuración
    sigue arriba a la izquierda.
- Cambios: `AsciiRenderer.ts` (brillo del glifo según la luz real, `CELL_ASPECT = 1.0`, menos
  ruido por celda, ajustes por defecto 1.35/1.3/0.7/1.25), `GlyphAtlas.ts` (atlas fijo de
  celda 32 px, peso 700, relleno + perfil, sin rehacer al tamaño de pantalla),
  `styles.css` (oculta `.hud-help` en táctil o pantallas <= 640 px).
- Pendiente: patrón por material y acentos de color más vivos; probar en móvil físico.

## Comprobado (2026-12-29, tercera iteración visual: densidad y trama como la referencia)

- `npm run verify`: typecheck sin errores, 8/8 pruebas, compilación de producción OK.
- `npm run check:browser`: 12/12 comprobaciones en Edge sin interfaz:
  - rejilla de 200x152 en escritorio 1280x720 (antes 123x45) y 72x211 en móvil vertical
    390x844 (antes 72x101); 150x270 en 900x1200;
  - W avanza, animación de caminar, SHIFT corre, ESPACIO salta con gravedad, no atraviesa
    la casa, la cámara sigue al personaje, panel y ayuda se ocultan, controles táctiles;
  - FPS medidos en headless sin GPU: 43,3 fps a 200x152 (la densidad x8 no baja los FPS
    medidos; la carga es por píxel, no por celda).
- Capturas revisadas en `artifacts/` (1280x720 y móvil 390x844) y comparadas con las
  referencias del propietario (`05-referencia-casa`, `06-referencia-personaje`):
  - pantalla llena de glifos, sin huecos negros en suelo ni cielo;
  - glifos legibles del juego `; + < > ~ - = # H N [ ] I @`, con variedad por celda;
  - trama gris/blanca con acentos locales: ventanas ámbar con parteluces, valla lavanda,
    árbol y arbustos cian, chispas cálidas, camino más claro que la hierba;
  - silueta de la casa y cumbrera legibles, con contorno oscuro; el personaje es lo más
    claro de la escena y tiene borde oscuro por luminancia y por profundidad;
  - cielo con filas de letras grandes al fondo y glifos 2x2/3x3 por distancia.
- Cambios de código de esta iteración:
  - `AsciiRenderer.ts`: rejilla automática de 6,0 px por celda (tope 200 columnas),
    celda 0,74 veces más alta que ancha; rampa de densidad con suelo bajo (`mix(0.02, 0.86)`),
    grano y ruido por celda, contorno por profundidad y por luminancia, cielo por rampa
    propia (`SKY_ROW`), trama gris con acentos; se eliminó la doble corrección de gamma
    (el render salía gris ahogado).
  - `GlyphAtlas.ts`: el atlas se redibuja al tamaño real del glifo en pantalla (nítido),
    rampa `sky` y rampas con el juego de signos de la referencia.
  - `EnvironmentManager.ts`, `LightingSystem.ts`, `PlayerModel.ts`, `VegetationSystem.ts`,
    `WeatherSystem.ts`, `SceneManager.ts`: luces y materiales reequilibrados (luna más
    direccional, menos ambiente, cumbrera y bordes de tejado, camino más claro, personaje
    más claro, chispas y hierba más discretas).

## Publicado (2026-12-29, sexta iteración visual)

- Código en https://github.com/DaviMontiel/ascii-3d-sandbox-web (rama master, commit a3a60c1,
  versión 0.1.2).
- Web en https://DaviMontiel.github.io/ascii-3d-sandbox-web-dist/ ; `bash ./deploy-gh-pages.sh`
  completado.
- Comprobado en vivo: index 200 con `main-UTLNSRVO.js` 200 (contiene el shader nuevo,
  `uInvViewProj`) y `styles-IGC522LO.css` 200.

## Publicado (2026-12-29, quinta iteración visual)

- Código en https://github.com/DaviMontiel/ascii-3d-sandbox-web (rama master, commit 48d3b0b
  de código y documentación, versión 0.1.2).
- Web en https://DaviMontiel.github.io/ascii-3d-sandbox-web-dist/ ; `bash ./deploy-gh-pages.sh`
  completado (commit 4e326d3 en ascii-3d-sandbox-web-dist).
- Comprobado en vivo: index 200 con `main-YJFXJOUO.js` 200 (contiene el shader nuevo,
  `smoothstep(0.14, 0.34, gap)`) y `styles-IGC522LO.css` 200.

## Publicado (2026-12-29, cuarta iteración visual)

- Código en https://github.com/DaviMontiel/ascii-3d-sandbox-web (rama master, commit 66a41aa,
  versión 0.1.2).
- Web en https://DaviMontiel.github.io/ascii-3d-sandbox-web-dist/ ; `bash ./deploy-gh-pages.sh`
  completado (commit ae9c3d6 en ascii-3d-sandbox-web-dist).
- Comprobado en vivo tras el deploy: index 200 con `main-OJT5FR5T.js` 200 (contiene
  `0.35 + 2.1 * clamp(lum`) y `styles-IGC522LO.css` 200 (contiene `pointer:coarse`).

## Publicado (2026-12-29, tercera iteración visual)

- Código en https://github.com/DaviMontiel/ascii-3d-sandbox-web (rama master, commit b770d34,
  versión 0.1.2).
- Web en https://DaviMontiel.github.io/ascii-3d-sandbox-web-dist/ ; `bash ./deploy-gh-pages.sh`
  completado (commit 3a45216 en ascii-3d-sandbox-web-dist).
- Comprobado en vivo tras el deploy: index 200, bundle `main-ACKONDGA.js` 200 (751.699 bytes,
  contiene el shader nuevo) y `main-ACKONDGA.js` nombrado en el index.

## Comprobado (2026-12-28, segunda iteración visual)

- `npm run typecheck`: sin errores.
- `npm test`: 8/8 pruebas en verde (caminar/correr, giro, salto y gravedad, delta time independiente,
  colisiones con casa y bordes, plataformas, colina y estanque).
- `npm run build`: compilación de producción OK (main 748,76 kB, estilos 1,93 kB).
- `npm run check:browser`: 12/12 comprobaciones en Edge sin interfaz:
  - arranca con WebGL y render ASCII (123x45 columnas);
  - W avanza; animación de caminar; SHIFT corre más rápido;
  - ESPACIO salta con gravedad; no atraviesa la casa; la cámara sigue al personaje;
  - panel y ayuda se ocultan; la rejilla se adapta al tamaño;
  - móvil vertical 390x844: rejilla 72x101;
  - controles táctiles presentes; FPS medidos en headless sin GPU: 60,0 fps a 123x45.
- Sin errores de consola en la comprobación de navegador.
- Capturas de iteración revisadas en `artifacts/iter/` (`a-inicio`, `b-casa`, `c-personaje`,
  `d-arroyo`, 1280x720) con `node tools/shoot.mjs`:
  - la figura se lee: sombrero blanco de ala ancha, rostro en sombra, hombros y antebrazos
    claros, abrigo oscuro con textura, piernas y chispas naranjas a la derecha;
  - la casa es oscura con tres ventanas ámbar, las filas de glifos cubren el suelo sin huecos
    negros, la valla y el árbol cian se distinguen, y el fondo lejano usa glifos grandes;
  - los glifos grandes del fondo y las chispas ya coinciden con la referencia; la textura del
    cuerpo y de la casa sigue siendo más plana que la referencia.

## Capturas de la iteración anterior (2026-12-28, primera publicación)

- Escena: casa oscura con ventanas ámbar, suelo lavanda/azul grisáceo, personaje con sombrero
  visible, valla lavanda y árboles cian. Rejilla de 123 columnas en escritorio; 72 en móvil.
- Diferencia con las referencias: exceso de ruido, bloques de letras repetidas, huecos negros
  y personaje poco definido. Corregido en la segunda iteración.

## Publicado (2026-12-28, segunda iteración visual)

- Código en https://github.com/DaviMontiel/ascii-3d-sandbox-web (rama master, commit b633e84).
- Web en https://DaviMontiel.github.io/ascii-3d-sandbox-web-dist/ ; `bash ./deploy-gh-pages.sh`
  completado (commit 079c2a5 en ascii-3d-sandbox-web-dist). Comprobado en vivo tras el deploy:
  index 200 con base-href `/ascii-3d-sandbox-web-dist/` y bundle `main-ODBGRIPO.js` 200
  (748.758 bytes, contiene el shader nuevo: `uFineDist` x4).

## Publicado (2026-12-28, primera publicación)

- Código en https://github.com/DaviMontiel/ascii-3d-sandbox-web (rama master, commit 95ecaf8).
- Web en https://DaviMontiel.github.io/ascii-3d-sandbox-web-dist/ ; index 200 con
  base-href /ascii-3d-sandbox-web-dist/, bundle y favicon.svg 200.
- GitHub Pages activado en la rama master de ascii-3d-sandbox-web-dist.

## Pendiente

- Patrón específico por material (pared, tejado, hierba, valla) y más textura orgánica en la
  figura; hoy el grano y las rampas son por grupo de color.
- Prueba visual en móvil físico y en hardware real (FPS y tacto de la palanca).
- El render ya es más ligero (91x32 en escritorio, 32x44 en móvil); falta medirlo en un móvil
  real.
- No hay audio (fuera del alcance de la primera iteración).

## Bloqueado

- Nada.

## Riesgos

- Los FPS medidos son en headless sin GPU; no demuestran rendimiento en un móvil real.
- La densidad de glifos depende de un umbral por distancia calibrado a ojo con capturas.
- La física y el mundo se han probado con pruebas unitarias y de navegador; no con una persona
  jugando de forma prolongada.
