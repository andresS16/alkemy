import connectPgSimple from 'connect-pg-simple';
import { Router, type Request, type RequestHandler } from 'express';
import session from 'express-session';
import type { Pool } from 'pg';
import { asyncRoute } from './async-route.js';
import { HttpError } from './errors.js';
import type { UsuarioAutenticado } from './modelos.js';
import { verificarPassword } from './password.js';
import { esRegistro } from './validacion.js';

const NOMBRE_COOKIE = 'feria.sid';
const DURACION_SESION_MS = 8 * 60 * 60 * 1000;
const CONDICION_USUARIO_AUTENTICABLE = `
  usuario.activo = TRUE
  AND (
    (usuario.rol = 'comprador' AND usuario.cooperativa_id IS NULL)
    OR (
      usuario.rol = 'cooperativa'
      AND cooperativa.id IS NOT NULL
      AND cooperativa.activa = TRUE
    )
  )
`;

export function crearMiddlewareSesion(pool: Pool, secret: string): RequestHandler {
  if (secret.length < 32) {
    throw new Error('SESSION_SECRET debe tener al menos 32 caracteres');
  }

  const PgStore = connectPgSimple(session);
  return session({
    name: NOMBRE_COOKIE,
    store: new PgStore({
      pool,
      tableName: 'sesion',
      createTableIfMissing: true,
    }),
    secret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: DURACION_SESION_MS,
    },
  });
}

export function crearMiddlewareAutenticacion(pool: Pool): RequestHandler {
  return asyncRoute(async (request, response, next) => {
    const usuarioId = request.session.usuarioId;
    if (!usuarioId) {
      response.status(401).json({ error: 'Autenticación requerida' });
      return;
    }

    const result = await pool.query<UsuarioAutenticado>(
      `SELECT usuario.id::text AS id,
              usuario.rol,
              usuario.cooperativa_id::text AS "cooperativaId"
       FROM usuario
       LEFT JOIN cooperativa ON cooperativa.id = usuario.cooperativa_id
       WHERE usuario.id = $1
         AND ${CONDICION_USUARIO_AUTENTICABLE}`,
      [usuarioId],
    );

    const usuario = result.rows[0];
    if (!usuario) {
      await destruirSesion(request);
      response.status(401).json({ error: 'Sesión inválida' });
      return;
    }

    request.usuarioAutenticado = usuario;
    next();
  });
}

export function obtenerUsuarioAutenticado(request: Request): UsuarioAutenticado {
  if (!request.usuarioAutenticado) {
    throw new Error('Falta el middleware de autenticación en la ruta');
  }

  return request.usuarioAutenticado;
}

async function destruirSesion(request: Request): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    request.session.destroy((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

export function crearRouterSesion(pool: Pool): Router {
  const router = Router();

  router.post(
    '/sesion',
    asyncRoute(async (request, response) => {
      const body: unknown = request.body;
      if (
        !esRegistro(body) ||
        typeof body.email !== 'string' ||
        typeof body.password !== 'string'
      ) {
        throw new HttpError(400, 'Email y contraseña son obligatorios');
      }

      const email = body.email.trim().toLowerCase();
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new HttpError(400, 'Email inválido');
      }

      const result = await pool.query<UsuarioAutenticado & { passwordHash: string }>(
        `SELECT usuario.id::text AS id,
                usuario.rol,
                usuario.cooperativa_id::text AS "cooperativaId",
                usuario.password_hash AS "passwordHash"
         FROM usuario
         LEFT JOIN cooperativa ON cooperativa.id = usuario.cooperativa_id
         WHERE usuario.email = $1
           AND ${CONDICION_USUARIO_AUTENTICABLE}`,
        [email],
      );

      const usuario = result.rows[0];
      if (!usuario || !(await verificarPassword(body.password, usuario.passwordHash))) {
        throw new HttpError(401, 'Credenciales inválidas');
      }

      await new Promise<void>((resolve, reject) => {
        request.session.regenerate((error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        });
      });

      request.session.usuarioId = usuario.id;
      response.json({
        usuario: {
          id: usuario.id,
          rol: usuario.rol,
          cooperativaId: usuario.cooperativaId,
        },
      });
    }),
  );

  router.get('/sesion', crearMiddlewareAutenticacion(pool), (request, response) => {
    response.json({ usuario: obtenerUsuarioAutenticado(request) });
  });

  router.delete(
    '/sesion',
    asyncRoute(async (request, response) => {
      await destruirSesion(request);
      response.clearCookie(NOMBRE_COOKIE, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
      });
      response.status(204).end();
    }),
  );

  return router;
}
