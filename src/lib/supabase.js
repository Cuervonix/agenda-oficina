import { createClient } from '@supabase/supabase-js'

// Estos dos valores vienen del archivo .env (en tu compu) o de las
// "variables" del repositorio (en GitHub). Nunca se escriben acá.
// La clave es la PÚBLICA ("publishable"): sin login no permite ver nada,
// porque las reglas de seguridad (RLS) de la base lo impiden.
const url = import.meta.env.VITE_SUPABASE_URL
const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const configurado = Boolean(url && clave)

export const supabase = configurado
  ? createClient(url, clave, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
  : null
