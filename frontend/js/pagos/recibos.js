// js/pagos/recibos.js
// Recibos de pago: llamadas a la base (RPC de la migración 124), logo para térmica, ventana de impresión
// y ayudas de pantalla. El dibujo del recibo está en recibos-pdf.js (puro) y la lógica de verificación en
// recibos-utils.js. Los permisos reales los valida la base de datos; esto solo ordena la pantalla.

import { supabase } from '../config/supabase-config.js'
import { asegurarPdfMake } from '../utils/cargar-librerias.js'
import { toast, mostrarLoader, ocultarLoader } from '../utils/ui.js'
import { escapeHtml } from '../utils/sanitize.js'
import { construirDocumentoRecibo, construirDocumentoCierre } from './recibos-pdf.js'
import { ico } from './recibos-utils.js'

export const CONFIG_POR_DEFECTO = {
  activo: false, ancho_mm: 210, prefijo: 'REC', mostrar_logo: true, linea_firma_sello: true, copias: 1,
  pie_texto: 'Comprobante interno, no es factura', metodos_habilitados: ['efectivo', 'transferencia', 'qr'],
}

// ───────────────────────── Acceso a datos ─────────────────────────
let _cfg = null
let _colegioId = null

export async function miColegioId() {
  if (_colegioId) return _colegioId
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data } = await supabase.from('usuarios').select('colegio_id').eq('id', user.id).single()
  return (_colegioId = data?.colegio_id ?? null)
}

/** Configuración de recibos del colegio (o los valores por defecto si el director aún no la guardó) */
export async function obtenerConfigRecibos(forzar = false) {
  if (_cfg && !forzar) return _cfg
  const { data, error } = await supabase.from('config_recibos').select('*').limit(1).maybeSingle()
  if (error && error.code !== 'PGRST116') console.warn('config_recibos:', error.message)   // 42P01 = migración 124 sin aplicar
  return (_cfg = { ...CONFIG_POR_DEFECTO, ...(data ?? {}) })
}
export const invalidarConfigRecibos = () => { _cfg = null }

let _activos = false
/** Finanzas habilitado en el plan Y recibos activados por el director (consulta la base) */
export async function recibosActivos() {
  const f = window.APP_CONFIG?.plan === 'avanzado' && window.APP_CONFIG?.finanzas_habilitado === true
  _activos = f ? (await obtenerConfigRecibos()).activo === true : false
  return _activos
}
/** Último valor conocido de recibosActivos(), sin consultar la base (para decidir si ofrecer el recibo) */
export const recibosEstanActivos = () => _activos

function mensaje(e) {
  const m = String(e?.message ?? e ?? '')
  if (/permission denied/i.test(m)) return 'No tienes permiso para esta acción'
  if (/function .* does not exist|Could not find the function/i.test(m)) return 'Falta aplicar la migración 124 en la base de datos'
  return m || 'No se pudo completar la acción'
}
async function rpc(fn, args) {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(mensaje(error))
  return data
}

export const api = {
  emitir:      (ids, metodo = null, pagador = null) => rpc('emitir_recibo', { p_pago_ids: ids, p_metodo: metodo, p_pagador: pagador }),
  reimprimir:  (id) => rpc('reimprimir_recibo', { p_recibo_id: id }),
  anular:      (id, motivo) => rpc('anular_recibo', { p_recibo_id: id, p_motivo: motivo }),
  verificar:   (codigo) => rpc('verificar_recibo', { p_codigo: codigo }),
  cajaResumen: (fecha = null, cajero = null) => rpc('caja_resumen', { p_fecha: fecha, p_cajero: cajero }),
  cerrarCaja:  (a) => rpc('cerrar_caja', { p_fecha: a.fecha, p_efectivo_contado: a.contado, p_efectivo_entregado: a.entregado ?? 0, p_fondo_inicial: a.fondo ?? 0, p_observacion: a.observacion ?? null }),
  reabrirCierre: (id, motivo) => rpc('reabrir_cierre', { p_cierre_id: id, p_motivo: motivo }),
}

