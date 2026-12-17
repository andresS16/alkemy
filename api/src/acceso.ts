import type { Request } from 'express';
import { obtenerUsuarioAutenticado } from './auth.js';
import { HttpError } from './errors.js';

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

export function obtenerCooperativaAutenticadaId(request: Request): string {
  const usuario = obtenerUsuarioAutenticado(request);
  if (usuario.rol !== 'cooperativa' || usuario.cooperativaId === null) {
    throw new HttpError(403, 'Permisos insuficientes');
  }

  return usuario.cooperativaId;
}
