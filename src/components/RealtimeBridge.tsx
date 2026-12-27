import { useEffect } from 'react';
import { hasSupabase, requireSupabase } from '@/lib/supabase';
import { emitRefresh } from '@/hooks/useAppData';

export function RealtimeBridge() {
  useEffect(() => {
    if (!hasSupabase()) return;
    const sb = requireSupabase();

    const ch = sb
      .channel('vibe-live-feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => emitRefresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, () => emitRefresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'likes' }, () => emitRefresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reposts' }, () => emitRefresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookmarks' }, () => emitRefresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'follows' }, () => emitRefresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => emitRefresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => emitRefresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, () => emitRefresh())
      .subscribe();

    const onFocus = () => emitRefresh();
    const onVis = () => { if (document.visibilityState === 'visible') emitRefresh(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);

    // lightweight fallback polling in case realtime is not enabled on a table
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') emitRefresh(); }, 15000);

    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
      window.clearInterval(t);
      try { sb.removeChannel(ch); } catch { /* noop */ }
    };
  }, []);

  return null;
}
