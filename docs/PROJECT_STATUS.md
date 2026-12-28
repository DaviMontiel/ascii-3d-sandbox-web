# Estado del proyecto: ASCII 3D SANDBOX

Actualizado: 2026-12-28. Versión 0.1.0. Estado: prototipo (sandbox).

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
- Ajustar HUD en móvil vertical: el panel de ayuda se solapa con la palanca en la captura.
- No hay audio (fuera del alcance de la primera iteración).

## Bloqueado

- Nada.

## Riesgos

- Los FPS medidos son en headless sin GPU; no demuestran rendimiento en un móvil real.
- La densidad de glifos depende de un umbral por distancia calibrado a ojo con capturas.
- La física y el mundo se han probado con pruebas unitarias y de navegador; no con una persona
  jugando de forma prolongada.
