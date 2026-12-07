import type { UsuarioAutenticado } from './modelos.js';

declare module 'express-session' {
  interface SessionData {
    usuarioId?: string;
  }
}

declare global {
  namespace Express {
    interface Request {
      usuarioAutenticado?: UsuarioAutenticado;
    }
  }
}

export {};
