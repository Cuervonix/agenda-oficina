import { useEffect, useState } from 'react'
import {
  borrarVencimiento,
  deshacerPago,
  guardarVencimiento,
  listarCategorias,
  marcarPagado,
  mensajeDeError,
} from '../lib/datos.js'
import { armarArbol, REPETICIONES } from '../lib/categorias.js'
import { fechaCorta, hoyISO } from '../lib/fechas.js'
import { leerMonto, montoParaEditar, normalizarLink } from '../lib/montos.js'

const PALABRAS_CLAVE = /(contrase(ñ|n)a|password|clave|pass\b|pin\b)/i

// Formulario para cargar o editar un vencimiento.
export default function FormVencimiento({ inicial, onListo, onCancelar }) {
  const editando = Boolean(inicial?.id)
  const pagado = inicial?.estado === 'pagado'

  const [categorias, setCategorias] = useState([])
  const [nombre, setNombre] = useState(inicial?.nombre || '')
  const [categoriaId, setCategoriaId] = useState(inicial?.categoria_id || '')
  const [fecha, setFecha] = useState(inicial?.fecha || hoyISO())
  const [repeticion, setRepeticion] = useState(inicial?.repeticion || 'unica') // los nuevos arrancan en "Una sola vez"
  const [cada, setCada] = useState(inicial?.repeticion_cada || 3)
  const [unidad, setUnidad] = useState(inicial?.repeticion_unidad || 'meses')
  const [monto, setMonto] = useState(montoParaEditar(inicial?.monto))
  const [link, setLink] = useState(inicial?.link_pago || '')
  const [nroCliente, setNroCliente] = useState(inicial?.nro_cliente || '')
  const [notas, setNotas] = useState(inicial?.notas || '')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [confirmarBorrado, setConfirmarBorrado] = useState(false)

  useEffect(() => {
    listarCategorias()
      .then(setCategorias)
      .catch(() => setCategorias([]))
  }, [])

  const arbol = armarArbol(categorias)
  const pareceClave = PALABRAS_CLAVE.test(nroCliente) || PALABRAS_CLAVE.test(notas)

  function validar() {
    if (!nombre.trim()) return 'Escribí un nombre (por ejemplo, "Agua casa - DPA").'
    if (!fecha) return 'Elegí la fecha de vencimiento.'
    if (repeticion === 'personalizada' && !(Number(cada) >= 1 && Number(cada) <= 365))
      return 'Indicá cada cuántos días o meses se repite (un número entre 1 y 365).'
    if (Number.isNaN(leerMonto(monto))) return 'El monto no se entiende. Escribilo así: 12.500,50'
    const l = normalizarLink(link)
    if (l && !/^https?:\/\/\S+$/i.test(l)) return 'El link de pago no parece una dirección web válida.'
    return ''
  }

  async function guardar({ yPagar = false } = {}) {
    const problema = validar()
    if (problema) {
      setError(problema)
      return
    }
    setGuardando(true)
    setError('')
    try {
      const guardado = await guardarVencimiento({
        id: inicial?.id,
        nombre,
        categoria_id: categoriaId,
        fecha,
        repeticion,
        repeticion_cada: Number(cada),
        repeticion_unidad: unidad,
        monto: leerMonto(monto),
        link_pago: normalizarLink(link),
        nro_cliente: nroCliente,
        notas,
      })
      if (yPagar) {
        const siguiente = await marcarPagado(guardado.id)
        onListo(siguiente ? 'Quedó pagado y se agendó el próximo.' : 'Quedó pagado.')
      } else {
        onListo(editando ? 'Cambios guardados.' : 'Vencimiento agregado.')
      }
    } catch (err) {
      setError(mensajeDeError(err))
      setGuardando(false)
    }
  }

  async function volverAPendiente() {
    setGuardando(true)
    try {
      await deshacerPago(inicial.id)
      onListo('Volvió a pendiente.')
    } catch (err) {
      setError(mensajeDeError(err))
      setGuardando(false)
    }
  }

  async function borrar() {
    setGuardando(true)
    try {
      await borrarVencimiento(inicial.id)
      onListo('Vencimiento borrado.')
    } catch (err) {
      setError(mensajeDeError(err))
      setGuardando(false)
    }
  }

  return (
    <form
      className="form-venc"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        guardar()
      }}
    >
      {pagado && (
        <div className="estado-pagado">
          <span>
            Pagado{inicial.pagado_en ? ` el ${fechaCorta(inicial.pagado_en.slice(0, 10))}` : ''}.
          </span>
          <button type="button" className="boton-texto" onClick={volverAPendiente} disabled={guardando}>
            Volver a pendiente
          </button>
        </div>
      )}

      <label className="campo">
        <span>Nombre</span>
        <input
          type="text"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Ej.: Agua casa - DPA"
          maxLength={200}
          autoFocus={!editando}
        />
      </label>

      <div className="campos-fila">
        <label className="campo">
          <span>Categoría</span>
          <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
            <option value="">Sin categoría</option>
            {arbol.raices.map((r) => [
              <option key={r.id} value={r.id}>
                {r.nombre}
              </option>,
              ...arbol.hijas(r.id).map((h) => (
                <option key={h.id} value={h.id}>
                  {`${r.nombre} / ${h.nombre}`}
                </option>
              )),
            ])}
          </select>
        </label>
        <label className="campo">
          <span>Vence el</span>
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
        </label>
      </div>

      <div className="campos-fila">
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
        <label className="campo">
          <span>Monto (opcional)</span>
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
          />
        </label>
      </div>

      {repeticion === 'personalizada' && (
        <div className="campos-fila">
          <label className="campo">
            <span>Cada cuánto</span>
            <input type="number" min={1} max={365} value={cada} onChange={(e) => setCada(e.target.value)} />
          </label>
          <label className="campo">
            <span>Unidad</span>
            <select value={unidad} onChange={(e) => setUnidad(e.target.value)}>
              <option value="meses">Meses</option>
              <option value="dias">Días</option>
            </select>
          </label>
        </div>
      )}

      <label className="campo">
        <span>Link de pago (opcional)</span>
        <input
          type="url"
          inputMode="url"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Ej.: https://www.empresa.com/pagos"
          maxLength={1000}
        />
      </label>

      <label className="campo">
        <span>Usuario o número de cliente (opcional)</span>
        <input type="text" value={nroCliente} onChange={(e) => setNroCliente(e.target.value)} maxLength={200} />
        <small className="ayuda">Solo como referencia. No guardes contraseñas acá.</small>
      </label>

      <label className="campo">
        <span>Notas (opcional)</span>
        <textarea rows={3} value={notas} onChange={(e) => setNotas(e.target.value)} maxLength={5000} />
      </label>

      {pareceClave && (
        <p className="aviso-alerta" role="alert">
          Parece que escribiste una contraseña o clave. No la guardes acá: cualquiera de los usuarios podría verla.
        </p>
      )}

      {error && (
        <p className="aviso-error" role="alert">
          {error}
        </p>
      )}

      <div className="form-acciones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Agregar'}
        </button>
        {editando && !pagado && (
          <button type="button" className="boton boton-secundario" onClick={() => guardar({ yPagar: true })} disabled={guardando}>
            Guardar y marcar pagado
          </button>
        )}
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
          <p>¿Seguro que querés borrar este vencimiento? No se puede recuperar.</p>
          {inicial?.repeticion !== 'unica' && (
            <p className="texto-suave">
              Si lo que querés es que deje de repetirse, mejor cambiá "Se repite" a "Una sola vez".
            </p>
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
