CREATE TYPE pedido_estado AS ENUM ('pendiente', 'preparado', 'entregado');
CREATE TYPE usuario_rol AS ENUM ('cooperativa', 'comprador');

CREATE TABLE cooperativa (
    id BIGSERIAL PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL UNIQUE,
    activa BOOLEAN NOT NULL DEFAULT TRUE,
    creada_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE usuario (
    id BIGSERIAL PRIMARY KEY,
    rol usuario_rol NOT NULL DEFAULT 'cooperativa',
    cooperativa_id BIGINT REFERENCES cooperativa(id),
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (email = LOWER(email)),
    CONSTRAINT usuario_rol_cooperativa_check CHECK (
        (rol = 'cooperativa' AND cooperativa_id IS NOT NULL)
        OR (rol = 'comprador' AND cooperativa_id IS NULL)
    )
);

CREATE TABLE producto (
    id BIGSERIAL PRIMARY KEY,
    cooperativa_id BIGINT NOT NULL REFERENCES cooperativa(id),
    nombre VARCHAR(150) NOT NULL,
    descripcion TEXT,
    precio NUMERIC(12, 2) NOT NULL CHECK (precio >= 0),
    cantidad_disponible INTEGER NOT NULL CHECK (cantidad_disponible >= 0),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE pedido (
    id BIGSERIAL PRIMARY KEY,
    cooperativa_id BIGINT NOT NULL REFERENCES cooperativa(id),
    estado pedido_estado NOT NULL DEFAULT 'pendiente',
    creado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    preparado_en TIMESTAMPTZ,
    CHECK (
        (estado = 'pendiente' AND preparado_en IS NULL)
        OR (estado IN ('preparado', 'entregado') AND preparado_en IS NOT NULL)
    )
);

CREATE TABLE detalle_pedido (
    pedido_id BIGINT NOT NULL REFERENCES pedido(id) ON DELETE CASCADE,
    producto_id BIGINT NOT NULL REFERENCES producto(id),
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(12, 2) NOT NULL CHECK (precio_unitario >= 0),
    PRIMARY KEY (pedido_id, producto_id)
);

CREATE INDEX idx_producto_cooperativa ON producto(cooperativa_id);
CREATE INDEX idx_pedido_cooperativa ON pedido(cooperativa_id);
CREATE INDEX idx_pedido_estado ON pedido(estado);
CREATE INDEX idx_usuario_cooperativa ON usuario(cooperativa_id);

CREATE FUNCTION validar_detalle_pedido()
RETURNS TRIGGER AS $$
DECLARE
    cooperativa_pedido BIGINT;
    cooperativa_producto BIGINT;
    stock_actual INTEGER;
BEGIN
    IF TG_OP = 'UPDATE'
        AND (NEW.pedido_id <> OLD.pedido_id OR NEW.producto_id <> OLD.producto_id)
    THEN
        RAISE EXCEPTION 'No se puede cambiar el pedido o producto de un detalle';
    END IF;

    SELECT cooperativa_id INTO cooperativa_pedido
    FROM pedido
    WHERE id = NEW.pedido_id;

    SELECT cooperativa_id, cantidad_disponible
    INTO cooperativa_producto, stock_actual
    FROM producto
    WHERE id = NEW.producto_id
    FOR UPDATE;

    IF cooperativa_pedido IS NULL THEN
        RAISE EXCEPTION 'El pedido no existe';
    END IF;

    IF cooperativa_producto IS NULL THEN
        RAISE EXCEPTION 'El producto no existe';
    END IF;

    IF cooperativa_pedido <> cooperativa_producto THEN
        RAISE EXCEPTION 'El producto debe pertenecer a la cooperativa del pedido';
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF NEW.cantidad > stock_actual THEN
            RAISE EXCEPTION 'Stock insuficiente: hay % unidades disponibles', stock_actual;
        END IF;

        UPDATE producto
        SET cantidad_disponible = cantidad_disponible - NEW.cantidad
        WHERE id = NEW.producto_id;
    ELSE
        IF NEW.cantidad > stock_actual + OLD.cantidad THEN
            RAISE EXCEPTION 'Stock insuficiente: hay % unidades disponibles',
                stock_actual + OLD.cantidad;
        END IF;

        UPDATE producto
        SET cantidad_disponible = cantidad_disponible + OLD.cantidad - NEW.cantidad
        WHERE id = NEW.producto_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validar_detalle_pedido_insert
BEFORE INSERT ON detalle_pedido
FOR EACH ROW EXECUTE FUNCTION validar_detalle_pedido();

CREATE TRIGGER trg_validar_detalle_pedido_update
BEFORE UPDATE OF pedido_id, producto_id, cantidad ON detalle_pedido
FOR EACH ROW EXECUTE FUNCTION validar_detalle_pedido();

CREATE FUNCTION restaurar_stock_al_eliminar_detalle()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE producto
    SET cantidad_disponible = cantidad_disponible + OLD.cantidad
    WHERE id = OLD.producto_id;

    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_restaurar_stock_al_eliminar_detalle
AFTER DELETE ON detalle_pedido
FOR EACH ROW EXECUTE FUNCTION restaurar_stock_al_eliminar_detalle();

CREATE FUNCTION validar_pedido_con_detalles()
RETURNS TRIGGER AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM pedido WHERE id = NEW.id)
       AND NOT EXISTS (
           SELECT 1 FROM detalle_pedido WHERE pedido_id = NEW.id
       )
    THEN
        RAISE EXCEPTION 'Un pedido debe contener al menos un producto';
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER trg_pedido_requiere_detalles
AFTER INSERT OR UPDATE ON pedido
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION validar_pedido_con_detalles();

CREATE FUNCTION validar_detalle_no_vacio()
RETURNS TRIGGER AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM pedido WHERE id = OLD.pedido_id)
       AND NOT EXISTS (
           SELECT 1 FROM detalle_pedido WHERE pedido_id = OLD.pedido_id
       )
    THEN
        RAISE EXCEPTION 'Un pedido debe contener al menos un producto';
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER trg_detalle_pedido_requiere_detalles
AFTER DELETE ON detalle_pedido
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION validar_detalle_no_vacio();

CREATE FUNCTION actualizar_preparado_en()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.estado = 'preparado' AND OLD.estado <> 'preparado' THEN
        NEW.preparado_en := CURRENT_TIMESTAMP;
    ELSIF NEW.estado = 'pendiente' THEN
        NEW.preparado_en := NULL;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_actualizar_preparado_en
BEFORE UPDATE OF estado ON pedido
FOR EACH ROW EXECUTE FUNCTION actualizar_preparado_en();
