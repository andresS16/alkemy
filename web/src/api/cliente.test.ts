import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from './cliente.js';

function respuesta(datos: unknown, estado = 200): Response {
  return {
    ok: estado >= 200 && estado < 300,
    status: estado,
    text: async () => JSON.stringify(datos),
  } as Response;
}

describe('cliente de API', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('inicia sesión por la ruta existente y conserva la cookie de sesión', async () => {
    const fetchSimulado = vi.fn().mockResolvedValue(
      respuesta({
        usuario: { id: '1', rol: 'cooperativa', cooperativaId: '4' },
      }),
    );
    vi.stubGlobal('fetch', fetchSimulado);

    const resultado = await api.iniciarSesion({
      email: 'equipo@feria.test',
      password: 'clave',
    });

    expect(fetchSimulado).toHaveBeenCalledWith(
      '/api/sesion',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ email: 'equipo@feria.test', password: 'clave' }),
      }),
    );
    expect(resultado.usuario).toEqual({
      id: '1',
      rol: 'cooperativa',
      cooperativaId: '4',
    });
  });

  it('envía los productos del pedido sin aceptar una cooperativa del cliente', async () => {
    const fetchSimulado = vi.fn().mockResolvedValue(
      respuesta({ pedido: { id: '91' } }, 201),
    );
    vi.stubGlobal('fetch', fetchSimulado);

    await api.crearPedido([{ producto_id: '13', cantidad: 2 }]);

    expect(fetchSimulado).toHaveBeenCalledWith(
      '/api/pedidos',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ items: [{ producto_id: '13', cantidad: 2 }] }),
      }),
    );
  });

  it('consulta el resumen de ventas de la cooperativa autenticada', async () => {
    const fetchSimulado = vi.fn().mockResolvedValue(
      respuesta({ ventas_por_producto: [], ventas_por_mes: [] }),
    );
    vi.stubGlobal('fetch', fetchSimulado);

    await api.obtenerVentas();

    expect(fetchSimulado).toHaveBeenCalledWith(
      '/api/ventas',
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('usa PATCH en las rutas implementadas para productos y pedidos', async () => {
    const fetchSimulado = vi.fn()
      .mockResolvedValueOnce(respuesta({ producto: { id: '13' } }))
      .mockResolvedValueOnce(
        respuesta({
          pedido: {
            id: '91',
            estado: 'preparado',
            creado_en: '2025-03-01T10:00:00.000Z',
            preparado_en: '2025-03-01T11:00:00.000Z',
          },
        }),
      )
      .mockResolvedValueOnce(
        respuesta({
          pedido: {
            id: '91',
            estado: 'entregado',
            creado_en: '2025-03-01T10:00:00.000Z',
            preparado_en: '2025-03-01T11:00:00.000Z',
          },
        }),
      );
    vi.stubGlobal('fetch', fetchSimulado);

    await api.actualizarProducto('13', { activo: false });
    await api.marcarPedidoPreparado('91');
    await api.marcarPedidoEntregado('91');

    expect(fetchSimulado.mock.calls[0][0]).toBe('/api/productos/13');
    expect(fetchSimulado.mock.calls[0][1]).toEqual(
      expect.objectContaining({
        method: 'PATCH',
        credentials: 'include',
        body: JSON.stringify({ activo: false }),
      }),
    );
    expect(fetchSimulado.mock.calls[1][0]).toBe('/api/pedidos/91/preparado');
    expect(fetchSimulado.mock.calls[1][1]).toEqual(
      expect.objectContaining({ method: 'PATCH', credentials: 'include' }),
    );
    expect(fetchSimulado.mock.calls[2][0]).toBe('/api/pedidos/91/entregado');
    expect(fetchSimulado.mock.calls[2][1]).toEqual(
      expect.objectContaining({ method: 'PATCH', credentials: 'include' }),
    );
  });

  it('propaga errores HTTP del backend con su estado y mensaje', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(respuesta({ error: 'Stock insuficiente' }, 409)),
    );

    await expect(api.crearPedido([{ producto_id: '13', cantidad: 99 }]))
      .rejects.toMatchObject({ message: 'Stock insuficiente', estado: 409 });
  });

  it('informa explícitamente cuando el servidor responde con contenido no JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        text: async () => 'Internal Server Error',
      }),
    );

    await expect(api.obtenerCatalogo()).rejects.toMatchObject({
      message: 'El servidor devolvió una respuesta inválida (HTTP 500)',
      estado: 500,
    });
  });
});
