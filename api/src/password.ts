import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const LONGITUD_CLAVE = 64;

function derivarClave(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      LONGITUD_CLAVE,
      { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(derivedKey);
      },
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 12) {
    throw new Error('La contraseña debe tener al menos 12 caracteres');
  }

  const salt = randomBytes(16).toString('hex');
  const clave = await derivarClave(password, salt);
  return `scrypt$${salt}$${clave.toString('hex')}`;
}

export async function verificarPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  const [algoritmo, salt, hashEsperado, extra] = passwordHash.split('$');
  if (
    algoritmo !== 'scrypt' ||
    extra !== undefined ||
    !/^[a-f0-9]{32}$/.test(salt ?? '') ||
    !/^[a-f0-9]{128}$/.test(hashEsperado ?? '')
  ) {
    return false;
  }

  const claveEsperada = Buffer.from(hashEsperado, 'hex');
  const claveRecibida = await derivarClave(password, salt);
  return timingSafeEqual(claveEsperada, claveRecibida);
}
