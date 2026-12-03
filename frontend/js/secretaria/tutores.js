// js/secretaria/tutores.js
// Pantalla Tutores (secretaría y director). Dos vistas:
//   Por estudiante: agrupada por Nivel > Curso, con el padre/tutor vinculado y su carnet, meses pagados y
//                   registro de pago en efectivo (el botón solo aparece si la página tiene la ventana de pago: secretaría).
//   Por tutor: una fila por tutor con carnet, teléfono y todos sus hijos con su curso (migración 131, lista_tutores_colegio).
import { supabase } from '../config/supabase-config.js'
import { toast, mostrarLoader, ocultarLoader } from '../utils/ui.js'
import { ConfigPagos, cargarConfigPagos, formatBs, resumenPagosEstudiante, MESES_LABELS } from '../config/config-pagos.js'
import { registrarPagosEfectivo } from '../pagos/pagos.js'
import { recibosEstanActivos } from '../pagos/recibos.js'
import { ofrecerRecibo } from '../pagos/recibos-secretaria-ui.js'
import { escapeHtml } from '../utils/sanitize.js'

let _perfil = null
let _listaCompleta = []   // [{ estudiante, curso, padres: [] }]
let _ordenActual = 'apellido' // 'apellido' | 'fecha'
let _filtroNivel = ''
let _filtroCurso = ''
let _textoBusqueda = ''
let _qCarnet = ''
let _vista = 'estudiante'  // 'estudiante' | 'tutor'
let _tutores = []          // lista_tutores_colegio(): [{ tutor_id, nombre, carnet, telefono, hijos: [] }]
const PARENTESCO_TXT = { padre: 'Padre', madre: 'Madre', tutor_legal: 'Tutor legal' }
const textoParentesco = (p) => PARENTESCO_TXT[p] ?? (p ? String(p).charAt(0).toUpperCase() + String(p).slice(1).replace(/_/g, ' ') : '')
const puedeCobrar = () => !!document.getElementById('modal-pago-efectivo')

// ── Consultas grandes ──
const TAM_PAGINA = 1000   // tope de filas por consulta del servidor
const TAM_BLOQUE_IDS = 150 // ids por .in(), para no pasar el largo de la URL

// Trae todas las filas pidiendo de a 1000. La consulta debe tener .order() estable.
async function traerPorPaginas(crearConsulta) {
  const filas = []
  for (let desde = 0; ; desde += TAM_PAGINA) {
    const { data, error } = await crearConsulta().range(desde, desde + TAM_PAGINA - 1)
    if (error) throw error
    filas.push(...(data ?? []))
    if (!data || data.length < TAM_PAGINA) break
  }
  return filas
}

// Igual que traerPorPaginas, pero pide las primeras páginas a la vez (con ~1000 estudiantes
// la 2.ª página ya no espera a la 1.ª). Si todas vienen llenas, sigue de a una.
async function traerPorPaginasEnParalelo(crearConsulta, paralelas = 2) {
  const pedir = (n) => crearConsulta().range(n * TAM_PAGINA, (n + 1) * TAM_PAGINA - 1)
  const res = await Promise.all(Array.from({ length: paralelas }, (_, n) => pedir(n)))
  const filas = []
  for (const { data, error } of res) { if (error) throw error; filas.push(...(data ?? [])) }
  if (res.every(x => (x.data ?? []).length === TAM_PAGINA)) {
    for (let n = paralelas; ; n++) {
      const { data, error } = await pedir(n)
      if (error) throw error
      filas.push(...(data ?? []))
      if (!data || data.length < TAM_PAGINA) break
    }
  }
  return filas
}

// Ejecuta la consulta en bloques de ids, todos a la vez (antes uno tras otro), y junta los resultados.
async function traerPorBloquesDeIds(ids, crearConsulta) {
  const bloques = []
  for (let i = 0; i < ids.length; i += TAM_BLOQUE_IDS) bloques.push(ids.slice(i, i + TAM_BLOQUE_IDS))
  const partes = await Promise.all(bloques.map(b => traerPorPaginas(() => crearConsulta(b).order('id'))))
  return partes.flat()
}

