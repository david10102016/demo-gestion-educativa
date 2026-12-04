// js/licencias/bandeja-licencias.js
// Centralizador de licencias para el director y para la secretaria/regente con permiso.
// Se inicia solo al cargarse en dashboard-director.html o dashboard-secretaria.html. Necesita en la página:
//   <button class="nav-item hidden" data-section="licencias" id="nav-licencias">…</button>
//   <section id="section-licencias" class="section-content hidden"><div id="licencias-cont"></div></section>
// Pestañas: Solicitudes (licencias.aprobar) · Permisos y Comprobante (solo director).
// "Padres por verificar" (vinculos.revisar) se muestra en la sección Tutor/Padre (03-dic): no es una licencia,
// es el requisito para que el padre pueda pedirlas. Cada menú tiene su propio contador.
// No modifica director.js ni la navegación existente: escucha el clic del botón del menú.
import { supabase } from '../config/supabase-config.js'
import { toast, mostrarLoader, ocultarLoader, confirmar } from '../utils/ui.js'
import { escapeHtml as esc } from '../utils/sanitize.js'
import {
  MOTIVOS, ESTADOS, PARENTESCOS, RECHAZO_LICENCIA, RECHAZO_VINCULO, LIMITES,
  rangoTexto, fechaCorta, urlFirmada, tengoPermiso,
  resolverLicencia, revisarVinculacion, nombresUsuarios, cursosDeEstudiantes,
} from './licencias-api.js'
import { montarPermisos } from './permisos.js'
import { apiLicencia, imprimirComprobante, MOTIVO_TXT } from './comprobante-licencia.js'
import { pedirMotivo } from '../pagos/recibos.js'

const ctx = { rol: null, colegioId: null, puedeLic: false, puedeVinc: false, tab: null, filtro: 'pendiente', colegio: '' }

// ───────────────────── Arranque ─────────────────────
async function iniciar() {
  const nav = document.getElementById('nav-licencias')
  const cont = document.getElementById('licencias-cont')
  if (!nav || !cont) return
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return
  const { data: perfil } = await supabase.from('usuarios').select('rol, colegio_id').eq('id', user.id).single()
  if (!perfil) return
  ctx.rol = perfil.rol; ctx.colegioId = perfil.colegio_id
  ;[ctx.puedeLic, ctx.puedeVinc] = await Promise.all([tengoPermiso('licencias.aprobar'), tengoPermiso('vinculos.revisar')])
  if (!ctx.puedeLic && !ctx.puedeVinc && ctx.rol !== 'director') return   // sin permisos: nada que mostrar

  if (ctx.puedeLic || ctx.rol === 'director') {
    nav.classList.remove('hidden')
    nav.addEventListener('click', () => {
      setTimeout(() => { const t = document.getElementById('topbar-title'); if (t) t.textContent = 'Licencias' }, 0)
      montar(cont)
    })
  }
  if (ctx.puedeVinc) {
    document.querySelector('.nav-item[data-section="tutores"]')?.addEventListener('click', () => setTimeout(montarVerificacion, 0))
  }
  const { data: col } = await supabase.from('colegios').select('nombre').eq('id', ctx.colegioId).maybeSingle()
  ctx.colegio = col?.nombre ?? ''
  await actualizarAvisos()
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar)
else iniciar()

