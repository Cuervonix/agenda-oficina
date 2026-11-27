import { DIAS_SEMANA_CORTO, MESES, iso, semanasDelMes } from '../lib/calendario.js'
import { fechaLarga } from '../lib/fechas.js'
import { COLORES } from '../lib/tipos.js'

// Vista del año entero: 12 meses chiquitos con puntitos de colores.
export default function AnioGrilla({ anio, hoy, porDia, onElegirDia }) {
  return (
    <div className="anio">
      {MESES.map((nombre, i) => {
        const mes = i + 1
        const semanas = semanasDelMes(anio, mes)
        return (
          <section key={nombre} className="mini-mes">
            <h3>
              <button type="button" className="mini-mes-titulo" onClick={() => onElegirDia(iso(anio, mes, 1))}>
                {nombre}
              </button>
            </h3>
            <div className="mini-grilla" aria-hidden="true">
              {DIAS_SEMANA_CORTO.map((d, k) => (
                <span key={k} className="mini-cabecera">
                  {d}
                </span>
              ))}
            </div>
            {semanas.map((semana) => (
              <div className="mini-grilla" key={semana[0]}>
                {semana.map((f) => {
                  if (Number(f.slice(5, 7)) !== mes) return <span key={f} />
                  const items = porDia.get(f) ?? []
                  const tipos = [...new Set(items.map((it) => it.tipo))].slice(0, 3)
                  return (
                    <button
                      type="button"
                      key={f}
                      className={f === hoy ? 'mini-dia es-hoy' : 'mini-dia'}
                      onClick={() => onElegirDia(f)}
                      aria-label={`${fechaLarga(f)}: ${items.length === 0 ? 'nada cargado' : `${items.length} cosas`}`}
                    >
                      <span>{Number(f.slice(8))}</span>
                      <span className="mini-puntos">
                        {tipos.map((t) => (
                          <span key={t} className="punto-mini" style={{ '--c': COLORES[t] }} />
                        ))}
                      </span>
                    </button>
                  )
                })}
              </div>
            ))}
          </section>
        )
      })}
    </div>
  )
}
