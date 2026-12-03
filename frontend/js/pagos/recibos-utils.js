// js/pagos/recibos-utils.js
// Funciones PURAS del módulo de recibos (sin DOM ni Supabase): formato de montos, monto en letras,
// fechas en hora de Bolivia, enlace y lectura del QR de verificación.

export const MESES = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
export const MESES_CORTOS = ['', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
export const METODOS = { efectivo: 'Efectivo', transferencia: 'Transferencia', qr: 'QR' }
export const ZONA = 'America/La_Paz'

/** 1500 -> "1.500,00" (formato boliviano; no depende de la configuración regional del navegador) */
export function fmtBs(n) {
  const v = Math.round((Number(n) || 0) * 100) / 100
  const [ent, dec] = Math.abs(v).toFixed(2).split('.')
  return (v < 0 ? '-' : '') + ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + dec
}

const UNI = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ', 'ONCE', 'DOCE', 'TRECE',
  'CATORCE', 'QUINCE', 'DIECISEIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIUN', 'VEINTIDOS', 'VEINTITRES',
  'VEINTICUATRO', 'VEINTICINCO', 'VEINTISEIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE']
const DEC = { 3: 'TREINTA', 4: 'CUARENTA', 5: 'CINCUENTA', 6: 'SESENTA', 7: 'SETENTA', 8: 'OCHENTA', 9: 'NOVENTA' }
const CEN = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS']

function menorMil(n) {
  if (n === 100) return 'CIEN'
  const c = Math.floor(n / 100), r = n % 100
  const partes = []
  if (c) partes.push(CEN[c])
  if (r) partes.push(r < 30 ? UNI[r] : DEC[Math.floor(r / 10)] + (r % 10 ? ' Y ' + UNI[r % 10] : ''))
  return partes.join(' ')
}

/** 150 -> "CIENTO CINCUENTA 00/100 BOLIVIANOS" (hasta 999.999,99) */
export function montoEnLetras(monto) {
  const total = Math.round((Number(monto) || 0) * 100)
  const ent = Math.floor(total / 100), cent = String(total % 100).padStart(2, '0')
  if (ent > 999999) return `${fmtBs(monto)} BOLIVIANOS`
  let txt
  if (ent === 0) txt = 'CERO'
  else {
    const miles = Math.floor(ent / 1000), resto = ent % 1000
    const p = []
    if (miles) p.push(miles === 1 ? 'MIL' : menorMil(miles) + ' MIL')
    if (resto) p.push(menorMil(resto))
    txt = p.join(' ')
  }
  return `${txt} ${cent}/100 ${ent === 1 ? 'BOLIVIANO' : 'BOLIVIANOS'}`
}

const dos = (n) => String(n).padStart(2, '0')
function partesLaPaz(fecha) {
  const f = fecha instanceof Date ? fecha : new Date(fecha)
  if (isNaN(f)) return null
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(f).map(x => [x.type, x.value]))
  return p
}
/** "27/11/2026 09:41" en hora de Bolivia */
export function fechaHoraLaPaz(fecha) {
  const p = partesLaPaz(fecha); if (!p) return ''
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`
}
/** "27/11/2026" — recibe un Date/ISO con hora, o un texto "AAAA-MM-DD" (fecha sin hora, no se corre de día) */
export function fechaLaPaz(fecha) {
  if (typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) { const [a, m, d] = fecha.split('-'); return `${d}/${m}/${a}` }
  const p = partesLaPaz(fecha); if (!p) return ''
  return `${p.day}/${p.month}/${p.year}`
}

/** Quita espacios dobles y de los extremos: "ROJAS  VACA CAMILA " -> "ROJAS VACA CAMILA" */
export const normalizarNombre = (n) => String(n ?? '').trim().replace(/\s+/g, ' ')

const capital = (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
/**
 * El sistema guarda "APELLIDOS NOMBRES": "ROJAS  VACA CAMILA" -> "Rojas C."
 * (primera palabra + inicial de la última; igual que _nombre_corto en la base). No expone el nombre completo.
 */
export function nombreCorto(nombre) {
  const p = normalizarNombre(nombre).split(' ').filter(Boolean)
  if (!p.length) return ''
  return p.length === 1 ? capital(p[0]) : `${capital(p[0])} ${p[p.length - 1][0].toUpperCase()}.`
}

// ───────────────────────── Íconos SVG (sin emojis) ─────────────────────────
const TRAZOS = {
  imprimir:  '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  recibo:    '<path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 1 .7V2l-1 .7-3-2-3 2-3-2-3 2-3-2z"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="16" y2="12"/>',
  camara:    '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  descargar: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  alerta:    '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  ok:        '<circle cx="12" cy="12" r="10"/><polyline points="8 12.5 11 15.5 16 9"/>',
  no:        '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
  pregunta:  '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  menos:     '<circle cx="12" cy="12" r="10"/><line x1="8" y1="12" x2="16" y2="12"/>',
  reloj:     '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  billete:   '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  info:      '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
}
/** Ícono SVG en línea. color: un color CSS o 'currentColor' */
export function ico(nombre, tam = 16, color = 'currentColor') {
  return `<svg viewBox="0 0 24 24" width="${tam}" height="${tam}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;flex-shrink:0;">${TRAZOS[nombre] ?? ''}</svg>`
}

/** Párrafo de ayuda "qué hace esta sección" con el mismo estilo en todas las pantallas */
export function ayuda(texto) {
  return `<div class="text-sm" style="display:flex;gap:10px;align-items:flex-start;background:var(--color-bg);border-radius:10px;padding:10px 12px;margin-bottom:14px;color:var(--color-text-secondary);">${ico('info', 18)}<div>${texto}</div></div>`
}

export const esCodigoRecibo = (s) => /^[0-9a-f]{32}$/.test(String(s ?? ''))

/** Dirección que lleva el QR del recibo */
export function urlVerificacion(origen, codigo) {
  return `${String(origen).replace(/\/+$/, '')}/verificar.html?c=${codigo}`
}

/**
 * Lee lo que devolvió el lector de QR. NO abre ninguna dirección: solo extrae el código de 32 caracteres.
 * Si el QR apunta a otro sitio, lo rechaza (protección contra recibos falsos con QR hacia otra página).
 * @returns {{ok:boolean, codigo?:string, motivo?:string}}
 */
export function extraerCodigoRecibo(texto, hostActual) {
  const t = String(texto ?? '').trim()
  if (esCodigoRecibo(t.toLowerCase()) && !/[/:?]/.test(t)) return { ok: true, codigo: t.toLowerCase() }
  let u
  try { u = new URL(t) } catch { return { ok: false, motivo: 'El QR no es de un recibo de este sistema' } }
  if (hostActual && u.host !== hostActual) return { ok: false, motivo: 'Este QR no pertenece a este colegio' }
  const c = (u.searchParams.get('c') || '').toLowerCase()
  if (!/\/verificar\.html$/.test(u.pathname) || !esCodigoRecibo(c)) return { ok: false, motivo: 'El QR no es de un recibo de este sistema' }
  return { ok: true, codigo: c }
}
