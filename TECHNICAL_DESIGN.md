# Diseño técnico: ASCII 3D SANDBOX

## Stack

Angular 22.3 (standalone, sin router), TypeScript 6.0, Three.js 0.188, WebGL2 y GLSL.
Puppeteer-core solo para comprobaciones de navegador con Edge. Destino: web estática.

## Módulos (`src/app/game/`)

| Archivo | Responsabilidad |
|---|---|
| `GameRuntime.ts` | Bucle rAF, delta limitado a 0,05 s, HUD, API de depuración `window.__asciiSandbox`. |
| `AsciiRenderer.ts` | WebGLRenderer, render target con textura de profundidad, shader ASCII, rejilla. |
| `GlyphAtlas.ts` | Atlas de glifos en canvas (214 glifos, 16 columnas) y textura de rampas por grupo. |
| `SceneManager.ts` | Escena, niebla, luces, entorno, vegetación y clima. |
| `LightingSystem.ts` | Ambiente, hemisferio, luna direccional con sombras y luces cálidas con parpadeo. |
| `EnvironmentManager.ts` | Suelo, camino, casa, valla, rocas, plataformas, árboles, arbustos y estanque. |
| `VegetationSystem.ts` | 4600 briznas instanciadas con viento y reacción al personaje. |
| `WeatherSystem.ts` | 160 partículas y ráfagas de viento. |
| `terrain.ts` | Módulo puro: alturas, disposición del mundo y colisionadores. |
| `MovementSystem.ts` | Módulo puro: física, colisiones, salto y plataformas. |
| `PlayerController.ts` / `PlayerModel.ts` / `AnimationController.ts` | Personaje, rig y animación. |
| `CameraController.ts` | Cámara orbital en tercera persona con suavizado y evitación de obstáculos. |
| `InputManager.ts` | Teclado y acciones; `app.ts` gestiona los controles táctiles. |
| `DebugPanel.ts` | Panel de estado y ayuda en el DOM. |

## Render ASCII

1. La escena se renderiza a `sceneTarget` (2 px por celda, con `DepthTexture`).
2. Un quad a pantalla completa muestrea la escena 4 veces por celda y calcula:
   - color base y luminosidad;
   - grupo por matiz/saturación;
   - distancia lineal desde la profundidad (`near 0.1`, `far 110`).
3. `t = pow(lum, 0.55) · grano · mezcla(0.52 lejos, 1.18 cerca) + ruido + banda de fila`.
4. La textura de rampas (256 texels por grupo) devuelve el índice del glifo en el atlas.
5. La máscara del glifo multiplica el color del material y se aplica ganancia y un pequeño
   término emisivo.

Ajustes por defecto: brillo 1,85, contraste 1,35, variación 0,65, ganancia 1,45.

## Cámara y controles

- Perspectiva de 38°, distancia 15,5, elevación 0,56, azimut -0,34.
- `app.ts` añade un overlay táctil con palanca (pointer capture) y botones CORRER/SALTAR que
  solo se muestran con `pointer: coarse`.
- API de depuración (`setDebugCamera`, `teleport`, `touchMove`, `touchRun`, `touchJump`) para
  las comprobaciones automáticas.

## Construcción y publicación

- `ng build` (builder `@angular/build:application`) → `dist/ascii-3d-sandbox/browser`.
- `deploy-gh-pages.sh` compila aparte en `dist/gh-pages`, valida la salida, prepara
  `.nojekyll` y `404.html` y publica con `git push --force` en
  `DaviMontiel/ascii-3d-sandbox-web-dist` (rama `master`, base-href
  `/ascii-3d-sandbox-web-dist/`).
