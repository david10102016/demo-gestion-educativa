// js/pagos/conciliacion-ui.js
// Pantalla "Conciliación" de la secretaría: sube el extracto del banco (Excel o CSV), el sistema lo lee con un
// perfil de columnas (estándar o guardado), lo cruza con los pagos por transferencia/QR y la persona confirma.
// La lógica de lectura y cruce está en conciliacion-core.js (pura y probada). Requiere la migración 125.
import { supabase } from '../config/supabase-config.js'
import { asegurarXLSX } from '../utils/cargar-librerias.js'
import { toast, mostrarLoader, ocultarLoader } from '../utils/ui.js'
import { escapeHtml as esc } from '../utils/sanitize.js'
import { PERFIL_ESTANDAR, CAMPOS, detectarEncabezado, sugerirMapeo, leerExtracto, agruparTransacciones, conciliar } from './conciliacion-core.js'
import { fmtBs, fechaLaPaz, MESES_CORTOS, normalizarNombre, ico, ayuda as bloqueAyuda } from './recibos-utils.js'
import { miColegioId } from './recibos.js'

const $ = (id) => document.getElementById(id)
let S = null          // estado de la sesión de conciliación

const estadoInicial = () => ({ perfiles: [], perfilId: '', archivo: '', wb: null, hojas: [], hoja: '', filas: [], idxEnc: 0,
  mapeo: { ...PERFIL_ESTANDAR.mapeo }, opc: { separador_decimal: 'auto', formato_fecha: 'auto', tolerancia_dias: 5 }, res: null, ext: null })

export async function initConciliacion() {
  const c = $('conciliacion-contenido'); if (!c) return
  S = estadoInicial()
  const { data, error } = await supabase.from('perfiles_extracto').select('*').eq('activo', true).order('nombre')
  if (error) { c.innerHTML = '<div class="empty-state"><p>La conciliación necesita la migración 125 en la base de datos.</p></div>'; return }
  S.perfiles = data ?? []
  c.innerHTML = `
    ${bloqueAyuda('<strong>Conciliación con el banco:</strong> sirve para confirmar que el dinero de los pagos por transferencia o QR <strong>realmente llegó</strong> a la cuenta del colegio. Suba el extracto del banco y el sistema compara cada abono con el número de transacción que cargó el padre. Solo se marcan como conciliados los pagos ya <strong>aprobados</strong>; los que todavía están en la bandeja aparecen aparte, para que pueda aprobarlos con seguridad. Los pagos en efectivo no se concilian.')}
    <div class="card"><div class="card-title">1. Extracto del banco</div>
      <p class="text-sm text-muted" style="margin-bottom:12px;">Descargue el extracto de su cuenta en Excel o CSV desde la banca por internet y súbalo aquí.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">
        <div class="form-group" style="margin:0;"><label>Perfil del banco</label>
          <select id="con-perfil"><option value="">Estándar</option>${S.perfiles.map(p => `<option value="${esc(p.id)}">${esc(p.nombre)}${p.banco ? ' · ' + esc(p.banco) : ''}</option>`).join('')}</select></div>
        <div class="form-group" style="margin:0;"><label>Archivo (.xlsx, .xls, .csv)</label><input type="file" id="con-archivo" accept=".xlsx,.xls,.csv,.txt"></div>
        <button class="btn btn-secondary btn-sm" id="con-plantilla">${ico('descargar')} Descargar plantilla estándar</button>
      </div></div>
    <div id="con-mapeo"></div><div id="con-resultado"></div>`
  $('con-archivo').onchange = (e) => e.target.files[0] && cargarArchivo(e.target.files[0])
  $('con-perfil').onchange = (e) => { aplicarPerfil(e.target.value); if (S.filas.length) pintarMapeo() }
  $('con-plantilla').onclick = descargarPlantilla
}