/** Número en el menú y aviso en Inicio del director */
async function actualizarAvisos() {
  const [rl, rv] = await Promise.all([
    ctx.puedeLic ? supabase.from('licencias').select('id', { count: 'exact', head: true }).eq('colegio_id', ctx.colegioId).eq('estado', 'pendiente') : { count: 0 },
    ctx.puedeVinc ? supabase.from('tutor_verificacion').select('tutor_id', { count: 'exact', head: true }).eq('estado', 'pendiente') : { count: 0 },
  ])
  const nl = rl.count ?? 0, nv = rv.count ?? 0, total = nl + nv
  const ponerBadge = (el, n) => {
    if (!el) return
    el.querySelector('.lic-badge')?.remove()
    if (n) el.insertAdjacentHTML('beforeend', `<span class="lic-badge" style="margin-left:auto;background:#ef4444;color:#fff;border-radius:999px;font-size:11px;font-weight:700;padding:1px 8px;">${n}</span>`)
  }
  ponerBadge(document.getElementById('nav-licencias'), nl)
  ponerBadge(document.querySelector('.nav-item[data-section="tutores"]'), nv)
  const titVerif = document.getElementById('verif-padres-n')
  if (titVerif) titVerif.textContent = nv
  const inicio = document.getElementById('section-inicio')
  document.getElementById('aviso-licencias-inicio')?.remove()
  if (inicio && total) {
    const partes = []
    if (nl) partes.push(`<b>${nl}</b> licencia${nl !== 1 ? 's' : ''} por resolver`)
    if (nv) partes.push(`<b>${nv}</b> tutor${nv !== 1 ? 'es' : ''} por verificar`)
    inicio.insertAdjacentHTML('afterbegin', `
      <div id="aviso-licencias-inicio" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;background:var(--color-warning-bg);color:#92400e;border-radius:12px;padding:12px 16px;margin-bottom:16px;">
        <span>Tienes ${partes.join(' y ')}.</span>
        <span style="display:flex;gap:8px;flex-wrap:wrap;">
          ${nl ? `<button class="btn btn-sm btn-primary" onclick="document.getElementById('nav-licencias').click()">Ver licencias</button>` : ''}
          ${nv ? `<button class="btn btn-sm btn-primary" onclick="document.querySelector('.nav-item[data-section=&quot;tutores&quot;]').click()">Verificar padres</button>` : ''}
        </span>
      </div>`)
  }
}

// ───────────────────── Pestañas ─────────────────────
function montar(cont) {
  const tabs = []
  if (ctx.puedeLic) tabs.push(['solicitudes', 'Solicitudes'])
  if (ctx.rol === 'director') tabs.push(['permisos', 'Permisos'], ['comprobante', 'Comprobante'])
  if (!tabs.find(t => t[0] === ctx.tab)) ctx.tab = tabs[0]?.[0]
  cont.innerHTML = `
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
      ${tabs.map(([k, t]) => `<button class="btn ${ctx.tab === k ? 'btn-primary' : 'btn-secondary'}" data-tab="${k}">${t}</button>`).join('')}
    </div>
    <div id="lic-tab-cont"></div>`
  cont.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { ctx.tab = b.dataset.tab; montar(cont) })
  const box = cont.querySelector('#lic-tab-cont')
  if (ctx.tab === 'solicitudes') pintarSolicitudes(box)
  else if (ctx.tab === 'permisos') montarPermisos(box, ctx.colegioId)
  else if (ctx.tab === 'comprobante') pintarConfigComprobante(box)
}

