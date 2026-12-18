import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { agendaEntre, listarCategorias, mensajeDeError } from '../lib/datos.js'
import { armarArbol } from '../lib/categorias.js'
import { hoyISO } from '../lib/fechas.js'
import { MESES, moverAnio, moverMes, partes, semanasDelMes } from '../lib/calendario.js'
import { pagarConDeshacer, tildarRecordatorio, tildarTarea } from '../lib/acciones.js'
import { COLORES, NOMBRES, ORDEN_LEYENDA } from '../lib/tipos.js'
import { usarRecarga } from '../lib/usarRecarga.js'
import AnioGrilla from '../components/AnioGrilla.jsx'
import Aviso from '../components/Aviso.jsx'
import Buscador from '../components/Buscador.jsx'
import DetalleDia from '../components/DetalleDia.jsx'
import FormEvento from '../components/FormEvento.jsx'
import FormRecordatorio from '../components/FormRecordatorio.jsx'
import MesGrilla from '../components/MesGrilla.jsx'
import Modal from '../components/Modal.jsx'
import FormVencimiento from '../components/FormVencimiento.jsx'

const FECHA_VALIDA = /^\d{4}-\d{2}-\d{2}$/

function Flecha({ izquierda }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={izquierda ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

// Agrupa citas, tareas, vencimientos y recordatorios por día
function agruparPorDia(eventos, vencimientos, recordatorios) {
  const porDia = new Map()
  const sumar = (f, item) => {
    if (!porDia.has(f)) porDia.set(f, [])
    porDia.get(f).push(item)
  }
  for (const v of vencimientos) {
    sumar(v.fecha, { clave: `v${v.id}`, origen: 'vencimiento', tipo: 'vencimiento', titulo: v.nombre, listo: v.estado === 'pagado', dato: v })
  }
  for (const r of recordatorios ?? []) {
    sumar(r.fecha, { clave: `r${r.id}`, origen: 'recordatorio', tipo: 'recordatorio_mail', titulo: r.titulo, hora: r.hora, listo: r.estado === 'hecho', dato: r })
  }
  for (const e of eventos) {
    sumar(e.fecha, { clave: `e${e.id}`, origen: 'evento', tipo: e.tipo, titulo: e.titulo, hora: e.hora, listo: e.hecho, dato: e })
  }
  return porDia
}

export default function Calendario() {
  const [params, setParams] = useSearchParams()
  const hoy = hoyISO()
  const fecha = FECHA_VALIDA.test(params.get('fecha') || '') ? params.get('fecha') : hoy
  const vista = params.get('vista') === 'anio' ? 'anio' : 'mes'
  const { anio, mes } = partes(fecha)

  const [datos, setDatos] = useState({ eventos: [], vencimientos: [], recordatorios: [] })
  const [categorias, setCategorias] = useState([])
  const [error, setError] = useState('')
  const [editando, setEditando] = useState(null)
  const [editandoVenc, setEditandoVenc] = useState(null)
  const [editandoRec, setEditandoRec] = useState(null)
  const [aviso, setAviso] = useState(null)
  const cerrarAviso = useCallback(() => setAviso(null), [])
  const detalleRef = useRef(null)
  const pedido = useRef(0)

  // Rango de fechas que hay que pedir a la base
  let desde, hasta
  if (vista === 'mes') {
    const semanas = semanasDelMes(anio, mes)
    desde = semanas[0][0]
    hasta = semanas.at(-1)[6]
  } else {
    desde = `${anio}-01-01`
    hasta = `${anio}-12-31`
  }

  const cargar = useCallback(async () => {
    const n = ++pedido.current
    try {
      // Las categorías, para mostrar el color de cada vencimiento en el detalle del día
      const [r, cats] = await Promise.all([agendaEntre(desde, hasta), listarCategorias()])
      if (n === pedido.current) {
        setDatos(r)
        setCategorias(cats)
        setError('')
      }
    } catch (e) {
      if (n === pedido.current) setError(mensajeDeError(e))
    }
  }, [desde, hasta])

  useEffect(() => {
    cargar()
  }, [cargar])
  usarRecarga(cargar)

  const arbol = useMemo(() => armarArbol(categorias), [categorias])
  const porDia = useMemo(() => agruparPorDia(datos.eventos, datos.vencimientos, datos.recordatorios), [datos])

  function ir(cambios) {
    setParams(
      (actual) => {
        const nuevos = new URLSearchParams(actual)
        for (const [k, v] of Object.entries(cambios)) nuevos.set(k, v)
        return nuevos
      },
      { replace: true },
    )
  }

  function mostrarDetalle() {
    // En pantallas angostas el detalle queda abajo del calendario: lo acercamos
    if (window.matchMedia('(max-width: 1099px)').matches) {
      requestAnimationFrame(() => detalleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    }
  }

  function elegirDia(f) {
    ir({ fecha: f, vista: 'mes' })
    mostrarDetalle()
  }

  const acciones = { recargar: cargar, avisar: setAviso }

  return (
    <div className="pagina calendario">
      <h1 className="pagina-titulo">Calendario</h1>

      <Buscador onElegir={elegirDia} />

      <div className="cal-barra">
        <div className="cal-nav">
          <button
            type="button"
            className="boton-icono"
            onClick={() => ir({ fecha: vista === 'mes' ? moverMes(fecha, -1) : moverAnio(fecha, -1) })}
            aria-label={vista === 'mes' ? 'Mes anterior' : 'Año anterior'}
          >
            <Flecha izquierda />
          </button>
          <h2 className="cal-titulo" aria-live="polite">
            {vista === 'mes' ? `${MESES[mes - 1]} ${anio}` : anio}
          </h2>
          <button
            type="button"
            className="boton-icono"
            onClick={() => ir({ fecha: vista === 'mes' ? moverMes(fecha, 1) : moverAnio(fecha, 1) })}
            aria-label={vista === 'mes' ? 'Mes siguiente' : 'Año siguiente'}
          >
            <Flecha />
          </button>
        </div>
        <div className="cal-acciones">
          <button type="button" className="boton boton-secundario boton-chico" onClick={() => ir({ fecha: hoy })}>
            Ir a hoy
          </button>
          <div className="segmentado" role="group" aria-label="Cómo ver el calendario">
            <button type="button" aria-pressed={vista === 'mes'} onClick={() => ir({ vista: 'mes' })}>
              Mes
            </button>
            <button type="button" aria-pressed={vista === 'anio'} onClick={() => ir({ vista: 'anio' })}>
              Año
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="aviso-error" role="alert">
          {error}{' '}
          <button type="button" className="boton-texto" onClick={cargar}>
            Reintentar
          </button>
        </div>
      )}

      {vista === 'mes' ? (
        <div className="cal-cuerpo">
          <MesGrilla fecha={fecha} hoy={hoy} porDia={porDia} onElegir={elegirDia} />
          <DetalleDia
            ref={detalleRef}
            fecha={fecha}
            hoy={hoy}
            items={porDia.get(fecha) ?? []}
            categorias={arbol}
            onAgregar={() => setEditando({ tipo: 'cita', fecha })}
            onAbrir={setEditando}
            onAbrirVencimiento={setEditandoVenc}
            onAbrirRecordatorio={setEditandoRec}
            onTildarRecordatorio={(r) => tildarRecordatorio(r, acciones)}
            onTildar={(t) => tildarTarea(t, acciones)}
            onPagar={(v) => pagarConDeshacer(v, acciones)}
          />
        </div>
      ) : (
        <AnioGrilla anio={anio} hoy={hoy} porDia={porDia} onElegirDia={elegirDia} />
      )}

      <ul className="leyenda" aria-label="Qué significa cada color">
        {ORDEN_LEYENDA.map((t) => (
          <li key={t}>
            <span className="marca" style={{ '--c': COLORES[t] }} aria-hidden="true" />
            {NOMBRES[t]}
          </li>
        ))}
      </ul>

      <Modal abierto={Boolean(editando)} titulo={editando?.id ? 'Editar' : 'Agregar'} onCerrar={() => setEditando(null)}>
        {editando && (
          <FormEvento
            inicial={editando}
            onListo={(texto) => {
              setEditando(null)
              setAviso({ texto })
              cargar()
            }}
            onCancelar={() => setEditando(null)}
          />
        )}
      </Modal>

      <Modal abierto={Boolean(editandoVenc)} titulo="Editar vencimiento" onCerrar={() => setEditandoVenc(null)}>
        {editandoVenc && (
          <FormVencimiento
            inicial={editandoVenc}
            onListo={(texto) => {
              setEditandoVenc(null)
              setAviso({ texto })
              cargar()
            }}
            onCancelar={() => setEditandoVenc(null)}
          />
        )}
      </Modal>

      <Modal abierto={Boolean(editandoRec)} titulo="Editar recordatorio" onCerrar={() => setEditandoRec(null)}>
        {editandoRec && (
          <FormRecordatorio
            inicial={editandoRec}
            onListo={(texto) => {
              setEditandoRec(null)
              setAviso({ texto })
              cargar()
            }}
            onCancelar={() => setEditandoRec(null)}
          />
        )}
      </Modal>

      <Aviso aviso={aviso} onCerrar={cerrarAviso} />
    </div>
  )
}
