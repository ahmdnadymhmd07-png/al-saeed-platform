import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const rootElement = document.getElementById('root');

if (rootElement) {
  createRoot(rootElement).render(<App />);
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        if (import.meta.env.DEV) {
          console.log('Al-Saeed SW active:', reg.scope);
        }
      })
      .catch((err) => {
        if (import.meta.env.DEV) {
          console.error('SW registration failed:', err);
        }
      });
  });
}
