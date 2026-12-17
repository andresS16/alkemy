import { useCallback, useEffect, useState } from 'react';
import { api, mensajeError } from '../../api/cliente.js';
import type { Ventas } from '../../api/tipos.js';

const moneda = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
});

const cantidad = new Intl.NumberFormat('es-AR');

function mesLegible(mes: string): string {
  const [anio, numeroMes] = mes.split('-').map(Number);
  return new Intl.DateTimeFormat('es-AR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(anio, numeroMes - 1, 1)));
}

export function GestionVentas() {
  const [ventas, setVentas] = useState<Ventas | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargarVentas = useCallback(async () => {
    setCargando(true);
    try {
      setVentas(await api.obtenerVentas());
      setError(null);
    } catch (motivo: unknown) {
      setError(mensajeError(motivo));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarVentas();
  }, [cargarVentas]);

  return (
    <section className="lista-gestion" aria-labelledby="ventas-titulo">
      <div className="panel-titulo">
        <div>
          <h2 id="ventas-titulo">Panel de ventas</h2>
          <p className="texto-secundario">
            Resumen de pedidos entregados, agrupados por mes de creación.
          </p>
        </div>
      </div>
      {error && <p className="aviso aviso-error" role="alert">{error}</p>}
      {cargando ? (
        <p className="estado-carga" aria-live="polite">Cargando ventas...</p>
      ) : ventas ? (
        <div className="lista-pedidos ventas-paneles">
          <article className="tarjeta-pedido" aria-labelledby="ventas-producto-titulo">
            <h3 id="ventas-producto-titulo">Cantidad vendida por producto</h3>
            {ventas.ventas_por_producto.length > 0 ? (
              <ul className="productos-pedido">
                {ventas.ventas_por_producto.map((producto) => (
                  <li key={producto.producto_id}>
                    <span>{producto.nombre}</span>
                    <strong>{cantidad.format(Number(producto.cantidad_vendida))}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="estado-vacio">Todavía no hay productos vendidos.</p>
            )}
          </article>
          <article className="tarjeta-pedido" aria-labelledby="ventas-mes-titulo">
            <h3 id="ventas-mes-titulo">Ventas por mes</h3>
            {ventas.ventas_por_mes.length > 0 ? (
              <ul className="productos-pedido">
                {ventas.ventas_por_mes.map((venta) => (
                  <li key={venta.mes}>
                    <span>{mesLegible(venta.mes)}</span>
                    <strong>{moneda.format(Number(venta.total_ventas))}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="estado-vacio">Todavía no hay ventas por mes.</p>
            )}
          </article>
        </div>
      ) : null}
    </section>
  );
}
