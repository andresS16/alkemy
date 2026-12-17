import { useState, type FormEvent } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks.js';
import { iniciarSesion } from './sesionSlice.js';

export function FormularioIngreso() {
  const dispatch = useAppDispatch();
  const { estado } = useAppSelector((state) => state.sesion);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const enviando = estado === 'cargando';

  function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void dispatch(iniciarSesion({ email, password }));
  }

  return (
    <section className="panel-ingreso" aria-labelledby="ingreso-titulo">
      <p className="sobrelinea">Acceso a Feria Andina</p>
      <h1 id="ingreso-titulo">Ingresá a tu cuenta</h1>
      <p className="texto-secundario">
        Usá el email y la contraseña de tu cuenta de cooperativa o comprador.
      </p>
      <form className="formulario formulario-ingreso" onSubmit={enviar}>
        <label>
          Correo electrónico
          <input
            type="email"
            name="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.currentTarget.value)}
            required
          />
        </label>
        <label>
          Contraseña
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.currentTarget.value)}
            required
          />
        </label>
        <button className="boton boton-primario" type="submit" disabled={enviando}>
          {enviando ? 'Ingresando...' : 'Ingresar'}
        </button>
      </form>
    </section>
  );
}
