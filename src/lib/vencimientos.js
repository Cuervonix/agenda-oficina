// Cálculos de la pantalla Vencimientos: las próximas fechas de los que se
// repiten y el total de cada mes.
import { diasDelMes, iso } from './calendario.js'
import { sumarDias } from './fechas.js'

const MESES_POR_REPETICION = { mensual: 1, bimestral: 2, semestral: 6, anual: 12 }

// 'AAAA-MM' de una fecha 'AAAA-MM-DD'
export const mesDe = (fecha) => fecha.slice(0, 7)

// Suma meses a un 'AAAA-MM'
export function sumarMeses(mes, cantidad) {
  const [a, m] = mes.split('-').map(Number)
  const t = new Date(Date.UTC(a, m - 1 + cantidad, 1))
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`
}

export function primerDia(mes) {
  return `${mes}-01`
}

export function ultimoDia(mes) {
  const [a, m] = mes.split('-').map(Number)
  return iso(a, m, diasDelMes(a, m))
}

// La fecha que sigue a "fecha" para un vencimiento que se repite. Es la misma
// cuenta que hace la base al marcarlo pagado (función marcar_pagado): los
// mensuales vuelven al mismo día del mes y, si el mes es más corto, al
// último día. Devuelve null si no se repite.
export function siguienteFecha(v, fecha, ancla) {
  if (!v.repeticion || v.repeticion === 'unica') return null
  if (v.repeticion === 'personalizada' && v.repeticion_unidad === 'dias') {
    const n = Number(v.repeticion_cada)
    return n >= 1 ? sumarDias(fecha, n) : null
  }
  const meses = MESES_POR_REPETICION[v.repeticion] ?? Number(v.repeticion_cada)
  if (!(meses >= 1)) return null
  const mes = sumarMeses(mesDe(fecha), meses)
  const [a, m] = mes.split('-').map(Number)
  return iso(a, m, Math.min(ancla, diasDelMes(a, m)))
}

// Las próximas fechas de los pendientes que se repiten, hasta "hasta".
// Hoy cada uno tiene una sola fila: la siguiente se crea recién al marcar
// pagada la anterior. Estas "previstas" sirven para que el total de cada mes
// cuente todas las veces que vence algo en ese mes.
export function proyectar(pendientes, hasta) {
  const previstas = []
  for (const v of pendientes) {
    if (v.estado !== 'pendiente' || !v.repeticion || v.repeticion === 'unica') continue
    const ancla = v.dia_ancla || Number(v.fecha.slice(8, 10))
    let fecha = siguienteFecha(v, v.fecha, ancla)
    for (let vueltas = 0; fecha && fecha <= hasta && vueltas < 1000; vueltas++) {
      previstas.push({ ...v, id: `${v.id}@${fecha}`, origen: v, fecha, previsto: true })
      fecha = siguienteFecha(v, fecha, ancla)
    }
  }
  return previstas
}

// Total de cada mes, de todos los vencimientos (de todas las categorías,
// pagados y pendientes, incluidas las fechas previstas). Los que no tienen
// importe no se suman: se cuentan aparte.
export function totalesPorMes(filas) {
  const meses = new Map()
  for (const v of filas) {
    const mes = mesDe(v.fecha)
    if (!meses.has(mes)) meses.set(mes, { total: 0, pagado: 0, falta: 0, sinImporte: 0 })
    const t = meses.get(mes)
    if (v.monto === null || v.monto === undefined || v.monto === '') {
      t.sinImporte++
      continue
    }
    // Se suma en centavos para que no aparezcan decimales raros
    const centavos = Math.round(Number(v.monto) * 100)
    t.total += centavos
    if (v.estado === 'pagado') t.pagado += centavos
    else t.falta += centavos
  }
  for (const t of meses.values()) {
    t.total /= 100
    t.pagado /= 100
    t.falta /= 100
  }
  return meses
}

// Una fila sin repetir el mismo vencimiento (por si llega dos veces)
export function sinRepetidos(filas) {
  const vistos = new Map()
  for (const f of filas) vistos.set(f.id, f)
  return [...vistos.values()]
}
