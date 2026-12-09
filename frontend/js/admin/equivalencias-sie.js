// js/admin/equivalencias-sie.js
// Configuración → "Equivalencias con el SIE" (director). Plan claude/PLAN_VINCULO_SIE.md, sección 6.2.
// Cada materia del colegio se vincula a un área oficial del SIE (código del Ministerio).
// Lee sie_catalogo y sie_equivalencias (migración 133) y guarda con la función atómica
// sie_guardar_equivalencias (migración 134): si un cambio falla, no se guarda ninguno.
import { supabase } from '../config/supabase-config.js'
import { toast, confirmar } from '../utils/ui.js'
import { escapeHtml } from '../utils/sanitize.js'
import { Config } from '../config/config-app.js'
import { prepararCursoSie, descargarExcelSie } from '../utils/exportar-sie.js'

const NIVELES = ['Primaria', 'Secundaria']
const ESTADO = {
  sugerido: ['#fef3c7', '#92400e', 'Sugerido'],
  elegido:  ['#dcfce7', '#166534', 'Elegido'],
  sin:      ['#f1f5f9', '#475569', 'No va al SIE'],
}
const norm = s => String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

let _cat = [], _mats = [], _eq = {}   // _eq: materia_id -> {codigo, estado}

export async function renderConfigSie(c) {
  c.innerHTML = '<div class="text-muted">Cargando…</div>'
  const [rCat, rMat, rEq] = await Promise.all([
    supabase.from('sie_catalogo').select('codigo, nombre_oficial, nivel, grado_desde, grado_hasta, orden_sie, admite_varias').eq('activo', true).order('nivel').order('orden_sie'),
    supabase.from('materias').select('id, nombre, nivel, es_tecnica').eq('activo', true).order('nivel').order('nombre'),
    supabase.from('sie_equivalencias').select('materia_id, codigo, estado'),
  ])
  if (rCat.error || rEq.error) {
    c.innerHTML = '<div class="card text-sm text-muted">El vínculo con el SIE aún no está habilitado en la base de datos.</div>'
    return
  }
  _cat = rCat.data ?? []
  _mats = rMat.data ?? []
  _eq = Object.fromEntries((rEq.data ?? []).map(e => [e.materia_id, e]))
  _pintar(c)
}

function _grados(k) {
  return k.grado_desde === 1 && k.grado_hasta === 6 ? '' : ` (${k.grado_desde}.º a ${k.grado_hasta}.º)`
}

function _fila(m, i) {
  const e = _eq[m.id]
  const est = e ? ESTADO[e.estado] ?? ESTADO.sugerido : ESTADO.sin
  const k = e ? _cat.find(x => x.codigo === e.codigo) : null
  const ops = _cat.filter(x => x.nivel === m.nivel).map(x =>
    `<option value="${x.codigo}" ${e?.codigo === x.codigo ? 'selected' : ''}>${x.codigo} · ${escapeHtml(x.nombre_oficial)}${_grados(x)}</option>`).join('')
  const distinto = k && norm(k.nombre_oficial) !== norm(m.nombre) && !k.admite_varias
  const fondo = i % 2 ? 'var(--zebra)' : 'transparent'
  return `<tr style="background:${fondo};">
    <td style="padding:8px 12px;"><strong>${escapeHtml(m.nombre)}</strong>
      ${m.es_tecnica ? '<div class="text-sm text-muted">Especialidad técnica</div>' : ''}
      ${distinto ? `<div class="text-sm text-muted">En el SIE: ${escapeHtml(k.nombre_oficial)}</div>` : ''}</td>
    <td style="padding:8px 12px;"><select data-materia="${m.id}" class="sie-sel" style="min-width:280px;max-width:100%;">
      <option value="">No va al SIE</option>${ops}</select></td>
    <td style="padding:8px 12px;white-space:nowrap;"><span style="background:${est[0]};color:${est[1]};padding:2px 8px;border-radius:6px;font-weight:700;font-size:12px;">${est[2]}</span></td>
  </tr>`
}

