import { useState } from 'react'
import { ORDEN_TIPOS, TIPOS } from '../lib/tipos.js'
import { borrarEvento, guardarEvento, mensajeDeError } from '../lib/datos.js'
import { hoyISO } from '../lib/fechas.js'

// Formulario para cargar o editar una cita, tarea, recordatorio, visita o nota.
export default function FormEvento({ inicial, onListo, onCancelar }) {
  const editando = Boolean(inicial?.id)
  const [tipo, setTipo] = useState(inicial?.tipo || 'tarea')
  const [titulo, setTitulo] = useState(inicial?.titulo || '')
  const [fecha, setFecha] = useState(inicial?.fecha || hoyISO())
  const [hora, setHora] = useState(inicial?.hora ? inicial.hora.slice(0, 5) : '')
  const [descripcion, setDescripcion] = useState(inicial?.descripcion || '')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [confirmarBorrado, setConfirmarBorrado] = useState(false)

  async function guardar(e) {
    e.preventDefault()
    if (!titulo.trim()) {
      setError('Escribí qué es (por ejemplo, "Reunión con Álvarez").')
      return
    }
    if (!fecha) {
      setError('Elegí una fecha.')
      return
    }
    setGuardando(true)
    setError('')
    try {
      await guardarEvento({ id: inicial?.id, tipo, titulo, fecha, hora, descripcion })
      onListo(editando ? 'Cambios guardados.' : TIPOS[tipo].agregado)
    } catch (err) {
      setError(mensajeDeError(err))
      setGuardando(false)
    }
  }

  async function borrar() {
    setGuardando(true)
    try {
      await borrarEvento(inicial.id)
      onListo('Se borró.')
    } catch (err) {
      setError(mensajeDeError(err))
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={guardar} className="form-evento" noValidate>
      <fieldset className="selector-tipo">
        <legend>¿Qué es?</legend>
        <div className="selector-tipo-opciones">
          {ORDEN_TIPOS.map((t) => (
            <label key={t} className={tipo === t ? 'pildora activa' : 'pildora'} style={{ '--c': TIPOS[t].color }}>
              <input type="radio" name="tipo" value={t} checked={tipo === t} onChange={() => setTipo(t)} />
              <span className="punto" aria-hidden="true" />
              {TIPOS[t].nombre}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="campo">
        <span>Descripción corta</span>
        <input
          type="text"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder={TIPOS[tipo].ejemplo}
          maxLength={300}
          autoFocus={!editando}
        />
      </label>

      <div className="campos-fila">
        <label className="campo">
          <span>Fecha</span>
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
        </label>
        <label className="campo">
          <span>Hora (opcional)</span>
          <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
        </label>
      </div>

      <label className="campo">
        <span>Detalles (opcional)</span>
        <textarea rows={3} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={5000} />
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
          <p>¿Seguro que querés borrarlo? No se puede recuperar.</p>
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
