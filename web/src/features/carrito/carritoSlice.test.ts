import { describe, expect, it } from 'vitest';
import type { ProductoCatalogo } from '../../api/tipos.js';
import {
  agregarProducto,
  cambiarCantidad,
} from './carritoSlice.js';
import carritoReducer from './carritoSlice.js';

const producto = (
  id: string,
  cooperativaId: string,
  stock = 4,
): ProductoCatalogo => ({
  id,
  nombre: `Producto ${id}`,
  descripcion: null,
  precio: '1200.00',
  cantidad_disponible: stock,
  cooperativa_id: cooperativaId,
  cooperativa_nombre: `Cooperativa ${cooperativaId}`,
});

describe('carrito', () => {
  it('impide mezclar productos de cooperativas distintas en un pedido', () => {
    const conPrimerProducto = carritoReducer(
      undefined,
      agregarProducto(producto('10', '1')),
    );
    const resultado = carritoReducer(
      conPrimerProducto,
      agregarProducto(producto('20', '2')),
    );

    expect(resultado.items).toHaveLength(1);
    expect(resultado.cooperativaId).toBe('1');
    expect(resultado.error).toContain('una cooperativa');
  });

  it('no permite seleccionar más unidades que el stock recibido', () => {
    let estado = carritoReducer(undefined, agregarProducto(producto('10', '1', 2)));
    estado = carritoReducer(
      estado,
      cambiarCantidad({ productoId: '10', cantidad: 3 }),
    );

    expect(estado.items[0].cantidad).toBe(1);
    expect(estado.error).toContain('stock disponible');
  });
});
