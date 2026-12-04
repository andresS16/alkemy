# Plantillas del proyecto integrador

1. Copien el contenido de `plantillas/` a la raíz del repo del equipo (incluye las carpetas `.agents` y `.github`). No pisen archivos que ya tengan.
2. Completen lo que está entre `⟪ ⟫` y borren los ejemplos.
3. `ci.yml` supone carpetas `api/` y `web/`, cada una con `package-lock.json` y los scripts `typecheck` y `test`. La API toma la base de las variables `PG*`, y los tests cargan `api/schema.sql`.
4. Después de la primera corrida, protejan `main` y marquen como obligatorios los checks `test (api)` y `test (web)`.
5. Antes de entregar, repasen `checklist-entrega.md`.
