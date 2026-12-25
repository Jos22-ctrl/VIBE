import { getDb } from '@/lib/db';
import { hasSupabase } from '@/lib/supabase';

/**
 * Data mode.
 * - 'local'  : current demo mode (localStorage). Works now.
 * - 'supabase': real backend. Enabled automatically when env vars are present.
 *
 * The UI currently reads from the local DB cache via getDb() for synchronous rendering.
 * As we migrate screens, services should write to Supabase when hasSupabase() is true
 * and also refresh the local cache (or we move to async hooks).
 */
export function dataMode(): 'local' | 'supabase' {
  return hasSupabase() ? 'supabase' : 'local';
}

export function isSupabaseMode() {
  return dataMode() === 'supabase';
}

// Re-export for convenience
export { getDb };
