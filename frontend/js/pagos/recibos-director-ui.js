// js/pagos/recibos-director-ui.js
// Panel del director:
//   · Configuración > "Recibos y caja"  (activar, formato de papel, prefijo, logo, firma y sello, copias, pie, métodos)
//   · Pagos > Recibos emitidos (reimprimir y ANULAR con motivo)
//   · Pagos > Cierres de caja (ver las diferencias y reabrir con motivo)
//   · Pagos > Conciliación con el banco (resumen)
// El director controla; quien emite los recibos es la secretaría.
import { supabase } from '../config/supabase-config.js'
import { toast, confirmar } from '../utils/ui.js'
import { escapeHtml as esc } from '../utils/sanitize.js'
import { api, miColegioId, obtenerConfigRecibos, invalidarConfigRecibos, recibosActivos, reimprimirRecibo, imprimirCierre, imprimirPrueba, pedirMotivo, hoyLaPaz, CONFIG_POR_DEFECTO } from './recibos.js'
import { fmtBs, fechaLaPaz, fechaHoraLaPaz, METODOS, nombreCorto, normalizarNombre, ico, ayuda } from './recibos-utils.js'

const $ = (id) => document.getElementById(id)
const primerDiaMes = () => hoyLaPaz().slice(0, 8) + '01'

