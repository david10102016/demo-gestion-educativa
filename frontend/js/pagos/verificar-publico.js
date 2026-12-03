// js/pagos/verificar-publico.js — página pública que abre el QR de un recibo (verificar.html?c=<código>) o de un
// comprobante de licencia (verificar.html?l=<código>). Sin sesión muestra solo datos mínimos; en un recibo, si quien
// la abre es director/secretaría del mismo colegio, además el detalle.
import { supabase } from '../config/supabase-config.js'
import { esCodigoRecibo } from './recibos-utils.js'
import { htmlVerificacion, htmlVerificacionLicencia } from './verificar-vista.js'

const cont = document.getElementById('resultado')
const params = new URLSearchParams(location.search)
const codigoLicencia = (params.get('l') || '').toLowerCase()
const codigo = (params.get('c') || '').toLowerCase()
const esLicencia = params.has('l')

if (esLicencia) {
  document.title = 'Verificar licencia — Gestión Educativa'
  const h1 = document.querySelector('h1'); if (h1) h1.textContent = 'Verificación de licencia'
  const pie = document.querySelector('.pie'); if (pie) pie.innerHTML = 'Comprobante de licencia emitido por el colegio.<br>Compare las fechas con el comprobante que tiene en la mano.'
}

async function verificar() {
  const cod = esLicencia ? codigoLicencia : codigo
  const pintar = esLicencia ? htmlVerificacionLicencia : htmlVerificacion
  if (!esCodigoRecibo(cod)) { cont.innerHTML = pintar({ encontrado: false }); return }
  try {
    const { data, error } = await supabase.rpc(esLicencia ? 'verificar_licencia' : 'verificar_recibo', { p_codigo: cod })
    if (error) throw error
    cont.innerHTML = pintar(data)
  } catch (e) {
    console.error(e)
    cont.innerHTML = '<p style="text-align:center;">No se pudo verificar en este momento. Revise su conexión e intente de nuevo.</p>'
  }
}
verificar()
