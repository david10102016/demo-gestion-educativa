// js/pagos/recibos-secretaria-ui.js
// Panel de la secretaría: ofrecer el recibo al cobrar/aprobar, "Caja del día" (cierre con arqueo) y "Verificar recibo".
// Todo queda oculto si el director no activó los recibos (Configuración > Recibos y caja).
import { supabase } from '../config/supabase-config.js'
import { toast, confirmar } from '../utils/ui.js'
import { escapeHtml as esc } from '../utils/sanitize.js'
import { recibosActivos, api, emitirEImprimir, reimprimirRecibo, imprimirCierre, hoyLaPaz } from './recibos.js'
import { fmtBs, fechaHoraLaPaz, fechaLaPaz, METODOS, extraerCodigoRecibo, normalizarNombre, ico, ayuda } from './recibos-utils.js'
import { htmlVerificacion } from './verificar-vista.js'

const $ = (id) => document.getElementById(id)
let _activo = false
let _perfil = null
let _fecha = null
let _lector = null

export const recibosSecretariaActivo = () => _activo

export async function initRecibosSecretaria(perfil) {
  _perfil = perfil
  _activo = await recibosActivos()
  document.querySelectorAll('[data-recibos]').forEach(el => el.classList.toggle('hidden', !_activo))
  return _activo
}

/** Pregunta si emitir el recibo de estos pagos APROBADOS y, si acepta, lo emite y abre la impresión */
export async function ofrecerRecibo(pagoIds, { pagador = null, metodo = null } = {}) {
  if (!_activo || !pagoIds?.length) return null
  const ok = await confirmar('Recibo de pago', '¿Emitir e imprimir el recibo de este pago?', 'Emitir recibo', 'Ahora no')
  return ok ? emitirEImprimir(pagoIds, { pagador, metodo }) : null
}

/** Hook que usa navegarA() del panel */
export function alAbrirSeccion(seccion) {
  if (!_activo) return
  if (seccion === 'caja') cargarCaja()
  if (seccion === 'verificar') pintarVerificar()
  if (seccion !== 'verificar') detenerLector()
}

// ═════════════════════════ CAJA DEL DÍA ═════════════════════════
const num = (id) => { const v = parseFloat($(id)?.value); return Number.isFinite(v) ? v : 0 }

export async function cargarCaja(fecha = _fecha) {
  const c = $('caja-contenido'); if (!c) return
  _fecha = fecha || hoyLaPaz()
  c.innerHTML = '<div class="empty-state"><p>Cargando caja...</p></div>'
  let r
  try { r = await api.cajaResumen(_fecha) } catch (e) { c.innerHTML = `<div class="empty-state"><p>${esc(e.message)}</p></div>`; return }
  const { data: { user } } = await supabase.auth.getUser()
  const { data: recibos } = await supabase.from('recibos')
    .select('id, numero, estado, total_bs, metodo_pago, emitido_en, pagador')
    .eq('fecha_emision', _fecha).eq('emitido_por', user.id).order('emitido_en', { ascending: true })
  const cierre = r.cierre
  const cerrada = cierre?.estado === 'cerrado'
  const tarjeta = (t, v, sub = '') => `<div class="stat-card"><div class="stat-card-value">${v}</div><div class="stat-card-label">${t}</div>${sub ? `<div class="stat-card-sub">${sub}</div>` : ''}</div>`

  c.innerHTML = `
    ${ayuda('<strong>Caja del día:</strong> muestra lo que usted cobró hoy con recibo, separado por método (efectivo, transferencia y QR). Al terminar la jornada cuente el efectivo y cierre la caja: el sistema calcula si sobra o falta. Una vez cerrada, ya no puede emitir más recibos ese día; si necesita hacerlo, pida al director que reabra la caja.')}
    <div class="filtros-row" style="margin-bottom:14px;">
      <label class="text-sm">Fecha <input type="date" id="caja-fecha" value="${esc(_fecha)}" max="${esc(hoyLaPaz())}" style="margin-left:6px;"></label>
      ${cerrada ? '<span class="badge badge-success">Caja cerrada</span>' : cierre?.estado === 'reabierto' ? '<span class="badge badge-warning">Reabierta por el director</span>' : '<span class="badge badge-neutral">Abierta</span>'}
    </div>
    <div class="stats-row" style="margin-bottom:18px;">
      ${tarjeta('Efectivo', 'Bs ' + fmtBs(r.efectivo))}${tarjeta('Transferencia', 'Bs ' + fmtBs(r.transferencia))}${tarjeta('QR', 'Bs ' + fmtBs(r.qr))}
      ${tarjeta('Recibos emitidos', r.n_recibos, r.n_anulados ? `${r.n_anulados} anulado(s): Bs ${fmtBs(r.monto_anulados)}` : '')}
    </div>
    ${cerrada ? bloqueCerrado(cierre) : bloqueArqueo(r)}
    <div class="card" style="margin-top:18px;"><div class="card-title">Recibos de ${esc(fechaLaPaz(_fecha))}</div>
      ${tablaRecibos(recibos ?? [])}</div>`

  $('caja-fecha').onchange = (e) => cargarCaja(e.target.value || hoyLaPaz())
  c.querySelectorAll('[data-reimprimir]').forEach(b => b.onclick = () => reimprimirRecibo(b.dataset.reimprimir))
  if (cerrada) $('btn-imprimir-cierre').onclick = () => imprimirCierre(cierre, { cajero: _perfil?.nombre_completo ?? '' })
  else {
    const calc = () => {
      const esperado = num('caja-fondo') + Number(r.efectivo) - num('caja-entregado')
      const dif = Math.round((num('caja-contado') - esperado) * 100) / 100
      $('caja-esperado').textContent = 'Bs ' + fmtBs(esperado)
      const d = $('caja-dif'); d.textContent = (dif > 0 ? '+' : '') + fmtBs(dif) + (dif === 0 ? ' (cuadra)' : dif > 0 ? ' (sobra)' : ' (falta)')
      d.style.color = dif === 0 ? '#047857' : '#b91c1c'
    }
    ;['caja-fondo', 'caja-entregado', 'caja-contado'].forEach(id => $(id).oninput = calc); calc()
    $('btn-cerrar-caja').onclick = () => cerrarCajaUI(r)
  }
}

