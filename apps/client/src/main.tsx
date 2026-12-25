import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './styles/global.css';
import { useGameStore } from './stores/gameStore';
import { cameraManager } from './motion/CameraManager';

if (import.meta.env.DEV) {
  Object.assign(window, { __store: useGameStore, __camera: cameraManager });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
