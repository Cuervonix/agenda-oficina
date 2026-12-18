// Programa que corre todos los días en GitHub Actions y manda por mail los
// avisos de vencimientos y de recordatorios.
//
// IMPORTANTE: el repositorio es público y lo que este programa escribe en
// pantalla (el "log") lo puede ver cualquiera. Por eso NUNCA se escriben
// nombres, montos, links ni mails: solo cantidades.
//
// Todas las claves llegan desde los Secrets de GitHub, nunca desde el código.

import { createClient } from '@supabase/supabase-js'
import nodemailer from 'nodemailer'

const ZONA = 'America/Argentina/Buenos_Aires'
const { SUPABASE_URL, SUPABASE_SECRET_KEY, GMAIL_USER, GMAIL_APP_PASSWORD } = process.env
const APP_URL = (process.env.APP_URL || '').trim()
const MODO = (process.env.MODO || 'normal').trim()

const faltan = Object.entries({ SUPABASE_URL, SUPABASE_SECRET_KEY, GMAIL_USER, GMAIL_APP_PASSWORD })
  .filter(([, valor]) => !valor)
  .map(([nombre]) => nombre)
if (faltan.length) {
  console.error(`Faltan estos Secrets en GitHub: ${faltan.join(', ')}`)
  process.exit(1)
}

// ---------- Fechas (siempre en hora de Argentina) ----------

