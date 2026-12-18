ALTER TYPE pedido_estado ADD VALUE 'entregado';

ALTER TABLE pedido DROP CONSTRAINT pedido_check;

ALTER TABLE pedido
ADD CONSTRAINT pedido_check CHECK (
  (estado = 'pendiente' AND preparado_en IS NULL)
  OR
  (estado IN ('preparado', 'entregado') AND preparado_en IS NOT NULL)
);
