// Los tipos de cosas que se cargan en la agenda, con su nombre y su color.
export const TIPOS = {
  cita: {
    nombre: 'Cita',
    color: 'var(--t-cita)',
    ejemplo: 'Ej.: Reunión con Álvarez',
    agregado: 'Cita agregada.',
  },
  visita: {
    nombre: 'Visita de cliente',
    color: 'var(--t-visita)',
    ejemplo: 'Ej.: Visita a la casa de calle Mitre',
    agregado: 'Visita agregada.',
  },
  tarea: {
    nombre: 'Tarea',
    color: 'var(--t-tarea)',
    ejemplo: 'Ej.: Llamar al escribano',
    agregado: 'Tarea agregada.',
  },
  recordatorio: {
    nombre: 'Recordatorio',
    color: 'var(--t-recordatorio)',
    ejemplo: 'Ej.: Pasar a buscar las llaves',
    agregado: 'Recordatorio agregado.',
  },
  nota: {
    nombre: 'Nota',
    color: 'var(--t-nota)',
    ejemplo: 'Ej.: El cliente prefiere que lo llamen a la tarde',
    agregado: 'Nota agregada.',
  },
}

export const ORDEN_TIPOS = ['tarea', 'recordatorio', 'cita', 'visita', 'nota']

export const COLOR_VENCIMIENTO = 'var(--t-vencimiento)'

// Color y nombre de cada tipo, incluidos los vencimientos
export const COLORES = {
  ...Object.fromEntries(Object.entries(TIPOS).map(([k, v]) => [k, v.color])),
  vencimiento: COLOR_VENCIMIENTO,
}
export const NOMBRES = {
  ...Object.fromEntries(Object.entries(TIPOS).map(([k, v]) => [k, v.nombre])),
  vencimiento: 'Vencimiento',
}
export const ORDEN_LEYENDA = ['cita', 'visita', 'tarea', 'recordatorio', 'nota', 'vencimiento']
