// js/licencias/comprobante-licencia.js
// Comprobante de licencia (migración 128): datos desde la base, PDF (hoja A4/carta con el comprobante del tamaño
// de un recibo de 80 mm arriba, para recortar) e imagen PNG para guardar en la galería del celular.
// El número y el código del QR los asigna la base al aprobar: aquí solo se dibuja lo que la base devuelve.
import { supabase } from '../config/supabase-config.js'
import { asegurarPdfMake, asegurarQRCode } from '../utils/cargar-librerias.js'
import { toast, mostrarLoader, ocultarLoader } from '../utils/ui.js'
import { mostrarPdf, sinVisorPdf } from '../pagos/recibos.js'
import { fechaLaPaz, fechaHoraLaPaz, normalizarNombre } from '../pagos/recibos-utils.js'
import { PARENTESCOS } from './licencias-api.js'

export const MOTIVO_TXT = { emergencia: 'Emergencia', salud: 'Salud', viaje: 'Viaje', academico: 'Académico', otro: 'Otro' }
export const esCodigoLicencia = (s) => /^[0-9a-f]{32}$/.test(String(s ?? ''))
export const urlVerificacionLicencia = (origen, codigo) => `${String(origen).replace(/\/+$/, '')}/verificar.html?l=${codigo}`

function err(e) { return new Error(e?.message || 'No se pudo completar la acción') }
async function rpc(fn, args) {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw err(error)
  return data
}
export const apiLicencia = {
  comprobante: (id) => rpc('comprobante_licencia', { p_id: id }),
  imprimir:    (id) => rpc('imprimir_licencia', { p_id: id }),
  anular:      (id, motivo) => rpc('anular_licencia', { p_id: id, p_motivo: motivo }),
  verificar:   (codigo) => rpc('verificar_licencia', { p_codigo: codigo }),
  ventanilla:  (a) => rpc('registrar_licencia_ventanilla', {
    p_estudiante_id: a.estudianteId, p_motivo: a.motivo, p_inicio: a.inicio, p_fin: a.fin, p_descripcion: a.descripcion,
    p_solicitante_nombre: a.nombre, p_solicitante_carnet: a.carnet, p_parentesco: a.parentesco }),
}

/** Filas "etiqueta: valor" del comprobante, en orden (las comparten el PDF y la imagen) */
export function filasComprobante(c) {
  const s = c.solicitante ?? {}
  const par = s.parentesco ? ` (${PARENTESCOS[s.parentesco] ?? s.parentesco})` : ''
  const dias = Number(c.dias) || 1
  return {
    estudiante: [
      ['Nombre', normalizarNombre(c.estudiante?.nombre)],
      ['Curso', c.estudiante?.curso ?? ''],
      ['Carnet', c.estudiante?.carnet ?? ''],
    ],
    licencia: [
      ['Motivo', MOTIVO_TXT[c.motivo] ?? c.motivo],
      ['Descripción', c.descripcion ?? ''],
      ['Desde', fechaLaPaz(c.fecha_inicio)],
      ['Hasta', `${fechaLaPaz(c.fecha_fin)} (${dias} ${dias === 1 ? 'día' : 'días'})`],
      ['Respaldo adjunto', c.respaldo ? 'Sí' : 'No'],
    ],
    tramite: [
      ['Solicitada', `${fechaHoraLaPaz(c.solicitada_en)} · ${c.via === 'ventanilla' ? 'ventanilla' : 'en línea'}`],
      ['Por', normalizarNombre(s.nombre) + par + (s.carnet ? ` · CI ${s.carnet}` : '')],
      ['Aprobada', fechaHoraLaPaz(c.aprobada_en)],
      ['Aprobó', c.aprobo ?? ''],
    ],
  }
}

