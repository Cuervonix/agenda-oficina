// Todas las consultas a la base de datos, en un solo lugar.
import { supabase } from './supabase.js'

function resultado({ data, error }) {
  if (error) throw error
  return data
}

// ---------- Eventos (citas, tareas, anotaciones, visitas, notas) ----------

export async function eventosDeHoy(hoy) {
  const [delDia, atrasadas] = await Promise.all([
    supabase
      .from('eventos')
      .select('*')
      .eq('fecha', hoy)
      .order('hora', { ascending: true, nullsFirst: false })
      .order('creado_en', { ascending: true }),
    supabase
      .from('eventos')
      .select('*')
      .in('tipo', ['tarea', 'recordatorio'])
      .eq('hecho', false)
      .lt('fecha', hoy)
      .order('fecha', { ascending: true }),
  ])
  return { delDia: resultado(delDia), atrasadas: resultado(atrasadas) }
}

export async function guardarEvento(ev) {
  const fila = {
    tipo: ev.tipo,
    titulo: ev.titulo.trim(),
    descripcion: ev.descripcion?.trim() || null,
    fecha: ev.fecha,
    hora: ev.hora || null,
  }
  if (ev.id) {
    return resultado(await supabase.from('eventos').update(fila).eq('id', ev.id).select().single())
  }
  return resultado(await supabase.from('eventos').insert(fila).select().single())
}

export async function marcarHecho(id, hecho) {
  return resultado(await supabase.from('eventos').update({ hecho }).eq('id', id))
}

export async function borrarEvento(id) {
  return resultado(await supabase.from('eventos').delete().eq('id', id))
}

// ---------- Vencimientos ----------

export async function vencimientosPendientesHasta(hasta) {
  return resultado(
    await supabase
      .from('vencimientos')
      .select('*, categorias(nombre)')
      .eq('estado', 'pendiente')
      .lte('fecha', hasta)
      .order('fecha', { ascending: true })
      .order('nombre', { ascending: true }),
  )
}

export async function listarVencimientos(estado) {
  if (estado === 'pagado') {
    return resultado(
      await supabase
        .from('vencimientos')
        .select('*')
        .eq('estado', 'pagado')
        .order('fecha', { ascending: false })
        .limit(300),
    )
  }
  return resultado(
    await supabase
      .from('vencimientos')
      .select('*')
      .eq('estado', 'pendiente')
      .order('fecha', { ascending: true })
      .order('nombre', { ascending: true }),
  )
}

// Los pagados entre dos fechas (para el total de cada mes)
export async function vencimientosPagadosEntre(desde, hasta) {
  return todasLasFilas(() =>
    supabase
      .from('vencimientos')
      .select('id, fecha, monto, estado')
      .eq('estado', 'pagado')
      .gte('fecha', desde)
      .lte('fecha', hasta)
      .order('fecha', { ascending: true })
      .order('id', { ascending: true }),
  )
}

export async function guardarVencimiento(v) {
  const fila = {
    nombre: v.nombre.trim(),
    categoria_id: v.categoria_id || null,
    fecha: v.fecha,
    repeticion: v.repeticion,
    repeticion_cada: v.repeticion === 'personalizada' ? v.repeticion_cada : null,
    repeticion_unidad: v.repeticion === 'personalizada' ? v.repeticion_unidad : null,
    monto: v.monto,
    link_pago: v.link_pago || null,
    nro_cliente: v.nro_cliente?.trim() || null,
    notas: v.notas?.trim() || null,
  }
  if (v.id) {
    return resultado(await supabase.from('vencimientos').update(fila).eq('id', v.id).select().single())
  }
  return resultado(await supabase.from('vencimientos').insert(fila).select().single())
}

export async function borrarVencimiento(id) {
  return resultado(await supabase.from('vencimientos').delete().eq('id', id))
}

// ---------- Categorías ----------

export async function listarCategorias() {
  return resultado(
    await supabase
      .from('categorias')
      // Con '*' sigue andando aunque todavía no se haya corrido el SQL 005 (color)
      .select('*')
      .order('orden', { ascending: true })
      .order('nombre', { ascending: true }),
  )
}

export async function crearCategoria(nombre, padreId, orden) {
  return resultado(
    await supabase
      .from('categorias')
      .insert({ nombre: nombre.trim(), padre_id: padreId || null, orden })
      .select()
      .single(),
  )
}

export async function renombrarCategoria(id, nombre) {
  return resultado(await supabase.from('categorias').update({ nombre: nombre.trim() }).eq('id', id))
}

export async function cambiarColorCategoria(id, color) {
  return resultado(await supabase.from('categorias').update({ color: color || null }).eq('id', id))
}

