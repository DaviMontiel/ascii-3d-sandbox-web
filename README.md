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
- Renderizador ASCII por shader en espacio de mundo: la escena 3D se dibuja sin color y los
  caracteres ASCII van pegados a los objetos (proyección triplanar: filas del suelo en
  perspectiva y letras encima de paredes y figura), glifos blancos y grises sobre negro,
  celdas de 0,14 m de lado en el mundo (más largas en profundidad en el suelo), LOD 2x2,
  4x4 y 8x8 para los lejanos, contorno oscuro y letras grandes en el cielo. En táctil la
  ayuda de teclado se oculta para no tapar la palanca.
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
