// js/inscripciones/inscripciones.js — Inscripciones de inicio de año (migración 129)
// Una sola pantalla para el profesor con permiso de inscripción, la secretaria y el director.
//   Profesor: solo sus cursos asignados, solo mientras dure su permiso. Confirma inscripciones, marca documentos y registra tutores.
//   Secretaria y director: todos los cursos; además Avance, Credenciales de tutores, Nueva contraseña y Desvincular.
//   Director: además Asignar cursos a profesores y Documentos que pide el colegio.
// Las cuentas de tutor las crea la Edge Function registrar-tutor; las contraseñas, credenciales-tutores (solo al imprimir).
// Necesita en la página: <button class="nav-item hidden" id="nav-inscripciones" data-section="inscripciones">…</button>
//                        <section id="section-inscripciones" class="section-content hidden"><div id="inscripciones-cont"></div></section>
import { supabase } from '../config/supabase-config.js'
import { toast, mostrarLoader, ocultarLoader, confirmar } from '../utils/ui.js'
import { escapeHtml as esc } from '../utils/sanitize.js'
import { asegurarPdfMake } from '../utils/cargar-librerias.js'
import { urlDelColegio } from '../utils/direccion-colegio.js'
import { PARENTESCOS } from '../licencias/licencias-api.js'
import { mostrarPdf, pedirMotivo } from '../pagos/recibos.js'

const S = { rol: null, colegio: null, cont: null, tab: 'inscribir', cursos: [], curso: null, lista: [], docs: [], filtro: '' }
const esStaff = () => S.rol === 'director' || S.rol === 'secretaria'
const hoyBo = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date())
const fechaCorta = (d) => d ? new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit' }) : ''
const AVISO_TUTOR = 'Este registro sirve para que el tutor siga a los estudiantes a su cargo en la plataforma: notas, asistencia, licencias y pagos. No cambia los datos del Ministerio de Educación. Si cambia el tutor para trámites o para el bono Juancito Pinto, hay que actualizarlo también en el colegio, en el registro oficial del Ministerio (RUDE).'

// Carnet del tutor: solo números; complemento con guion (1236548-1B); la extensión del departamento se quita (12345 LP → 12345)
const normalizarCarnet = (v) => String(v ?? '').replace(/\s+/g, '').toUpperCase().replace(/^([0-9]{5,10})-?(LP|SC|CB|OR|PT|CH|TJ|BE|PD)$/, '$1')
const CARNET_OK = /^[0-9]{5,10}(-[A-Z0-9]{1,3})?$/
const CARNET_MSG = 'Escriba solo el número del carnet. Si tiene complemento, escríbalo con guion, por ejemplo 1236548-1B. No escriba LP, SC ni otra sigla del departamento.'
async function rpc(fn, args) { const { data, error } = await supabase.rpc(fn, args); if (error) throw new Error(error.message); return data }
async function fn(nombre, body) {
  const { data, error } = await supabase.functions.invoke(nombre, { body })
  let msg = data?.error
  if (error && !msg) { try { msg = (await error.context?.json())?.error } catch (_) { /* sin cuerpo */ } }
  if (error || !data?.ok) throw new Error(msg || 'No se pudo completar la acción')
  return data
}

// ───────────────────────── Inicio ─────────────────────────
async function iniciar() {
  const nav = document.getElementById('nav-inscripciones'), cont = document.getElementById('inscripciones-cont')
  if (!nav || !cont) return
  const { data: { user } } = await supabase.auth.getUser(); if (!user) return
  const { data: yo } = await supabase.from('usuarios').select('rol, colegio_id').eq('id', user.id).single()
  if (!yo) return
  S.rol = yo.rol; S.cont = cont
  if (S.rol === 'profesor') {
    try { S.cursos = await rpc('mis_cursos_inscripcion') } catch { S.cursos = [] }
    if (!S.cursos.length) return            // sin permiso vigente: la sección no aparece
  } else if (!esStaff()) return
  const { data: col } = await supabase.from('colegios').select('id, nombre, subdominio').eq('id', yo.colegio_id).single()
  S.colegio = col
  nav.classList.remove('hidden')
  nav.addEventListener('click', () => {
    setTimeout(() => { const t = document.getElementById('topbar-title') || document.getElementById('topbar-title-prof'); if (t) t.textContent = 'Inscripciones' }, 0)
    montar()
  })
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar)
else iniciar()

function tabs() {
  const t = [['inscribir', 'Inscribir']]
  if (esStaff()) t.push(['avance', 'Avance'], ['credenciales', 'Credenciales de tutores'])
  if (S.rol === 'director') t.push(['asignar', 'Asignar cursos'], ['documentos', 'Documentos que se piden'])
  return t
}

async function montar() {
  S.cont.innerHTML = `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">${tabs().map(([k, t]) =>
    `<button class="btn btn-sm ${S.tab === k ? 'btn-primary' : 'btn-secondary'}" data-tab="${k}">${t}</button>`).join('')}</div><div id="ins-box"></div>`
  S.cont.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.tab = b.dataset.tab; montar() })
  const box = S.cont.querySelector('#ins-box')
  box.innerHTML = '<p style="color:var(--color-text-secondary);">Cargando…</p>'
  try {
    if (S.tab === 'inscribir') await pintarInscribir(box)
    else if (S.tab === 'avance') await pintarAvance(box)
    else if (S.tab === 'credenciales') await pintarCredenciales(box)
    else if (S.tab === 'asignar') await pintarAsignar(box)
    else if (S.tab === 'documentos') await pintarDocumentos(box)
  } catch (e) { box.innerHTML = `<div class="card">${esc(e.message)}</div>` }
}

