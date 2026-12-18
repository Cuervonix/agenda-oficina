# Agenda de Oficina

## Importante: el dueño del proyecto NO es programador
- Explicar todo en criollo, en español rioplatense, sin tecnicismos (y si hace falta uno, explicarlo).
- Avisar con claridad cada vez que él tenga que hacer algo con sus manos (crear una cuenta, copiar una clave, tocar un botón), marcado con **👉 VOS**.
- Trabajar por etapas: no pasar a la siguiente hasta que la actual ande y él la haya probado. Al cerrar cada etapa, decirle cómo probarla y actualizar este archivo.
- Antes de cada subida a GitHub, revisar que no se suba ninguna clave ni dato real, y pedirle el OK.

## Qué es
Una agenda y calendario de gestión para una inmobiliaria familiar. La usan 3 personas, desde la compu y el celular, y todas ven y editan la misma información. Cada una tiene su usuario y contraseña.

Tiene 4 secciones en un menú fijo:
1. **Hoy** (pantalla inicial): la fecha, las tareas y recordatorios del día para tildar, las citas del día, los vencimientos de hoy y de los próximos días, y un botón rápido para agregar.
2. **Calendario**: vista del mes y del año, un color por tipo, un buscador de texto completo (al tocar un resultado lleva al día) y el detalle de cada día con la opción de cargar algo nuevo.
3. **Vencimientos**: organizados por categorías y subcategorías editables (Servicios, Pagos, Autorizaciones de venta, Otros). Cada uno tiene repetición, monto, link de pago, número de cliente, notas y estado. Al marcarlo pagado se genera el siguiente.
4. **Caja diaria**: organizada por mes, con dos cuentas (Efectivo y Mercado Pago), saldo inicial, movimientos y un resumen mensual que pasa al mes siguiente. Formato de plata `$ 1.250.000,50`.

Además manda avisos por mail a los 3 usuarios mientras un vencimiento siga sin pagar: 5, 3 y 1 día antes, y el mismo día (se cambia en Ajustes). Nunca repite un aviso.

## Stack (todo gratis)
- Frontend: React + Vite, como sitio estático. Usa HashRouter (direcciones con `#`) para que GitHub Pages no tire error al recargar la página.
- Hosting: GitHub Pages, desde un repositorio **público**.
- Base de datos y login: Supabase (plan gratis). Las claves nuevas se llaman "publishable" (la ex "anon") y "secret" (la ex "service_role").
- Mails: GitHub Actions con cron diario a las 11:00 UTC (8:00 de Argentina), que manda por SMTP de un Gmail auxiliar con contraseña de aplicación.

## Reglas de seguridad (el repositorio es público)
- **Ningún dato real en el código**: nada de nombres, montos, links ni mails. Los datos viven solo en Supabase. Para pruebas, usar datos inventados.
- **Ninguna clave secreta en el código.** La clave secret/service_role de Supabase y la contraseña de aplicación de Gmail van **solo** en los Secrets de GitHub Actions.
- En el frontend solo va la clave publishable (anon). Es segura porque, sin una sesión iniciada, las reglas RLS no dejan ver nada.
- RLS activado en **todas** las tablas. Para leer o escribir hay que estar logueado **y** figurar en la tabla `miembros`.
- El registro público está desactivado en Supabase. Los usuarios se crean a mano desde el panel de Supabase.
- Los archivos `.env*` están excluidos en `.gitignore`. Solo se sube `.env.example`, sin valores.
- No guardar contraseñas de servicios en la app, solo el usuario o número de cliente como referencia.

## Puntos débiles del plan gratis y cómo se resuelven
- Supabase pausa el proyecto si pasa 7 días sin uso. La tarea diaria consulta la base y con eso lo mantiene despierto.
- GitHub desactiva los crons de repositorios que pasan 60 días sin actividad. Se resuelve con un paso de "keepalive" dentro de la misma tarea.
- El cron de GitHub puede atrasarse entre 10 y 60 minutos. No es problema para estos avisos.

## Plan por etapas
0. Preparar el proyecto (este archivo, `.gitignore`, `.env.example`, esqueleto de la app y herramienta `gh`).
1. Supabase: tablas, RLS, login y menú.
2. Hoy.
3. Calendario con buscador.
4. Vencimientos.
5. Caja diaria.
6. Avisos por mail con GitHub Actions.
7. Publicación en GitHub Pages, la guía de uso y el resumen de seguridad.

