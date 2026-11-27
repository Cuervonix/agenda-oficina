import { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { hoyISO } from '../lib/fechas.js'
import Almanaque from '../components/Almanaque.jsx'

function traducirError(error) {
  const m = (error?.message || '').toLowerCase()
  if (m.includes('invalid login credentials')) return 'El mail o la contraseña no son correctos. Revisalos y probá de nuevo.'
  if (m.includes('email not confirmed')) return 'Este usuario todavía no está confirmado. Pedile al administrador que lo confirme en Supabase.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Hubo demasiados intentos seguidos. Esperá unos minutos y probá de nuevo.'
  if (m.includes('fetch') || m.includes('network')) return 'No hay conexión con el servidor. Revisá que tengas internet.'
  return 'No se pudo entrar. Probá de nuevo en un rato.'
}

export default function Login() {
  const [email, setEmail] = useState('')
  const [clave, setClave] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  async function entrar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: clave })
    setEnviando(false)
    if (error) setError(traducirError(error))
  }

  return (
    <div className="login">
      <aside className="login-panel">
        <span className="login-marca">Agenda de Oficina</span>
        <Almanaque fecha={hoyISO()} grande />
      </aside>

      <div className="login-lado">
        <form className="login-form" onSubmit={entrar} noValidate>
          <h1>Entrar</h1>
          <p className="login-ayuda">Usá el mail y la contraseña que te dieron.</p>

          <label className="campo">
            <span>Mail</span>
            <input
              type="email"
              autoComplete="username"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label className="campo">
            <span>Contraseña</span>
            <input
              type="password"
              autoComplete="current-password"
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              required
            />
          </label>

          {error && (
            <p className="aviso-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="boton boton-ancho" disabled={enviando || !email || !clave}>
            {enviando ? 'Entrando…' : 'Entrar'}
          </button>

          <p className="login-nota">¿Te olvidaste la contraseña? Pedile al administrador que te la cambie.</p>
        </form>
      </div>
    </div>
  )
}
