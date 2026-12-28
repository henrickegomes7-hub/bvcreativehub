import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { AppUpdateNotice } from './components/AppUpdateNotice';
import './style.css';

createRoot(document.getElementById('root')!).render(<><App /><AppUpdateNotice /></>);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
  });
}
