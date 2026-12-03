// js/pagos/recibos-pdf.js
// Construye el documento (definición de pdfmake) del recibo de pago. Función PURA: no toca el DOM ni la red,
// así se puede probar fuera del navegador. La impresión y el logo los resuelve recibos.js.
//
// Formatos (config.ancho_mm):
//   58  -> rollo térmico de 58 mm  (área imprimible ~48 mm)
//   80  -> rollo térmico de 80 mm  (área imprimible ~72 mm)
//   210 -> hoja A4 / carta de cualquier impresora común (valor por defecto): el recibo sale arriba de la hoja,
//          del mismo tamaño que uno térmico de 80 mm, con borde punteado para recortarlo
// En rollo térmico el alto es automático (el recibo mide lo que necesita) y todo va en negro, sin grises.

import { MESES_CORTOS, METODOS, fmtBs, montoEnLetras, fechaHoraLaPaz, fechaLaPaz, urlVerificacion, normalizarNombre } from './recibos-utils.js'

const MM = 72 / 25.4
const NEGRO = '#000000'

const FORMATOS = {
  58:  { pagina: 58 * MM, margenX: 5 * MM, base: 7.5, chico: 6.5, titulo: 9.5, total: 10.5, qr: 27, logo: 30 },
  80:  { pagina: 80 * MM, margenX: 4 * MM, base: 8.5, chico: 7,   titulo: 11,  total: 12,   qr: 32, logo: 40 },
  210: { pagina: 80 * MM, margenX: 0,      base: 9,   chico: 7.5, titulo: 12,  total: 13,   qr: 32, logo: 40 },
}

// Módulo de pdfmake = floor(fit / n): se calcula el lado real del QR para dejarlo centrado y nítido.
const CAP_M = [14, 26, 42, 62, 84, 106, 122, 152, 180, 213, 251, 287, 331, 362, 412]
function ladoQR(texto, maximo) {
  const bytes = new TextEncoder().encode(String(texto ?? '')).length
  const v = Math.max(1, CAP_M.findIndex(c => c >= bytes) + 1 || CAP_M.length)
  const n = 17 + 4 * v, modulo = Math.max(1, Math.floor(maximo / n))
  return n * modulo
}

const linea = (W, dash = true) => ({
  canvas: [{ type: 'line', x1: 0, y1: 0, x2: W, y2: 0, lineWidth: 0.6, lineColor: NEGRO, ...(dash ? { dash: { length: 2, space: 2 } } : {}) }],
  margin: [0, 3, 0, 3],
})

/** Agrupa las líneas del detalle por estudiante, respetando el orden */
function porEstudiante(detalle = []) {
  const mapa = new Map()
  for (const l of detalle) {
    const k = l.estudiante_id ?? l.estudiante
    if (!mapa.has(k)) mapa.set(k, { nombre: normalizarNombre(l.estudiante), curso: l.curso, lineas: [] })
    mapa.get(k).lineas.push(l)
  }
  return [...mapa.values()]
}