// ───────────────────────── Guía ─────────────────────────
function guia() {
  return `<div class="card" style="margin-bottom:16px;border-left:4px solid #2563eb;border-radius:0;">
    <div style="font-weight:700;margin-bottom:6px;">Cómo inscribir paso a paso (léalo antes de empezar)</div>
    <ol style="margin:0;padding-left:20px;font-size:0.88rem;line-height:1.6;">
      <li>Elija el curso y busque al estudiante por su apellido o su carnet. Si el estudiante <b>no está en la lista</b>, es un estudiante nuevo: no lo registre usted, envíelo a secretaría.</li>
      <li>Toque el nombre del estudiante. Revise los documentos que trae el padre y marque solo los que le entrega en ese momento.</li>
      <li>Toque <b>Confirmar inscripción</b>. Si falta algún documento, igual confirme: el sistema lo deja como pendiente.</li>
      <li>Para registrar a un tutor, toque <b>Agregar tutor</b> y escriba <b>primero el número de carnet</b> del tutor que está presente: solo el número, sin la sigla del departamento (LP, SC…). Si tiene complemento, con guion: 1236548-1B.</li>
      <li>Si el sistema dice <b>"Ya registrado"</b>, ese tutor ya tiene cuenta (por ejemplo, inscribió a otro hijo en otra mesa). No escriba sus datos: solo elija el parentesco y toque <b>Vincular</b>.</li>
      <li>Si el sistema dice <b>"Posible mismo tutor"</b>, pregúntele al padre: "¿Usted se registró antes desde su celular?". Si dice que sí, toque <b>Sí, es la misma persona</b>. Si dice que no, toque <b>No, es otra persona</b>.</li>
      <li>Solo si el carnet no está registrado, escriba los apellidos y nombres, el teléfono y el parentesco, y toque <b>Registrar</b>.</li>
      <li>Cada estudiante puede tener <b>como máximo 2 tutores</b> (por ejemplo, padre y madre). Si llega un tercero, el sistema le pedirá elegir a cuál reemplaza.</li>
      <li><b>No entregue contraseñas</b>. Las credenciales de los tutores se imprimen después, por curso, y las entrega el asesor del curso.</li>
    </ol>
    <div style="font-size:0.8rem;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:8px 10px;margin-top:10px;">${esc(AVISO_TUTOR)}</div>
  </div>`
}

// ───────────────────────── Inscribir ─────────────────────────
async function pintarInscribir(box) {
  S.cursos = await rpc('mis_cursos_inscripcion')
  const { data: docs } = await supabase.from('documentos_requeridos').select('id, nombre').eq('activo', true).order('orden').order('nombre')
  S.docs = docs ?? []
  if (!S.curso || !S.cursos.find(c => c.curso_id === S.curso)) S.curso = S.cursos[0]?.curso_id ?? null
  box.innerHTML = guia() + `
    <div class="card" style="margin-bottom:16px;">
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <select id="ins-curso" style="flex:1;min-width:180px;">${S.cursos.map(c => `<option value="${c.curso_id}" ${c.curso_id === S.curso ? 'selected' : ''}>${esc(c.curso)}${c.hasta ? ' · hasta ' + fechaCorta(c.hasta) : ''}</option>`).join('')}</select>
        <div style="flex:2;min-width:200px;"><label for="ins-buscar" style="display:block;font-size:0.85rem;font-weight:600;margin-bottom:4px;">Buscar estudiante (apellido o carnet del estudiante)</label><input type="search" id="ins-buscar" name="ins-buscar-estudiante" placeholder="Ejemplo: AÑEZ o 99610002" value="${esc(S.filtro)}" style="width:100%;" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" readonly onfocus="this.removeAttribute('readonly')"></div>
      </div>
      ${!S.cursos.length ? '<p style="margin:10px 0 0;color:var(--color-text-3);">No tiene cursos asignados para inscribir.</p>' : ''}
    </div><div id="ins-lista"></div>`
  box.querySelector('#ins-curso').onchange = (e) => { S.curso = e.target.value; cargarLista() }
  box.querySelector('#ins-buscar').oninput = (e) => { S.filtro = e.target.value; pintarLista() }
  await cargarLista()
}

async function cargarLista() {
  if (!S.curso) return
  S.lista = await rpc('lista_inscripcion_curso', { p_curso: S.curso })
  pintarLista()
}

