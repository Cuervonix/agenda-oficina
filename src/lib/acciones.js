// Acciones que se usan desde varias pantallas.
import {
  deshacerPago,
  deshacerRecordatorio,
  marcarHecho,
  marcarPagado,
  marcarRecordatorioHecho,
  mensajeDeError,
} from './datos.js'

// Tilda un recordatorio (o lo destilda si ya estaba hecho), con "Deshacer".
export async function tildarRecordatorio(r, { recargar, avisar }) {
  try {
    if (r.estado === 'hecho') {
      await deshacerRecordatorio(r.id)
      avisar({ texto: `"${r.titulo}" volvió a pendiente.` })
    } else {
      const siguiente = await marcarRecordatorioHecho(r.id)
      avisar({
        texto: siguiente ? `"${r.titulo}" quedó hecho y se agendó el próximo.` : `"${r.titulo}" quedó hecho.`,
        accion: {
          nombre: 'Deshacer',
          hacer: async () => {
            try {
              await deshacerRecordatorio(r.id)
            } catch (e) {
              avisar({ texto: mensajeDeError(e) })
            }
            recargar()
          },
        },
      })
    }
  } catch (e) {
    avisar({ texto: mensajeDeError(e) })
  }
  recargar()
}

// Marca un vencimiento como pagado y muestra un aviso con "Deshacer".
export async function pagarConDeshacer(v, { recargar, avisar }) {
  try {
    const siguiente = await marcarPagado(v.id)
    avisar({
      texto: siguiente ? `"${v.nombre}" quedó pagado y se agendó el próximo.` : `"${v.nombre}" quedó pagado.`,
      accion: {
        nombre: 'Deshacer',
        hacer: async () => {
          try {
            await deshacerPago(v.id)
          } catch (e) {
            avisar({ texto: mensajeDeError(e) })
          }
          recargar()
        },
      },
    })
  } catch (e) {
    avisar({ texto: mensajeDeError(e) })
  }
  recargar()
}

// Tilda o destilda una tarea.
export async function tildarTarea(tarea, { recargar, avisar }) {
  try {
    await marcarHecho(tarea.id, !tarea.hecho)
  } catch (e) {
    avisar({ texto: mensajeDeError(e) })
  }
  recargar()
}
