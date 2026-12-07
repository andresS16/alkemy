import { Pool } from 'pg';
import { hashPassword } from './password.js';

async function crearUsuario(): Promise<void> {
  const email = process.env.FERIA_EMAIL?.trim().toLowerCase();
  const cooperativaId = process.env.FERIA_COOPERATIVA_ID;
  const password = process.env.FERIA_PASSWORD;

  if (
    !email ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !cooperativaId ||
    !/^[1-9]\d*$/.test(cooperativaId) ||
    !password
  ) {
    throw new Error(
      'Definí FERIA_EMAIL, FERIA_COOPERATIVA_ID y FERIA_PASSWORD para crear un usuario',
    );
  }

  const passwordHash = await hashPassword(password);
  const pool = new Pool();
  try {
    const result = await pool.query<{ id: string }>(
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

    console.info(`Usuario ${result.rows[0].id} creado para cooperativa ${cooperativaId}`);
  } finally {
    await pool.end();
  }
}

void crearUsuario().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
