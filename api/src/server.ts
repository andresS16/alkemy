import { Pool } from 'pg';
import { crearApp } from './app.js';

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) {
  throw new Error('SESSION_SECRET es obligatorio');
}

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT debe ser un puerto válido');
}

const pool = new Pool();
const app = crearApp(pool, sessionSecret);
const server = app.listen(port, () => {
  console.info(`Feria Andina API escuchando en el puerto ${port}`);
});

function cerrar(): void {
  server.close((error) => {
    if (error) {
      console.error(error);
      process.exitCode = 1;
    }
    void pool.end();
  });
}

process.on('SIGINT', cerrar);
process.on('SIGTERM', cerrar);
