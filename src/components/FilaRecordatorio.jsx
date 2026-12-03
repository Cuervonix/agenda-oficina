import { diasEntre, fechaCorta, fechaRelativa, horaCorta } from '../lib/fechas.js'
import { textoAvisos, textoCuando, textoRepeticion } from '../lib/recordatorios.js'

// Renglón de un recordatorio, con tilde verde para marcarlo como hecho.
// mostrarFecha: en las listas largas se muestra el día; en la de un solo día, no.
// etiqueta: texto opcional al principio (por ejemplo "Recordatorio" en el Calendario).
export default function FilaRecordatorio({ recordatorio: r, hoy, onTildar, onAbrir, mostrarFecha = true, etiqueta = null }) {
  const hecho = r.estado === 'hecho'
  const faltan = diasEntre(hoy, r.fecha)
  const meta = [
    etiqueta,
    mostrarFecha && !hecho ? fechaRelativa(r.fecha, hoy) : null,
    r.hora ? `${horaCorta(r.hora)} hs` : null,
    textoRepeticion(r.repeticion),
    hecho ? null : textoAvisos(r.dias_aviso),
    hecho && r.hecho_en ? `Hecho el ${fechaCorta(r.hecho_en.slice(0, 10))}` : null,
  ].filter(Boolean)

  return (
    <li className={`fila-tarea fila-recordatorio${hecho ? ' hecha' : ''}${!hecho && faltan < 0 ? ' atrasado' : ''}`}>
      <label className="tilde" style={{ '--c': 'var(--verde)' }}>
        <input type="checkbox" checked={hecho} onChange={() => onTildar(r)} />
        <span className="tilde-caja" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
        <span className="visualmente-oculto">
          {hecho ? 'Volver a pendiente' : 'Marcar como hecho'}: {r.titulo}
        </span>
      </label>
      <button type="button" className="fila-tarea-texto" onClick={() => onAbrir(r)}>
        <span className="fila-titulo">{r.titulo}</span>
        {meta.length > 0 && <span className="fila-meta">{meta.join(' / ')}</span>}
        {!hecho && faltan !== 0 && (mostrarFecha ? faltan < 0 : true) && (
          <span className={faltan < 0 ? 'record-cuando atrasado' : 'record-cuando'}>{textoCuando(r.fecha, hoy)}</span>
        )}
      </button>
    </li>
  )
}
