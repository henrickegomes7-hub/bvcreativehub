import { useEffect, useState } from 'react';

export function AppUpdateNotice() {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    const installed = window.matchMedia('(display-mode: standalone)').matches
      || document.referrer.startsWith('android-app://');
    if (!installed || !import.meta.env.PROD || available) return;
    const controller = new AbortController();
    async function check() {
      if (document.hidden) return;
      try {
        const response = await fetch('/app-version.json', { cache: 'no-store', signal: controller.signal });
        if (!response.ok) return;
        const { version } = await response.json();
        if (typeof version === 'string' && version !== import.meta.env.VITE_BUILD_VERSION) setAvailable(true);
      } catch {
        // A nova versão será consultada quando a conexão voltar.
      }
    }
    void check();
    const timer = window.setInterval(check, 30000);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      controller.abort();
      document.removeEventListener('visibilitychange', check);
    };
  }, [available]);

  if (!available) return null;
  return <aside role="status" className="fixed top-4 left-1/2 z-[9999] flex -translate-x-1/2 items-center gap-3 rounded-xl bg-[#082E72] px-4 py-2 text-white shadow-lg">
    <span>Nova versão disponível</span>
    <button className="min-h-11 underline" onClick={() => window.location.reload()}>Atualizar</button>
  </aside>;
}
