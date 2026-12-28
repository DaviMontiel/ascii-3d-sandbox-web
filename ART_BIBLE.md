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
  - neutro: `.-~;:=+<>*#HN`
  - cálido: `.-~;:=+*<>%#8@`
  - vegetación: `.:~;-*+xXoO0#H@`
  - violeta/lavanda: `.-~;:=+<>|!*#HN`
  - azul: `.-~;:=+<>|!*#H`
- La luminosidad y la distancia suben o bajan la posición en la rampa.
- El brillo del glifo procede del color del material; el naranja queda reservado a luz y
  partículas cálidas.
- Rejilla automática: una celda cada 10,4 px de ancho (72-140 columnas según pantalla).

## Estado frente a la referencia

Conseguido: escena nocturna, casa con ventanas cálidas, personaje con sombrero y abrigo,
valla lavanda, vegetación cian, suelo lavanda con manchas cálidas, densidad por distancia.

Pendiente: patrón específico por material y filas orientadas por superficie; en primer plano
la referencia usa caracteres mucho más grandes. Se puede probar con `[`/`]`.
