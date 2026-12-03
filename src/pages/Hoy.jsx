import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../lib/auth.jsx'
import {
  deshacerPago,
  eventosDeHoy,
  marcarHecho,
  marcarPagado,
  mensajeDeError,
  recordatoriosPendientesHasta,
  vencimientosPendientesHasta,
} from '../lib/datos.js'
import { tildarRecordatorio } from '../lib/acciones.js'
import { seMuestraHoy } from '../lib/recordatorios.js'
import { diasEntre, fechaCorta, fechaRelativa, horaActual, horaCorta, hoyISO, sumarDias } from '../lib/fechas.js'
import { linkSeguro, pesos } from '../lib/plata.js'
import { COLOR_RECORDATORIO, COLOR_VENCIMIENTO, TIPOS } from '../lib/tipos.js'
import { usarRecarga } from '../lib/usarRecarga.js'
import Almanaque from '../components/Almanaque.jsx'
import Aviso from '../components/Aviso.jsx'
import FilaRecordatorio from '../components/FilaRecordatorio.jsx'
import FilaTarea from '../components/FilaTarea.jsx'
import FormRecordatorio from '../components/FormRecordatorio.jsx'
import FormEvento from '../components/FormEvento.jsx'
import Modal from '../components/Modal.jsx'
import FormVencimiento from '../components/FormVencimiento.jsx'

const DIAS_PROXIMOS = 7

function saludo() {
  const h = horaActual()
  if (h < 13) return 'Buen día'
  if (h < 20) return 'Buenas tardes'
  return 'Buenas noches'
}

function plural(n, uno, varios) {
  return `${n} ${n === 1 ? uno : varios}`
}

function IconoMas() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

function Bloque({ titulo, color, cantidad, children }) {
  return (
    <section className="bloque">
      <h2 className="bloque-titulo">
        <span className="marca" style={{ '--c': color }} aria-hidden="true" />
        {titulo}
        {cantidad > 0 && <span className="contador">{cantidad}</span>}
      </h2>
      {children}
    </section>
  )
}

function Vacio({ texto, accion }) {
  return (
    <div className="vacio">
      <p>{texto}</p>
      {accion}
    </div>
  )
}

