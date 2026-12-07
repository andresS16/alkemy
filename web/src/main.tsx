import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { App } from './App.js';
import { store } from './app/store.js';
import './estilos.css';

const root = document.getElementById('root');
if (!root) throw new Error('No se encontró el elemento raíz de la aplicación');

createRoot(root).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>,
);
