export interface Usuario {
  id: number;
  cooperativaId: number;
}

export interface Pedido {
  id: number;
  cooperativaId: number;
}

/** Un usuario solo puede ver los pedidos de su propia cooperativa. */
export const puedeVerPedido = (usuario: Usuario, pedido: Pedido): boolean =>
  usuario.cooperativaId === pedido.cooperativaId;
