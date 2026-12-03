import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { configurado } from './lib/supabase.js'
import { AuthProvider, useAuth } from './lib/auth.jsx'
import Marco from './components/Marco.jsx'
import Login from './pages/Login.jsx'
import Hoy from './pages/Hoy.jsx'
import Calendario from './pages/Calendario.jsx'
import Vencimientos from './pages/Vencimientos.jsx'
import Caja from './pages/Caja.jsx'
import Recordatorios from './pages/Recordatorios.jsx'
import Ajustes from './pages/Ajustes.jsx'

function Mensaje({ titulo, children }) {
  return (
    <div className="mensaje-central">
      <h1>{titulo}</h1>
      {children}
    </div>
  )
}

function Puerta() {
  const { estado, sesion, salir } = useAuth()

  if (estado === 'cargando') return <div className="cargando" aria-live="polite">Cargando…</div>
  if (estado === 'sin-sesion') return <Login />
  if (estado === 'error')
    return (
      <Mensaje titulo="No se pudo conectar">
        <p>Entraste bien, pero no se pudo leer la base de datos. Revisá la conexión a internet y recargá la página.</p>
        <button type="button" className="boton" onClick={() => window.location.reload()}>
          Recargar
        </button>
      </Mensaje>
    )
  if (estado === 'no-miembro')
    return (
      <Mensaje titulo="Usuario sin habilitar">
        <p>
          El usuario <strong>{sesion?.user?.email}</strong> existe, pero todavía no figura en la lista de personas
          habilitadas. Pedile al administrador que lo agregue.
        </p>
        <button type="button" className="boton boton-secundario" onClick={salir}>
          Salir
        </button>
      </Mensaje>
    )

  return (
    <HashRouter>
      <Routes>
        <Route element={<Marco />}>
          <Route index element={<Hoy />} />
          <Route path="calendario" element={<Calendario />} />
          <Route path="recordatorios" element={<Recordatorios />} />
          <Route path="vencimientos" element={<Vencimientos />} />
          <Route path="caja" element={<Caja />} />
          <Route path="ajustes" element={<Ajustes />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}

export default function App() {
  if (!configurado) {
    return (
      <Mensaje titulo="Falta configurar la conexión">
        <p>
          La app todavía no sabe a qué base de datos conectarse. Hay que completar el archivo <code>.env</code> con la
          dirección y la clave pública de Supabase.
        </p>
      </Mensaje>
    )
  }
  return (
    <AuthProvider>
      <Puerta />
    </AuthProvider>
  )
}
