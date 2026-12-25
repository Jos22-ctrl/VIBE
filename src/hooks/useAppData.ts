import { useEffect, useState } from 'react';
import { getDb } from '@/lib/db';

export function useAppData() {
  return getDb();
}

export function emitRefresh() {
  window.dispatchEvent(new CustomEvent('vibe:refresh'));
}

export function useRefresh() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const h = () => setN((x) => x + 1);
    window.addEventListener('vibe:refresh', h);
    window.addEventListener('vibe:messages-updated', h);
    window.addEventListener('storage', h);
    return () => {
      window.removeEventListener('vibe:refresh', h);
      window.removeEventListener('vibe:messages-updated', h);
      window.removeEventListener('storage', h);
    };
  }, []);
  return n;
}
