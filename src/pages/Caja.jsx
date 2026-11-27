import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CUENTAS, mensajeDeError, movimientosEntre, resumenCaja, saldosIniciales } from '../lib/datos.js'
import { diasDelMes, MESES } from '../lib/calendario.js'
import { fechaRelativa, hoyISO } from '../lib/fechas.js'
import { pesos } from '../lib/plata.js'
import { usarRecarga } from '../lib/usarRecarga.js'
import Aviso from '../components/Aviso.jsx'
import FormMovimiento from '../components/FormMovimiento.jsx'
import FormSaldoInicial from '../components/FormSaldoInicial.jsx'
import Modal from '../components/Modal.jsx'

const MES_VALIDO = /^\d{4}-\d{2}$/

function moverMesTexto(mes, delta) {
  const [a, m] = mes.split('-').map(Number)
  const d = new Date(Date.UTC(a, m - 1 + delta, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

function nombreMes(mes) {
  const [a, m] = mes.split('-').map(Number)
  return `${MESES[m - 1]} ${a}`
}

function totales(r) {
  const e = r.efectivo ?? { saldo_inicial: 0, ingresos: 0, egresos: 0, saldo_final: 0 }
  const p = r.mercadopago ?? { saldo_inicial: 0, ingresos: 0, egresos: 0, saldo_final: 0 }
  return {
    saldo_inicial: e.saldo_inicial + p.saldo_inicial,
    ingresos: e.ingresos + p.ingresos,
    egresos: e.egresos + p.egresos,
    saldo_final: e.saldo_final + p.saldo_final,
  }
}

function Flecha({ izquierda }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={izquierda ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

const FILAS_RESUMEN = [
  { clave: 'saldo_inicial', nombre: 'Saldo al empezar el mes' },
  { clave: 'ingresos', nombre: 'Ingresos', signo: '+' },
  { clave: 'egresos', nombre: 'Egresos', signo: '−' },
  { clave: 'saldo_final', nombre: 'Saldo al terminar el mes', fuerte: true },
]

export default function Caja() {
  const [params, setParams] = useSearchParams()
  const hoy = hoyISO()
  const mesActual = hoy.slice(0, 7)
  // Se puede mirar hasta un año para adelante (para pagos o cobros ya previstos)
  const ultimoMes = moverMesTexto(mesActual, 12)

  const [iniciales, setIniciales] = useState(null)
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [filtro, setFiltro] = useState('todas')
  const [editando, setEditando] = useState(null)
  const [editandoSaldo, setEditandoSaldo] = useState(false)
  const [aviso, setAviso] = useState(null)
  const cerrarAviso = useCallback(() => setAviso(null), [])

  const inicialesPorCuenta = Object.fromEntries((iniciales ?? []).map((s) => [s.cuenta, s]))
  const primerMes = iniciales?.length ? iniciales.map((s) => s.desde.slice(0, 7)).sort()[0] : mesActual
  let mes = MES_VALIDO.test(params.get('mes') || '') ? params.get('mes') : mesActual
  if (mes > ultimoMes) mes = ultimoMes
  if (mes < primerMes) mes = primerMes
  const finDeMes = `${mes}-${String(diasDelMes(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)))).padStart(2, '0')}`

  const cargar = useCallback(async () => {
    try {
      const ini = await saldosIniciales()
      setIniciales(ini)
      if (ini.length === 0) {
        setDatos(null)
        setError('')
        return
      }
      const [delMes, actual, movimientos] = await Promise.all([
        resumenCaja(`${mes}-01`),
        resumenCaja(hoy),
        movimientosEntre(`${mes}-01`, finDeMes),
      ])
      setDatos({ delMes, actual, movimientos, mes })
      setError('')
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }, [mes, hoy, finDeMes])

  useEffect(() => {
    cargar()
  }, [cargar])
  usarRecarga(cargar)

  function irAMes(nuevo) {
    setParams({ mes: nuevo }, { replace: true })
  }

  function terminar(texto) {
    setEditando(null)
    setEditandoSaldo(false)
    setAviso({ texto })
    cargar()
  }

  // ----- Primera vez: cargar saldo inicial -----
  if (iniciales && iniciales.length === 0) {
    return (
      <div className="pagina caja">
        <h1 className="pagina-titulo">Caja diaria</h1>
        <section className="bloque caja-arranque">
          <h2 className="bloque-titulo">Para empezar</h2>
          <FormSaldoInicial onListo={terminar} />
        </section>
        <Aviso aviso={aviso} onCerrar={cerrarAviso} />
      </div>
    )
  }

  const actual = datos?.actual ?? {}
  const totalActual = totales(actual)
  const delMes = datos?.delMes ?? {}
  const totalMes = totales(delMes)
  const movimientos = (datos?.movimientos ?? []).filter((m) => filtro === 'todas' || m.cuenta === filtro)

  const porDia = []
  for (const m of movimientos) {
    const ultimo = porDia.at(-1)
    if (ultimo && ultimo.fecha === m.fecha) ultimo.items.push(m)
    else porDia.push({ fecha: m.fecha, items: [m] })
  }

  const fechaNueva = mes === mesActual ? hoy : mes < mesActual ? finDeMes : `${mes}-01`

  return (
    <div className="pagina caja">
      <div className="pagina-cabecera">
        <h1 className="pagina-titulo">Caja diaria</h1>
        <button type="button" className="boton" onClick={() => setEditando({ fecha: fechaNueva })}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Nuevo movimiento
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

      <section className="saldo-actual" aria-label="Saldo actual">
        <h2>Saldo actual</h2>
        <dl>
          <div>
            <dt>Efectivo</dt>
            <dd>{datos ? pesos(actual.efectivo?.saldo_final ?? 0) : '…'}</dd>
          </div>
          <div>
            <dt>Mercado Pago</dt>
            <dd>{datos ? pesos(actual.mercadopago?.saldo_final ?? 0) : '…'}</dd>
          </div>
          <div className="saldo-total">
            <dt>Total</dt>
            <dd>{datos ? pesos(totalActual.saldo_final) : '…'}</dd>
          </div>
        </dl>
      </section>

      <div className="cal-nav caja-nav">
        <button
          type="button"
          className="boton-icono"
          onClick={() => irAMes(moverMesTexto(mes, -1))}
          disabled={mes <= primerMes}
          aria-label="Mes anterior"
        >
          <Flecha izquierda />
        </button>
        <h2 className="cal-titulo" aria-live="polite">
          {nombreMes(mes)}
        </h2>
        <button
          type="button"
          className="boton-icono"
          onClick={() => irAMes(moverMesTexto(mes, 1))}
          disabled={mes >= ultimoMes}
          aria-label="Mes siguiente"
        >
          <Flecha />
        </button>
        {mes !== mesActual && (
          <button type="button" className="boton boton-secundario boton-chico" onClick={() => irAMes(mesActual)}>
            Ir al mes actual
          </button>
        )}
      </div>

      {datos && (
        <section className="bloque">
          <h2 className="bloque-titulo">Resumen de {nombreMes(mes).toLowerCase()}</h2>

          <table className="libro solo-compu-tabla">
            <thead>
              <tr>
                <th scope="col">
                  <span className="visualmente-oculto">Concepto</span>
                </th>
                <th scope="col">Efectivo</th>
                <th scope="col">Mercado Pago</th>
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {FILAS_RESUMEN.map((f) => (
                <tr key={f.clave} className={f.fuerte ? 'fuerte' : f.clave}>
                  <th scope="row">{f.nombre}</th>
                  <td>
                    {f.signo && delMes.efectivo?.[f.clave] ? `${f.signo} ` : ''}
                    {pesos(delMes.efectivo?.[f.clave] ?? 0)}
                  </td>
                  <td>
                    {f.signo && delMes.mercadopago?.[f.clave] ? `${f.signo} ` : ''}
                    {pesos(delMes.mercadopago?.[f.clave] ?? 0)}
                  </td>
                  <td>
                    {f.signo && totalMes[f.clave] ? `${f.signo} ` : ''}
                    {pesos(totalMes[f.clave])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="libro-celu solo-celu-bloque">
            {[
              ['Efectivo', delMes.efectivo ?? {}],
              ['Mercado Pago', delMes.mercadopago ?? {}],
              ['Total', totalMes],
            ].map(([nombre, r]) => (
              <dl key={nombre} className="libro-cuenta">
                <dt className="libro-cuenta-nombre">{nombre}</dt>
                {FILAS_RESUMEN.map((f) => (
                  <dd key={f.clave} className={f.fuerte ? 'fuerte' : f.clave}>
                    <span>{f.nombre}</span>
                    <span>
                      {f.signo && r[f.clave] ? `${f.signo} ` : ''}
                      {pesos(r[f.clave] ?? 0)}
                    </span>
                  </dd>
                ))}
              </dl>
            ))}
          </div>

          <p className="texto-suave nota-chica">
            El saldo al terminar el mes pasa solo como saldo al empezar el mes siguiente.
          </p>
        </section>
      )}

      {datos && (
        <section className="bloque">
          <div className="bloque-cabecera">
            <h2 className="bloque-titulo">
              Movimientos
              {movimientos.length > 0 && <span className="contador">{movimientos.length}</span>}
            </h2>
            <div className="segmentado" role="group" aria-label="Filtrar por cuenta">
              <button type="button" aria-pressed={filtro === 'todas'} onClick={() => setFiltro('todas')}>
                Todas
              </button>
              {Object.entries(CUENTAS).map(([valor, nombre]) => (
                <button key={valor} type="button" aria-pressed={filtro === valor} onClick={() => setFiltro(valor)}>
                  {nombre}
                </button>
              ))}
            </div>
          </div>

          {porDia.length === 0 ? (
            <div className="vacio">
              <p>No hay movimientos{filtro !== 'todas' ? ` de ${CUENTAS[filtro]}` : ''} en {nombreMes(mes).toLowerCase()}.</p>
              <button type="button" className="boton-texto" onClick={() => setEditando({ fecha: fechaNueva })}>
                Agregar un movimiento
              </button>
            </div>
          ) : (
            porDia.map((d) => (
              <div key={d.fecha} className="mov-dia">
                <h3 className="sub-titulo">{fechaRelativa(d.fecha, hoy)}</h3>
                <ul className="lista">
                  {d.items.map((m) => (
                    <li key={m.id}>
                      <button type="button" className={`mov-fila ${m.tipo}`} onClick={() => setEditando(m)}>
                        <span className="mov-info">
                          <span className="fila-titulo">{m.concepto}</span>
                          <span className="fila-meta">
                            {m.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'} en {CUENTAS[m.cuenta]}
                          </span>
                        </span>
                        <span className="mov-monto">
                          {m.tipo === 'ingreso' ? '+ ' : '− '}
                          {pesos(m.monto)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>
      )}

      {iniciales?.length > 0 && (
        <p className="nota-chica">
          <button type="button" className="boton-texto" onClick={() => setEditandoSaldo(true)}>
            Corregir el saldo inicial
          </button>
        </p>
      )}

      <Modal
        abierto={Boolean(editando)}
        titulo={editando?.id ? 'Editar movimiento' : 'Nuevo movimiento'}
        onCerrar={() => setEditando(null)}
      >
        {editando && (
          <FormMovimiento
            inicial={editando}
            minimo={`${primerMes}-01`}
            onListo={terminar}
            onCancelar={() => setEditando(null)}
          />
        )}
      </Modal>

      <Modal abierto={editandoSaldo} titulo="Saldo inicial" onCerrar={() => setEditandoSaldo(false)}>
        {editandoSaldo && (
          <FormSaldoInicial actuales={inicialesPorCuenta} onListo={terminar} onCancelar={() => setEditandoSaldo(false)} />
        )}
      </Modal>

      <Aviso aviso={aviso} onCerrar={cerrarAviso} />
    </div>
  )
}
