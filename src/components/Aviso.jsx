import { useEffect } from 'react'

// Cartelito que aparece abajo unos segundos ("Tarea agregada", "Deshacer", etc.)
export default function Aviso({ aviso, onCerrar }) {
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(onCerrar, aviso.accion ? 9000 : 4000)
    return () => clearTimeout(t)
  }, [aviso, onCerrar])

  if (!aviso) return null
  return (
    <div className="aviso" role="status" aria-live="polite">
      <span>{aviso.texto}</span>
      {aviso.accion && (
        <button
          type="button"
          className="aviso-accion"
          onClick={() => {
            aviso.accion.hacer()
            onCerrar()
          }}
        >
          {aviso.accion.nombre}
        </button>
      )}
    </div>
  )
}
