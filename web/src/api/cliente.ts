import type {
  CambiosProducto,
  PedidoActualizado,
  PedidoGestion,
  ProductoCatalogo,
  ProductoEntrada,
  ProductoGestion,
  Usuario,
  Ventas,
} from './tipos.js';

export class ErrorApi extends Error {
  constructor(
    message: string,
    readonly estado: number,
  ) {
    super(message);
    this.name = 'ErrorApi';
  }
}

async function solicitar<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  const headers = new Headers(opciones.headers);
  if (opciones.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const respuesta = await fetch(`/api${ruta}`, {
    ...opciones,
    credentials: 'include',
    headers,
  });
  let datos: unknown;
  if (respuesta.status !== 204) {
    const texto = await respuesta.text();
    if (texto) {
      try {
        datos = JSON.parse(texto) as unknown;
      } catch {
        const mensaje = respuesta.ok
          ? 'El servidor devolvió una respuesta inválida'
          : `El servidor devolvió una respuesta inválida (HTTP ${respuesta.status})`;
        throw new ErrorApi(mensaje, respuesta.status);
      }
    } else if (respuesta.ok) {
      throw new ErrorApi('El servidor devolvió una respuesta vacía', respuesta.status);
    }
  }

  if (!respuesta.ok) {
    const mensaje =
      typeof datos === 'object' &&
      datos !== null &&
      'error' in datos &&
      typeof datos.error === 'string'
        ? datos.error
        : `No se pudo completar la solicitud (HTTP ${respuesta.status})`;
    throw new ErrorApi(mensaje, respuesta.status);
  }

  return datos as T;
}

function json(body: unknown): RequestInit {
  return {
    method: 'POST',
    body: JSON.stringify(body),
  };
}

export const api = {
  obtenerSesion: () =>
    solicitar<{ usuario: Usuario }>('/sesion'),
  iniciarSesion: (credenciales: { email: string; password: string }) =>
    solicitar<{ usuario: Usuario }>('/sesion', json(credenciales)),
  cerrarSesion: () =>
    solicitar<void>('/sesion', { method: 'DELETE' }),
  obtenerCatalogo: () =>
    solicitar<{ productos: ProductoCatalogo[] }>('/catalogo'),
  obtenerProductos: () =>
    solicitar<{ productos: ProductoGestion[] }>('/productos'),
  crearProducto: (producto: ProductoEntrada) =>
    solicitar<{ producto: ProductoGestion }>('/productos', json(producto)),
  actualizarProducto: (id: string, cambios: CambiosProducto) =>
    solicitar<{ producto: ProductoGestion }>(`/productos/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(cambios),
    }),
  obtenerPedidos: () =>
    solicitar<{ pedidos: PedidoGestion[] }>('/pedidos'),
  obtenerVentas: () =>
    solicitar<Ventas>('/ventas'),
  crearPedido: (items: Array<{ producto_id: string; cantidad: number }>) =>
    solicitar<{ pedido: { id: string } }>('/pedidos', json({ items })),
  marcarPedidoPreparado: (id: string) =>
    solicitar<{ pedido: PedidoActualizado }>(
      `/pedidos/${encodeURIComponent(id)}/preparado`,
      { method: 'PATCH' },
    ),
  marcarPedidoEntregado: (id: string) =>
    solicitar<{ pedido: PedidoActualizado }>(
      `/pedidos/${encodeURIComponent(id)}/entregado`,
      { method: 'PATCH' },
    ),
};

export function mensajeError(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Ocurrió un error inesperado. Intentá nuevamente.';
}
