import { useState, type CSSProperties, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';

export function SearchBar({
  value,
  onChange,
  placeholder = 'Buscar usuarios, posts o hashtags',
  onSubmit,
  style,
}: {
  value?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  onSubmit?: (q: string) => void;
  style?: CSSProperties;
}) {
  const navigate = useNavigate();
  const [inner, setInner] = useState('');
  const q = value ?? inner;
  const setQuery = (v: string) => { if (onChange) onChange(v); else setInner(v); };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = q.trim();
    if (onSubmit) { onSubmit(clean); return; }
    navigate(clean ? `/explore?q=${encodeURIComponent(clean)}` : '/explore');
  };

  return (
    <form role="search" onSubmit={submit} style={{ position: 'relative', ...style }}>
      <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)', pointerEvents: 'none' }} />
      <input
        className="vibe-input vibe-input-icon"
        placeholder={placeholder}
        value={q}
        onChange={(e) => setQuery(e.target.value)}
        style={{ paddingRight: q ? 36 : undefined }}
      />
      {q && (
        <button
          type="button"
          aria-label="Limpiar búsqueda"
          onClick={() => { setQuery(''); onSubmit?.(''); }}
          style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-faint)', cursor: 'pointer', padding: 4, display: 'grid', placeItems: 'center', minWidth: 28, minHeight: 28 }}
        >
          <X size={14} />
        </button>
      )}
    </form>
  );
}
