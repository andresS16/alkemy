import { Pool } from 'pg';
import { hashPassword } from './password.js';

async function crearUsuario(): Promise<void> {
  const email = process.env.FERIA_EMAIL?.trim().toLowerCase();
  const rol = process.env.FERIA_ROL?.trim() || 'cooperativa';
  const cooperativaId = process.env.FERIA_COOPERATIVA_ID;
  const password = process.env.FERIA_PASSWORD;

  if (
    (rol !== 'cooperativa' && rol !== 'comprador') ||
    !email ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    (rol === 'cooperativa' &&
      (!cooperativaId || !/^[1-9]\d*$/.test(cooperativaId))) ||
    !password
  ) {
    throw new Error(
      'Definí FERIA_EMAIL y FERIA_PASSWORD. FERIA_ROL debe ser cooperativa o comprador; para cooperativa, definí también FERIA_COOPERATIVA_ID',
    );
  }

  const passwordHash = await hashPassword(password);
  const pool = new Pool();
  try {
    const result =
      rol === 'comprador'
        ? await pool.query<{ id: string }>(
            `INSERT INTO usuario (rol, cooperativa_id, email, password_hash)
             VALUES ($1, NULL, $2, $3)
             RETURNING id::text`,
            [rol, email, passwordHash],
          )
        : await pool.query<{ id: string }>(
            `INSERT INTO usuario (cooperativa_id, email, password_hash)
             SELECT id, $2, $3
             FROM cooperativa
             WHERE id = $1
               AND activa = TRUE
             RETURNING id::text`,
            [cooperativaId, email, passwordHash],
          );

    if (!result.rows[0]) {
      throw new Error('La cooperativa no existe o está inactiva');
    }

    console.info(
      rol === 'comprador'
        ? `Usuario ${result.rows[0].id} creado como comprador`
        : `Usuario ${result.rows[0].id} creado para cooperativa ${cooperativaId}`,
    );
  } finally {
    await pool.end();
  }
}

void crearUsuario().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
