// Cálculos y textos de los recordatorios (los de la sección "Recordatorios").
import { diasEntre, sumarDias } from './fechas.js'

export const REPETICIONES = [
  { valor: 'unica', nombre: 'Una sola vez' },
  { valor: 'diaria', nombre: 'Todos los días' },
  { valor: 'semanal', nombre: 'Todas las semanas' },
  { valor: 'mensual', nombre: 'Todos los meses' },
  { valor: 'anual', nombre: 'Todos los años' },
]

// Días de aviso que se pueden elegir (0 = el mismo día), de mayor a menor.
export const OPCIONES_AVISO = [30, 15, 7, 5, 3, 2, 1, 0]

// Cuántos días antes como máximo tiene sentido avisar según la repetición
// (por ejemplo, no se puede avisar 7 días antes de algo que es todos los días).
export function maximoAviso(repeticion) {
  switch (repeticion) {
    case 'diaria':
      return 0
    case 'semanal':
      return 5
    case 'mensual':
      return 15
    default:
      return 60
  }
}

export function textoRepeticion(repeticion) {
  if (!repeticion || repeticion === 'unica') return null
  return REPETICIONES.find((r) => r.valor === repeticion)?.nombre ?? null
}

export function nombreDia(n) {
  if (n === 0) return 'el mismo día'
  return n === 1 ? '1 día antes' : `${n} días antes`
}

function listaEnTexto(partes) {
  if (partes.length <= 1) return partes.join('')
  return `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`
}

// "Mail 3 y 1 día antes y el mismo día" / "Sin mail"
export function textoAvisos(dias) {
  const lista = [...(dias ?? [])].sort((a, b) => b - a)
  if (lista.length === 0) return 'Sin mail'
  const previos = lista.filter((n) => n > 0)
  const partes = []
  if (previos.length) {
    const numeros = listaEnTexto(previos.map(String))
    partes.push(`${numeros} ${previos.length === 1 && previos[0] === 1 ? 'día' : 'días'} antes`)
  }
  if (lista.includes(0)) partes.push('el mismo día')
  return `Mail ${partes.join(' y ')}`
}

// ¿Tiene que aparecer hoy en la pantalla Hoy? Sí si es de hoy, si quedó
// atrasado o si ya empezó su período de aviso ("faltan 3 días").
export function seMuestraHoy(r, hoy) {
  const faltan = diasEntre(hoy, r.fecha)
  if (faltan <= 0) return true
  const mayor = Math.max(-1, ...(r.dias_aviso ?? []))
  return faltan <= mayor
}

// Qué días va a llegar mail, con la misma regla que el programa de avisos:
// cada día le toca el aviso elegido más chico que sea mayor o igual a los días
// que faltan, y cada aviso se manda una sola vez. (Si se carga tarde, el aviso
// más anticipado sale el primer día posible.)
export function fechasDeAviso(fecha, elegidos, hoy) {
  if (!fecha || fecha < hoy || elegidos.length === 0) return []
  const asc = [...elegidos].sort((a, b) => a - b)
  const mandados = new Set()
  const fechas = []
  let d = sumarDias(fecha, -asc.at(-1))
  if (d < hoy) d = hoy
  while (d <= fecha) {
    const momento = asc.find((n) => n >= diasEntre(d, fecha))
    if (momento !== undefined && !mandados.has(momento)) {
      mandados.add(momento)
      fechas.push(d)
    }
    d = sumarDias(d, 1)
  }
  return fechas
}

// "Hoy", "Faltan 3 días", "Era para ayer", "Era para hace 4 días"
export function textoCuando(fecha, hoy) {
  const d = diasEntre(hoy, fecha)
  if (d === 0) return 'Hoy'
  if (d === 1) return 'Mañana'
  if (d > 1) return `Faltan ${d} días`
  if (d === -1) return 'Era para ayer'
  return `Era para hace ${-d} días`
}