function pintarLista() {
  const box = S.cont.querySelector('#ins-lista'); if (!box) return
  const q = S.filtro.trim().toUpperCase()
  const filas = S.lista.filter(e => !q || e.nombre.toUpperCase().includes(q) || String(e.carnet ?? '').startsWith(q))
  const total = S.lista.length, conf = S.lista.filter(e => e.confirmada).length
  box.innerHTML = `<div class="card" style="padding:0;">
    <div style="padding:12px 16px;font-size:0.85rem;color:var(--color-text-secondary);">Inscritos ${conf} de ${total} · Sin tutor ${S.lista.filter(e => !e.tutores.length).length}</div>
    ${filas.map(e => {
      const nd = e.documentos.length, td = S.docs.length
      return `<button type="button" data-est="${e.estudiante_id}" style="display:flex;width:100%;text-align:left;gap:10px;justify-content:space-between;align-items:center;padding:12px 16px;border:0;border-top:1px solid var(--color-border);background:none;cursor:pointer;flex-wrap:wrap;">
        <span><b>${esc(e.nombre)}</b><br><span style="font-size:0.8rem;color:var(--color-text-secondary);">CI ${esc(e.carnet ?? '')}</span></span>
        <span style="display:flex;gap:6px;flex-wrap:wrap;">
          <span class="badge ${e.confirmada ? 'badge-success' : 'badge-warning'}">${e.confirmada ? 'Inscrito' : 'Pendiente'}</span>
          ${e.nuevo ? '<span class="badge badge-info">Nuevo</span>' : ''}
          <span class="badge ${e.tutores.length ? 'badge-neutral' : 'badge-error'}">Tutores ${e.tutores.length} de 2</span>
          ${td ? `<span class="badge ${nd >= td ? 'badge-neutral' : 'badge-warning'}">Documentos ${nd} de ${td}</span>` : ''}
        </span></button>`
    }).join('') || '<p style="padding:12px 16px;margin:0;color:var(--color-text-3);">Ningún estudiante coincide. Si no está en la lista, es un estudiante nuevo: envíelo a secretaría.</p>'}
  </div>`
  box.querySelectorAll('[data-est]').forEach(b => b.onclick = () => abrirEstudiante(b.dataset.est))
}

function modal(titulo, cuerpo, pie) {
  document.getElementById('modal-ins')?.remove()
  const m = document.createElement('div')
  m.id = 'modal-ins'; m.className = 'modal-overlay'
  m.innerHTML = `<div class="modal-box" style="max-width:560px;width:100%;"><div class="modal-header"><h2>${titulo}</h2><button class="btn-close-modal" data-x>&times;</button></div>
    <div class="modal-body">${cuerpo}</div><div class="modal-footer">${pie}</div></div>`
  document.body.appendChild(m)
  m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => m.remove())
  return m
}
const errorEn = (m, msg) => { const p = m.querySelector('[data-err]'); if (p) { p.textContent = msg; p.style.display = msg ? 'block' : 'none' } }

function abrirEstudiante(id) {
  const e = S.lista.find(x => x.estudiante_id === id); if (!e) return
  const tieneDoc = (d) => e.documentos.includes(d)
  const tutores = e.tutores.map(t => `
    <div style="padding:8px 0;border-top:1px solid var(--color-border);">
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <div><b>${esc(t.nombre)}</b> <span class="badge badge-info">${esc(PARENTESCOS[t.parentesco] ?? t.parentesco)}</span>
          <div style="font-size:0.78rem;color:var(--color-text-secondary);">${t.via === 'web' ? 'Se registró desde su celular' : 'Registrado en el colegio'}${t.registrado_por ? ' · por ' + esc(t.registrado_por) : ''}${t.credencial_pendiente ? ' · credencial pendiente' : ''}</div>
          ${!t.tiene_carnet ? `<div style="font-size:0.8rem;color:#b45309;font-weight:600;">Falta su carnet: pídaselo y toque "Completar carnet".</div>` : ''}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-self:flex-start;">
          ${!t.tiene_carnet ? `<button class="btn btn-sm btn-primary" data-carnet="${t.tutor_id}">Completar carnet</button>` : ''}
          ${esStaff() ? `<button class="btn btn-sm btn-secondary" data-clave="${t.tutor_id}">Nueva contraseña</button>
                         <button class="btn btn-sm btn-secondary" data-desv="${t.tutor_id}">Desvincular</button>` : ''}
        </div></div></div>`).join('')
  const m = modal(esc(e.nombre), `
    <p style="font-size:0.82rem;color:var(--color-text-secondary);margin:0 0 10px;">CI ${esc(e.carnet ?? '')}${e.rude ? ' · RUDE ' + esc(e.rude) : ''} · ${e.confirmada ? `Inscrito el ${fechaCorta(e.confirmada_en)} por ${esc(e.confirmada_por ?? '')}` : 'Inscripción pendiente'}</p>
    <div style="font-weight:700;">1. Documentos que entrega</div>
    ${S.docs.length ? S.docs.map(d => `<label style="display:flex;gap:8px;align-items:center;margin-top:6px;"><input type="checkbox" data-doc="${d.id}" ${tieneDoc(d.id) ? 'checked disabled' : ''}> ${esc(d.nombre)}${tieneDoc(d.id) ? ' <span style="font-size:0.75rem;color:#15803d;">(ya entregado)</span>' : ''}</label>`).join('')
                    : '<p style="font-size:0.82rem;color:var(--color-text-3);margin:4px 0 0;">El colegio no definió documentos.</p>'}
    ${esStaff() ? `<label style="display:flex;gap:8px;align-items:center;margin-top:10px;"><input type="checkbox" id="ins-nuevo" ${e.nuevo ? 'checked disabled' : ''}> Es un estudiante nuevo en el colegio</label>` : ''}
    <button class="btn btn-primary" id="ins-confirmar" style="margin-top:10px;">${e.confirmada ? 'Guardar documentos entregados' : 'Confirmar inscripción'}</button>
    <div style="font-weight:700;margin-top:18px;">2. Tutores (${e.tutores.length} de 2)</div>
    ${tutores || '<p style="font-size:0.85rem;color:var(--color-text-3);margin:6px 0;">Todavía no tiene tutor.</p>'}
    <button class="btn btn-secondary" id="ins-tutor" style="margin-top:10px;">${e.tutores.length >= 2 ? 'Reemplazar un tutor' : '+ Agregar tutor'}</button>
    <p data-err style="color:#b91c1c;font-size:0.82rem;margin:8px 0 0;display:none;"></p>`,
    `<button class="btn btn-secondary" data-x>Cerrar</button>`)
  m.querySelector('[data-x]:last-child').onclick = () => m.remove()
  m.querySelector('#ins-confirmar').onclick = async () => {
    const docs = [...m.querySelectorAll('[data-doc]:checked:not(:disabled)')].map(c => c.dataset.doc)
    const nuevo = !!m.querySelector('#ins-nuevo:checked:not(:disabled)')
    mostrarLoader('Guardando…')
    try { await rpc('confirmar_inscripcion', { p_estudiante: id, p_documentos: docs, p_nuevo: nuevo }); ocultarLoader(); toast('Guardado', 'success'); await recargar(id) }
    catch (er) { ocultarLoader(); errorEn(m, er.message) }
  }
  m.querySelector('#ins-tutor').onclick = () => flujoTutor(e)
  m.querySelectorAll('[data-carnet]').forEach(b => b.onclick = () => completarCarnet(e, e.tutores.find(t => t.tutor_id === b.dataset.carnet)))
  m.querySelectorAll('[data-clave]').forEach(b => b.onclick = () => nuevaClave(b.dataset.clave))
  m.querySelectorAll('[data-desv]').forEach(b => b.onclick = async () => {
    const motivo = await pedirMotivo('Desvincular tutor', 'Dejará de ver a este estudiante. Si no le queda ningún hijo en el colegio, su cuenta se desactiva. Escriba el motivo (mínimo 5 letras).', 'Desvincular')
    if (!motivo) return
    try { await rpc('desvincular_tutor', { p_tutor: b.dataset.desv, p_estudiante: id, p_motivo: motivo }); toast('Tutor desvinculado', 'success'); await recargar(id) }
    catch (er) { toast(er.message, 'error') }
  })
}

