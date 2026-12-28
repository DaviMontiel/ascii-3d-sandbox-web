# Decisiones: ASCII 3D SANDBOX

## D-001 (2026-12-27): primer juego 3D del estudio con render ASCII por GPU

Se elige Angular 22.3 + Three.js 0.188 + shader propio de post-proceso, en vez de un motor
externo o Canvas 2D. Motivo: el estudio ya usa Angular 22.3 y el requisito pide WebGL/GLSL,
móvil y escritorio. Coste de infraestructura: 0 €.

## D-002: el render ASCII es un post-proceso, no un filtro de texto

La escena se renderiza a un `WebGLRenderTarget` con textura de profundidad. El shader de
pantalla completa convierte cada celda en un glifo del atlas:
- el grupo de color (matiz y saturación) elige la rampa de densidad;
- la luminosidad y la distancia eligen la posición en la rampa;
- la máscara del glifo multiplica el color del material.

Motivo: cada material conserva su color y su patrón, y la densidad cambia con la luz y la
distancia como en las referencias.

## D-003: rejilla automática de 10,4 px por celda (72-140 columnas)

La rejilla anterior (6,6 px por celda, hasta 194 columnas) salía demasiado fina frente a las
referencias (unas 110-130 columnas en la escena). Se sube a 10,4 px por celda con mínimo de
72 columnas para que el móvil vertical siga siendo legible. Se puede cambiar en vivo con `[`/`]`.

## D-004: densidad por distancia con textura de profundidad

Las celdas cercanas (menos de 8 m) usan glifos más densos y brillantes; las lejanas (más de
30 m) usan glifos escasos. Se calcula la distancia lineal desde `tDepth` con los planos de la
cámara (`near = 0.1`, `far = 110`).

## D-005: rampas sin corchetes ni letras sueltas en el suelo

Las rampas iniciales contenían `[]{}` y letras, lo que producía ruido visual en el suelo.
Se limitan a `.-~;:=+<>*#HN` con variantes por grupo (`|!` para violeta/azul, `xXoO0@` para
vegetación, `%8@` para cálido).

## D-006: personaje con sombrero y abrigo largo

El modelo inicial era camiseta y pantalón. Se cambia a sombrero redondo de ala ancha claro,
abrigo largo oscuro con cinturón claro y pantalón lavanda para parecerse a la referencia.

## D-008: tres escalas de letra por distancia (segunda iteración visual)

Petición del propietario: acercar el render a las capturas de referencia (ASCII como técnica
gráfica de modelos 3D, no solo retícula). Se elige escala por distancia al centro de la celda:
menos de 7 m rejilla x2 (glifos pequeños en la figura), normal en el entorno y más de 26 m
rejilla x0,5 (glifos grandes de fondo, como las filas `< > + ; ~` y las letras `# H` de la
referencia). En móvil (celda base menor de 6,5 px) la rejilla fina se desactiva.

## D-009: cobertura continua y relieve

Se quitan los huecos negros: toda superficie tiene al menos un glifo tenue (`t` remapeado a
[0,14, 1] fuera del cielo). Se añade: muestra de 5 tomas por celda con mezcla media/máximo
(conserva chispas), relieve por variación interna, grano de material, contorno por salto de
profundidad y muestreo de la escena a 4 px por celda.

## D-010: noche más oscura y foco en el protagonista

Para separar la figura del fondo se bajan ambiente (0,6), hemisferio (0,65) y luna (1,25),
se oscurecen los materiales del entorno, se aclara el suelo y se añade una luz puntual fría
que sigue al personaje (19, distancia 7). Se añade `SparkSystem.ts` con 84 chispas aditivas
cálidas junto a su mano derecha.

## D-007: publicación en GitHub Pages

Se reutiliza el script de despliegue del estudio adaptado a Angular (`BUILD_TOOL=angular`,
base-href automático `/ascii-3d-sandbox-web-dist/`). Código en `ascii-3d-sandbox-web`,
web publicada en `ascii-3d-sandbox-web-dist`.
