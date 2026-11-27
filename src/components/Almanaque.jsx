import { partesDeFecha } from '../lib/fechas.js'

// La hoja de almanaque de escritorio: el elemento distintivo de la app.
export default function Almanaque({ fecha, grande = false }) {
  const p = partesDeFecha(fecha)
  return (
    <div className={grande ? 'almanaque almanaque-grande' : 'almanaque'} aria-label={`${p.diaSemana} ${p.dia} de ${p.mes} de ${p.anio}`}>
      <div className="almanaque-lomo" aria-hidden="true">
        <span />
        <span />
      </div>
      <div className="almanaque-hoja" aria-hidden="true">
        <span className="almanaque-mes">
          {p.mes} {p.anio}
        </span>
        <span className="almanaque-dia">{p.dia}</span>
        <span className="almanaque-semana">{p.diaSemana}</span>
      </div>
    </div>
  )
}
