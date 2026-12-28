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
| `LightingSystem.ts` | Ambiente, hemisferio, luna direccional con sombras, foco del protagonista y luces cálidas con parpadeo. |
| `EnvironmentManager.ts` | Suelo, camino, casa, valla, rocas, plataformas, árboles, arbustos y estanque. |
| `VegetationSystem.ts` | 4600 briznas instanciadas con viento y reacción al personaje. |
| `WeatherSystem.ts` | 160 partículas y ráfagas de viento. |
| `SparkSystem.ts` | 84 chispas aditivas cálidas junto a la mano derecha del protagonista. |
| `terrain.ts` | Módulo puro: alturas, disposición del mundo y colisionadores. |
| `MovementSystem.ts` | Módulo puro: física, colisiones, salto y plataformas. |
| `PlayerController.ts` / `PlayerModel.ts` / `AnimationController.ts` | Personaje, rig y animación. |
| `CameraController.ts` | Cámara orbital en tercera persona con suavizado y evitación de obstáculos. |
| `InputManager.ts` | Teclado y acciones; `app.ts` gestiona los controles táctiles. |
| `DebugPanel.ts` | Panel de estado y ayuda en el DOM. |

## Render ASCII

1. La escena se renderiza a `sceneTarget` (4 px por celda, con `DepthTexture`).
2. El shader elige la escala del glifo según la distancia al centro de la celda base:
   - menos de 7 m (`uFineDist`): rejilla x2 (2x2 glifos pequeños por celda);
   - entre 7 y 26 m: rejilla normal;
   - más de 26 m (`uCoarseDist`): rejilla x0,5 (un glifo grande ocupa 2x2 celdas).
   La escala fina se apaga si la celda base mide menos de 6,5 px (móvil).
3. Por celda efectiva se toman 5 muestras (centro y 4 esquinas): color medio, luminosidad
   máxima y variación interna (relieve). La luminosidad usada mezcla media y máximo (0,42)
   para no perder chispas pequeñas. El grupo de color sale del matiz y la saturación.
4. `t = pow(lum, 0.8) · relieve · grano(matriz) + ruido`; se suma el contorno por salto de
   profundidad entre celdas vecinas y se remapea a `[0,14, 1]`. El cielo queda en 0.
5. La textura de rampas (256 texels por grupo) devuelve el índice del glifo en el atlas.
6. La máscara del glifo multiplica el color del material (con un mínimo para superficies
   oscuras) y se aplica ganancia y un pequeño término emisivo.

Ajustes por defecto: brillo 1,65, contraste 1,05, variación 0,6, ganancia 1,25.

`LightingSystem` añade una luz puntual fría (`keyLight`, 19, distancia 7) que sigue al
personaje para separar la figura del fondo; el ambiente, el hemisferio y la luna se bajaron
para que la noche sea oscura.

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