// ───────────────────────── Logo para térmica ─────────────────────────
/** Descarga una imagen pública y la convierte en dataURL (null si falla) */
async function imagenDataUrl(url) {
  if (!url) return null
  try {
    const res = await fetch(url, { mode: 'cors' })
    if (!res.ok) return null
    const blob = await res.blob()
    return await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(null); r.readAsDataURL(blob) })
  } catch { return null }
}

/** Reduce el logo y, en térmica, lo pasa a blanco y negro (la impresora solo imprime negro o nada) */
async function prepararLogo(url, { maxPx, bn }) {
  const data = await imagenDataUrl(url)
  if (!data) return null
  try {
    const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = data })
    const k = Math.min(1, maxPx / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k))
    const g = c.getContext('2d')
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)       // el fondo transparente pasa a blanco
    g.drawImage(img, 0, 0, c.width, c.height)
    if (bn) {
      const px = g.getImageData(0, 0, c.width, c.height), d = px.data
      for (let i = 0; i < d.length; i += 4) {
        const v = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < 165 ? 0 : 255
        d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255
      }
      g.putImageData(px, 0, 0)
    }
    return c.toDataURL('image/png')
  } catch { return null }                                            // sin logo el recibo sale igual
}

// ───────────────────────── Impresión ─────────────────────────
function blobDePdf(doc) {
  return new Promise((ok, mal) => { try { window.pdfMake.createPdf(doc).getBlob(ok) } catch (e) { mal(e) } })
}

/** Genera el PDF del recibo con la configuración que trae (ancho, logo, copias, firma y sello) */
export async function generarPdfRecibo(payload, { duplicado = false } = {}) {
  await asegurarPdfMake()
  const cfg = payload.config ?? CONFIG_POR_DEFECTO
  const ancho = Number(cfg.ancho_mm) || 80
  const termica = ancho !== 210                                     // el rollo térmico solo imprime blanco y negro
  const logo = cfg.mostrar_logo !== false && payload.colegio?.logo_url
    ? await prepararLogo(payload.colegio.logo_url, { maxPx: ancho === 58 ? 288 : 320, bn: termica })
    : null
  return blobDePdf(construirDocumentoRecibo(payload, { logoDataUrl: logo, origen: location.origin, duplicado, ahora: new Date() }))
}

