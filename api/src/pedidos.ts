import { Router, type Request } from 'express';
import type { Pool, PoolClient } from 'pg';
import { obtenerCooperativaAutenticadaId } from './acceso.js';
import { crearMiddlewareAutenticacion, obtenerUsuarioAutenticado } from './auth.js';
import { asyncRoute } from './async-route.js';
import { HttpError } from './errors.js';
import { hayStock } from './stock.js';
import { esRegistro, parsearId } from './validacion.js';

interface ItemSolicitado {
  productoId: string;
  cantidad: number;
}

interface ProductoPedidoRow {
  id: string;
  cooperativa_id: string;
  precio: string;
  cantidad_disponible: number;
}

interface PedidoRow {
  pedido_id: string;
  estado: 'pendiente' | 'preparado' | 'entregado';
  creado_en: Date;
  preparado_en: Date | null;
  producto_id: string | null;
  producto_nombre: string | null;
  cantidad: number | null;
  precio_unitario: string | null;
}

function validarItems(value: unknown): ItemSolicitado[] {
  if (!esRegistro(value) || !Array.isArray(value.items) || value.items.length === 0) {
    throw new HttpError(400, 'El pedido debe incluir productos');
  }
  if (value.items.length > 50) {
    throw new HttpError(400, 'El pedido supera el máximo de productos permitido');
  }

  const items = value.items.map((item): ItemSolicitado => {
    if (!esRegistro(item)) {
      throw new HttpError(400, 'Detalle de pedido inválido');
    }

    const productoId = parsearId(item.producto_id);
    if (
      !productoId ||
      typeof item.cantidad !== 'number' ||
      !Number.isInteger(item.cantidad) ||
      item.cantidad <= 0
    ) {
      throw new HttpError(400, 'Detalle de pedido inválido');
    }

    return { productoId, cantidad: item.cantidad };
  });

  if (new Set(items.map((item) => item.productoId)).size !== items.length) {
    throw new HttpError(400, 'Cada producto debe aparecer una sola vez');
  }

  return items;
}

async function rollback(client: PoolClient): Promise<void> {
  await client.query('ROLLBACK');
}

function agruparPedidos(rows: PedidoRow[]) {
  const pedidos = new Map<
    string,
    {
      id: string;
      estado: 'pendiente' | 'preparado' | 'entregado';
      creado_en: Date;
      preparado_en: Date | null;
      productos: Array<{
        producto_id: string;
        nombre: string;
        cantidad: number;
        precio_unitario: string;
      }>;
    }
  >();

  for (const row of rows) {
    let pedido = pedidos.get(row.pedido_id);
    if (!pedido) {
      pedido = {
        id: row.pedido_id,
        estado: row.estado,
        creado_en: row.creado_en,
        preparado_en: row.preparado_en,
        productos: [],
      };
      pedidos.set(row.pedido_id, pedido);
    }

    if (
      row.producto_id !== null &&
      row.producto_nombre !== null &&
      row.cantidad !== null &&
      row.precio_unitario !== null
    ) {
      pedido.productos.push({
        producto_id: row.producto_id,
        nombre: row.producto_nombre,
        cantidad: row.cantidad,
        precio_unitario: row.precio_unitario,
      });
    }
  }

  return [...pedidos.values()];
}

const CONSULTA_PEDIDOS = `
  SELECT pedido.id::text AS pedido_id,
         pedido.estado,
         pedido.creado_en,
         pedido.preparado_en,
         detalle_pedido.producto_id::text AS producto_id,
         producto.nombre AS producto_nombre,
         detalle_pedido.cantidad,
         detalle_pedido.precio_unitario::text AS precio_unitario
  FROM pedido
  LEFT JOIN detalle_pedido ON detalle_pedido.pedido_id = pedido.id
  LEFT JOIN producto ON producto.id = detalle_pedido.producto_id
`;

function requerirComprador(request: Request): void {
  const usuario = obtenerUsuarioAutenticado(request);
  if (usuario.rol !== 'comprador' || usuario.cooperativaId !== null) {
    throw new HttpError(403, 'Permisos insuficientes');
  }
}

