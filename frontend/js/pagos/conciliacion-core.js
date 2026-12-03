// js/pagos/conciliacion-core.js
// Núcleo PURO de la conciliación con el extracto del banco (sin DOM ni Supabase, se prueba fuera del navegador).
//   1. Lee las filas del Excel/CSV (ya convertidas a matriz por SheetJS) con un PERFIL de columnas.
//   2. Cruza los créditos del extracto con las transacciones que cargaron los padres.
// El perfil "estándar" cubre la forma típica de un extracto; cada banco se ajusta luego desde la pantalla
// (los nombres de columna se guardan en perfiles_extracto), sin tocar código.

// ───────────────────────── Perfil estándar ─────────────────────────
export const PERFIL_ESTANDAR = {
  nombre: 'Estándar',
  banco: '',
  mapeo: { fecha: 'Fecha', referencia: 'Referencia', descripcion: 'Descripción', credito: 'Crédito', debito: 'Débito', monto: '', saldo: 'Saldo' },
  separador_decimal: 'auto',      // auto | coma | punto
  formato_fecha: 'auto',          // auto | dmy | mdy | ymd
  tolerancia_dias: 5,
}

export const CAMPOS = [
  { id: 'fecha',       etiqueta: 'Fecha',                    requerido: true },
  { id: 'referencia',  etiqueta: 'Referencia / N.º transacción', requerido: false },
  { id: 'descripcion', etiqueta: 'Descripción / glosa',      requerido: false },
  { id: 'credito',     etiqueta: 'Crédito / abono',          requerido: false },
  { id: 'debito',      etiqueta: 'Débito / cargo',           requerido: false },
  { id: 'monto',       etiqueta: 'Monto (una sola columna con signo)', requerido: false },
  { id: 'saldo',       etiqueta: 'Saldo',                    requerido: false },
]

// Nombres con los que los bancos suelen titular cada columna (ya sin acentos ni mayúsculas)
const SINONIMOS = {
  fecha:       ['fecha', 'fecha operacion', 'fecha de operacion', 'fecha contable', 'fecha movimiento', 'fecha valor', 'fec'],
  referencia:  ['referencia', 'ref', 'nro referencia', 'numero de referencia', 'nro transaccion', 'numero de transaccion', 'transaccion',
                'nro documento', 'numero de documento', 'documento', 'nro comprobante', 'comprobante', 'nro operacion', 'operacion', 'nro movimiento', 'id transaccion'],
  descripcion: ['descripcion', 'glosa', 'detalle', 'concepto', 'observacion', 'movimiento', 'referencia glosa'],
  credito:     ['credito', 'abono', 'abonos', 'creditos', 'deposito', 'depositos', 'ingreso', 'ingresos', 'haber'],
  debito:      ['debito', 'cargo', 'cargos', 'debitos', 'retiro', 'retiros', 'egreso', 'debe'],
  monto:       ['monto', 'importe', 'valor'],
  saldo:       ['saldo', 'saldo contable', 'saldo final'],
}

export function normalizarTexto(s) {
  return String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

/** Normaliza una referencia bancaria: sin espacios/guiones, en mayúsculas y sin ceros a la izquierda */
export function normalizarReferencia(s) {
  return String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^0+(?=.)/, '')
}

// ───────────────────────── Lectura del archivo ─────────────────────────
/** Índice de la fila de encabezado (el extracto suele traer títulos del banco antes de la tabla) */
export function detectarEncabezado(filas, maxBuscar = 40) {
  let mejor = 0, puntos = -1
  for (let i = 0; i < Math.min(filas.length, maxBuscar); i++) {
    const celdas = (filas[i] ?? []).map(normalizarTexto).filter(Boolean)
    if (celdas.length < 2) continue
    let p = 0
    for (const lista of Object.values(SINONIMOS)) if (celdas.some(c => lista.includes(c))) p++
    if (p > puntos) { puntos = p; mejor = i }
  }
  return puntos >= 2 ? mejor : 0
}

