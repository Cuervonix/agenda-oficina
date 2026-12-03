import { useCallback, useEffect, useState } from 'react'
import {
  guardarAvisosDeMiembro,
  guardarConfiguracion,
  leerConfiguracion,
  listarMiembros,
  mensajeDeError,
  ultimosAvisos,
} from '../lib/datos.js'
import { fechaCorta, hoyISO, sumarDias, ZONA } from '../lib/fechas.js'
import Aviso from '../components/Aviso.jsx'

const OPCIONES_DIAS = [1, 2, 3, 4, 5, 7, 10, 15]

const fechaHora = new Intl.DateTimeFormat('es-AR', {
  timeZone: ZONA,
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

// Los alias de Gmail con "+" llegan a la misma casilla: se agrupan igual que en el programa de avisos.
function casillaReal(email) {
  const limpio = (email || '').trim().toLowerCase()
  const arroba = limpio.lastIndexOf('@')
  if (arroba < 1) return limpio
  let usuario = limpio.slice(0, arroba).split('+')[0]
  let dominio = limpio.slice(arroba + 1)
  if (dominio === 'gmail.com' || dominio === 'googlemail.com') {
    usuario = usuario.replace(/\./g, '')
    dominio = 'gmail.com'
  }
  return `${usuario}@${dominio}`
}

const MAIL_VALIDO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

function listaEnTexto(partes) {
  if (partes.length <= 1) return partes.join('')
  return `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`
}

function nombreDelAviso(a) {
  const n = a.dias_antes ?? (a.tipo === 'mismo_dia' ? 0 : null)
  if (n === 0) return 'Aviso del mismo día'
  if (n === 1) return 'Aviso de 1 día antes'
  if (n) return `Aviso de ${n} días antes`
  return 'Aviso anticipado'
}

function FilaPersona({ miembro, comparteCon, onGuardado, onError }) {
  const [mail, setMail] = useState(miembro.email_avisos || '')
  const [recibe, setRecibe] = useState(miembro.recibe_avisos)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const cambio = (miembro.email_avisos || '') !== mail.trim() || miembro.recibe_avisos !== recibe

  async function guardar(e) {
    e.preventDefault()
    if (mail.trim() && !MAIL_VALIDO.test(mail.trim())) {
      setError('Ese mail no parece válido. Revisalo.')
      return
    }
    setGuardando(true)
    setError('')
    try {
      await guardarAvisosDeMiembro(miembro.user_id, { email_avisos: mail, recibe_avisos: recibe })
      onGuardado(`Listo, guardado para ${miembro.nombre}.`)
    } catch (err) {
      onError(mensajeDeError(err))
    }
    setGuardando(false)
  }

  return (
    <li className="persona">
      <form onSubmit={guardar} noValidate>
        <div className="persona-cabecera">
          <span className="fila-titulo">{miembro.nombre}</span>
          <span className="fila-meta">Entra con {miembro.email}</span>
        </div>

        <div className="persona-campos">
          <div className="campo">
            <span id={`recibe-${miembro.user_id}`}>Recibe avisos</span>
            <div className="segmentado" role="group" aria-labelledby={`recibe-${miembro.user_id}`}>
              <button type="button" aria-pressed={recibe} onClick={() => setRecibe(true)}>
                Sí
              </button>
              <button type="button" aria-pressed={!recibe} onClick={() => setRecibe(false)}>
                No
              </button>
            </div>
          </div>
          <label className="campo persona-mail">
            <span>Mail donde le llegan</span>
            <input
              type="email"
              inputMode="email"
              autoComplete="off"
              value={mail}
              onChange={(e) => setMail(e.target.value)}
              placeholder={miembro.email}
              disabled={!recibe}
            />
          </label>
        </div>

        {recibe && comparteCon.length > 0 && (
          <p className="persona-nota">
            Le llega a la misma casilla que a {listaEnTexto(comparteCon)}, así que el mail llega una sola vez. Si querés
            que le llegue a su propio mail, escribilo arriba.
          </p>
        )}
        {error && (
          <p className="aviso-error" role="alert">
            {error}
          </p>
        )}
        {cambio && (
          <div className="form-acciones">
            <button type="submit" className="boton boton-chico" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        )}
      </form>
    </li>
  )
}

export default function Ajustes() {
  const [config, setConfig] = useState(null)
  const [dias, setDias] = useState([5, 3, 1])
  const [mismoDia, setMismoDia] = useState(true)
  const [miembros, setMiembros] = useState([])
  const [avisos, setAvisos] = useState([])
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState(null)
  const cerrarAviso = useCallback(() => setAviso(null), [])

  const cargar = useCallback(async () => {
    try {
      const [c, m, a] = await Promise.all([leerConfiguracion(), listarMiembros(), ultimosAvisos()])
      setConfig(c)
      setDias([...(c.dias_previos ?? [])].sort((x, y) => y - x))
      setMismoDia(c.aviso_mismo_dia)
      setMiembros(m)
      setAvisos(a)
      setError('')
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  const guardados = config ? [...(config.dias_previos ?? [])].sort((x, y) => y - x) : []
  const cambio = config && (guardados.join() !== dias.join() || config.aviso_mismo_dia !== mismoDia)
  const opciones = [...new Set([...OPCIONES_DIAS, ...dias])].sort((x, y) => y - x)

  function alternarDia(n) {
    setDias((actual) => (actual.includes(n) ? actual.filter((d) => d !== n) : [...actual, n].sort((x, y) => y - x)))
  }

  async function guardar(e) {
    e.preventDefault()
    setGuardando(true)
    try {
      await guardarConfiguracion({ dias_previos: dias, aviso_mismo_dia: mismoDia })
      setConfig({ dias_previos: dias, aviso_mismo_dia: mismoDia })
      setAviso({ texto: 'Ajustes guardados. Valen desde el próximo envío.' })
    } catch (err) {
      setError(mensajeDeError(err))
    }
    setGuardando(false)
  }

  function personaGuardada(texto) {
    setAviso({ texto })
    cargar()
  }

  // Ejemplo con fechas de verdad: un vencimiento dentro de 30 días.
  const ejemplo = sumarDias(hoyISO(), 30)
  const fechasEjemplo = [...dias.map((n) => sumarDias(ejemplo, -n)), ...(mismoDia ? [ejemplo] : [])].map(fechaCorta)

  // Quién comparte casilla con quién
  const casillas = new Map()
  for (const m of miembros) {
    if (!m.recibe_avisos) continue
    const c = casillaReal(m.email_avisos || m.email)
    casillas.set(c, [...(casillas.get(c) ?? []), m.nombre])
  }
  function comparteCon(m) {
    if (!m.recibe_avisos) return []
    return (casillas.get(casillaReal(m.email_avisos || m.email)) ?? []).filter((n) => n !== m.nombre)
  }

  return (
    <div className="pagina ajustes">
      <h1 className="pagina-titulo">Ajustes</h1>

      {error && (
        <div className="aviso-error" role="alert">
          {error}{' '}
          <button type="button" className="boton-texto" onClick={cargar}>
            Reintentar
          </button>
        </div>
      )}

      <section className="bloque">
        <h2 className="bloque-titulo">Avisos de vencimientos</h2>
        <p className="texto-suave">
          Todas las mañanas, cerca de las 8 (y otra vez cerca de las 13), la agenda revisa los vencimientos sin pagar.
          Los que ya están pagados no avisan nada. Los recordatorios no usan estos días: cada uno elige los suyos.
        </p>

        {config && (
          <form onSubmit={guardar}>
            <fieldset className="selector-tipo">
              <legend>Avisar estos días</legend>
              <div className="selector-tipo-opciones">
                {opciones.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`pildora pildora-dia${dias.includes(n) ? ' activa' : ''}`}
                    aria-pressed={dias.includes(n)}
                    onClick={() => alternarDia(n)}
                  >
                    {n === 1 ? '1 día antes' : `${n} días antes`}
                  </button>
                ))}
                <button
                  type="button"
                  className={`pildora pildora-dia${mismoDia ? ' activa' : ''}`}
                  aria-pressed={mismoDia}
                  onClick={() => setMismoDia((v) => !v)}
                >
                  El mismo día
                </button>
              </div>
            </fieldset>

            <p className="ajustes-ejemplo">
              {fechasEjemplo.length === 0
                ? 'Así como está, no se manda ningún aviso.'
                : `Por ejemplo, si algo vence el ${fechaCorta(ejemplo)} y nadie lo marca pagado, llegan avisos el ${listaEnTexto(fechasEjemplo)}. Si lo marcan pagado antes, no llega ninguno más.`}
            </p>

            <div className="form-acciones">
              <button type="submit" className="boton" disabled={!cambio || guardando}>
                {guardando ? 'Guardando…' : 'Guardar ajustes'}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="bloque">
        <h2 className="bloque-titulo">Quiénes reciben los avisos</h2>
        <p className="texto-suave">
          Si alguien entra con un alias de tu Gmail (con “+”), el aviso le llega a tu casilla. Para que le llegue a esa
          persona, escribí su propio mail.
        </p>
        <ul className="lista">
          {miembros.map((m) => (
            <FilaPersona
              key={`${m.user_id}-${m.email_avisos}-${m.recibe_avisos}`}
              miembro={m}
              comparteCon={comparteCon(m)}
              onGuardado={personaGuardada}
              onError={setError}
            />
          ))}
        </ul>
      </section>

      <section className="bloque">
        <h2 className="bloque-titulo">Últimos avisos mandados</h2>
        {avisos.length === 0 ? (
          <p className="texto-suave">Todavía no se mandó ningún aviso.</p>
        ) : (
          <ul className="lista">
            {avisos.map((a) => (
              <li key={a.clave} className="ajustes-aviso">
                <span className="fila-titulo">{a.titulo}</span>
                <span className="fila-meta">
                  {a.origen === 'recordatorio' ? 'Recordatorio' : 'Vencimiento'}. {nombreDelAviso(a)},{' '}
                  {a.origen === 'recordatorio' ? 'para el' : 'vence el'} {fechaCorta(a.fecha)}. Se mandó el{' '}
                  {fechaHora.format(new Date(a.enviado_en))}.
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Aviso aviso={aviso} onCerrar={cerrarAviso} />
    </div>
  )
}
