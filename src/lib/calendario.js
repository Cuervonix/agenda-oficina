// Cálculos del calendario (semanas que empiezan el lunes, como en Argentina).
import { aISO } from './fechas.js'

export const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]
export const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
export const DIAS_SEMANA_CORTO = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

export function diasDelMes(anio, mes) {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate()
}

export function partes(iso) {
  const [anio, mes, dia] = iso.split('-').map(Number)
  return { anio, mes, dia }
}

export function iso(anio, mes, dia) {
  return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

// Lista de semanas (cada una con 7 fechas) que cubren el mes completo
export function semanasDelMes(anio, mes) {
  const primero = new Date(Date.UTC(anio, mes - 1, 1, 12))
  const corrimiento = (primero.getUTCDay() + 6) % 7 // 0 = lunes
  const d = new Date(primero)
  d.setUTCDate(1 - corrimiento)
  const semanas = []
  do {
    const semana = []
    for (let i = 0; i < 7; i++) {
      semana.push(aISO(d))
      d.setUTCDate(d.getUTCDate() + 1)
    }
    semanas.push(semana)
  } while (d.getUTCMonth() === mes - 1 && d.getUTCFullYear() === anio)
  return semanas
}

// Mismo día en otro mes (si no existe, el último día de ese mes)
export function moverMes(fecha, delta) {
  const { anio, mes, dia } = partes(fecha)
  const t = new Date(Date.UTC(anio, mes - 1 + delta, 1, 12))
  const na = t.getUTCFullYear()
  const nm = t.getUTCMonth() + 1
  return iso(na, nm, Math.min(dia, diasDelMes(na, nm)))
}

export function moverAnio(fecha, delta) {
  return moverMes(fecha, delta * 12)
}