function nodosTicket(recibo, o, F, W, etiquetaCopia) {
  const cfg = recibo.config ?? {}
  const col = recibo.colegio ?? {}
  const txt = (text, extra = {}) => ({ text, color: NEGRO, fontSize: F.base, ...extra })
  const n = []

  if (etiquetaCopia) n.push(txt(etiquetaCopia, { alignment: 'center', bold: true, fontSize: F.chico, margin: [0, 0, 0, 3] }))

  if (o.logoDataUrl) n.push({ image: o.logoDataUrl, width: F.logo * MM, alignment: 'center', margin: [0, 0, 0, 3] })
  n.push(txt(String(col.nombre ?? '').toUpperCase(), { alignment: 'center', bold: true, fontSize: F.titulo - 1 }))
  const contacto = [col.direccion, col.telefono ? `Tel. ${col.telefono}` : ''].filter(Boolean).join(' · ')
  if (contacto) n.push(txt(contacto, { alignment: 'center', fontSize: F.chico }))
  n.push(linea(W))

  n.push(txt('RECIBO DE PAGO', { alignment: 'center', bold: true, fontSize: F.titulo }))
  n.push(txt(`N.º ${recibo.numero}`, { alignment: 'center', bold: true, fontSize: F.titulo - 1 }))
  n.push(txt(`Fecha: ${fechaHoraLaPaz(recibo.emitido_en)}`, { alignment: 'center', margin: [0, 1, 0, 0] }))

  if (recibo.estado === 'anulado') {
    n.push({ table: { widths: ['*'], body: [[txt('ANULADO', { alignment: 'center', bold: true, fontSize: F.titulo + 2, margin: [0, 2, 0, 2] })]] },
      layout: { hLineWidth: () => 1.2, vLineWidth: () => 1.2, hLineColor: () => NEGRO, vLineColor: () => NEGRO }, margin: [0, 4, 0, 0] })
    if (recibo.anulado_en) n.push(txt(`Anulado el ${fechaHoraLaPaz(recibo.anulado_en)}`, { alignment: 'center', fontSize: F.chico }))
  }
  if (o.duplicado) {
    const veces = Math.max(1, (recibo.impresiones ?? 2) - 1)
    n.push(txt(`DUPLICADO · reimpresión N.º ${veces}`, { alignment: 'center', bold: true, margin: [0, 3, 0, 0] }))
    n.push(txt(`Reimpreso: ${fechaHoraLaPaz(o.ahora ?? new Date())}`, { alignment: 'center', fontSize: F.chico }))
  }
  n.push(linea(W))

  for (const est of porEstudiante(recibo.detalle)) {
    n.push(txt(est.nombre ?? '', { bold: true }))
    if (est.curso) n.push(txt(est.curso, { fontSize: F.chico }))
    for (const l of est.lineas) {
      n.push({
        columns: [
          txt(`${l.concepto ?? 'Mensualidad'} ${MESES_CORTOS[l.mes] ?? l.mes} ${l['año'] ?? ''}`, { width: '*' }),
          txt(fmtBs(l.monto_bs), { width: 'auto', alignment: 'right' }),
        ], columnGap: 4,
      })
    }
    n.push({ text: '', margin: [0, 2, 0, 0] })
  }
  n.push(linea(W))

  n.push({ columns: [txt('TOTAL Bs', { bold: true, fontSize: F.total, width: '*' }),
    txt(fmtBs(recibo.total_bs), { bold: true, fontSize: F.total, width: 'auto', alignment: 'right' })], columnGap: 4 })
  n.push(txt(`Son: ${montoEnLetras(recibo.total_bs)}`, { fontSize: F.chico, margin: [0, 2, 0, 0] }))
  n.push(txt(`Método: ${METODOS[recibo.metodo_pago] ?? recibo.metodo_pago}`, { margin: [0, 3, 0, 0] }))
  if (recibo.pagador) n.push(txt(`Pagó: ${normalizarNombre(recibo.pagador)}`))
  if (recibo.emitido_por) n.push(txt(`Atendió: ${normalizarNombre(recibo.emitido_por)}`))
  n.push(linea(W))

  if (cfg.linea_firma_sello) {
    // Espacio para firmar y estampar el sello físico; va ANTES del QR para que el sello no lo tape
    n.push({ text: '', margin: [0, 0, 0, 18 * MM] })   // ~18 mm para firmar y estampar el sello
    n.push({ canvas: [{ type: 'line', x1: W * 0.1, y1: 0, x2: W * 0.9, y2: 0, lineWidth: 0.8, lineColor: NEGRO }] })
    n.push(txt('Firma y sello', { alignment: 'center', fontSize: F.chico, margin: [0, 1, 0, 4] }))
  }

  const url = urlVerificacion(o.origen ?? '', recibo.codigo)
  const lado = ladoQR(url, F.qr * MM)
  n.push({ qr: url, fit: lado, eccLevel: 'M', alignment: 'center', foreground: NEGRO, margin: [0, 2, 0, 2] })
  n.push(txt('Verifique este recibo escaneando el código', { alignment: 'center', fontSize: F.chico }))
  if (cfg.pie_texto) n.push(txt(cfg.pie_texto, { alignment: 'center', fontSize: F.chico, bold: true, margin: [0, 2, 0, 0] }))
  return n
}

/**
 * @param {object} recibo  Lo que devuelven emitir_recibo / reimprimir_recibo (numero, codigo, estado, emitido_en,
 *                         metodo_pago, total_bs, pagador, detalle[], emitido_por, impresiones, colegio{}, config{})
 * @param {object} o       { logoDataUrl, origen (https://dominio), duplicado, ahora }
 */
export function construirDocumentoRecibo(recibo, o = {}) {
  const cfg = recibo.config ?? {}
  const formato = [58, 80, 210].includes(Number(cfg.ancho_mm)) ? Number(cfg.ancho_mm) : 210
  const F = FORMATOS[formato]
  const copias = Number(cfg.copias) === 2 ? 2 : 1
  const etiquetas = copias === 2 ? ['ORIGINAL · PADRE / TUTOR', 'COPIA · COLEGIO'] : [null]

  if (formato === 210) {
    const W = F.pagina - 16                                   // ancho útil dentro del borde punteado
    const caja = (et) => ({
      table: { widths: [F.pagina], body: [[{ stack: nodosTicket(recibo, o, F, W, et), margin: [8, 8, 8, 8] }]] },
      layout: { hLineWidth: () => 0.8, vLineWidth: () => 0.8, hLineColor: () => NEGRO, vLineColor: () => NEGRO,
        hLineStyle: () => ({ dash: { length: 3 } }), vLineStyle: () => ({ dash: { length: 3 } }) },
    })
    const cajas = etiquetas.map(caja)
    return {
      pageSize: 'A4', pageMargins: [40, 40, 40, 40],
      content: copias === 2
        ? [{ columns: [{ width: F.pagina, stack: [cajas[0]] }, { width: F.pagina, stack: [cajas[1]] }], columnGap: 14 }]
        : [{ columns: [{ width: '*', text: '' }, { width: F.pagina, stack: [cajas[0]] }, { width: '*', text: '' }] }],
      defaultStyle: { color: NEGRO },
      info: { title: `Recibo ${recibo.numero}` },
    }
  }

  const W = F.pagina - 2 * F.margenX
  const content = []
  etiquetas.forEach((et, i) => {
    if (i > 0) content.push({ text: '', pageBreak: 'before' })
    content.push(...nodosTicket(recibo, o, F, W, et))
  })
  return {
    pageSize: { width: F.pagina, height: 'auto' },
    pageMargins: [F.margenX, 6, F.margenX, 12],
    content,
    defaultStyle: { color: NEGRO },
    info: { title: `Recibo ${recibo.numero}` },
  }
}

