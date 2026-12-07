import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, mensajeError } from '../../api/cliente.js';
import type { ProductoEntrada, ProductoGestion } from '../../api/tipos.js';

interface CamposProducto {
  nombre: string;
  descripcion: string;
  precio: string;
  cantidadDisponible: string;
}

const camposVacios: CamposProducto = {
  nombre: '',
  descripcion: '',
  precio: '',
  cantidadDisponible: '0',
};

const moneda = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
});

export function GestionProductos() {
  const [productos, setProductos] = useState<ProductoGestion[]>([]);
  const [campos, setCampos] = useState<CamposProducto>(camposVacios);
  const [productoEditando, setProductoEditando] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargarProductos = useCallback(async () => {
    setCargando(true);
    try {
      const respuesta = await api.obtenerProductos();
      setProductos(respuesta.productos);
      setError(null);
    } catch (motivo: unknown) {
      setError(mensajeError(motivo));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarProductos();
  }, [cargarProductos]);

  function editar(producto: ProductoGestion) {
    setProductoEditando(producto.id);
    setCampos({
      nombre: producto.nombre,
      descripcion: producto.descripcion ?? '',
      precio: producto.precio,
      cantidadDisponible: String(producto.cantidad_disponible),
    });
    setError(null);
  }

  function cancelarEdicion() {
    setProductoEditando(null);
    setCampos(camposVacios);
    setError(null);
  }

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGuardando(true);
    setError(null);
    const datos: ProductoEntrada = {
      nombre: campos.nombre.trim(),
      descripcion: campos.descripcion.trim() || null,
      precio: Number(campos.precio),
      cantidad_disponible: Number(campos.cantidadDisponible),
    };

    try {
      if (productoEditando) {
        const respuesta = await api.actualizarProducto(productoEditando, datos);
        setProductos((actuales) =>
          actuales.map((producto) =>
            producto.id === productoEditando ? respuesta.producto : producto,
          ),
        );
      } else {
        const respuesta = await api.crearProducto(datos);
        setProductos((actuales) => [respuesta.producto, ...actuales]);
      }
      cancelarEdicion();
    } catch (motivo: unknown) {
      setError(mensajeError(motivo));
    } finally {
      setGuardando(false);
    }
  }

  async function cambiarPublicacion(producto: ProductoGestion) {
    setError(null);
    try {
      const respuesta = await api.actualizarProducto(producto.id, {
        activo: !producto.activo,
      });
      setProductos((actuales) =>
        actuales.map((actual) =>
          actual.id === producto.id ? respuesta.producto : actual,
        ),
      );
    } catch (motivo: unknown) {
      setError(mensajeError(motivo));
    }
  }

  return (
    <div className="gestion-productos">
      <section className="panel-formulario" aria-labelledby="producto-form-titulo">
        <div className="panel-titulo">
          <h2 id="producto-form-titulo">
            {productoEditando ? 'Editar producto' : 'Publicar un producto'}
          </h2>
          {productoEditando && (
            <button className="boton-secundario" onClick={cancelarEdicion}>
              Cancelar edición
            </button>
          )}
        </div>
        <form className="formulario formulario-producto" onSubmit={guardar}>
          <label>
            Nombre
            <input
              value={campos.nombre}
              onChange={(event) => setCampos({ ...campos, nombre: event.currentTarget.value })}
              maxLength={150}
              required
            />
          </label>
          <label>
            Descripción
            <textarea
              rows={3}
              value={campos.descripcion}
              onChange={(event) => setCampos({ ...campos, descripcion: event.currentTarget.value })}
            />
          </label>
          <div className="campos-en-linea">
            <label>
              Precio (ARS)
              <input
                type="number"
                min="0"
                step="0.01"
                value={campos.precio}
                onChange={(event) => setCampos({ ...campos, precio: event.currentTarget.value })}
                required
              />
            </label>
            <label>
              Stock
              <input
                type="number"
                min="0"
                step="1"
                value={campos.cantidadDisponible}
                onChange={(event) =>
                  setCampos({ ...campos, cantidadDisponible: event.currentTarget.value })
                }
                required
              />
            </label>
          </div>
          {error && <p className="aviso aviso-error" role="alert">{error}</p>}
          <button className="boton boton-primario" type="submit" disabled={guardando}>
            {guardando ? 'Guardando...' : productoEditando ? 'Guardar cambios' : 'Publicar producto'}
          </button>
        </form>
      </section>

      <section className="lista-gestion" aria-labelledby="productos-titulo">
        <div className="panel-titulo">
          <h2 id="productos-titulo">Tus productos</h2>
          <button className="boton-secundario" onClick={() => void cargarProductos()}>
            Actualizar
          </button>
        </div>
        {cargando ? (
          <p className="estado-carga" aria-live="polite">Cargando productos...</p>
        ) : productos.length === 0 ? (
          <p className="estado-vacio">Todavía no publicaste productos.</p>
        ) : (
          <div className="lista-productos-gestion">
            {productos.map((producto) => (
              <article className="fila-gestion" key={producto.id}>
                <div className="fila-producto-info">
                  <div className="producto-cabecera">
                    <span className={producto.activo ? 'etiqueta-estado activo' : 'etiqueta-estado'}>
                      {producto.activo ? 'Publicado' : 'No publicado'}
                    </span>
                    <span className="stock">{producto.cantidad_disponible} en stock</span>
                  </div>
                  <h3>{producto.nombre}</h3>
                  <p>{producto.descripcion || 'Sin descripción'}</p>
                  <strong>{moneda.format(Number(producto.precio))}</strong>
                </div>
                <div className="acciones-fila">
                  <button className="boton-secundario" onClick={() => editar(producto)}>
                    Editar
                  </button>
                  <button
                    className="boton-secundario"
                    onClick={() => void cambiarPublicacion(producto)}
                  >
                    {producto.activo ? 'Despublicar' : 'Publicar'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
