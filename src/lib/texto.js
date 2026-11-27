// Herramientas de texto: comparar sin tildes y resaltar lo buscado.

export function sinTildes(texto) {
  return (texto || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

// Divide un texto en { antes, encontrado, despues } según la búsqueda,
// sin importar tildes ni mayúsculas ("alvarez" encuentra "Álvarez").
export function partirCoincidencia(texto, busqueda) {
  const q = sinTildes(busqueda).trim()
  if (!texto || !q) return null
  const letras = [...texto]
  const planas = letras.map((l) => sinTildes(l))
  const plano = planas.join('')
  const pos = plano.indexOf(q)
  if (pos < 0) return null

  let acumulado = 0
  let ini = -1
  let fin = letras.length
  for (let k = 0; k < letras.length; k++) {
    if (ini < 0 && acumulado >= pos) ini = k
    acumulado += planas[k].length
    if (ini >= 0 && acumulado >= pos + q.length) {
      fin = k + 1
      break
    }
  }
  if (ini < 0) return null
  return {
    antes: letras.slice(0, ini).join(''),
    encontrado: letras.slice(ini, fin).join(''),
    despues: letras.slice(fin).join(''),
  }
}
