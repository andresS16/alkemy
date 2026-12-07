import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ProductoCatalogo } from '../../api/tipos.js';

export interface ItemCarrito {
  producto: ProductoCatalogo;
  cantidad: number;
}

interface EstadoCarrito {
  cooperativaId: string | null;
  items: ItemCarrito[];
  error: string | null;
}

const estadoInicial: EstadoCarrito = {
  cooperativaId: null,
  items: [],
  error: null,
};

const carritoSlice = createSlice({
  name: 'carrito',
  initialState: estadoInicial,
  reducers: {
    agregarProducto: (state, action: PayloadAction<ProductoCatalogo>) => {
      const producto = action.payload;
      if (state.cooperativaId && state.cooperativaId !== producto.cooperativa_id) {
        state.error = 'Un pedido solo puede incluir productos de una cooperativa.';
        return;
      }

      const existente = state.items.find((item) => item.producto.id === producto.id);
      if (existente) {
        if (existente.cantidad >= producto.cantidad_disponible) {
          state.error = 'No hay más unidades disponibles de este producto.';
          return;
        }
        existente.cantidad += 1;
      } else {
        if (producto.cantidad_disponible < 1) {
          state.error = 'Este producto no tiene stock disponible.';
          return;
        }
        state.cooperativaId = producto.cooperativa_id;
        state.items.push({ producto, cantidad: 1 });
      }
      state.error = null;
    },
    cambiarCantidad: (
      state,
      action: PayloadAction<{ productoId: string; cantidad: number }>,
    ) => {
      const item = state.items.find(
        (actual) => actual.producto.id === action.payload.productoId,
      );
      if (!item) return;
      if (
        !Number.isInteger(action.payload.cantidad) ||
        action.payload.cantidad < 1 ||
        action.payload.cantidad > item.producto.cantidad_disponible
      ) {
        state.error = 'La cantidad debe estar dentro del stock disponible.';
        return;
      }
      item.cantidad = action.payload.cantidad;
      state.error = null;
    },
    quitarProducto: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter(
        (item) => item.producto.id !== action.payload,
      );
      if (state.items.length === 0) state.cooperativaId = null;
      state.error = null;
    },
    vaciarCarrito: () => estadoInicial,
  },
});

export const {
  agregarProducto,
  cambiarCantidad,
  quitarProducto,
  vaciarCarrito,
} = carritoSlice.actions;
export default carritoSlice.reducer;
