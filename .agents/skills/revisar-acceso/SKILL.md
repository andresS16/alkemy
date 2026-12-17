---
name: revisar-acceso
description: Revisa que cada cooperativa solo vea y modifique lo suyo. Usar cuando se cree o cambie un endpoint o una consulta.
---

# Revisar acceso

Usá esta guía al cambiar endpoints o consultas de `api/src/`. Revisá el diff
contra `main` y seguí las consultas hasta sus datos; no deduzcas reglas que no
estén respaldadas por el código o sus pruebas.

## Mapa de rutas y acceso actual

Las rutas se montan en `api/src/app.ts`; sus handlers están en estos módulos:

- `api/src/auth.ts` (`/api/sesion`): `POST` inicia sesión con email y
  contraseña; `GET` requiere sesión y devuelve la identidad autenticada;
  `DELETE` cierra la sesión.
- `api/src/catalogo.ts` (`GET /api/catalogo`): es público y lista productos
  activos de cooperativas activas. Incluye productos de distintas cooperativas;
  no lo trates como una filtración por sí sola.
- `api/src/productos.ts` (`/api/productos`): todas las rutas requieren
  autenticación. `GET /` lista los productos de la cooperativa autenticada;
  `POST /` crea para esa cooperativa; `GET /:id` y `PATCH /:id` limitan la
  lectura o modificación a esa cooperativa.
- `api/src/pedidos.ts` (`/api/pedidos`): `POST /` es público. Obtiene la
  cooperativa de los productos solicitados, exige que estén activos y
  disponibles y que todos pertenezcan a una sola cooperativa; no toma la
  cooperativa ni el precio del pedido del body. Después de ese handler se
  aplica autenticación: `GET /` lista pedidos de la cooperativa autenticada,
  `GET /:id` muestra solo pedidos de esa cooperativa y
  `PATCH /:id/preparado` prepara solo sus pedidos.

## Pasos de revisión

1. Listá los endpoints y consultas afectados por el diff contra `main`.
   Usá el mapa anterior para ubicar sus rutas y el middleware; confirmá el
   comportamiento en el código actual, no solo en esta guía.
2. Para cada endpoint, indicá el origen de la cooperativa:
   - En rutas autenticadas, `crearMiddlewareAutenticacion` (`auth.ts`) vuelve a
     cargar el usuario activo y su cooperativa activa desde la sesión de
     PostgreSQL, y `obtenerUsuarioAutenticado` entrega ese contexto. Los datos
     de `body` o query no deben reemplazar esa identidad.
   - La creación de pedidos es la excepción: es pública y deriva la cooperativa
     de los productos válidos consultados en la base. Comprueba que no se
     mezclen productos de cooperativas distintas.
   - El catálogo es público y compartido entre cooperativas activas.
3. En cada lectura o escritura privada, comprobá que la consulta use el
   `cooperativaId` autenticado para limitar productos o pedidos. Para pedidos,
   seguí también los `JOIN` a detalles y productos. No exijas ese filtro al
   catálogo público ni a la creación pública de pedidos: comprobá las reglas
   específicas descritas arriba.
4. Considerá también los invariantes de pedidos en `api/schema.sql`: el detalle
   debe corresponder a la cooperativa del pedido y el stock se valida y
   actualiza en la base. Si el cambio toca esos datos, revisá el handler y el
   esquema juntos.
5. Usá o ampliá las pruebas de `api/src/api.integration.test.ts` para verificar
   el aislamiento entre dos cooperativas. Ya hay casos que comprueban que una
   cooperativa no puede listar, leer ni modificar productos ajenos, ni leer o
   preparar pedidos ajenos; también que `cooperativa_id` enviado al crear un
   producto o pedido no suplanta la cooperativa derivada por el servidor, y
   que un pedido no mezcla cooperativas. Ajustá el caso al endpoint cambiado
   y a su acceso previsto; no propongas como falla el acceso público que el
   código define para catálogo y creación de pedidos.
6. Informá cada problema con archivo y línea, el endpoint/consulta afectado y
   el efecto posible. Si el diff no permite comprobar un comportamiento,
   decilo explícitamente. Si no encontrás problemas, indicá qué rutas y pruebas
   revisaste y qué quedó sin verificar.
