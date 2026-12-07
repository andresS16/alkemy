# Plan de trabajo

Las etapas y su estado se basan en el código, las pruebas y la documentación
existente, especialmente la [bitácora](./bitacora.md), el
[README](../README.md) y el [checklist de entrega](../checklist-entrega.md).
La documentación disponible no establece fechas, responsables ni una
secuencia cronológica detallada; por eso no se asignan.

| Etapa | Trabajo documentado o implementado | Estado y evidencia |
|---|---|---|
| Análisis del alcance y del repositorio | Revisar la estructura del proyecto y distinguir la aplicación de las carpetas de referencia; mantener el trabajo dentro de la consigna. | **Realizada según la bitácora.** La bitácora registra la revisión de estructura y alcance. |
| Base de datos y configuración | Definir el esquema PostgreSQL, las relaciones, restricciones y triggers; configurar la conexión para API y pruebas. | **Implementada.** Existe `api/schema.sql`; el README documenta la configuración. La bitácora registra que se resolvió la conexión y se ejecutaron pruebas de API. |
| API y reglas de negocio | Implementar sesiones, catálogo, gestión de productos, pedidos, aislamiento por cooperativa y control de stock. | **Implementada en el código.** Las rutas están en `api/src/`; hay pruebas de integración y de reglas de negocio en `api/src/*.test.ts`. |
| Aplicación web | Integrar catálogo público, carrito, acceso de usuarios y pantallas de gestión de productos y pedidos. | **Implementada en el código.** La interfaz y el cliente de API están en `web/src/`. |
| Pruebas y validación del MVP | Probar endpoints, reglas del esquema, separación entre cooperativas, recorridos funcionales y visualización móvil. | **Realizada según la bitácora.** Esta registra pruebas de API y frontend, uso de dos cooperativas, un recorrido manual del MVP y revisión móvil a 393 px. El checklist aún deja estos puntos sin marcar, por lo que corresponde confirmar la evidencia final. |
| Documentación del proyecto | Mantener bitácora, impacto, cheatsheet y OpenAPI; completar changelog y plan de trabajo. | **Documentos presentes después de esta tarea.** Queda pendiente revisar y marcar los ítems de documentación del checklist; no se modificó ese archivo. |
| CI y preparación de entrega | Ejecutar verificaciones para API y frontend en CI; validar la entrega desde un clon limpio, la protección de `main` y la ausencia de secretos en el historial. | **Parcialmente implementada / pendiente de confirmación.** `.github/workflows/ci.yml` configura `typecheck` y `test` en pull requests y pushes a `main`. El resultado de la última corrida, la protección de rama, la revisión del clon limpio y los pasos de envío no se pueden confirmar con los archivos locales consultados; el checklist los deja sin marcar. |

No se asignan responsables porque la documentación consultada no identifica
personas responsables por etapa.
