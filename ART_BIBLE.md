# Dirección visual: ASCII 3D SANDBOX

## Referencias (capturas del propietario, vídeo de @CodeVenture7 sobre Dokkaebi)

**Escena.** Noche muy oscura, cámara elevada y oblicua. Casa tradicional a la derecha con
paredes casi negras de glifos densos y pequeños, tejado grande en cuña y ventanas arqueadas
ámbar muy contrastadas. Valla en primer plano en diagonal, lavanda pálido. Árbol grande a la
izquierda con copa redonda cian verdosa. Suelo de hierba azul grisáceo con manchas cálidas.
Personaje humanoide blanco grisáceo delante de la casa. Rejilla de unas 110-130 columnas.

**Primer plano.** Humanoide de cuerpo entero con sombrero redondo de ala ancha, abrigo largo
oscuro hasta las rodillas, brazo extendido y piernas visibles. Fondo de glifos grandes y
legibles (`# I H N [ ] = _`), suelo con filas de `+ > < ; ~ = - *`, chispas naranjas junto a
la mano. Rejilla de 30-40 columnas, caracteres rectos, no rotados. Lo lejano usa glifos
escasos (`- . ~`), lo cercano glifos sólidos y densos (`+ > < # H N`).

## Paleta

- Fondo: negro `#000`.
- Suelo: lavanda/azul grisáceo apagado (`rgb(0.17..0.34)` en lineal) con manchas cálidas.
- Casa: paredes y tejado violeta muy oscuro; ventanas ámbar/naranja (`#ffaa44`).
- Valla: lavanda pálido (`#b7b0d8`).
- Vegetación: cian verdoso.
- Personaje: sombrero y forro claros, abrigo oscuro, pantalón lavanda, piel clara.
- Partículas: motas cálidas y blancas.

## Reglas del render ASCII

- No es un filtro uniforme: cada grupo de color tiene su rampa.
  - neutro (figura): `.,:;!|/\-_=+<>*#HNMW&8@`
  - cálido (ventanas, chispas, camino): `.,:;~-=+*x%&#8@`
  - vegetación: `.,:;~-*+xXoO0#H@`
  - violeta/lavanda: `,-~:;=+<>|!*#H`
  - azul: `,-~:;=+<>|*#H`
- **Escala tipográfica por distancia** (tres escalas en la misma escena):
  - cerca (menos de 7 m): 2x2 glifos pequeños por celda (la figura del protagonista);
  - normal: un glifo por celda;
  - lejos (más de 26 m): un glifo grande ocupa 2x2 celdas (filas grandes del fondo).
  En pantallas pequeñas (celda base de menos de 6,5 px, como el móvil a 72 columnas) la
  subdivisión fina se desactiva para que los glifos sigan siendo legibles.
- Densidad: luminosidad, relieve interno de la celda, grano del material y contorno por salto
  de profundidad. Toda superficie tiene al menos un glifo tenue: no quedan huecos negros.
- El brillo del glifo procede del color del material; el naranja queda reservado a luz,
  camino y chispas cálidas.
- Rejilla automática: una celda cada 10,4 px de ancho (72-140 columnas según pantalla).

## Estado frente a la referencia (2026-12-28, segunda iteración)

Conseguido: escena nocturna con casa oscura y ventanas ámbar, filas de glifos en el suelo,
valla lavanda, árbol cian, figura blanca con sombrero de ala ancha, abrigo y brazos claros
sobre el fondo, chispas naranjas a la derecha del personaje, glifos grandes en el fondo lejano
y cobertura continua sin huecos negros.

Pendiente: la figura y la casa todavía tienen menos textura orgánica que la referencia y el
patrón no cambia por material (pared, tejado, hierba comparten estilo de grano). La prueba en
móvil físico y el ajuste del HUD en vertical siguen pendientes.
