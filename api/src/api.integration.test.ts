import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from './password.js';
import { crearContextoApi, type ContextoApi } from './test-utils/integration.js';

const PASSWORD_A = 'clave-segura-cooperativa-a';
const PASSWORD_B = 'clave-segura-cooperativa-b';
const PASSWORD_COMPRADOR = 'clave-segura-comprador';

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
  let usuarioComprador: string;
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

  async function crearPedido(
    productoId: string,
    cantidad: number,
    cookie: string,
  ): Promise<string> {
    if (!contexto) {
      throw new Error('Falta el contexto de integración');
    }

    const response = await fetch(`${contexto.baseUrl}/api/pedidos`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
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

    const [passwordHashA, passwordHashB, passwordHashComprador] = await Promise.all([
      hashPassword(PASSWORD_A),
      hashPassword(PASSWORD_B),
      hashPassword(PASSWORD_COMPRADOR),
    ]);
    const usuarios = await pool.query<{ id: string; email: string }>(
      `INSERT INTO usuario (cooperativa_id, rol, email, password_hash)
       VALUES ($1, 'cooperativa', 'a@integracion.test', $2),
              ($3, 'cooperativa', 'b@integracion.test', $4)
       RETURNING id::text AS id, email`,
      [cooperativaA, passwordHashA, cooperativaB, passwordHashB],
    );
    usuarioA = usuarios.rows.find((row) => row.email === 'a@integracion.test')!.id;
    usuarioB = usuarios.rows.find((row) => row.email === 'b@integracion.test')!.id;

    const comprador = await pool.query<{ id: string }>(
      `INSERT INTO usuario (rol, cooperativa_id, email, password_hash)
       VALUES ('comprador', NULL, 'comprador@integracion.test', $1)
       RETURNING id::text AS id`,
      [passwordHashComprador],
    );
    usuarioComprador = comprador.rows[0].id;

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

    const sesionComprador = await iniciarSesion(
      'comprador@integracion.test',
      PASSWORD_COMPRADOR,
    );
    if (sesionComprador.response.status !== 200) {
      throw new Error('No se pudo iniciar sesión con el comprador de prueba');
    }

    pedidoA = await crearPedido(productoA, 1, sesionComprador.cookie);
    pedidoB = await crearPedido(productoB, 1, sesionComprador.cookie);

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

    const entregarSinSesion = await fetch(
      `${contexto.baseUrl}/api/pedidos/${pedidoA}/entregado`,
      { method: 'PATCH' },
    );
    expect(entregarSinSesion.status).toBe(401);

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
    const respuestaCooperativa: {
      usuario: { id: string; rol: string; cooperativaId: string | null };
    } = await sesion.response.json();
    expect(respuestaCooperativa.usuario).toEqual({
      id: usuarioA,
      rol: 'cooperativa',
      cooperativaId: cooperativaA,
    });

    const identidad = await fetch(`${contexto.baseUrl}/api/sesion`, {
      headers: { cookie: sesion.cookie },
    });
    expect(identidad.status).toBe(200);
    const identidadBody: {
      usuario: { id: string; rol: string; cooperativaId: string | null };
    } = await identidad.json();
    expect(identidadBody.usuario).toEqual({
      id: usuarioA,
      rol: 'cooperativa',
      cooperativaId: cooperativaA,
    });

    const sesionComprador = await iniciarSesion(
      'comprador@integracion.test',
      PASSWORD_COMPRADOR,
    );
    expect(sesionComprador.response.status).toBe(200);
    const respuestaComprador: {
      usuario: { id: string; rol: string; cooperativaId: string | null };
    } = await sesionComprador.response.json();
    expect(respuestaComprador.usuario).toEqual({
      id: usuarioComprador,
      rol: 'comprador',
      cooperativaId: null,
    });

    const identidadComprador = await fetch(`${contexto.baseUrl}/api/sesion`, {
      headers: { cookie: sesionComprador.cookie },
    });
    expect(identidadComprador.status).toBe(200);
    const identidadCompradorBody: {
      usuario: { id: string; rol: string; cooperativaId: string | null };
    } = await identidadComprador.json();
    expect(identidadCompradorBody.usuario).toEqual({
      id: usuarioComprador,
      rol: 'comprador',
      cooperativaId: null,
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

  it('invalida una sesión si la cooperativa asociada deja de estar activa', async () => {
    if (!contexto) throw new Error('Falta el contexto de integración');

    const sesion = await iniciarSesion('a@integracion.test', PASSWORD_A);
    expect(sesion.response.status).toBe(200);
    await contexto.pool.query(
      'UPDATE cooperativa SET activa = FALSE WHERE id = $1',
      [cooperativaA],
    );

    try {
      const inicioSesion = await fetch(`${contexto.baseUrl}/api/sesion`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'a@integracion.test',
          password: PASSWORD_A,
        }),
      });
      expect(inicioSesion.status).toBe(401);

      const identidad = await fetch(`${contexto.baseUrl}/api/sesion`, {
        headers: { cookie: sesion.cookie },
      });
      expect(identidad.status).toBe(401);
    } finally {
      await contexto.pool.query(
        'UPDATE cooperativa SET activa = TRUE WHERE id = $1',
        [cooperativaA],
      );
    }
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
    const sesionComprador = await iniciarSesion(
      'comprador@integracion.test',
      PASSWORD_COMPRADOR,
    );
    expect(sesionComprador.response.status).toBe(200);

    const datosPedido = JSON.stringify({
      cooperativa_id: cooperativaB,
      items: [{ producto_id: productoA, cantidad: 2, precio_unitario: 0 }],
    });

    const pedidoAnonimo = await fetch(`${contexto.baseUrl}/api/pedidos`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: datosPedido,
    });
    expect(pedidoAnonimo.status).toBe(401);

    const pedidoDeCooperativa = await fetch(`${contexto.baseUrl}/api/pedidos`, {
      method: 'POST',
      headers: {
        cookie: sesionA.cookie,
        'content-type': 'application/json',
      },
      body: datosPedido,
    });
    expect(pedidoDeCooperativa.status).toBe(403);

    const creacion = await fetch(`${contexto.baseUrl}/api/pedidos`, {
      method: 'POST',
      headers: {
        cookie: sesionComprador.cookie,
        'content-type': 'application/json',
      },
      body: datosPedido,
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
    const sesionComprador = await iniciarSesion(
      'comprador@integracion.test',
      PASSWORD_COMPRADOR,
    );
    expect(sesionComprador.response.status).toBe(200);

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
      headers: {
        cookie: sesionComprador.cookie,
        'content-type': 'application/json',
      },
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
      headers: {
        cookie: sesionComprador.cookie,
        'content-type': 'application/json',
      },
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

  it('no permite al comprador gestionar productos ni pedidos', async () => {
    if (!contexto) throw new Error('Falta el contexto de integración');
    const sesionComprador = await iniciarSesion(
      'comprador@integracion.test',
      PASSWORD_COMPRADOR,
    );
    expect(sesionComprador.response.status).toBe(200);
    const headers = { cookie: sesionComprador.cookie };

    const listadoProductos = await fetch(`${contexto.baseUrl}/api/productos`, {
      headers,
    });
    expect(listadoProductos.status).toBe(403);

    const productoPropioCooperativa = await fetch(
      `${contexto.baseUrl}/api/productos/${productoA}`,
      { headers },
    );
    expect(productoPropioCooperativa.status).toBe(403);

    const crearProducto = await fetch(`${contexto.baseUrl}/api/productos`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({
        nombre: 'Producto no autorizado',
        descripcion: null,
        precio: 10,
        cantidad_disponible: 1,
      }),
    });
    expect(crearProducto.status).toBe(403);

    const modificarProducto = await fetch(
      `${contexto.baseUrl}/api/productos/${productoA}`,
      {
        method: 'PATCH',
        headers: { ...headers, 'content-type': 'application/json' },
        body: JSON.stringify({ activo: false }),
      },
    );
    expect(modificarProducto.status).toBe(403);

    const listadoPedidos = await fetch(`${contexto.baseUrl}/api/pedidos`, {
      headers,
    });
    expect(listadoPedidos.status).toBe(403);

    const pedidoPropioCooperativa = await fetch(
      `${contexto.baseUrl}/api/pedidos/${pedidoA}`,
      { headers },
    );
    expect(pedidoPropioCooperativa.status).toBe(403);

    const prepararPedido = await fetch(
      `${contexto.baseUrl}/api/pedidos/${pedidoA}/preparado`,
      { method: 'PATCH', headers },
    );
    expect(prepararPedido.status).toBe(403);

    const entregarPedido = await fetch(
      `${contexto.baseUrl}/api/pedidos/${pedidoA}/entregado`,
      { method: 'PATCH', headers },
    );
    expect(entregarPedido.status).toBe(403);
  });

  it('aísla lectura, preparación y entrega de pedidos entre cooperativas', async () => {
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

    const prepararPropioB = await fetch(
      `${contexto.baseUrl}/api/pedidos/${pedidoB}/preparado`,
      { method: 'PATCH', headers: { cookie: sesionB.cookie } },
    );
    expect(prepararPropioB.status).toBe(200);

    const entregarAjeno = await fetch(
      `${contexto.baseUrl}/api/pedidos/${pedidoB}/entregado`,
      { method: 'PATCH', headers: { cookie: sesionA.cookie } },
    );
    expect(entregarAjeno.status).toBe(404);

    const estadoB = await contexto.pool.query<{ estado: string }>(
      'SELECT estado FROM pedido WHERE id = $1',
      [pedidoB],
    );
    expect(estadoB.rows[0].estado).toBe('preparado');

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

    const entregarPropio = await fetch(
      `${contexto.baseUrl}/api/pedidos/${pedidoA}/entregado`,
      { method: 'PATCH', headers: { cookie: sesionA.cookie } },
    );
    expect(entregarPropio.status).toBe(200);
    const entregado: { pedido: { estado: string; preparado_en: string | null } } =
      await entregarPropio.json();
    expect(entregado.pedido.estado).toBe('entregado');
    expect(entregado.pedido.preparado_en).toBe(preparado.pedido.preparado_en);

    const volverAPreparado = await fetch(
      `${contexto.baseUrl}/api/pedidos/${pedidoA}/preparado`,
      { method: 'PATCH', headers: { cookie: sesionA.cookie } },
    );
    expect(volverAPreparado.status).toBe(404);

    const estadoA = await contexto.pool.query<{ estado: string }>(
      'SELECT estado FROM pedido WHERE id = $1',
      [pedidoA],
    );
    expect(estadoA.rows[0].estado).toBe('entregado');
  });

  it('agrupa ventas entregadas por producto y mes sin incluir otra cooperativa', async () => {
    if (!contexto) throw new Error('Falta el contexto de integración');
    const cooperativasReporte = await contexto.pool.query<{
      id: string;
      nombre: string;
    }>(
      `INSERT INTO cooperativa (nombre)
       VALUES ('Cooperativa reporte A'), ('Cooperativa reporte B')
       RETURNING id::text AS id, nombre`,
    );
    const cooperativaReporteA = cooperativasReporte.rows.find(
      (cooperativa) => cooperativa.nombre === 'Cooperativa reporte A',
    )!.id;
    const cooperativaReporteB = cooperativasReporte.rows.find(
      (cooperativa) => cooperativa.nombre === 'Cooperativa reporte B',
    )!.id;
    const [passwordHashA, passwordHashB] = await Promise.all([
      hashPassword(PASSWORD_A),
      hashPassword(PASSWORD_B),
    ]);
    await contexto.pool.query(
      `INSERT INTO usuario (cooperativa_id, rol, email, password_hash)
       VALUES ($1, 'cooperativa', 'reporte-a@integracion.test', $2),
              ($3, 'cooperativa', 'reporte-b@integracion.test', $4)`,
      [cooperativaReporteA, passwordHashA, cooperativaReporteB, passwordHashB],
    );
    const sesionA = await iniciarSesion(
      'reporte-a@integracion.test',
      PASSWORD_A,
    );
    const sesionB = await iniciarSesion(
      'reporte-b@integracion.test',
      PASSWORD_B,
    );
    const sesionComprador = await iniciarSesion(
      'comprador@integracion.test',
      PASSWORD_COMPRADOR,
    );
    const productos = await contexto.pool.query<{ id: string; nombre: string }>(
      `INSERT INTO producto
         (cooperativa_id, nombre, precio, cantidad_disponible)
       VALUES ($1, 'Reporte cooperativa A', 10.00, 20),
              ($2, 'Reporte cooperativa B', 20.00, 10)
       RETURNING id::text AS id, nombre`,
      [cooperativaReporteA, cooperativaReporteB],
    );
    const productoVentasA = productos.rows.find(
      (producto) => producto.nombre === 'Reporte cooperativa A',
    )!.id;
    const productoVentasB = productos.rows.find(
      (producto) => producto.nombre === 'Reporte cooperativa B',
    )!.id;

    const pedidoAenero = await crearPedido(
      productoVentasA,
      2,
      sesionComprador.cookie,
    );
    const pedidoAfebrero = await crearPedido(
      productoVentasA,
      3,
      sesionComprador.cookie,
    );
    const pedidoApendiente = await crearPedido(
      productoVentasA,
      4,
      sesionComprador.cookie,
    );
    const pedidoB = await crearPedido(
      productoVentasB,
      4,
      sesionComprador.cookie,
    );

    await Promise.all([
      contexto.pool.query(
        'UPDATE pedido SET creado_en = $2 WHERE id = $1',
        [pedidoAenero, '2025-01-15T12:00:00.000Z'],
      ),
      contexto.pool.query(
        'UPDATE pedido SET creado_en = $2 WHERE id = $1',
        [pedidoAfebrero, '2025-02-15T12:00:00.000Z'],
      ),
      contexto.pool.query(
        'UPDATE pedido SET creado_en = $2 WHERE id = $1',
        [pedidoApendiente, '2025-01-20T12:00:00.000Z'],
      ),
      contexto.pool.query(
        'UPDATE pedido SET creado_en = $2 WHERE id = $1',
        [pedidoB, '2025-01-15T12:00:00.000Z'],
      ),
    ]);

    for (const [pedidoId, cookie] of [
      [pedidoAenero, sesionA.cookie],
      [pedidoAfebrero, sesionA.cookie],
      [pedidoB, sesionB.cookie],
    ]) {
      const preparado = await fetch(
        `${contexto.baseUrl}/api/pedidos/${pedidoId}/preparado`,
        { method: 'PATCH', headers: { cookie } },
      );
      expect(preparado.status).toBe(200);
      const entregado = await fetch(
        `${contexto.baseUrl}/api/pedidos/${pedidoId}/entregado`,
        { method: 'PATCH', headers: { cookie } },
      );
      expect(entregado.status).toBe(200);
    }

    const anonimo = await fetch(`${contexto.baseUrl}/api/ventas`);
    expect(anonimo.status).toBe(401);
    const comprador = await fetch(`${contexto.baseUrl}/api/ventas`, {
      headers: { cookie: sesionComprador.cookie },
    });
    expect(comprador.status).toBe(403);

    const response = await fetch(`${contexto.baseUrl}/api/ventas`, {
      headers: { cookie: sesionA.cookie },
    });
    expect(response.status).toBe(200);
    const ventas: {
      ventas_por_producto: Array<{
        producto_id: string;
        nombre: string;
        cantidad_vendida: string;
      }>;
      ventas_por_mes: Array<{ mes: string; total_ventas: string }>;
    } = await response.json();

    expect(ventas.ventas_por_producto).toEqual([
      {
        producto_id: productoVentasA,
        nombre: 'Reporte cooperativa A',
        cantidad_vendida: '5',
      },
    ]);
    expect(ventas.ventas_por_mes).toEqual([
      { mes: '2025-01', total_ventas: '20.00' },
      { mes: '2025-02', total_ventas: '30.00' },
    ]);
  });
});
