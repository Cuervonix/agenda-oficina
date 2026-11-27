import { useEffect, useId, useState } from 'react'
import { buscar, mensajeDeError } from '../lib/datos.js'
import { partirCoincidencia } from '../lib/texto.js'
import { COLORES, NOMBRES } from '../lib/tipos.js'

function Resaltado({ texto, busqueda }) {
  const p = partirCoincidencia(texto, busqueda)
  if (!p) return texto
  return (
    <>
      {p.antes}
      <mark>{p.encontrado}</mark>
      {p.despues}
    </>
  )
}

function fechaResultado(iso) {
  const [a, m, d] = iso.split('-')
  return `${d}/${m}/${a}`
}

// Buscador estilo WhatsApp: escribís y aparecen todas las coincidencias con su fecha.
export default function Buscador({ onElegir }) {
  const [texto, setTexto] = useState('')
  const [resultados, setResultados] = useState(null)
  const [buscando, setBuscando] = useState(false)
  const [error, setError] = useState('')
  const idAyuda = useId()

  useEffect(() => {
    const q = texto.trim()
    if (q.length < 2) {
      setResultados(null)
      setBuscando(false)
      setError('')
      return
    }
    let cancelado = false
    setBuscando(true)
    const espera = setTimeout(async () => {
      try {
        const r = await buscar(q)
        if (!cancelado) {
          setResultados(r)
          setError('')
        }
      } catch (e) {
        if (!cancelado) setError(mensajeDeError(e))
      } finally {
        if (!cancelado) setBuscando(false)
      }
    }, 300)
    return () => {
      cancelado = true
      clearTimeout(espera)
    }
  }, [texto])

  const q = texto.trim()

  return (
    <div className="buscador">
      <div className="buscador-caja">
        <svg className="buscador-lupa" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4.5 4.5" />
        </svg>
        <input
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setTexto('')}
          placeholder="Buscar en toda la agenda (por ejemplo, Álvarez)"
          aria-label="Buscar en toda la agenda"
          aria-describedby={idAyuda}
          enterKeyHint="search"
        />
        {texto && (
          <button type="button" className="buscador-limpiar" onClick={() => setTexto('')}>
            Borrar
          </button>
        )}
      </div>

      <div id={idAyuda} aria-live="polite">
        {q.length === 1 && <p className="buscador-estado">Escribí al menos 2 letras.</p>}
        {q.length >= 2 && buscando && !resultados && <p className="buscador-estado">Buscando…</p>}
        {error && <p className="aviso-error">{error}</p>}
        {resultados && !error && (
          <div className="buscador-resultados">
            <p className="buscador-estado">
              {resultados.length === 0
                ? `No hay nada que coincida con "${q}".`
                : resultados.length === 1
                  ? '1 resultado. Tocalo para ir a ese día.'
                  : `${resultados.length}${resultados.length === 100 ? ' o más' : ''} resultados. Tocá uno para ir a ese día.`}
            </p>
            {resultados.length > 0 && (
              <ul className="lista">
                {resultados.map((r) => (
                  <li key={`${r.origen}-${r.id}`}>
                    <button
                      type="button"
                      className="resultado"
                      style={{ '--c': COLORES[r.tipo] }}
                      onClick={() => {
                        onElegir(r.fecha)
                        setTexto('')
                      }}
                    >
                      <span className="resultado-fecha">{fechaResultado(r.fecha)}</span>
                      <span className="resultado-info">
                        <span className="fila-titulo">
                          <Resaltado texto={r.titulo} busqueda={q} />
                        </span>
                        <span className="fila-meta">
                          <span className="resultado-tipo">{NOMBRES[r.tipo]}</span>
                          {r.detalle && (
                            <>
                              {' / '}
                              <Resaltado texto={r.detalle.length > 140 ? `${r.detalle.slice(0, 140)}…` : r.detalle} busqueda={q} />
                            </>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
