import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../api/cliente.js';
import type { ProductoCatalogo, Usuario } from '../../api/tipos.js';
import { crearStore } from '../../app/store.js';
import { iniciarSesion } from '../sesion/sesionSlice.js';
import { agregarProducto } from '../carrito/carritoSlice.js';
import { CarritoPedido } from './CarritoPedido.js';

const producto: ProductoCatalogo = {
  id: '31',
  nombre: 'Manta de lana',
  descripcion: 'Tejida a mano',
  precio: '18000.00',
  cantidad_disponible: 3,
  cooperativa_id: '8',
  cooperativa_nombre: 'Cooperativa del Valle',
};

const comprador: Usuario = {
  id: '2',
  rol: 'comprador',
  cooperativaId: null,
};

const cooperativa: Usuario = {
  id: '1',
  rol: 'cooperativa',
  cooperativaId: '8',
};

function renderCarrito(usuario?: Usuario) {
  const store = crearStore();
  store.dispatch(agregarProducto(producto));
  if (usuario) {
    store.dispatch(
      iniciarSesion.fulfilled(usuario, 'test-session', {
        email: 'usuario@feria.test',
        password: 'clave-segura',
      }),
    );
  }

  const onSolicitarIngreso = vi.fn();
  render(
    <Provider store={store}>
      <CarritoPedido onSolicitarIngreso={onSolicitarIngreso} />
    </Provider>,
  );

  return { store, onSolicitarIngreso };
}

describe('carrito y confirmación de pedidos', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('solicita ingreso al comprador antes de confirmar como visitante', () => {
    const crearPedido = vi.spyOn(api, 'crearPedido');
    const { store, onSolicitarIngreso } = renderCarrito();

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }));

    expect(screen.getByRole('alert').textContent).toContain(
      'Ingresá con una cuenta de comprador',
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Ingresar para confirmar' }),
    );
    expect(onSolicitarIngreso).toHaveBeenCalledOnce();
    expect(crearPedido).not.toHaveBeenCalled();
    expect(store.getState().carrito.items).toHaveLength(1);
  });

  it('permite al comprador confirmar y vacía el carrito solo al tener éxito', async () => {
    const crearPedido = vi
      .spyOn(api, 'crearPedido')
      .mockResolvedValue({ pedido: { id: '91' } });
    const { store } = renderCarrito(comprador);

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }));

    expect((await screen.findByRole('status')).textContent).toBe(
      'Tu pedido fue recibido. Número de pedido: 91.',
    );
    expect(crearPedido).toHaveBeenCalledWith([
      { producto_id: producto.id, cantidad: 1 },
    ]);
    expect(store.getState().carrito.items).toHaveLength(0);
  });

  it('impide que una cooperativa confirme pedidos como comprador', () => {
    const crearPedido = vi.spyOn(api, 'crearPedido');
    const { store } = renderCarrito(cooperativa);

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }));

    expect(screen.getByRole('alert').textContent).toContain(
      'Solo una cuenta de comprador',
    );
    expect(crearPedido).not.toHaveBeenCalled();
    expect(store.getState().carrito.items).toHaveLength(1);
  });
});
