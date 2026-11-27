// Todo se calcula en hora de Argentina, esté donde esté la compu o el celu.
export const ZONA = 'America/Argentina/Buenos_Aires'

// Fecha de hoy en Argentina, como texto 'AAAA-MM-DD'
export function hoyISO() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

// Hora actual en Argentina (0 a 23)
export function horaActual() {
  return Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', hourCycle: 'h23' }).format(new Date()),
  )
}

// Convierte 'AAAA-MM-DD' en una fecha a mediodía UTC (evita saltos de día por zona horaria)
export function desdeISO(iso) {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d, 12))
}

export function aISO(fecha) {
  return fecha.toISOString().slice(0, 10)
}

export function sumarDias(iso, dias) {
  const f = desdeISO(iso)
  f.setUTCDate(f.getUTCDate() + dias)
  return aISO(f)
}

export function diasEntre(desde, hasta) {
  return Math.round((desdeISO(hasta) - desdeISO(desde)) / 86400000)
}

const fmt = (opciones) => new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', ...opciones })

export function partesDeFecha(iso) {
  const f = desdeISO(iso)
  return {
    dia: Number(iso.slice(8, 10)),
    diaSemana: fmt({ weekday: 'long' }).format(f),
    mes: fmt({ month: 'long' }).format(f),
    anio: Number(iso.slice(0, 4)),
  }
}

// "viernes 27 de noviembre"
export function fechaLarga(iso) {
  return fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(desdeISO(iso))
}

// "27/11"
export function fechaCorta(iso) {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
}

// "Hoy", "Mañana", "Ayer", "Lunes 30/11"
export function fechaRelativa(iso, hoy = hoyISO()) {
  const d = diasEntre(hoy, iso)
  if (d === 0) return 'Hoy'
  if (d === 1) return 'Mañana'
  if (d === -1) return 'Ayer'
  const dia = fmt({ weekday: 'long' }).format(desdeISO(iso))
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)} ${fechaCorta(iso)}`
}

// "10:30:00" -> "10:30"
export function horaCorta(hora) {
  return hora ? hora.slice(0, 5) : ''
}