// ── Punto de entrada ──
export async function cargarListaTutores(perfil) {
  _perfil = perfil
  const cont = document.getElementById('tutores-container')
  if (cont) cont.innerHTML = '<div class="empty-state"><p>Cargando...</p></div>'
  asegurarEstilosNivel()
  asegurarSelectorVista()

  try {
    const año = new Date().getFullYear()
    // Configuración de pagos, lista de tutores y estudiantes se piden a la vez.
    const pConfig = cargarConfigPagos(año).catch(e => console.warn('Config de pagos no disponible', e))
    // 0. Tutores con carnet e hijos (una fila por tutor). Solo director y secretaría.
    const pTutores = supabase.rpc('lista_tutores_colegio')

    // 1. Estudiantes del colegio, con su curso y sus pagos del año.
    //    Por páginas de 1000: el servidor no devuelve más de 1000 filas por consulta.
    const pEstudiantes = traerPorPaginasEnParalelo(() => supabase
      .from('estudiantes')
      .select(`
        id, carnet, created_at,
        usuarios!inner ( nombre_completo ),
        cursos ( id, nombre_completo, nivel, grado, paralelo ),
        pagos_mensualidad ( mes, estado, año )
      `)
      .eq('colegio_id', perfil.colegio_id)
      .order('id'))

    // 2. Vínculos activos tutor-estudiante del colegio en una sola consulta, a la vez que lo anterior
    //    (antes esperaba los ids de los estudiantes y salía en bloques de 150).
    const pVinculos = traerPorPaginasEnParalelo(() => supabase
      .from('tutor_estudiante')
      .select('estudiante_id, tutor_id, estudiantes!inner(colegio_id)')
      .eq('estudiantes.colegio_id', perfil.colegio_id)
      .eq('activo', true)
      .order('estudiante_id').order('tutor_id'))

    const [, { data: tl, error: et }, estudiantes, vinculos] = await Promise.all([pConfig, pTutores, pEstudiantes, pVinculos])
    if (et) throw et
    _tutores = tl ?? []
    const carnetPorTutor = new Map(_tutores.map(t => [t.tutor_id, t.carnet]))

    // 3. Datos del padre para cada tutor_id encontrado (ids en bloques)
    const idsTutores = [...new Set(vinculos.map(v => v.tutor_id))]
    const padres = await traerPorBloquesDeIds(idsTutores, (ids) => supabase
      .from('usuarios')
      .select('id, nombre_completo, email')
      .in('id', ids))

    // 4. Combinar todo en memoria
    // Un estudiante puede tener varios padres/tutores vinculados: se guardan todos
    const padresPorEstudiante = new Map()
    vinculos.forEach(v => {
      const padre = padres.find(p => p.id === v.tutor_id)
      if (!padre) return
      if (!padresPorEstudiante.has(v.estudiante_id)) padresPorEstudiante.set(v.estudiante_id, [])
      const lista = padresPorEstudiante.get(v.estudiante_id)
      if (!lista.some(p => p.id === padre.id)) lista.push({ ...padre, carnet: carnetPorTutor.get(padre.id) ?? null })
    })

    _listaCompleta = (estudiantes ?? []).map(e => ({
      estudiante: {
        id: e.id,
        carnet: e.carnet,
        nombre: e.usuarios?.nombre_completo ?? '(sin nombre)',
        created_at: e.created_at
      },
      curso: e.cursos ?? null,
      padres: padresPorEstudiante.get(e.id) ?? [],
      pagosAño: (e.pagos_mensualidad ?? []).filter(p => p.año === año)
    }))

    poblarSelectoresTutores()
    aplicarFiltrosTutores()
  } catch (err) {
    console.error(err)
    if (cont) cont.innerHTML = '<div class="empty-state"><p>Error al cargar la lista.</p></div>'
    toast('No se pudo cargar la lista de tutores', 'error')
  }
}

