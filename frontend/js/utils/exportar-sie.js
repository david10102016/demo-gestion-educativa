// js/utils/exportar-sie.js
// "Exportar para el SIE": arma el Excel con el MISMO formato de la plantilla
// (Plantilla_Notas_SIE_3er_Trimestre.xlsx) para que el script de carga del encargado de sistemas
// lo lea sin cambios. Plan claude/PLAN_VINCULO_SIE.md, sección 6.8.
//   · Una pestaña por curso: NIVEL, TURNO, GRADO, PARALELO, RUDE (texto), CI, NOMBRE,
//     [ESPECIALIDAD de 4.º a 6.º] y una columna por área "código nombre oficial".
//   · Notas enteras con el redondeo del SIE (notaOficial).
//   · Solo estudiantes completos; los demás van a la pestaña "Pendientes" con el motivo.
//   · El aviso de correcciones posteriores va siempre en "Pendientes".
import { notaOficial } from './estado-notas.js'
import { asegurarXLSX } from './cargar-librerias.js'

const GRADO_TXT = ['', 'Primero', 'Segundo', 'Tercero', 'Cuarto', 'Quinto', 'Sexto']
export const AVISO_SIE = 'Si una nota se corrige en la plataforma después de cargarla al SIE, la carga automática no la actualiza (ese estudiante ya figura como cargado). La corrección se hace a mano en el SIE.'

const gradoNum = g => parseInt(String(g ?? '').replace(/\D/g, ''), 10) || 0
const especialidad = nombre => String(nombre).replace(/^T[eé]cnica\s+Tecnol[oó]gica\s*-\s*/i, '').toUpperCase()

/**
 * Prepara un curso.
 * curso: { nivel, grado, paralelo, turno?, nombre }
 * estudiantes: [{ id, nombre_completo, carnet, rude }]
 * materias: [{ id, nombre, es_tecnica, codigo_sie, nombre_sie, orden_sie, sie_desde, sie_hasta }]
 * notaDe(estId, materiaId) -> nota_final del trimestre a exportar (o null)
 * tieneMateria(estId, materiaId) -> true si el estudiante cursa esa materia (para técnicas inscritas)
 * Devuelve { nombreHoja, filas (aoa), pendientes: [{curso, estudiante, motivo}], exportados }
 */
export function prepararCursoSie({ curso, estudiantes, materias, notaDe, tieneMateria }) {
  const grado = gradoNum(curso.grado)
  const enGrado = m => m.codigo_sie && grado >= (m.sie_desde ?? 1) && grado <= (m.sie_hasta ?? 6)
  const delCurso = materias.filter(enGrado)
  // Un código por columna (las especialidades comparten el 1039)
  const codigos = [...new Map(delCurso.sort((a, b) => (a.orden_sie ?? 99) - (b.orden_sie ?? 99))
    .map(m => [m.codigo_sie, m.nombre_sie])).entries()]
  const conEsp = codigos.some(([c]) => c === '1039')
  const cab = ['NIVEL', 'TURNO', 'GRADO', 'PARALELO', 'RUDE', 'CI', 'NOMBRE', ...(conEsp ? ['ESPECIALIDAD'] : []),
    ...codigos.map(([c, n]) => `${c} ${n}`)]
  const filas = [cab], pendientes = []
  const nomCurso = curso.nombre

  for (const e of estudiantes) {
    const motivos = [], sinNota = []
    if (!e.rude) motivos.push('sin RUDE registrado')
    let esp = ''
    const notas = codigos.map(([cod]) => {
      let mats = delCurso.filter(m => m.codigo_sie === cod)
      if (cod === '1039') {
        mats = mats.filter(m => tieneMateria(e.id, m.id))
        if (mats.length !== 1) { motivos.push(mats.length ? 'más de una especialidad técnica' : 'sin especialidad técnica inscrita'); return null }
        esp = especialidad(mats[0].nombre)
      }
      const v = notaOficial(notaDe(e.id, mats[0].id))
      if (v == null) { sinNota.push(mats[0].nombre); return null }
      if (v < 20) motivos.push(`${mats[0].nombre}: ${v} (el SIE no acepta menos de 20)`)
      return v
    })
    if (sinNota.length) motivos.push(sinNota.length > 3
      ? `sin nota en ${sinNota.length} de ${codigos.length} áreas`
      : `sin nota en ${sinNota.join(', ')}`)
    if (motivos.length) { pendientes.push({ curso: nomCurso, estudiante: e.nombre_completo, motivo: motivos.join('; ') }); continue }
    filas.push([curso.nivel, curso.turno ?? '', GRADO_TXT[grado] ?? '', String(curso.paralelo ?? ''),
      String(e.rude), String(e.carnet ?? ''), e.nombre_completo, ...(conEsp ? [esp] : []), ...notas])
  }
  return { nombreHoja: nomCurso, filas, pendientes, exportados: filas.length - 1, columnasNotas: codigos.length }
}

/** Descarga el libro: una pestaña por curso + "Pendientes". */
export async function descargarExcelSie(cursos, { archivo, trimestreNombre, excluidos = [] }) {
  await asegurarXLSX()
  const XLSX = window.XLSX
  const wb = XLSX.utils.book_new()
  const usadas = new Set()
  for (const c of cursos) {
    if (c.exportados === 0) continue
    const ws = XLSX.utils.aoa_to_sheet(c.filas)
    // RUDE y CI como texto (columnas E y F)
    for (let r = 1; r < c.filas.length; r++) for (const col of [4, 5]) {
      const ref = XLSX.utils.encode_cell({ r, c: col }); if (ws[ref]) { ws[ref].t = 's'; ws[ref].z = '@' }
    }
    ws['!cols'] = c.filas[0].map((h, i) => ({ wch: i === 6 ? 32 : i < 8 ? 14 : 12 }))
    let nombre = String(c.nombreHoja).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31)
    while (usadas.has(nombre)) nombre = nombre.slice(0, 28) + ' ' + usadas.size
    usadas.add(nombre)
    XLSX.utils.book_append_sheet(wb, ws, nombre)
  }
  const pend = cursos.flatMap(c => c.pendientes)
  const hp = [['PENDIENTES · ' + trimestreNombre], [], ['AVISO: ' + AVISO_SIE], []]
  if (excluidos.length) { hp.push(['Cursos no incluidos']); excluidos.forEach(x => hp.push([x])); hp.push([]) }
  hp.push(['CURSO', 'ESTUDIANTE', 'MOTIVO'])
  pend.forEach(p => hp.push([p.curso, p.estudiante, p.motivo]))
  if (!pend.length) hp.push(['—', 'Todos los estudiantes están completos', ''])
  const wsP = XLSX.utils.aoa_to_sheet(hp)
  wsP['!cols'] = [{ wch: 22 }, { wch: 34 }, { wch: 80 }]
  XLSX.utils.book_append_sheet(wb, wsP, 'Pendientes')
  XLSX.writeFile(wb, archivo)
  return { exportados: cursos.reduce((s, c) => s + c.exportados, 0), pendientes: pend.length }
}
