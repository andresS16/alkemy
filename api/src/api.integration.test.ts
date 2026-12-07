import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from './password.js';
import { crearContextoApi, type ContextoApi } from './test-utils/integration.js';

const PASSWORD_A = 'clave-segura-cooperativa-a';
const PASSWORD_B = 'clave-segura-cooperativa-b';

interface LoginResult {
  cookie: string;
  response: Response;
}

describe('API: sesiones, aislamiento y pedidos', () => {
  let contexto: ContextoApi | undefined;
  let cooperativaA: string;
  let cooperativaB: string;
  let usuarioA: string;
  let usuarioB: string;
  let productoA: string;
  let productoAgotadoA: string;
  let productoB: string;
  let pedidoA: string;
  let pedidoB: string;

  async function iniciarSesion(email: string, password: string): Promise<LoginResult> {
    if (!contexto) {
      throw new Error('Falta el contexto de integración');
    }

    const response = await fetch(`${contexto.baseUrl}/api/sesion`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const setCookie = response.headers.get('set-cookie');
    if (!setCookie) {
      throw new Error('El inicio de sesión no devolvió una cookie');
    }

    return { cookie: setCookie.split(';', 1)[0], response };
  }

  async function crearPedido(productoId: string, cantidad: number): Promise<string> {
    if (!contexto) {
      throw new Error('Falta el contexto de integración');
    }

    const response = await fetch(`${contexto.baseUrl}/api/pedidos`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        items: [{ producto_id: productoId, cantidad }],
      }),
    });
    if (response.status !== 201) {
      throw new Error(`No se pudo preparar el pedido de prueba: ${response.status}`);
    }

    const body: { pedido: { id: string } } = await response.json();
    return body.pedido.id;
  }

  beforeAll(async () => {
    contexto = await crearContextoApi();
    const { pool, baseUrl } = contexto;

    const cooperativas = await pool.query<{ id: string; nombre: string }>(
      `INSERT INTO cooperativa (nombre)
       VALUES ('Cooperativa integración A'), ('Cooperativa integración B')
       RETURNING id::text AS id, nombre`,
    );
    cooperativaA = cooperativas.rows.find((row) => row.nombre.endsWith('A'))!.id;
    cooperativaB = cooperativas.rows.find((row) => row.nombre.endsWith('B'))!.id;

    const [passwordHashA, passwordHashB] = await Promise.all([
      hashPassword(PASSWORD_A),
      hashPassword(PASSWORD_B),
    ]);
    const usuarios = await pool.query<{ id: string; email: string }>(
      `INSERT INTO usuario (cooperativa_id, email, password_hash)
       VALUES ($1, 'a@integracion.test', $2),
              ($3, 'b@integracion.test', $4)
       RETURNING id::text AS id, email`,
      [cooperativaA, passwordHashA, cooperativaB, passwordHashB],
    );
    usuarioA = usuarios.rows.find((row) => row.email === 'a@integracion.test')!.id;
    usuarioB = usuarios.rows.find((row) => row.email === 'b@integracion.test')!.id;

    const productos = await pool.query<{
      id: string;
      nombre: string;
      cooperativa_id: string;
    }>(
      `INSERT INTO producto
         (cooperativa_id, nombre, descripcion, precio, cantidad_disponible)
       VALUES ($1, 'Producto A', 'Descripción A', 125.50, 10),
              ($1, 'Agotado A', 'Sin unidades', 12.00, 0),
              ($2, 'Producto B', 'Descripción B', 80.00, 10)
       RETURNING id::text AS id, nombre, cooperativa_id::text`,
      [cooperativaA, cooperativaB],
    );
    productoA = productos.rows.find((row) => row.nombre === 'Producto A')!.id;
    productoAgotadoA = productos.rows.find((row) => row.nombre === 'Agotado A')!.id;
    productoB = productos.rows.find((row) => row.nombre === 'Producto B')!.id;

    pedidoA = await crearPedido(productoA, 1);
    pedidoB = await crearPedido(productoB, 1);

    const health = await fetch(`${baseUrl}/api/catalogo`);
    expect(health.status).toBe(200);
  }, 30_000);

  afterAll(async () => {
    await contexto?.cerrar();
  });

  it('autentica, persiste la sesión en PostgreSQL y permite cerrar sesión', async () => {
    if (!contexto) throw new Error('Falta el contexto de integración');

    const anonimo = await fetch(`${contexto.baseUrl}/api/productos`);
    expect(anonimo.status).toBe(401);

    const credencialesInvalidas = await fetch(`${contexto.baseUrl}/api/sesion`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'a@integracion.test', password: 'incorrecta' }),
    });
    expect(credencialesInvalidas.status).toBe(401);

    const sesion = await iniciarSesion('a@integracion.test', PASSWORD_A);
    expect(sesion.response.status).toBe(200);
    expect(sesion.response.headers.get('set-cookie')).toMatch(/HttpOnly/i);
    expect(sesion.response.headers.get('set-cookie')).toMatch(/SameSite=Lax/i);

    const identidad = await fetch(`${contexto.baseUrl}/api/sesion`, {
      headers: { cookie: sesion.cookie },
    });
    expect(identidad.status).toBe(200);
    const identidadBody: {
      usuario: { id: string; cooperativaId: string };
    } = await identidad.json();
    expect(identidadBody.usuario).toEqual({
      id: usuarioA,
      cooperativaId: cooperativaA,
    });

    const sesionesGuardadas = await contexto.pool.query<{ cantidad: string }>(
      'SELECT COUNT(*)::text AS cantidad FROM sesion',
    );
    expect(Number(sesionesGuardadas.rows[0].cantidad)).toBeGreaterThan(0);

    const cierre = await fetch(`${contexto.baseUrl}/api/sesion`, {
      method: 'DELETE',
      headers: { cookie: sesion.cookie },
    });
    expect(cierre.status).toBe(204);

    const sesionCerrada = await fetch(`${contexto.baseUrl}/api/sesion`, {
      headers: { cookie: sesion.cookie },
    });
    expect(sesionCerrada.status).toBe(401);
  });

  it('limita la gestión de productos a la cooperativa autenticada', async () => {
    if (!contexto) throw new Error('Falta el contexto de integración');
    const sesionA = await iniciarSesion('a@integracion.test', PASSWORD_A);
    expect(sesionA.response.status).toBe(200);

    const listadoA = await fetch(`${contexto.baseUrl}/api/productos`, {
      headers: { cookie: sesionA.cookie },
    });
    expect(listadoA.status).toBe(200);
    const listadoBody: { productos: Array<{ id: string }> } = await listadoA.json();
    expect(listadoBody.productos.map((producto) => producto.id)).toContain(productoA);
    expect(listadoBody.productos.map((producto) => producto.id)).not.toContain(productoB);

    const productoAjeno = await fetch(
      `${contexto.baseUrl}/api/productos/${productoB}`,
      { headers: { cookie: sesionA.cookie } },
    );
    expect(productoAjeno.status).toBe(404);

    const intentoEdicionAjeno = await fetch(
      `${contexto.baseUrl}/api/productos/${productoB}`,
      {
        method: 'PATCH',
        headers: {
          cookie: sesionA.cookie,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ nombre: 'Modificado por A' }),
      },
    );
    expect(intentoEdicionAjeno.status).toBe(404);

    const creacion = await fetch(`${contexto.baseUrl}/api/productos`, {
      method: 'POST',
      headers: {
        cookie: sesionA.cookie,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        nombre: 'Producto nuevo de A',
        descripcion: null,
        precio: 32.5,
        cantidad_disponible: 3,
        cooperativa_id: cooperativaB,
      }),
    });
    expect(creacion.status).toBe(201);
    const creado: { producto: { id: string } } = await creacion.json();

    const propietario = await contexto.pool.query<{ cooperativa_id: string }>(
      'SELECT cooperativa_id::text FROM producto WHERE id = $1',
      [creado.producto.id],
    );
    expect(propietario.rows[0].cooperativa_id).toBe(cooperativaA);

    const nombreB = await contexto.pool.query<{ nombre: string }>(
      'SELECT nombre FROM producto WHERE id = $1',
      [productoB],
    );
    expect(nombreB.rows[0].nombre).toBe('Producto B');
  });

  it('deriva la cooperativa del pedido desde los productos y conserva el precio histórico por API', async () => {
    if (!contexto) throw new Error('Falta el contexto de integración');
    const sesionA = await iniciarSesion('a@integracion.test', PASSWORD_A);
    expect(sesionA.response.status).toBe(200);

    const creacion = await fetch(`${contexto.baseUrl}/api/pedidos`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        cooperativa_id: cooperativaB,
        items: [{ producto_id: productoA, cantidad: 2, precio_unitario: 0 }],
      }),
    });
    expect(creacion.status).toBe(201);
    const creado: { pedido: { id: string } } = await creacion.json();

    const propietario = await contexto.pool.query<{ cooperativa_id: string }>(
      'SELECT cooperativa_id::text FROM pedido WHERE id = $1',
      [creado.pedido.id],
    );
    expect(propietario.rows[0].cooperativa_id).toBe(cooperativaA);

    const precioAntes = await fetch(
      `${contexto.baseUrl}/api/pedidos/${creado.pedido.id}`,
      { headers: { cookie: sesionA.cookie } },
    );
    expect(precioAntes.status).toBe(200);
    const pedidoAntes: {
      pedido: { productos: Array<{ precio_unitario: string }> };
    } = await precioAntes.json();
    expect(pedidoAntes.pedido.productos[0].precio_unitario).toBe('125.50');

    const actualizarPrecio = await fetch(
      `${contexto.baseUrl}/api/productos/${productoA}`,
      {
        method: 'PATCH',
        headers: {
          cookie: sesionA.cookie,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ precio: 199.99 }),
      },
    );
    expect(actualizarPrecio.status).toBe(200);

    const precioDespues = await fetch(
      `${contexto.baseUrl}/api/pedidos/${creado.pedido.id}`,
      { headers: { cookie: sesionA.cookie } },
    );
    const pedidoDespues: {
      pedido: { productos: Array<{ precio_unitario: string }> };
    } = await precioDespues.json();
    expect(pedidoDespues.pedido.productos[0].precio_unitario).toBe('125.50');
  });

  it('rechaza pedidos mixtos o sin stock sin crear pedidos ni descontar unidades', async () => {
    if (!contexto) throw new Error('Falta el contexto de integración');

    const pedidosAntes = await contexto.pool.query<{ cantidad: string }>(
      'SELECT COUNT(*)::text AS cantidad FROM pedido',
    );
    const stockAntes = await contexto.pool.query<{
      id: string;
      cantidad_disponible: number;
    }>(
      'SELECT id::text AS id, cantidad_disponible FROM producto WHERE id = ANY($1::bigint[])',
      [[productoA, productoAgotadoA, productoB]],
    );

    const pedidoMixto = await fetch(`${contexto.baseUrl}/api/pedidos`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        items: [
          { producto_id: productoA, cantidad: 1 },
          { producto_id: productoB, cantidad: 1 },
        ],
      }),
    });
    expect(pedidoMixto.status).toBe(400);

    const pedidoSinStock = await fetch(`${contexto.baseUrl}/api/pedidos`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        items: [
          { producto_id: productoA, cantidad: 1 },
          { producto_id: productoAgotadoA, cantidad: 1 },
        ],
      }),
    });
    expect(pedidoSinStock.status).toBe(409);

    const pedidosDespues = await contexto.pool.query<{ cantidad: string }>(
      'SELECT COUNT(*)::text AS cantidad FROM pedido',
    );
    const stockDespues = await contexto.pool.query<{
      id: string;
      cantidad_disponible: number;
    }>(
      'SELECT id::text AS id, cantidad_disponible FROM producto WHERE id = ANY($1::bigint[])',
      [[productoA, productoAgotadoA, productoB]],
    );
    expect(pedidosDespues.rows[0].cantidad).toBe(pedidosAntes.rows[0].cantidad);
    expect(stockDespues.rows).toEqual(stockAntes.rows);
  });

  it('aísla lectura y preparación de pedidos entre cooperativas', async () => {
    if (!contexto) throw new Error('Falta el contexto de integración');
    const sesionA = await iniciarSesion('a@integracion.test', PASSWORD_A);
    const sesionB = await iniciarSesion('b@integracion.test', PASSWORD_B);
    expect(sesionA.response.status).toBe(200);
    expect(sesionB.response.status).toBe(200);

    const listadoA = await fetch(`${contexto.baseUrl}/api/pedidos`, {
      headers: { cookie: sesionA.cookie },
    });
    const pedidosA: { pedidos: Array<{ id: string }> } = await listadoA.json();
    expect(listadoA.status).toBe(200);
    expect(pedidosA.pedidos.map((pedido) => pedido.id)).toContain(pedidoA);
    expect(pedidosA.pedidos.map((pedido) => pedido.id)).not.toContain(pedidoB);

    const detalleAjeno = await fetch(
      `${contexto.baseUrl}/api/pedidos/${pedidoB}`,
      { headers: { cookie: sesionA.cookie } },
    );
    expect(detalleAjeno.status).toBe(404);

    const prepararAjeno = await fetch(
      `${contexto.baseUrl}/api/pedidos/${pedidoB}/preparado`,
      { method: 'PATCH', headers: { cookie: sesionA.cookie } },
    );
    expect(prepararAjeno.status).toBe(404);

    const estadoB = await contexto.pool.query<{ estado: string }>(
      'SELECT estado FROM pedido WHERE id = $1',
      [pedidoB],
    );
    expect(estadoB.rows[0].estado).toBe('pendiente');

    const listadoB = await fetch(`${contexto.baseUrl}/api/pedidos`, {
      headers: { cookie: sesionB.cookie },
    });
    const pedidosB: { pedidos: Array<{ id: string }> } = await listadoB.json();
    expect(pedidosB.pedidos.map((pedido) => pedido.id)).toContain(pedidoB);
    expect(pedidosB.pedidos.map((pedido) => pedido.id)).not.toContain(pedidoA);

    const prepararPropio = await fetch(
      `${contexto.baseUrl}/api/pedidos/${pedidoA}/preparado`,
      { method: 'PATCH', headers: { cookie: sesionA.cookie } },
    );
    expect(prepararPropio.status).toBe(200);
    const preparado: { pedido: { estado: string; preparado_en: string | null } } =
      await prepararPropio.json();
    expect(preparado.pedido.estado).toBe('preparado');
    expect(preparado.pedido.preparado_en).not.toBeNull();
  });
});
