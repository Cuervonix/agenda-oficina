import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { listarCategorias, listarVencimientos, mensajeDeError, vencimientosPagadosEntre } from '../lib/datos.js'
import { armarArbol, colorValido, textoRepeticion } from '../lib/categorias.js'
import { MESES } from '../lib/calendario.js'
import { diasEntre, fechaCorta, hoyISO } from '../lib/fechas.js'
import { linkSeguro, pesos } from '../lib/plata.js'
import { pagarConDeshacer } from '../lib/acciones.js'
import { sinTildes } from '../lib/texto.js'
import { usarRecarga } from '../lib/usarRecarga.js'
import { mesDe, primerDia, proyectar, sinRepetidos, sumarMeses, totalesPorMes, ultimoDia } from '../lib/vencimientos.js'
import AdminCategorias from '../components/AdminCategorias.jsx'
import Aviso from '../components/Aviso.jsx'
import FormVencimiento from '../components/FormVencimiento.jsx'
import Modal from '../components/Modal.jsx'

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

// Las fechas previstas de los que se repiten se muestran, como mínimo, hasta
// dentro de 2 meses, y como máximo hasta dentro de 12.
const MESES_PREVISTOS_MIN = 2
const MESES_PREVISTOS_MAX = 12

const nombreMes = (mes) => `${MESES[Number(mes.slice(5, 7)) - 1]} ${mes.slice(0, 4)}`
const masTarde = (a, b) => (a > b ? a : b)
const masTemprano = (a, b) => (a < b ? a : b)

// Qué meses hay que mirar: desde el primero que se muestra hasta el último.
function rangoDeMeses(lista, estado, mesActual) {
  const meses = (lista ?? []).map((v) => mesDe(v.fecha)).sort()
  if (estado === 'pagado') {
    return meses.length ? { desde: meses[0], hasta: meses.at(-1), previstosHasta: null } : null
  }
  const minimo = sumarMeses(mesActual, MESES_PREVISTOS_MIN)
  const ultimoReal = meses.at(-1) ?? mesActual
  return {
    desde: masTemprano(meses[0] ?? mesActual, mesActual),
    hasta: masTarde(minimo, ultimoReal),
    previstosHasta: masTemprano(masTarde(minimo, ultimoReal), sumarMeses(mesActual, MESES_PREVISTOS_MAX)),
  }
}

function agruparPorMes(items, estado, mesActual, incluirMesActual) {
  const grupos = new Map()
  if (incluirMesActual) grupos.set(mesActual, [])
  for (const v of items) {
    const mes = mesDe(v.fecha)
    if (!grupos.has(mes)) grupos.set(mes, [])
    grupos.get(mes).push(v)
  }
  const orden = estado === 'pagado' ? -1 : 1
  return [...grupos]
    .sort(([a], [b]) => (a < b ? -orden : orden))
    .map(([mes, lista]) => ({
      mes,
      items: lista.sort((a, b) =>
        a.fecha === b.fecha ? a.nombre.localeCompare(b.nombre, 'es') : a.fecha < b.fecha ? -orden : orden,
      ),
    }))
}

// "Total a pagar" del mes, con lo pagado y lo que falta
function TotalMes({ total, filtrando }) {
  const t = total ?? { total: 0, pagado: 0, falta: 0, sinImporte: 0 }
  const parte = t.total > 0 ? Math.min(100, Math.round((t.pagado / t.total) * 100)) : 0
  return (
    <div className="venc-mes-total">
      <p className="venc-mes-total-grande">
        Total a pagar: <strong>{pesos(t.total)}</strong>
      </p>
      <p className="venc-mes-total-detalle">
        <span>Pagado: {pesos(t.pagado)}</span> | <span>Falta: {pesos(t.falta)}</span>
      </p>
      {t.total > 0 && (
        <div className="venc-mes-barra" aria-hidden="true">
          <span style={{ width: `${parte}%` }} />
        </div>
      )}
      {(t.sinImporte > 0 || filtrando) && (
        <p className="venc-mes-nota">
          {[
            t.sinImporte > 0 ? `${t.sinImporte} sin importe cargado` : null,
            filtrando ? 'Total del mes completo, de todas las categorías' : null,
          ]
            .filter(Boolean)
            .join(' / ')}
        </p>
      )}
    </div>
  )
}

