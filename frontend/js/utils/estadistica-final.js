// js/utils/estadistica-final.js
// Estadística final por curso (Reportes del director), con los mismos estados del SIE:
// Inscritos = Efectivos + Retirados (traslado/abandono) + No incorporados.
// Efectivos = Promovidos + Reprobados (+ Pendientes mientras falten notas).
// Promovido/Reprobado sale de calcularResultadosPromocion(): el MISMO cálculo de la
// promoción de gestión, así ambas pantallas nunca muestran cifras distintas.

import { supabase } from '../config/supabase-config.js'
import { Config } from '../config/config-app.js'
import { escapeHtml } from './sanitize.js'
import { toast } from './ui.js'
import { asegurarXLSX } from './cargar-librerias.js'
import { calcularResultadosPromocion } from './promocion-gestion.js'

const COLS = [
  ['inscritos', 'Inscritos'], ['efectivos', 'Efectivos'], ['promovidos', 'Promovidos'],
  ['reprobados', 'Reprobados'], ['pendientes', 'Pendientes'], ['traslado', 'Retirado traslado'],
  ['abandono', 'Retirado abandono'], ['noIncorporados', 'No incorporados'],
]
const _vacio = () => Object.fromEntries(COLS.map(([k]) => [k, 0]))
const _sumar = (a, b) => { COLS.forEach(([k]) => { a[k] += b[k] }); return a }

let _ultimo = null   // { filas, nivel } para el Excel

async function _miColegioId() {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Sin sesión')
  const { data, error } = await supabase.from('usuarios').select('colegio_id').eq('id', user.id).single()
  if (error) throw error
  return data.colegio_id
}

export async function calcularEstadisticaFinal(nivel = '') {
  const colegioId = await _miColegioId()
  const { cursos, estudiantes, resultados } = await calcularResultadosPromocion(colegioId)

  const { data: retirados, error } = await supabase.from('estudiantes')
    .select('curso_id, matricula')
    .eq('colegio_id', colegioId).eq('estado', 'retirado').not('curso_id', 'is', null)
  if (error) throw error

  const porCurso = {}
  for (const c of cursos ?? []) porCurso[c.id] = { curso: c, ...(_vacio()) }

  for (const e of estudiantes ?? []) {
    const f = porCurso[e.curso_id]; if (!f) continue
    f.inscritos++; f.efectivos++
    const r = resultados[e.id]?.resultado
    if (r === 'aprobado') f.promovidos++
    else if (r === 'reprobado') f.reprobados++
    else f.pendientes++
  }
  for (const e of retirados ?? []) {
    const f = porCurso[e.curso_id]; if (!f) continue
    f.inscritos++
    if (e.matricula === 'RETIRADO TRASLADO') f.traslado++
    else if (e.matricula === 'RETIRADO ABANDONO') f.abandono++
    else if (e.matricula === 'NO INCORPORADO') f.noIncorporados++
  }

  return Object.values(porCurso)
    .filter(f => !nivel || f.curso.nivel === nivel)
    .filter(f => f.inscritos > 0)
}

function _tabla(filas) {
  const niveles = [...new Set(filas.map(f => f.curso.nivel))]
  const total = filas.reduce((acc, f) => _sumar(acc, f), _vacio())
  const celdas = f => COLS.map(([k]) => `<td style="text-align:center;">${f[k] || (k === 'inscritos' || k === 'efectivos' ? 0 : '—')}</td>`).join('')
  const filaTotal = (titulo, t) => `<tr style="font-weight:700;background:color-mix(in srgb, var(--color-primary) 18%, var(--color-surface));"><td>${escapeHtml(titulo)}</td>${COLS.map(([k]) => `<td style="text-align:center;">${t[k]}</td>`).join('')}</tr>`

  let cuerpo = ''
  for (const nv of niveles) {
    const del = filas.filter(f => f.curso.nivel === nv)
    cuerpo += del.map(f => `<tr class="zebra"><td>${escapeHtml(f.curso.nombre_completo)}</td>${celdas(f)}</tr>`).join('')
    cuerpo += filaTotal(`Total ${nv}`, del.reduce((acc, f) => _sumar(acc, f), _vacio()))
  }
  if (niveles.length > 1) cuerpo += filaTotal('Total colegio', total)

  return `
    <div class="table-wrapper">
      <table>
        <thead><tr><th>Curso</th>${COLS.map(([, t]) => `<th style="text-align:center;">${t}</th>`).join('')}</tr></thead>
        <tbody>${cuerpo}</tbody>
      </table>
    </div>`
}

