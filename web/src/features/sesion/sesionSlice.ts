import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, ErrorApi, mensajeError } from '../../api/cliente.js';
import type { Usuario } from '../../api/tipos.js';

interface EstadoSesion {
  usuario: Usuario | null;
  estado: 'cargando' | 'anonima' | 'autenticada' | 'cerrando' | 'error';
  error: string | null;
}

const estadoInicial: EstadoSesion = {
  usuario: null,
  estado: 'cargando',
  error: null,
};

export const cargarSesion = createAsyncThunk<
  Usuario,
  void,
  { rejectValue: string }
>('sesion/cargar', async (_, { rejectWithValue }) => {
  try {
    return (await api.obtenerSesion()).usuario;
  } catch (error) {
    if (error instanceof ErrorApi && error.estado === 401) {
      return rejectWithValue('sin-sesion');
    }
    return rejectWithValue(mensajeError(error));
  }
});

export const iniciarSesion = createAsyncThunk<
  Usuario,
  { email: string; password: string },
  { rejectValue: string }
>('sesion/iniciar', async (credenciales, { rejectWithValue }) => {
  try {
    return (await api.iniciarSesion(credenciales)).usuario;
  } catch (error) {
    return rejectWithValue(mensajeError(error));
  }
});

export const cerrarSesion = createAsyncThunk<void, void, { rejectValue: string }>(
  'sesion/cerrar',
  async (_, { rejectWithValue }) => {
    try {
      await api.cerrarSesion();
    } catch (error) {
      return rejectWithValue(mensajeError(error));
    }
  },
);

const sesionSlice = createSlice({
  name: 'sesion',
  initialState: estadoInicial,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(cargarSesion.pending, (state) => {
        state.estado = 'cargando';
        state.error = null;
      })
      .addCase(cargarSesion.fulfilled, (state, action) => {
        state.usuario = action.payload;
        state.estado = 'autenticada';
      })
      .addCase(cargarSesion.rejected, (state, action) => {
        state.usuario = null;
        state.estado = action.payload === 'sin-sesion' ? 'anonima' : 'error';
        state.error = action.payload === 'sin-sesion' ? null : action.payload ?? action.error.message ?? null;
      })
      .addCase(iniciarSesion.pending, (state) => {
        state.estado = 'cargando';
        state.error = null;
      })
      .addCase(iniciarSesion.fulfilled, (state, action) => {
        state.usuario = action.payload;
        state.estado = 'autenticada';
        state.error = null;
      })
      .addCase(iniciarSesion.rejected, (state, action) => {
        state.usuario = null;
        state.estado = 'anonima';
        state.error = action.payload ?? action.error.message ?? 'No se pudo iniciar sesión';
      })
      .addCase(cerrarSesion.pending, (state) => {
        state.estado = 'cerrando';
        state.error = null;
      })
      .addCase(cerrarSesion.fulfilled, (state) => {
        state.usuario = null;
        state.estado = 'anonima';
      })
      .addCase(cerrarSesion.rejected, (state, action) => {
        state.estado = 'autenticada';
        state.error = action.payload ?? action.error.message ?? 'No se pudo cerrar sesión';
      });
  },
});

export default sesionSlice.reducer;
