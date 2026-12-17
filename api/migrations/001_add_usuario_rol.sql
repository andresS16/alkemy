BEGIN;

CREATE TYPE usuario_rol AS ENUM ('cooperativa', 'comprador');

ALTER TABLE usuario
    ADD COLUMN rol usuario_rol NOT NULL DEFAULT 'cooperativa',
    ALTER COLUMN cooperativa_id DROP NOT NULL;

ALTER TABLE usuario
    ADD CONSTRAINT usuario_rol_cooperativa_check CHECK (
        (rol = 'cooperativa' AND cooperativa_id IS NOT NULL)
        OR (rol = 'comprador' AND cooperativa_id IS NULL)
    );

COMMIT;
