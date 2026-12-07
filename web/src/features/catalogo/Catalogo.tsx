import { useEffect, useState } from 'react';
import { api, mensajeError } from '../../api/cliente.js';
import type { ProductoCatalogo } from '../../api/tipos.js';
import { useAppDispatch, useAppSelector } from '../../app/hooks.js';
import { agregarProducto } from '../carrito/carritoSlice.js';

const moneda = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
});

export function Catalogo() {
  const dispatch = useAppDispatch();
  const errorCarrito = useAppSelector((state) => state.carrito.error);
  const [productos, setProductos] = useState<ProductoCatalogo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    api.obtenerCatalogo()
      .then((respuesta) => {
        if (vigente) setProductos(respuesta.productos);
      })
      .catch((motivo: unknown) => {
        if (vigente) setError(mensajeError(motivo));
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });

    return () => {
      vigente = false;
    };
  }, []);

  return (
    <section className="seccion-catalogo" aria-labelledby="catalogo-titulo">
      <div className="titulo-seccion">
        <div>
          <p className="sobrelinea">Encuentros de nuestra tierra</p>
          <h1 id="catalogo-titulo">Productos artesanales</h1>
        </div>
        <p className="texto-secundario">
          Conocé las creaciones de las cooperativas y elegí tus favoritas.
        </p>
      </div>

      {error && <p className="aviso aviso-error" role="alert">{error}</p>}
      {errorCarrito && <p className="aviso aviso-error" role="alert">{errorCarrito}</p>}
      {cargando ? (
        <p className="estado-carga" aria-live="polite">Cargando catálogo...</p>
      ) : productos.length === 0 && !error ? (
        <p className="estado-vacio">Todavía no hay productos publicados.</p>
      ) : (
        <div className="grilla-productos">
          {productos.map((producto) => (
            <article className="tarjeta-producto" key={producto.id}>
              <div className="producto-cabecera">
                <span className="etiqueta-cooperativa">{producto.cooperativa_nombre}</span>
                <span className={producto.cantidad_disponible > 0 ? 'stock' : 'stock stock-agotado'}>
                  {producto.cantidad_disponible > 0
                    ? `${producto.cantidad_disponible} disponibles`
                    : 'Agotado'}
                </span>
              </div>
              <h2>{producto.nombre}</h2>
              <p className="descripcion-producto">
                {producto.descripcion || 'Elaborado artesanalmente por la cooperativa.'}
              </p>
              <div className="producto-pie">
                <strong className="precio">{moneda.format(Number(producto.precio))}</strong>
                <button
                  className="boton boton-primario"
                  disabled={producto.cantidad_disponible < 1}
                  onClick={() => dispatch(agregarProducto(producto))}
                  aria-label={`Agregar ${producto.nombre}`}
                >
                  Agregar
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
