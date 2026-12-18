import { useState } from 'react'
import { armarArbol, colorValido, PALETA_CATEGORIAS } from '../lib/categorias.js'
import {
  borrarCategoria,
  cambiarColorCategoria,
  contarVencimientosEn,
  crearCategoria,
  mensajeDeError,
  renombrarCategoria,
} from '../lib/datos.js'

// Crear, renombrar y borrar categorías y subcategorías.
export default function AdminCategorias({ categorias, onCambio }) {
  const arbol = armarArbol(categorias)
  const [renombrando, setRenombrando] = useState(null) // { id, nombre }
  const [agregandoEn, setAgregandoEn] = useState(null) // id de la categoría padre, o 'raiz'
  const [nuevoNombre, setNuevoNombre] = useState('')
  const [borrando, setBorrando] = useState(null) // { categoria, subcategorias, vencimientos }
  const [eligiendoColor, setEligiendoColor] = useState(null) // id de la categoría
  const [trabajando, setTrabajando] = useState(false)
  const [error, setError] = useState('')

  async function hacer(accion) {
    setTrabajando(true)
    setError('')
    try {
      await accion()
      await onCambio()
      return true
    } catch (e) {
      setError(mensajeDeError(e))
      return false
    } finally {
      setTrabajando(false)
    }
  }

  async function guardarNombre(e) {
    e.preventDefault()
    if (!renombrando.nombre.trim()) return
    if (await hacer(() => renombrarCategoria(renombrando.id, renombrando.nombre))) setRenombrando(null)
  }

  async function agregar(e) {
    e.preventDefault()
    if (!nuevoNombre.trim()) return
    const padre = agregandoEn === 'raiz' ? null : agregandoEn
    const hermanas = padre ? arbol.hijas(padre) : arbol.raices
    const orden = Math.max(0, ...hermanas.map((c) => c.orden)) + 1
    if (await hacer(() => crearCategoria(nuevoNombre, padre, orden))) {
      setAgregandoEn(null)
      setNuevoNombre('')
    }
  }

  async function elegirColor(categoria, color) {
    if (await hacer(() => cambiarColorCategoria(categoria.id, color))) setEligiendoColor(null)
  }

  async function prepararBorrado(categoria) {
    setError('')
    const subcategorias = arbol.hijas(categoria.id)
    try {
      const vencimientos = await contarVencimientosEn([categoria.id, ...subcategorias.map((s) => s.id)])
      setBorrando({ categoria, subcategorias, vencimientos })
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  async function confirmarBorrado() {
    if (await hacer(() => borrarCategoria(borrando.categoria.id))) setBorrando(null)
  }

  function fila(c, sub) {
    if (renombrando?.id === c.id) {
      return (
        <form className="cat-fila" onSubmit={guardarNombre}>
          <input
            className="cat-input"
            value={renombrando.nombre}
            onChange={(e) => setRenombrando({ ...renombrando, nombre: e.target.value })}
            maxLength={80}
            autoFocus
            aria-label="Nuevo nombre"
          />
          <button type="submit" className="boton boton-chico" disabled={trabajando}>
            Guardar
          </button>
          <button type="button" className="boton-texto" onClick={() => setRenombrando(null)}>
            Cancelar
          </button>
        </form>
      )
    }
    return (
      <>
      <div className={sub ? 'cat-fila sub' : 'cat-fila'}>
        {!sub && <span className="punto-cat grande" style={{ '--c': arbol.colorDe(c.id) }} aria-hidden="true" />}
        <span className="cat-nombre">{c.nombre}</span>
        {!sub && (
          <button
            type="button"
            className="boton-texto"
            aria-expanded={eligiendoColor === c.id}
            onClick={() => setEligiendoColor(eligiendoColor === c.id ? null : c.id)}
          >
            Color
          </button>
        )}
        <button type="button" className="boton-texto" onClick={() => setRenombrando({ id: c.id, nombre: c.nombre })}>
          Renombrar
        </button>
        <button type="button" className="boton-texto peligro-suave" onClick={() => prepararBorrado(c)}>
          Borrar
        </button>
      </div>
      {eligiendoColor === c.id && (
        <div className="cat-colores" role="group" aria-label={`Color de ${c.nombre}`}>
          {PALETA_CATEGORIAS.map((p) => (
            <button
              key={p.color}
              type="button"
              className="cat-color"
              style={{ '--c': p.color }}
              aria-pressed={colorValido(c.color) === p.color}
              aria-label={p.nombre}
              title={p.nombre}
              disabled={trabajando}
              onClick={() => elegirColor(c, p.color)}
            />
          ))}
          {c.color && (
            <button type="button" className="boton-texto" disabled={trabajando} onClick={() => elegirColor(c, null)}>
              Sin color
            </button>
          )}
        </div>
      )}
      </>
    )
  }

  function formNueva(padre) {
    return (
      <form className="cat-fila nueva" onSubmit={agregar}>
        <input
          className="cat-input"
          value={nuevoNombre}
          onChange={(e) => setNuevoNombre(e.target.value)}
          placeholder={padre ? 'Nombre de la subcategoría' : 'Nombre de la categoría'}
          maxLength={80}
          autoFocus
          aria-label={padre ? 'Nombre de la subcategoría nueva' : 'Nombre de la categoría nueva'}
        />
        <button type="submit" className="boton boton-chico" disabled={trabajando || !nuevoNombre.trim()}>
          Agregar
        </button>
        <button
          type="button"
          className="boton-texto"
          onClick={() => {
            setAgregandoEn(null)
            setNuevoNombre('')
          }}
        >
          Cancelar
        </button>
      </form>
    )
  }

  if (borrando) {
    const { categoria, subcategorias, vencimientos } = borrando
    return (
      <div className="confirmar">
        <p>¿Borrar la categoría "{categoria.nombre}"?</p>
        <ul className="texto-suave lista-puntos">
          {subcategorias.length > 0 && (
            <li>
              También se borran sus {subcategorias.length === 1 ? 'subcategoría' : `${subcategorias.length} subcategorías`}:{' '}
              {subcategorias.map((s) => s.nombre).join(', ')}.
            </li>
          )}
          {vencimientos > 0 ? (
            <li>
              {vencimientos === 1 ? 'El vencimiento que tenía no se borra' : `Los ${vencimientos} vencimientos que tenía no se borran`}: quedan
              como "Sin categoría".
            </li>
          ) : (
            <li>No tiene vencimientos cargados.</li>
          )}
        </ul>
        {error && <p className="aviso-error">{error}</p>}
        <div className="form-acciones">
          <button type="button" className="boton boton-peligro" onClick={confirmarBorrado} disabled={trabajando}>
            Sí, borrar
          </button>
          <button type="button" className="boton boton-secundario" onClick={() => setBorrando(null)} disabled={trabajando}>
            No
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="admin-cat">
      {arbol.raices.length === 0 && <p className="texto-suave">Todavía no hay categorías.</p>}
      {arbol.raices.map((r) => (
        <div key={r.id} className="cat-grupo">
          {fila(r)}
          {arbol.hijas(r.id).map((h) => (
            <div key={h.id}>{fila(h, true)}</div>
          ))}
          {agregandoEn === r.id ? (
            formNueva(r.id)
          ) : (
            <button
              type="button"
              className="boton-texto cat-agregar-sub"
              onClick={() => {
                setAgregandoEn(r.id)
                setNuevoNombre('')
              }}
            >
              Agregar subcategoría a {r.nombre}
            </button>
          )}
        </div>
      ))}

      {error && <p className="aviso-error">{error}</p>}

      {agregandoEn === 'raiz' ? (
        formNueva(null)
      ) : (
        <button
          type="button"
          className="boton boton-secundario"
          onClick={() => {
            setAgregandoEn('raiz')
            setNuevoNombre('')
          }}
        >
          Nueva categoría
        </button>
      )}
    </div>
  )
}