// ───────────── Archivo ─────────────
async function cargarArchivo(file) {
  mostrarLoader('Leyendo extracto...')
  try {
    await asegurarXLSX()
    const XLSX = window.XLSX, buf = await file.arrayBuffer()
    let wb
    if (/\.(csv|txt)$/i.test(file.name)) {
      let texto
      try { texto = new TextDecoder('utf-8', { fatal: true }).decode(buf) } catch { texto = new TextDecoder('windows-1252').decode(buf) }   // CSV de banco en Latin-1
      wb = XLSX.read(texto, { type: 'string', raw: true, cellDates: true })      // raw: no adivina fechas (evita confundir día y mes)
    } else wb = XLSX.read(buf, { type: 'array', cellDates: true })
    S.wb = wb; S.hojas = wb.SheetNames; S.archivo = file.name; S.res = null
    cargarHoja(S.hojas[0])
    aplicarPerfil($('con-perfil').value)
    pintarMapeo()
    $('con-resultado').innerHTML = ''
  } catch (e) { console.error(e); toast('No se pudo leer el archivo. Revise que sea un extracto en Excel o CSV.', 'error') }
  finally { ocultarLoader() }
}
function cargarHoja(nombre) {
  S.hoja = nombre
  S.filas = window.XLSX.utils.sheet_to_json(S.wb.Sheets[nombre], { header: 1, raw: true, defval: '' })
  S.idxEnc = detectarEncabezado(S.filas)
}
function aplicarPerfil(id) {
  S.perfilId = id
  const p = S.perfiles.find(x => x.id === id)
  const base = p ?? PERFIL_ESTANDAR
  const enc = (S.filas[S.idxEnc] ?? []).map(String)
  // Si el perfil no calza con los títulos del archivo, se sugiere por título
  const sug = sugerirMapeo(enc)
  const calza = Object.values(base.mapeo ?? {}).filter(Boolean).every(n => enc.some(e => e.trim().toLowerCase() === String(n).trim().toLowerCase()))
  S.mapeo = calza && enc.length ? { ...PERFIL_ESTANDAR.mapeo, ...base.mapeo } : { ...PERFIL_ESTANDAR.mapeo, ...sug }
  S.opc = { separador_decimal: base.separador_decimal ?? 'auto', formato_fecha: base.formato_fecha ?? 'auto', tolerancia_dias: base.tolerancia_dias ?? 5 }
}