// ── Selectores (Nivel / Curso) ──
export function poblarSelectoresTutores() {
  const selNivel = document.getElementById('tutores-filtro-nivel')
  const selCurso = document.getElementById('tutores-filtro-curso')
  if (!selNivel || !selCurso) return

  const niveles = [...new Set(_listaCompleta.map(i => i.curso?.nivel).filter(Boolean))].sort(compararNiveles)
  selNivel.innerHTML = '<option value="">Todos los niveles</option>' +
    niveles.map(n => `<option value="${n}">${n}</option>`).join('')

  actualizarSelectorCurso()
}

function actualizarSelectorCurso() {
  const selCurso = document.getElementById('tutores-filtro-curso')
  if (!selCurso) return

  const unicos = new Map()
  _listaCompleta
    .filter(i => !_filtroNivel || i.curso?.nivel === _filtroNivel)
    .forEach(i => { if (i.curso?.nombre_completo) unicos.set(i.curso.nombre_completo, i.curso) })
  const cursos = [...unicos.values()]
    .sort((a, b) => compararNiveles(a.nivel ?? '', b.nivel ?? '') || compararCursos(a, b))
    .map(c => c.nombre_completo)

  selCurso.innerHTML = '<option value="">Todos los cursos</option>' +
    cursos.map(c => `<option value="${c}">${c}</option>`).join('')
}

export function filtrarPorNivelTutores(nivel) {
  _filtroNivel = nivel
  _filtroCurso = ''
  actualizarSelectorCurso()
  aplicarFiltrosTutores()
}

export function filtrarPorCursoTutores(curso) {
  _filtroCurso = curso
  aplicarFiltrosTutores()
}

// ── Búsqueda libre (ignora los selectores, busca en todo el colegio) ──
export function filtrarTutores(query) {
  _textoBusqueda = (query ?? '').trim().toLowerCase()
  // Para carnets: sin espacios y sin la sigla del departamento (1236548 SC → 1236548)
  _qCarnet = _textoBusqueda.replace(/\s+/g, '').replace(/^([0-9]{5,10})-?(lp|sc|cb|or|pt|ch|tj|be|pd)$/, '$1')
  aplicarFiltrosTutores()
}

function aplicarFiltrosTutores() {
  if (_vista === 'tutor') return renderPorTutor()
  let filtrada = _listaCompleta

  if (_textoBusqueda) {
    filtrada = filtrada.filter(item =>
      item.estudiante.nombre.toLowerCase().includes(_textoBusqueda) ||
      item.estudiante.carnet?.toLowerCase().includes(_qCarnet) ||
      item.padres.some(p => p.nombre_completo?.toLowerCase().includes(_textoBusqueda) || (p.carnet && String(p.carnet).toLowerCase().includes(_qCarnet)))
    )
  } else {
    if (_filtroNivel) filtrada = filtrada.filter(i => i.curso?.nivel === _filtroNivel)
    if (_filtroCurso) filtrada = filtrada.filter(i => i.curso?.nombre_completo === _filtroCurso)
  }

  renderLista(filtrada)
}

// ── Cambiar orden ──
export function cambiarOrdenTutores(orden) {
  _ordenActual = orden
  aplicarFiltrosTutores()
}

// ── Puntitos de meses pagados (automático, no clickeable) ──
function renderPuntosMeses(item) {
  const nivel = item.curso?.nivel
  if (!nivel) return ''
  const meses = ConfigPagos.mesesActivos(nivel)
  if (!meses.length) return ''

  const puntos = meses.map(m => {
    // Un mes puede tener un pago rechazado y otro nuevo (119): manda el vigente
    const delMes = item.pagosAño.filter(p => p.mes === m)
    const pago = delMes.find(p => p.estado === 'aprobado')
              ?? delMes.find(p => p.estado === 'pendiente' || p.estado === 'en_revision')
              ?? delMes[0]
    const estado = pago?.estado
    const color = estado === 'aprobado' ? '#10b981'
                : (estado === 'pendiente' || estado === 'en_revision') ? '#f59e0b'
                : estado === 'rechazado' ? '#ef4444'
                : '#d1d5db'
    const texto = estado === 'aprobado' ? 'Pagado'
                : (estado === 'pendiente' || estado === 'en_revision') ? 'Pendiente de revisión'
                : estado === 'rechazado' ? 'Rechazado'
                : 'Sin pagar'
    const titulo = MESES_LABELS[m] + ': ' + texto
    return `<span title="${titulo}" style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${color};margin-right:3px;"></span>`
  }).join('')

  return `<div class="tutor-card-meses">${puntos}</div>`
}

