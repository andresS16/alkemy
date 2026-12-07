import { Router } from 'express';
import type { Pool } from 'pg';
import { asyncRoute } from './async-route.js';

export function crearRouterCatalogo(pool: Pool): Router {
  const router = Router();

  router.get(
    '/',
    asyncRoute(async (_request, response) => {
      const result = await pool.query(
        `SELECT producto.id::text AS id,
                producto.nombre,
                producto.descripcion,
                producto.precio,
                producto.cantidad_disponible,
                cooperativa.id::text AS cooperativa_id,
                cooperativa.nombre AS cooperativa_nombre
         FROM producto
         JOIN cooperativa ON cooperativa.id = producto.cooperativa_id
         WHERE producto.activo = TRUE
           AND cooperativa.activa = TRUE
         ORDER BY cooperativa.nombre, producto.nombre`,
      );

      response.json({ productos: result.rows });
    }),
  );

  return router;
}