// ───────────────────────── PDF (función pura) ─────────────────────────
const MM = 72 / 25.4, NEGRO = '#000000', ANCHO = 80 * MM
export function construirDocumentoLicencia(c, { logoDataUrl = null, origen = '', duplicado = false, ahora = new Date() } = {}) {
  const W = ANCHO - 16
  const txt = (text, extra = {}) => ({ text, color: NEGRO, fontSize: 9, ...extra })
  const linea = { canvas: [{ type: 'line', x1: 0, y1: 0, x2: W, y2: 0, lineWidth: 0.6, lineColor: NEGRO, dash: { length: 2, space: 2 } }], margin: [0, 3, 0, 3] }
  const fila = ([k, v]) => ({ columns: [txt(k, { width: 74, color: '#333333' }), txt(String(v ?? ''), { width: '*', alignment: 'right', bold: true })], columnGap: 4, margin: [0, 1, 0, 1] })
  const seccion = (t) => txt(t.toUpperCase(), { fontSize: 7.5, color: '#444444', margin: [0, 4, 0, 1] })
  const f = filasComprobante(c)
  const col = c.colegio ?? {}
  const n = []
  if (logoDataUrl) n.push({ image: logoDataUrl, width: 40 * MM * 0.6, alignment: 'center', margin: [0, 0, 0, 3] })
  n.push(txt(String(col.nombre ?? '').toUpperCase(), { alignment: 'center', bold: true, fontSize: 11 }))
  n.push(txt('COMPROBANTE DE LICENCIA', { alignment: 'center', fontSize: 8, margin: [0, 2, 0, 0] }))
  n.push(txt(`N.º ${c.numero}`, { alignment: 'center', bold: true, fontSize: 12, margin: [0, 2, 0, 0] }))
  n.push(txt(c.estado === 'anulada' ? 'ANULADA' : 'APROBADA', { alignment: 'center', bold: true, fontSize: c.estado === 'anulada' ? 13 : 9 }))
  if (c.estado === 'anulada' && c.anulada_en) n.push(txt(`Anulada el ${fechaHoraLaPaz(c.anulada_en)}`, { alignment: 'center', fontSize: 7.5 }))
  if (duplicado) n.push(txt(`DUPLICADO · impreso ${fechaHoraLaPaz(ahora)}`, { alignment: 'center', bold: true, fontSize: 8, margin: [0, 2, 0, 0] }))
  n.push(linea)
  n.push(seccion('Estudiante'), ...f.estudiante.map(fila))
  n.push(seccion('Licencia'), ...f.licencia.map(fila))
  n.push(seccion('Trámite'), ...f.tramite.map(fila))
  n.push(linea)
  const url = urlVerificacionLicencia(origen, c.codigo)
  n.push({ qr: url, fit: 88, eccLevel: 'M', alignment: 'center', foreground: NEGRO, margin: [0, 2, 0, 2] })
  n.push(txt('Escanee para verificar', { alignment: 'center', fontSize: 7.5 }))
  n.push(linea)
  n.push(txt(c.nota_pie ?? '', { fontSize: 8 }))
  if (c.via === 'ventanilla') {
    n.push({ text: '', margin: [0, 0, 0, 14 * MM] })
    n.push({ columns: [
      { stack: [{ canvas: [{ type: 'line', x1: 0, y1: 0, x2: W / 2 - 8, y2: 0, lineWidth: 0.6, lineColor: NEGRO }] }, txt('Firma solicitante', { fontSize: 7.5, alignment: 'center' })] },
      { stack: [{ canvas: [{ type: 'line', x1: 0, y1: 0, x2: W / 2 - 8, y2: 0, lineWidth: 0.6, lineColor: NEGRO }] }, txt('Sello y firma', { fontSize: 7.5, alignment: 'center' })] },
    ], columnGap: 16 })
  }
  return {
    pageSize: 'A4', pageMargins: [40, 40, 40, 40], defaultStyle: { color: NEGRO },
    info: { title: `Licencia ${c.numero}` },
    content: [{ columns: [{ width: '*', text: '' }, { width: ANCHO, stack: [{
      table: { widths: [ANCHO], body: [[{ stack: n, margin: [8, 8, 8, 8] }]] },
      layout: { hLineWidth: () => 0.8, vLineWidth: () => 0.8, hLineColor: () => NEGRO, vLineColor: () => NEGRO,
        hLineStyle: () => ({ dash: { length: 3 } }), vLineStyle: () => ({ dash: { length: 3 } }) },
    }] }, { width: '*', text: '' }] }],
  }
}

