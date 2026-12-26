export function VMonogram({ size = 20, color = 'currentColor', bg = 'none' }: { size?: number; color?: string; bg?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {bg !== 'none' && <rect x="1" y="1" width="22" height="22" rx="7" fill={bg} />}
      <path d="M7 6.5L12 17.5L17 6.5" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function GuatemalaFlag({ width = 20, height = 14 }: { width?: number; height?: number }) {
  return (
    <svg width={width} height={height} viewBox="0 0 30 18" aria-label="Bandera de Guatemala" role="img" style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: 2, boxShadow: '0 0 0 1px rgba(255,255,255,0.15)' }}>
      <rect width="30" height="18" fill="#fff"/>
      <rect x="0" y="0" width="10" height="18" fill="#7EC8E3"/>
      <rect x="20" y="0" width="10" height="18" fill="#7EC8E3"/>
      {/* simple quetzal emblem */}
      <circle cx="15" cy="9" r="2.3" fill="none" stroke="#7A9A5A" strokeWidth="0.6"/>
      <path d="M15 6.8 C15.8 7.6 16.4 8.6 16.2 9.8 C16 11 15.4 11.6 15 12.2 C14.6 11.6 14 11 13.8 9.8 C13.6 8.6 14.2 7.6 15 6.8Z" fill="#6FA35A"/>
      <path d="M13.2 10.8 L15 9.6 L16.8 10.8" stroke="#8B6A3D" strokeWidth="0.5" fill="none"/>
    </svg>
  );
}

export function HeartIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-label="corazón" role="img" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
      <path d="M12 20.5L10.55 19.18C5.4 14.5 2 11.42 2 7.65C2 4.57 4.42 2.15 7.5 2.15C9.24 2.15 10.91 2.96 12 4.24C13.09 2.96 14.76 2.15 16.5 2.15C19.58 2.15 22 4.57 22 7.65C22 11.42 18.6 14.5 13.45 19.19L12 20.5Z" fill="#6EC1FF"/>
    </svg>
  );
}

export function MadeInGuatemala({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div className={className} style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.6, flexWrap: 'wrap', ...style }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <span>Hecho con</span>
        <HeartIcon size={14} />
        <span>en Guatemala</span>
        <GuatemalaFlag width={20} height={14} />
      </span>
      <span style={{ color: 'var(--text-faint)' }}>·</span>
      <span>X21 Group</span>
    </div>
  );
}
