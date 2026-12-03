import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { listarRecordatorios, mensajeDeError } from '../lib/datos.js'
import { MESES } from '../lib/calendario.js'
import { hoyISO, sumarDias } from '../lib/fechas.js'
import { tildarRecordatorio } from '../lib/acciones.js'
import { usarRecarga } from '../lib/usarRecarga.js'
import Aviso from '../components/Aviso.jsx'
import FilaRecordatorio from '../components/FilaRecordatorio.jsx'
import FormRecordatorio from '../components/FormRecordatorio.jsx'
import Modal from '../components/Modal.jsx'

function porMes(lista, campo) {
  const grupos = new Map()
  for (const r of lista) {
    const clave = (r[campo] || r.fecha).slice(0, 7)
    if (!grupos.has(clave)) grupos.set(clave, [])
    grupos.get(clave).push(r)
  }
  return [...grupos].map(([clave, items]) => ({
    titulo: `${MESES[Number(clave.slice(5, 7)) - 1]} ${clave.slice(0, 4)}`,
    items,
  }))
}

function agrupar(lista, hoy, estado) {
  if (estado === 'hecho') return porMes(lista, 'hecho_en')
  const enUnaSemana = sumarDias(hoy, 7)
  const grupos = []
  const atrasados = lista.filter((r) => r.fecha < hoy)
  const deHoy = lista.filter((r) => r.fecha === hoy)
  const semana = lista.filter((r) => r.fecha > hoy && r.fecha <= enUnaSemana)
  if (atrasados.length) grupos.push({ titulo: 'Quedaron pendientes', items: atrasados, urgente: true })
  if (deHoy.length) grupos.push({ titulo: 'Hoy', items: deHoy })
  if (semana.length) grupos.push({ titulo: 'Próximos 7 días', items: semana })
  grupos.push(...porMes(lista.filter((r) => r.fecha > enUnaSemana), 'fecha'))
  return grupos
}

export default function Recordatorios() {
  const [params, setParams] = useSearchParams()
  const estado = params.get('estado') === 'hechos' ? 'hecho' : 'pendiente'

  const [lista, setLista] = useState(null)
  const [error, setError] = useState('')
  const [editando, setEditando] = useState(null)
  const [aviso, setAviso] = useState(null)
  const cerrarAviso = useCallback(() => setAviso(null), [])
  const hoy = hoyISO()

  const cargar = useCallback(async () => {
    try {
      setLista(await listarRecordatorios(estado))
      setError('')
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }, [estado])

  useEffect(() => {
    setLista(null)
    cargar()
  }, [cargar])
  usarRecarga(cargar)

  function verEstado(nuevo) {
    setParams(nuevo === 'hecho' ? { estado: 'hechos' } : {}, { replace: true })
  }

  const grupos = lista ? agrupar(lista, hoy, estado) : []
  const acciones = { recargar: cargar, avisar: setAviso }

  return (
    <div className="pagina recordatorios">
      <div className="pagina-cabecera">
        <h1 className="pagina-titulo">Recordatorios</h1>
        <button type="button" className="boton" onClick={() => setEditando({})}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Nuevo recordatorio
        </button>
      </div>

      <p className="texto-suave record-intro">
        Cosas para no olvidarse, de una sola vez o fijas. Avisan por mail los días que elijas y aparecen en Hoy hasta
        que alguien las tilda.
      </p>

      <div className="segmentado record-filtro" role="group" aria-label="Qué recordatorios ver">
        <button type="button" aria-pressed={estado === 'pendiente'} onClick={() => verEstado('pendiente')}>
          Pendientes
        </button>
        <button type="button" aria-pressed={estado === 'hecho'} onClick={() => verEstado('hecho')}>
          Hechos
        </button>
      </div>

      {error && (
        <div className="aviso-error" role="alert">
          {error}{' '}
          <button type="button" className="boton-texto" onClick={cargar}>
            Reintentar
          </button>
        </div>
      )}

      {!lista && !error && <p className="texto-suave">Cargando…</p>}

      {lista && grupos.length === 0 && (
        <div className="bloque vacio-grande">
          <p>{estado === 'hecho' ? 'Todavía no hay recordatorios tildados.' : 'No hay recordatorios pendientes.'}</p>
          {estado === 'pendiente' && (
            <button type="button" className="boton" onClick={() => setEditando({})}>
              Agregar un recordatorio
            </button>
          )}
        </div>
      )}

      {grupos.map((g) => (
        <section key={g.titulo} className={g.urgente ? 'bloque venc-grupo urgente' : 'bloque venc-grupo'}>
          <h2 className="bloque-titulo">
            {g.titulo}
            <span className="contador">{g.items.length}</span>
          </h2>
          <ul className="lista">
            {g.items.map((r) => (
              <FilaRecordatorio
                key={r.id}
                recordatorio={r}
                hoy={hoy}
                onTildar={(x) => tildarRecordatorio(x, acciones)}
                onAbrir={setEditando}
              />
            ))}
          </ul>
        </section>
      ))}

      {estado === 'hecho' && lista?.length === 300 && <p className="texto-suave">Se muestran los últimos 300.</p>}

      <Modal
        abierto={Boolean(editando)}
        titulo={editando?.id ? 'Editar recordatorio' : 'Nuevo recordatorio'}
        onCerrar={() => setEditando(null)}
      >
        {editando && (
          <FormRecordatorio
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

      <Aviso aviso={aviso} onCerrar={cerrarAviso} />
    </div>
  )
}