/** true si el navegador no muestra un PDF dentro de la página (celulares: Chrome Android, Safari iOS) */
export function sinVisorPdf() {
  const ua = navigator.userAgent || ''
  return navigator.pdfViewerEnabled === false || /Android|iPhone|iPad|iPod|Mobi/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

function nombreArchivo(titulo, ext) {
  return String(titulo || 'documento').replace(/[·]/g, '-').replace(/[^\w\-.]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') + '.' + ext
}

/**
 * Ventana con la vista previa y los botones. Sirve para cualquier impresora.
 * PC: PDF dentro de la ventana (Imprimir / Abrir / Cerrar).
 * Celular: sin iframe (el celular no muestra PDF dentro de la página). Si llega `imagen`, la muestra;
 * botones Ver PDF, Imprimir, Descargar PDF y, con imagen, Descargar foto.
 */
export function mostrarPdf(blob, titulo, { imagen = null } = {}) {
  const url = URL.createObjectURL(blob)
  const urlImg = imagen ? URL.createObjectURL(imagen) : null
  const movil = sinVisorPdf()
  const ov = document.createElement('div')
  ov.className = 'modal-overlay'
  ov.style.zIndex = 10000
  const pdfIco = '<svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>'
  const verIco = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>'
  const fotoIco = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>'
  const cuerpoMovil = urlImg
    ? `<div style="max-height:62vh;overflow:auto;background:#f3f4f6;padding:8px;"><img src="${urlImg}" alt="${escapeHtml(titulo)}" style="width:100%;display:block;border-radius:6px;background:#fff;"></div>`
    : `<div style="padding:28px 18px;text-align:center;color:var(--color-text-secondary);">${pdfIco}<div style="margin-top:10px;font-weight:600;color:var(--color-text);">${escapeHtml(titulo)}</div><div class="text-sm" style="margin-top:4px;">Toca «Ver PDF» para abrirlo, o «Descargar PDF» para guardarlo o compartirlo.</div></div>`
  const btnsMovil = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;">
      <a class="btn btn-secondary" href="${url}" target="_blank" rel="noopener">${verIco} Ver PDF</a>
      <button class="btn btn-primary" data-print>${ico('imprimir')} Imprimir</button>
      <button class="btn btn-secondary" data-bajar-pdf>${ico('descargar')} Descargar PDF</button>
      ${urlImg ? `<button class="btn btn-secondary" data-bajar-img>${fotoIco} Descargar foto</button>` : ''}
      <button class="btn btn-secondary" data-x style="grid-column:1 / -1;">Cerrar</button>
    </div>`
  ov.innerHTML = `
    <div class="modal-box" style="max-width:560px;width:100%;">
      <div class="modal-header"><h2>${escapeHtml(titulo)}</h2><button class="btn-close-modal" data-x>×</button></div>
      <div class="modal-body" style="padding:0;">${movil ? cuerpoMovil : `<iframe src="${url}" style="width:100%;height:62vh;border:0;background:#fff;" title="Vista previa"></iframe>`}</div>
      <div class="modal-footer">${movil ? btnsMovil : `
        <a class="btn btn-secondary" href="${url}" target="_blank" rel="noopener">Abrir en otra pestaña</a>
        <button class="btn btn-secondary" data-x>Cerrar</button>
        <button class="btn btn-primary" data-print>${ico('imprimir')} Imprimir</button>`}
      </div>
    </div>`
  const bajar = (u, nombre) => { const a = document.createElement('a'); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove() }
  const cerrar = () => { ov.remove(); setTimeout(() => { URL.revokeObjectURL(url); if (urlImg) URL.revokeObjectURL(urlImg) }, 60000) }
  ov.querySelectorAll('[data-x]').forEach(b => b.onclick = cerrar)
  ov.querySelector('[data-print]').onclick = () => {
    if (movil) { window.open(url, '_blank'); return }   // el celular imprime o comparte desde su visor de PDF
    const f = ov.querySelector('iframe')
    try { f.contentWindow.focus(); f.contentWindow.print() } catch { window.open(url, '_blank') }   // sin impresión directa: abre el PDF
  }
  ov.querySelector('[data-bajar-pdf]')?.addEventListener('click', () => bajar(url, nombreArchivo(titulo, 'pdf')))
  ov.querySelector('[data-bajar-img]')?.addEventListener('click', () => bajar(urlImg, nombreArchivo(titulo, 'png')))
  document.body.appendChild(ov)
  return { cerrar }
}

export async function mostrarRecibo(payload, { duplicado = false } = {}) {
  mostrarLoader('Preparando recibo...')
  try {
    const blob = await generarPdfRecibo(payload, { duplicado })
    ocultarLoader()
    mostrarPdf(blob, duplicado ? `Duplicado · ${payload.numero}` : `Recibo ${payload.numero}`)
  } catch (e) {
    ocultarLoader(); console.error(e)
    toast('No se pudo preparar el recibo para imprimir', 'error')
  }
}

/** Emite el recibo de uno o varios pagos APROBADOS y abre la ventana de impresión */
export async function emitirEImprimir(pagoIds, { metodo = null, pagador = null } = {}) {
  mostrarLoader('Emitiendo recibo...')
  let payload
  try { payload = await api.emitir(pagoIds, metodo, pagador) }
  catch (e) { ocultarLoader(); toast(e.message, 'error'); return null }
  ocultarLoader()
  toast(`Recibo ${payload.numero} emitido`, 'success')
  await mostrarRecibo(payload, { duplicado: false })
  return payload
}

export async function reimprimirRecibo(reciboId) {
  mostrarLoader('Preparando duplicado...')
  let payload
  try { payload = await api.reimprimir(reciboId) }
  catch (e) { ocultarLoader(); toast(e.message, 'error'); return null }
  ocultarLoader()
  await mostrarRecibo(payload, { duplicado: true })
  return payload
}

/** Imprime el cierre de caja (resumen del día) con el mismo ancho de papel */
export async function imprimirCierre(cierre, { cajero = '' } = {}) {
  const cfg = await obtenerConfigRecibos()
  const { data: col } = await supabase.from('colegios').select('nombre, direccion, telefono').eq('id', await miColegioId()).single()
  await asegurarPdfMake()
  mostrarPdf(await blobDePdf(construirDocumentoCierre(cierre, { colegio: col, config: cfg, cajero })), `Cierre de caja ${cierre.fecha}`)
}

/** Recibo de prueba con los valores actuales del formulario (no emite nada ni toca la base) */
export async function imprimirPrueba(cfg) {
  const { data: col } = await supabase.from('colegios').select('nombre, direccion, telefono, logo_url').eq('id', await miColegioId()).single()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: yo } = await supabase.from('usuarios').select('nombre_completo').eq('id', user.id).single()
  const payload = {
    numero: `${cfg.prefijo || 'REC'}-PRUEBA`, codigo: '0'.repeat(32), estado: 'vigente', emitido_en: new Date().toISOString(),
    metodo_pago: 'efectivo', total_bs: 300, pagador: 'Nombre de ejemplo', emitido_por: yo?.nombre_completo ?? '', impresiones: 1,
    detalle: [3, 4].map(mes => ({ estudiante_id: 'x', estudiante: 'APELLIDO APELLIDO NOMBRE', curso: '3° Secundaria A', 'año': new Date().getFullYear(), mes, concepto: 'Mensualidad', monto_bs: 150 })),
    colegio: col, config: cfg,
  }
  await mostrarRecibo(payload)
}

// ───────────────────────── Ayudas de pantalla ─────────────────────────
/** Pide un texto (motivo) en una ventana propia. Devuelve el texto o null si cancela. */
export function pedirMotivo(titulo, mensajeAyuda = 'Escribe el motivo (mínimo 5 letras).', textoOk = 'Confirmar') {
  return new Promise((resolver) => {
    const ov = document.createElement('div')
    ov.className = 'modal-overlay'; ov.style.zIndex = 10001
    ov.innerHTML = `
      <div class="modal-box" style="max-width:440px;width:100%;">
        <div class="modal-header"><h2>${escapeHtml(titulo)}</h2></div>
        <div class="modal-body">
          <p class="text-sm text-muted" style="margin-bottom:10px;">${escapeHtml(mensajeAyuda)}</p>
          <textarea rows="3" maxlength="300" style="width:100%;" data-motivo></textarea>
          <p class="text-xs" style="color:#b91c1c;margin-top:6px;display:none;" data-err>Escribe al menos 5 letras.</p>
        </div>
        <div class="modal-footer"><button class="btn btn-secondary" data-no>Cancelar</button><button class="btn btn-danger" data-si>${escapeHtml(textoOk)}</button></div>
      </div>`
    const fin = (v) => { ov.remove(); resolver(v) }
    ov.querySelector('[data-no]').onclick = () => fin(null)
    ov.querySelector('[data-si]').onclick = () => {
      const v = ov.querySelector('[data-motivo]').value.trim()
      if (v.length < 5) { ov.querySelector('[data-err]').style.display = 'block'; return }
      fin(v)
    }
    document.body.appendChild(ov)
    ov.querySelector('[data-motivo]').focus()
  })
}

export const hoyLaPaz = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date())   // AAAA-MM-DD

/** Pregunta cómo se pagó (para pagos web anteriores que no guardaron el método). Devuelve 'transferencia' | 'qr' | null */
export function elegirMetodoPago() {
  return new Promise((resolver) => {
    const ov = document.createElement('div')
    ov.className = 'modal-overlay'; ov.style.zIndex = 10001
    ov.innerHTML = `
      <div class="modal-box" style="max-width:400px;width:100%;">
        <div class="modal-header"><h2>¿Cómo se pagó?</h2></div>
        <div class="modal-body"><p class="text-sm text-muted">Este pago no tiene guardado el método. Elíjalo para emitir el recibo.</p></div>
        <div class="modal-footer"><button class="btn btn-secondary" data-no>Cancelar</button>
          <button class="btn btn-primary" data-m="transferencia">Transferencia</button><button class="btn btn-primary" data-m="qr">QR</button></div>
      </div>`
    const fin = (v) => { ov.remove(); resolver(v) }
    ov.querySelector('[data-no]').onclick = () => fin(null)
    ov.querySelectorAll('[data-m]').forEach(b => b.onclick = () => fin(b.dataset.m))
    document.body.appendChild(ov)
  })
}