// ═════════════════════════ CONFIGURACIÓN ═════════════════════════
export async function renderConfigRecibos(c) {
  invalidarConfigRecibos()
  const cfg = await obtenerConfigRecibos(true)
  const metodos = cfg.metodos_habilitados ?? CONFIG_POR_DEFECTO.metodos_habilitados
  const fmt = (v, t, ayuda) => `<label style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;cursor:pointer;">
      <input type="radio" name="rc-ancho" value="${v}" ${Number(cfg.ancho_mm) === v ? 'checked' : ''} style="margin-top:4px;"><span><strong>${t}</strong><br><span class="text-sm text-muted">${ayuda}</span></span></label>`
  c.innerHTML = `
    <div class="card">
      <div class="card-title">Recibos y caja</div>
      ${ayuda('Aquí decide si su colegio usa recibos y cómo se imprimen. Los recibos son comprobantes <strong>internos</strong> (no son factura). <strong>La secretaría</strong> los emite al cobrar en efectivo o al aprobar un pago del padre; cada uno lleva un número único y un QR para comprobar que es auténtico. <strong>Usted</strong> los controla desde Pagos: ve la lista, anula con motivo y revisa los cierres de caja. Mientras estén desactivados, nada de esto aparece.')}
      <label style="display:flex;align-items:center;gap:12px;cursor:pointer;margin-bottom:6px;">
        <input type="checkbox" id="rc-activo" ${cfg.activo ? 'checked' : ''} style="width:20px;height:20px;">
        <span style="font-weight:600;" id="rc-activo-txt">${cfg.activo ? 'Recibos activados' : 'Recibos desactivados'}</span></label>
      <p class="text-xs text-muted">Requiere el plan avanzado con Finanzas habilitado. Si los desactiva, todo se oculta y lo emitido queda guardado.</p>
    </div>
    <div class="card" style="margin-top:16px;">
      <div class="card-title">Papel e impresora</div>
      ${fmt(210, 'Hoja carta o A4 (impresora común, recomendado)', 'Para impresoras Canon, Epson de tinta o láser. El recibo sale arriba de la hoja con el mismo tamaño que uno térmico de 80 mm, con borde punteado para recortarlo.')}
      ${fmt(80, 'Rollo térmico de 80 mm', 'Si el colegio tiene una impresora de tickets (Epson TM-T20, TM-m30 y similares).')}
      ${fmt(58, 'Rollo térmico de 58 mm', 'Impresoras de tickets pequeñas o portátiles.')}
      <div class="text-sm text-muted" style="margin-top:10px;background:var(--color-bg);padding:10px 12px;border-radius:10px;">
        <strong>Cómo imprimir:</strong> al pulsar Imprimir elija su impresora y deje la escala en <em>100 %</em> (tamaño real). En rollo térmico elija además el papel de 58 u 80 mm y márgenes en <em>Ninguno</em>. Haga primero un recibo de prueba.</div>
    </div>
    <div class="card" style="margin-top:16px;">
      <div class="card-title">Contenido del recibo</div>
      <div class="grid-2">
        <div class="form-group"><label>Prefijo del número (2 a 5 letras)</label><input type="text" id="rc-prefijo" maxlength="5" value="${esc(cfg.prefijo)}" style="text-transform:uppercase;"><span class="text-xs text-muted">Ejemplo: REC-2026-000123. Solo se puede cambiar antes de emitir el primer recibo del año, para que la numeración sea continua.</span></div>
        <div class="form-group"><label>Copias</label><select id="rc-copias"><option value="1" ${cfg.copias === 1 ? 'selected' : ''}>1 (solo el original)</option><option value="2" ${cfg.copias === 2 ? 'selected' : ''}>2 (original y copia del colegio)</option></select></div>
      </div>
      <label style="display:flex;gap:10px;align-items:center;margin:8px 0;cursor:pointer;"><input type="checkbox" id="rc-logo" ${cfg.mostrar_logo ? 'checked' : ''}> Mostrar el logo del colegio <span class="text-xs text-muted">(en rollo térmico sale en blanco y negro; si se ve mal, suba una versión simple de un solo color)</span></label>
      <label style="display:flex;gap:10px;align-items:center;margin:8px 0;cursor:pointer;"><input type="checkbox" id="rc-firma" ${cfg.linea_firma_sello ? 'checked' : ''}> Incluir línea de <strong>firma y sello</strong> <span class="text-xs text-muted">(espacio de unos 18 mm, antes del QR)</span></label>
      <div class="form-group" style="margin-top:10px;"><label>Texto al pie</label><input type="text" id="rc-pie" maxlength="120" value="${esc(cfg.pie_texto)}"></div>
      <div class="form-group"><label>Métodos de pago habilitados</label>
        <div style="display:flex;gap:18px;flex-wrap:wrap;">${Object.entries(METODOS).map(([k, v]) => `<label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" name="rc-metodo" value="${k}" ${metodos.includes(k) ? 'checked' : ''}> ${v}</label>`).join('')}</div></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">
        <button class="btn btn-primary" id="rc-guardar">Guardar</button>
        <button class="btn btn-secondary" id="rc-prueba">${ico('imprimir')} Imprimir recibo de prueba</button>
      </div>
    </div>`
  const leer = () => ({
    activo: $('rc-activo').checked,
    ancho_mm: Number(document.querySelector('input[name="rc-ancho"]:checked')?.value ?? 210),
    prefijo: $('rc-prefijo').value.trim().toUpperCase(),
    copias: Number($('rc-copias').value), mostrar_logo: $('rc-logo').checked, linea_firma_sello: $('rc-firma').checked,
    pie_texto: $('rc-pie').value.trim(),
    metodos_habilitados: [...document.querySelectorAll('input[name="rc-metodo"]:checked')].map(i => i.value),
  })
  $('rc-activo').onchange = (e) => { $('rc-activo-txt').textContent = e.target.checked ? 'Recibos activados' : 'Recibos desactivados' }
  $('rc-prueba').onclick = () => imprimirPrueba({ ...leer(), activo: true })
  $('rc-guardar').onclick = async () => {
    const v = leer()
    if (!/^[A-Z]{2,5}$/.test(v.prefijo)) { toast('El prefijo debe tener de 2 a 5 letras (sin números ni espacios)', 'error'); return }
    if (!v.metodos_habilitados.length) { toast('Habilite al menos un método de pago', 'error'); return }
    const { error } = await supabase.from('config_recibos').upsert({ colegio_id: await miColegioId(), ...v }, { onConflict: 'colegio_id' })
    if (error) { console.error(error); toast(/prefijo/i.test(error.message ?? '') ? error.message : 'No se pudo guardar la configuración', 'error'); return }
    invalidarConfigRecibos()
    toast('Configuración guardada', 'success')
    initRecibosDirector()
  }
}

// ═════════════════════════ PAGOS: RECIBOS, CIERRES, CONCILIACIÓN ═════════════════════════
export async function initRecibosDirector() {
  const activo = await recibosActivos()
  ;['card-recibos', 'card-cierres'].forEach(id => $(id)?.classList.toggle('hidden', !activo))
  if (!activo) { $('card-conciliacion')?.classList.add('hidden'); return }
  await Promise.all([pintarRecibos(), pintarCierres(), pintarConciliacion()])
}

const filtrosFecha = (pref) => `<input type="date" id="${pref}-desde" value="${primerDiaMes()}" style="max-width:160px;"> <input type="date" id="${pref}-hasta" value="${hoyLaPaz()}" style="max-width:160px;">`

async function pintarRecibos() {
  const c = $('pagos-recibos-lista'); if (!c) return
  if (!c.dataset.listo) {
    c.dataset.listo = '1'
    c.innerHTML = `${ayuda('Todos los recibos que emitió la secretaría. Puede reimprimir un duplicado o <strong>anular</strong> un recibo mal emitido, siempre con un motivo: el recibo queda marcado como ANULADO (su QR lo mostrará así) y los meses quedan libres para emitir uno nuevo. Nada se borra.')}
      <div class="filtros-row" style="margin-bottom:12px;display:flex;gap:8px;flex-wrap:wrap;">${filtrosFecha('rec')}
      <select id="rec-estado"><option value="">Todos</option><option value="vigente">Vigentes</option><option value="anulado">Anulados</option></select>
      <input type="text" id="rec-buscar" placeholder="Buscar por n.º o nombre..." style="flex:1;min-width:180px;">
      <button class="btn btn-secondary btn-sm" id="rec-ir">Ver</button></div><div id="rec-tabla"></div>`
    $('rec-ir').onclick = pintarRecibos
    $('rec-buscar').oninput = () => { clearTimeout(pintarRecibos._t); pintarRecibos._t = setTimeout(pintarRecibos, 300) }
  }
  const t = $('rec-tabla'); t.innerHTML = '<p class="text-sm text-muted">Cargando...</p>'
  let q = supabase.from('recibos')
    .select('id, numero, fecha_emision, estado, total_bs, metodo_pago, pagador, detalle, motivo_anulacion, emisor:usuarios!recibos_emitido_por_fkey(nombre_completo)')
    .gte('fecha_emision', $('rec-desde').value).lte('fecha_emision', $('rec-hasta').value)
    .order('emitido_en', { ascending: false }).limit(300)
  if ($('rec-estado').value) q = q.eq('estado', $('rec-estado').value)
  const { data, error } = await q
  if (error) { t.innerHTML = '<p class="text-sm">No se pudo cargar. ¿Se aplicó la migración 124?</p>'; return }
  const b = $('rec-buscar').value.trim().toLowerCase()
  const lista = (data ?? []).filter(r => !b || r.numero.toLowerCase().includes(b) || (r.pagador ?? '').toLowerCase().includes(b) ||
    (r.detalle ?? []).some(l => (l.estudiante ?? '').toLowerCase().includes(b)))
  if (!lista.length) { t.innerHTML = '<div class="empty-state"><p>Sin recibos en el período</p></div>'; return }
  const total = lista.filter(r => r.estado === 'vigente').reduce((s, r) => s + Number(r.total_bs), 0)
  t.innerHTML = `<div class="table-wrapper"><table><thead><tr><th>N.º</th><th>Fecha</th><th>Estudiante(s)</th><th>Método</th><th style="text-align:right;">Total Bs</th><th>Emitió</th><th>Estado</th><th></th></tr></thead><tbody>
    ${lista.map(r => {
      const ests = [...new Set((r.detalle ?? []).map(l => nombreCorto(l.estudiante)))].join(', ')
      return `<tr><td>${esc(r.numero)}</td><td>${esc(fechaLaPaz(r.fecha_emision))}</td><td>${esc(ests)}</td><td>${esc(METODOS[r.metodo_pago] ?? r.metodo_pago)}</td>
        <td style="text-align:right;">${fmtBs(r.total_bs)}</td><td>${esc(normalizarNombre(r.emisor?.nombre_completo))}</td>
        <td>${r.estado === 'anulado' ? `<span class="badge badge-error" title="${esc(r.motivo_anulacion ?? '')}">Anulado</span>` : '<span class="badge badge-success">Vigente</span>'}</td>
        <td style="white-space:nowrap;"><button class="btn btn-sm btn-secondary" data-reimp="${esc(r.id)}" title="Imprimir duplicado">${ico('imprimir')}</button>
          ${r.estado === 'vigente' ? `<button class="btn btn-sm btn-danger" data-anular="${esc(r.id)}" data-num="${esc(r.numero)}">Anular</button>` : ''}</td></tr>`
    }).join('')}</tbody></table></div><p class="text-sm" style="margin-top:8px;"><strong>Total vigente del período: Bs ${fmtBs(total)}</strong> (${lista.filter(r => r.estado === 'vigente').length} recibos)</p>`
  t.querySelectorAll('[data-reimp]').forEach(x => x.onclick = () => reimprimirRecibo(x.dataset.reimp))
  t.querySelectorAll('[data-anular]').forEach(x => x.onclick = async () => {
    const motivo = await pedirMotivo(`Anular el recibo ${x.dataset.num}`, 'El recibo quedará ANULADO (su QR lo mostrará) y los pagos quedarán libres para emitir otro. Escribe el motivo.', 'Anular recibo')
    if (!motivo) return
    try { await api.anular(x.dataset.anular, motivo); toast('Recibo anulado', 'success'); pintarRecibos() } catch (e) { toast(e.message, 'error') }
  })
}

async function pintarCierres() {
  const c = $('pagos-cierres-lista'); if (!c) return
  if (!c.dataset.listo) {
    c.dataset.listo = '1'
    c.innerHTML = `${ayuda('Cada día la secretaría cuenta el efectivo y cierra su caja. Aquí ve esos cierres: lo cobrado por método, lo que debía haber en caja, lo que contó y la <strong>diferencia</strong> (en rojo si sobra o falta; pase el mouse para ver su explicación). Si hay un error, puede <strong>reabrir</strong> el cierre con un motivo para que lo corrija.')}
      <div class="filtros-row" style="margin-bottom:12px;display:flex;gap:8px;flex-wrap:wrap;">${filtrosFecha('cie')}<button class="btn btn-secondary btn-sm" id="cie-ir">Ver</button></div><div id="cie-tabla"></div>`
    $('cie-ir').onclick = pintarCierres
  }
  const t = $('cie-tabla'); t.innerHTML = '<p class="text-sm text-muted">Cargando...</p>'
  const { data, error } = await supabase.from('cierres_caja')
    .select('*, cajero:usuarios!cierres_caja_cajero_id_fkey(nombre_completo)')
    .gte('fecha', $('cie-desde').value).lte('fecha', $('cie-hasta').value).order('fecha', { ascending: false }).limit(200)
  if (error) { t.innerHTML = '<p class="text-sm">No se pudo cargar. ¿Se aplicó la migración 124?</p>'; return }
  if (!data?.length) { t.innerHTML = '<div class="empty-state"><p>Sin cierres de caja en el período</p></div>'; return }
  t.innerHTML = `<div class="table-wrapper"><table><thead><tr><th>Fecha</th><th>Cajero</th><th style="text-align:right;">Efectivo</th><th style="text-align:right;">Transf.</th><th style="text-align:right;">QR</th><th style="text-align:right;">Esperado</th><th style="text-align:right;">Contado</th><th style="text-align:right;">Diferencia</th><th>Estado</th><th></th></tr></thead><tbody>
    ${data.map(r => { const d = Number(r.diferencia)
      return `<tr><td>${esc(fechaLaPaz(r.fecha))}</td><td>${esc(normalizarNombre(r.cajero?.nombre_completo))}</td><td style="text-align:right;">${fmtBs(r.total_efectivo)}</td><td style="text-align:right;">${fmtBs(r.total_transferencia)}</td><td style="text-align:right;">${fmtBs(r.total_qr)}</td>
        <td style="text-align:right;">${fmtBs(r.efectivo_esperado)}</td><td style="text-align:right;">${fmtBs(r.efectivo_contado)}</td>
        <td style="text-align:right;font-weight:700;color:${d === 0 ? '#047857' : '#b91c1c'};" title="${esc(r.observacion ?? '')}">${d === 0 ? '0,00' : fmtBs(d)}</td>
        <td>${r.estado === 'cerrado' ? '<span class="badge badge-success">Cerrado</span>' : '<span class="badge badge-warning">Reabierto</span>'}</td>
        <td style="white-space:nowrap;"><button class="btn btn-sm btn-secondary" data-imp-cierre="${esc(r.id)}" title="Imprimir cierre">${ico('imprimir')}</button>${r.estado === 'cerrado' ? `<button class="btn btn-sm btn-secondary" data-reabrir="${esc(r.id)}">Reabrir</button>` : ''}</td></tr>` }).join('')}</tbody></table></div>`
  t.querySelectorAll('[data-imp-cierre]').forEach(x => x.onclick = () => { const r = data.find(k => k.id === x.dataset.impCierre); imprimirCierre(r, { cajero: r.cajero?.nombre_completo ?? '' }) })
  t.querySelectorAll('[data-reabrir]').forEach(x => x.onclick = async () => {
    const motivo = await pedirMotivo('Reabrir el cierre de caja', 'La secretaria podrá cerrar de nuevo ese día. Escribe el motivo.', 'Reabrir')
    if (!motivo) return
    try { await api.reabrirCierre(x.dataset.reabrir, motivo); toast('Cierre reabierto', 'success'); pintarCierres() } catch (e) { toast(e.message, 'error') }
  })
}

async function pintarConciliacion() {
  const card = $('card-conciliacion'), c = $('pagos-conciliacion-resumen'); if (!card || !c) return
  const { data, error } = await supabase.from('pagos_mensualidad').select('monto_bs, conciliado_en')
    .not('tutor_id', 'is', null).eq('estado', 'aprobado').or('metodo_pago.is.null,metodo_pago.neq.efectivo').limit(5000)
  if (error) { card.classList.add('hidden'); return }             // migración 125 sin aplicar: el bloque no se muestra
  card.classList.remove('hidden')
  const suma = (a) => a.reduce((s, x) => s + Number(x.monto_bs), 0)
  const conc = data.filter(x => x.conciliado_en), pend = data.filter(x => !x.conciliado_en)
  const { data: ult } = await supabase.from('conciliaciones').select('created_at, archivo_nombre, n_conciliados, n_monto_distinto, n_no_aparece, n_sin_pago').order('created_at', { ascending: false }).limit(5)
  c.innerHTML = `${ayuda('Muestra cuánto de lo aprobado por transferencia o QR ya se confirmó contra el extracto del banco y cuánto falta. La secretaría hace la conciliación subiendo el extracto en su menú <strong>Conciliación banco</strong>.')}
    <div class="stats-row"><div class="stat-card"><div class="stat-card-value">Bs ${fmtBs(suma(conc))}</div><div class="stat-card-label">Confirmado en el banco (${conc.length} pagos)</div></div>
    <div class="stat-card"><div class="stat-card-value">Bs ${fmtBs(suma(pend))}</div><div class="stat-card-label">Aprobado, por conciliar (${pend.length} pagos)</div></div></div>
    ${ult?.length ? `<div class="table-wrapper" style="margin-top:12px;"><table><thead><tr><th>Última carga</th><th>Archivo</th><th>Conciliados</th><th>Monto distinto</th><th>No aparecen</th><th>Sin pago</th></tr></thead><tbody>
      ${ult.map(u => `<tr><td>${esc(fechaHoraLaPaz(u.created_at))}</td><td>${esc(u.archivo_nombre ?? '')}</td><td>${u.n_conciliados}</td><td>${u.n_monto_distinto}</td><td>${u.n_no_aparece}</td><td>${u.n_sin_pago}</td></tr>`).join('')}</tbody></table></div>` : '<p class="text-sm text-muted" style="margin-top:8px;">Aún no se cargó ningún extracto.</p>'}`
}