## Decisiones tomadas
- La carpeta del proyecto queda donde está.
- JavaScript (no TypeScript), para que sea más simple.
- Hay 3 usuarios separados. Si la mamá o la secretaria no tienen mail propio, se usan alias de Gmail con "+" (`mail+mama@gmail.com`). Los avisos van a los mails de `miembros` con `recibe_avisos = true`, sin repetir casillas: los alias con "+" cuentan como la misma casilla.
- El saldo de la caja se **calcula** a partir del saldo inicial y los movimientos (no se guarda a mano), así nunca se descuadra entre un mes y otro.
- Marcar un vencimiento como pagado y generar el siguiente lo hace una función de la base, todo de una sola vez, para que no se duplique.
- Diseño sobrio y cálido, tipo herramienta de oficina: letra grande, nada de degradés violetas ni emojis. Se hace con el plugin frontend-design.

## Estado
- Etapa 0: archivos base, esqueleto de la app (que compila y corre en localhost:5173), git iniciado en la rama `main`, y `gh` instalado y conectado a la cuenta de GitHub del usuario. Ojo: en la terminal de bash hay que llamar a `gh` con la ruta completa, `"/c/Program Files/GitHub CLI/gh.exe"`. Al token de `gh` le falta el permiso `workflow`: antes de subir los archivos de GitHub Actions (Etapa 6) hay que correr `gh auth refresh -s workflow`.
- Repositorio público: https://github.com/Cuervonix/agenda-oficina (rama `main`). Git está configurado solo en este repositorio con `user.name Cuervonix` y el mail privado `359675111+Cuervonix@users.noreply.github.com`. El token de `gh` ya tiene el permiso `workflow`.
- Etapa 1: **lista**. El esquema de `supabase/001_esquema.sql` está cargado en Supabase, el registro público está apagado y los 3 usuarios existen y están en `miembros` (con alias de Gmail con "+"). Se verificó que el rol anon recibe "permission denied" en todas las tablas y en las funciones.
- Etapa 2 (Hoy): hecha, falta que el usuario la pruebe. Muestra el almanaque, un saludo y un resumen, los vencimientos pendientes (los vencidos y los de los próximos 7 días, con "Marcar pagado" y "Deshacer"), las citas y visitas, las tareas con casilla (incluidas las pendientes de días anteriores) y las notas. El formulario está en `FormEvento.jsx` dentro de un `Modal.jsx` (`<dialog>`). Los datos se vuelven a pedir al volver a la pestaña y cada 2 minutos (`usarRecarga.js`), sin realtime.
- Etapa 3 (Calendario): hecha, falta que el usuario la pruebe. El estado vive en la URL (`#/calendario?fecha=AAAA-MM-DD&vista=mes|anio`). Tiene la vista del mes (en la compu muestra "chips" con texto; en el celu, puntitos) y la vista del año (12 meses chiquitos). Al tocar un día se ve el detalle (`DetalleDia.jsx`: al costado en pantallas de 1100 px o más, abajo en las más chicas). El buscador (`Buscador.jsx`) llama a la función `buscar` de la base, espera 300 ms entre teclas y resalta lo encontrado sin importar tildes (`lib/texto.js`). Las semanas empiezan el lunes.
- Etapa 4 (Vencimientos): hecha, falta que el usuario la pruebe. La URL es `#/vencimientos?cat=<id|sin>&sub=<id>&estado=pagados`. Tiene pestañas por categoría principal (con contador de pendientes), píldoras para las subcategorías y la opción de ver Pendientes o Pagados (los últimos 300). Los pendientes se agrupan en "Vencidos sin pagar", "Próximos 7 días" y después por mes. `FormVencimiento.jsx` incluye "Guardar y marcar pagado" (para corregir el monto antes de pagar), "Volver a pendiente" y un aviso si parece que escribieron una contraseña. `AdminCategorias.jsx` crea, renombra y borra categorías: al borrar una, sus vencimientos quedan "Sin categoría" y sus subcategorías se borran. Los montos se escriben en formato argentino (`lib/montos.js`). Desde Hoy y desde el detalle del Calendario también se puede abrir un vencimiento para editarlo.
- Etapa 5 (Caja diaria): hecha, falta que el usuario la pruebe. La URL es `#/caja?mes=AAAA-MM`. La primera vez pide el saldo inicial de cada cuenta y el mes de arranque (`FormSaldoInicial.jsx`). Después muestra el panel verde "Saldo actual" (Efectivo, Mercado Pago y Total, calculado con `resumen_caja(hoy)`), la navegación por mes (no deja ir antes del mes de arranque ni más de 12 meses después del actual), el resumen del mes estilo libro contable (tabla en la compu, bloques en el celu) y los movimientos agrupados por día, con filtro por cuenta. No se pueden cargar movimientos anteriores al mes de arranque, porque la función de la base los ignora.
- Etapa 6 (Avisos por mail): el código está hecho, falta subirlo y probarlo.
  - `avisos/enviar-avisos.mjs` es el programa diario (supabase-js con la clave secret, más nodemailer por smtp.gmail.com:465). Lo corre `.github/workflows/avisos.yml`.
  - El workflow también se corre a mano ("Run workflow") con dos modos: `normal` y `prueba` (solo manda un mail de prueba).
  - `supabase/002_avisos_varios.sql` (hay que correrlo después del 001) cambia `configuracion.dias_aviso` por `dias_previos int[]` (por defecto `{5,3,1}`) y suma el aviso del mismo día. Agrega `avisos_enviados.dias_antes`, con una regla única por (vencimiento, fecha, dias_antes). También suma `miembros.email_avisos`, un mail opcional para recibir avisos cuando el usuario entra con un alias. Los miembros solo pueden cambiar `email_avisos` y `recibe_avisos`.
  - A cada vencimiento sin pagar le toca el "momento" configurado más chico que sea mayor o igual a los días que faltan. Así, si un día no corrió la tarea, avisa al día siguiente con los días reales. Los pagados no avisan.
  - Primero anota el aviso en `avisos_enviados` y después manda el mail. Si el mail falla, borra la anotación. Así no hay repetidos ni avisos perdidos.
  - Manda un mail por vencimiento, con todas las casillas distintas en "Para".
  - **Los logs de Actions de un repositorio público los ve cualquiera**: el programa solo escribe cantidades, nunca nombres, montos, links ni mails.
  - Si algo falla, termina con error y GitHub le avisa por mail al dueño.
  - El paso de keepalive llama a `PUT /actions/workflows/avisos.yml/enable` con el `github.token` (permiso `actions: write`). La variable opcional `APP_URL` del repositorio agrega el link a la app en el mail.
  - Pantalla `#/ajustes` (link en el pie del menú y en la barra del celu): los días de aviso como píldoras para elegir varios, el aviso del mismo día, por cada persona si recibe y a qué mail, y los últimos avisos mandados.
  - Los commits se hacen con el mail privado de GitHub (`<id>+<usuario>@users.noreply.github.com`), configurado solo en este repositorio, para no publicar el mail personal.
