// Client-side profanity detection for the +18 / under-review confirmation flow.
const PROFANITY = [
  'puta', 'puto', 'putas', 'putos', 'mierda', 'cabrón', 'cabron', 'cabrona',
  'marica', 'marico', 'pendejo', 'pendeja', 'idiota', 'imbécil', 'imbecil',
  'estúpido', 'estupido', 'estúpida', 'estupida', 'chingar', 'chingada',
  'joder', 'maldito', 'maldita', 'concha', 'verga', 'culero', 'culera',
  'coño', 'cono', 'picha', 'pito', 'culo', 'bastardo', 'bastarda',
  'hijo de puta', 'hija de puta', 'fuck', 'shit', 'bitch', 'asshole',
];

export const ADULT_WARNING =
  '¿Estás seguro que quieres subir esto? Tu cuenta se pondrá automáticamente a +18 y estarás bajo vigilancia.';

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findProfanity(text: string): string | null {
  const clean = normalize(text);
  if (!clean) return null;
  const words = clean.split(' ');
  for (const term of PROFANITY) {
    const needle = normalize(term);
    if (needle.includes(' ')) {
      if (clean.includes(needle)) return term;
    } else if (words.includes(needle)) {
      return term;
    }
  }
  return null;
}
