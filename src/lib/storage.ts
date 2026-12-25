import { requireSupabase, hasSupabase } from './supabase';

function extFromName(name: string) {
  const p = name.split('.');
  return p.length > 1 ? p.pop()!.toLowerCase() : 'bin';
}

export async function uploadMedia(file: File, userId: string, folder: 'avatars' | 'covers' | 'posts' | 'messages'): Promise<string> {
  if (!hasSupabase()) {
    // local fallback as data URL handled by caller
    throw new Error('Supabase no configurado');
  }
  const supabase = requireSupabase();
  const path = `${userId}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extFromName(file.name)}`;
  const { error } = await supabase.storage.from('vibe-media').upload(path, file, { upsert: false, cacheControl: '3600' });
  if (error) throw error;
  const { data } = supabase.storage.from('vibe-media').getPublicUrl(path);
  return data.publicUrl;
}