function bloqueArqueo(r) {
  return `<div class="card"><div class="card-title">Cierre y arqueo del efectivo</div>
    <p class="text-sm text-muted" style="margin-bottom:12px;">Cuente el efectivo que queda en caja. El sistema compara con lo cobrado en efectivo. Transferencias y QR no se cuentan: se concilian con el banco.</p>
    <div class="grid-3">
      <div class="form-group"><label>Fondo inicial (cambio con el que empezó) Bs</label><input type="number" id="caja-fondo" min="0" step="0.01" value="0"></div>
      <div class="form-group"><label>Efectivo entregado a dirección o depositado Bs</label><input type="number" id="caja-entregado" min="0" step="0.01" value="0"></div>
      <div class="form-group"><label>Efectivo contado en caja Bs *</label><input type="number" id="caja-contado" min="0" step="0.01" placeholder="0.00"></div>
    </div>
    <div style="display:flex;gap:28px;flex-wrap:wrap;margin:6px 0 12px;"><div>Esperado en caja: <strong id="caja-esperado">—</strong></div><div>Diferencia: <strong id="caja-dif">—</strong></div></div>
    <div class="form-group"><label>Observación (obligatoria si hay diferencia)</label><textarea id="caja-obs" rows="2" maxlength="300"></textarea></div>
    <button class="btn btn-primary" id="btn-cerrar-caja">Cerrar caja del día</button></div>`
}
function bloqueCerrado(c) {
  const dif = Number(c.diferencia)
  return `<div class="card"><div class="card-title">Caja cerrada ${c.cerrado_en ? '· ' + esc(fechaHoraLaPaz(c.cerrado_en)) : ''}</div>
    <div class="grid-3">
      <div>Esperado en caja<br><strong>Bs ${fmtBs(c.efectivo_esperado)}</strong></div><div>Contado<br><strong>Bs ${fmtBs(c.efectivo_contado)}</strong></div>
      <div>Diferencia<br><strong style="color:${dif === 0 ? '#047857' : '#b91c1c'}">${fmtBs(dif)}</strong></div></div>
    ${c.observacion ? `<p class="text-sm" style="margin-top:8px;">Obs.: ${esc(c.observacion)}</p>` : ''}
    <p class="text-sm text-muted" style="margin-top:8px;">Un cierre no se edita y, con la caja cerrada, no se emiten más recibos ese día. Si hay un error o necesita seguir cobrando, el director puede reabrirla.</p>
    <button class="btn btn-secondary" id="btn-imprimir-cierre">${ico('imprimir')} Imprimir cierre</button></div>`
}
function tablaRecibos(lista) {
  if (!lista.length) return '<div class="empty-state"><p>Sin recibos emitidos en esta fecha</p></div>'
  return `<div class="table-wrapper"><table><thead><tr><th>N.º</th><th>Hora</th><th>Pagó</th><th>Método</th><th style="text-align:right;">Total Bs</th><th>Estado</th><th></th></tr></thead><tbody>
    ${lista.map(x => `<tr><td>${esc(x.numero)}</td><td>${esc(fechaHoraLaPaz(x.emitido_en).slice(11))}</td><td>${esc(normalizarNombre(x.pagador) || '—')}</td><td>${esc(METODOS[x.metodo_pago] ?? x.metodo_pago)}</td>
      <td style="text-align:right;">${fmtBs(x.total_bs)}</td><td>${x.estado === 'anulado' ? '<span class="badge badge-error">Anulado</span>' : '<span class="badge badge-success">Vigente</span>'}</td>
      <td><button class="btn btn-sm btn-secondary" data-reimprimir="${esc(x.id)}" title="Imprimir duplicado">${ico('imprimir')} Duplicado</button></td></tr>`).join('')}</tbody></table></div>`
}

