# Reglas de `games/ascii_3d_sandbox/`

Las reglas generales del estudio (`AGENTS.md` de la raíz) siguen aplicando; aquí se concretan.

## Qué se puede tocar

- Solo esta carpeta. No se modifica ningún otro juego ni los scripts del estudio.
- `npm run verify` debe pasar antes de declarar terminado un cambio. Si se toca escena, shader o
  interfaz, se ejecuta además `npm run check:browser` y se revisan las capturas afectadas.
- No se debilita una prueba para que pase; si el comportamiento cambia, se actualiza explicando.
- No se añaden dependencias sin justificación y aprobación.

## Autorizaciones permanentes del propietario

- **Commit, push y deploy:** el agente hace el commit, sube `master` al repositorio del código y
  publica en `ascii-3d-sandbox-web-dist` cuando la verificación pasa. No se pide permiso.
  Sin `push --force` al código fuente y sin reescribir historia.
- **Orden de entrega:** verificar → documentar → `commit` → `push` del código → deploy web →
  comprobar la URL publicada.
- **`dist/` no se versiona:** se regenera con `npm run build`; lo publicado vive en la rama
  `master` de `ascii-3d-sandbox-web-dist`.

## Qué no se hace sin autorización

- Cambiar de destino de publicación, añadir analítica, anuncios, compras o servicios de pago.
- Leer, copiar o versionar secretos.
- Añadir material gráfico, sonoro o tipográfico sin licencia compatible.

## Verdad exigible

- Distinguir siempre: **comprobado** (comando y resultado), **implementado sin comprobar**,
  **pendiente** y **bloqueado**.
- No afirmar rendimiento en móvil real, diversión ni legibilidad en dispositivo físico sin
  evidencia de una persona o de ese dispositivo.

## Convenciones

- Lógica pura en `src/app/game/*.ts` sin DOM cuando sea posible, para probarla con `node --test`.
- Todo el render ASCII vive en `AsciiRenderer.ts` (shader) y `GlyphAtlas.ts` (glifos y rampas).
- Textos de interfaz en español.
- Capturas de comprobación en `artifacts/` (no versionado).
