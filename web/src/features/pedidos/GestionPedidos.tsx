import { useCallback, useEffect, useState } from 'react';
import { api, mensajeError } from '../../api/cliente.js';
import type { PedidoGestion } from '../../api/tipos.js';

const moneda = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
});

function fechaLegible(fecha: string): string {
  return new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(fecha));
}

export function GestionPedidos() {
  const [pedidos, setPedidos] = useState<PedidoGestion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [preparandoId, setPreparandoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargarPedidos = useCallback(async () => {
    setCargando(true);
    try {
      const respuesta = await api.obtenerPedidos();
      setPedidos(respuesta.pedidos);
      setError(null);
    } catch (motivo: unknown) {
      setError(mensajeError(motivo));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarPedidos();
  }, [cargarPedidos]);

  async function marcarPreparado(pedido: PedidoGestion) {
    setPreparandoId(pedido.id);
    setError(null);
    try {
      const respuesta = await api.marcarPedidoPreparado(pedido.id);
      setPedidos((actuales) =>
        actuales.map((actual) =>
          actual.id === pedido.id
            ? {
                ...actual,
                estado: respuesta.pedido.estado,
                preparado_en: respuesta.pedido.preparado_en,
              }
            : actual,
        ),
      );
    } catch (motivo: unknown) {
      setError(mensajeError(motivo));
    } finally {
      setPreparandoId(null);
    }
  }

  return (
    <section className="lista-gestion" aria-labelledby="pedidos-titulo">
      <div className="panel-titulo">
        <div>
          <h2 id="pedidos-titulo">Pedidos recibidos</h2>
          <p className="texto-secundario">Los pedidos se muestran separados por cooperativa.</p>
        </div>
        <button className="boton-secundario" onClick={() => void cargarPedidos()}>
          Actualizar
        </button>
      </div>
      {error && <p className="aviso aviso-error" role="alert">{error}</p>}
      {cargando ? (
        <p className="estado-carga" aria-live="polite">Cargando pedidos...</p>
      ) : pedidos.length === 0 ? (
        <p className="estado-vacio">Todavía no recibiste pedidos.</p>
      ) : (
        <div className="lista-pedidos">
          {pedidos.map((pedido) => (
            <article className="tarjeta-pedido" key={pedido.id}>
              <div className="pedido-cabecera">
                <div>
                  <p className="sobrelinea">Pedido {pedido.id}</p>
                  <h3>{fechaLegible(pedido.creado_en)}</h3>
                </div>
                <span className={pedido.estado === 'preparado' ? 'etiqueta-estado activo' : 'etiqueta-estado'}>
                  {pedido.estado === 'preparado' ? 'Preparado' : 'Pendiente'}
                </span>
              </div>
              <ul className="productos-pedido">
                {pedido.productos.map((producto) => (
                  <li key={producto.producto_id}>
                    <span>{producto.nombre} × {producto.cantidad}</span>
                    <span>
                      {moneda.format(Number(producto.precio_unitario) * producto.cantidad)}
                    </span>
                  </li>
                ))}
              </ul>
              {pedido.estado === 'pendiente' && (
                <button
                  className="boton boton-primario"
                  onClick={() => void marcarPreparado(pedido)}
                  disabled={preparandoId === pedido.id}
                >
                  {preparandoId === pedido.id ? 'Actualizando...' : 'Marcar preparado'}
                </button>
              )}
              {pedido.preparado_en && (
                <p className="nota">Preparado el {fechaLegible(pedido.preparado_en)}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