/** Propone qué columna es cada dato según el título. Devuelve {campo: tituloDeColumna|''} */
export function sugerirMapeo(encabezados) {
  const norm = encabezados.map(normalizarTexto)
  const usado = new Set()
  const out = {}
  for (const campo of Object.keys(SINONIMOS)) {
    let idx = -1
    for (const sin of SINONIMOS[campo]) {            // se respeta el orden de los sinónimos (más específico primero)
      idx = norm.findIndex((n, i) => n === sin && !usado.has(i))
      if (idx >= 0) break
    }
    if (idx >= 0) usado.add(idx)
    out[campo] = idx >= 0 ? String(encabezados[idx]).trim() : ''
  }
  // Si hay crédito y débito separados no se usa "monto"
  if (out.credito || out.debito) out.monto = ''
  return out
}

/** Número de una celda: acepta 1234.5, "1.234,50", "1,234.50", "Bs 150", "(150,00)", "-150" */
export function parsearMonto(v, sep = 'auto') {
  if (v == null || v === '') return null
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  let s = String(v).trim().replace(/\s/g, '').replace(/bs\.?/gi, '').replace(/[a-z]+$/gi, '')
  if (!s) return null
  let neg = false
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1) }
  if (s.startsWith('-')) { neg = !neg; s = s.slice(1) }
  s = s.replace(/[^0-9.,]/g, '')
  if (!s) return null
  const iC = s.lastIndexOf(','), iP = s.lastIndexOf('.')
  let decimal = null
  if (sep === 'coma') decimal = ','
  else if (sep === 'punto') decimal = '.'
  else if (iC >= 0 && iP >= 0) decimal = iC > iP ? ',' : '.'                // el último separador es el decimal
  else if (iC >= 0 || iP >= 0) {
    const ch = iC >= 0 ? ',' : '.', partes = s.split(ch)
    const unico = partes.length === 2
    decimal = unico && !(partes[1].length === 3 && partes[0].length <= 3 && partes[0] !== '0') ? ch : null   // "1.234" = mil doscientos
  }
  let num
  if (decimal) {
    const miles = decimal === ',' ? /\./g : /,/g
    num = s.replace(miles, '').replace(decimal, '.')
  } else num = s.replace(/[.,]/g, '')
  const n = Number(num)
  if (!Number.isFinite(n)) return null
  return neg ? -n : n
}

/** Fecha de una celda (Date de SheetJS, serie de Excel o texto) -> Date a medianoche UTC, o null */
export function parsearFecha(v, formato = 'auto') {
  if (v == null || v === '') return null
  const mk = (a, m, d) => { const f = new Date(Date.UTC(a, m - 1, d)); return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d ? f : null }
  if (v instanceof Date) return isNaN(v) ? null : new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()))
  if (typeof v === 'number') {
    if (v < 20000 || v > 80000) return null
    const f = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000)
    return f
  }
  const s = String(v).trim()
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (m) return mk(+m[1], +m[2], +m[3])
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/)
  if (m) {
    let a = +m[3]; if (a < 100) a += 2000
    let p1 = +m[1], p2 = +m[2], d, mes
    if (formato === 'mdy') { mes = p1; d = p2 }
    else if (formato === 'dmy') { d = p1; mes = p2 }
    else { if (p1 > 12) { d = p1; mes = p2 } else if (p2 > 12) { mes = p1; d = p2 } else { d = p1; mes = p2 } }   // auto: día/mes (Bolivia)
    return mk(a, mes, d)
  }
  return null
}

const DIA = 86400000
const aTexto = (d) => d ? d.toISOString().slice(0, 10) : ''

/**
 * Convierte la matriz del archivo en créditos normalizados.
 * @returns {{creditos:Array, resumen:{n_filas:number,n_creditos:number,debitos:number,invalidas:number}, faltantes:string[]}}
 */
