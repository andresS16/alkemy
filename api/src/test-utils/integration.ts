import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Pool } from 'pg';
import { crearApp } from '../app.js';

export interface BaseAislada {
  pool: Pool;
  schemaName: string;
  cerrar(): Promise<void>;
}

export interface ContextoApi extends BaseAislada {
  baseUrl: string;
}

export async function crearBaseAislada(): Promise<BaseAislada> {
  const adminPool = new Pool();
  const schemaName = `feria_test_${randomBytes(12).toString('hex')}`;
  let schemaCreado = false;
  let pool: Pool | undefined;

  try {
    await adminPool.query(`CREATE SCHEMA "${schemaName}"`);
    schemaCreado = true;

    pool = new Pool({ options: `-c search_path=${schemaName}` });
    const schemaActual = await pool.query<{ schema: string }>(
      'SELECT current_schema() AS schema',
    );
    if (schemaActual.rows[0]?.schema !== schemaName) {
      throw new Error('La conexión de prueba no quedó aislada en su esquema');
    }

    const ddl = await readFile(new URL('../../schema.sql', import.meta.url), 'utf8');
    await pool.query(ddl);

    const testPool = pool;
    return {
      pool: testPool,
      schemaName,
      async cerrar() {
        await testPool.end();
        try {
          await adminPool.query(`DROP SCHEMA "${schemaName}" CASCADE`);
        } finally {
          await adminPool.end();
        }
      },
    };
  } catch (error) {
    if (pool) {
      await pool.end();
    }
    if (schemaCreado) {
      try {
        await adminPool.query(`DROP SCHEMA "${schemaName}" CASCADE`);
      } finally {
        await adminPool.end();
      }
    } else {
      await adminPool.end();
    }
    throw error;
  }
}

export async function crearContextoApi(): Promise<ContextoApi> {
  const base = await crearBaseAislada();
  const secret = randomBytes(32).toString('hex');
  const server: Server = crearApp(base.pool, secret).listen(0, '127.0.0.1');

  try {
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('No se pudo obtener el puerto de pruebas');
    }

    const info = address as AddressInfo;
    return {
      ...base,
      baseUrl: `http://127.0.0.1:${info.port}`,
      async cerrar() {
        await new Promise<void>((resolve, reject) => {
          server.close((error) => {
            if (error) {
              reject(error);
              return;
            }
            resolve();
          });
        });
        await base.cerrar();
      },
    };
  } catch (error) {
    server.close();
    await base.cerrar();
    throw error;
  }
}