export default function Vencimientos() {
  const [params, setParams] = useSearchParams()
  const catPedida = params.get('cat') || 'todos'
  const sub = params.get('sub') || ''
  const estado = params.get('estado') === 'pagados' ? 'pagado' : 'pendiente'

  const [categorias, setCategorias] = useState([])
  // datos: { pendientes, pagados (solo en la vista Pagados), pagadosDelRango, rango }
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [editando, setEditando] = useState(null)
  const [adminAbierto, setAdminAbierto] = useState(false)
  const [aviso, setAviso] = useState(null)
  const cerrarAviso = useCallback(() => setAviso(null), [])
  const pedido = useRef(0)
  const hoy = hoyISO()
  const mesActual = mesDe(hoy)

  const cargarCategorias = useCallback(async () => {
    setCategorias(await listarCategorias())
  }, [])

  const cargar = useCallback(async () => {
    const n = ++pedido.current
    try {
      const [cats, pendientes, pagados] = await Promise.all([
        listarCategorias(),
        listarVencimientos('pendiente'),
        estado === 'pagado' ? listarVencimientos('pagado') : Promise.resolve(null),
      ])
      const rango = rangoDeMeses(estado === 'pagado' ? pagados : pendientes, estado, mesActual)
      // Para el total de cada mes hacen falta también los pagados de esos meses
      const pagadosDelRango = rango ? await vencimientosPagadosEntre(primerDia(rango.desde), ultimoDia(rango.hasta)) : []
      if (n !== pedido.current) return
      setCategorias(cats)
      setDatos({ pendientes, pagados, pagadosDelRango, rango })
      setError('')
    } catch (e) {
      if (n === pedido.current) setError(mensajeDeError(e))
    }
  }, [estado, mesActual])

  useEffect(() => {
    setDatos(null)
    cargar()
  }, [cargar])
  usarRecarga(cargar)

  const arbol = useMemo(() => armarArbol(categorias), [categorias])
  // Si la categoría elegida ya no existe (por ejemplo, se borró), se muestran todos
  const cat = catPedida === 'todos' || catPedida === 'sin' || arbol.porId.has(catPedida) || categorias.length === 0 ? catPedida : 'todos'
  const pendientes = datos?.pendientes ?? null

  // Las fechas previstas de los que se repiten y el total de cada mes
  const { previstas, totales } = useMemo(() => {
    if (!datos?.rango) return { previstas: [], totales: new Map() }
    const proyectadas = proyectar(datos.pendientes, ultimoDia(datos.rango.hasta))
    const todas = sinRepetidos([...datos.pendientes, ...datos.pagadosDelRango, ...(datos.pagados ?? [])])
    return { previstas: proyectadas, totales: totalesPorMes([...todas, ...proyectadas]) }
  }, [datos])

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
    for (const v of pendientes ?? []) {
      const raiz = arbol.raizDe(v.categoria_id)
      const clave = raiz ? raiz.id : 'sin'
      c.set(clave, (c.get(clave) ?? 0) + 1)
    }
    return c
  }, [pendientes, arbol])

  const q = sinTildes(busqueda).trim()
  const filtrando = cat !== 'todos' || Boolean(q)

  function pasaElFiltro(v) {
    if (cat !== 'todos') {
      const raiz = arbol.raizDe(v.categoria_id)
      if (cat === 'sin' && raiz) return false
      if (cat !== 'sin' && (raiz?.id !== cat || (sub && v.categoria_id !== sub))) return false
    }
    if (q) {
      const texto = sinTildes([v.nombre, v.notas, v.nro_cliente, arbol.rutaDe(v.categoria_id)].filter(Boolean).join(' '))
      if (!texto.includes(q)) return false
    }
    return true
  }

  // Lo que se muestra: en Pendientes, los pendientes más las fechas previstas
  let visibles = []
  if (datos) {
    if (estado === 'pagado') {
      visibles = datos.pagados ?? []
    } else {
      const limite = ultimoDia(datos.rango.previstosHasta)
      visibles = [...datos.pendientes, ...previstas.filter((p) => p.fecha <= limite)]
    }
  }
  const grupos = agruparPorMes(visibles.filter(pasaElFiltro), estado, mesActual, estado === 'pendiente' && !q)

  const categoriaActual = cat !== 'todos' && cat !== 'sin' ? arbol.porId.get(cat) : null
  const subcategorias = categoriaActual ? arbol.hijas(categoriaActual.id) : []
  const colorPildoras = colorValido(categoriaActual?.color) || 'var(--azul)'
  const haySinCategoria = (conteo.get('sin') ?? 0) > 0 || cat === 'sin'
  const nuevo = () => setEditando({ categoria_id: sub || categoriaActual?.id || '' })

  const acciones = { recargar: cargar, avisar: setAviso }

  function fila(v) {
    const ruta = arbol.rutaDe(v.categoria_id)
    const meta = [
      ruta,
      textoRepeticion(v),
      v.nro_cliente ? `Cliente ${v.nro_cliente}` : null,
      estado === 'pagado' && v.pagado_en ? `Pagado el ${fechaCorta(v.pagado_en.slice(0, 10))}` : null,
    ].filter(Boolean)
    const metaHtml = meta.length > 0 && (
      <span className="fila-meta">
        {ruta && <span className="punto-cat" style={{ '--c': arbol.colorDe(v.categoria_id) }} aria-hidden="true" />}
        {meta.join(' / ')}
      </span>
    )
    const fechaHtml = (
      <span className="venc-fecha" aria-hidden="true">
        <span className="venc-fecha-dia">{Number(v.fecha.slice(8, 10))}</span>
        <span className="venc-fecha-mes">{MESES_CORTOS[Number(v.fecha.slice(5, 7)) - 1]}</span>
      </span>
    )
    const montoHtml = v.monto != null && <span className="venc-monto">{pesos(v.monto)}</span>

    // Fecha prevista: todavía no existe en la base, se crea al pagar la anterior
    if (v.previsto) {
      return (
        <li key={v.id} className="venc-fila prevista">
          <div className="venc-abrir venc-fijo">
            {fechaHtml}
            <span className="venc-info">
              <span className="fila-titulo">{v.nombre}</span>
              <span className="visualmente-oculto">Vence el {fechaCorta(v.fecha)}.</span>
              {metaHtml}
              <span className="venc-previsto">Previsto: se agenda solo al pagar el anterior</span>
            </span>
            {montoHtml}
          </div>
        </li>
      )
    }

    const dias = diasEntre(hoy, v.fecha)
    const link = linkSeguro(v.link_pago)
    const urgente = estado === 'pendiente' && dias <= 0
    return (
      <li key={v.id} className={urgente ? 'venc-fila urgente' : 'venc-fila'}>
        <button type="button" className="venc-abrir" onClick={() => setEditando(v)}>
          {fechaHtml}
          <span className="venc-info">
            <span className="fila-titulo">{v.nombre}</span>
            <span className="visualmente-oculto">Vence el {fechaCorta(v.fecha)}.</span>
            {metaHtml}
            {estado === 'pendiente' && dias === 0 && <span className="venc-alerta">Vence hoy</span>}
            {estado === 'pendiente' && dias < 0 && (
              <span className="venc-alerta">Venció hace {-dias === 1 ? '1 día' : `${-dias} días`}</span>
            )}
          </span>
          {montoHtml}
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
  }

  return (
    <div className="pagina vencimientos">
      <div className="pagina-cabecera">
        <h1 className="pagina-titulo">Vencimientos</h1>
        <button type="button" className="boton" onClick={nuevo}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Nuevo vencimiento
        </button>
      </div>

      <nav className="pestanias" aria-label="Categorías">
        <button type="button" aria-pressed={cat === 'todos'} onClick={() => ir({ cat: null, sub: null })}>
          Todos
          {estado === 'pendiente' && pendientes && <span className="contador">{pendientes.length}</span>}
        </button>
        {arbol.raices.map((r) => (
          <button key={r.id} type="button" aria-pressed={cat === r.id} onClick={() => ir({ cat: r.id, sub: null })}>
            <span className="punto-cat" style={{ '--c': arbol.colorDe(r.id) }} aria-hidden="true" />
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

      <div className="buscador venc-buscador">
        <div className="buscador-caja">
          <svg className="buscador-lupa" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4.5 4.5" />
          </svg>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setBusqueda('')}
            placeholder="Buscar un vencimiento"
            aria-label="Buscar en los vencimientos"
            enterKeyHint="search"
          />
          {busqueda && (
            <button type="button" className="buscador-limpiar" onClick={() => setBusqueda('')}>
              Borrar
            </button>
          )}
        </div>
      </div>

      <div className="venc-filtros">
        {subcategorias.length > 0 ? (
          <div className="sub-filtros" role="group" aria-label="Subcategorías">
            <button type="button" className={!sub ? 'pildora activa' : 'pildora'} style={{ '--c': colorPildoras }} onClick={() => ir({ sub: null })}>
              Todas
            </button>
            {subcategorias.map((s) => (
              <button
                key={s.id}
                type="button"
                className={sub === s.id ? 'pildora activa' : 'pildora'}
                style={{ '--c': colorPildoras }}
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

      {!datos && !error && <p className="texto-suave">Cargando…</p>}

      {datos && grupos.length === 0 && (
        <div className="bloque vacio-grande">
          <p>
            {q
              ? `No hay vencimientos ${estado === 'pagado' ? 'pagados' : 'pendientes'} que coincidan con "${busqueda.trim()}".`
              : estado === 'pagado'
                ? 'Todavía no hay vencimientos pagados en esta categoría.'
                : 'No hay vencimientos pendientes en esta categoría.'}
          </p>
          {estado === 'pendiente' && !q && (
            <button type="button" className="boton" onClick={nuevo}>
              Agregar un vencimiento
            </button>
          )}
        </div>
      )}

      {grupos.map((g) => {
        const atrasado = estado === 'pendiente' && g.mes < mesActual && g.items.some((v) => !v.previsto)
        return (
          <section key={g.mes} className={atrasado ? 'bloque venc-grupo urgente' : 'bloque venc-grupo'} aria-label={nombreMes(g.mes)}>
            <div className="venc-mes-cabecera">
              <h2 className="bloque-titulo">
                {nombreMes(g.mes)}
                {g.items.length > 0 && <span className="contador">{g.items.length}</span>}
                {atrasado && <span className="venc-etiqueta-atraso">Con vencidos sin pagar</span>}
              </h2>
              <TotalMes total={totales.get(g.mes)} filtrando={filtrando} />
            </div>
            {g.items.length === 0 ? (
              <p className="texto-suave venc-mes-vacio">
                {filtrando ? 'Nada pendiente de esta categoría en este mes.' : 'No queda nada pendiente en este mes.'}
              </p>
            ) : (
              <ul className="lista">{g.items.map(fila)}</ul>
            )}
          </section>
        )
      })}

      {estado === 'pagado' && datos?.pagados?.length === 300 && (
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