/**
 * Documento del cierre de caja del día (mismo ancho de papel que el recibo).
 * @param {object} c  fila de cierres_caja (o lo que devuelve cerrar_caja)
 */
export function construirDocumentoCierre(c, { colegio = {}, config = {}, cajero = '' } = {}) {
  const formato = [58, 80, 210].includes(Number(config.ancho_mm)) ? Number(config.ancho_mm) : 210
  const F = FORMATOS[formato]
  const W = formato === 210 ? F.pagina : F.pagina - 2 * F.margenX
  const txt = (text, extra = {}) => ({ text, color: NEGRO, fontSize: F.base, ...extra })
  const fila = (k, v, extra = {}) => ({ columns: [txt(k, { width: '*', ...extra }), txt(fmtBs(v), { width: 'auto', alignment: 'right', ...extra })], columnGap: 4 })
  const num = (x) => Number(x) || 0
  const totalCobrado = num(c.total_efectivo) + num(c.total_transferencia) + num(c.total_qr)
  const dif = num(c.diferencia)
  const n = [
    txt(String(colegio.nombre ?? '').toUpperCase(), { alignment: 'center', bold: true, fontSize: F.titulo - 1 }),
    linea(W),
    txt('CIERRE DE CAJA', { alignment: 'center', bold: true, fontSize: F.titulo }),
    txt(`Fecha: ${fechaLaPaz(c.fecha)}`, { alignment: 'center' }),
    ...(cajero ? [txt(`Cajero: ${normalizarNombre(cajero)}`, { alignment: 'center' })] : []),
    ...(c.cerrado_en ? [txt(`Cerrado: ${fechaHoraLaPaz(c.cerrado_en)}`, { alignment: 'center', fontSize: F.chico })] : []),
    linea(W),
    fila('Efectivo', c.total_efectivo), fila('Transferencia', c.total_transferencia), fila('QR', c.total_qr),
    linea(W, false),
    fila('TOTAL COBRADO', totalCobrado, { bold: true, fontSize: F.total }),
    txt(`Recibos emitidos: ${num(c.n_recibos)}`, { margin: [0, 2, 0, 0] }),
    ...(num(c.n_anulados) ? [txt(`Anulados: ${num(c.n_anulados)} (Bs ${fmtBs(c.monto_anulados)})`, { fontSize: F.chico })] : []),
    linea(W),
    txt('ARQUEO DE EFECTIVO', { bold: true, alignment: 'center' }),
    fila('Fondo inicial', c.fondo_inicial), fila('+ Efectivo cobrado', c.total_efectivo), fila('- Entregado / depositado', c.efectivo_entregado),
    fila('= Esperado en caja', c.efectivo_esperado, { bold: true }), fila('Contado', c.efectivo_contado, { bold: true }),
    fila(dif === 0 ? 'Diferencia' : (dif > 0 ? 'Diferencia (sobra)' : 'Diferencia (falta)'), dif, { bold: true, fontSize: F.total }),
    ...(c.observacion ? [txt(`Obs.: ${c.observacion}`, { fontSize: F.chico, margin: [0, 3, 0, 0] })] : []),
    linea(W),
    { text: '', margin: [0, 0, 0, 14 * MM] },
    { canvas: [{ type: 'line', x1: W * 0.1, y1: 0, x2: W * 0.9, y2: 0, lineWidth: 0.8, lineColor: NEGRO }] },
    txt('Cajero', { alignment: 'center', fontSize: F.chico, margin: [0, 1, 0, 0] }),
  ]
  if (formato === 210) {
    return { pageSize: 'A4', pageMargins: [40, 40, 40, 40], defaultStyle: { color: NEGRO },
      content: [{ columns: [{ width: '*', text: '' }, { width: F.pagina, stack: n }, { width: '*', text: '' }] }] }
  }
  return { pageSize: { width: F.pagina, height: 'auto' }, pageMargins: [F.margenX, 6, F.margenX, 12], content: n, defaultStyle: { color: NEGRO } }
}
