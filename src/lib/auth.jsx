import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase.js'

const AuthContext = createContext(null)

// estado: 'cargando' | 'sin-sesion' | 'no-miembro' | 'error' | 'listo'
export function AuthProvider({ children }) {
  const [sesion, setSesion] = useState(undefined)
  const [miembro, setMiembro] = useState(undefined)
  const [errorMiembro, setErrorMiembro] = useState(false)

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setSesion(data.session ?? null))
      .catch(() => setSesion(null))
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSesion(s ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = sesion?.user?.id

  useEffect(() => {
    if (!userId) {
      setMiembro(undefined)
      return
    }
    let cancelado = false
    setMiembro(undefined)
    setErrorMiembro(false)
    supabase
      .from('miembros')
      .select('user_id, nombre, email')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelado) return
        if (error) setErrorMiembro(true)
        setMiembro(data ?? null)
      })
    return () => {
      cancelado = true
    }
  }, [userId])

  let estado = 'cargando'
  if (sesion === null) estado = 'sin-sesion'
  else if (sesion && errorMiembro) estado = 'error'
  else if (sesion && miembro === null) estado = 'no-miembro'
  else if (sesion && miembro) estado = 'listo'

  const salir = () => supabase.auth.signOut()

  return (
    <AuthContext.Provider value={{ estado, sesion, miembro, salir }}>{children}</AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