// ── Render agrupado por Nivel > Curso ──
function renderLista(lista) {

  const cont = document.getElementById('tutores-container')
  if (!cont) return

  if (!lista.length) {
    cont.innerHTML = '<div class="empty-state"><p>No se encontraron estudiantes.</p></div>'
    return
  }

  const ordenada = [...lista].sort((a, b) => {
    if (_ordenActual === 'fecha') {
      return new Date(b.estudiante.created_at) - new Date(a.estudiante.created_at)
    }
    return a.estudiante.nombre.localeCompare(b.estudiante.nombre)
  })

  // Agrupar por nivel -> curso (guardando el curso para ordenarlo por grado y paralelo)
  const porNivel = new Map()
  ordenada.forEach(item => {
    const nivel = item.curso?.nivel ?? 'Sin nivel'
    const curso = item.curso?.nombre_completo ?? 'Sin curso'
    if (!porNivel.has(nivel)) porNivel.set(nivel, new Map())
    const porCurso = porNivel.get(nivel)
    if (!porCurso.has(curso)) porCurso.set(curso, { curso: item.curso, items: [] })
    porCurso.get(curso).items.push(item)
  })

  const hayFiltroActivo = !!(_textoBusqueda || _filtroCurso)
  // Con búsqueda o curso elegido se abre todo; con nivel elegido, solo ese nivel
  const nivelAbierto = hayFiltroActivo || !!_filtroNivel

  asegurarEstilosNivel()

  let html = ''
  for (const nivel of [...porNivel.keys()].sort(compararNiveles)) {
    const porCurso = porNivel.get(nivel)
    const cursos = [...porCurso.values()].sort((a, b) => compararCursos(a.curso, b.curso))
    const totalNivel = cursos.reduce((s, c) => s + c.items.length, 0)
    html += `<div class="tutores-nivel ${nivelAbierto ? '' : 'nivel-colapsado'}">
      <h3 class="tutores-nivel-titulo" onclick="this.parentElement.classList.toggle('nivel-colapsado')">
        <span>${escapeHtml(nivel)} <small class="tutores-nivel-cant">${totalNivel} estudiantes · ${cursos.length} cursos</small></span>
        <svg class="tutores-nivel-flecha" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
      </h3>
      <div class="tutores-nivel-cursos">`
    for (const { curso: cursoObj, items } of cursos) {
      const curso = cursoObj?.nombre_completo ?? 'Sin curso'
      const claseInicial = hayFiltroActivo ? '' : 'colapsado'
      html += `<div class="tutores-curso ${claseInicial}"><h4 onclick="this.parentElement.classList.toggle('colapsado')">${escapeHtml(curso)} (${items.length})</h4><div class="tutores-grid">`
      items.forEach(item => {
        const tienePadre = item.padres.length > 0
        html += `
          <div class="tutor-card">
            <div class="tutor-card-estudiante">
              <strong>${escapeHtml(item.estudiante.nombre)}</strong>
              <span class="tutor-card-carnet">Carnet: ${escapeHtml(item.estudiante.carnet ?? '—')}</span>
            </div>
            <div class="tutor-card-padre ${tienePadre ? '' : 'sin-vincular'}">
              ${tienePadre
                ? `${item.padres.length > 1 ? 'Tutores/Padres' : 'Tutor/Padre'}:` + item.padres.map(p =>
                    `<div style="margin-top:2px;"><strong>${escapeHtml(p.nombre_completo)}</strong><br><span class="tutor-card-email">Carnet: ${escapeHtml(p.carnet ?? 'sin registrar')}</span><br><span class="tutor-card-email">${escapeHtml(p.email)}</span></div>`
                  ).join('')
                : 'Sin tutor/padre vinculado'}
            </div>
            ${renderPuntosMeses(item)}
            ${puedeCobrar() ? `<button class="btn btn-secondary btn-sm"
              data-estudiante-id="${escapeHtml(item.estudiante.id)}"
              data-estudiante-nombre="${escapeHtml(item.estudiante.nombre)}"
              data-nivel="${escapeHtml(item.curso?.nivel ?? '')}"
              onclick="window.abrirModalPagoEfectivo(this.dataset.estudianteId, this.dataset.estudianteNombre, this.dataset.nivel)">
              Registrar pago
            </button>` : ''}
          </div>`
      })
      html += `</div></div>`
    }
    html += `</div></div>`
  }

  cont.innerHTML = html
}