export default function Hoy() {
  const { miembro } = useAuth()
  const [hoy, setHoy] = useState(hoyISO())
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [editando, setEditando] = useState(null)
  const [editandoVenc, setEditandoVenc] = useState(null)
  const [editandoRec, setEditandoRec] = useState(null)
  const [aviso, setAviso] = useState(null)
  const cerrarAviso = useCallback(() => setAviso(null), [])

  const cargar = useCallback(async () => {
    const h = hoyISO()
    setHoy(h)
    try {
      const [ev, vencimientos, recordatorios] = await Promise.all([
        eventosDeHoy(h),
        vencimientosPendientesHasta(sumarDias(h, DIAS_PROXIMOS)),
        recordatoriosPendientesHasta(sumarDias(h, 60)),
      ])
      setDatos({ ...ev, vencimientos, recordatorios: recordatorios.filter((r) => seMuestraHoy(r, h)) })
      setError('')
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])
  usarRecarga(cargar)

  async function tildar(ev) {
    const nuevo = !ev.hecho
    const cambiar = (lista) => lista.map((x) => (x.id === ev.id ? { ...x, hecho: nuevo } : x))
    setDatos((d) => ({ ...d, delDia: cambiar(d.delDia), atrasadas: cambiar(d.atrasadas) }))
    try {
      await marcarHecho(ev.id, nuevo)
    } catch (e) {
      setAviso({ texto: mensajeDeError(e) })
      cargar()
    }
  }

  async function pagar(v) {
    try {
      const siguiente = await marcarPagado(v.id)
      setAviso({
        texto: siguiente ? `"${v.nombre}" quedó pagado y se agendó el próximo.` : `"${v.nombre}" quedó pagado.`,
        accion: {
          nombre: 'Deshacer',
          hacer: async () => {
            try {
              await deshacerPago(v.id)
            } catch (e) {
              setAviso({ texto: mensajeDeError(e) })
            }
            cargar()
          },
        },
      })
      cargar()
    } catch (e) {
      setAviso({ texto: mensajeDeError(e) })
    }
  }

  function alTerminarForm(texto) {
    setEditando(null)
    setEditandoRec(null)
    setAviso({ texto })
    cargar()
  }

  const delDia = datos?.delDia ?? []
  const citas = delDia.filter((e) => e.tipo === 'cita' || e.tipo === 'visita')
  const tareas = delDia.filter((e) => e.tipo === 'tarea' || e.tipo === 'recordatorio')
  const notas = delDia.filter((e) => e.tipo === 'nota')
  const atrasadas = datos?.atrasadas ?? []
  const vencimientos = datos?.vencimientos ?? []
  const recordatorios = datos?.recordatorios ?? []
  const recordatoriosParaHoy = recordatorios.filter((r) => r.fecha <= hoy).length

  const tareasPendientes = tareas.filter((t) => !t.hecho).length + atrasadas.filter((t) => !t.hecho).length
  const partesResumen = []
  if (citas.length) partesResumen.push(plural(citas.length, 'cita', 'citas'))
  if (recordatoriosParaHoy) partesResumen.push(plural(recordatoriosParaHoy, 'recordatorio', 'recordatorios'))
  if (tareasPendientes) partesResumen.push(plural(tareasPendientes, 'tarea pendiente', 'tareas pendientes'))
  if (vencimientos.length) partesResumen.push(plural(vencimientos.length, 'vencimiento cerca', 'vencimientos cerca'))
  const resumen = partesResumen.length
    ? `Tenés ${partesResumen.slice(0, -1).join(', ')}${partesResumen.length > 1 ? ' y ' : ''}${partesResumen.at(-1)}.`
    : 'No hay nada cargado para hoy.'

  const primerNombre = miembro?.nombre?.split(' ')[0] ?? ''

  return (
    <div className="pagina hoy">
      <header className="hoy-cabecera">
        <Almanaque fecha={hoy} />
        <div className="hoy-cabecera-texto">
          <h1 className="pagina-titulo">
            {saludo()}
            {primerNombre && `, ${primerNombre}`}
          </h1>
          <p className="hoy-resumen">{datos ? resumen : 'Cargando…'}</p>
          <button type="button" className="boton" onClick={() => setEditando({ tipo: 'tarea', fecha: hoy })}>
            <IconoMas />
            Agregar
          </button>
        </div>
      </header>

      {error && (
        <div className="aviso-error" role="alert">
          {error}{' '}
          <button type="button" className="boton-texto" onClick={cargar}>
            Reintentar
          </button>
        </div>
      )}

      {datos && (
        <div className="hoy-grilla">
          <Bloque titulo="Vencimientos" color={COLOR_VENCIMIENTO} cantidad={vencimientos.length}>
            {vencimientos.length === 0 ? (
              <Vacio texto={`No hay vencimientos pendientes en los próximos ${DIAS_PROXIMOS} días.`} />
            ) : (
              <ul className="lista">
                {vencimientos.map((v) => {
                  const dias = diasEntre(hoy, v.fecha)
                  const link = linkSeguro(v.link_pago)
                  const urgencia = dias < 0 ? 'vencido' : dias === 0 ? 'hoy' : 'proximo'
                  return (
                    <li key={v.id} className={`fila-venc ${urgencia}`}>
                      <div className="fila-venc-fecha">
                        {dias < 0 ? (
                          <>
                            <strong>Vencido</strong>
                            <span>{fechaCorta(v.fecha)}</span>
                          </>
                        ) : (
                          <strong>{fechaRelativa(v.fecha, hoy)}</strong>
                        )}
                      </div>
                      <button type="button" className="fila-venc-info" onClick={() => setEditandoVenc(v)}>
                        <span className="fila-titulo">{v.nombre}</span>
                        <span className="fila-meta">
                          {[v.categorias?.nombre, v.monto != null ? pesos(v.monto) : null].filter(Boolean).join(' / ')}
                        </span>
                      </button>
                      <div className="fila-venc-acciones">
                        {link && (
                          <a className="boton boton-secundario boton-chico" href={link} target="_blank" rel="noopener noreferrer">
                            Ir a pagar
                          </a>
                        )}
                        <button type="button" className="boton boton-chico" onClick={() => pagar(v)}>
                          Marcar pagado
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Bloque>

          <Bloque titulo="Recordatorios" color={COLOR_RECORDATORIO} cantidad={recordatorios.length}>
            {recordatorios.length === 0 ? (
              <Vacio
                texto="No hay recordatorios para hoy."
                accion={
                  <button type="button" className="boton-texto" onClick={() => setEditandoRec({ fecha: hoy })}>
                    Agregar un recordatorio
                  </button>
                }
              />
            ) : (
              <ul className="lista">
                {recordatorios.map((r) => (
                  <FilaRecordatorio
                    key={r.id}
                    recordatorio={r}
                    hoy={hoy}
                    mostrarFecha={false}
                    onTildar={(x) => tildarRecordatorio(x, { recargar: cargar, avisar: setAviso })}
                    onAbrir={setEditandoRec}
                  />
                ))}
              </ul>
            )}
          </Bloque>

          <Bloque titulo="Citas y visitas de hoy" color={TIPOS.cita.color} cantidad={citas.length}>
            {citas.length === 0 ? (
              <Vacio
                texto="No hay citas para hoy."
                accion={
                  <button type="button" className="boton-texto" onClick={() => setEditando({ tipo: 'cita', fecha: hoy })}>
                    Agregar una cita
                  </button>
                }
              />
            ) : (
              <ul className="lista">
                {citas.map((c) => (
                  <li key={c.id}>
                    <button type="button" className="fila-cita" onClick={() => setEditando(c)} style={{ '--c': TIPOS[c.tipo].color }}>
                      <span className="fila-cita-hora">{c.hora ? `${horaCorta(c.hora)} hs` : 'Sin hora'}</span>
                      <span className="fila-cita-info">
                        <span className="fila-titulo">{c.titulo}</span>
                        {(c.tipo === 'visita' || c.descripcion) && (
                          <span className="fila-meta">
                            {[c.tipo === 'visita' ? 'Visita de cliente' : null, c.descripcion].filter(Boolean).join(' / ')}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Bloque>

          <Bloque titulo="Tareas y anotaciones" color={TIPOS.tarea.color} cantidad={tareasPendientes}>
            {tareas.length === 0 && atrasadas.length === 0 ? (
              <Vacio
                texto="No hay tareas para hoy."
                accion={
                  <button type="button" className="boton-texto" onClick={() => setEditando({ tipo: 'tarea', fecha: hoy })}>
                    Agregar una tarea
                  </button>
                }
              />
            ) : (
              <>
                <ul className="lista">
                  {tareas.map((t) => (
                    <FilaTarea key={t.id} tarea={t} onTildar={tildar} onAbrir={setEditando} />
                  ))}
                </ul>
                {atrasadas.length > 0 && (
                  <>
                    <h3 className="sub-titulo">Quedaron pendientes de días anteriores</h3>
                    <ul className="lista">
                      {atrasadas.map((t) => (
                        <FilaTarea key={t.id} tarea={t} onTildar={tildar} onAbrir={setEditando} fecha={fechaRelativa(t.fecha, hoy)} />
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}
          </Bloque>

          {notas.length > 0 && (
            <Bloque titulo="Notas de hoy" color={TIPOS.nota.color} cantidad={0}>
              <ul className="lista">
                {notas.map((n) => (
                  <li key={n.id}>
                    <button type="button" className="fila-nota" onClick={() => setEditando(n)}>
                      <span className="fila-titulo">{n.titulo}</span>
                      {n.descripcion && <span className="fila-meta">{n.descripcion}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </Bloque>
          )}
        </div>
      )}

      <Modal abierto={Boolean(editando)} titulo={editando?.id ? 'Editar' : 'Agregar'} onCerrar={() => setEditando(null)}>
        {editando && <FormEvento inicial={editando} onListo={alTerminarForm} onCancelar={() => setEditando(null)} />}
      </Modal>

      <Modal abierto={Boolean(editandoVenc)} titulo="Editar vencimiento" onCerrar={() => setEditandoVenc(null)}>
        {editandoVenc && (
          <FormVencimiento
            inicial={editandoVenc}
            onListo={(texto) => {
              setEditandoVenc(null)
              alTerminarForm(texto)
            }}
            onCancelar={() => setEditandoVenc(null)}
          />
        )}
      </Modal>

      <Modal
        abierto={Boolean(editandoRec)}
        titulo={editandoRec?.id ? 'Editar recordatorio' : 'Nuevo recordatorio'}
        onCerrar={() => setEditandoRec(null)}
      >
        {editandoRec && (
          <FormRecordatorio inicial={editandoRec} onListo={alTerminarForm} onCancelar={() => setEditandoRec(null)} />
        )}
      </Modal>

      <Aviso aviso={aviso} onCerrar={cerrarAviso} />
    </div>
  )
}
