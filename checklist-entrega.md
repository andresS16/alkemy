# Feria Andina · checklist de entrega

Si algo no coincide con la consigna de la plataforma, vale la consigna.

## Producto
- [ ] RF1 a RF5 funcionan de punta a punta.
- [ ] Cada cooperativa solo ve y modifica lo suyo (probado con dos cooperativas).
- [ ] Se usa bien en el celular.

## Calidad y automatización
- [ ] Tests de las reglas de negocio, con casos borde.
- [ ] Tests de integración de los endpoints principales.
- [ ] Pipeline en verde en `main`.
- [ ] `main` protegida: un PR con el pipeline roto no se puede mergear.

## Documentación
- [ ] `README.md` verificado.
- [ ] `docs/openapi.yaml` coincide con el código.
- [ ] `CHANGELOG.md` y `docs/plan.md`.
- [ ] `docs/bitacora.md`, con aceptados, descartados y cómo se verificó.
- [ ] `docs/impacto.md`, con 5 tareas o más y conclusión.
- [ ] Skills en `.agents/skills/`, usadas en el proyecto.
- [ ] `docs/cheatsheet.md`, de una página.

## Antes de enviar
- [ ] Cloné el repo en una carpeta limpia y seguí el README.
- [ ] No hay secretos ni archivos `.env`, tampoco en el historial.
- [ ] Copié el link al repo.
- [ ] Copié el link a la última corrida del pipeline en `main`.
- [ ] Cada integrante hizo su envío con los mismos links.
