# Estado del proyecto: ASCII 3D SANDBOX

Actualizado: 2026-12-28. Versión 0.1.0. Estado: prototipo (sandbox).

## Comprobado (2026-12-28)

- `npm run typecheck`: sin errores.
- `npm test`: 8/8 pruebas en verde (caminar/correr, giro, salto y gravedad, delta time independiente,
  colisiones con casa y bordes, plataformas, colina y estanque).
- `npm run build`: compilación de producción OK (main 744,92 kB, estilos 1,93 kB;
  transferencia estimada 170,19 kB).
- `npm run check:browser`: 12/12 comprobaciones en Edge sin interfaz:
  - arranca con WebGL y render ASCII (123x45 columnas);
  - W avanza; animación de caminar; SHIFT corre más rápido;
  - ESPACIO salta con gravedad; no atraviesa la casa; la cámara sigue al personaje;
  - panel y ayuda se ocultan; la rejilla se adapta al tamaño;
  - móvil vertical 390x844: rejilla 72x101;
  - controles táctiles presentes; FPS medidos en headless sin GPU: 40,4 fps a 123x45.
- Sin errores de consola en la comprobación de navegador.
- `bash ./deploy-gh-pages.sh --dry-run`: salida válida (7 archivos, 761 kB) con base-href
  `/ascii-3d-sandbox-web-dist/`.

## Capturas revisadas (2026-12-28, Edge headless 1280x720 y 390x844)

- Escena: casa oscura con ventanas ámbar, suelo lavanda/azul grisáceo, personaje con sombrero
  visible, valla lavanda y árboles cian. Rejilla de 123 columnas en escritorio; 72 en móvil.
- Primer plano del personaje: se distingue el humanoide con sombrero de ala ancha, abrigo largo
  y piernas, delante de la fachada con ventana cálida.
- Diferencia con las referencias: aún más ruido y menos patrón por material (pared, tejado,
  hierba, valla) del que muestran las capturas de referencia. Los glifos de la referencia son
  más grandes en el primer plano (35-40 columnas); aquí se consigue con `[`/`]` o subiendo
  `AUTO_CELL_PX` en `AsciiRenderer.ts`.

## Publicado (2026-12-28)

- Código en https://github.com/DaviMontiel/ascii-3d-sandbox-web (rama master).
- Web en https://DaviMontiel.github.io/ascii-3d-sandbox-web-dist/ ; index 200 con
  base-href /ascii-3d-sandbox-web-dist/, bundle y favicon.svg 200.
- GitHub Pages activado en la rama master de ascii-3d-sandbox-web-dist.

## Pendiente

- Acercar el aspecto a las referencias (patrón por material y filas orientadas por superficie).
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
