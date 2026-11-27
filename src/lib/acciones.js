// Acciones que se usan desde varias pantallas.
import { deshacerPago, marcarHecho, marcarPagado, mensajeDeError } from './datos.js'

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
