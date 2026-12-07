import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';
import { api } from '../../api/cliente.js';
import { crearStore } from '../../app/store.js';
import type { ProductoCatalogo } from '../../api/tipos.js';
import { Catalogo } from './Catalogo.js';

const producto: ProductoCatalogo = {
  id: '31',
  nombre: 'Manta de lana',
  descripcion: 'Tejida a mano',
  precio: '18000.00',
  cantidad_disponible: 3,
  cooperativa_id: '8',
  cooperativa_nombre: 'Cooperativa del Valle',
};

describe('catálogo', () => {
  it('muestra productos y los agrega al carrito', async () => {
    vi.spyOn(api, 'obtenerCatalogo').mockResolvedValue({ productos: [producto] });
    const store = crearStore();

    render(
      <Provider store={store}>
        <Catalogo />
      </Provider>,
    );

    expect(await screen.findByRole('heading', { name: 'Manta de lana' }))
      .toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Agregar Manta de lana' }));

    expect(store.getState().carrito.items).toHaveLength(1);
    expect(store.getState().carrito.items[0].producto.id).toBe('31');
  });
});