export function leerExtracto(filas, idxEncabezado, mapeo, opc = {}) {
  const enc = (filas[idxEncabezado] ?? []).map(c => String(c ?? '').trim())
  const col = (campo) => {
    const nombre = mapeo?.[campo]
    if (!nombre) return -1
    const n = normalizarTexto(nombre)
    return enc.findIndex(e => normalizarTexto(e) === n)
  }
  const ix = Object.fromEntries(['fecha', 'referencia', 'descripcion', 'credito', 'debito', 'monto', 'saldo'].map(c => [c, col(c)]))
  const faltantes = []
  if (ix.fecha < 0) faltantes.push('fecha')
  if (ix.credito < 0 && ix.monto < 0) faltantes.push('crédito o monto')

  const creditos = []
  let debitos = 0, invalidas = 0, nFilas = 0
  if (faltantes.length) return { creditos, resumen: { n_filas: 0, n_creditos: 0, debitos: 0, invalidas: 0 }, faltantes }

  for (let i = idxEncabezado + 1; i < filas.length; i++) {
    const f = filas[i] ?? []
    if (!f.some(c => c != null && String(c).trim() !== '')) continue        // fila vacía
    nFilas++
    const fecha = parsearFecha(f[ix.fecha], opc.formato_fecha)
    let monto = null
    if (ix.credito >= 0) {
      monto = parsearMonto(f[ix.credito], opc.separador_decimal)
      if (!(monto > 0) && ix.debito >= 0 && parsearMonto(f[ix.debito], opc.separador_decimal) > 0) { debitos++; continue }
    } else {
      const m = parsearMonto(f[ix.monto], opc.separador_decimal)
      if (m != null && m < 0) { debitos++; continue }
      monto = m
    }
    if (!fecha || !(monto > 0)) { if (fecha || monto != null) invalidas++; continue }   // totales, pies de página, etc.
    const referencia = ix.referencia >= 0 ? String(f[ix.referencia] ?? '').trim() : ''
    const descripcion = ix.descripcion >= 0 ? String(f[ix.descripcion] ?? '').trim() : ''
    creditos.push({ fila: i + 1, fecha, fechaTxt: aTexto(fecha), referencia, refNorm: normalizarReferencia(referencia),
      descripcion, descNorm: String(descripcion).toUpperCase().replace(/[^A-Z0-9]/g, ''), monto, usado: false })
  }
  return { creditos, resumen: { n_filas: nFilas, n_creditos: creditos.length, debitos, invalidas }, faltantes }
}

// ───────────────────────── Transacciones del sistema ─────────────────────────
/**
 * Agrupa las filas de pagos (una por mes) en transacciones: un envío del padre = mismo n.º de transacción
 * + mismo created_at (igual que la bandeja de la secretaría). Los pagos sin n.º de transacción forman grupos
 * de un solo pago y solo podrán cruzarse por monto y fecha.
 */
export function agruparTransacciones(pagos) {
  const mapa = new Map()
  for (const p of pagos) {
    const clave = p.numero_transaccion ? `${p.numero_transaccion}|${p.created_at}` : `id:${p.id}`
    if (!mapa.has(clave)) mapa.set(clave, {
      clave, ids: [], numero: p.numero_transaccion ?? '', refNorm: normalizarReferencia(p.numero_transaccion),
      total: 0, declarado: p.monto_declarado != null ? Number(p.monto_declarado) : null,
      fecha: new Date(p.created_at), estados: new Set(), estudiantes: new Set(), meses: [],
    })
    const g = mapa.get(clave)
    g.ids.push(p.id); g.total += Number(p.monto_bs) || 0; g.estados.add(p.estado)
    const nom = p.estudiantes?.usuarios?.nombre_completo; if (nom) g.estudiantes.add(nom)
    g.meses.push({ mes: p.mes, año: p['año'] })
  }
  const grupos = [...mapa.values()]
  grupos.forEach(g => { g.total = Math.round(g.total * 100) / 100; g.estados = [...g.estados]; g.estudiantes = [...g.estudiantes] })
  return grupos
}

// ───────────────────────── Cruce ─────────────────────────
/**
 * Estados por transacción:
 *   conciliado      referencia (o glosa) coincide Y el monto coincide  -> se puede marcar
 *   monto_distinto  la referencia existe pero el monto no coincide     -> revisar a mano
 *   probable        sin referencia, pero hay UN solo crédito con ese monto y fecha cercana -> la persona confirma
 *   no_aparece      nada en el extracto
 * Además: sinPago (créditos del extracto que ningún pago explica) y repetidos (misma referencia en 2+ transacciones).
 */
