// js/licencias/captura-carnet.js
// Foto del carnet del tutor, encuadrada en un recuadro horizontal del tamaño de un carnet.
//   · Tomar foto: cámara trasera dentro de la aplicación, con el recuadro dibujado encima.
//     Al capturar se recorta solo lo que quedó dentro del recuadro.
//   · Elegir de la galería: la foto elegida se muestra detrás del mismo recuadro; el usuario la mueve,
//     la acerca o la gira hasta encuadrar el carnet, y se recorta igual.
// En los dos casos el resultado es una imagen horizontal y liviana (JPEG), lista para subir.
//
//   campoCarnet(id, etiqueta)  → HTML del campo (vista previa + 2 botones)
//   enlazarCarnet(modal, id)   → engancha el campo; devuelve una función que entrega el Blob recortado o null
import { toast } from '../utils/ui.js'

// Proporción del carnet boliviano (tarjeta ID-1: 85,6 × 54 mm)
const RATIO = 85.6 / 54
const SALIDA_ANCHO = 1280                       // px de la imagen final
const SALIDA_ALTO = Math.round(SALIDA_ANCHO / RATIO)

const svg = (d, t = 18) => `<svg viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;">${d}</svg>`
const ICO_CAMARA = svg('<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>')
const ICO_GALERIA = svg('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>')
const ICO_GIRAR = svg('<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>')
const ICO_OK = svg('<polyline points="20 6 9 17 4 12"/>', 14)

/** HTML del campo: vista previa horizontal y los dos botones */
export function campoCarnet(id, etiqueta) {
  return `
    <div class="form-group" data-carnet="${id}">
      <label style="font-weight:600;">${etiqueta}</label>
      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
        <div style="width:128px;aspect-ratio:${RATIO};border:2px dashed var(--color-border);border-radius:10px;overflow:hidden;display:flex;align-items:center;justify-content:center;background:var(--color-surface-2);flex-shrink:0;">
          <img id="${id}-prev" alt="" style="width:100%;height:100%;object-fit:cover;display:none;">
          <span id="${id}-vacio" style="font-size:0.7rem;color:var(--color-text-3);text-align:center;padding:4px;">Sin foto</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;flex:1;min-width:150px;">
          <button type="button" class="btn btn-primary btn-sm" data-camara style="display:inline-flex;align-items:center;gap:6px;justify-content:center;">${ICO_CAMARA} Tomar foto</button>
          <button type="button" class="btn btn-secondary btn-sm" data-galeria style="display:inline-flex;align-items:center;gap:6px;justify-content:center;">${ICO_GALERIA} Elegir de la galería</button>
          <span id="${id}-estado" style="font-size:0.75rem;color:var(--color-text-secondary);"></span>
        </div>
      </div>
      <input type="file" id="${id}" accept="image/*" style="display:none;">
    </div>`
}