// ───────────── Paso 2: mapeo y vista previa ─────────────
function pintarMapeo() {
  const enc = (S.filas[S.idxEnc] ?? []).map(c => String(c ?? '').trim()).filter(Boolean)
  const opciones = (sel) => `<option value="">— ninguna —</option>` + enc.map(n => `<option value="${esc(n)}" ${n === sel ? 'selected' : ''}>${esc(n)}</option>`).join('')
  $('con-mapeo').innerHTML = `
    <div class="card" style="margin-top:16px;"><div class="card-title">2. Cómo leer las columnas</div>
      <p class="text-sm text-muted" style="margin-bottom:12px;">Archivo: <strong>${esc(S.archivo)}</strong>${S.hojas.length > 1 ? ` · Hoja: <select id="con-hoja">${S.hojas.map(h => `<option ${h === S.hoja ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select>` : ''}
        · Los títulos están en la fila <input type="number" id="con-fila-enc" min="1" max="60" value="${S.idxEnc + 1}" style="width:70px;"></p>
      <div class="grid-3">${CAMPOS.map(c => `<div class="form-group"><label>${esc(c.etiqueta)}${c.requerido ? ' *' : ''}</label><select data-campo="${c.id}">${opciones(S.mapeo[c.id])}</select></div>`).join('')}</div>
      <div class="grid-3">
        <div class="form-group"><label>Decimales</label><select id="con-dec"><option value="auto">Automático</option><option value="coma">Coma (1.234,50)</option><option value="punto">Punto (1,234.50)</option></select></div>
        <div class="form-group"><label>Fechas</label><select id="con-fmt"><option value="auto">Automático (día/mes/año)</option><option value="dmy">Día/mes/año</option><option value="mdy">Mes/día/año</option><option value="ymd">Año-mes-día</option></select></div>
        <div class="form-group"><label>Tolerancia de fecha (días)</label><input type="number" id="con-tol" min="0" max="30" value="${S.opc.tolerancia_dias}"></div>
      </div>
      <div id="con-preview"></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;align-items:center;">
        <button class="btn btn-primary" id="con-conciliar">Conciliar con los pagos</button>
        <input type="text" id="con-nombre-perfil" placeholder="Nombre del perfil (ej. Banco Sol)" style="max-width:240px;" value="${esc(S.perfiles.find(p => p.id === S.perfilId)?.nombre ?? '')}">
        <button class="btn btn-secondary btn-sm" id="con-guardar-perfil">Guardar este perfil</button></div></div>`
  $('con-dec').value = S.opc.separador_decimal; $('con-fmt').value = S.opc.formato_fecha
  const releer = () => {
    document.querySelectorAll('[data-campo]').forEach(s => { S.mapeo[s.dataset.campo] = s.value })
    S.opc = { separador_decimal: $('con-dec').value, formato_fecha: $('con-fmt').value, tolerancia_dias: Number($('con-tol').value) || 0 }
    previsualizar()
  }
  document.querySelectorAll('[data-campo], #con-dec, #con-fmt, #con-tol').forEach(e => e.onchange = releer)
  $('con-fila-enc').onchange = (e) => { S.idxEnc = Math.max(0, Number(e.target.value) - 1); aplicarPerfil(S.perfilId); pintarMapeo() }
  $('con-hoja')?.addEventListener('change', (e) => { cargarHoja(e.target.value); aplicarPerfil(S.perfilId); pintarMapeo() })
  $('con-conciliar').onclick = ejecutar
  $('con-guardar-perfil').onclick = guardarPerfil
  previsualizar()
}

function previsualizar() {
  S.ext = leerExtracto(S.filas, S.idxEnc, S.mapeo, S.opc)
  const p = $('con-preview'), e = S.ext
  if (e.faltantes.length) { p.innerHTML = `<p style="color:#b45309;font-weight:600;">Falta indicar la columna de: ${esc(e.faltantes.join(' y '))}.</p>`; $('con-conciliar').disabled = true; return }
  $('con-conciliar').disabled = !e.creditos.length
  p.innerHTML = `<p class="text-sm"><strong>${e.resumen.n_creditos}</strong> abonos leídos · ${e.resumen.debitos} cargos ignorados${e.resumen.invalidas ? ` · ${e.resumen.invalidas} filas no válidas` : ''}.
    ${e.creditos.length ? '' : '<span style="color:#b45309;">No se leyó ningún abono: revise las columnas.</span>'}</p>
    ${e.creditos.length ? `<div class="table-wrapper"><table><thead><tr><th>Fecha</th><th>Referencia</th><th>Descripción</th><th style="text-align:right;">Monto</th></tr></thead><tbody>
      ${e.creditos.slice(0, 5).map(c => `<tr><td>${esc(fechaLaPaz(c.fechaTxt))}</td><td>${esc(c.referencia)}</td><td>${esc(c.descripcion.slice(0, 50))}</td><td style="text-align:right;">${fmtBs(c.monto)}</td></tr>`).join('')}</tbody></table></div>
      <p class="text-xs text-muted">Así se leyeron las primeras filas. Si algo no coincide con el archivo, corrija las columnas arriba.</p>` : ''}`
}

async function guardarPerfil() {
  const nombre = $('con-nombre-perfil').value.trim()
  if (nombre.length < 2) { toast('Escribe un nombre para el perfil', 'error'); return }
  const fila = { colegio_id: await miColegioId(), nombre, mapeo: S.mapeo, separador_decimal: S.opc.separador_decimal, formato_fecha: S.opc.formato_fecha, tolerancia_dias: S.opc.tolerancia_dias, activo: true }
  const { data, error } = await supabase.from('perfiles_extracto').upsert(fila, { onConflict: 'colegio_id,nombre' }).select().single()
  if (error) { console.error(error); toast('No se pudo guardar el perfil', 'error'); return }
  toast('Perfil guardado. La próxima vez solo sube el archivo.', 'success')
  S.perfiles = [...S.perfiles.filter(p => p.id !== data.id), data]; S.perfilId = data.id
  $('con-perfil').innerHTML = `<option value="">Estándar</option>${S.perfiles.map(p => `<option value="${esc(p.id)}" ${p.id === data.id ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}`
}

// ───────────── Paso 3: cruce y resultado ─────────────
async function ejecutar() {
  mostrarLoader('Conciliando...')
  try {
    const { data, error } = await supabase.from('pagos_mensualidad')
      .select('id, año, mes, monto_bs, monto_declarado, estado, numero_transaccion, created_at, estudiantes!inner(usuarios!inner(nombre_completo))')
      .not('tutor_id', 'is', null).in('estado', ['pendiente', 'en_revision', 'aprobado'])
      .or('metodo_pago.is.null,metodo_pago.neq.efectivo')          // el efectivo no pasa por el banco
      .is('conciliado_en', null).order('created_at', { ascending: false }).limit(3000)
    if (error) throw error
    S.grupos = agruparTransacciones(data ?? [])
    S.res = conciliar(S.ext.creditos, S.grupos, { toleranciaDias: S.opc.tolerancia_dias })
    pintarResultado()
  } catch (e) { console.error(e); toast('No se pudo conciliar. ¿Se aplicó la migración 125?', 'error') }
  finally { ocultarLoader() }
}

const mesesTxt = (g) => g.meses.map(m => `${MESES_CORTOS[m.mes]} ${m['año']}`).join(', ')
// Solo se concilia una transacción con TODOS sus meses aprobados
const aprobada = (g) => g.estados.every(e => e === 'aprobado')
const fila = (r, extra = '') => `<td>${esc(r.grupo.estudiantes.map(normalizarNombre).join(', '))}<br><span class="text-xs text-muted">${esc(mesesTxt(r.grupo))}${aprobada(r.grupo) ? '' : ' · <strong style="color:#b45309;">pendiente de aprobar</strong>'}</span></td><td>${esc(r.grupo.numero || '—')}</td><td style="text-align:right;">${fmtBs(r.grupo.total)}</td>${extra}`

function pintarResultado() {
  const r = S.res, m = r.resumen
  const de = (e) => r.resultados.filter(x => x.estado === e && aprobada(x.grupo))
  const llegaron = r.resultados.filter(x => ['conciliado', 'probable'].includes(x.estado) && !aprobada(x.grupo))
  const resto = (e) => r.resultados.filter(x => x.estado === e)
  const chip = (t, n, c) => `<div class="stat-card"><div class="stat-card-value" style="color:${c};">${n}</div><div class="stat-card-label">${t}</div></div>`
  const tabla = (titulo, lista, { check = false, marcado = false, col2 = () => '', ayuda = '' }) => !lista.length ? '' : `
    <div class="card" style="margin-top:14px;"><div class="card-title">${titulo} (${lista.length})</div>${ayuda ? `<p class="text-sm text-muted" style="margin-bottom:8px;">${ayuda}</p>` : ''}
      <div class="table-wrapper"><table><thead><tr>${check ? '<th></th>' : ''}<th>Estudiante / meses</th><th>N.º transacción</th><th style="text-align:right;">Pago Bs</th><th>Extracto</th></tr></thead><tbody>
      ${lista.map(x => `<tr>${check ? `<td><input type="checkbox" data-sel="${esc(x.grupo.clave)}" ${marcado ? 'checked' : ''}></td>` : ''}${fila(x, `<td>${col2(x)}</td>`)}</tr>`).join('')}</tbody></table></div></div>`
  const cred = (x) => x.credito ? `${esc(fechaLaPaz(x.credito.fechaTxt))} · ref ${esc(x.credito.referencia || '—')} · Bs ${fmtBs(x.credito.monto)}${x.por === 'glosa' ? ' <span class="text-xs text-muted">(por glosa)</span>' : ''}` : '—'
  $('con-resultado').innerHTML = `
    <div class="card" style="margin-top:16px;"><div class="card-title">3. Resultado</div>
      <div class="stats-row">${chip('Conciliados', de('conciliado').length, '#047857')}${chip('Por confirmar (probables)', de('probable').length, '#b45309')}${llegaron.length ? chip('Llegaron, pendientes de aprobar', llegaron.length, '#2563eb') : ''}${chip('Monto distinto', m.n_monto_distinto, '#b91c1c')}${chip('No aparecen en el extracto', m.n_no_aparece, '#64748b')}${chip('Abonos sin pago en el sistema', m.n_sin_pago, '#64748b')}</div>
      ${m.n_repetidos ? `<p style="color:#b91c1c;font-weight:600;margin-top:10px;">${ico('alerta', 16, '#b91c1c')} ${m.n_repetidos} número(s) de transacción repetidos en pagos distintos: ${esc(r.repetidos.map(x => x.ref).join(', '))}. Revise si un padre usó el mismo comprobante dos veces.</p>` : ''}
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;"><button class="btn btn-success" id="con-marcar">Marcar seleccionados como conciliados</button><button class="btn btn-secondary" id="con-excel">${ico('descargar')} Descargar resultado (Excel)</button></div></div>
    ${tabla(`${ico('ok', 18, '#047857')} Conciliados`, de('conciliado'), { check: true, marcado: true, col2: cred, ayuda: 'La referencia y el monto coinciden con el banco. Están marcados para confirmar.' })}
    ${tabla(`${ico('pregunta', 18, '#b45309')} Probables`, de('probable'), { check: true, marcado: false, col2: cred, ayuda: 'No tienen número de transacción útil, pero hay un solo abono con ese monto y fecha cercana. Márquelos solo si está segura.' })}
    ${tabla(`${ico('reloj', 18, '#2563eb')} Llegaron al banco, pendientes de aprobar`, llegaron, { col2: cred, ayuda: 'El dinero ya está en la cuenta del colegio, pero el pago sigue en la bandeja. Apruébelo en la Bandeja de pagos y vuelva a conciliar para marcarlo.' })}
    ${tabla(`${ico('alerta', 18, '#b91c1c')} Monto distinto`, resto('monto_distinto'), { col2: (x) => `${cred(x)}<br><strong style="color:#b91c1c;">Diferencia ${x.diferencia > 0 ? '+' : ''}${fmtBs(x.diferencia)}</strong>`, ayuda: 'El número existe en el banco pero el monto no es el que se declaró. No se concilian solos: revíselos con el padre.' })}
    ${tabla(`${ico('menos', 18, '#64748b')} No aparecen en el extracto`, resto('no_aparece'), { col2: (x) => x.repetido ? '<span style="color:#b91c1c;">Número repetido</span>' : 'Aún no se ve en el banco', ayuda: 'Puede que el abono todavía no llegue (ACH) o que el extracto no cubra esa fecha.' })}
    ${r.sinPago.length ? `<div class="card" style="margin-top:14px;"><div class="card-title">Abonos del extracto sin pago en el sistema (${r.sinPago.length})</div><p class="text-sm text-muted" style="margin-bottom:8px;">Alguien depositó pero no cargó su pago.</p>
      <div class="table-wrapper"><table><thead><tr><th>Fecha</th><th>Referencia</th><th>Descripción</th><th style="text-align:right;">Monto</th></tr></thead><tbody>
      ${r.sinPago.map(c => `<tr><td>${esc(fechaLaPaz(c.fechaTxt))}</td><td>${esc(c.referencia)}</td><td>${esc(c.descripcion.slice(0, 60))}</td><td style="text-align:right;">${fmtBs(c.monto)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}`
  $('con-marcar').onclick = marcar
  $('con-excel').onclick = descargarResultado
}

async function marcar() {
  const claves = [...document.querySelectorAll('[data-sel]:checked')].map(i => i.dataset.sel)
  if (!claves.length) { toast('No hay nada seleccionado', 'warning'); return }
  const items = claves.map(k => S.res.resultados.find(x => x.grupo.clave === k)).filter(Boolean)
    .map(x => ({ pago_ids: x.grupo.ids, referencia: x.credito?.referencia || x.grupo.numero }))
  const m = S.res.resumen
  mostrarLoader('Guardando conciliación...')
  try {
    const { data, error } = await supabase.rpc('conciliar_pagos', { p_items: items, p_archivo: S.archivo, p_perfil: S.perfilId || null,
      p_resumen: { n_filas: S.ext.resumen.n_filas, n_creditos: S.ext.resumen.n_creditos, n_monto_distinto: m.n_monto_distinto, n_no_aparece: m.n_no_aparece, n_sin_pago: m.n_sin_pago, monto_creditos: m.monto_creditos } })
    if (error) throw new Error(error.message)
    toast(`${data.conciliados} pago(s) conciliado(s)${data.ya_conciliados ? ` · ${data.ya_conciliados} ya lo estaban` : ''}`, 'success')
    await ejecutar()                                     // se vuelve a calcular: lo conciliado sale de la lista
  } catch (e) { toast(e.message || 'No se pudo guardar', 'error') }
  finally { ocultarLoader() }
}

// ───────────── Excel de salida y plantilla ─────────────
async function descargarResultado() {
  await asegurarXLSX()
  const X = window.XLSX, ETQ = { conciliado: 'Conciliado', probable: 'Probable', monto_distinto: 'Monto distinto', no_aparece: 'No aparece' }
  const filas = S.res.resultados.map(r => ({ Estado: ETQ[r.estado], Estudiante: r.grupo.estudiantes.join(', '), Meses: mesesTxt(r.grupo), 'N.º transacción': r.grupo.numero, 'Pago Bs': r.grupo.total,
    'Fecha extracto': r.credito?.fechaTxt ?? '', 'Referencia extracto': r.credito?.referencia ?? '', 'Monto extracto': r.credito?.monto ?? '', Diferencia: r.diferencia ?? '', 'Número repetido': r.repetido ? 'Sí' : '' }))
  const sin = S.res.sinPago.map(c => ({ Fecha: c.fechaTxt, Referencia: c.referencia, Descripción: c.descripcion, Monto: c.monto }))
  const wb = X.utils.book_new()
  X.utils.book_append_sheet(wb, X.utils.json_to_sheet(filas), 'Pagos')
  X.utils.book_append_sheet(wb, X.utils.json_to_sheet(sin.length ? sin : [{ Nota: 'Sin abonos huérfanos' }]), 'Abonos sin pago')
  X.writeFile(wb, `conciliacion-${new Date().toISOString().slice(0, 10)}.xlsx`)
}

async function descargarPlantilla() {
  await asegurarXLSX()
  const X = window.XLSX
  const filas = [['Fecha', 'Referencia', 'Descripción', 'Débito', 'Crédito', 'Saldo'],
    ['03/11/2026', '00123456', 'TRANSFERENCIA RECIBIDA PEREZ MARIA', '', '300,00', '10.300,00'],
    ['04/11/2026', '77001', 'ABONO QR', '', '150,00', '10.450,00'],
    ['05/11/2026', '8841', 'PAGO SERVICIOS', '450,00', '', '10.000,00']]
  const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(filas), 'Extracto')
  X.writeFile(wb, 'plantilla-extracto-estandar.xlsx')
}
