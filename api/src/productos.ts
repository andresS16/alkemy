import { Router } from 'express';
import type { Pool } from 'pg';
import { obtenerCooperativaAutenticadaId } from './acceso.js';
import { crearMiddlewareAutenticacion } from './auth.js';
import { asyncRoute } from './async-route.js';
import { HttpError } from './errors.js';
import { esRegistro, parsearId } from './validacion.js';

interface ProductoEntrada {
  nombre: string;
  descripcion: string | null;
  precio: number;
  cantidadDisponible: number;
}

function validarProducto(value: unknown): ProductoEntrada {
  if (!esRegistro(value)) {
    throw new HttpError(400, 'Datos de producto inválidos');
  }

  const nombre = typeof value.nombre === 'string' ? value.nombre.trim() : '';
  const descripcion =
    value.descripcion === undefined || value.descripcion === null
      ? null
      : typeof value.descripcion === 'string'
        ? value.descripcion
        : undefined;

  if (
    nombre.length === 0 ||
    nombre.length > 150 ||
    descripcion === undefined ||
    typeof value.precio !== 'number' ||
    !Number.isFinite(value.precio) ||
    value.precio < 0 ||
    !Number.isInteger(value.cantidad_disponible) ||
    (value.cantidad_disponible as number) < 0
  ) {
    throw new HttpError(400, 'Datos de producto inválidos');
  }

  return {
    nombre,
    descripcion,
    precio: value.precio,
    cantidadDisponible: value.cantidad_disponible as number,
  };
}

export function crearRouterProductos(pool: Pool): Router {
  const router = Router();
  router.use(crearMiddlewareAutenticacion(pool));

  router.get(
    '/',
    asyncRoute(async (request, response) => {
      const cooperativaId = obtenerCooperativaAutenticadaId(request);
      const result = await pool.query(
        `SELECT id::text AS id, nombre, descripcion, precio,
                cantidad_disponible, activo, creado_en
         FROM producto
         WHERE cooperativa_id = $1
         ORDER BY creado_en DESC, id`,
        [cooperativaId],
      );

      response.json({ productos: result.rows });
    }),
  );

  router.post(
    '/',
    asyncRoute(async (request, response) => {
      const cooperativaId = obtenerCooperativaAutenticadaId(request);
      const producto = validarProducto(request.body as unknown);
      const result = await pool.query(
        `INSERT INTO producto
           (cooperativa_id, nombre, descripcion, precio, cantidad_disponible)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id::text AS id, nombre, descripcion, precio,
                   cantidad_disponible, activo, creado_en`,
        [
          cooperativaId,
          producto.nombre,
          producto.descripcion,
          producto.precio,
          producto.cantidadDisponible,
        ],
      );

      response.status(201).json({ producto: result.rows[0] });
    }),
  );

  router.get(
    '/:id',
    asyncRoute(async (request, response) => {
      const cooperativaId = obtenerCooperativaAutenticadaId(request);
      const id = parsearId(request.params.id);
      if (!id) {
        throw new HttpError(404, 'Producto no encontrado');
      }

      const result = await pool.query(
        `SELECT id::text AS id, nombre, descripcion, precio,
                cantidad_disponible, activo, creado_en
         FROM producto
         WHERE id = $1 AND cooperativa_id = $2`,
        [id, cooperativaId],
      );

      if (!result.rows[0]) {
        throw new HttpError(404, 'Producto no encontrado');
      }

      response.json({ producto: result.rows[0] });
    }),
  );

  router.patch(
    '/:id',
    asyncRoute(async (request, response) => {
      const cooperativaId = obtenerCooperativaAutenticadaId(request);
      const id = parsearId(request.params.id);
      const body: unknown = request.body;
      if (!id) {
        throw new HttpError(404, 'Producto no encontrado');
      }
      if (!esRegistro(body)) {
        throw new HttpError(400, 'Datos de producto inválidos');
      }

      const cambios: Array<{ columna: string; valor: unknown }> = [];
      if ('nombre' in body) {
        const nombre = typeof body.nombre === 'string' ? body.nombre.trim() : '';
        if (nombre.length === 0 || nombre.length > 150) {
          throw new HttpError(400, 'Nombre de producto inválido');
        }
        cambios.push({ columna: 'nombre', valor: nombre });
      }
      if ('descripcion' in body) {
        if (body.descripcion !== null && typeof body.descripcion !== 'string') {
          throw new HttpError(400, 'Descripción inválida');
        }
        cambios.push({ columna: 'descripcion', valor: body.descripcion });
      }
      if ('precio' in body) {
        if (
          typeof body.precio !== 'number' ||
          !Number.isFinite(body.precio) ||
          body.precio < 0
        ) {
          throw new HttpError(400, 'Precio inválido');
        }
        cambios.push({ columna: 'precio', valor: body.precio });
      }
      if ('cantidad_disponible' in body) {
        if (
          typeof body.cantidad_disponible !== 'number' ||
          !Number.isInteger(body.cantidad_disponible) ||
          body.cantidad_disponible < 0
        ) {
          throw new HttpError(400, 'Stock inválido');
        }
        cambios.push({
          columna: 'cantidad_disponible',
          valor: body.cantidad_disponible,
        });
      }
      if ('activo' in body) {
        if (typeof body.activo !== 'boolean') {
          throw new HttpError(400, 'Estado de publicación inválido');
        }
        cambios.push({ columna: 'activo', valor: body.activo });
      }
      if (cambios.length === 0) {
        throw new HttpError(400, 'No hay cambios válidos');
      }

      const valores: unknown[] = [];
      const asignaciones = cambios.map(({ columna, valor }, index) => {
        valores.push(valor);
        return `${columna} = $${index + 1}`;
      });
      valores.push(id, cooperativaId);

      const result = await pool.query(
        `UPDATE producto
         SET ${asignaciones.join(', ')}
         WHERE id = $${valores.length - 1}
           AND cooperativa_id = $${valores.length}
         RETURNING id::text AS id, nombre, descripcion, precio,
                   cantidad_disponible, activo, creado_en`,
        valores,
      );

      if (!result.rows[0]) {
        throw new HttpError(404, 'Producto no encontrado');
      }

      response.json({ producto: result.rows[0] });
    }),
  );

  return router;
}
