# Plan de pruebas: ASCII 3D SANDBOX

## Pruebas unitarias (`npm test`)

`src/app/game/movement.test.ts`, con `node --test --experimental-strip-types`, 8 pruebas:

1. Caminar mueve al personaje y correr con SHIFT es más rápido.
2. Movimiento en las cuatro direcciones y giro del cuerpo hacia el movimiento.
3. Salto con gravedad, aterrizaje y sin salto infinito en el aire.
4. La física no depende del refresco (30 y 120 fps llegan al mismo sitio).
5. No atraviesa la pared de la casa ni los bordes del mapa.
6. Se puede subir a una plataforma saltando, no caminando.
7. El terreno tiene una colina.
8. El estanque está hundido.

## Comprobación en navegador (`npm run check:browser`)

Edge sin interfaz contra la compilación de producción (servidor HTTP local), 12 comprobaciones:

- Arranca WebGL y el render ASCII.
- W avanza al personaje; animación de caminar; SHIFT corre más rápido; ESPACIO salta.
- No atraviesa la casa; la cámara sigue al personaje.
- Panel y ayuda se ocultan con los atajos.
- La rejilla se adapta al cambiar el tamaño y a móvil vertical (>= 72 columnas, > 60 filas).
- Controles táctiles presentes.
- FPS medidos en headless sin GPU (solo como referencia, no como rendimiento real).

Genera 9 capturas en `artifacts/` para revisión visual.

## Verificación de publicación

- `npm run deploy:check` (`deploy-gh-pages.sh --dry-run`): compila, valida base-href, referencias,
  archivos prohibidos, tipos inesperados y credenciales incrustadas.
- Tras publicar, `curl` de la URL de GitHub Pages comprobando el index, el bundle y `favicon.svg`.

## No cubierto (pendiente)

- Móvil físico, táctil real y rendimiento con GPU real.
- Uso prolongado por una persona.
- Audio (no existe en esta iteración).
- Navegadores distintos de Chromium/Edge.
