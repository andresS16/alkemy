export interface UsuarioAutenticado {
  id: string;
  rol: 'cooperativa' | 'comprador';
  cooperativaId: string | null;
}