function hoyISO() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(),
  )
}
function sumarDias(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
function diasEntre(desde, hasta) {
  return Math.round((Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) / 86400000)
}
// "lunes 7 de diciembre"
function fechaLarga(iso) {
  return new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date(`${iso}T12:00:00Z`),
  )
}
function fechaCorta(iso) {
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

// ---------- Plata, links y texto ----------

const formatoPesos = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
function pesos(valor) {
  return formatoPesos.format(Number(valor)).replace(/ /g, ' ')
}
function linkSeguro(url) {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}
function html(texto) {
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// Los alias de Gmail con "+" (mail+mama@gmail.com) llegan a la misma casilla
// que mail@gmail.com. Para no mandar el mismo aviso dos veces a la misma
// casilla, se agrupan por la dirección "real".
function casillaReal(email) {
  const limpio = email.trim().toLowerCase()
  const arroba = limpio.lastIndexOf('@')
  if (arroba < 1) return limpio
  let usuario = limpio.slice(0, arroba).split('+')[0]
  let dominio = limpio.slice(arroba + 1)
  if (dominio === 'gmail.com' || dominio === 'googlemail.com') {
    usuario = usuario.replace(/\./g, '')
    dominio = 'gmail.com'
  }
  return `${usuario}@${dominio}`
}

// ---------- Armado del mail ----------

// "Servicios / Casas" y el color de la categoría (el suyo o el de la de arriba)
function datosDeCategoria(id, categorias) {
  const c = categorias.get(id)
  if (!c) return null
  const padre = c.padre_id ? categorias.get(c.padre_id) : null
  const valido = (x) => (typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) ? x : null)
  return {
    nombre: padre ? `${padre.nombre} / ${c.nombre}` : c.nombre,
    color: valido(c.color) || valido(padre?.color),
  }
}

function armarMail(v, dias, categorias) {
  const fecha = fechaCorta(v.fecha)
  const tieneMonto = v.monto !== null && v.monto !== undefined
  const link = v.link_pago ? linkSeguro(v.link_pago) : null

  let asunto
  let frase
  if (dias === 0) {
    asunto = `Hoy vence: ${v.nombre}`
    frase = `Hoy vence ${v.nombre}${tieneMonto ? ` (monto ${pesos(v.monto)})` : ''}.`
  } else {
    const cuantos = dias === 1 ? 'Falta 1 día' : `Faltan ${dias} días`
    asunto = `${cuantos}: ${v.nombre}`
    frase = `${cuantos} para el vencimiento de ${v.nombre} (vence el ${fecha}${tieneMonto ? `, monto ${pesos(v.monto)}` : ''}).`
  }

  const extras = []
  const categoria = datosDeCategoria(v.categoria_id, categorias)
  if (categoria) extras.push(['Categoría', categoria.nombre])
  if (v.nro_cliente) extras.push(['Usuario o nro. de cliente', v.nro_cliente])
  if (v.notas) extras.push(['Notas', v.notas])

  const texto = [
    frase,
    link ? `Acá tenés el link para pagar: ${link}` : 'No tiene link de pago cargado.',
    '',
    ...extras.map(([k, val]) => `${k}: ${val}`),
    '',
    'Figura sin pagar en la agenda. Cuando lo paguen, márquenlo como pagado y no llegan más avisos.',
    APP_URL ? `Abrir la agenda: ${APP_URL}` : '',
  ]
    .filter((l, i, arr) => l !== '' || arr[i - 1] !== '')
    .join('\n')

  const color = dias === 0 ? '#a33a2c' : '#1d4536'
  const cuerpo = `<!doctype html>
<html lang="es-AR"><body style="margin:0;padding:24px;background:#dfcfb2;font-family:Arial,Helvetica,sans-serif;color:#1a2b45;">
<div style="max-width:560px;margin:0 auto;background:#faf6ef;border-radius:14px;padding:28px;border-top:6px solid ${color};">
<p style="margin:0 0 18px;font-size:19px;line-height:1.5;">${html(frase)}</p>
${
  link
    ? `<p style="margin:0 0 22px;"><a href="${html(link)}" style="display:inline-block;background:#1d4536;color:#ffffff;text-decoration:none;font-weight:bold;font-size:17px;padding:13px 22px;border-radius:10px;">Ir a pagar</a></p>
<p style="margin:0 0 22px;font-size:14px;color:#4a566b;word-break:break-all;">Acá tenés el link para pagar: <a href="${html(link)}" style="color:#24487a;">${html(link)}</a></p>`
    : `<p style="margin:0 0 22px;font-size:16px;color:#4a566b;">No tiene link de pago cargado.</p>`
}
${
  extras.length
    ? `<table style="border-collapse:collapse;margin:0 0 22px;font-size:16px;">${extras
        .map(
          ([k, val]) =>
            `<tr><td style="padding:4px 16px 4px 0;color:#4a566b;vertical-align:top;">${html(k)}</td><td style="padding:4px 0;">${
              k === 'Categoría' && categoria?.color
                ? `<span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${categoria.color};margin-right:8px;vertical-align:-1px;"></span>`
                : ''
            }${html(val).replace(/\n/g, '<br>')}</td></tr>`,
        )
        .join('')}</table>`
    : ''
}
<p style="margin:0;font-size:15px;color:#4a566b;">Figura sin pagar en la agenda. Cuando lo paguen, márquenlo como pagado y no llegan más avisos.${
    APP_URL ? ` <a href="${html(APP_URL)}" style="color:#24487a;">Abrir la agenda</a>` : ''
  }</p>
</div></body></html>`

  return { asunto, texto, cuerpo }
}

const REPETICIONES = {
  diaria: 'Se repite todos los días',
  semanal: 'Se repite todas las semanas',
  mensual: 'Se repite todos los meses',
  anual: 'Se repite todos los años',
}

function armarMailRecordatorio(r, dias) {
  const cuando = fechaLarga(r.fecha) + (r.hora ? `, a las ${r.hora.slice(0, 5)} hs` : '')

  let asunto
  let frase
  if (dias === 0) {
    asunto = `Hoy: ${r.titulo}`
    frase = `Recordá que hoy tenés pendiente: ${r.titulo}.`
  } else {
    const cuantos = dias === 1 ? 'Mañana' : `Faltan ${dias} días`
    asunto = `${cuantos}: ${r.titulo}`
    frase = `${dias === 1 ? 'Recordá que mañana' : `Recordá que en ${dias} días`} tenés pendiente: ${r.titulo}.`
  }

  const extras = [['Cuándo', cuando]]
  if (REPETICIONES[r.repeticion]) extras.push(['Repetición', REPETICIONES[r.repeticion]])
  if (r.detalle) extras.push(['Detalles', r.detalle])

  const pie = 'Cuando esté hecho, tildalo en la agenda y no llegan más avisos.'
  const texto = [
    frase,
    '',
    ...extras.map(([k, val]) => `${k}: ${val}`),
    '',
    pie,
    APP_URL ? `Abrir la agenda: ${APP_URL}` : '',
  ]
    .filter((l, i, arr) => l !== '' || arr[i - 1] !== '')
    .join('\n')

  const cuerpo = `<!doctype html>
<html lang="es-AR"><body style="margin:0;padding:24px;background:#dfcfb2;font-family:Arial,Helvetica,sans-serif;color:#1a2b45;">
<div style="max-width:560px;margin:0 auto;background:#faf6ef;border-radius:14px;padding:28px;border-top:6px solid #16606e;">
<p style="margin:0 0 6px;font-size:14px;font-weight:bold;color:#16606e;">Recordatorio</p>
<p style="margin:0 0 18px;font-size:21px;line-height:1.45;">${html(frase)}</p>
<table style="border-collapse:collapse;margin:0 0 22px;font-size:16px;">${extras
    .map(
      ([k, val]) =>
        `<tr><td style="padding:4px 16px 4px 0;color:#4a566b;vertical-align:top;">${html(k)}</td><td style="padding:4px 0;">${html(val).replace(/\n/g, '<br>')}</td></tr>`,
    )
    .join('')}</table>
<p style="margin:0;font-size:15px;color:#4a566b;">${html(pie)}${
    APP_URL ? ` <a href="${html(APP_URL)}" style="color:#24487a;">Abrir la agenda</a>` : ''
  }</p>
</div></body></html>`

  return { asunto, texto, cuerpo }
}

// ---------- Programa principal ----------

const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const correo = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
})

function fallar(texto, error) {
  console.error(`${texto}${error?.code ? ` (código ${error.code})` : ''}${error?.message ? `: ${error.message}` : ''}`)
  process.exit(1)
}

async function main() {
  const hoy = hoyISO()
  console.log(`Fecha en Argentina: ${hoy}. Modo: ${MODO}.`)

  // Esta consulta, además, mantiene despierto al proyecto de Supabase.
  const { data: config, error: errConfig } = await supabase.from('configuracion').select('*').eq('id', 1).single()
  if (errConfig) fallar('No se pudo leer la configuración en Supabase', errConfig)

  const { data: miembros, error: errMiembros } = await supabase
    .from('miembros')
    .select('email, email_avisos')
    .eq('recibe_avisos', true)
  if (errMiembros) fallar('No se pudo leer la lista de miembros', errMiembros)

  // Cada persona recibe en su "mail para avisos" (si lo cargó) o en el de su usuario.
  const porCasilla = new Map()
  for (const m of miembros) {
    const mail = (m.email_avisos || m.email || '').trim()
    if (mail && !porCasilla.has(casillaReal(mail))) porCasilla.set(casillaReal(mail), mail)
  }
  const destinatarios = [...porCasilla.values()]
  console.log(`Personas que reciben avisos: ${miembros.length}. Casillas distintas: ${destinatarios.length}.`)
  if (destinatarios.length === 0) {
    console.log('Nadie tiene los avisos activados. No se manda nada.')
    return
  }

  try {
    await correo.verify()
  } catch (e) {
    fallar('Gmail no aceptó el usuario o la contraseña de aplicación', { code: e.responseCode || e.code })
  }

  if (MODO === 'prueba') {
    await correo.sendMail({
      from: { name: 'Agenda de Oficina', address: GMAIL_USER },
      to: destinatarios,
      subject: 'Prueba de avisos de la Agenda de Oficina',
      text: 'Si te llegó este mail, los avisos de vencimientos y recordatorios están bien configurados. No hace falta responder.',
    })
    console.log('Mail de prueba enviado.')
    return
  }

  const vencimientos = await avisarVencimientos(config, destinatarios, hoy)
  const recordatorios = await avisarRecordatorios(destinatarios, hoy)

  // Si algo falló, la tarea termina "en rojo" y GitHub le manda un mail al dueño del repositorio.
  if (vencimientos.errores + recordatorios.errores > 0) process.exit(1)
}

// Manda un mail y lo anota en el registro. Primero se anota: si ya estaba
// anotado, la base lo rechaza (es único) y no se manda de nuevo. Si el mail no
// sale, se borra la anotación para que se intente en la próxima vuelta.
async function anotarYMandar({ tabla, registro, destinatarios, mail, cuenta }) {
  const { data, error } = await supabase.from(tabla).insert(registro).select('id').single()
  if (error) {
    if (error.code === '23505') {
      cuenta.repetidos++
      return
    }
    console.error(`No se pudo anotar un aviso (código ${error.code}).`)
    cuenta.errores++
    return
  }
  try {
    await correo.sendMail({
      from: { name: 'Agenda de Oficina', address: GMAIL_USER },
      to: destinatarios,
      subject: mail.asunto,
      text: mail.texto,
      html: mail.cuerpo,
    })
    cuenta.enviados++
  } catch (e) {
    await supabase.from(tabla).delete().eq('id', data.id)
    console.error(`Un mail no se pudo mandar (código ${e.responseCode || e.code || 'desconocido'}).`)
    cuenta.errores++
  }
}

// ---------- Vencimientos ----------

async function avisarVencimientos(config, destinatarios, hoy) {
  const cuenta = { enviados: 0, repetidos: 0, errores: 0 }

  // Los "momentos" de aviso: por ejemplo [5, 3, 1, 0] (0 = el mismo día).
  const momentos = [...new Set([...(config.dias_previos ?? []), ...(config.aviso_mismo_dia ? [0] : [])])]
    .filter((n) => Number.isInteger(n) && n >= 0)
    .sort((a, b) => a - b)
  if (momentos.length === 0) {
    console.log('Vencimientos: no hay ningún aviso elegido en Ajustes. No se manda nada.')
    return cuenta
  }

  const hasta = sumarDias(hoy, momentos.at(-1))
  const { data: vencimientos, error: errVenc } = await supabase
    .from('vencimientos')
    .select('id, nombre, fecha, monto, link_pago, nro_cliente, notas, categoria_id')
    .eq('estado', 'pendiente')
    .gte('fecha', hoy)
    .lte('fecha', hasta)
    .order('fecha', { ascending: true })
  if (errVenc) fallar('No se pudieron leer los vencimientos', errVenc)

  // Todas las categorías (con '*' anda aunque todavía no exista el casillero "color")
  const { data: filasCategorias, error: errCat } = await supabase.from('categorias').select('*')
  if (errCat) fallar('No se pudieron leer las categorías', errCat)
  const categorias = new Map(filasCategorias.map((c) => [c.id, c]))

  console.log(
    `Vencimientos: avisos elegidos (días antes): ${momentos.join(', ')}. Sin pagar en ese rango: ${vencimientos.length}.`,
  )

  for (const v of vencimientos) {
    const dias = diasEntre(hoy, v.fecha)
    // Le toca el aviso del "momento" más cercano que todavía no pasó. Si un día
    // la tarea no corrió (o el vencimiento se cargó tarde), igual avisa al día
    // siguiente con los días que faltan de verdad.
    const momento = momentos.find((n) => n >= dias)
    if (momento === undefined) continue
    await anotarYMandar({
      tabla: 'avisos_enviados',
      registro: {
        vencimiento_id: v.id,
        tipo: dias === 0 ? 'mismo_dia' : 'previo',
        dias_antes: momento,
        fecha_vencimiento: v.fecha,
        destinatarios: destinatarios.length,
      },
      destinatarios,
      mail: armarMail(v, dias, categorias),
      cuenta,
    })
  }

  console.log(
    `Vencimientos listos. Mandados: ${cuenta.enviados}. Ya mandados antes: ${cuenta.repetidos}. Con error: ${cuenta.errores}.`,
  )
  return cuenta
}

// ---------- Recordatorios ----------

async function avisarRecordatorios(destinatarios, hoy) {
  const cuenta = { enviados: 0, repetidos: 0, errores: 0 }

  // Cada recordatorio elige sus días (como máximo 60 antes).
  const { data: recordatorios, error } = await supabase
    .from('recordatorios')
    .select('id, titulo, detalle, fecha, hora, repeticion, dias_aviso')
    .eq('estado', 'pendiente')
    .gte('fecha', hoy)
    .lte('fecha', sumarDias(hoy, 60))
    .order('fecha', { ascending: true })
  if (error) fallar('No se pudieron leer los recordatorios', error)

  console.log(`Recordatorios pendientes en los próximos 60 días: ${recordatorios.length}.`)

  for (const r of recordatorios) {
    const momentos = [...new Set(r.dias_aviso ?? [])].filter((n) => Number.isInteger(n) && n >= 0).sort((a, b) => a - b)
    const dias = diasEntre(hoy, r.fecha)
    // La misma regla que los vencimientos (y que el formulario de la app).
    const momento = momentos.find((n) => n >= dias)
    if (momento === undefined) continue
    await anotarYMandar({
      tabla: 'avisos_recordatorios',
      registro: {
        recordatorio_id: r.id,
        fecha: r.fecha,
        dias_antes: momento,
        destinatarios: destinatarios.length,
      },
      destinatarios,
      mail: armarMailRecordatorio(r, dias),
      cuenta,
    })
  }

  console.log(
    `Recordatorios listos. Mandados: ${cuenta.enviados}. Ya mandados antes: ${cuenta.repetidos}. Con error: ${cuenta.errores}.`,
  )
  return cuenta
}

main().catch((e) => fallar('Error inesperado', e))
