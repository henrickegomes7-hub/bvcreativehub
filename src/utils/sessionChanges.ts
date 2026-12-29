const sessionChannel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('bv-auth-session') : null;
const storageKey = 'bv-auth-session-change';

export function announceSessionChange() {
  if (sessionChannel) sessionChannel.postMessage('changed');
  else {
    try { localStorage.setItem(storageKey, String(Date.now())); }
    catch { /* Storage can be unavailable in private browsing. */ }
  }
}

export function onOtherSessionChange(refresh: () => void) {
  const handleStorage = (event: StorageEvent) => { if (event.key === storageKey) refresh(); };
  if (sessionChannel) sessionChannel.addEventListener('message', refresh);
  else window.addEventListener('storage', handleStorage);
  return () => {
    sessionChannel?.removeEventListener('message', refresh);
    window.removeEventListener('storage', handleStorage);
  };
}