// ───────────────────── Modal simple ─────────────────────
function modal(titulo, cuerpo, pie) {
  document.getElementById('modal-lic-dir')?.remove()
  const m = document.createElement('div')
  m.id = 'modal-lic-dir'; m.className = 'modal-overlay'
  m.innerHTML = `<div class="modal-box" style="max-width:560px;width:100%;">
    <div class="modal-header"><h2>${titulo}</h2><button class="btn-close-modal" data-cerrar>&times;</button></div>
    <div class="modal-body">${cuerpo}</div><div class="modal-footer">${pie}</div></div>`
  document.body.appendChild(m)
  m.querySelectorAll('[data-cerrar]').forEach(b => b.onclick = () => m.remove())
  return m
}
/** Pide motivo (lista) + nota opcional. Devuelve {motivo, nota} o null */
function pedirRespuesta(titulo, motivos, conMotivo = true) {
  return new Promise(resolve => {
    const m = modal(titulo, `
      ${conMotivo ? `<div class="form-group"><label style="font-weight:600;">Motivo *</label>
        <select id="resp-motivo" style="width:100%;"><option value="">Selecciona…</option>
        ${Object.entries(motivos).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div>` : ''}
      <div class="form-group"><label style="font-weight:600;">Nota (opcional)</label>
        <textarea id="resp-nota" rows="2" maxlength="${LIMITES.nota}" style="width:100%;" placeholder="Visible para el tutor"></textarea></div>`,
      `<button class="btn btn-secondary" data-cerrar>Cancelar</button><button class="btn btn-primary" id="resp-ok">Confirmar</button>`)
    let hecho = false
    const obs = new MutationObserver(() => { if (!document.body.contains(m)) { obs.disconnect(); if (!hecho) resolve(null) } })
    obs.observe(document.body, { childList: true })
    m.querySelector('#resp-ok').onclick = () => {
      const motivo = conMotivo ? m.querySelector('#resp-motivo').value : null
      if (conMotivo && !motivo) return toast('Elige un motivo', 'warning')
      hecho = true; const nota = m.querySelector('#resp-nota').value.trim() || null
      m.remove(); resolve({ motivo, nota })
    }
  })
}

// ───────────────────── Solicitudes ─────────────────────
async function pintarSolicitudes(box) {
  box.innerHTML = `
    <div style="display:flex;gap:10px;align-items:center;margin-bottom:14px;flex-wrap:wrap;">
      <select id="lic-filtro">
        ${['pendiente', 'aprobada', 'rechazada', 'cancelada', 'anulada', 'todas'].map(k => `<option value="${k}" ${ctx.filtro === k ? 'selected' : ''}>${k === 'todas' ? 'Todas' : ESTADOS[k].txt + 's'}</option>`).join('')}
      </select>
      <input type="text" id="lic-buscar" placeholder="Buscar estudiante…" style="flex:1;min-width:180px;">
      <button class="btn btn-primary" id="lic-ventanilla">+ Licencia en ventanilla</button>
    </div>
    <p style="font-size:0.8rem;color:var(--color-text-secondary);margin:-6px 0 12px;">Para cuando el padre, la madre o el responsable viene al colegio a pedir la licencia: queda aprobada en el acto y sale su comprobante para imprimir o fotografiar.</p>
    <div id="lic-lista"><p style="color:var(--color-text-secondary);">Cargando…</p></div>`
  box.querySelector('#lic-filtro').onchange = e => { ctx.filtro = e.target.value; pintarSolicitudes(box) }
  box.querySelector('#lic-ventanilla').onclick = () => licenciaVentanilla(box)

  let q = supabase.from('licencias').select('*').eq('colegio_id', ctx.colegioId).order('created_at', { ascending: false }).limit(300)
  if (ctx.filtro !== 'todas') q = q.eq('estado', ctx.filtro)
  const { data, error } = await q
  const lista = box.querySelector('#lic-lista')
  if (error) { lista.innerHTML = `<div class="card">${esc(error.message)}</div>`; return }
  const filas = data ?? []
  if (!filas.length) { lista.innerHTML = `<div class="card" style="text-align:center;color:var(--color-text-secondary);">No hay solicitudes en este estado.</div>`; return }

  const [nombres, cursos, parent, verif] = await Promise.all([
    nombresUsuarios(filas.flatMap(l => [l.estudiante_id, l.tutor_id, l.resuelto_por])),
    cursosDeEstudiantes(filas.map(l => l.estudiante_id)),
    supabase.from('tutor_estudiante').select('tutor_id, estudiante_id, parentesco').in('tutor_id', [...new Set(filas.map(l => l.tutor_id).filter(Boolean))]),
    ctx.puedeVinc ? supabase.from('tutor_verificacion').select('tutor_id, estado').in('tutor_id', [...new Set(filas.map(l => l.tutor_id).filter(Boolean))]) : { data: [] },
  ])
  const parentesco = (t, e) => (parent.data ?? []).find(p => p.tutor_id === t && p.estudiante_id === e)?.parentesco
  const sinRevisar = t => (verif.data ?? []).find(v => v.tutor_id === t)?.estado === 'pendiente'

  const render = (filtroTxt = '') => {
    const f = filtroTxt.toLowerCase()
    lista.innerHTML = filas.filter(l => !f || (nombres[l.estudiante_id] ?? '').toLowerCase().includes(f)).map(l => {
      const st = ESTADOS[l.estado] ?? ESTADOS.pendiente
      const ventanilla = l.via === 'ventanilla'
      const par = ventanilla ? l.solicitante_parentesco : parentesco(l.tutor_id, l.estudiante_id)
      const quien = ventanilla ? `${l.solicitante_nombre ?? ''}${l.solicitante_carnet ? ' · CI ' + l.solicitante_carnet : ''}` : (nombres[l.tutor_id] ?? 'Tutor')
      return `<div class="card" style="margin-bottom:10px;padding:14px 16px;">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div><div style="font-weight:700;">${esc(nombres[l.estudiante_id] ?? 'Estudiante')}</div>
            <div style="font-size:0.8rem;color:var(--color-text-secondary);">${esc(cursos[l.estudiante_id] ?? '')}</div></div>
          <span class="badge ${st.badge}" style="align-self:flex-start;">${st.txt}</span>
        </div>
        <div style="font-size:0.88rem;margin-top:6px;"><b>${MOTIVO_TXT[l.motivo] ?? l.motivo}</b> · ${rangoTexto(l.fecha_inicio, l.fecha_fin)}${l.numero ? ` · <span style="color:var(--color-text-secondary);">${esc(l.numero)}</span>` : ''}</div>
        <div style="font-size:0.85rem;margin-top:4px;">${esc(l.descripcion)}</div>
        <div style="font-size:0.78rem;color:var(--color-text-3);margin-top:6px;">
          Solicitó: ${esc(quien)}${par ? ' (' + esc(PARENTESCOS[par] ?? par) + ')' : ''} · ${fechaCorta(l.created_at.slice(0, 10))}${ventanilla ? ' · en ventanilla' : ''}
          ${!ventanilla && sinRevisar(l.tutor_id) ? ' · <span class="badge badge-warning">Vínculo sin revisar</span>' : ''}
        </div>
        ${l.estado === 'rechazada' ? `<div style="font-size:0.8rem;margin-top:6px;color:#991b1b;">Rechazada: ${esc(RECHAZO_LICENCIA[l.motivo_respuesta] ?? '')}${l.nota_respuesta ? ' — ' + esc(l.nota_respuesta) : ''}</div>` : ''}
        ${l.estado === 'aprobada' && l.nota_respuesta ? `<div style="font-size:0.8rem;margin-top:6px;">Nota: ${esc(l.nota_respuesta)}</div>` : ''}
        ${l.resuelto_por ? `<div style="font-size:0.75rem;color:var(--color-text-3);margin-top:4px;">Resuelta por ${esc(nombres[l.resuelto_por] ?? '')}</div>` : ''}
        ${l.estado === 'anulada' ? `<div style="font-size:0.8rem;margin-top:6px;color:#991b1b;">Anulada: ${esc(l.motivo_anulacion ?? '')}</div>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
          ${l.comprobante ? `<button class="btn btn-sm btn-secondary" data-ver="${l.id}">Ver respaldo adjunto</button>` : (ventanilla ? '' : '<span style="font-size:0.78rem;color:var(--color-text-3);align-self:center;">Sin respaldo adjunto</span>')}
          ${l.estado === 'pendiente' ? `<button class="btn btn-sm btn-primary" data-aprobar="${l.id}">Aprobar</button>
             <button class="btn btn-sm" style="background:#ef4444;color:#fff;" data-rechazar="${l.id}">Rechazar</button>` : ''}
          ${l.numero ? `<button class="btn btn-sm btn-secondary" data-imprimir="${l.id}">Imprimir comprobante</button>` : ''}
          ${l.estado === 'aprobada' && ctx.rol === 'director' ? `<button class="btn btn-sm" style="background:#ef4444;color:#fff;" data-anular="${l.id}">Anular</button>` : ''}
        </div>
      </div>`
    }).join('') || `<div class="card" style="text-align:center;color:var(--color-text-secondary);">Sin coincidencias.</div>`

    const porId = id => filas.find(x => x.id === id)
    lista.querySelectorAll('[data-ver]').forEach(b => b.onclick = async () => {
      const url = await urlFirmada(porId(b.dataset.ver).comprobante)
      url ? verImagen('Comprobante', [url]) : toast('No se pudo abrir el comprobante', 'error')
    })
    lista.querySelectorAll('[data-aprobar]').forEach(b => b.onclick = async () => {
      const r = await pedirRespuesta('Aprobar licencia', null, false); if (!r) return
      await accion(() => resolverLicencia(b.dataset.aprobar, true, null, r.nota), 'Licencia aprobada: el tutor ya puede descargar su comprobante', box)
    })
    lista.querySelectorAll('[data-rechazar]').forEach(b => b.onclick = async () => {
      const r = await pedirRespuesta('Rechazar licencia', RECHAZO_LICENCIA); if (!r) return
      await accion(() => resolverLicencia(b.dataset.rechazar, false, r.motivo, r.nota), 'Licencia rechazada', box)
    })
    lista.querySelectorAll('[data-imprimir]').forEach(b => b.onclick = () => imprimirComprobante(b.dataset.imprimir))
    lista.querySelectorAll('[data-anular]').forEach(b => b.onclick = async () => {
      const motivo = await pedirMotivo('Anular licencia', 'El comprobante quedará anulado y su QR lo mostrará así. Escribe el motivo (mínimo 5 letras).', 'Anular')
      if (!motivo) return
      await accion(() => apiLicencia.anular(b.dataset.anular, motivo), 'Licencia anulada', box)
    })
  }
  render()
  box.querySelector('#lic-buscar').oninput = e => render(e.target.value)
}

async function accion(fn, ok, box) {
  mostrarLoader('Guardando…')
  try { await fn(); toast(ok, 'success'); await actualizarAvisos(); box.dataset.vista === 'vinc' ? pintarVinculaciones(box) : pintarSolicitudes(box) }
  catch (e) { toast(e.message, 'error') }
  finally { ocultarLoader() }
}

function verImagen(titulo, urls) {
  modal(titulo, urls.map(u => `<a href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="" style="width:100%;border-radius:10px;margin-bottom:10px;border:1px solid var(--color-border);"></a>`).join('')
    + '<small style="color:var(--color-text-3);">Toca la imagen para abrirla en tamaño completo. El enlace vence en 5 minutos.</small>',
    '<button class="btn btn-secondary" data-cerrar>Cerrar</button>')
}

// ───────────────────── Vinculaciones ─────────────────────
/** Bloque "Padres por verificar" arriba de la lista de Tutor/Padre (solo con el permiso vinculos.revisar) */
function montarVerificacion() {
  const sec = document.getElementById('section-tutores')
  if (!sec) return
  let wrap = document.getElementById('verif-padres')
  if (!wrap) {
    wrap = document.createElement('details')
    wrap.id = 'verif-padres'
    wrap.className = 'card'
    wrap.style.cssText = 'margin-bottom:16px;padding:14px 16px;'
    wrap.innerHTML = `<summary style="cursor:pointer;font-weight:700;display:flex;align-items:center;gap:8px;">
        Padres por verificar <span id="verif-padres-n" class="badge badge-warning">…</span>
        <span style="font-weight:400;font-size:0.8rem;color:var(--color-text-secondary);">Requisito para que puedan pedir licencias</span>
      </summary><div id="verif-padres-box" style="margin-top:12px;"></div>`
    sec.prepend(wrap)
  }
  pintarVinculaciones(wrap.querySelector('#verif-padres-box'))
  actualizarAvisos()
}

const ICO_HIJO = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;"><circle cx="12" cy="7" r="4"/><path d="M5.5 21a6.5 6.5 0 0 1 13 0"/></svg>'
const ICO_CARNET = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16a3 3 0 0 1 6 0M14 10h4M14 14h3"/></svg>'
const fechaBolivia = iso => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date(iso))

async function pintarVinculaciones(box) {
  box.dataset.vista = 'vinc'
  box.innerHTML = `<p style="color:var(--color-text-secondary);">Cargando…</p>`
  const { data, error } = await supabase.from('tutor_verificacion').select('*').eq('estado', 'pendiente').order('created_at', { ascending: true })
  if (error) { box.innerHTML = `<div class="card">${esc(error.message)}</div>`; return }
  const filas = data ?? []
  if (!filas.length) { box.innerHTML = `<div class="card" style="text-align:center;color:var(--color-text-secondary);">✓ No hay tutores por verificar.</div>`; return }

  const tutorIds = filas.map(v => v.tutor_id)
  const { data: vinc } = await supabase.from('tutor_estudiante').select('tutor_id, estudiante_id, parentesco, activo').in('tutor_id', tutorIds)
  const [nombres, cursos] = await Promise.all([
    nombresUsuarios([...tutorIds, ...(vinc ?? []).map(x => x.estudiante_id)]),
    cursosDeEstudiantes((vinc ?? []).map(x => x.estudiante_id)),
  ])

  box.innerHTML = `<p style="font-size:0.85rem;color:var(--color-text-secondary);margin:0 0 12px;">
      Padres y apoderados que se vincularon a un estudiante. Verifica que sean quienes dicen ser:<br>
      <b>1.</b> Toca <b>Ver carnet</b> (anverso y reverso).<br>
      <b>2.</b> Comprueba que sea el padre, la madre o el responsable del estudiante.<br>
      <b>3.</b> Toca <b>Revisado</b>. Por privacidad, las fotos del carnet se eliminan y queda registrado quién lo verificó.<br>
      Si no corresponde, toca <b>Rechazar</b>: su vínculo se desactiva y deberá acercarse al colegio.</p>` +
    filas.map(v => {
      const hijos = (vinc ?? []).filter(x => x.tutor_id === v.tutor_id)
      return `<div class="card" style="margin-bottom:10px;padding:14px 16px;">
        <div style="font-weight:700;">${esc(nombres[v.tutor_id] ?? 'Tutor')} <span class="badge badge-info">${esc(PARENTESCOS[v.parentesco] ?? v.parentesco)}</span></div>
        <div style="font-size:0.8rem;color:var(--color-text-3);">Registrado el ${fechaCorta(fechaBolivia(v.created_at))}</div>
        <div style="font-size:0.85rem;margin-top:6px;">${hijos.length
          ? hijos.map(h => `${ICO_HIJO} ${esc(nombres[h.estudiante_id] ?? '')} · ${esc(cursos[h.estudiante_id] ?? '')}${h.activo ? '' : ' (inactivo)'}`).join('<br>')
          : '<i>Aún sin hijos vinculados</i>'}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
          <button class="btn btn-sm btn-secondary" data-carnet="${v.tutor_id}">${ICO_CARNET} Ver carnet</button>
          <button class="btn btn-sm btn-primary" data-ok="${v.tutor_id}">✓ Revisado</button>
          <button class="btn btn-sm" style="background:#ef4444;color:#fff;" data-no="${v.tutor_id}">✕ Rechazar</button>
        </div></div>`
    }).join('')

  const porId = id => filas.find(v => v.tutor_id === id)
  box.querySelectorAll('[data-carnet]').forEach(b => b.onclick = async () => {
    const v = porId(b.dataset.carnet)
    const urls = (await Promise.all([urlFirmada(v.ci_anverso), urlFirmada(v.ci_reverso)])).filter(Boolean)
    urls.length ? verImagen('Carnet del tutor', urls) : toast('No se pudo abrir el carnet', 'error')
  })
  box.querySelectorAll('[data-ok]').forEach(b => b.onclick = async () => {
    if (!await confirmar('Marcar como revisado', '¿Verificaste que el carnet corresponde al padre, madre o responsable del estudiante? Las fotos se eliminarán y no podrás volver a verlas.', 'Sí, revisado', 'Cancelar')) return
    await accion(() => revisarVinculacion(b.dataset.ok, true), 'Tutor verificado', box)
  })
  box.querySelectorAll('[data-no]').forEach(b => b.onclick = async () => {
    const r = await pedirRespuesta('Rechazar vinculación', RECHAZO_VINCULO); if (!r) return
    if (!await confirmar('Rechazar', 'Se desactivarán los vínculos de este tutor con sus hijos en el colegio. Deberá acercarse a dirección.', 'Rechazar', 'Cancelar')) return
    await accion(() => revisarVinculacion(b.dataset.no, false, r.motivo, r.nota), 'Vinculación rechazada', box)
  })
}
// ───────────────────── Licencia en ventanilla ─────────────────────
async function licenciaVentanilla(box) {
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date())
  const m = modal('Licencia en ventanilla', `
    <p style="font-size:0.82rem;color:var(--color-text-secondary);margin:0 0 12px;">Pide el carnet a la persona que solicita. La licencia queda aprobada al guardar y sale el comprobante para imprimir.</p>
    <div class="form-group"><label style="font-weight:600;">Estudiante *</label>
      <input type="text" id="vt-buscar" placeholder="Escribe apellido o carnet del estudiante" style="width:100%;" autocomplete="off">
      <div id="vt-resultados" style="max-height:180px;overflow-y:auto;"></div>
      <div id="vt-elegido" style="font-size:0.88rem;font-weight:700;margin-top:6px;"></div></div>
    <div class="grid-2">
      <div class="form-group"><label style="font-weight:600;">Motivo *</label><select id="vt-motivo" style="width:100%;"><option value="">Selecciona…</option>
        ${Object.entries(MOTIVO_TXT).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div>
      <div class="form-group"><label style="font-weight:600;">Parentesco *</label><select id="vt-par" style="width:100%;"><option value="">Selecciona…</option>
        ${Object.entries(PARENTESCOS).map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></div>
      <div class="form-group"><label style="font-weight:600;">Desde *</label><input type="date" id="vt-ini" value="${hoy}" style="width:100%;"></div>
      <div class="form-group"><label style="font-weight:600;">Hasta *</label><input type="date" id="vt-fin" value="${hoy}" style="width:100%;"></div>
    </div>
    <div class="form-group"><label style="font-weight:600;">Descripción *</label>
      <textarea id="vt-desc" rows="2" maxlength="${LIMITES.descripcion}" style="width:100%;" placeholder="Ejemplo: control médico"></textarea></div>
    <div class="grid-2">
      <div class="form-group"><label style="font-weight:600;">Nombre de quien solicita *</label><input type="text" id="vt-nombre" maxlength="120" style="width:100%;" placeholder="Apellidos y nombres"></div>
      <div class="form-group"><label style="font-weight:600;">Carnet de quien solicita *</label><input type="text" id="vt-carnet" maxlength="14" style="width:100%;" inputmode="numeric"></div>
    </div>
    <p id="vt-err" style="color:#b91c1c;font-size:0.82rem;margin:0;display:none;"></p>`,
    `<button class="btn btn-secondary" data-cerrar>Cancelar</button><button class="btn btn-primary" id="vt-ok">Aprobar y generar comprobante</button>`)
  let elegido = null, t = null
  const res = m.querySelector('#vt-resultados')
  m.querySelector('#vt-buscar').oninput = (e) => {
    clearTimeout(t)
    const q = e.target.value.trim()
    if (q.length < 3) { res.innerHTML = ''; return }
    t = setTimeout(async () => {
      const porCarnet = /^[0-9]+$/.test(q)
      let consulta = supabase.from('estudiantes').select('id, carnet, usuarios!inner(nombre_completo, activo), cursos(nombre_completo)')
        .eq('colegio_id', ctx.colegioId).eq('estado', 'activo').eq('usuarios.activo', true).limit(12)
      consulta = porCarnet ? consulta.ilike('carnet', `${q}%`) : consulta.ilike('usuarios.nombre_completo', `%${q.replace(/[%_]/g, '')}%`)
      const { data } = await consulta
      res.innerHTML = (data ?? []).map(e => `<button type="button" class="btn btn-sm btn-secondary" style="display:block;width:100%;text-align:left;margin-top:4px;" data-est="${e.id}">${esc(e.usuarios?.nombre_completo ?? '')} · ${esc(e.cursos?.nombre_completo ?? '')} · CI ${esc(e.carnet ?? '')}</button>`).join('')
        || '<div style="font-size:0.8rem;color:var(--color-text-3);margin-top:4px;">Sin coincidencias</div>'
      res.querySelectorAll('[data-est]').forEach(b => b.onclick = () => {
        elegido = b.dataset.est
        m.querySelector('#vt-elegido').textContent = b.textContent
        res.innerHTML = ''
      })
    }, 300)
  }
  m.querySelector('#vt-ok').onclick = async () => {
    const v = (id) => m.querySelector(id).value.trim()
    const error = !elegido ? 'Elige al estudiante' : !v('#vt-motivo') ? 'Elige el motivo' : !v('#vt-par') ? 'Elige el parentesco'
      : v('#vt-desc').length < 5 ? 'Escribe la descripción (mínimo 5 letras)' : v('#vt-nombre').length < 5 ? 'Escribe el nombre de quien solicita'
      : !/^[0-9]{5,10}([- ]?[A-Za-z0-9]{1,3})?$/.test(v('#vt-carnet')) ? 'Carnet de quien solicita no válido' : null
    const ep = m.querySelector('#vt-err')
    if (error) { ep.textContent = error; ep.style.display = 'block'; return }
    ep.style.display = 'none'
    mostrarLoader('Registrando licencia…')
    try {
      const c = await apiLicencia.ventanilla({ estudianteId: elegido, motivo: v('#vt-motivo'), inicio: v('#vt-ini'), fin: v('#vt-fin'),
        descripcion: v('#vt-desc'), nombre: v('#vt-nombre'), carnet: v('#vt-carnet'), parentesco: v('#vt-par') })
      ocultarLoader(); m.remove()
      toast(`Licencia ${c.numero} aprobada`, 'success')
      await imprimirComprobante(c.id, { ...c, es_duplicado: false })
      ctx.filtro = 'aprobada'; pintarSolicitudes(box)
    } catch (e) { ocultarLoader(); ep.textContent = e.message; ep.style.display = 'block' }
  }
}

// ───────────────────── Nota al pie del comprobante (solo director) ─────────────────────
const NOTA_DEFECTO = 'Las tareas pendientes durante la licencia se presentan según las normas internas del colegio.'
async function pintarConfigComprobante(box) {
  const { data } = await supabase.from('config_licencias').select('nota_pie').eq('colegio_id', ctx.colegioId).maybeSingle()
  box.innerHTML = `<div class="card">
    <div style="font-weight:700;margin-bottom:6px;">Nota al pie del comprobante de licencia</div>
    <p style="font-size:0.82rem;color:var(--color-text-secondary);margin:0 0 10px;">Aparece al final de cada comprobante (en línea y en ventanilla). Úsala para recordar las normas internas del colegio, por ejemplo el plazo para presentar tareas pendientes.</p>
    <textarea id="cfg-nota" rows="3" maxlength="250" style="width:100%;">${esc(data?.nota_pie ?? NOTA_DEFECTO)}</textarea>
    <div style="display:flex;justify-content:flex-end;margin-top:10px;"><button class="btn btn-primary" id="cfg-guardar">Guardar</button></div></div>`
  box.querySelector('#cfg-guardar').onclick = async () => {
    const nota = box.querySelector('#cfg-nota').value.trim()
    if (!nota) return toast('Escribe la nota', 'warning')
    const { error } = await supabase.from('config_licencias').upsert({ colegio_id: ctx.colegioId, nota_pie: nota }, { onConflict: 'colegio_id' })
    error ? toast(error.message, 'error') : toast('Nota guardada', 'success')
  }
}
