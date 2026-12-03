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
  // "Anotación": lo del día, con casilla y sin mails. Por dentro se sigue
  // guardando como 'recordatorio' (así se llamaba antes). No confundir con los
  // RECORDATORIOS de la sección nueva, que viven en su propia tabla y mandan mails.
  recordatorio: {
    nombre: 'Anotación',
    color: 'var(--t-recordatorio)',
    ejemplo: 'Ej.: Hoy ordenamos los papeles de la venta',
    agregado: 'Anotación agregada.',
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

// Los de la sección "Recordatorios" (con aviso por mail). Su clave es
// 'recordatorio_mail' para no chocar con las anotaciones.
export const COLOR_RECORDATORIO = 'var(--t-aviso)'

// Color y nombre de cada tipo, incluidos los vencimientos y los recordatorios
export const COLORES = {
  ...Object.fromEntries(Object.entries(TIPOS).map(([k, v]) => [k, v.color])),
  vencimiento: COLOR_VENCIMIENTO,
  recordatorio_mail: COLOR_RECORDATORIO,
}
export const NOMBRES = {
  ...Object.fromEntries(Object.entries(TIPOS).map(([k, v]) => [k, v.nombre])),
  vencimiento: 'Vencimiento',
  recordatorio_mail: 'Recordatorio',
}
export const ORDEN_LEYENDA = ['cita', 'visita', 'tarea', 'recordatorio', 'nota', 'recordatorio_mail', 'vencimiento']
