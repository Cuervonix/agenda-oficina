import { useEffect } from 'react'

// Vuelve a pedir los datos cuando la persona vuelve a la pestaña o al celu,
// así ve lo que cargaron los demás sin tener que recargar la página.
export function usarRecarga(recargar) {
  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === 'visible') recargar()
    }
    window.addEventListener('focus', alVolver)
    document.addEventListener('visibilitychange', alVolver)
    const cada = setInterval(alVolver, 2 * 60 * 1000)
    return () => {
      window.removeEventListener('focus', alVolver)
      document.removeEventListener('visibilitychange', alVolver)
      clearInterval(cada)
    }
  }, [recargar])
}
