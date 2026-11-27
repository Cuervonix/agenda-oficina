import { useState } from 'react'
import { guardarSaldosIniciales, mensajeDeError } from '../lib/datos.js'
import { MESES } from '../lib/calendario.js'
import { leerMonto, montoParaEditar } from '../lib/montos.js'
import { hoyISO } from '../lib/fechas.js'

// Carga (una sola vez) cuánta plata había en cada cuenta al empezar a usar la caja.
export default function FormSaldoInicial({ actuales, onListo, onCancelar }) {
  const hoy = hoyISO()
  const [efectivo, setEfectivo] = useState(montoParaEditar(actuales?.efectivo?.monto))
  const [mp, setMp] = useState(montoParaEditar(actuales?.mercadopago?.monto))
  const [mes, setMes] = useState((actuales?.efectivo?.desde || hoy).slice(0, 7))
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  // Opciones: desde 24 meses atrás hasta el mes actual
  const opciones = []
  {
    const [a, m] = hoy.split('-').map(Number)
    for (let i = 0; i < 24; i++) {
      const d = new Date(Date.UTC(a, m - 1 - i, 1))
      const valor = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
      opciones.push({ valor, nombre: `${MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}` })
    }
  }

  async function guardar(e) {
    e.preventDefault()
    const ef = leerMonto(efectivo) ?? 0
    const mercado = leerMonto(mp) ?? 0
    if (Number.isNaN(ef) || Number.isNaN(mercado)) {
      setError('Algún monto no se entiende. Escribilo así: 1.000.000,00')
      return
    }
    setGuardando(true)
    setError('')
    try {
      await guardarSaldosIniciales({ efectivo: ef, mercadopago: mercado, desde: `${mes}-01` })
      onListo('Saldo inicial guardado.')
    } catch (err) {
      setError(mensajeDeError(err))
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={guardar} noValidate>
      <p className="texto-suave">
        Poné cuánta plata había en cada cuenta el primer día del mes en que empiezan a usar la caja. De ahí en
        adelante, la app calcula todo sola.
      </p>
      <label className="campo">
        <span>Empezamos a usar la caja en</span>
        <select value={mes} onChange={(e) => setMes(e.target.value)}>
          {opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.nombre}
            </option>
          ))}
        </select>
      </label>
      <div className="campos-fila">
        <label className="campo">
          <span>Efectivo al empezar</span>
          <input
            type="text"
            inputMode="decimal"
            value={efectivo}
            onChange={(e) => setEfectivo(e.target.value)}
            onBlur={() => {
              const n = leerMonto(efectivo)
              if (n !== null && !Number.isNaN(n)) setEfectivo(montoParaEditar(n))
            }}
            placeholder="Ej.: 1.000.000"
          />
        </label>
        <label className="campo">
          <span>Mercado Pago al empezar</span>
          <input
            type="text"
            inputMode="decimal"
            value={mp}
            onChange={(e) => setMp(e.target.value)}
            onBlur={() => {
              const n = leerMonto(mp)
              if (n !== null && !Number.isNaN(n)) setMp(montoParaEditar(n))
            }}
            placeholder="Ej.: 1.000.000"
          />
        </label>
      </div>
      {error && (
        <p className="aviso-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-acciones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
        {onCancelar && (
          <button type="button" className="boton boton-secundario" onClick={onCancelar} disabled={guardando}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  )
}