- Etapa 6: **lista y probada**. Llegaron el mail de prueba y el aviso real. Hizo falta `supabase/003_permisos_avisos.sql`: el rol service_role no tenía permisos, porque el 001 solo se los daba a authenticated.
- Etapa 7 (Publicación):
  - La app se publica en https://cuervonix.github.io/agenda-oficina/ con `.github/workflows/publicar.yml` (Pages con `build_type=workflow`). Se publica sola con cada push a `main`, salvo los cambios en avisos, supabase o .md.
  - La URL y la clave publishable salen de las **Variables** del repositorio (`VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`). También está `APP_URL` para el link de los mails.
  - Antes de publicar, el workflow busca `sb_secret_` seguido de caracteres en `dist` y frena si lo encuentra. No se busca el texto suelto porque supabase-js lo trae adentro.
  - Es instalable en el celular: `public/manifest.webmanifest` y los íconos en `public/`, generados del `icono.svg` (una hoja de almanaque). No hay service worker.
- Etapa 7: **lista**. El usuario entró desde el sitio publicado y cargó la Site URL en Supabase. La guía de uso y el resumen de seguridad están en el Escritorio del usuario (`Guia de la Agenda.txt` y `Seguridad de la Agenda - resumen.txt`), **fuera del repositorio a propósito**: el repositorio es público.
- Todas las consultas están en `src/lib/datos.js`. Las acciones que se repiten en varias pantallas (pagar con deshacer, tildar) están en `src/lib/acciones.js`.
- Etapa 8 (Recordatorios). Quedan tres cosas separadas: **Recordatorios** (nuevos, con mail), **Anotaciones** (lo del día, con tilde y sin mail) y **Vencimientos** (como antes). Se descartó Google Apps Script: los mails salen del mismo programa de GitHub Actions.
  - Parte A (base y pantallas): hecha. El 004 ya está cargado en Supabase y la app anduvo en la compu del usuario.
  - Parte B (mails): **lista y probada**: llegó el mail de recordatorio de prueba. `enviar-avisos.mjs` tiene `avisarVencimientos` y `avisarRecordatorios`, que usan la misma regla del "momento" y el mismo `anotarYMandar` (primero anota, si el mail falla borra la anotación). El workflow se llama "Avisos por mail" y corre a las 8:00 y a las 13:00 de Argentina (`0 11` y `0 16` UTC). Ajustes muestra los últimos avisos de los dos tipos.
  - Las "Anotaciones" se siguen guardando como `eventos.tipo = 'recordatorio'`: solo cambió el nombre en pantalla. Si se renombrara en la base, la versión publicada se rompería en Hoy (`TIPOS[tipo]` daría undefined).
  - En la app, la clave de los recordatorios nuevos en `COLORES` y `NOMBRES` es `recordatorio_mail`. La función `buscar` los devuelve con origen `recordatorio`.
  - La tabla `recordatorios` tiene: fecha (la próxima vez que toca), repeticion (`unica|diaria|semanal|mensual|anual`), `dias_aviso int[]` (0 = el mismo día; vacío = sin mail) y estado (`pendiente|hecho`).
  - `marcar_recordatorio_hecho` crea el siguiente, que es el primero que cae hoy o más adelante. `deshacer_recordatorio` lo revierte. El registro de mails mandados es `avisos_recordatorios`.
  - Pantalla `#/recordatorios?estado=hechos`. Hoy muestra los pendientes de hoy, los atrasados y los que ya están en su período de aviso.
  - Los días de aviso de cada uno se calculan con la misma regla que el programa de mails (`fechasDeAviso` en `lib/recordatorios.js`).
  - En el celular, el menú usa nombres cortos (Recordar, Venc., Caja).
