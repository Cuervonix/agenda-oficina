import { DIAS_SEMANA, DIAS_SEMANA_CORTO, partes, semanasDelMes } from '../lib/calendario.js'
import { fechaLarga, horaCorta } from '../lib/fechas.js'
import { COLORES } from '../lib/tipos.js'

const MAX_VISIBLES = 3

// Vista de un mes: grilla de 7 columnas (lunes a domingo).
export default function MesGrilla({ fecha, hoy, porDia, onElegir }) {
  const { anio, mes } = partes(fecha)
  const semanas = semanasDelMes(anio, mes)

  return (
    <div className="mes">
      <div className="mes-cabecera" aria-hidden="true">
        {DIAS_SEMANA.map((d, i) => (
          <span key={d}>
            <span className="solo-compu">{d}</span>
            <span className="solo-celu">{DIAS_SEMANA_CORTO[i]}</span>
          </span>
        ))}
      </div>
      {semanas.map((semana) => (
        <div className="mes-semana" key={semana[0]}>
          {semana.map((f) => {
            const items = porDia.get(f) ?? []
            const clases = ['mes-dia']
            if (partes(f).mes !== mes) clases.push('fuera')
            if (f === hoy) clases.push('es-hoy')
            if (f === fecha) clases.push('elegido')
            const etiqueta = `${fechaLarga(f)}${f === hoy ? ' (hoy)' : ''}: ${
              items.length === 0 ? 'nada cargado' : items.length === 1 ? '1 cosa' : `${items.length} cosas`
            }`
            return (
              <button type="button" key={f} className={clases.join(' ')} onClick={() => onElegir(f)} aria-label={etiqueta} aria-pressed={f === fecha}>
                <span className="mes-num">{Number(f.slice(8))}</span>
                <span className="mes-items solo-compu" aria-hidden="true">
                  {items.slice(0, MAX_VISIBLES).map((it) => (
                    <span key={it.clave} className={it.listo ? 'chip listo' : 'chip'} style={{ '--c': COLORES[it.tipo] }}>
                      {it.hora ? `${horaCorta(it.hora)} ` : ''}
                      {it.titulo}
                    </span>
                  ))}
                  {items.length > MAX_VISIBLES && <span className="chip-mas">y {items.length - MAX_VISIBLES} más</span>}
                </span>
                <span className="mes-puntos solo-celu" aria-hidden="true">
                  {items.slice(0, 4).map((it) => (
                    <span key={it.clave} className="punto-mini" style={{ '--c': COLORES[it.tipo] }} />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