function _pintar(c) {
  const total = _mats.length
  const sug = _mats.filter(m => _eq[m.id]?.estado === 'sugerido').length
  const sin = _mats.filter(m => !_eq[m.id]).length
  const bloques = NIVELES.map(niv => {
    const lista = _mats.filter(m => m.nivel === niv)
    if (!lista.length) return ''
    return `<div class="card" style="padding:0;margin-bottom:16px;">
      <div style="padding:10px 14px;font-weight:700;color:var(--color-primary);">${niv}</div>
      <div class="table-wrapper"><table style="width:100%;font-size:13px;">
        <thead><tr><th style="text-align:left;">Materia del colegio</th><th style="text-align:left;">Área del SIE</th><th style="text-align:left;">Estado</th></tr></thead>
        <tbody>${lista.map(_fila).join('')}</tbody></table></div></div>`
  }).join('')

  c.innerHTML = `
    <div class="card" style="padding:14px 18px;margin-bottom:16px;">
      <div class="card-title" style="margin-bottom:4px;">Equivalencias con el SIE</div>
      <div class="text-sm text-muted">Cada materia corresponde a un área oficial del SIE. Manda el código, no el nombre.
        Cada área se usa una sola vez, salvo la Técnica Tecnológica Especializada (1039), que comparten las especialidades.
        Las materias internas del colegio pueden quedar como "No va al SIE".</div>
      <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:10px;font-size:13px;">
        <span><strong>${total}</strong> materias</span>
        <span><strong>${sug}</strong> sugeridas por la plataforma</span>
        <span><strong>${sin}</strong> no van al SIE</span>
      </div>
    </div>
    ${bloques}
    <div style="display:flex;justify-content:flex-end;gap:8px;padding-right:64px;margin-bottom:24px;">
      <button type="button" class="btn btn-primary" id="sie-confirmar">Confirmar equivalencias</button>
    </div>`
  c.querySelector('#sie-confirmar').addEventListener('click', () => _confirmar(c))
  _pintarExportar(c)
}

// ─── EXPORTAR PARA EL SIE: todo el colegio (director) ──────────────────
// Usa director_datos_sie (migración 137). Solo trimestres cerrados. Lista de cursos con casillas,
// todos marcados: el director desmarca los que carga su propio asesor. Formato = plantilla.
const _cerrado = t => !!Config.bloqueada || Number(t) < Number(Config.trimestreActivo)
let _expCursos = []

async function _pintarExportar(c) {
  const box = document.createElement('div')
  box.className = 'card'
  box.style.cssText = 'padding:14px 18px;margin-top:8px;margin-bottom:24px;'
  c.appendChild(box)
  const n = Config.periodos?.length || 3
  const opts = [...Array(n)].map((_, i) => i + 1).filter(_cerrado)
    .map(t => `<option value="${t}">${escapeHtml(Config.periodos?.[t - 1]?.nombre ?? `Trimestre ${t}`)}</option>`).join('')
  if (!opts) {
    box.innerHTML = `<div class="card-title" style="margin-bottom:4px;">Exportar para el SIE</div>
      <div class="text-sm text-muted">Aún no hay un trimestre cerrado. Se podrá exportar cuando el trimestre se cierre.</div>`
    return
  }
  const { data, error } = await supabase.from('cursos').select('id, nombre_completo, nivel, grado, paralelo').eq('activo', true).order('nivel').order('grado').order('paralelo')
  _expCursos = error ? [] : (data ?? [])
  box.innerHTML = `
    <div class="card-title" style="margin-bottom:4px;">Exportar para el SIE</div>
    <div class="text-sm text-muted">Un archivo con todo el colegio, en el formato que usa la carga al SIE. Solo trimestres cerrados.
      Desmarca los cursos que cargará su propio asesor. Los estudiantes incompletos quedan en la pestaña "Pendientes".</div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:12px 0;">
      <label class="text-sm">Trimestre <select id="sie-exp-tri" style="width:auto;">${opts}</select></label>
      <label class="text-sm">Nivel <select id="sie-exp-niv" style="width:auto;"><option value="">Todos</option><option>Primaria</option><option>Secundaria</option></select></label>
      <button type="button" class="btn btn-secondary btn-sm" id="sie-exp-todos">Marcar todos</button>
      <button type="button" class="btn btn-secondary btn-sm" id="sie-exp-ninguno">Desmarcar todos</button>
    </div>
    <div id="sie-exp-lista" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:6px 14px;font-size:13px;"></div>
    <div style="display:flex;justify-content:flex-end;padding-right:64px;margin-top:12px;">
      <button type="button" class="btn btn-primary" id="sie-exp-btn">Exportar para el SIE</button></div>`
  const lista = box.querySelector('#sie-exp-lista')
  const pintarLista = () => {
    const niv = box.querySelector('#sie-exp-niv').value
    lista.innerHTML = _expCursos.filter(x => !niv || x.nivel === niv).map(x =>
      `<label style="display:flex;gap:6px;align-items:center;min-height:32px;"><input type="checkbox" class="sie-exp-cur" value="${x.id}" checked> ${escapeHtml(x.nombre_completo)}</label>`).join('')
  }
  pintarLista()
  box.querySelector('#sie-exp-niv').addEventListener('change', pintarLista)
  box.querySelector('#sie-exp-todos').addEventListener('click', () => lista.querySelectorAll('.sie-exp-cur').forEach(i => { i.checked = true }))
  box.querySelector('#sie-exp-ninguno').addEventListener('click', () => lista.querySelectorAll('.sie-exp-cur').forEach(i => { i.checked = false }))
  box.querySelector('#sie-exp-btn').addEventListener('click', () => _exportarColegio(box))
}