async function recargar(id) { await cargarLista(); abrirEstudiante(id) }

const opcionesParentesco = (sel = '') => `<option value="">Elija…</option>` + Object.entries(PARENTESCOS).map(([k, t]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(t)}</option>`).join('')
function selectorReemplazo(e) {
  if (e.tutores.length < 2) return ''
  return `<div class="form-group"><label style="font-weight:600;">Ya tiene 2 tutores. ¿A cuál reemplaza este tutor? *</label>
    <select data-reemp style="width:100%;"><option value="">Elija…</option>${e.tutores.map(t => `<option value="${t.tutor_id}">${esc(t.nombre)}</option>`).join('')}</select></div>`
}

// Paso 1: carnet. Paso 2 (si no existe): nombre → posibles de la web. Paso 3: datos del tutor nuevo.
function flujoTutor(e) {
  const m = modal('Agregar tutor', `
    <p style="font-size:0.85rem;margin:0 0 10px;">Estudiante: <b>${esc(e.nombre)}</b>. Pida el carnet de identidad al tutor que está presente.</p>
    <div class="form-group"><label style="font-weight:600;">Número de carnet del tutor *</label><input type="text" id="ft-carnet" maxlength="14" placeholder="Ejemplo: 1236548 o 1236548-1B" autocomplete="off" style="width:100%;"></div>
    <div id="ft-paso"></div><p data-err style="color:#b91c1c;font-size:0.82rem;margin:8px 0 0;display:none;"></p>`,
    `<button class="btn btn-secondary" data-x>Cancelar</button><button class="btn btn-primary" id="ft-buscar">Buscar carnet</button>`)
  const paso = m.querySelector('#ft-paso'), btn = m.querySelector('#ft-buscar')
  const carnet = () => normalizarCarnet(m.querySelector('#ft-carnet').value)
  const enviar = async (body, ok) => {
    const reemp = m.querySelector('[data-reemp]')?.value || null
    if (e.tutores.length >= 2 && !reemp) return errorEn(m, 'Elija a cuál tutor reemplaza')
    mostrarLoader('Guardando…')
    try { await fn('registrar-tutor', { estudiante_id: e.estudiante_id, carnet: carnet(), reemplaza_tutor_id: reemp, ...body }); ocultarLoader(); m.remove(); toast(ok, 'success'); await recargar(e.estudiante_id) }
    catch (er) { ocultarLoader(); errorEn(m, er.message) }
  }
  btn.onclick = async () => {
    errorEn(m, '')
    if (!CARNET_OK.test(carnet())) return errorEn(m, CARNET_MSG)
    m.querySelector('#ft-carnet').disabled = true
    let r
    try { r = await rpc('buscar_tutor_inscripcion', { p_carnet: carnet(), p_nombre: null }) } catch (er) { return errorEn(m, er.message) }
    if (r.existe) {
      paso.innerHTML = `<div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:10px;margin-bottom:10px;">
          <b>Ya registrado:</b> ${esc(r.nombre)}${r.cursos?.length ? `<br><span style="font-size:0.82rem;">Ya es tutor en: ${esc(r.cursos.join(', '))}</span>` : ''}
          <div style="font-size:0.82rem;margin-top:4px;">No escriba sus datos. Elija el parentesco con este estudiante y toque Vincular.</div></div>
        <div class="form-group"><label style="font-weight:600;">Parentesco con ${esc(e.nombre)} *</label><select id="ft-par" style="width:100%;">${opcionesParentesco()}</select></div>${selectorReemplazo(e)}`
      btn.textContent = 'Vincular'
      btn.onclick = () => { const p = m.querySelector('#ft-par').value; if (!p) return errorEn(m, 'Elija el parentesco'); enviar({ parentesco: p }, 'Tutor vinculado') }
      return
    }
    paso.innerHTML = `<p style="font-size:0.85rem;">Este carnet no está registrado: es un <b>tutor nuevo</b>. Proceda con el registro: escriba los <b>apellidos y nombres</b> del tutor y toque <b>Continuar</b>.</p>
      <div class="form-group"><label style="font-weight:600;">Apellidos y nombres *</label><input type="text" id="ft-nombre" maxlength="120" style="width:100%;" placeholder="Ejemplo: QUISPE MAMANI JUAN"></div>`
    btn.textContent = 'Continuar'
    btn.onclick = async () => {
      const nombre = m.querySelector('#ft-nombre').value.replace(/\s+/g, ' ').trim()
      if (nombre.split(' ').length < 2 || !/^[A-Za-zÀ-ÿ'\- ]+$/.test(nombre)) return errorEn(m, 'Escriba apellidos y nombres (solo letras)')
      errorEn(m, '')
      let p
      try { p = await rpc('buscar_tutor_inscripcion', { p_carnet: carnet(), p_nombre: nombre }) } catch (er) { return errorEn(m, er.message) }
      const datosNuevo = `<div class="form-group"><label style="font-weight:600;">Teléfono</label><input type="tel" id="ft-tel" maxlength="16" style="width:100%;"></div>
        <div class="form-group"><label style="font-weight:600;">Parentesco con ${esc(e.nombre)} *</label><select id="ft-par" style="width:100%;">${opcionesParentesco()}</select></div>${selectorReemplazo(e)}`
      const registrarNuevo = () => {
        const par = m.querySelector('#ft-par').value, tel = m.querySelector('#ft-tel').value.replace(/[\s-]/g, '')
        if (!par) return errorEn(m, 'Elija el parentesco')
        if (tel && !/^\+?[0-9]{7,15}$/.test(tel)) return errorEn(m, 'Teléfono no válido')
        enviar({ nombre, telefono: tel, parentesco: par }, 'Tutor registrado. Su credencial queda pendiente de impresión.')
      }
      if (p.posibles?.length) {
        paso.innerHTML = `<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:10px;">
            <b>Posible mismo tutor.</b> Ya existe alguien con ese nombre que se registró desde su celular, sin carnet:
            ${p.posibles.map(x => `<label style="display:flex;gap:8px;align-items:center;margin-top:6px;"><input type="radio" name="ft-pos" value="${x.tutor_id}"> ${esc(x.nombre)}</label>`).join('')}
            <div style="font-size:0.85rem;margin-top:8px;">Pregúntele: <b>"¿Usted se registró antes desde su celular?"</b></div></div>
          <div class="form-group" style="margin-top:10px;"><label style="font-weight:600;">Parentesco con ${esc(e.nombre)} *</label><select id="ft-par" style="width:100%;">${opcionesParentesco()}</select></div>${selectorReemplazo(e)}
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;"><button class="btn btn-primary btn-sm" id="ft-si">Sí, es la misma persona</button><button class="btn btn-secondary btn-sm" id="ft-no">No, es otra persona</button></div>`
        btn.style.display = 'none'
        m.querySelector('#ft-si').onclick = () => {
          const id = m.querySelector('input[name=ft-pos]:checked')?.value, par = m.querySelector('#ft-par').value
          if (!id) return errorEn(m, 'Marque a la persona de la lista')
          if (!par) return errorEn(m, 'Elija el parentesco')
          enviar({ mismo_tutor_id: id, parentesco: par }, 'Carnet guardado y tutor vinculado')
        }
        m.querySelector('#ft-no').onclick = () => { paso.innerHTML = datosNuevo; btn.style.display = ''; btn.textContent = 'Registrar'; btn.onclick = registrarNuevo }
        return
      }
      paso.innerHTML = `<p style="font-size:0.85rem;margin:0 0 6px;">Tutor nuevo: <b>${esc(nombre.toUpperCase())}</b></p>` + datosNuevo
      btn.textContent = 'Registrar'; btn.onclick = registrarNuevo
    }
  }
}

