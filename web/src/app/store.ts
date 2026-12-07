import { configureStore } from '@reduxjs/toolkit';
import carritoReducer from '../features/carrito/carritoSlice.js';
import sesionReducer from '../features/sesion/sesionSlice.js';

const reducers = {
  carrito: carritoReducer,
  sesion: sesionReducer,
};

export const crearStore = () => configureStore({ reducer: reducers });
export const store = crearStore();

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
