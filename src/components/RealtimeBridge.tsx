import { useEffect } from 'react';
import { hasSupabase, requireSupabase } from '@/lib/supabase';
import { emitRefresh } from '@/hooks/useAppData';

export function RealtimeBridge() {
  useEffect(() => {
    if (!hasSupabase()) return;
    const sb = requireSupabase();

    let t: number | null = null;
    const schedule = () => {
      if (t) window.clearTimeout(t);
      t = window.setTimeout(() => { t = null; emitRefresh(); }, 400);
    };

    const ch = sb
      .channel('vibe-live-feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, schedule)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, schedule)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'likes' }, schedule)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reposts' }, schedule)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookmarks' }, schedule)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'follows' }, schedule)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, schedule)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, schedule)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, schedule)
      .subscribe();

    return () => {
      if (t) window.clearTimeout(t);
      try { sb.removeChannel(ch); } catch { /* noop */ }
    };
  }, []);

  return null;
}
