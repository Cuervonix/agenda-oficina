import { forwardRef } from 'react'
import { fechaLarga, horaCorta } from '../lib/fechas.js'
import { linkSeguro, pesos } from '../lib/plata.js'
import { COLORES, NOMBRES } from '../lib/tipos.js'
import FilaRecordatorio from './FilaRecordatorio.jsx'
import FilaTarea from './FilaTarea.jsx'

// Lo que hay cargado en un día, con la opción de agregar algo nuevo.
const DetalleDia = forwardRef(function DetalleDia(
  { fecha, hoy, items, categorias, onAgregar, onAbrir, onAbrirVencimiento, onAbrirRecordatorio, onTildar, onTildarRecordatorio, onPagar },
  ref,
) {
  const titulo = fechaLarga(fecha)
  return (
    <section className="detalle-dia" ref={ref} tabIndex={-1} aria-label={`Detalle del ${titulo}`}>
      <div className="detalle-cabecera">
        <h2>
          {titulo.charAt(0).toUpperCase() + titulo.slice(1)}
          {fecha === hoy && <span className="etiqueta-hoy">Hoy</span>}
        </h2>
        <button type="button" className="boton boton-chico" onClick={onAgregar}>
          Agregar
        </button>
      </div>

      {items.length === 0 ? (
        <p className="texto-suave detalle-vacio">No hay nada cargado este día.</p>
      ) : (
        <ul className="lista">
          {items.map((it) => {
            if (it.origen === 'vencimiento') {
              const v = it.dato
              const link = linkSeguro(v.link_pago)
              const ruta = categorias?.rutaDe(v.categoria_id) || v.categorias?.nombre
              return (
                <li key={it.clave} className={v.estado === 'pagado' ? 'detalle-venc pagado' : 'detalle-venc'}>
                  <span className="marca" style={{ '--c': COLORES.vencimiento }} aria-hidden="true" />
                  <button type="button" className="detalle-venc-info" onClick={() => onAbrirVencimiento(v)}>
                    <span className="fila-titulo">{v.nombre}</span>
                    <span className="fila-meta">
                      Vencimiento
                      {ruta && (
                        <>
                          {' / '}
                          {categorias?.porId.has(v.categoria_id) && (
                            <span className="punto-cat" style={{ '--c': categorias.colorDe(v.categoria_id) }} aria-hidden="true" />
                          )}
                          {ruta}
                        </>
                      )}
                      {[v.monto != null ? pesos(v.monto) : null, v.estado === 'pagado' ? 'Pagado' : 'Pendiente']
                        .filter(Boolean)
                        .map((t) => ` / ${t}`)
                        .join('')}
                    </span>
                  </button>
                  {v.estado === 'pendiente' && (
                    <span className="detalle-venc-acciones">
                      {link && (
                        <a className="boton boton-secundario boton-chico" href={link} target="_blank" rel="noopener noreferrer">
                          Ir a pagar
                        </a>
                      )}
                      <button type="button" className="boton boton-chico" onClick={() => onPagar(v)}>
                        Marcar pagado
                      </button>
                    </span>
                  )}
                </li>
              )
            }
            if (it.origen === 'recordatorio') {
              return (
                <FilaRecordatorio
                  key={it.clave}
                  recordatorio={it.dato}
                  hoy={hoy}
                  mostrarFecha={false}
                  etiqueta={NOMBRES.recordatorio_mail}
                  onTildar={onTildarRecordatorio}
                  onAbrir={onAbrirRecordatorio}
                />
              )
            }
            if (it.tipo === 'tarea' || it.tipo === 'recordatorio') {
              return <FilaTarea key={it.clave} tarea={it.dato} onTildar={onTildar} onAbrir={onAbrir} />
            }
            return (
              <li key={it.clave}>
                <button type="button" className="fila-cita" onClick={() => onAbrir(it.dato)} style={{ '--c': COLORES[it.tipo] }}>
                  <span className="fila-cita-hora">{it.hora ? `${horaCorta(it.hora)} hs` : NOMBRES[it.tipo]}</span>
                  <span className="fila-cita-info">
                    <span className="fila-titulo">{it.titulo}</span>
                    <span className="fila-meta">
                      {[it.hora ? NOMBRES[it.tipo] : null, it.dato.descripcion].filter(Boolean).join(' / ')}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
})

export default DetalleDia
