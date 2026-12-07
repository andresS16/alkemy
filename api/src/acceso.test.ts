import { describe, expect, it } from 'vitest';
import { puedeVerPedido } from './acceso';

describe('puedeVerPedido: solo los de la propia cooperativa', () => {
  const usuario = { id: 1, cooperativaId: 7 };

  it('permite ver un pedido de su cooperativa', () => {
    expect(puedeVerPedido(usuario, { id: 42, cooperativaId: 7 })).toBe(true);
  });

  it('no permite ver un pedido de otra cooperativa', () => {
    expect(puedeVerPedido(usuario, { id: 43, cooperativaId: 8 })).toBe(false);
  });
});
