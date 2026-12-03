// Íconos de línea simples, dibujados a mano para el menú.
const base = {
  width: 26,
  height: 26,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
}

export function IconoHoy() {
  return (
    <svg {...base}>
      <rect x="4" y="5" width="16" height="15" rx="1.5" />
      <path d="M8 3v4M16 3v4M4 10h16" />
      <path d="M10 15.5l1.6 1.6L15 13.5" />
    </svg>
  )
}

export function IconoCalendario() {
  return (
    <svg {...base}>
      <rect x="3.5" y="5" width="17" height="15" rx="1.5" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
      <path d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" strokeWidth="2.4" />
    </svg>
  )
}

export function IconoVencimientos() {
  return (
    <svg {...base}>
      <path d="M6 3.5h12v17l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3z" />
      <path d="M9 8.5h6M9 12h6M9 15.5h3.5" />
    </svg>
  )
}

export function IconoCaja() {
  return (
    <svg {...base}>
      <rect x="3" y="7" width="18" height="12" rx="1.5" />
      <path d="M3 11h18" />
      <path d="M7 4.5h10" />
      <circle cx="16.5" cy="15" r="1.2" />
    </svg>
  )
}

export function IconoSalir() {
  return (
    <svg {...base} width={22} height={22}>
      <path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14" />
      <path d="M10 8l-4 4 4 4M6 12h9" />
    </svg>
  )
}

export function IconoAjustes() {
  return (
    <svg {...base} width={22} height={22}>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </svg>
  )
}

export function IconoRecordatorios() {
  return (
    <svg {...base}>
      <path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.8H5z" />
      <path d="M10.2 20.5a2 2 0 0 0 3.6 0" />
      <path d="M12 3.5v2" />
    </svg>
  )
}
