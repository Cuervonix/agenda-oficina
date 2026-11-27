import { useEffect, useId, useRef } from 'react'

// Ventana que se abre encima de la pantalla (en el celu, sube desde abajo).
export default function Modal({ abierto, titulo, onCerrar, children }) {
  const ref = useRef(null)
  const idTitulo = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open) d.showModal()
    if (!abierto && d.open) d.close()
  }, [abierto])

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        e.preventDefault()
        onCerrar()
      }}
    >
      {abierto && (
        <div className="modal-cuerpo">
          <div className="modal-cabecera">
            <h2 id={idTitulo}>{titulo}</h2>
            <button type="button" className="modal-cerrar" onClick={onCerrar} aria-label="Cerrar">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}