function completarCarnet(e, t) {
  const m = modal('Completar carnet', `
    <p style="font-size:0.85rem;margin:0 0 10px;"><b>${esc(t.nombre)}</b> se registró desde su celular y no tiene su carnet guardado. Pídale el carnet y escríbalo. Así lo reconocerán en las demás mesas.</p>
    <div class="form-group"><label style="font-weight:600;">Número de carnet *</label><input type="text" id="cc-carnet" maxlength="14" placeholder="Ejemplo: 1236548 o 1236548-1B" autocomplete="off" style="width:100%;"></div>
    <p data-err style="color:#b91c1c;font-size:0.82rem;margin:8px 0 0;display:none;"></p>`,
    `<button class="btn btn-secondary" data-x>Cancelar</button><button class="btn btn-primary" id="cc-ok">Guardar carnet</button>`)
  m.querySelector('#cc-ok').onclick = async () => {
    const carnet = normalizarCarnet(m.querySelector('#cc-carnet').value)
    if (!CARNET_OK.test(carnet)) return errorEn(m, CARNET_MSG)
    mostrarLoader('Guardando…')
    try { await fn('registrar-tutor', { estudiante_id: e.estudiante_id, carnet, mismo_tutor_id: t.tutor_id, parentesco: t.parentesco }); ocultarLoader(); m.remove(); toast('Carnet guardado', 'success'); await recargar(e.estudiante_id) }
    catch (er) { ocultarLoader(); errorEn(m, er.message) }
  }
}

