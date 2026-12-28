# GDD: ASCII 3D SANDBOX

## Concepto

Sandbox tridimensional en una escena nocturna de pueblo con casa tradicional. El jugador
recorre el escenario libremente con un humanoide articulado; todo se ve como glifos ASCII
coloreados por el material y la luz. Sin objetivos ni puntuación: es un banco de pruebas
jugable para la estética y la mecánica.

## Bucle

Explorar → moverse por casa, valla, árboles, estanque y plataformas → subir a las
plataformas saltando → cambiar cámara y densidad de glifos para observar el mundo.

## Controles

- Escritorio: `W A S D` mover, `SHIFT` correr, `ESPACIO` saltar.
- Cámara: `Q`/`E` girar, `Z`/`X` acercar/alejar, `C`/`V` subir/bajar.
- Otros: `[`/`]` densidad ASCII, `H` ayuda, `P` panel de depuración, `R` reiniciar.
- Móvil: palanca analógica (movimiento relativo a la cámara), CORRER (mantener), SALTAR.

## Mundo

- Casa de 10 x 7 m con paredes de 3,6 m y tejado de 3 m, tres ventanas arqueadas cálidas,
  puerta, chimenea y zócalo.
- Valla perimetral con hueco de paso, 5 árboles, 8 arbustos, 10 rocas, estanque al oeste,
  colina al noroeste y tres plataformas de salto al sureste.
- Bordes del mapa a 22 m del centro.

## Reglas físicas

- Velocidad de caminar y correr con aceleración y giro suave del cuerpo hacia el movimiento.
- Salto con gravedad y sin salto en el aire; aterrizaje con recuperación.
- Colisiones en XZ contra cajas (casa, valla, plataformas) y cilindros (troncos, rocas).
- Plataformas escalables solo saltando (alturas 0,5 / 1,0 / 1,45 m).

## Criterios para la primera iteración

- El sandbox arranca, mueve, corre y salta sin errores de consola.
- La cámara sigue al personaje y evita obstáculos.
- El render ASCII responde a luz y distancia y se adapta a escritorio y móvil vertical.
