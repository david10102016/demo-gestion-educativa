// js/pagos/verificar-vista.js
// Pinta el resultado de verificar_recibo(). Lo usan la página pública (verificar.html) y el panel de la
// secretaría/director, así se ve igual en ambos. Solo estilos en línea y todo texto escapado.
import { escapeHtml as esc } from '../utils/sanitize.js'
import { MESES_CORTOS, METODOS, fmtBs, fechaLaPaz, fechaHoraLaPaz, normalizarNombre, ico } from './recibos-utils.js'

function mesesTexto(meses = []) {
  const porAnio = new Map()
  for (const m of meses) porAnio.set(m['año'], [...(porAnio.get(m['año']) ?? []), MESES_CORTOS[m.mes] ?? m.mes])
  return [...porAnio.entries()].map(([a, ms]) => `${ms.join(', ')} ${a}`).join(' · ')
}
const fila = (k, v) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid rgba(128,128,128,.25);"><span style="opacity:.7;">${esc(k)}</span><strong style="text-align:right;">${v}</strong></div>`

export function htmlVerificacion(r) {
  if (!r || r.encontrado !== true) {
    return `<div style="border:2px solid #b91c1c;border-radius:14px;padding:18px;text-align:center;">
      <div>${ico('no', 44, '#b91c1c')}</div><h2 style="margin:6px 0;color:#b91c1c;">Recibo no encontrado</h2>
      <p style="margin:0;opacity:.8;">El código no corresponde a ningún recibo emitido. Si el papel dice lo contrario, desconfíe y consulte en secretaría.</p></div>`
  }
  const anulado = r.estado === 'anulado'
  const color = anulado ? '#b91c1c' : '#047857'
  let html = `<div style="border:2px solid ${color};border-radius:14px;padding:18px;">
    <div style="text-align:center;margin-bottom:10px;"><div>${anulado ? ico('no', 44, '#b91c1c') : ico('ok', 44, '#047857')}</div>
      <h2 style="margin:4px 0;color:${color};">${anulado ? 'RECIBO ANULADO' : 'RECIBO VÁLIDO'}</h2>
      ${anulado && r.anulado_en ? `<div style="opacity:.8;">Anulado el ${esc(fechaLaPaz(r.anulado_en))}</div>` : ''}</div>
    ${fila('Colegio', esc(r.colegio))}${fila('N.º de recibo', esc(r.numero))}${fila('Fecha', esc(fechaLaPaz(r.fecha)))}
    ${fila('Total', `Bs ${esc(fmtBs(r.total_bs))}`)}${fila('Meses', esc(mesesTexto(r.meses)))}${fila('Estudiante', esc((r.estudiantes ?? []).join(', ')))}</div>`
  const d = r.detalle
  if (d) {
    html += `<div style="margin-top:14px;border:1px solid rgba(128,128,128,.35);border-radius:14px;padding:14px;">
      <div style="font-weight:700;margin-bottom:6px;">Detalle (solo personal del colegio)</div>
      ${fila('Pagó', esc(normalizarNombre(d.pagador) || '—'))}${fila('Método', esc(METODOS[d.metodo_pago] ?? d.metodo_pago))}
      ${fila('Atendió', esc(normalizarNombre(d.emitido_por) || '—'))}${fila('Emitido', esc(fechaHoraLaPaz(d.emitido_en)))}${fila('Impresiones', esc(d.impresiones))}
      ${d.motivo_anulacion ? fila('Motivo de anulación', esc(d.motivo_anulacion)) : ''}
      <div style="margin-top:8px;">${(d.lineas ?? []).map(l => `<div style="display:flex;justify-content:space-between;gap:10px;font-size:.9rem;padding:3px 0;">
        <span>${esc(normalizarNombre(l.estudiante))} · ${esc(l.curso ?? '')} · ${esc(MESES_CORTOS[l.mes])} ${esc(l['año'])}</span><span>${esc(fmtBs(l.monto_bs))}</span></div>`).join('')}</div></div>`
  }
  return html
}

/** Resultado de verificar_licencia() (migración 128): solo datos mínimos, igual con o sin sesión */
export function htmlVerificacionLicencia(r) {
  if (!r || r.encontrado !== true) {
    return `<div style="border:2px solid #b91c1c;border-radius:14px;padding:18px;text-align:center;">
      <div>${ico('no', 44, '#b91c1c')}</div><h2 style="margin:6px 0;color:#b91c1c;">Licencia no encontrada</h2>
      <p style="margin:0;opacity:.8;">El código no corresponde a ninguna licencia emitida. Si el comprobante dice lo contrario, desconfíe y consulte en el colegio.</p></div>`
  }
  const anulada = r.estado !== 'aprobada'
  const color = anulada ? '#b91c1c' : '#047857'
  return `<div style="border:2px solid ${color};border-radius:14px;padding:18px;">
    <div style="text-align:center;margin-bottom:10px;"><div>${anulada ? ico('no', 44, '#b91c1c') : ico('ok', 44, '#047857')}</div>
      <h2 style="margin:4px 0;color:${color};">${anulada ? 'LICENCIA ANULADA' : 'LICENCIA VÁLIDA'}</h2>
      ${anulada && r.anulada_en ? `<div style="opacity:.8;">Anulada el ${esc(fechaLaPaz(r.anulada_en))}</div>` : ''}</div>
    ${fila('Colegio', esc(r.colegio))}${fila('N.º de comprobante', esc(r.numero))}${fila('Estudiante', esc(r.estudiante))}
    ${fila('Desde', esc(fechaLaPaz(r.fecha_inicio)))}${fila('Hasta', esc(fechaLaPaz(r.fecha_fin)))}</div>`
}
