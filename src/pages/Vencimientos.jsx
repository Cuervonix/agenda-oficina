import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { listarCategorias, listarVencimientos, mensajeDeError } from '../lib/datos.js'
import { armarArbol, textoRepeticion } from '../lib/categorias.js'
import { MESES } from '../lib/calendario.js'
import { diasEntre, fechaCorta, hoyISO, sumarDias } from '../lib/fechas.js'
import { linkSeguro, pesos } from '../lib/plata.js'
import { pagarConDeshacer } from '../lib/acciones.js'
import { usarRecarga } from '../lib/usarRecarga.js'
import AdminCategorias from '../components/AdminCategorias.jsx'
import Aviso from '../components/Aviso.jsx'
import FormVencimiento from '../components/FormVencimiento.jsx'
import Modal from '../components/Modal.jsx'

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

function agrupar(lista, hoy, estado) {
  if (estado === 'pagado') {
    const grupos = new Map()
    for (const v of lista) {
      const clave = v.fecha.slice(0, 7)
      if (!grupos.has(clave)) grupos.set(clave, [])
      grupos.get(clave).push(v)
    }
    return [...grupos].map(([clave, items]) => ({
      titulo: `${MESES[Number(clave.slice(5, 7)) - 1]} ${clave.slice(0, 4)}`,
      items,
    }))
  }
  const enUnaSemana = sumarDias(hoy, 7)
  const vencidos = lista.filter((v) => v.fecha < hoy)
  const semana = lista.filter((v) => v.fecha >= hoy && v.fecha <= enUnaSemana)
  const despues = lista.filter((v) => v.fecha > enUnaSemana)
  const grupos = []
  if (vencidos.length) grupos.push({ titulo: 'Vencidos sin pagar', items: vencidos, urgente: true })
  if (semana.length) grupos.push({ titulo: 'Próximos 7 días', items: semana })
  const porMes = new Map()
  for (const v of despues) {
    const clave = v.fecha.slice(0, 7)
    if (!porMes.has(clave)) porMes.set(clave, [])
    porMes.get(clave).push(v)
  }
  for (const [clave, items] of porMes) {
    grupos.push({ titulo: `${MESES[Number(clave.slice(5, 7)) - 1]} ${clave.slice(0, 4)}`, items })
  }
  return grupos
}

