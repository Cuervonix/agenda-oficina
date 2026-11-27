// Lee un monto escrito a mano. Acepta "1.250.000,50", "1250000,5", "$ 12.000" o "1250.5".
// Devuelve un número, null si está vacío, o NaN si no se entiende.
export function leerMonto(texto) {
  let t = String(texto ?? '')
    .trim()
    .replace(/\$/g, '')
    .replace(/\s/g, '')
  if (!t) return null
  if (t.includes(',')) {
    t = t.replace(/\./g, '').replace(',', '.')
  } else if ((t.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(t)) {
    // "1.250" o "1.250.000": los puntos separan miles
    t = t.replace(/\./g, '')
  }
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return NaN
  return Number(t)
}

// Muestra un monto para editarlo: 1250000.5 -> "1.250.000,5"
export function montoParaEditar(n) {
  if (n === null || n === undefined || n === '') return ''
  return new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(n))
}

// Completa "www.algo.com" como "https://www.algo.com"
export function normalizarLink(texto) {
  const t = String(texto ?? '').trim()
  if (!t) return null
  if (/^https?:\/\//i.test(t)) return t
  if (/^[\w-]+(\.[\w-]+)+/.test(t)) return `https://${t}`
  return t
}
