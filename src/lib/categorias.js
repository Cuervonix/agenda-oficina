// Ayudas para trabajar con categorías y subcategorías.

export function armarArbol(categorias) {
  const porId = new Map(categorias.map((c) => [c.id, c]))
  const raices = categorias.filter((c) => !c.padre_id || !porId.has(c.padre_id))
  const hijas = (id) => categorias.filter((c) => c.padre_id === id)

  // Categoría principal de una categoría (si es subcategoría, la de arriba)
  const raizDe = (id) => {
    const c = porId.get(id)
    if (!c) return null
    return c.padre_id && porId.has(c.padre_id) ? porId.get(c.padre_id) : c
  }

  // "Servicios / Casas"
  const rutaDe = (id) => {
    const c = porId.get(id)
    if (!c) return null
    const padre = c.padre_id ? porId.get(c.padre_id) : null
    return padre ? `${padre.nombre} / ${c.nombre}` : c.nombre
  }

  return { porId, raices, hijas, raizDe, rutaDe }
}

export const REPETICIONES = [
  { valor: 'unica', nombre: 'Una sola vez' },
  { valor: 'mensual', nombre: 'Todos los meses' },
  { valor: 'bimestral', nombre: 'Cada 2 meses' },
  { valor: 'semestral', nombre: 'Cada 6 meses' },
  { valor: 'anual', nombre: 'Todos los años' },
  { valor: 'personalizada', nombre: 'Otra (elegir cada cuánto)' },
]

export function textoRepeticion(v) {
  switch (v.repeticion) {
    case 'mensual':
      return 'Mensual'
    case 'bimestral':
      return 'Cada 2 meses'
    case 'semestral':
      return 'Cada 6 meses'
    case 'anual':
      return 'Anual'
    case 'personalizada': {
      const n = v.repeticion_cada
      const u = v.repeticion_unidad === 'dias' ? (n === 1 ? 'día' : 'días') : n === 1 ? 'mes' : 'meses'
      return `Cada ${n} ${u}`
    }
    default:
      return null
  }
}