async function cerrarCajaUI(r) {
  const contado = $('caja-contado').value
  if (contado === '') { toast('Escribe el efectivo contado en caja', 'error'); return }
  const ok = await confirmar('Cerrar caja', 'Después de cerrar no podrá editar este día ni emitir más recibos hoy. Solo el director puede reabrir la caja. ¿Continuar?', 'Cerrar caja', 'Cancelar')
  if (!ok) return
  try {
    await api.cerrarCaja({ fecha: _fecha, contado: num('caja-contado'), entregado: num('caja-entregado'), fondo: num('caja-fondo'), observacion: $('caja-obs').value.trim() || null })
    toast('Caja cerrada', 'success')
    await cargarCaja(_fecha)
  } catch (e) { toast(e.message, 'error') }
}

// ═════════════════════════ VERIFICAR RECIBO ═════════════════════════
function pintarVerificar() {
  const c = $('verificar-contenido'); if (!c || c.dataset.listo) return
  c.dataset.listo = '1'
  c.innerHTML = `
    ${ayuda('<strong>Verificar recibo:</strong> sirve para comprobar que un recibo en papel es auténtico, por ejemplo cuando un padre dice que ya pagó. El sistema muestra si el recibo es válido o fue anulado, y el monto y los meses guardados. Si lo impreso no coincide con lo que muestra la pantalla, el papel fue alterado.')}
    <div class="card"><div class="card-title">Verificar un recibo</div>
      <p class="text-sm text-muted" style="margin-bottom:12px;">Escanee el QR del papel, o escriba el número (REC-2026-000123). También sirve un lector USB: apunte al QR con el cursor en el campo. El sistema solo acepta QR de este colegio.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <input type="text" id="ver-texto" placeholder="N.º de recibo o QR" style="flex:1;min-width:220px;" autocomplete="off">
        <button class="btn btn-primary" id="ver-buscar">Verificar</button>
        <button class="btn btn-secondary" id="ver-camara">${ico('camara')} Escanear con la cámara</button>
      </div>
      <div id="ver-lector" style="max-width:320px;margin-top:12px;"></div>
    </div>
    <div id="ver-resultado" style="margin-top:16px;max-width:520px;"></div>`
  $('ver-buscar').onclick = () => verificarTexto($('ver-texto').value)
  $('ver-texto').onkeydown = (e) => { if (e.key === 'Enter') verificarTexto(e.target.value) }
  $('ver-camara').onclick = iniciarLector
}

async function verificarTexto(texto) {
  const t = String(texto ?? '').trim()
  const out = $('ver-resultado')
  if (!t) return
  out.innerHTML = '<p>Verificando…</p>'
  let codigo = null, reciboId = null
  const ext = extraerCodigoRecibo(t, location.host)
  if (ext.ok) codigo = ext.codigo
  else if (/^[A-Za-z]{2,5}-\d{4}-\d{1,6}$/.test(t)) {
    const { data } = await supabase.from('recibos').select('id, codigo_verificacion').eq('numero', t.toUpperCase()).maybeSingle()
    if (!data) { out.innerHTML = htmlVerificacion({ encontrado: false }); return }
    codigo = data.codigo_verificacion; reciboId = data.id
  } else { out.innerHTML = `<div class="card"><p>${esc(ext.motivo)}</p></div>`; return }
  try {
    const r = await api.verificar(codigo)
    if (r.encontrado && !reciboId) {
      const { data } = await supabase.from('recibos').select('id').eq('codigo_verificacion', codigo).maybeSingle()
      reciboId = data?.id ?? null
    }
    out.innerHTML = htmlVerificacion(r) + (reciboId ? `<div style="margin-top:12px;"><button class="btn btn-secondary" id="ver-reimprimir">${ico('imprimir')} Imprimir duplicado</button></div>` : '')
    $('ver-reimprimir')?.addEventListener('click', () => reimprimirRecibo(reciboId))
  } catch (e) { out.innerHTML = `<div class="card"><p>${esc(e.message)}</p></div>` }
}

async function iniciarLector() {
  if (typeof window.Html5Qrcode === 'undefined') { toast('El lector de QR no está disponible. Escriba el número del recibo.', 'warning'); return }
  await detenerLector()
  _lector = new window.Html5Qrcode('ver-lector')
  try {
    await _lector.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 220, height: 220 } },
      async (texto) => { await detenerLector(); $('ver-texto').value = ''; verificarTexto(texto) }, () => {})
  } catch { toast('No se pudo abrir la cámara. Revise el permiso del navegador.', 'error'); _lector = null }
}
async function detenerLector() {
  if (!_lector) return
  try { await _lector.stop(); _lector.clear() } catch { /* ya estaba detenido */ }
  _lector = null
}