function blobDePdf(doc) {
  return new Promise((ok, mal) => { try { window.pdfMake.createPdf(doc).getBlob(ok) } catch (e) { mal(e) } })
}
async function logoDataUrl(url) {
  if (!url) return null
  try {
    const r = await fetch(url, { mode: 'cors' }); if (!r.ok) return null
    const b = await r.blob()
    return await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => ok(null); fr.readAsDataURL(b) })
  } catch { return null }
}
export async function pdfLicencia(c, opciones = {}) {
  await asegurarPdfMake()
  const logo = await logoDataUrl(c.colegio?.logo_url)
  return blobDePdf(construirDocumentoLicencia(c, { logoDataUrl: logo, origen: location.origin, ...opciones }))
}

// ───────────────────────── Imagen PNG (galería) ─────────────────────────
function qrDataUrl(texto, tam) {
  const div = document.createElement('div')
  new window.QRCode(div, { text: texto, width: tam, height: tam, colorDark: '#000000', colorLight: '#ffffff', correctLevel: window.QRCode.CorrectLevel.M })
  const canvas = div.querySelector('canvas')
  return canvas ? canvas.toDataURL('image/png') : div.querySelector('img')?.src
}
function cargarImagen(src) {
  return new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src })
}
/** Parte un texto en líneas que entran en el ancho dado */
function partir(g, texto, ancho) {
  const palabras = String(texto ?? '').split(/\s+/).filter(Boolean), lineas = []
  let actual = ''
  for (const p of palabras) {
    const prueba = actual ? actual + ' ' + p : p
    if (g.measureText(prueba).width > ancho && actual) { lineas.push(actual); actual = p } else actual = prueba
  }
  if (actual) lineas.push(actual)
  return lineas.length ? lineas : ['']
}
export async function imagenLicencia(c) {
  await asegurarQRCode()
  const W = 720, M = 44, fuente = 'Arial, Helvetica, sans-serif'
  const f = filasComprobante(c)
  const [qr, logo] = await Promise.all([cargarImagen(qrDataUrl(urlVerificacionLicencia(location.origin, c.codigo), 240)), cargarImagen(await logoDataUrl(c.colegio?.logo_url))])
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')
  const pasos = []   // se dibuja dos veces: la primera mide el alto, la segunda pinta
  const dibujar = (pintar) => {
    let y = M
    const texto = (t, x, tam, { peso = '400', color = '#111827', alinear = 'left' } = {}) => {
      g.font = `${peso} ${tam}px ${fuente}`; g.fillStyle = color; g.textAlign = alinear
      if (pintar) g.fillText(t, x, y + tam)
    }
    const centro = (t, tam, o = {}) => { texto(t, W / 2, tam, { ...o, alinear: 'center' }); y += tam + 10 }
    const separador = () => { y += 8; if (pintar) { g.strokeStyle = '#9ca3af'; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(M, y); g.lineTo(W - M, y); g.stroke(); g.setLineDash([]) } y += 16 }
    if (logo) { const h = 72, w = h * logo.width / logo.height; if (pintar) g.drawImage(logo, (W - w) / 2, y, w, h); y += h + 10 }
    centro(String(c.colegio?.nombre ?? '').toUpperCase(), 26, { peso: '700' })
    centro('Comprobante de licencia', 18, { color: '#4b5563' })
    centro(`N.º ${c.numero}`, 30, { peso: '700' })
    const anulada = c.estado === 'anulada'
    const et = anulada ? 'ANULADA' : 'APROBADA'
    g.font = `700 18px ${fuente}`
    const anchoEt = g.measureText(et).width + 36
    if (pintar) { g.fillStyle = anulada ? '#fee2e2' : '#dcfce7'; g.beginPath(); g.roundRect ? g.roundRect((W - anchoEt) / 2, y, anchoEt, 34, 8) : g.rect((W - anchoEt) / 2, y, anchoEt, 34); g.fill() }
    y += 7; texto(et, W / 2, 18, { peso: '700', color: anulada ? '#991b1b' : '#166534', alinear: 'center' }); y += 37
    separador()
    for (const [titulo, filas] of [['Estudiante', f.estudiante], ['Licencia', f.licencia], ['Trámite', f.tramite]]) {
      texto(titulo.toUpperCase(), M, 15, { peso: '700', color: '#6b7280' }); y += 26
      for (const [k, v] of filas) {
        g.font = `700 19px ${fuente}`
        const lineas = partir(g, v, W - 2 * M - 190)
        texto(k, M, 19, { color: '#4b5563' })
        lineas.forEach((l, i) => { texto(l, W - M, 19, { peso: '700', alinear: 'right' }); if (i < lineas.length - 1) y += 26 })
        y += 32
      }
      y += 6
    }
    separador()
    if (qr) { if (pintar) g.drawImage(qr, (W - 240) / 2, y, 240, 240); y += 250 }
    centro('Escanee para verificar', 16, { color: '#4b5563' })
    separador()
    g.font = `400 17px ${fuente}`
    for (const l of partir(g, c.nota_pie, W - 2 * M)) { texto(l, M, 17, { color: '#374151' }); y += 24 }
    return y + M
  }
  canvas.width = W; canvas.height = 2000
  const alto = dibujar(false)
  canvas.height = Math.ceil(alto)
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, canvas.height)
  dibujar(true)
  return new Promise((ok) => canvas.toBlob(ok, 'image/png'))
}