/** Engancha el campo. Devuelve () => Blob | null (la foto ya recortada al recuadro) */
export function enlazarCarnet(modal, id) {
  const caja = modal.querySelector(`[data-carnet="${id}"]`)
  const input = caja.querySelector('#' + id)
  let resultado = null

  const listo = (blob) => {
    resultado = blob
    const prev = caja.querySelector('#' + id + '-prev')
    prev.src = URL.createObjectURL(blob); prev.style.display = 'block'
    caja.querySelector('#' + id + '-vacio').style.display = 'none'
    caja.querySelector('#' + id + '-estado').innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;color:#047857;">${ICO_OK} Foto lista</span> · puede volver a tomarla`
  }

  caja.querySelector('[data-camara]').addEventListener('click', async () => {
    const blob = await capturarConCamara()
    if (blob) listo(blob)
  })
  caja.querySelector('[data-galeria]').addEventListener('click', () => { input.value = ''; input.click() })
  input.addEventListener('change', async () => {
    const f = input.files?.[0]
    if (!f) return
    if (!/^image\//.test(f.type)) { toast('Elija una foto (imagen)', 'warning'); return }
    const blob = await encuadrarImagen(f)
    if (blob) listo(blob)
  })
  return () => resultado
}

// ───────────────────── Pantalla común con el recuadro ─────────────────────
function pantalla(contenidoFondo, pie) {
  const ov = document.createElement('div')
  ov.style.cssText = 'position:fixed;inset:0;z-index:10000;background:#000;display:flex;flex-direction:column;'
  ov.innerHTML = `
    <div data-zona style="position:relative;flex:1;overflow:hidden;touch-action:none;">
      ${contenidoFondo}
      <div data-marco style="position:absolute;left:50%;top:50%;width:88%;max-width:640px;aspect-ratio:${RATIO};transform:translate(-50%,-50%);
           border:3px solid #fff;border-radius:14px;box-shadow:0 0 0 9999px rgba(0,0,0,.55);pointer-events:none;"></div>
      <div style="position:absolute;left:0;right:0;top:14px;text-align:center;color:#fff;font-size:0.95rem;font-weight:600;padding:0 16px;text-shadow:0 1px 3px #000;pointer-events:none;" data-guia></div>
    </div>
    <div style="display:flex;gap:10px;justify-content:center;align-items:center;padding:14px;background:#111;flex-wrap:wrap;">${pie}</div>`
  document.body.appendChild(ov)
  return ov
}

/** Rectángulo del marco en coordenadas de la zona */
function rectMarco(ov) {
  const z = ov.querySelector('[data-zona]').getBoundingClientRect()
  const m = ov.querySelector('[data-marco]').getBoundingClientRect()
  return { x: m.left - z.left, y: m.top - z.top, w: m.width, h: m.height, zw: z.width, zh: z.height }
}

const aBlob = (canvas) => new Promise(ok => canvas.toBlob(ok, 'image/jpeg', 0.85))

// ───────────────────── Cámara ─────────────────────
async function capturarConCamara() {
  if (!navigator.mediaDevices?.getUserMedia) {
    toast('Este dispositivo no permite usar la cámara aquí. Use "Elegir de la galería".', 'warning')
    return null
  }
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
  } catch {
    toast('No se pudo abrir la cámara (permiso denegado o sin cámara). Use "Elegir de la galería".', 'warning')
    return null
  }
  return await new Promise((resolve) => {
    const ov = pantalla(
      '<video data-video autoplay playsinline muted style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;"></video>',
      `<button type="button" class="btn btn-secondary" data-cancelar>Cancelar</button>
       <button type="button" class="btn btn-primary" data-capturar style="display:inline-flex;align-items:center;gap:6px;">${ICO_CAMARA} Capturar</button>`)
    ov.querySelector('[data-guia]').textContent = 'Ubique su carnet dentro del recuadro, con buena luz y sin reflejos'
    const video = ov.querySelector('[data-video]')
    video.srcObject = stream
    const cerrar = (valor) => { stream.getTracks().forEach(t => t.stop()); ov.remove(); resolve(valor) }
    ov.querySelector('[data-cancelar]').onclick = () => cerrar(null)
    ov.querySelector('[data-capturar]').onclick = async () => {
      const vw = video.videoWidth, vh = video.videoHeight
      if (!vw || !vh) return toast('La cámara aún no está lista', 'warning')
      // El video se muestra con object-fit:cover: se traduce el marco de pantalla a píxeles del video
      const r = rectMarco(ov)
      const escala = Math.max(r.zw / vw, r.zh / vh)
      const offX = (r.zw - vw * escala) / 2, offY = (r.zh - vh * escala) / 2
      const sx = (r.x - offX) / escala, sy = (r.y - offY) / escala, sw = r.w / escala, sh = r.h / escala
      const c = document.createElement('canvas'); c.width = SALIDA_ANCHO; c.height = SALIDA_ALTO
      c.getContext('2d').drawImage(video, sx, sy, sw, sh, 0, 0, SALIDA_ANCHO, SALIDA_ALTO)
      cerrar(await aBlob(c))
    }
  })
}