export function crearRouterPedidos(pool: Pool): Router {
  const router = Router();

  router.post(
    '/',
    crearMiddlewareAutenticacion(pool),
    asyncRoute(async (request, response) => {
      requerirComprador(request);
      const items = validarItems(request.body as unknown);
      const client = await pool.connect();
      let transaccionIniciada = false;

      try {
        await client.query('BEGIN');
        transaccionIniciada = true;

        const productos = await client.query<ProductoPedidoRow>(
          `SELECT producto.id::text AS id,
                  producto.cooperativa_id::text AS cooperativa_id,
                  producto.precio::text AS precio,
                  producto.cantidad_disponible
           FROM producto
           JOIN cooperativa ON cooperativa.id = producto.cooperativa_id
           WHERE producto.id = ANY($1::bigint[])
             AND producto.activo = TRUE
             AND cooperativa.activa = TRUE
           ORDER BY producto.id
           FOR UPDATE OF producto`,
          [items.map((item) => item.productoId)],
        );

        if (productos.rows.length !== items.length) {
          throw new HttpError(400, 'Hay productos inexistentes o no disponibles');
        }

        const cooperativas = new Set(
          productos.rows.map((producto) => producto.cooperativa_id),
        );
        if (cooperativas.size !== 1) {
          throw new HttpError(400, 'Un pedido solo puede contener productos de una cooperativa');
        }

        const productosPorId = new Map(
          productos.rows.map((producto) => [producto.id, producto]),
        );
        for (const item of items) {
          const producto = productosPorId.get(item.productoId);
          if (!producto || !hayStock(producto.cantidad_disponible, item.cantidad)) {
            throw new HttpError(409, 'Stock insuficiente');
          }
        }

        const cooperativaId = productos.rows[0].cooperativa_id;
        const pedido = await client.query<{ id: string }>(
          `INSERT INTO pedido (cooperativa_id)
           VALUES ($1)
           RETURNING id::text AS id`,
          [cooperativaId],
        );
        const pedidoId = pedido.rows[0].id;

        for (const item of items) {
          const producto = productosPorId.get(item.productoId);
          if (!producto) {
            throw new Error('El producto bloqueado dejó de estar disponible');
          }

          await client.query(
            `INSERT INTO detalle_pedido
               (pedido_id, producto_id, cantidad, precio_unitario)
             VALUES ($1, $2, $3, $4)`,
            [pedidoId, item.productoId, item.cantidad, producto.precio],
          );
        }

        await client.query('COMMIT');
        transaccionIniciada = false;
        response.status(201).json({ pedido: { id: pedidoId } });
      } catch (error) {
        if (transaccionIniciada) {
          try {
            await rollback(client);
          } catch (rollbackError) {
            throw new AggregateError(
              [error, rollbackError],
              'Falló la operación y también su reversión',
            );
          }
        }
        throw error;
      } finally {
        client.release();
      }
    }),
  );

  router.use(crearMiddlewareAutenticacion(pool));

  router.get(
    '/',
    asyncRoute(async (request, response) => {
      const cooperativaId = obtenerCooperativaAutenticadaId(request);
      const result = await pool.query<PedidoRow>(
        `${CONSULTA_PEDIDOS}
         WHERE pedido.cooperativa_id = $1
         ORDER BY pedido.creado_en DESC, pedido.id, detalle_pedido.producto_id`,
        [cooperativaId],
      );

      response.json({ pedidos: agruparPedidos(result.rows) });
    }),
  );

  router.get(
    '/:id',
    asyncRoute(async (request, response) => {
      const cooperativaId = obtenerCooperativaAutenticadaId(request);
      const id = parsearId(request.params.id);
      if (!id) {
        throw new HttpError(404, 'Pedido no encontrado');
      }

      const result = await pool.query<PedidoRow>(
        `${CONSULTA_PEDIDOS}
         WHERE pedido.id = $1
           AND pedido.cooperativa_id = $2
         ORDER BY detalle_pedido.producto_id`,
        [id, cooperativaId],
      );

      if (result.rows.length === 0) {
        throw new HttpError(404, 'Pedido no encontrado');
      }

      response.json({ pedido: agruparPedidos(result.rows)[0] });
    }),
  );

  router.patch(
    '/:id/preparado',
    asyncRoute(async (request, response) => {
      const cooperativaId = obtenerCooperativaAutenticadaId(request);
      const id = parsearId(request.params.id);
      if (!id) {
        throw new HttpError(404, 'Pedido no encontrado');
      }

      const result = await pool.query(
        `UPDATE pedido
         SET estado = 'preparado'
         WHERE id = $1
           AND cooperativa_id = $2
           AND estado <> 'entregado'
         RETURNING id::text AS id, estado, creado_en, preparado_en`,
        [id, cooperativaId],
      );

      if (!result.rows[0]) {
        throw new HttpError(404, 'Pedido no encontrado');
      }

      response.json({ pedido: result.rows[0] });
    }),
  );

  router.patch(
    '/:id/entregado',
    asyncRoute(async (request, response) => {
      const cooperativaId = obtenerCooperativaAutenticadaId(request);
      const id = parsearId(request.params.id);
      if (!id) {
        throw new HttpError(404, 'Pedido no encontrado');
      }

      const result = await pool.query(
        `UPDATE pedido
         SET estado = 'entregado'
         WHERE id = $1
           AND cooperativa_id = $2
           AND estado = 'preparado'
         RETURNING id::text AS id, estado, creado_en, preparado_en`,
        [id, cooperativaId],
      );

      if (!result.rows[0]) {
        throw new HttpError(404, 'Pedido no encontrado');
      }

      response.json({ pedido: result.rows[0] });
    }),
  );

  return router;
}