export async function renderEstadisticaFinal(cont, nivel) {
  const filas = await calcularEstadisticaFinal(nivel)
  _ultimo = { filas, nivel }
  if (!filas.length) {
    cont.innerHTML = `<div class="empty-state"><div class="empty-state-title">No hay estudiantes para mostrar</div></div>`
    return
  }
  const total = filas.reduce((acc, f) => _sumar(acc, f), _vacio())
  const aviso = !Config.bloqueada
    ? `<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:10px 14px;font-size:12px;color:#92400e;margin-bottom:12px;">
        <strong>Gestión abierta: estadística parcial.</strong> Promovido o reprobado se decide con las notas de los tres trimestres;
        mientras falten notas, el estudiante figura como <strong>Pendiente</strong>. El resultado definitivo se ve al cerrar la gestión.
       </div>`
    : (total.pendientes
      ? `<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:10px 14px;font-size:12px;color:#92400e;margin-bottom:12px;">
          Hay <strong>${total.pendientes}</strong> estudiante(s) pendiente(s): les falta alguna nota anual. Revísalos antes de cargar la estadística al SIE.
         </div>` : '')

  cont.innerHTML = aviso + `
    <div class="card" style="padding:0;">
      <div style="padding:16px 20px;border-bottom:1px solid var(--color-border);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <span class="card-title" style="margin:0;">Estadística final por curso — Gestión ${escapeHtml(String(Config.año ?? ''))}</span>
        <button class="btn btn-secondary btn-sm" id="ef-btn-excel">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;"><path d="M12 4v12M6 11l6 6 6-6M4 20h16"/></svg>
          Descargar Excel
        </button>
      </div>
      ${_tabla(filas)}
      <p class="text-sm text-muted" style="padding:10px 20px;margin:0;">
        Inscritos = efectivos + retirados + no incorporados. Los retirados y no incorporados se marcan en Estudiantes &gt; Matrícula, con el mismo estado que figura en el SIE.
      </p>
    </div>`
  document.getElementById('ef-btn-excel').onclick = exportarEstadisticaExcel
}

export async function exportarEstadisticaExcel() {
  if (!_ultimo?.filas?.length) { toast('Primero pulsa Ver', 'warning'); return }
  try {
    await asegurarXLSX()
    const { filas } = _ultimo
    const aoa = [
      [`ESTADÍSTICA FINAL POR CURSO — GESTIÓN ${Config.año ?? ''}`],
      [window.APP_CONFIG?.nombre_colegio ?? ''],
      [Config.bloqueada ? 'Gestión cerrada' : 'Gestión abierta: estadística parcial'],
      [],
      ['Nivel', 'Curso', ...COLS.map(([, t]) => t)],
    ]
    const niveles = [...new Set(filas.map(f => f.curso.nivel))]
    for (const nv of niveles) {
      const del = filas.filter(f => f.curso.nivel === nv)
      del.forEach(f => aoa.push([nv, f.curso.nombre_completo, ...COLS.map(([k]) => f[k])]))
      const t = del.reduce((acc, f) => _sumar(acc, f), _vacio())
      aoa.push([nv, `Total ${nv}`, ...COLS.map(([k]) => t[k])])
    }
    if (niveles.length > 1) {
      const t = filas.reduce((acc, f) => _sumar(acc, f), _vacio())
      aoa.push(['', 'Total colegio', ...COLS.map(([k]) => t[k])])
    }
    const ws = XLSX.utils.aoa_to_sheet(aoa)
    ws['!cols'] = [{ wch: 12 }, { wch: 24 }, ...COLS.map(() => ({ wch: 14 }))]
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Estadística final')
    XLSX.writeFile(wb, `estadistica-final-${Config.año ?? ''}.xlsx`)
  } catch (e) {
    console.error(e)
    toast('No se pudo generar el Excel', 'error')
  }
}