function descargar(blob, nombre) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = nombre
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

// ───────────────────────── Acciones de pantalla ─────────────────────────
/** Padre o estudiante: descarga la imagen ('imagen') o el PDF ('pdf') */
export async function descargarComprobante(licenciaId, formato) {
  mostrarLoader('Preparando comprobante...')
  try {
    const c = await apiLicencia.comprobante(licenciaId)
    const blob = formato === 'pdf' ? await pdfLicencia(c) : await imagenLicencia(c)
    descargar(blob, `${c.numero}.${formato === 'pdf' ? 'pdf' : 'png'}`)
    toast(formato === 'pdf' ? 'PDF descargado' : 'Imagen guardada en descargas', 'success')
  } catch (e) { console.error(e); toast(e.message || 'No se pudo preparar el comprobante', 'error') }
  finally { ocultarLoader() }
}

/** Personal del colegio: imprime (la primera vez original, después duplicado) */
export async function imprimirComprobante(licenciaId, datos = null) {
  mostrarLoader('Preparando comprobante...')
  try {
    const c = datos ?? await apiLicencia.imprimir(licenciaId)
    const blob = await pdfLicencia(c, { duplicado: c.es_duplicado === true })
    // En el celular se muestra la foto (con los mismos datos: no se vuelve a llamar a imprimir_licencia)
    const imagen = sinVisorPdf() ? await imagenLicencia(c).catch(() => null) : null
    ocultarLoader()
    mostrarPdf(blob, c.es_duplicado ? `Duplicado · ${c.numero}` : `Licencia ${c.numero}`, { imagen })
  } catch (e) { ocultarLoader(); console.error(e); toast(e.message || 'No se pudo preparar el comprobante', 'error') }
}

/** Botones de descarga para el padre o el estudiante (SVG, sin emojis) */
export function botonesDescarga(id) {
  const i = (d) => `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;">${d}</svg>`
  return `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
    <button class="btn btn-sm btn-secondary" data-lic-img="${id}">${i('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>')} Guardar imagen</button>
    <button class="btn btn-sm btn-secondary" data-lic-pdf="${id}">${i('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>')} Descargar PDF</button>
  </div>`
}
export function enlazarDescargas(cont) {
  cont.querySelectorAll('[data-lic-img]').forEach(b => b.onclick = () => descargarComprobante(b.dataset.licImg, 'imagen'))
  cont.querySelectorAll('[data-lic-pdf]').forEach(b => b.onclick = () => descargarComprobante(b.dataset.licPdf, 'pdf'))
}
