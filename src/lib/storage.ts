import { requireSupabase, hasSupabase } from './supabase';

const MAX_MEDIA_BYTES = 10 * 1024 * 1024;
const ALLOWED_MEDIA_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
]);

function extFromName(name: string) {
  const p = name.split('.');
  return p.length > 1 ? p.pop()!.toLowerCase() : 'bin';
}

function normalizeMimeType(file: File): string {
  return (file.type || '').toLowerCase().split(';', 1)[0].trim();
}

export function validateMediaFile(file: File): void {
  if (file.size > MAX_MEDIA_BYTES) {
    throw new Error('El archivo supera el límite de 10 MB.');
  }
  const type = normalizeMimeType(file);
  if (!ALLOWED_MEDIA_TYPES.has(type)) {
    throw new Error('Formato no permitido. Usa imagen (JPG, PNG, WEBP o GIF) o video (MP4 o WEBM).');
  }
}

export async function uploadMedia(file: File, userId: string, folder: 'avatars' | 'covers' | 'posts' | 'messages'): Promise<string> {
  if (!hasSupabase()) {
    // local fallback as data URL handled by caller
    throw new Error('Supabase no configurado');
  }
  validateMediaFile(file);
  const supabase = requireSupabase();
  const path = `${userId}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extFromName(file.name)}`;
  const { error } = await supabase.storage.from('vibe-media').upload(path, file, {
    upsert: false,
    cacheControl: '3600',
    contentType: normalizeMimeType(file),
  });
  if (error) throw error;
  const { data } = supabase.storage.from('vibe-media').getPublicUrl(path);
  return data.publicUrl;
}