// ───────────────────────── Contraseñas y credenciales ─────────────────────────
async function nuevaClave(tutorId) {
  if (!await confirmar('Nueva contraseña', 'Se generará una contraseña nueva y la anterior dejará de servir. ¿Continuar?', 'Generar', 'Cancelar')) return
  mostrarLoader('Generando…')
  try { const d = await fn('credenciales-tutores', { tutor_id: tutorId }); ocultarLoader(); mostrarCredenciales(d.credenciales, 'Nueva contraseña') }
  catch (er) { ocultarLoader(); toast(er.message, 'error') }
}

function mostrarCredenciales(lista, titulo) {
  const ok = lista.filter(c => c.password)
  const m = modal(titulo, `
    <p style="font-size:0.85rem;margin:0 0 10px;">Las contraseñas se muestran <b>solo esta vez</b>. Imprima ahora las credenciales.</p>
    ${ok.map(c => `<div class="card" style="background:var(--color-bg);margin-bottom:8px;"><b>${esc(c.nombre)}</b>
      <div style="font-size:0.82rem;">Usuario: ${esc(c.email)}</div>
      <div style="font-size:1.2rem;font-weight:800;letter-spacing:.12em;font-family:monospace;">${esc(c.password)}</div></div>`).join('') || '<p>No hay credenciales pendientes.</p>'}`,
    `<button class="btn btn-secondary" id="cr-cerrar">Cerrar</button>${ok.length ? '<button class="btn btn-primary" id="cr-imp">Imprimir credenciales</button>' : ''}`)
  m.querySelector('#cr-cerrar').onclick = async () => {
    if (!ok.length || await confirmar('Cerrar', 'Las contraseñas no se podrán volver a ver. ¿Ya imprimió las credenciales?', 'Sí, cerrar', 'Volver')) m.remove()
  }
  m.querySelector('[data-x]').onclick = m.querySelector('#cr-cerrar').onclick
  m.querySelector('#cr-imp')?.addEventListener('click', () => imprimirCredenciales(ok))
}

async function imprimirCredenciales(lista) {
  await asegurarPdfMake()
  const url = urlDelColegio(S.colegio)
  const W = 85.6 * 72 / 25.4, H = 54 * 72 / 25.4
  const tarjeta = (d) => ({ margin: [6, 6, 6, 4], columns: [
    { width: '*', stack: [
      { text: String(S.colegio?.nombre ?? '').toUpperCase(), bold: true, fontSize: 7 },
      { text: 'CREDENCIAL DE TUTOR', fontSize: 6, margin: [0, 1, 0, 4] },
      { text: d.nombre, bold: true, fontSize: 8 },
      { text: 'Usuario', fontSize: 5.5, color: '#444444', margin: [0, 4, 0, 0] }, { text: d.email, fontSize: 6.5, bold: true },
      { text: 'Contraseña', fontSize: 5.5, color: '#444444', margin: [0, 3, 0, 0] }, { text: d.password, fontSize: 11, bold: true, characterSpacing: 1.5 },
      { text: 'Este acceso es para el seguimiento de tus hijos. Para el bono Juancito Pinto y otros trámites, actualiza el tutor en el colegio (registro del Ministerio).', fontSize: 4.6, color: '#444444', margin: [0, 3, 0, 0] },
    ] },
    { width: 58, stack: [{ qr: url, fit: 58 }, { text: 'Escanea para ingresar', fontSize: 4.8, alignment: 'center', margin: [0, 2, 0, 0] }] },
  ], columnGap: 4 })
  const filas = []
  for (let i = 0; i < lista.length; i += 2) filas.push([tarjeta(lista[i]), lista[i + 1] ? tarjeta(lista[i + 1]) : { text: '' }])
  const doc = { pageSize: 'A4', pageMargins: [28, 28, 28, 28],
    content: [{ table: { widths: [W, W], heights: H, body: filas, dontBreakRows: true },
      layout: { hLineStyle: () => ({ dash: { length: 3 } }), vLineStyle: () => ({ dash: { length: 3 } }) } }],
    info: { title: 'Credenciales de tutores' } }
  const blob = await new Promise((ok, mal) => { try { window.pdfMake.createPdf(doc).getBlob(ok) } catch (e) { mal(e) } })
  mostrarPdf(blob, 'Credenciales de tutores')
}

