import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { crearBaseAislada, type BaseAislada } from './test-utils/integration.js';

async function crearPedidoConDetalle(
  pool: BaseAislada['pool'],
  cooperativaId: string,
  productoId: string,
  cantidad = 1,
): Promise<string> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const pedido = await client.query<{ id: string }>(
      `INSERT INTO pedido (cooperativa_id)
       VALUES ($1)
       RETURNING id::text AS id`,
      [cooperativaId],
    );
    const pedidoId = pedido.rows[0].id;
    const producto = await client.query<{ precio: string }>(
      'SELECT precio::text AS precio FROM producto WHERE id = $1',
      [productoId],
    );
    await client.query(
      `INSERT INTO detalle_pedido
         (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, $3, $4)`,
      [pedidoId, productoId, cantidad, producto.rows[0].precio],
    );
    await client.query('COMMIT');
    return pedidoId;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

describe('PostgreSQL: restricciones y triggers del esquema', () => {
  let base: BaseAislada | undefined;
  let cooperativaA: string;
  let cooperativaB: string;
  let productoA: string;
  let productoA2: string;
  let productoB: string;

  beforeAll(async () => {
    base = await crearBaseAislada();
    const cooperativas = await base.pool.query<{ id: string; nombre: string }>(
      `INSERT INTO cooperativa (nombre)
       VALUES ('Esquema A'), ('Esquema B')
       RETURNING id::text AS id, nombre`,
    );
    cooperativaA = cooperativas.rows.find((row) => row.nombre === 'Esquema A')!.id;
    cooperativaB = cooperativas.rows.find((row) => row.nombre === 'Esquema B')!.id;

    const productos = await base.pool.query<{
      id: string;
      nombre: string;
    }>(
      `INSERT INTO producto
         (cooperativa_id, nombre, precio, cantidad_disponible)
       VALUES ($1, 'A1', 10.00, 10),
              ($1, 'A2', 20.00, 5),
              ($2, 'B1', 30.00, 10)
       RETURNING id::text AS id, nombre`,
      [cooperativaA, cooperativaB],
    );
    productoA = productos.rows.find((row) => row.nombre === 'A1')!.id;
    productoA2 = productos.rows.find((row) => row.nombre === 'A2')!.id;
    productoB = productos.rows.find((row) => row.nombre === 'B1')!.id;
  }, 30_000);

  afterAll(async () => {
    await base?.cerrar();
  });

  it('descuenta, ajusta y restaura stock con detalles', async () => {
    if (!base) throw new Error('Falta la base aislada');
    const pedidoId = await crearPedidoConDetalle(
      base.pool,
      cooperativaA,
      productoA,
      2,
    );
    await base.pool.query(
      `INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, 1, 20.00)`,
      [pedidoId, productoA2],
    );

    const stockInicial = await base.pool.query<{ id: string; stock: number }>(
      `SELECT id::text AS id, cantidad_disponible AS stock
       FROM producto WHERE id = ANY($1::bigint[]) ORDER BY id`,
      [[productoA, productoA2]],
    );
    expect(stockInicial.rows).toEqual([
      { id: productoA, stock: 8 },
      { id: productoA2, stock: 4 },
    ]);

    await base.pool.query(
      `UPDATE detalle_pedido
       SET cantidad = 3
       WHERE pedido_id = $1 AND producto_id = $2`,
      [pedidoId, productoA],
    );
    const stockAjustado = await base.pool.query<{ stock: number }>(
      'SELECT cantidad_disponible AS stock FROM producto WHERE id = $1',
      [productoA],
    );
    expect(stockAjustado.rows[0].stock).toBe(7);

    await base.pool.query(
      'DELETE FROM detalle_pedido WHERE pedido_id = $1 AND producto_id = $2',
      [pedidoId, productoA2],
    );
    const stockRestaurado = await base.pool.query<{ stock: number }>(
      'SELECT cantidad_disponible AS stock FROM producto WHERE id = $1',
      [productoA2],
    );
    expect(stockRestaurado.rows[0].stock).toBe(5);
  });

  it('rechaza detalles de otra cooperativa y cambios de producto o pedido', async () => {
    if (!base) throw new Error('Falta la base aislada');
    const pedidoAId = await crearPedidoConDetalle(
      base.pool,
      cooperativaA,
      productoA,
    );
    const pedidoBId = await crearPedidoConDetalle(
      base.pool,
      cooperativaB,
      productoB,
    );

    await expect(
      base.pool.query(
        `INSERT INTO detalle_pedido
           (pedido_id, producto_id, cantidad, precio_unitario)
         VALUES ($1, $2, 1, 30.00)`,
        [pedidoAId, productoB],
      ),
    ).rejects.toThrow('El producto debe pertenecer a la cooperativa del pedido');

    await expect(
      base.pool.query(
        `UPDATE detalle_pedido
         SET producto_id = $1
         WHERE pedido_id = $2 AND producto_id = $3`,
        [productoB, pedidoAId, productoA],
      ),
    ).rejects.toThrow('No se puede cambiar el pedido o producto de un detalle');

    await expect(
      base.pool.query(
        `UPDATE detalle_pedido
         SET pedido_id = $1
         WHERE pedido_id = $2 AND producto_id = $3`,
        [pedidoBId, pedidoAId, productoA],
      ),
    ).rejects.toThrow('No se puede cambiar el pedido o producto de un detalle');
  });

  it('exige al menos un detalle y no permite eliminar el último', async () => {
    if (!base) throw new Error('Falta la base aislada');

    await expect(
      base.pool.query(
        'INSERT INTO pedido (cooperativa_id) VALUES ($1)',
        [cooperativaA],
      ),
    ).rejects.toThrow('Un pedido debe contener al menos un producto');

    const pedidoId = await crearPedidoConDetalle(
      base.pool,
      cooperativaA,
      productoA,
    );
    const stockAntes = await base.pool.query<{ stock: number }>(
      'SELECT cantidad_disponible AS stock FROM producto WHERE id = $1',
      [productoA],
    );

    await expect(
      base.pool.query(
        'DELETE FROM detalle_pedido WHERE pedido_id = $1 AND producto_id = $2',
        [pedidoId, productoA],
      ),
    ).rejects.toThrow('Un pedido debe contener al menos un producto');

    const detalle = await base.pool.query(
      'SELECT 1 FROM detalle_pedido WHERE pedido_id = $1 AND producto_id = $2',
      [pedidoId, productoA],
    );
    const stockDespues = await base.pool.query<{ stock: number }>(
      'SELECT cantidad_disponible AS stock FROM producto WHERE id = $1',
      [productoA],
    );
    expect(detalle.rowCount).toBe(1);
    expect(stockDespues.rows[0].stock).toBe(stockAntes.rows[0].stock);
  });

  it('mantiene coherente el estado y la fecha de preparado', async () => {
    if (!base) throw new Error('Falta la base aislada');
    const pedidoId = await crearPedidoConDetalle(
      base.pool,
      cooperativaA,
      productoA2,
    );

    await base.pool.query(
      "UPDATE pedido SET estado = 'preparado' WHERE id = $1",
      [pedidoId],
    );
    const preparado = await base.pool.query<{ estado: string; preparado_en: Date | null }>(
      'SELECT estado, preparado_en FROM pedido WHERE id = $1',
      [pedidoId],
    );
    expect(preparado.rows[0].estado).toBe('preparado');
    expect(preparado.rows[0].preparado_en).not.toBeNull();

    await base.pool.query(
      "UPDATE pedido SET estado = 'entregado' WHERE id = $1",
      [pedidoId],
    );
    const entregado = await base.pool.query<{
      estado: string;
      preparado_en: Date | null;
    }>(
      'SELECT estado, preparado_en FROM pedido WHERE id = $1',
      [pedidoId],
    );
    expect(entregado.rows[0].estado).toBe('entregado');
    expect(entregado.rows[0].preparado_en?.toISOString()).toBe(
      preparado.rows[0].preparado_en?.toISOString(),
    );

    await base.pool.query(
      "UPDATE pedido SET estado = 'pendiente' WHERE id = $1",
      [pedidoId],
    );
    const pendiente = await base.pool.query<{ estado: string; preparado_en: Date | null }>(
      'SELECT estado, preparado_en FROM pedido WHERE id = $1',
      [pedidoId],
    );
    expect(pendiente.rows[0]).toEqual({
      estado: 'pendiente',
      preparado_en: null,
    });
  });

  it('rechaza precios y stock negativos, y cantidades de detalle no positivas', async () => {
    if (!base) throw new Error('Falta la base aislada');

    await expect(
      base.pool.query(
        `INSERT INTO producto
           (cooperativa_id, nombre, precio, cantidad_disponible)
         VALUES ($1, 'Precio inválido', -1, 1)`,
        [cooperativaA],
      ),
    ).rejects.toThrow();

    await expect(
      base.pool.query(
        `INSERT INTO producto
           (cooperativa_id, nombre, precio, cantidad_disponible)
         VALUES ($1, 'Stock inválido', 1, -1)`,
        [cooperativaA],
      ),
    ).rejects.toThrow();

    const pedidoId = await crearPedidoConDetalle(
      base.pool,
      cooperativaA,
      productoA2,
    );
    await expect(
      base.pool.query(
        `INSERT INTO detalle_pedido
           (pedido_id, producto_id, cantidad, precio_unitario)
         VALUES ($1, $2, 0, 1)`,
        [pedidoId, productoA],
      ),
    ).rejects.toThrow();

    await expect(
      base.pool.query(
        `INSERT INTO detalle_pedido
           (pedido_id, producto_id, cantidad, precio_unitario)
         VALUES ($1, $2, 1, -1)`,
        [pedidoId, productoA],
      ),
    ).rejects.toThrow();
  });
});
