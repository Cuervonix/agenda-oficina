import { useState } from 'react'
import { borrarMovimiento, CUENTAS, guardarMovimiento, mensajeDeError } from '../lib/datos.js'
import { leerMonto, montoParaEditar } from '../lib/montos.js'

// Formulario para cargar o editar un ingreso o un egreso de la caja.
export default function FormMovimiento({ inicial, minimo, onListo, onCancelar }) {
  const editando = Boolean(inicial?.id)
  const [tipo, setTipo] = useState(inicial?.tipo || 'egreso')
  const [cuenta, setCuenta] = useState(inicial?.cuenta || 'efectivo')
  const [monto, setMonto] = useState(montoParaEditar(inicial?.monto))
  const [concepto, setConcepto] = useState(inicial?.concepto || '')
  const [fecha, setFecha] = useState(inicial?.fecha || '')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [confirmarBorrado, setConfirmarBorrado] = useState(false)

  async function guardar(e) {
    e.preventDefault()
    const n = leerMonto(monto)
    if (n === null || Number.isNaN(n) || n <= 0) {
      setError('Escribí el monto, por ejemplo 12.500,50')
      return
    }
    if (!concepto.trim()) {
      setError(tipo === 'egreso' ? 'Escribí en qué se gastó.' : 'Escribí de qué es el ingreso.')
      return
    }
    if (!fecha) {
      setError('Elegí la fecha.')
      return
    }
    if (minimo && fecha < minimo) {
      const [a, m, d] = minimo.split('-')
      setError(`La caja empieza el ${d}/${m}/${a}. Para cargar algo anterior, primero cambiá el saldo inicial.`)
      return
    }
    setGuardando(true)
    setError('')
    try {
      await guardarMovimiento({ id: inicial?.id, tipo, cuenta, monto: n, concepto, fecha })
      onListo(editando ? 'Cambios guardados.' : tipo === 'ingreso' ? 'Ingreso agregado.' : 'Egreso agregado.')
    } catch (err) {
      setError(mensajeDeError(err))
      setGuardando(false)
    }
  }

  async function borrar() {
    setGuardando(true)
    try {
      await borrarMovimiento(inicial.id)
      onListo('Movimiento borrado.')
    } catch (err) {
      setError(mensajeDeError(err))
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={guardar} noValidate>
      <div className="opciones-grandes" role="group" aria-label="Tipo de movimiento">
        <button type="button" className="opcion ingreso" aria-pressed={tipo === 'ingreso'} onClick={() => setTipo('ingreso')}>
          Ingreso
          <small>Entra plata</small>
        </button>
        <button type="button" className="opcion egreso" aria-pressed={tipo === 'egreso'} onClick={() => setTipo('egreso')}>
          Egreso
          <small>Sale plata</small>
        </button>
      </div>

      <div className="campo">
        <span id="cuenta-titulo">Cuenta</span>
        <div className="segmentado segmentado-ancho" role="group" aria-labelledby="cuenta-titulo">
          {Object.entries(CUENTAS).map(([valor, nombre]) => (
            <button key={valor} type="button" aria-pressed={cuenta === valor} onClick={() => setCuenta(valor)}>
              {nombre}
            </button>
          ))}
        </div>
      </div>

      <div className="campos-fila">
        <label className="campo">
          <span>Monto</span>
          <input
            type="text"
            inputMode="decimal"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            onBlur={() => {
              const n = leerMonto(monto)
              if (n !== null && !Number.isNaN(n)) setMonto(montoParaEditar(n))
            }}
            placeholder="Ej.: 12.500,50"
            autoFocus={!editando}
          />
        </label>
        <label className="campo">
          <span>Fecha</span>
          <input type="date" value={fecha} min={minimo} onChange={(e) => setFecha(e.target.value)} required />
        </label>
      </div>

      <label className="campo">
        <span>{tipo === 'egreso' ? '¿En qué se gastó?' : '¿De qué es?'}</span>
        <input
          type="text"
          value={concepto}
          onChange={(e) => setConcepto(e.target.value)}
          placeholder={tipo === 'egreso' ? 'Ej.: Nafta camioneta' : 'Ej.: Cobro alquiler'}
          maxLength={300}
        />
      </label>

      {error && (
        <p className="aviso-error" role="alert">
          {error}
        </p>
      )}

      <div className="form-acciones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Agregar'}
        </button>
        <button type="button" className="boton boton-secundario" onClick={onCancelar} disabled={guardando}>
          Cancelar
        </button>
        {editando && !confirmarBorrado && (
          <button type="button" className="boton-texto peligro" onClick={() => setConfirmarBorrado(true)} disabled={guardando}>
            Borrar
          </button>
        )}
      </div>

      {confirmarBorrado && (
        <div className="confirmar" role="alert">
          <p>¿Seguro que querés borrar este movimiento? Los saldos se recalculan solos.</p>
          <div className="form-acciones">
            <button type="button" className="boton boton-peligro" onClick={borrar} disabled={guardando}>
              Sí, borrar
            </button>
            <button type="button" className="boton boton-secundario" onClick={() => setConfirmarBorrado(false)} disabled={guardando}>
              No
            </button>
          </div>
        </div>
      )}
    </form>
  )
}
