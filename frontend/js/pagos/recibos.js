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

/** Ventana con la vista previa y los botones Imprimir / Abrir / Cerrar. Sirve para cualquier impresora. */
export function mostrarPdf(blob, titulo) {
  const url = URL.createObjectURL(blob)
  const ov = document.createElement('div')
  ov.className = 'modal-overlay'
  ov.style.zIndex = 10000
  ov.innerHTML = `
    <div class="modal-box" style="max-width:560px;width:100%;">
      <div class="modal-header"><h2>${escapeHtml(titulo)}</h2><button class="btn-close-modal" data-x>×</button></div>
      <div class="modal-body" style="padding:0;"><iframe src="${url}" style="width:100%;height:62vh;border:0;background:#fff;" title="Vista previa"></iframe></div>
      <div class="modal-footer">
        <a class="btn btn-secondary" href="${url}" target="_blank" rel="noopener">Abrir en otra pestaña</a>
        <button class="btn btn-secondary" data-x>Cerrar</button>
        <button class="btn btn-primary" data-print>${ico('imprimir')} Imprimir</button>
      </div>
    </div>`
  const cerrar = () => { ov.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000) }
  ov.querySelectorAll('[data-x]').forEach(b => b.onclick = cerrar)
  ov.querySelector('[data-print]').onclick = () => {
    const f = ov.querySelector('iframe')
    try { f.contentWindow.focus(); f.contentWindow.print() } catch { window.open(url, '_blank') }   // sin impresión directa: abre el PDF
  }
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