- Etapa 9 (Mejoras en Vencimientos, diciembre de 2026): **lista y subida**. El 005 ya está cargado en Supabase. Falta que el usuario la pruebe en el sitio.
  - El 005 agrega `categorias.color` (opcional, solo `#rrggbb`) y las categorías Hacienda, Alimentos, Remate y Créditos, con su color (si ya existe una con ese nombre, no la duplica). Las categorías viejas quedan sin color (gris) hasta que se elija uno en "Editar categorías" > "Color". Las subcategorías usan el color de la de arriba (`arbol.colorDe`). La paleta está en `PALETA_CATEGORIAS` y no tiene verdes, porque el verde es "pagado".
  - La app y los mails piden las categorías con `*`, así que siguen andando aunque el 005 no se haya corrido.
  - La lista se agrupa por mes. Cada mes muestra "Total a pagar", "Pagado | Falta" y "N sin importe cargado", calculados sobre el mes completo (todas las categorías, pagados y pendientes), aunque haya filtro o búsqueda. Las cuentas están en `src/lib/vencimientos.js`.
  - Como cada vencimiento que se repite tiene una sola fila (la siguiente nace al pagarlo), la app calcula las próximas fechas ("Previsto", sin botón) con la misma cuenta que `marcar_pagado`. Se muestran hasta dentro de 2 meses, o hasta el último pendiente real, con un máximo de 12 meses.
  - Vencimientos tiene un buscador propio que filtra sin conectarse a la base.
  - Los vencimientos nuevos arrancan en "Una sola vez".
- Revisión de seguridad (diciembre de 2026): todo cerrado para el visitante sin usuario, nada secreto en el historial y 0 vulnerabilidades en las librerías. Dependabot está activado (alertas y arreglos automáticos, que llegan como pull requests y no se aplican solos). Queda pendiente que el usuario active la 2FA en sus cuentas y revise el Security Advisor de Supabase.

## Diseño (tokens)
- Paleta pedida por el dueño: **beige, verde oscuro y azul oscuro, estilo moderno**.
- Colores: fondo arena `#e9e1d3`, hoja `#faf6ef`, texto azul noche `#1a2b45`, verde monte `#1d4536` (menú `#15342a`) y rojo sello `#a33a2c` (solo para vencimientos).
- Tipos de evento: cita `#24487a`, tarea `#2a6248`, anotación `#8a6413` (variable `--t-recordatorio`), vencimiento `#a33a2c`, visita `#6e4167`, nota `#5b6474`. Recordatorios con mail: petróleo `#16606e` (`--t-aviso`).
- Letras: Atkinson Hyperlegible Next Variable para todo el texto, y Literata solo para el número del almanaque. Están instaladas con fontsource, sin depender de Google.
- Estilo moderno: un menú verde que "flota" con las puntas redondeadas (radios 10, 14 y 22 px) y la sección activa marcada con una "píldora" arena. En el celular, el menú flota abajo. El login es una pantalla partida: panel verde con el almanaque y el formulario sobre arena.
- El elemento distintivo es la hoja de almanaque (`src/components/Almanaque.jsx`). El resto, sobrio: sin tarjetas con sombra gris ni etiquetas en mayúsculas.
- Base de 18 px y botones de 48 px como mínimo. El corte entre celular y compu está en 760 px.
