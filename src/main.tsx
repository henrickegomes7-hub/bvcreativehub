import {createRoot} from 'react-dom/client';
import { useEffect, useState } from 'react';
import { onOtherSessionChange } from './utils/sessionChanges';
import App from './App.tsx';
import { AppUpdateNotice } from './components/AppUpdateNotice';
import './style.css';

function SessionRoot() {
  const [revision, setRevision] = useState(0);
  useEffect(() => onOtherSessionChange(() => setRevision(value => value + 1)), []);
  return <><App key={revision} /><AppUpdateNotice /></>;
}

createRoot(document.getElementById('root')!).render(<SessionRoot />);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
  });
}