// ── Selector de vista (Por estudiante / Por tutor) ──
function asegurarSelectorVista() {
  if (document.getElementById('tutores-vista')) return
  const cont = document.getElementById('tutores-container')
  const fila = cont?.parentElement?.querySelector('.filtros-row')
  if (!fila) return
  const div = document.createElement('div')
  div.id = 'tutores-vista'
  div.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;'
  div.innerHTML = `<button type="button" class="btn btn-sm btn-primary" data-vista="estudiante">Por estudiante</button>
    <button type="button" class="btn btn-sm btn-secondary" data-vista="tutor">Por tutor</button>`
  fila.before(div)
  const buscar0 = document.getElementById('tutores-buscar')
  if (buscar0) buscar0.placeholder = 'Buscar por estudiante o tutor/padre...'
  div.querySelectorAll('[data-vista]').forEach(b => b.onclick = () => {
    _vista = b.dataset.vista
    div.querySelectorAll('[data-vista]').forEach(x => x.className = 'btn btn-sm ' + (x === b ? 'btn-primary' : 'btn-secondary'))
    const buscar = document.getElementById('tutores-buscar')
    if (buscar) buscar.placeholder = _vista === 'tutor' ? 'Buscar por tutor, carnet del tutor o estudiante...' : 'Buscar por estudiante o tutor/padre...'
    aplicarFiltrosTutores()
  })
}

// ── Vista Por tutor: una fila por tutor con todos sus hijos ──
function renderPorTutor() {
  const cont = document.getElementById('tutores-container')
  if (!cont) return
  const q = _textoBusqueda
  let lista = _tutores
  if (q) {
    lista = lista.filter(t => String(t.nombre ?? '').toLowerCase().includes(q) || (t.carnet && String(t.carnet).toLowerCase().includes(_qCarnet)) ||
      t.hijos.some(h => String(h.nombre ?? '').toLowerCase().includes(q)))
  } else {
    if (_filtroNivel) lista = lista.filter(t => t.hijos.some(h => h.nivel === _filtroNivel))
    if (_filtroCurso) lista = lista.filter(t => t.hijos.some(h => h.curso === _filtroCurso))
  }
  lista = [...lista].sort((a, b) => String(a.nombre ?? '').localeCompare(String(b.nombre ?? ''), 'es'))

  const varios = _tutores.filter(t => new Set(t.hijos.map(h => h.curso_id)).size > 1).length
  const sinCarnet = _tutores.filter(t => !t.carnet).length
  const tarjeta = (titulo, valor) => `<div class="stat-card"><div class="stat-card-label">${titulo}</div><div class="stat-card-value" style="font-size:24px;">${valor}</div></div>`
  const resumen = `<div class="grid-3" style="margin-bottom:16px;">${tarjeta('Tutores con hijos vinculados', _tutores.length)}${tarjeta('Con hijos en varios cursos', varios)}${tarjeta('Sin carnet registrado', sinCarnet)}</div>`

  if (!lista.length) {
    cont.innerHTML = resumen + '<div class="empty-state"><p>No se encontraron tutores.</p></div>'
    return
  }
  const filas = lista.map(t => `<tr>
      <td><strong>${escapeHtml(t.nombre ?? '')}</strong><br><span style="font-size:0.8rem;color:var(--color-text-secondary);">${escapeHtml(t.email ?? '')}</span></td>
      <td>${t.carnet ? escapeHtml(t.carnet) : '<span style="color:#b45309;font-weight:600;">Sin registrar</span>'}</td>
      <td>${escapeHtml(t.telefono ?? '—')}</td>
      <td>${t.hijos.map(h => `<div style="padding:2px 0;"><strong>${escapeHtml(h.nombre ?? '')}</strong> · ${escapeHtml(h.curso ?? 'Sin curso')} <span style="color:var(--color-text-secondary);">(${escapeHtml(textoParentesco(h.parentesco))})</span></div>`).join('')}</td>
    </tr>`).join('')
  cont.innerHTML = resumen + `<div class="card" style="padding:0;"><div class="table-wrapper"><table>
    <thead><tr><th>Tutor</th><th>Carnet</th><th>Teléfono</th><th>Hijos vinculados (curso)</th></tr></thead>
    <tbody>${filas}</tbody></table></div></div>
    <p style="font-size:0.8rem;color:var(--color-text-3);margin-top:8px;">Mostrando ${lista.length} de ${_tutores.length} tutores. Si filtra por nivel o curso, aparece el tutor que tiene al menos un hijo ahí, con todos sus hijos.</p>`
}

