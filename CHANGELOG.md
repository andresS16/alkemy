# Changelog

Este registro resume funcionalidades comprobables en el código y el estado de
la documentación consultada. No se agregan fechas ni versiones porque no hay
un historial de publicación documentado.

## Implementado

- API con sesiones persistidas en PostgreSQL, autenticación de usuarios activos
  y asociación de usuarios con cooperativas.
- Catálogo público de productos publicados pertenecientes a cooperativas
  activas.
- Gestión autenticada de productos: alta, consulta, edición y publicación o
  despublicación, limitada a la cooperativa de la sesión.
- Creación de pedidos desde el catálogo. Se valida que los productos estén
  disponibles, pertenezcan a una sola cooperativa y tengan stock suficiente;
  el stock se descuenta y se conserva el precio unitario del pedido.
- Consulta y preparación de pedidos, con lectura y modificación limitadas a la
  cooperativa autenticada.
- Esquema PostgreSQL con restricciones y triggers para stock, detalles de
  pedidos y estado de preparación.
- Aplicación web con catálogo, carrito, inicio y cierre de sesión, gestión de
  productos y consulta y preparación de pedidos.
- Pruebas automatizadas de API, reglas de negocio, esquema y frontend. La
  bitácora registra su ejecución, además de comprobaciones manuales del MVP,
  aislamiento entre cooperativas y visualización móvil.
- Workflow de CI configurado para instalar dependencias y ejecutar
  `typecheck` y `test` en `api` y `web` al abrir pull requests y al actualizar
  `main`.
- Documentación del proyecto en `docs/`, incluyendo bitácora, impacto,
  cheatsheet y especificación OpenAPI.

## Pendiente de verificación o cierre

El [checklist de entrega](./checklist-entrega.md) consultado tiene sus casillas
sin marcar. Esto no demuestra que las funcionalidades estén ausentes: varias
se encuentran implementadas en el código y la bitácora registra
comprobaciones. Queda por confirmar o completar explícitamente:

- Contrastar RF1 a RF5, el aislamiento entre cooperativas y el uso móvil con
  los criterios finales de la consigna.
- Confirmar una corrida exitosa del pipeline en `main` y la protección de esa
  rama.
- Verificar el README mediante una instalación desde una carpeta limpia y
  comprobar que no haya secretos, incluidos los del historial.
- Revisar y marcar el checklist con evidencia actual; confirmar los enlaces de
  entrega y los envíos de cada integrante.
