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

  // 'Servicios / Casas'
  const rutaDe = (id) => {
    const c = porId.get(id)
    if (!c) return null
    const padre = c.padre_id ? porId.get(c.padre_id) : null
    return padre ? `${padre.nombre} / ${c.nombre}` : c.nombre
  }

  // Color de una categoría: el suyo o, si no tiene, el de la categoría de arriba
  const colorDe = (id) => {
    const c = porId.get(id)
    if (!c) return COLOR_SIN_CATEGORIA
    return colorValido(c.color) || colorValido(raizDe(id)?.color) || COLOR_NEUTRO
  }

  return { porId, raices, hijas, raizDe, rutaDe, colorDe }
}

// Colores para elegir en 'Editar categorías'. Todos oscuros, legibles sobre
// beige y con letra clara encima. Ninguno es verde: el verde es 'pagado'.
export const PALETA_CATEGORIAS = [
  { color: '#7a4b2a', nombre: 'Cuero' },
  { color: '#a8561c', nombre: 'Calabaza' },
  { color: '#7a2e4f', nombre: 'Bordó' },
  { color: '#3d4f94', nombre: 'Índigo' },
  { color: '#24487a', nombre: 'Azul' },
  { color: '#6e4167', nombre: 'Ciruela' },
  { color: '#8a6413', nombre: 'Ocre' },
  { color: '#16606e', nombre: 'Petróleo' },
  { color: '#5b6474', nombre: 'Pizarra' },
  { color: '#a33a2c', nombre: 'Ladrillo' },
]

// Para las categorías que todavía no tienen color elegido
export const COLOR_NEUTRO = '#a8977a'
export const COLOR_SIN_CATEGORIA = '#c4b597'

// Solo deja pasar colores escritos como #rrggbb
export function colorValido(c) {
  return typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : null
}

export const REPETICIONES = [
  { valor: 'unica', nombre: 'Una sola vez' }, // la que viene elegida al cargar uno nuevo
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
