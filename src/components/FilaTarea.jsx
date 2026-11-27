import { horaCorta } from '../lib/fechas.js'
import { TIPOS } from '../lib/tipos.js'

// Renglón de una tarea o recordatorio, con casilla para tildar.
export default function FilaTarea({ tarea, onTildar, onAbrir, fecha }) {
  const t = TIPOS[tarea.tipo]
  return (
    <li className={tarea.hecho ? 'fila-tarea hecha' : 'fila-tarea'}>
      <label className="tilde" style={{ '--c': t.color }}>
        <input type="checkbox" checked={tarea.hecho} onChange={() => onTildar(tarea)} />
        <span className="tilde-caja" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
        <span className="visualmente-oculto">Marcar como hecha: {tarea.titulo}</span>
      </label>
      <button type="button" className="fila-tarea-texto" onClick={() => onAbrir(tarea)}>
        <span className="fila-titulo">{tarea.titulo}</span>
        <span className="fila-meta">
          {[tarea.tipo === 'recordatorio' ? 'Recordatorio' : null, tarea.hora ? `${horaCorta(tarea.hora)} hs` : null, fecha || null]
            .filter(Boolean)
            .join(' / ')}
        </span>
      </button>
    </li>
  )
}
