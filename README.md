# Feria Andina

Aplicación web para la gestión de productos y pedidos de cooperativas.

## Tecnologías

- **Frontend:** React, TypeScript, Redux Toolkit y Vite.
- **Backend:** Node.js, Express y TypeScript.
- **Base de datos:** PostgreSQL.
- **Pruebas:** Vitest y Testing Library.

## Requisitos previos

- Node.js 24.
- npm.
- PostgreSQL 17.

## Instalación

Clonar el repositorio y acceder a su carpeta raíz.

### 1. Configurar la base de datos

Crear una base de datos PostgreSQL llamada `feria_test`.

Ejecutar el esquema para crear las tablas, relaciones, restricciones y triggers:

```bash
psql -U postgres -d feria_test -f api/schema.sql
```

### 2. Configurar las variables de entorno de la API

La API utiliza las siguientes variables:

| Variable | Descripción |
|---|---|
| `PGHOST` | Servidor PostgreSQL |
| `PGPORT` | Puerto de PostgreSQL |
| `PGUSER` | Usuario de PostgreSQL |
| `PGPASSWORD` | Contraseña de PostgreSQL |
| `PGDATABASE` | Nombre de la base de datos |
| `SESSION_SECRET` | Clave secreta para las sesiones |
| `PORT` | Puerto de la API (por defecto 3000) |

No compartir credenciales ni incorporar archivos `.env` con secretos al repositorio.

### 3. Instalar dependencias

Desde la raíz del proyecto:

```bash
cd api
npm ci
```

En otra terminal:

```bash
cd web
npm ci
```

## Ejecución

### Iniciar la API

Desde la carpeta `api`:

```bash
npm run dev
```

La API estará disponible en `http://localhost:3000`.

### Iniciar el frontend

Desde la carpeta `web`:

```bash
npm run dev
```

Abrir `http://localhost:5173` en el navegador.

El frontend utiliza el proxy de Vite para enviar las solicitudes `/api` a la API.

## Pruebas y verificación

Ejecutar desde cada carpeta (`api` y `web`):

```bash
npm test
npm run typecheck
```

Para generar la versión de producción del frontend:

```bash
npm run build
```

## Estructura del proyecto

```text
.
├── api/                  # Backend y esquema PostgreSQL
├── web/                  # Aplicación frontend
├── docs/                 # Documentación del proyecto
├── .agents/              # Skills para asistentes de IA
├── .github/workflows/    # Automatización CI
├── LEEME.md              # Instrucciones de las plantillas
└── README.md             # Documentación principal
```
### 3. Crear el primer usuario

Para registrar un usuario, configurar las siguientes variables de entorno en la terminal:

```powershell
$env:FERIA_EMAIL="correo@ejemplo.com"
$env:FERIA_COOPERATIVA_ID="1"
$env:FERIA_PASSWORD="contraseña"
```

El ID debe corresponder a una cooperativa existente y activa en la base de datos.

Desde la carpeta `api`, ejecutar:

```bash
npm run crear-usuario
```

El script registra el usuario asociado a la cooperativa y almacena la contraseña mediante un hash.

No compartir ni guardar las credenciales en el repositorio.

### 2. Crear una cooperativa

El esquema crea las tablas, pero no registra cooperativas iniciales.

Para crear la primera cooperativa, ejecutar en PostgreSQL:

```sql
INSERT INTO cooperativa (nombre)
VALUES ('Nombre de la cooperativa')
RETURNING id;
```

Guardar el ID obtenido. Se necesitará para crear el usuario asociado.
