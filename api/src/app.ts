import express, { type ErrorRequestHandler } from 'express';
import type { Pool } from 'pg';
import { crearRouterCatalogo } from './catalogo.js';
import { crearRouterSesion, crearMiddlewareSesion } from './auth.js';
import { HttpError } from './errors.js';
import { crearRouterPedidos } from './pedidos.js';
import { crearRouterProductos } from './productos.js';
import { crearRouterVentas } from './ventas.js';

export function crearApp(pool: Pool, sessionSecret: string) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));
  app.use(crearMiddlewareSesion(pool, sessionSecret));

  app.use('/api', crearRouterSesion(pool));
  app.use('/api/catalogo', crearRouterCatalogo(pool));
  app.use('/api/productos', crearRouterProductos(pool));
  app.use('/api/pedidos', crearRouterPedidos(pool));
  app.use('/api/ventas', crearRouterVentas(pool));

  const manejarErrores: ErrorRequestHandler = (error: unknown, _request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    if (error instanceof HttpError) {
      response.status(error.status).json({ error: error.message });
      return;
    }

    if (error instanceof SyntaxError) {
      response.status(400).json({ error: 'JSON inválido' });
      return;
    }

    console.error(error);
    response.status(500).json({ error: 'Error interno del servidor' });
  };
  app.use(manejarErrores);

  return app;
}