// ── Orden de niveles y cursos ──
const ORDEN_NIVELES = ['Inicial', 'Primaria', 'Secundaria']

function compararNiveles(a, b) {
  const ia = ORDEN_NIVELES.indexOf(a), ib = ORDEN_NIVELES.indexOf(b)
  if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
  return a.localeCompare(b)
}

// Por grado (1°, 2°, ...) y luego paralelo (A, B, C)
function compararCursos(a, b) {
  const ga = Number(a?.grado), gb = Number(b?.grado)
  if (!Number.isNaN(ga) && !Number.isNaN(gb) && ga !== gb) return ga - gb
  const pa = String(a?.paralelo ?? ''), pb = String(b?.paralelo ?? '')
  if (pa !== pb) return pa.localeCompare(pb)
  return String(a?.nombre_completo ?? '').localeCompare(String(b?.nombre_completo ?? ''), 'es', { numeric: true })
}

// Estilos del nivel desplegable (una sola vez; no toca global.css)
function asegurarEstilosNivel() {
  if (document.getElementById('tutores-nivel-estilos')) return
  const st = document.createElement('style')
  st.id = 'tutores-nivel-estilos'
  st.textContent = `
    .tutores-nivel-titulo { display:flex; align-items:center; justify-content:space-between; cursor:pointer; user-select:none; }
    .tutores-nivel-cant { font-size:var(--font-size-xs); font-weight:500; color:var(--color-text-3); margin-left:8px; }
    .tutores-nivel-flecha { transition:transform 0.15s; color:var(--color-text-3); }
    .tutores-nivel.nivel-colapsado .tutores-nivel-flecha { transform:rotate(-90deg); }
    .tutores-nivel.nivel-colapsado .tutores-nivel-cursos { display:none; }
    #section-tutores .filtros-row { display:flex; gap:10px; flex-wrap:wrap; margin-bottom:18px; align-items:center; }
    #section-tutores .filtros-row select, #section-tutores .filtros-row input { width:auto; padding:8px 12px; border-radius:10px; border:1px solid var(--color-border); background:var(--color-surface); color:var(--color-text-primary); font-size:0.875rem; }
  `
  document.head.appendChild(st)
}

// ── Modal de pago en efectivo ──
let _pagoEfectivoActual = null