export async function borrarCategoria(id) {
  return resultado(await supabase.from('categorias').delete().eq('id', id))
}

export async function contarVencimientosEn(categoriaIds) {
  const { count, error } = await supabase
    .from('vencimientos')
    .select('id', { count: 'exact', head: true })
    .in('categoria_id', categoriaIds)
  if (error) throw error
  return count ?? 0
}

export async function marcarPagado(id) {
  return resultado(await supabase.rpc('marcar_pagado', { p_id: id }))
}

export async function deshacerPago(id) {
  return resultado(await supabase.rpc('deshacer_pago', { p_id: id }))
}

// ---------- Recordatorios (los de la sección "Recordatorios", con mail) ----------

export async function listarRecordatorios(estado) {
  let q = supabase.from('recordatorios').select('*').eq('estado', estado)
  q =
    estado === 'hecho'
      ? q.order('hecho_en', { ascending: false }).limit(300)
      : q.order('fecha', { ascending: true }).order('hora', { ascending: true, nullsFirst: true })
  return resultado(await q)
}

// Pendientes hasta 60 días adelante (el aviso más anticipado posible):
// la pantalla Hoy después filtra los que corresponde mostrar.
export async function recordatoriosPendientesHasta(hasta) {
  return resultado(
    await supabase
      .from('recordatorios')
      .select('*')
      .eq('estado', 'pendiente')
      .lte('fecha', hasta)
      .order('fecha', { ascending: true })
      .order('hora', { ascending: true, nullsFirst: true }),
  )
}

export async function guardarRecordatorio(r) {
  const fila = {
    titulo: r.titulo.trim(),
    detalle: r.detalle?.trim() || null,
    fecha: r.fecha,
    hora: r.hora || null,
    repeticion: r.repeticion,
    dias_aviso: r.dias_aviso,
  }
  if (r.id) {
    return resultado(await supabase.from('recordatorios').update(fila).eq('id', r.id).select().single())
  }
  return resultado(await supabase.from('recordatorios').insert(fila).select().single())
}

export async function borrarRecordatorio(id) {
  return resultado(await supabase.from('recordatorios').delete().eq('id', id))
}

export async function marcarRecordatorioHecho(id) {
  return resultado(await supabase.rpc('marcar_recordatorio_hecho', { p_id: id }))
}

export async function deshacerRecordatorio(id) {
  return resultado(await supabase.rpc('deshacer_recordatorio', { p_id: id }))
}

// ---------- Caja diaria ----------

export const CUENTAS = { efectivo: 'Efectivo', mercadopago: 'Mercado Pago' }

export async function saldosIniciales() {
  return resultado(await supabase.from('caja_saldo_inicial').select('*'))
}

export async function guardarSaldosIniciales({ efectivo, mercadopago, desde }) {
  return resultado(
    await supabase.from('caja_saldo_inicial').upsert(
      [
        { cuenta: 'efectivo', monto: efectivo, desde },
        { cuenta: 'mercadopago', monto: mercadopago, desde },
      ],
      { onConflict: 'cuenta' },
    ),
  )
}

// Devuelve { efectivo: {saldo_inicial, ingresos, egresos, saldo_final}, mercadopago: {...} }
export async function resumenCaja(fechaDelMes) {
  const filas = resultado(await supabase.rpc('resumen_caja', { p_mes: fechaDelMes }))
  const r = {}
  for (const f of filas) {
    r[f.cuenta] = {
      saldo_inicial: Number(f.saldo_inicial),
      ingresos: Number(f.ingresos),
      egresos: Number(f.egresos),
      saldo_final: Number(f.saldo_final),
    }
  }
  return r
}

export async function movimientosEntre(desde, hasta) {
  return resultado(
    await supabase
      .from('caja_movimientos')
      .select('*')
      .gte('fecha', desde)
      .lte('fecha', hasta)
      .order('fecha', { ascending: false })
      .order('creado_en', { ascending: false }),
  )
}

export async function guardarMovimiento(m) {
  const fila = {
    fecha: m.fecha,
    tipo: m.tipo,
    cuenta: m.cuenta,
    monto: m.monto,
    concepto: m.concepto.trim(),
  }
  if (m.id) {
    return resultado(await supabase.from('caja_movimientos').update(fila).eq('id', m.id).select().single())
  }
  return resultado(await supabase.from('caja_movimientos').insert(fila).select().single())
}

export async function borrarMovimiento(id) {
  return resultado(await supabase.from('caja_movimientos').delete().eq('id', id))
}

// ---------- Ajustes de los avisos por mail ----------

