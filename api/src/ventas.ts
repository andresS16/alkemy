import { Router } from 'express';
import type { Pool } from 'pg';
import { obtenerCooperativaAutenticadaId } from './acceso.js';
import { crearMiddlewareAutenticacion } from './auth.js';
import { asyncRoute } from './async-route.js';

interface VentaPorProductoRow {
  producto_id: string;
  nombre: string;
  cantidad_vendida: string;
}

interface VentaPorMesRow {
  mes: string;
  total_ventas: string;
}

export function crearRouterVentas(pool: Pool): Router {
  const router = Router();
  router.use(crearMiddlewareAutenticacion(pool));

  router.get(
    '/',
    asyncRoute(async (request, response) => {
      const cooperativaId = obtenerCooperativaAutenticadaId(request);
      const [ventasPorProducto, ventasPorMes] = await Promise.all([
        pool.query<VentaPorProductoRow>(
          `SELECT producto.id::text AS producto_id,
                  producto.nombre,
                  SUM(detalle_pedido.cantidad)::text AS cantidad_vendida
           FROM pedido
           JOIN detalle_pedido ON detalle_pedido.pedido_id = pedido.id
           JOIN producto ON producto.id = detalle_pedido.producto_id
           WHERE pedido.cooperativa_id = $1
             AND pedido.estado = 'entregado'
           GROUP BY producto.id, producto.nombre
           ORDER BY SUM(detalle_pedido.cantidad) DESC, producto.nombre`,
          [cooperativaId],
        ),
        pool.query<VentaPorMesRow>(
          `SELECT to_char(date_trunc('month', pedido.creado_en), 'YYYY-MM') AS mes,
                  SUM(detalle_pedido.cantidad * detalle_pedido.precio_unitario)::text
                    AS total_ventas
           FROM pedido
           JOIN detalle_pedido ON detalle_pedido.pedido_id = pedido.id
           WHERE pedido.cooperativa_id = $1
             AND pedido.estado = 'entregado'
           GROUP BY date_trunc('month', pedido.creado_en)
           ORDER BY date_trunc('month', pedido.creado_en)`,
          [cooperativaId],
        ),
      ]);

      response.json({
        ventas_por_producto: ventasPorProducto.rows,
        ventas_por_mes: ventasPorMes.rows,
      });
    }),
  );

  return router;
}