export async function abrirModalPagoEfectivo(estudianteId, estudianteNombre, nivel) {
  const año = new Date().getFullYear()
  await cargarConfigPagos(año)

  const [resumen] = await Promise.all([resumenPagosEstudiante(estudianteId, año)])
  const mesesOcupados = new Set([
    ...(resumen?.mesesPagados ?? []),
    ...(resumen?.mesesPendientes ?? [])
  ])

  const meses = ConfigPagos.mesesActivos(nivel).filter(m => !mesesOcupados.has(m))

  if (!meses.length) {
    toast('Este estudiante ya tiene todos los meses activos pagados o pendientes de revisión', 'warning')
    return
  }

  _pagoEfectivoActual = { estudianteId, estudianteNombre, nivel }

  // Varios meses a la vez: un solo registro y, si hay recibos, un solo recibo
  const lista = document.getElementById('pago-efectivo-meses')
  lista.innerHTML = meses.map((m, i) => `
    <label style="display:flex;align-items:center;gap:8px;padding:6px 0;cursor:pointer;">
      <input type="checkbox" name="pe-mes" value="${m}" ${i === 0 ? 'checked' : ''}>
      <span style="flex:1;">${ConfigPagos.labelMes(m)}</span><span>${formatBs(ConfigPagos.monto(nivel, m))}</span>
    </label>`).join('')
  const total = () => {
    const sel = [...lista.querySelectorAll('input[name="pe-mes"]:checked')].map(i => Number(i.value))
    document.getElementById('pago-efectivo-total').textContent =
      `${sel.length} ${sel.length === 1 ? 'mes' : 'meses'} · ${formatBs(sel.reduce((t, m) => t + ConfigPagos.monto(nivel, m), 0))}`
  }
  lista.querySelectorAll('input').forEach(i => i.onchange = total)
  total()

  document.getElementById('pago-efectivo-estudiante').textContent = estudianteNombre
  document.getElementById('pago-efectivo-nombre-pagador').value = ''
  document.getElementById('pago-efectivo-observacion').value = ''
  document.getElementById('modal-pago-efectivo').classList.remove('hidden')
}

export function cerrarModalPagoEfectivo() {
  document.getElementById('modal-pago-efectivo').classList.add('hidden')
  _pagoEfectivoActual = null
}

export async function confirmarPagoEfectivo() {
  if (!_pagoEfectivoActual) return

  if (window.APP_CONFIG?.plan !== 'avanzado') {
    toast('Registrar pagos en efectivo requiere el plan avanzado. Solicítalo al administrador.', 'warning')
    return
  }

  const mesesSel = [...document.querySelectorAll('#pago-efectivo-meses input[name="pe-mes"]:checked')].map(i => Number(i.value))
  const nombrePagador = document.getElementById('pago-efectivo-nombre-pagador').value.trim()
  const observacion = document.getElementById('pago-efectivo-observacion').value.trim()
  const { estudianteId, nivel } = _pagoEfectivoActual

  if (!mesesSel.length) {
    toast('Marca al menos un mes', 'error')
    return
  }
  if (!nombrePagador) {
    toast('Ingresa el nombre de quien realizó el pago', 'error')
    return
  }

  const año = new Date().getFullYear()
  const meses = mesesSel.map(mes => ({ mes, monto: ConfigPagos.monto(nivel, mes) }))

  mostrarLoader()
  try {
    const pagos = await registrarPagosEfectivo(estudianteId, año, meses, nombrePagador, observacion)
    toast(pagos.length === 1 ? 'Pago registrado correctamente' : `${pagos.length} meses registrados correctamente`, 'success')
    cerrarModalPagoEfectivo()
    await cargarListaTutores(_perfil)
    // Si el director activó los recibos, se ofrece UN recibo con todos los meses cobrados
    if (recibosEstanActivos() && pagos.length) {
      ocultarLoader()
      await ofrecerRecibo(pagos.map(p => p.id), { pagador: nombrePagador, metodo: 'efectivo' })
    }
  } catch (err) {
    console.error(err)
    if (err.code === '23505') {
      toast('Uno de los meses ya tiene un pago registrado para este estudiante. No se registró nada.', 'error')
    } else {
      toast('No se pudo registrar el pago', 'error')
    }
  } finally {
    ocultarLoader()
  }
}

// Exponer al scope global para los onclick del HTML
window.abrirModalPagoEfectivo = abrirModalPagoEfectivo
window.cerrarModalPagoEfectivo = cerrarModalPagoEfectivo
window.confirmarPagoEfectivo = confirmarPagoEfectivo
window.filtrarTutores = filtrarTutores
window.cambiarOrdenTutores = cambiarOrdenTutores
window.filtrarPorNivelTutores = filtrarPorNivelTutores
window.filtrarPorCursoTutores = filtrarPorCursoTutores