export default function Vencimientos() {
  const [params, setParams] = useSearchParams()
  const catPedida = params.get('cat') || 'todos'
  const sub = params.get('sub') || ''
  const estado = params.get('estado') === 'pagados' ? 'pagado' : 'pendiente'

  const [categorias, setCategorias] = useState([])
  const [lista, setLista] = useState(null)
  const [error, setError] = useState('')
  const [editando, setEditando] = useState(null)
  const [adminAbierto, setAdminAbierto] = useState(false)
  const [aviso, setAviso] = useState(null)
  const cerrarAviso = useCallback(() => setAviso(null), [])
  const hoy = hoyISO()

  const cargarCategorias = useCallback(async () => {
    setCategorias(await listarCategorias())
  }, [])

  const cargar = useCallback(async () => {
    try {
      const [cats, vencs] = await Promise.all([listarCategorias(), listarVencimientos(estado)])
      setCategorias(cats)
      setLista(vencs)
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

  const arbol = useMemo(() => armarArbol(categorias), [categorias])
  // Si la categoría elegida ya no existe (por ejemplo, se borró), se muestran todos
  const cat = catPedida === 'todos' || catPedida === 'sin' || arbol.porId.has(catPedida) || categorias.length === 0 ? catPedida : 'todos'

  function ir(cambios) {
    setParams(
      (actual) => {
        const n = new URLSearchParams(actual)
        for (const [k, v] of Object.entries(cambios)) {
          if (v) n.set(k, v)
          else n.delete(k)
        }
        return n
      },
      { replace: true },
    )
  }

  // Cuántos pendientes hay en cada categoría principal (para las pestañas)
  const conteo = useMemo(() => {
    const c = new Map()
    for (const v of lista ?? []) {
      const raiz = arbol.raizDe(v.categoria_id)
      const clave = raiz ? raiz.id : 'sin'
      c.set(clave, (c.get(clave) ?? 0) + 1)
    }
    return c
  }, [lista, arbol])

  const filtrados = (lista ?? []).filter((v) => {
    if (cat === 'todos') return true
    const raiz = arbol.raizDe(v.categoria_id)
    if (cat === 'sin') return !raiz
    if (raiz?.id !== cat) return false
    return !sub || v.categoria_id === sub
  })

  const grupos = agrupar(filtrados, hoy, estado)
  const categoriaActual = cat !== 'todos' && cat !== 'sin' ? arbol.porId.get(cat) : null
  const subcategorias = categoriaActual ? arbol.hijas(categoriaActual.id) : []
  const haySinCategoria = (conteo.get('sin') ?? 0) > 0 || cat === 'sin'

  const acciones = { recargar: cargar, avisar: setAviso }

  return (
    <div className="pagina vencimientos">
      <div className="pagina-cabecera">
        <h1 className="pagina-titulo">Vencimientos</h1>
        <button
          type="button"
          className="boton"
          onClick={() => setEditando({ categoria_id: sub || categoriaActual?.id || '' })}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Nuevo vencimiento
        </button>
      </div>

      <nav className="pestanias" aria-label="Categorías">
        <button type="button" aria-pressed={cat === 'todos'} onClick={() => ir({ cat: null, sub: null })}>
          Todos
          {estado === 'pendiente' && lista && <span className="contador">{lista.length}</span>}
        </button>
        {arbol.raices.map((r) => (
          <button key={r.id} type="button" aria-pressed={cat === r.id} onClick={() => ir({ cat: r.id, sub: null })}>
            {r.nombre}
            {estado === 'pendiente' && conteo.get(r.id) > 0 && <span className="contador">{conteo.get(r.id)}</span>}
          </button>
        ))}
        {haySinCategoria && (
          <button type="button" aria-pressed={cat === 'sin'} onClick={() => ir({ cat: 'sin', sub: null })}>
            Sin categoría
            {estado === 'pendiente' && conteo.get('sin') > 0 && <span className="contador">{conteo.get('sin')}</span>}
          </button>
        )}
      </nav>

      <div className="venc-filtros">
        {subcategorias.length > 0 ? (
          <div className="sub-filtros" role="group" aria-label="Subcategorías">
            <button type="button" className={!sub ? 'pildora activa' : 'pildora'} style={{ '--c': 'var(--azul)' }} onClick={() => ir({ sub: null })}>
              Todas
            </button>
            {subcategorias.map((s) => (
              <button
                key={s.id}
                type="button"
                className={sub === s.id ? 'pildora activa' : 'pildora'}
                style={{ '--c': 'var(--azul)' }}
                onClick={() => ir({ sub: s.id })}
              >
                {s.nombre}
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}
        <div className="venc-filtros-der">
          <div className="segmentado" role="group" aria-label="Qué vencimientos ver">
            <button type="button" aria-pressed={estado === 'pendiente'} onClick={() => ir({ estado: null })}>
              Pendientes
            </button>
            <button type="button" aria-pressed={estado === 'pagado'} onClick={() => ir({ estado: 'pagados' })}>
              Pagados
            </button>
          </div>
          <button type="button" className="boton-texto" onClick={() => setAdminAbierto(true)}>
            Editar categorías
          </button>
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

      {!lista && !error && <p className="texto-suave">Cargando…</p>}

      {lista && grupos.length === 0 && (
        <div className="bloque vacio-grande">
          <p>
            {estado === 'pagado'
              ? 'Todavía no hay vencimientos pagados en esta categoría.'
              : 'No hay vencimientos pendientes en esta categoría.'}
          </p>
          {estado === 'pendiente' && (
            <button type="button" className="boton" onClick={() => setEditando({ categoria_id: sub || categoriaActual?.id || '' })}>
              Agregar un vencimiento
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
            {g.items.map((v) => {
              const dias = diasEntre(hoy, v.fecha)
              const link = linkSeguro(v.link_pago)
              const urgente = estado === 'pendiente' && dias <= 0
              const meta = [
                arbol.rutaDe(v.categoria_id),
                textoRepeticion(v),
                v.nro_cliente ? `Cliente ${v.nro_cliente}` : null,
                estado === 'pagado' && v.pagado_en ? `Pagado el ${fechaCorta(v.pagado_en.slice(0, 10))}` : null,
              ].filter(Boolean)
              return (
                <li key={v.id} className={urgente ? 'venc-fila urgente' : 'venc-fila'}>
                  <button type="button" className="venc-abrir" onClick={() => setEditando(v)}>
                    <span className="venc-fecha" aria-hidden="true">
                      <span className="venc-fecha-dia">{Number(v.fecha.slice(8, 10))}</span>
                      <span className="venc-fecha-mes">{MESES_CORTOS[Number(v.fecha.slice(5, 7)) - 1]}</span>
                    </span>
                    <span className="venc-info">
                      <span className="fila-titulo">{v.nombre}</span>
                      <span className="visualmente-oculto">Vence el {fechaCorta(v.fecha)}.</span>
                      {meta.length > 0 && <span className="fila-meta">{meta.join(' / ')}</span>}
                      {estado === 'pendiente' && dias === 0 && <span className="venc-alerta">Vence hoy</span>}
                      {estado === 'pendiente' && dias < 0 && (
                        <span className="venc-alerta">Venció hace {-dias === 1 ? '1 día' : `${-dias} días`}</span>
                      )}
                    </span>
                    {v.monto != null && <span className="venc-monto">{pesos(v.monto)}</span>}
                  </button>
                  {estado === 'pendiente' && (
                    <span className="venc-acciones">
                      {link && (
                        <a className="boton boton-secundario boton-chico" href={link} target="_blank" rel="noopener noreferrer">
                          Ir a pagar
                        </a>
                      )}
                      <button type="button" className="boton boton-chico" onClick={() => pagarConDeshacer(v, acciones)}>
                        Marcar pagado
                      </button>
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      {estado === 'pagado' && lista?.length === 300 && (
        <p className="texto-suave">Se muestran los últimos 300 pagos.</p>
      )}

      <Modal
        abierto={Boolean(editando)}
        titulo={editando?.id ? 'Editar vencimiento' : 'Nuevo vencimiento'}
        onCerrar={() => setEditando(null)}
      >
        {editando && (
          <FormVencimiento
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

      <Modal
        abierto={adminAbierto}
        titulo="Categorías"
        onCerrar={() => {
          setAdminAbierto(false)
          cargar()
        }}
      >
        {adminAbierto && <AdminCategorias categorias={categorias} onCambio={cargarCategorias} />}
      </Modal>

      <Aviso aviso={aviso} onCerrar={cerrarAviso} />
    </div>
  )
}
