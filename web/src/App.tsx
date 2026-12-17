import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from './app/hooks.js';
import { cerrarSesion, cargarSesion } from './features/sesion/sesionSlice.js';
import { Catalogo } from './features/catalogo/Catalogo.js';
import { CarritoPedido } from './features/catalogo/CarritoPedido.js';
import { GestionPedidos } from './features/pedidos/GestionPedidos.js';
import { GestionProductos } from './features/productos/GestionProductos.js';
import { GestionVentas } from './features/ventas/GestionVentas.js';
import { FormularioIngreso } from './features/sesion/FormularioIngreso.js';

type Pagina = 'catalogo' | 'cooperativa';
type SeccionGestion = 'productos' | 'pedidos' | 'ventas';

export function App() {
  const dispatch = useAppDispatch();
  const sesion = useAppSelector((state) => state.sesion);
  const [pagina, setPagina] = useState<Pagina>('catalogo');
  const [seccion, setSeccion] = useState<SeccionGestion>('productos');
  const esCooperativa = sesion.usuario?.rol === 'cooperativa';
  const esComprador = sesion.usuario?.rol === 'comprador';

  useEffect(() => {
    void dispatch(cargarSesion());
  }, [dispatch]);

  if (sesion.estado === 'cargando') {
    return (
      <main className="contenedor estado-carga" aria-live="polite">
        <p>Conectando con Feria Andina...</p>
      </main>
    );
  }

  return (
    <div className="aplicacion">
      <header className="encabezado">
        <div className="encabezado-interior contenedor">
          <a
            className="marca"
            href="#inicio"
            onClick={(event) => {
              event.preventDefault();
              setPagina('catalogo');
            }}
          >
            <span className="marca-simbolo" aria-hidden="true">F</span>
            <span>
              <strong>Feria Andina</strong>
              <small>Hecho por cooperativas</small>
            </span>
          </a>
          <nav className="navegacion" aria-label="Navegación principal">
            <button
              className={pagina === 'catalogo' ? 'enlace-activo' : ''}
              onClick={() => setPagina('catalogo')}
            >
              Catálogo
            </button>
            {!esComprador && (
              <button
                className={pagina === 'cooperativa' ? 'enlace-activo' : ''}
                onClick={() => setPagina('cooperativa')}
              >
                {esCooperativa ? 'Mi cooperativa' : 'Ingresar'}
              </button>
            )}
            {sesion.usuario && (
              <button
                className="boton-sesion"
                onClick={() => {
                  void dispatch(cerrarSesion());
                  setPagina('catalogo');
                }}
                disabled={sesion.estado === 'cerrando'}
              >
                {sesion.estado === 'cerrando' ? 'Saliendo...' : 'Cerrar sesión'}
              </button>
            )}
          </nav>
        </div>
      </header>

      <main className="contenedor contenido">
        {sesion.error && (
          <p className="aviso aviso-error" role="alert">{sesion.error}</p>
        )}
        {pagina === 'catalogo' || esComprador ? (
          <div className="zona-publica">
            <Catalogo />
            <CarritoPedido onSolicitarIngreso={() => setPagina('cooperativa')} />
          </div>
        ) : esCooperativa ? (
          <section aria-labelledby="gestion-titulo">
            <div className="titulo-seccion">
              <div>
                <p className="sobrelinea">Espacio de gestión</p>
                <h1 id="gestion-titulo">Mi cooperativa</h1>
              </div>
              <p className="texto-secundario">
                Administrá tus productos, pedidos y ventas.
              </p>
            </div>
            <div className="pestanas" role="tablist" aria-label="Gestión">
              <button
                role="tab"
                aria-selected={seccion === 'productos'}
                className={seccion === 'productos' ? 'pestana-activa' : ''}
                onClick={() => setSeccion('productos')}
              >
                Productos
              </button>
              <button
                role="tab"
                aria-selected={seccion === 'pedidos'}
                className={seccion === 'pedidos' ? 'pestana-activa' : ''}
                onClick={() => setSeccion('pedidos')}
              >
                Pedidos
              </button>
              <button
                role="tab"
                aria-selected={seccion === 'ventas'}
                className={seccion === 'ventas' ? 'pestana-activa' : ''}
                onClick={() => setSeccion('ventas')}
              >
                Ventas
              </button>
            </div>
            {seccion === 'productos' ? (
              <GestionProductos />
            ) : seccion === 'pedidos' ? (
              <GestionPedidos />
            ) : (
              <GestionVentas />
            )}
          </section>
        ) : (
          <FormularioIngreso />
        )}
      </main>

      <footer className="pie contenedor">
        <p>Feria Andina · Productos con identidad cooperativa</p>
      </footer>
    </div>
  );
}