export async function leerConfiguracion() {
  return resultado(await supabase.from('configuracion').select('dias_previos, aviso_mismo_dia').eq('id', 1).single())
}

export async function guardarConfiguracion({ dias_previos, aviso_mismo_dia }) {
  return resultado(await supabase.from('configuracion').update({ dias_previos, aviso_mismo_dia }).eq('id', 1))
}

export async function listarMiembros() {
  return resultado(
    await supabase
      .from('miembros')
      .select('user_id, nombre, email, email_avisos, recibe_avisos')
      .order('nombre', { ascending: true }),
  )
}

export async function guardarAvisosDeMiembro(userId, { email_avisos, recibe_avisos }) {
  return resultado(
    await supabase
      .from('miembros')
      .update({ email_avisos: email_avisos?.trim() || null, recibe_avisos })
      .eq('user_id', userId),
  )
}

// Los últimos mails mandados, de vencimientos y de recordatorios juntos:
// [{ clave, origen, titulo, dias_antes, fecha, enviado_en }]
export async function ultimosAvisos(cantidad = 8) {
  const [venc, rec] = await Promise.all([
    supabase
      .from('avisos_enviados')
      .select('id, tipo, dias_antes, fecha_vencimiento, enviado_en, vencimientos(nombre)')
      .order('enviado_en', { ascending: false })
      .limit(cantidad),
    supabase
      .from('avisos_recordatorios')
      .select('id, dias_antes, fecha, enviado_en, recordatorios(titulo)')
      .order('enviado_en', { ascending: false })
      .limit(cantidad),
  ])
  const lista = [
    ...resultado(venc).map((a) => ({
      clave: `v${a.id}`,
      origen: 'vencimiento',
      titulo: a.vencimientos?.nombre ?? 'Vencimiento borrado',
      dias_antes: a.dias_antes ?? (a.tipo === 'mismo_dia' ? 0 : null),
      fecha: a.fecha_vencimiento,
      enviado_en: a.enviado_en,
    })),
    ...resultado(rec).map((a) => ({
      clave: `r${a.id}`,
      origen: 'recordatorio',
      titulo: a.recordatorios?.titulo ?? 'Recordatorio borrado',
      dias_antes: a.dias_antes,
      fecha: a.fecha,
      enviado_en: a.enviado_en,
    })),
  ]
  return lista.sort((a, b) => b.enviado_en.localeCompare(a.enviado_en)).slice(0, cantidad)
}

// ---------- Calendario y buscador ----------

// Trae todas las filas aunque sean más de 1000 (el máximo por pedido)
async function todasLasFilas(armarConsulta) {
  const tam = 1000
  const filas = []
  for (let desde = 0; ; desde += tam) {
    const { data, error } = await armarConsulta().range(desde, desde + tam - 1)
    if (error) throw error
    filas.push(...data)
    if (data.length < tam) return filas
  }
}

export async function agendaEntre(desde, hasta) {
  const [eventos, vencimientos, recordatorios] = await Promise.all([
    todasLasFilas(() =>
      supabase
        .from('eventos')
        .select('id, tipo, titulo, descripcion, fecha, hora, hecho')
        .gte('fecha', desde)
        .lte('fecha', hasta)
        .order('fecha', { ascending: true })
        .order('hora', { ascending: true, nullsFirst: false })
        .order('id', { ascending: true }),
    ),
    todasLasFilas(() =>
      supabase
        .from('vencimientos')
        .select('*, categorias(nombre)')
        .gte('fecha', desde)
        .lte('fecha', hasta)
        .order('fecha', { ascending: true })
        .order('id', { ascending: true }),
    ),
    todasLasFilas(() =>
      supabase
        .from('recordatorios')
        .select('*')
        .gte('fecha', desde)
        .lte('fecha', hasta)
        .order('fecha', { ascending: true })
        .order('hora', { ascending: true, nullsFirst: true })
        .order('id', { ascending: true }),
    ),
  ])
  return { eventos, vencimientos, recordatorios }
}

export async function buscar(texto) {
  return resultado(await supabase.rpc('buscar', { q: texto }))
}

// ---------- Mensajes de error entendibles ----------

export function mensajeDeError(error) {
  const m = (error?.message || '').toLowerCase()
  if (m.includes('fetch') || m.includes('network')) return 'No hay conexión. Revisá internet y probá de nuevo.'
  if (m.includes('jwt') || m.includes('permission')) return 'Tu sesión venció. Salí y volvé a entrar.'
  if (error?.message && /[áéíóúñ]/i.test(error.message)) return error.message
  return 'Algo salió mal. Probá de nuevo en un momento.'
}
