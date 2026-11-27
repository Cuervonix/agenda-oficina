import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import { IconoAjustes, IconoCaja, IconoCalendario, IconoHoy, IconoSalir, IconoVencimientos } from './Iconos.jsx'

const SECCIONES = [
  { ruta: '/', nombre: 'Hoy', Icono: IconoHoy },
  { ruta: '/calendario', nombre: 'Calendario', Icono: IconoCalendario },
  { ruta: '/vencimientos', nombre: 'Vencimientos', Icono: IconoVencimientos },
  { ruta: '/caja', nombre: 'Caja diaria', Icono: IconoCaja },
]

export default function Marco() {
  const { miembro, salir } = useAuth()

  return (
    <div className="marco">
      <nav className="menu" aria-label="Secciones">
        <div className="menu-marca">Agenda de Oficina</div>
        <ul className="menu-lista">
          {SECCIONES.map(({ ruta, nombre, Icono }) => (
            <li key={ruta}>
              <NavLink to={ruta} end={ruta === '/'} className="menu-item">
                <Icono />
                <span>{nombre}</span>
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="menu-pie">
          <span className="menu-usuario">{miembro?.nombre}</span>
          <NavLink to="/ajustes" className="menu-salir">
            <IconoAjustes />
            <span>Ajustes</span>
          </NavLink>
          <button type="button" className="menu-salir" onClick={salir}>
            <IconoSalir />
            <span>Salir</span>
          </button>
        </div>
      </nav>

      <header className="barra-celu">
        <span className="barra-celu-marca">Agenda de Oficina</span>
        <div className="barra-celu-acciones">
          <NavLink to="/ajustes" className="barra-celu-salir">
            Ajustes
          </NavLink>
          <button type="button" className="barra-celu-salir" onClick={salir}>
            Salir
          </button>
        </div>
      </header>

      <main className="contenido">
        <Outlet />
      </main>
    </div>
  )
}
