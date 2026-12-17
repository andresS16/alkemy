import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ErrorApi } from './api/cliente.js';
import type { Usuario } from './api/tipos.js';
import { crearStore } from './app/store.js';
import { App } from './App.js';

const usuarioCooperativa: Usuario = {
  id: '1',
  rol: 'cooperativa',
  cooperativaId: '4',
};

const usuarioComprador: Usuario = {
  id: '2',
  rol: 'comprador',
  cooperativaId: null,
};

function renderApp() {
  const store = crearStore();
  render(
    <Provider store={store}>
      <App />
    </Provider>,
  );
  return store;
}

describe('opciones según el rol', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mantiene público el catálogo y devuelve al comprador al catálogo después del login', async () => {
    vi.spyOn(api, 'obtenerSesion').mockRejectedValue(
      new ErrorApi('Autenticación requerida', 401),
    );
    vi.spyOn(api, 'obtenerCatalogo').mockResolvedValue({ productos: [] });
    const iniciarSesion = vi
      .spyOn(api, 'iniciarSesion')
      .mockResolvedValue({ usuario: usuarioComprador });
    renderApp();

    expect(
      await screen.findByRole('heading', { name: 'Productos artesanales' }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(
      await screen.findByRole('heading', { name: 'Ingresá a tu cuenta' }),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'comprador@feria.test' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), {
      target: { value: 'clave-segura' },
    });
    const botonesIngresar = screen.getAllByRole('button', { name: 'Ingresar' });
    fireEvent.click(botonesIngresar[botonesIngresar.length - 1]);

    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: 'Ingresá a tu cuenta' }),
      ).toBeNull();
    });
    expect(
      screen.getByRole('heading', { name: 'Productos artesanales' }),
    ).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Productos' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Pedidos' })).toBeNull();
    expect(iniciarSesion).toHaveBeenCalledWith({
      email: 'comprador@feria.test',
      password: 'clave-segura',
    });
  });

  it('muestra la gestión de productos y pedidos a la cooperativa', async () => {
    vi.spyOn(api, 'obtenerSesion').mockResolvedValue({
      usuario: usuarioCooperativa,
    });
    vi.spyOn(api, 'obtenerCatalogo').mockResolvedValue({ productos: [] });
    vi.spyOn(api, 'obtenerProductos').mockResolvedValue({ productos: [] });
    const obtenerVentas = vi.spyOn(api, 'obtenerVentas').mockResolvedValue({
      ventas_por_producto: [
        {
          producto_id: '13',
          nombre: 'Miel',
          cantidad_vendida: '5',
        },
      ],
      ventas_por_mes: [{ mes: '2025-03', total_ventas: '50.00' }],
    });
    renderApp();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Mi cooperativa' }),
    );

    expect(await screen.findByRole('tab', { name: 'Productos' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Pedidos' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Ventas' }));

    expect(await screen.findByRole('heading', { name: 'Panel de ventas' })).toBeTruthy();
    expect(screen.getByText('Miel')).toBeTruthy();
    expect(screen.getByText('marzo de 2025')).toBeTruthy();
    expect(obtenerVentas).toHaveBeenCalledOnce();
  });
});
