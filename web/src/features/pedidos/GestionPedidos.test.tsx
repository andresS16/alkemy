import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../api/cliente.js';
import type { PedidoGestion } from '../../api/tipos.js';
import { GestionPedidos } from './GestionPedidos.js';

const pedido: PedidoGestion = {
  id: '91',
  estado: 'pendiente',
  creado_en: '2025-03-01T10:00:00.000Z',
  preparado_en: null,
  productos: [
    {
      producto_id: '13',
      nombre: 'Miel',
      cantidad: 2,
      precio_unitario: '100.00',
    },
  ],
};

describe('gestión del ciclo de pedidos', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('permite pasar de pendiente a preparado y luego a entregado', async () => {
    vi.spyOn(api, 'obtenerPedidos').mockResolvedValue({ pedidos: [pedido] });
    vi.spyOn(api, 'marcarPedidoPreparado').mockResolvedValue({
      pedido: {
        id: '91',
        estado: 'preparado',
        creado_en: pedido.creado_en,
        preparado_en: '2025-03-01T11:00:00.000Z',
      },
    });
    vi.spyOn(api, 'marcarPedidoEntregado').mockResolvedValue({
      pedido: {
        id: '91',
        estado: 'entregado',
        creado_en: pedido.creado_en,
        preparado_en: '2025-03-01T11:00:00.000Z',
      },
    });

    render(<GestionPedidos />);

    fireEvent.click(await screen.findByRole('button', { name: 'Marcar preparado' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Marcar entregado' }));

    expect(await screen.findByText('Entregado')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Marcar entregado' })).toBeNull();
    expect(api.marcarPedidoPreparado).toHaveBeenCalledWith('91');
    expect(api.marcarPedidoEntregado).toHaveBeenCalledWith('91');
    await waitFor(() => {
      expect(screen.getByText(/Preparado el/)).toBeTruthy();
    });
  });
});
