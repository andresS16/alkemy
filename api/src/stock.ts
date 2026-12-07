/** Se puede vender mientras lo pedido no supere lo disponible. */
export const hayStock = (disponible: number, pedido: number): boolean =>
  Number.isInteger(disponible) &&
  disponible >= 0 &&
  Number.isInteger(pedido) &&
  pedido > 0 &&
  pedido <= disponible;
