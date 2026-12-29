# Siguiente sesión

## Hecho el 2026-12-29 (cuarta iteración: brillo, celdas cuadradas y HUD móvil)

El propietario respondió "Continua" tras el plan aprobado. Se corrigió lo que dejó floja la
iteración anterior:

- Brillo real: la captura 01 tenía media ~20/255 (puntos tenues sobre negro) frente a ~45
  de la versión previa. Nuevo cálculo del brillo del glifo en `AsciiRenderer.ts` a partir de
  la luz real de la superficie (`0.35 + 2.1 * lum`), con refuerzo cerca de cámara y tinte
  gris/blanco que conserva el color de los acentos; `t` solo elige la densidad del glifo.
  Medias ahora: inicio 40,7; casa 45,1; personaje 40,9.
- Glifos: `GlyphAtlas.ts` vuelve a dibujar un atlas grande (celda 32 px, peso 700, relleno
  más perfil) y ya no se rehace al tamaño de pantalla; antes, a 8 px, el trazo desaparecía.
- Celdas casi cuadradas (`CELL_ASPECT = 1.0`): 200x113 en 1280x720 (celdas ~6,4 px), 150x200
  en 900x1200, 72x156 en móvil 390x844.
- Menos ruido: el hash por celda baja de 0,58 a 0,16 y el grano de 0,34 a 0,22; se leen
  filas de signos (`+ - = I H T`), el tejado en filas horizontales y las ventanas ámbar.
- HUD móvil: en `styles.css`, `@media (pointer: coarse), (max-width: 640px)` oculta la
  ayuda de teclado `.hud-help`, que se solapaba con la palanca. La ayuda de escritorio sigue.
- `npm run verify` en verde (typecheck, 8/8 pruebas, compilación). `npm run check:browser`
  12/12 (200x113 escritorio, 72x156 móvil, 45,2 fps medidos en headless sin GPU).
- Capturas revisadas en `artifacts/`: 01 inicio, 05 casa, 06 personaje, 08 vertical y 09 móvil
  (sin ayuda de teclado sobre la palanca). El personaje se lee blanco con contorno oscuro;
  la casa se lee con tejado, hastial y ventanas ámbar; el cielo tiene letras grandes.

Pendiente:
- Patrón propio por material (tejado/pared/hierba/valla/ventana) sigue sin hacerse: hoy se
  elige por grupo de color y densidad.
- Los acentos de color (ventanas ámbar, valla lavanda, árbol cian) se ven más apagados que en
  la referencia.
- Probar en móvil físico: palanca, botones, rendimiento y legibilidad.

## Hecho el 2026-12-29 (densidad y trama como la referencia)

Se aplicó el plan aprobado por el propietario ("haz que se vea igual, móvil y escritorio;
rendimiento más adelante"): rejilla de 6,0 px por celda con tope de 200 columnas (200x152 en
1280x720, 72x211 en 390x844), atlas redibujado al tamaño real del glifo, rampa de densidad
con suelo bajo, contorno por luminancia y profundidad, cielo con rampa propia y trama gris
con acentos de color. `npm run verify` y `npm run check:browser` (12/12) en verde.

1. Revisar las capturas de `artifacts/` (las regenera `npm run check:browser`) contra las dos
   referencias del propietario.
2. Pendiente de parecido con la referencia:
   - patrón propio por material (pared, tejado, hierba, valla, ventana) en vez de solo por
     grupo de color;
   - el personaje se lee y tiene borde oscuro, pero aún es menos brillante que en la
     referencia;
   - la trama es algo más fina y apagada que la referencia (más variedad de signos y algo
     más de brillo en los medios).
3. Corregir el solape del HUD en móvil vertical (panel de ayuda sobre la palanca).
4. Probar en móvil físico: palanca, botones, rendimiento y lectura de los glifos.
5. Iterar con capturas reales y volver a ejecutar `npm run verify` y `npm run check:browser`.

## Diagnóstico original (2026-12-28): qué faltaba frente a las referencias

El propietario revisó las capturas: el resultado es correcto pero no excelente; el
personaje debe despegarse del fondo y toda la pantalla debe verse como caracteres
pintados sobre el 3D, con relieve y sombras. Lista de diferencias (referencia vs
nuestro render):

1. Densidad: la referencia tiene muchos más glifos, más pequeños, y casi no deja negro;
   nosotros usamos celdas de 10,4 px (123x45 en 1280x720, tope 140 columnas), así que se
   ve ralo.
2. Cobertura: en el nuestro el cielo y las caras sin luz quedan casi negros (el shader
   pone `t = 0` en el cielo y cubre poco); se ve como puntos sobre negro, no como una
   trama de caracteres que llene la pantalla.
3. Personaje: en la referencia es lo más claro de la escena, con contorno oscuro nítido y
   detalle interno; en el nuestro es un bloque blanco plano que compite con otras zonas
   claras (ventanas), no tiene contorno y en el plano de inicio casi no se ve.
4. Relieve y sombras: la referencia marca volúmenes con gradientes (tejado más claro en
   la cumbrera, sombra bajo aleros, valla, árbol y suelo, sombra proyectada del
   personaje, camino más claro que la hierba); en el nuestro las superficies son planas y
   del mismo azul oscuro, el tejado se confunde con el fondo y no se ven sombras.
5. Glifos: la referencia usa letras y signos legibles (`; + < > ~ - = # H N [ ] I`) en
   filas por el suelo y grandes en el fondo lejano; en el nuestro dominan `& : . *` porque
   el brillo bajo solo alcanza glifos densos, y parece ruido en vez de ASCII.
6. Filas del suelo: la referencia tiene filas de caracteres que siguen la perspectiva y el
   terreno; en el nuestro el suelo es una masa uniforme de puntos.
7. Escalado por distancia: los umbrales actuales (7 y 26) crean manchas de glifos
   diminutos y de glifos grandes sin transición; la referencia tiene capas continuas de
   tamaño.
8. Color: la referencia es trama casi blanca/gris con acentos locales fuertes (ventanas
   ámbar, valla lavanda, árbol cian, chispas naranjas); en el nuestro todo está teñido de
   azul oscuro y los acentos son pequeños y débiles.
9. Bordes: silueta de casa, cumbrera, postes de la valla y copa del árbol se leen en la
   referencia; en el nuestro la valla es una línea discontinua, el árbol una mancha
   clara y el tejado desaparece.
10. Ventanas: en la referencia tienen arco y parteluces visibles; en el nuestro son
    rectángulos planos de `&` muy brillantes.

Causas en código: `AUTO_CELL_PX = 10.4`, `MAX_COLS = 140`, `t = 0` para el cielo,
`mix(0.14, 1.0, t)` de cobertura mínima, grano y relieve solo por ruido de celda,
`tint` con 82% de color plano, luces bajas y `rim` por profundidad con peso 0.22.
