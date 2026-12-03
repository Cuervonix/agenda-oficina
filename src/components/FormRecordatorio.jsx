import { useState } from 'react'
import { borrarRecordatorio, guardarRecordatorio, mensajeDeError } from '../lib/datos.js'
import { fechaCorta, hoyISO } from '../lib/fechas.js'
import { fechasDeAviso, maximoAviso, nombreDia, OPCIONES_AVISO, REPETICIONES } from '../lib/recordatorios.js'

function listaEnTexto(partes) {
  if (partes.length <= 1) return partes.join('')
  return `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`
}

// Formulario para cargar o editar un recordatorio (con aviso por mail).
export default function FormRecordatorio({ inicial, onListo, onCancelar }) {
  const editando = Boolean(inicial?.id)
  const [titulo, setTitulo] = useState(inicial?.titulo || '')
  const [fecha, setFecha] = useState(inicial?.fecha || hoyISO())
  const [hora, setHora] = useState(inicial?.hora ? inicial.hora.slice(0, 5) : '')
  const [repeticion, setRepeticion] = useState(inicial?.repeticion || 'unica')
  const [dias, setDias] = useState(inicial?.dias_aviso ?? [0])
  const [detalle, setDetalle] = useState(inicial?.detalle || '')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [confirmarBorrado, setConfirmarBorrado] = useState(false)

  const maximo = maximoAviso(repeticion)
  const opciones = OPCIONES_AVISO.filter((n) => n <= maximo)
  const elegidos = dias.filter((n) => n <= maximo).sort((a, b) => b - a)

  function alternarDia(n) {
    setDias((actual) => (actual.includes(n) ? actual.filter((d) => d !== n) : [...actual, n]))
  }

  async function guardar(e) {
    e.preventDefault()
    if (!titulo.trim()) {
      setError('Escribí qué hay que recordar (por ejemplo, "Revisar el stock de folletos").')
      return
    }
    if (!fecha) {
      setError('Elegí una fecha.')
      return
    }
    setGuardando(true)
    setError('')
    try {
      await guardarRecordatorio({
        id: inicial?.id,
        titulo,
        fecha,
        hora,
        repeticion,
        dias_aviso: elegidos,
        detalle,
      })
      onListo(editando ? 'Cambios guardados.' : 'Recordatorio agregado.')
    } catch (err) {
      setError(mensajeDeError(err))
      setGuardando(false)
    }
  }

  async function borrar() {
    setGuardando(true)
    try {
      await borrarRecordatorio(inicial.id)
      onListo('Se borró el recordatorio.')
    } catch (err) {
      setError(mensajeDeError(err))
      setGuardando(false)
    }
  }

  // Ejemplo con las fechas de verdad de este recordatorio
  const hoy = hoyISO()
  const fechasMail = fechasDeAviso(fecha, elegidos, hoy)
  let ejemplo
  if (elegidos.length === 0) {
    ejemplo = 'No va a llegar ningún mail. Solo aparece en la pantalla Hoy.'
  } else if (fechasMail.length === 0) {
    ejemplo = 'Esas fechas de aviso ya pasaron, así que no va a llegar ningún mail. Aparece igual en la pantalla Hoy.'
  } else {
    ejemplo = `Va a llegar un mail el ${listaEnTexto(fechasMail.map(fechaCorta))}, mientras nadie lo tilde.`
    if (repeticion !== 'unica') ejemplo += ' Cuando lo tilden, se agenda el próximo y vuelve a avisar.'
  }

  return (
    <form onSubmit={guardar} className="form-evento" noValidate>
      <label className="campo">
        <span>¿Qué te recuerdo?</span>
        <input
          type="text"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder="Ej.: Revisar el stock de folletos"
          maxLength={300}
          autoFocus={!editando}
        />
      </label>

      <div className="campos-fila">
        <label className="campo">
          <span>{repeticion === 'unica' ? 'Fecha' : 'Próxima vez'}</span>
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
        </label>
        <label className="campo">
          <span>Hora (opcional)</span>
          <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
        </label>
      </div>

      <label className="campo">
        <span>Se repite</span>
        <select value={repeticion} onChange={(e) => setRepeticion(e.target.value)}>
          {REPETICIONES.map((r) => (
            <option key={r.valor} value={r.valor}>
              {r.nombre}
            </option>
          ))}
        </select>
      </label>

      <fieldset className="selector-tipo selector-avisos">
        <legend>Avisarme por mail</legend>
        <div className="selector-tipo-opciones">
          {opciones.map((n) => (
            <button
              key={n}
              type="button"
              className={`pildora pildora-dia${elegidos.includes(n) ? ' activa' : ''}`}
              aria-pressed={elegidos.includes(n)}
              onClick={() => alternarDia(n)}
            >
              {n === 0 ? 'El mismo día' : nombreDia(n)}
            </button>
          ))}
        </div>
        <p className="ayuda">{ejemplo}</p>
      </fieldset>

      <label className="campo">
        <span>Detalles (opcional)</span>
        <textarea rows={3} value={detalle} onChange={(e) => setDetalle(e.target.value)} maxLength={5000} />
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
          <p>¿Seguro que querés borrar este recordatorio? No se puede recuperar.</p>
          {inicial?.repeticion !== 'unica' && (
            <p className="texto-suave">Si solo querés tildar el de esta vez, cerrá esto y usá la casilla.</p>
          )}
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