export function conciliar(creditos, grupos, { toleranciaDias = 5, epsilon = 0.005 } = {}) {
  const cred = creditos.map(c => ({ ...c, usado: false }))
  const eq = (a, b) => Math.abs(a - b) <= epsilon
  const montoOk = (g, c) => eq(c.monto, g.total) || (g.declarado != null && eq(c.monto, g.declarado))
  const res = new Map(grupos.map(g => [g.clave, { grupo: g, estado: 'no_aparece', credito: null, por: null, diferencia: null }]))

  // Referencias repetidas entre transacciones distintas
  const porRef = new Map()
  for (const g of grupos) if (g.refNorm) porRef.set(g.refNorm, [...(porRef.get(g.refNorm) ?? []), g])
  const repetidos = [...porRef.entries()].filter(([, v]) => v.length > 1).map(([ref, v]) => ({ ref, grupos: v }))
  const esRepetido = new Set(repetidos.flatMap(r => r.grupos.map(g => g.clave)))

  const fijar = (g, c, estado, por) => {
    c.usado = true
    Object.assign(res.get(g.clave), { estado, credito: c, por, diferencia: estado === 'monto_distinto' ? Math.round((c.monto - g.total) * 100) / 100 : 0 })
  }
  const elegir = (g, lista) => lista.find(c => montoOk(g, c)) ?? lista[0]

  // Pasada 1: referencia exacta
  for (const g of grupos) {
    if (!g.refNorm) continue
    const lista = cred.filter(c => !c.usado && c.refNorm && c.refNorm === g.refNorm)
    if (!lista.length) continue
    const c = elegir(g, lista)
    fijar(g, c, montoOk(g, c) ? 'conciliado' : 'monto_distinto', 'referencia')
  }
  // Pasada 2: la referencia aparece dentro de la glosa (solo referencias largas, para evitar coincidencias casuales)
  for (const g of grupos) {
    if (res.get(g.clave).credito || g.refNorm.length < 6) continue
    const lista = cred.filter(c => !c.usado && c.descNorm.includes(g.refNorm))
    if (!lista.length) continue
    const c = elegir(g, lista)
    fijar(g, c, montoOk(g, c) ? 'conciliado' : 'monto_distinto', 'glosa')
  }
  // Pasada 3: sin referencia utilizable -> monto exacto + fecha cercana, solo si es inequívoco
  const sinCruzar = grupos.filter(g => !res.get(g.clave).credito)
  const candidatos = (g) => cred.filter(c => !c.usado && montoOk(g, c) &&
    Math.abs(c.fecha.getTime() - Date.UTC(g.fecha.getUTCFullYear(), g.fecha.getUTCMonth(), g.fecha.getUTCDate())) <= toleranciaDias * DIA)
  for (const g of sinCruzar) {
    const cs = candidatos(g)
    if (cs.length !== 1) continue
    const rivales = sinCruzar.filter(o => o !== g && candidatos(o).includes(cs[0]))
    if (rivales.length) continue
    fijar(g, cs[0], 'probable', 'monto_fecha')
  }

  const lista = [...res.values()].map(r => ({ ...r, repetido: esRepetido.has(r.grupo.clave) }))
  const sinPago = cred.filter(c => !c.usado)
  const cuenta = (e) => lista.filter(r => r.estado === e).length
  const suma = (arr) => Math.round(arr.reduce((s, x) => s + x, 0) * 100) / 100
  return {
    resultados: lista, sinPago, repetidos,
    resumen: {
      n_conciliados: cuenta('conciliado'), n_monto_distinto: cuenta('monto_distinto'), n_probables: cuenta('probable'),
      n_no_aparece: cuenta('no_aparece'), n_sin_pago: sinPago.length, n_repetidos: repetidos.length,
      monto_creditos: suma(cred.map(c => c.monto)),
      monto_conciliado: suma(lista.filter(r => r.estado === 'conciliado').map(r => r.grupo.total)),
    },
  }
}