async function pintarCredenciales(box) {
  const cursos = await rpc('mis_cursos_inscripcion')
  const av = await rpc('avance_inscripciones')
  const pend = Object.fromEntries((av.por_curso ?? []).map(c => [c.curso_id, c.credenciales_pendientes]))
  box.innerHTML = `<div class="card">
    <div style="font-weight:700;margin-bottom:6px;">Credenciales de tutores por curso</div>
    <ol style="margin:0 0 12px;padding-left:20px;font-size:0.88rem;line-height:1.6;">
      <li>Imprima cuando el curso ya esté completo. Cada tutor recibe <b>una sola</b> credencial, aunque tenga hijos en varios cursos.</li>
      <li>Al imprimir se generan las contraseñas. Se ven <b>solo una vez</b>: imprímalas en ese momento.</li>
      <li>Entregue las hojas al asesor del curso para que las reparta a los padres.</li>
      <li>Los tutores que se registraron desde su celular ya tienen su propio acceso y no aparecen aquí.</li>
    </ol>
    ${cursos.map(c => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-top:1px solid var(--color-border);">
      <span>${esc(c.curso)} · <b>${pend[c.curso_id] ?? 0}</b> pendientes</span>
      <button class="btn btn-sm ${pend[c.curso_id] ? 'btn-primary' : 'btn-secondary'}" data-cur="${c.curso_id}" ${pend[c.curso_id] ? '' : 'disabled'}>Generar e imprimir</button></div>`).join('')}
  </div>`
  box.querySelectorAll('[data-cur]').forEach(b => b.onclick = async () => {
    if (!await confirmar('Generar credenciales', 'Se generarán las contraseñas de los tutores pendientes de este curso. Tenga lista la impresora. ¿Continuar?', 'Generar', 'Cancelar')) return
    mostrarLoader('Generando credenciales…')
    try { const d = await fn('credenciales-tutores', { curso_id: b.dataset.cur }); ocultarLoader(); mostrarCredenciales(d.credenciales, 'Credenciales del curso'); pintarCredenciales(box) }
    catch (er) { ocultarLoader(); toast(er.message, 'error') }
  })
}

// ───────────────────────── Avance ─────────────────────────
async function pintarAvance(box) {
  const a = await rpc('avance_inscripciones')
  const c = a.por_curso ?? []
  const sum = (k) => c.reduce((s, x) => s + (Number(x[k]) || 0), 0)
  box.innerHTML = `
    <div class="grid-4" style="margin-bottom:16px;">
      ${[['Inscritos', `${sum('confirmados')} de ${sum('estudiantes')}`], ['Nuevos', sum('nuevos')], ['Sin tutor', sum('sin_tutor')], ['Documentos pendientes', sum('docs_incompletos')]]
        .map(([t, v]) => `<div class="stat-card"><div class="stat-card-label">${t}</div><div class="stat-card-value" style="font-size:24px;">${v}</div></div>`).join('')}
    </div>
    <div class="card" style="padding:0;margin-bottom:16px;"><div class="table-wrapper"><table><thead><tr><th>Curso</th><th>Profesor que inscribe</th><th>Inscritos</th><th>Nuevos</th><th>Sin tutor</th><th>Docs. pendientes</th><th>Credenciales pendientes</th></tr></thead><tbody>
      ${c.filter(x => Number(x.estudiantes) > 0).map(x => `<tr><td>${esc(x.curso)}</td><td>${esc(x.profesor ?? '—')}</td><td>${x.confirmados} de ${x.estudiantes}</td><td>${x.nuevos}</td><td>${x.sin_tutor}</td><td>${x.docs_incompletos}</td><td>${x.credenciales_pendientes}</td></tr>`).join('')}
    </tbody></table></div></div>
    <div class="grid-2">
      <div class="card"><div style="font-weight:700;margin-bottom:8px;">Por día</div>
        ${(a.por_dia ?? []).map(d => `<div style="padding:6px 0;border-top:1px solid var(--color-border);font-size:0.88rem;">${new Date(d.fecha + 'T12:00:00').toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' })}: <b>${d.confirmados}</b> inscritos · <b>${d.nuevos}</b> nuevos</div>`).join('') || '<p style="color:var(--color-text-3);margin:0;">Todavía no hay inscripciones.</p>'}</div>
      <div class="card"><div style="font-weight:700;margin-bottom:8px;">Estudiantes nuevos (${(a.nuevos ?? []).length})</div>
        ${(a.nuevos ?? []).map(n => `<div style="padding:6px 0;border-top:1px solid var(--color-border);font-size:0.85rem;"><b>${esc(n.nombre)}</b> · ${esc(n.curso ?? '')}<br><span style="color:var(--color-text-secondary);">${fechaCorta(n.fecha)} · ${esc(n.por ?? '')}</span></div>`).join('') || '<p style="color:var(--color-text-3);margin:0;">Ninguno.</p>'}</div>
    </div>`
}

// ───────────────────────── Asignar cursos (director) ─────────────────────────
async function pintarAsignar(box) {
  const [{ data: profes }, { data: cursos }, { data: permisos }] = await Promise.all([
    supabase.from('usuarios').select('id, nombre_completo').eq('rol', 'profesor').eq('activo', true).order('nombre_completo'),
    supabase.from('cursos').select('id, nombre_completo, nivel, grado, paralelo').order('nivel').order('grado').order('paralelo'),
    supabase.from('permisos_inscripcion').select('id, profesor_id, curso_id, desde, hasta').eq('activo', true),
  ])
  const nombreP = (id) => (profes ?? []).find(p => p.id === id)?.nombre_completo ?? ''
  const ocupado = new Set((permisos ?? []).map(p => p.curso_id))
  const hoy = hoyBo()
  box.innerHTML = `<div class="card" style="margin-bottom:16px;">
      <div style="font-weight:700;margin-bottom:6px;">Asignar cursos para inscribir</div>
      <p style="font-size:0.85rem;color:var(--color-text-secondary);margin:0 0 10px;">Elija al profesor, marque los cursos completos que va a inscribir y las fechas. Cada curso puede tener un solo profesor a la vez. Al terminar las fechas, el permiso se quita solo.</p>
      <div class="grid-3">
        <div class="form-group"><label style="font-weight:600;">Profesor</label><select id="as-prof" style="width:100%;"><option value="">Elija…</option>${(profes ?? []).map(p => `<option value="${p.id}">${esc(p.nombre_completo)}</option>`).join('')}</select></div>
        <div class="form-group"><label style="font-weight:600;">Desde</label><input type="date" id="as-desde" value="${hoy}" style="width:100%;"></div>
        <div class="form-group"><label style="font-weight:600;">Hasta</label><input type="date" id="as-hasta" value="${hoy}" style="width:100%;"></div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px 16px;margin:6px 0 12px;">
        ${(cursos ?? []).map(c => `<label style="display:flex;gap:6px;align-items:center;${ocupado.has(c.id) ? 'opacity:.5;' : ''}"><input type="checkbox" data-c="${c.id}" ${ocupado.has(c.id) ? 'disabled' : ''}> ${esc(c.nombre_completo)}</label>`).join('')}
      </div>
      <button class="btn btn-primary" id="as-ok">Asignar</button>
    </div>
    <div class="card" style="padding:0;"><div class="table-wrapper"><table><thead><tr><th>Curso</th><th>Profesor</th><th>Fechas</th><th></th></tr></thead><tbody>
      ${(permisos ?? []).map(p => `<tr><td>${esc((cursos ?? []).find(c => c.id === p.curso_id)?.nombre_completo ?? '')}</td><td>${esc(nombreP(p.profesor_id))}</td><td>${fechaCorta(p.desde)} al ${fechaCorta(p.hasta)}</td>
        <td style="text-align:right;"><button class="btn btn-sm btn-secondary" data-quitar="${p.id}">Quitar</button></td></tr>`).join('') || '<tr><td colspan="4" style="color:var(--color-text-3);">Ningún curso asignado.</td></tr>'}
    </tbody></table></div></div>`
  box.querySelector('#as-ok').onclick = async () => {
    const prof = box.querySelector('#as-prof').value, desde = box.querySelector('#as-desde').value, hasta = box.querySelector('#as-hasta').value
    const sel = [...box.querySelectorAll('[data-c]:checked')].map(c => c.dataset.c)
    if (!prof || !sel.length) return toast('Elija el profesor y al menos un curso', 'warning')
    mostrarLoader('Asignando…')
    const errores = []
    for (const c of sel) { try { await rpc('asignar_permiso_inscripcion', { p_profesor: prof, p_curso: c, p_desde: desde, p_hasta: hasta }) } catch (er) { errores.push(er.message) } }
    ocultarLoader()
    errores.length ? toast(errores.join(' · '), 'error', 8000) : toast('Cursos asignados', 'success')
    pintarAsignar(box)
  }
  box.querySelectorAll('[data-quitar]').forEach(b => b.onclick = async () => {
    if (!await confirmar('Quitar curso', 'El profesor ya no podrá inscribir en este curso. Lo que ya registró se conserva con su nombre. ¿Quitar?', 'Quitar', 'Cancelar')) return
    try { await rpc('quitar_permiso_inscripcion', { p_id: b.dataset.quitar }); toast('Curso quitado', 'success'); pintarAsignar(box) } catch (er) { toast(er.message, 'error') }
  })
}

// ───────────────────────── Documentos (director) ─────────────────────────
async function pintarDocumentos(box) {
  const { data: docs } = await supabase.from('documentos_requeridos').select('id, nombre, orden, activo').order('orden').order('nombre')
  box.innerHTML = `<div class="card">
    <div style="font-weight:700;margin-bottom:6px;">Documentos que pide el colegio</div>
    <p style="font-size:0.85rem;color:var(--color-text-secondary);margin:0 0 10px;">Aparecen como lista para marcar al inscribir. Los documentos se guardan en físico en el colegio; el sistema solo registra quién los entregó.</p>
    <div style="display:flex;gap:8px;margin-bottom:12px;"><input type="text" id="doc-nuevo" maxlength="80" placeholder="Ejemplo: Certificado de nacimiento" style="flex:1;"><button class="btn btn-primary" id="doc-add">Agregar</button></div>
    ${(docs ?? []).map(d => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-top:1px solid var(--color-border);">
      <span style="${d.activo ? '' : 'text-decoration:line-through;color:var(--color-text-3);'}">${esc(d.nombre)}</span>
      <button class="btn btn-sm btn-secondary" data-tog="${d.id}" data-act="${d.activo}">${d.activo ? 'Desactivar' : 'Activar'}</button></div>`).join('') || '<p style="color:var(--color-text-3);margin:0;">Todavía no hay documentos.</p>'}
  </div>`
  box.querySelector('#doc-add').onclick = async () => {
    const nombre = box.querySelector('#doc-nuevo').value.trim()
    if (nombre.length < 3) return toast('Escriba el nombre del documento', 'warning')
    const { error } = await supabase.from('documentos_requeridos').insert({ colegio_id: S.colegio.id, nombre, orden: (docs ?? []).length + 1 })
    error ? toast(error.message, 'error') : pintarDocumentos(box)
  }
  box.querySelectorAll('[data-tog]').forEach(b => b.onclick = async () => {
    const { error } = await supabase.from('documentos_requeridos').update({ activo: b.dataset.act !== 'true' }).eq('id', b.dataset.tog)
    error ? toast(error.message, 'error') : pintarDocumentos(box)
  })
}
