// Formato de plata argentino: $ 1.250.000,50
const formato = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function pesos(valor) {
  if (valor === null || valor === undefined || valor === '') return ''
  return formato.format(Number(valor)).replace(/ /g, ' ')
}

// Solo deja pasar links web normales (evita links raros o peligrosos)
export function linkSeguro(url) {
  if (!url) return null
  const limpio = String(url).trim()
  return /^https?:\/\//i.test(limpio) ? limpio : null
}