// ───────────────────── Galería: mover, acercar y girar dentro del recuadro ─────────────────────
async function encuadrarImagen(file) {
  const url = URL.createObjectURL(file)
  let img
  try {
    img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = url })
  } catch { URL.revokeObjectURL(url); toast('No se pudo leer la imagen', 'error'); return null }

  return await new Promise((resolve) => {
    const ov = pantalla(
      '<canvas data-lienzo style="position:absolute;inset:0;width:100%;height:100%;"></canvas>',
      `<button type="button" class="btn btn-secondary" data-girar style="display:inline-flex;align-items:center;gap:6px;">${ICO_GIRAR} Girar</button>
       <input type="range" data-zoom min="1" max="4" step="0.01" value="1" style="width:140px;" aria-label="Acercar">
       <button type="button" class="btn btn-secondary" data-cancelar>Cancelar</button>
       <button type="button" class="btn btn-primary" data-usar>Usar esta foto</button>`)
    ov.querySelector('[data-guia]').textContent = 'Mueva y acerque la foto hasta que el carnet llene el recuadro'
    const zona = ov.querySelector('[data-zona]'), lienzo = ov.querySelector('[data-lienzo]')
    const dpr = window.devicePixelRatio || 1
    let giro = 0, zoom = 1, px = 0, py = 0              // giro en múltiplos de 90°, desplazamiento en px de pantalla

    const tam = () => (giro % 2 === 0 ? { w: img.naturalWidth, h: img.naturalHeight } : { w: img.naturalHeight, h: img.naturalWidth })
    // Escala base: la foto cubre el recuadro completo con zoom 1
    const base = () => { const r = rectMarco(ov), t = tam(); return Math.max(r.w / t.w, r.h / t.h) }

    function limitar() {                                // que la foto nunca deje huecos dentro del recuadro
      const r = rectMarco(ov), t = tam(), k = base() * zoom
      const mx = Math.max(0, (t.w * k - r.w) / 2), my = Math.max(0, (t.h * k - r.h) / 2)
      px = Math.min(mx, Math.max(-mx, px)); py = Math.min(my, Math.max(-my, py))
    }
    function dibujar(ctx, ancho, alto, cx, cy, k) {      // dibuja la foto centrada en (cx, cy) con escala k
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(giro * Math.PI / 2); ctx.scale(k, k)
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2); ctx.restore()
    }
    function pintar() {
      const r = rectMarco(ov)
      lienzo.width = r.zw * dpr; lienzo.height = r.zh * dpr
      const ctx = lienzo.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, r.zw, r.zh)
      dibujar(ctx, r.zw, r.zh, r.x + r.w / 2 + px, r.y + r.h / 2 + py, base() * zoom)
    }

    // Arrastrar con dedo o mouse; acercar con dos dedos o con la barra
    const punteros = new Map(); let distInicial = 0, zoomInicial = 1
    zona.addEventListener('pointerdown', e => { zona.setPointerCapture(e.pointerId); punteros.set(e.pointerId, { x: e.clientX, y: e.clientY }) })
    zona.addEventListener('pointermove', e => {
      if (!punteros.has(e.pointerId)) return
      const ant = punteros.get(e.pointerId); punteros.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (punteros.size === 1) { px += e.clientX - ant.x; py += e.clientY - ant.y }
      else if (punteros.size === 2) {
        const [a, b] = [...punteros.values()], d = Math.hypot(a.x - b.x, a.y - b.y)
        if (!distInicial) { distInicial = d; zoomInicial = zoom }
        zoom = Math.min(4, Math.max(1, zoomInicial * d / distInicial)); ov.querySelector('[data-zoom]').value = zoom
      }
      limitar(); pintar()
    })
    const soltar = e => { punteros.delete(e.pointerId); if (punteros.size < 2) distInicial = 0 }
    zona.addEventListener('pointerup', soltar); zona.addEventListener('pointercancel', soltar)
    ov.querySelector('[data-zoom]').addEventListener('input', e => { zoom = Number(e.target.value); limitar(); pintar() })
    ov.querySelector('[data-girar]').onclick = () => { giro = (giro + 1) % 4; px = py = 0; limitar(); pintar() }
    const alRedimensionar = () => { limitar(); pintar() }
    window.addEventListener('resize', alRedimensionar)

    const cerrar = (valor) => { window.removeEventListener('resize', alRedimensionar); URL.revokeObjectURL(url); ov.remove(); resolve(valor) }
    ov.querySelector('[data-cancelar]').onclick = () => cerrar(null)
    ov.querySelector('[data-usar]').onclick = async () => {
      // Se vuelve a dibujar en alta resolución solo lo que está dentro del recuadro
      const r = rectMarco(ov), f = SALIDA_ANCHO / r.w
      const c = document.createElement('canvas'); c.width = SALIDA_ANCHO; c.height = SALIDA_ALTO
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height)
      dibujar(ctx, c.width, c.height, (r.w / 2 + px) * f, (r.h / 2 + py) * f, base() * zoom * f)
      cerrar(await aBlob(c))
    }
    requestAnimationFrame(pintar)
  })
}
