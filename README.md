# ASCII 3D SANDBOX

Sandbox 3D con renderizador ASCII por GPU. Angular 22 + Three.js + WebGL/GLSL.
Séptimo juego del estudio. Versión 0.1.0 (prototipo, primera iteración: solo sandbox).

## Cómo jugar

- `npm install`
- `npm start` (abre `http://localhost:4200`)
- Teclado: `W A S D` mover, `SHIFT` correr, `ESPACIO` saltar, `Q`/`E` girar cámara,
  `Z`/`X` distancia, `C`/`V` altura, `[`/`]` densidad ASCII, `H` ayuda, `P` panel, `R` reiniciar.
- Móvil: palanca táctil a la izquierda, botones CORRER y SALTAR a la derecha.

## Qué contiene

- Escena nocturna: casa tradicional con tejado a dos aguas y tres ventanas arqueadas cálidas,
  valla lavanda, árboles, arbustos, rocas, estanque, camino de losas, colina y plataformas de salto.
- Personaje humanoide articulado (sombrero redondo de ala ancha, abrigo largo, brazos y piernas
  con hombros, codos, caderas, rodillas y pies) con animación de reposo, caminar, correr y salto.
- Cámara en tercera persona elevada y oblicua que sigue al personaje y se acerca si hay obstáculo.
- Física propia con delta time limitado, colisiones contra casa, valla, árboles, rocas y bordes.
- Renderizador ASCII por shader: caracteres grandes y legibles (celdas de ~14 px de ancho y
  más altas que anchas: 91x32 en 1280x720, 32x44 en móvil 390x844), atlas de glifos de
  24x38 px y rampas de densidad por grupo de color (neutro, cálido, vegetación, violeta,
  azul, cielo), signos 2x2 y 3x3 a distancia, trama gris lavanda con huecos negros, figura
  blanca con contorno oscuro y acentos de color (ventanas ámbar, árbol cian, valla lavanda),
  cielo con letras grandes. En táctil la ayuda de teclado se oculta para no tapar la palanca.
- Protagonista iluminado con foco propio y 84 chispas naranjas ASCII junto a la mano derecha.
- Hierba instanciada con viento que reacciona al paso, partículas ambientales y luces cálidas
  parpadeantes en ventanas.

## Comandos

- `npm run dev` / `npm start`: servidor de desarrollo.
- `npm run build`: compilación de producción en `dist/ascii-3d-sandbox/`.
- `npm run typecheck`: TypeScript sin emitir.
- `npm test`: pruebas de física y terreno (8).
- `npm run verify`: typecheck + test + build.
- `npm run check:browser`: 12 comprobaciones en navegador sin interfaz + 9 capturas en `artifacts/`.
- `node tools/shoot.mjs [carpeta]`: capturas rápidas de iteración visual (por defecto `artifacts/iter`).
- `npm run deploy:check`: compila y valida la salida de publicación sin publicar.
- `npm run deploy`: publica en GitHub Pages (`ascii-3d-sandbox-web-dist`, rama `master`).

## Documentación

- `GDD.md`: bucle, controles y alcance del sandbox.
- `ART_BIBLE.md`: referencias, paleta y reglas del render ASCII.
- `TECHNICAL_DESIGN.md`: arquitectura, shader y decisiones técnicas.
- `TEST_PLAN.md`: qué se comprueba y qué queda pendiente.
- `docs/PROJECT_STATUS.md`: estado real, evidencias y riesgos.
- `docs/DECISIONS.md`: decisiones tomadas.
- `docs/NEXT_SESSION.md`: siguiente paso.
- `docs/AGENTS.md`: reglas específicas de este juego.

## Estado

Prototipo jugable, verificado en navegador sin interfaz y publicado en
https://DaviMontiel.github.io/ascii-3d-sandbox-web-dist/ . Sin probar en móviles físicos,
sin medir FPS en hardware real y sin audio (no hay audio).