async function _exportarColegio(box) {
  const t = Number(box.querySelector('#sie-exp-tri').value)
  const marcados = new Set([...box.querySelectorAll('.sie-exp-cur:checked')].map(i => i.value))
  const visibles = [...box.querySelectorAll('.sie-exp-cur')].map(i => i.value)
  if (!marcados.size) { toast('Marca al menos un curso', 'warning'); return }
  const btn = box.querySelector('#sie-exp-btn'); btn.disabled = true
  try {
    const { data, error } = await supabase.rpc('director_datos_sie', { p_trimestre: t })
    if (error) throw error
    const notas = new Map((data.notas ?? []).map(([e, m, n]) => [`${e}|${m}`, n]))
    const tec = new Set((data.tecnicas ?? []).map(([e, m]) => `${e}|${m}`))
    const nombreT = Config.periodos?.[t - 1]?.nombre ?? `Trimestre ${t}`
    const cursos = (data.cursos ?? []).filter(cu => marcados.has(cu.id)).map(cu => prepararCursoSie({
      curso: { nivel: cu.nivel, grado: cu.grado, paralelo: cu.paralelo, nombre: cu.nombre },
      estudiantes: (data.estudiantes ?? []).filter(e => e.curso_id === cu.id),
      materias: (data.materias ?? []).filter(m => m.nivel === cu.nivel),
      notaDe: (eid, mid) => notas.get(`${eid}|${mid}`) ?? null,
      tieneMateria: (eid, mid) => tec.has(`${eid}|${mid}`),
    }))
    const excluidos = (data.cursos ?? []).filter(cu => visibles.includes(cu.id) && !marcados.has(cu.id))
      .map(cu => `${cu.nombre}: excluido por el director (lo carga su asesor)`)
    const exp = cursos.reduce((a, x) => a + x.exportados, 0)
    const pend = cursos.reduce((a, x) => a + x.pendientes.length, 0)
    const msg = `${cursos.length} curso(s): ${exp} estudiantes completos se exportarán` +
      (pend ? `; ${pend} incompletos irán a la pestaña Pendientes con su motivo` : '') +
      (excluidos.length ? `; ${excluidos.length} curso(s) desmarcados quedan anotados` : '') + '. ¿Exportar?'
    if (!await confirmar('Exportar para el SIE', msg, 'Exportar')) return
    await descargarExcelSie(cursos, { archivo: `SIE_colegio_T${t}.xlsx`, trimestreNombre: `Colegio · ${nombreT}`, excluidos })
    toast(`Exportados ${exp} estudiantes`, 'success')
  } catch (e) {
    console.error(e); toast(e.message ?? 'No se pudo exportar', 'error', 6000)
  } finally { btn.disabled = false }
}

async function _confirmar(c) {
  const sel = [...c.querySelectorAll('.sie-sel')].map(s => ({ materia_id: s.dataset.materia, codigo: s.value || null }))
  // Validación previa: códigos repetidos (salvo los que admiten varias materias)
  const varias = new Set(_cat.filter(k => k.admite_varias).map(k => k.codigo))
  const usados = {}
  for (const x of sel) if (x.codigo && !varias.has(x.codigo)) (usados[x.codigo] ??= []).push(x.materia_id)
  const rep = Object.entries(usados).filter(([, v]) => v.length > 1)
  if (rep.length) {
    const nombre = id => _mats.find(m => m.id === id)?.nombre ?? '—'
    toast(`El código ${rep[0][0]} está en: ${rep[0][1].map(nombre).join(' y ')}. Cada área se usa una sola vez.`, 'error', 6000)
    return
  }
  const sinVinculo = sel.filter(x => !x.codigo).map(x => _mats.find(m => m.id === x.materia_id)?.nombre).filter(Boolean)
  const msg = sinVinculo.length
    ? `Estas materias no se enviarán al SIE: ${sinVinculo.join(', ')}. ¿Confirmar las equivalencias?`
    : '¿Confirmar las equivalencias de todas las materias?'
  if (!await confirmar('Equivalencias con el SIE', msg)) return
  const btn = c.querySelector('#sie-confirmar'); btn.disabled = true
  try {
    const { error } = await supabase.rpc('sie_guardar_equivalencias', { p_cambios: sel })
    if (error) throw error
    toast('Equivalencias guardadas', 'success')
    await renderConfigSie(c)
  } catch (e) {
    console.error(e)
    toast(e.message ?? 'No se pudieron guardar las equivalencias', 'error', 6000)
    btn.disabled = false
  }
}
