import { useState } from 'react';
import { api, mensajeError } from '../../api/cliente.js';
import { useAppDispatch, useAppSelector } from '../../app/hooks.js';
import {
  cambiarCantidad,
  quitarProducto,
  vaciarCarrito,
} from '../carrito/carritoSlice.js';

interface CarritoPedidoProps {
  onSolicitarIngreso: () => void;
}

export function CarritoPedido({ onSolicitarIngreso }: CarritoPedidoProps) {
  const dispatch = useAppDispatch();
  const carrito = useAppSelector((state) => state.carrito);
  const usuario = useAppSelector((state) => state.sesion.usuario);
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] = useState<string | null>(null);
  const [requiereIngreso, setRequiereIngreso] = useState(false);

  async function enviarPedido() {
    setErrorEnvio(null);
    setConfirmacion(null);
    if (usuario?.rol !== 'comprador') {
      setErrorEnvio(
        usuario
          ? 'Solo una cuenta de comprador puede confirmar pedidos.'
          : 'Ingresá con una cuenta de comprador para confirmar el pedido.',
      );
      setRequiereIngreso(!usuario);
      return;
    }

    setRequiereIngreso(false);
    setEnviando(true);
    try {
      const respuesta = await api.crearPedido(
        carrito.items.map(({ producto, cantidad }) => ({
          producto_id: producto.id,
          cantidad,
        })),
      );
      dispatch(vaciarCarrito());
      setConfirmacion(`Tu pedido fue recibido. Número de pedido: ${respuesta.pedido.id}.`);
    } catch (error: unknown) {
      setErrorEnvio(mensajeError(error));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <aside className="panel-carrito" aria-labelledby="carrito-titulo">
      <div className="panel-titulo">
        <div>
          <p className="sobrelinea">Tu selección</p>
          <h2 id="carrito-titulo">Pedido</h2>
        </div>
        <span className="contador-carrito">{carrito.items.length}</span>
      </div>
      {carrito.items.length === 0 ? (
        <p className="texto-secundario">Agregá productos para preparar tu pedido.</p>
      ) : (
        <>
          <ul className="lista-carrito">
            {carrito.items.map(({ producto, cantidad }) => (
              <li key={producto.id} className="item-carrito">
                <div>
                  <strong>{producto.nombre}</strong>
                  <small>{producto.cooperativa_nombre}</small>
                </div>
                <label className="campo-cantidad">
                  <span className="solo-lectores">Cantidad de {producto.nombre}</span>
                  <input
                    type="number"
                    min="1"
                    max={producto.cantidad_disponible}
                    value={cantidad}
                    onChange={(event) => {
                      const valor = Number(event.currentTarget.value);
                      if (event.currentTarget.value !== '') {
                        dispatch(cambiarCantidad({ productoId: producto.id, cantidad: valor }));
                      }
                    }}
                  />
                </label>
                <button
                  className="boton-quitar"
                  onClick={() => dispatch(quitarProducto(producto.id))}
                  aria-label={`Quitar ${producto.nombre}`}
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>
          <button
            className="boton boton-primario boton-ancho"
            onClick={() => void enviarPedido()}
            disabled={enviando}
          >
            {enviando ? 'Enviando pedido...' : 'Confirmar pedido'}
          </button>
          <p className="nota">
            El stock se confirma al registrar el pedido. No se realizan pagos en línea.
          </p>
        </>
      )}
      {carrito.error && <p className="aviso aviso-error" role="alert">{carrito.error}</p>}
      {errorEnvio && <p className="aviso aviso-error" role="alert">{errorEnvio}</p>}
      {requiereIngreso && !usuario && (
        <button
          className="boton boton-secundario boton-ancho"
          onClick={onSolicitarIngreso}
        >
          Ingresar para confirmar
        </button>
      )}
      {confirmacion && <p className="aviso aviso-exito" role="status">{confirmacion}</p>}
    </aside>
  );
}
