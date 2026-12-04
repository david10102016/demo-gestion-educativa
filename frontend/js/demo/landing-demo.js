// js/demo/landing-demo.js
// Página principal del despliegue demo (raíz, sin enlace de colegio).
// Gancho comercial: presenta la plataforma y lleva a pedir la demo por WhatsApp.
// Estilos en /landing/landing.css e imágenes en /landing/ (carpeta public/landing).
// Datos de estudiantes y notas: todos ficticios.

import { enlaceWhatsapp } from './demo-config.js'

const CRED = `<div class="cred"><div class="cred-cab"><b>UNIDAD EDUCATIVA TÉCNICO<br>HUMANÍSTICA JUANA AZURDUY DE PADILLA</b><small>Gestión 2026</small></div>
<div class="cred-cuerpo"><img src="/landing/escudo.png" alt="Escudo de la unidad educativa"><div class="cred-dat">ROJAS VACA<br>CAMILA<span>5° SECUNDARIA A</span></div><div class="cred-qr"><svg xmlns="http://www.w3.org/2000/svg" width="33" height="33" viewBox="0 0 33 33" shape-rendering="crispEdges"><path class="qrline" stroke="#0f172a" d="M0 0.5h7m5 0h1m1 0h2m3 0h1m2 0h2m2 0h7m-33 1h1m5 0h1m1 0h2m2 0h2m1 0h3m1 0h3m1 0h2m1 0h1m5 0h1m-33 1h1m1 0h3m1 0h1m8 0h1m4 0h1m1 0h1m1 0h1m1 0h1m1 0h3m1 0h1m-33 1h1m1 0h3m1 0h1m3 0h4m3 0h1m1 0h1m4 0h1m1 0h1m1 0h3m1 0h1m-33 1h1m1 0h3m1 0h1m1 0h1m1 0h1m1 0h1m8 0h1m1 0h2m1 0h1m1 0h3m1 0h1m-33 1h1m5 0h1m2 0h3m5 0h2m3 0h3m1 0h1m5 0h1m-33 1h7m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h7m-24 1h1m2 0h3m1 0h2m2 0h5m-25 1h1m1 0h1m1 0h1m1 0h1m2 0h2m2 0h5m1 0h3m1 0h2m3 0h1m2 0h1m-31 1h2m1 0h1m2 0h1m4 0h1m7 0h2m2 0h4m-28 1h1m3 0h1m1 0h2m1 0h1m1 0h1m1 0h1m3 0h1m4 0h1m1 0h4m2 0h3m-33 1h1m4 0h1m2 0h1m2 0h1m4 0h1m4 0h1m1 0h4m1 0h1m-28 1h1m1 0h1m1 0h2m2 0h2m4 0h1m5 0h2m1 0h1m1 0h2m1 0h1m2 0h1m-31 1h2m1 0h1m2 0h2m2 0h1m2 0h1m3 0h1m2 0h1m2 0h3m1 0h1m2 0h1m-33 1h1m1 0h1m2 0h2m2 0h2m1 0h3m3 0h1m2 0h1m3 0h1m4 0h3m-33 1h5m2 0h4m2 0h3m1 0h3m1 0h1m4 0h2m1 0h1m1 0h1m-29 1h1m2 0h1m1 0h3m2 0h1m2 0h2m2 0h3m2 0h2m-27 1h2m2 0h2m4 0h1m1 0h2m2 0h3m1 0h2m2 0h4m3 0h1m-32 1h1m4 0h2m1 0h2m1 0h3m2 0h1m1 0h1m3 0h1m2 0h1m4 0h3m-33 1h2m2 0h2m1 0h2m1 0h1m1 0h1m4 0h5m5 0h2m2 0h2m-33 1h1m2 0h4m1 0h1m2 0h1m4 0h1m1 0h1m1 0h3m1 0h4m1 0h1m-29 1h2m1 0h1m3 0h2m2 0h9m1 0h3m2 0h1m2 0h3m-33 1h1m1 0h5m2 0h2m3 0h4m1 0h2m3 0h3m1 0h5m-32 1h3m1 0h1m1 0h2m1 0h4m2 0h2m2 0h3m1 0h1m1 0h2m1 0h1m1 0h1m-32 1h1m1 0h2m2 0h5m2 0h1m1 0h3m1 0h1m1 0h1m2 0h6m2 0h1m-25 1h1m2 0h1m1 0h2m1 0h1m3 0h2m2 0h1m3 0h2m1 0h1m-32 1h7m2 0h2m5 0h2m2 0h1m1 0h3m1 0h1m1 0h1m1 0h3m-33 1h1m5 0h1m7 0h1m1 0h1m2 0h4m1 0h1m3 0h1m3 0h1m-33 1h1m1 0h3m1 0h1m1 0h1m1 0h1m2 0h1m1 0h1m4 0h1m1 0h1m1 0h6m1 0h1m-32 1h1m1 0h3m1 0h1m2 0h1m1 0h2m1 0h2m1 0h1m1 0h1m1 0h1m6 0h2m2 0h1m-33 1h1m1 0h3m1 0h1m1 0h2m1 0h1m1 0h1m4 0h1m1 0h1m2 0h2m3 0h1m3 0h1m-33 1h1m5 0h1m4 0h1m1 0h1m1 0h1m1 0h3m1 0h2m2 0h1m2 0h2m1 0h1m-32 1h7m1 0h1m3 0h1m3 0h3m1 0h2m1 0h2m3 0h2m1 0h2"/></svg>
</div></div>
<div class="cred-mail"><svg width="16" height="16" viewBox="0 0 24 24" fill="var(--cc)" aria-hidden="true"><circle cx="12" cy="8" r="4.5"/><path d="M3 21c0-5 4-8 9-8s9 3 9 8z"/></svg>rvc@educativa.com</div>
<div class="cred-pie">CREDENCIAL ESCOLAR</div></div>`

export function pintarLanding() {
  document.getElementById('pantalla-selector')?.classList.remove('active')
  document.getElementById('pantalla-login')?.classList.remove('active')
  document.title = 'Gestión Educativa · Familia y colegio, conectados'

  if (!document.getElementById('ld-css')) {
    const link = document.createElement('link')
    link.id = 'ld-css'
    link.rel = 'stylesheet'
    link.href = '/landing/landing.css'
    document.head.appendChild(link)
  }

  const wa = enlaceWhatsapp('Hola, quiero una demo de Gestión Educativa para mi colegio.') ?? '#'
  const raiz = document.createElement('div')
  raiz.className = 'ld'
  raiz.innerHTML = `

<header class="top"><div class="top-in">
  <a class="marca" href="#inicio"><i><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 2 9 2 12 0v-5M22 10v6"/></svg></i>Gestión Educativa</a>
  <nav class="menu"><a href="#como">Cómo funciona</a><a href="#modulos">Para quién</a><a href="#planes">Planes</a><a href="#prueba">Prueba gratis</a></nav>
  <a class="btn" href="${wa}" target="_blank" rel="noopener"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg><span>Pide tu demo</span></a>
</div></header>

<main id="inicio">

<section class="hero">
  <div>
    <span class="etq">Plataforma para unidades educativas de Bolivia</span>
    <h1>Familia y colegio, <em>conectados</em></h1>
    <p class="sub">Cuando la familia y el colegio caminan juntos, ningún estudiante se queda atrás.</p>
    <div class="modulos">
      <div class="mod"><b style="background:#1d4ed8"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 2 9 2 12 0v-5M22 10v6"/></svg></b>Gestión académica</div>
      <div class="mod"><b style="background:#7c3aed"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg></b>Tareas y calificaciones</div>
      <div class="mod"><b style="background:#0891b2"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l15-6v14L3 13z"/><path d="M7 13v5h3"/></svg></b>Comunicación integrada</div>
      <div class="mod"><b style="background:#16a34a"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/></svg></b>Pagos y finanzas</div>
      <div class="mod"><b style="background:#ea580c"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg></b>Reportes</div>
      <div class="mod"><b style="background:#c9a84c"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/></svg></b>Certificados de excelencia</div>
    </div>
    <div class="acciones">
      <a class="btn" href="${wa}" target="_blank" rel="noopener"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg>Pide tu demo gratis</a>
      <a class="btn sec2" href="#como">Mira cómo funciona</a>
    </div>
    <div class="nota"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>Funciona en el celular, también con mala señal</div>
  </div>
  <div class="foto">
    <img src="/landing/aula.jpg" alt="Profesor dando clase de matemática a estudiantes de secundaria en un colegio boliviano">
    <div class="flot f1"><div class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></div><div class="tx"><div class="et">Asistencia · 5.° A</div><div class="dt">28/30<small>presentes</small></div></div></div>
    <div class="flot f2"><div class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3M21 14v7h-4"/></svg></div><div class="tx"><div class="et">Entrada <span class="ahora">AHORA</span></div><div class="dt">07:25<small>a tiempo</small></div><div class="sb">Rojas Vaca Camila</div></div></div>
    <div class="flot f3"><div class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg></div><div class="tx"><div class="et">Comunicado</div><div class="dt">24<small>familias lo leyeron</small></div></div></div>
    <div class="flot f4"><div class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3L2 20h20z"/><path d="M12 10v4M12 17h.01"/></svg></div><div class="tx"><div class="et"><span class="late"></span>Alerta temprana</div><div class="dt">2<small>en riesgo</small></div><div class="sb">con el trimestre abierto</div></div></div>
  </div>
</section>

<section class="confianza"><div class="conf-in">
  <div class="conf"><i style="background:rgba(34,197,94,.15);color:#4ade80"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/></svg></i><div><b>Atención directa</b>Con quien desarrolla el sistema y su equipo, no con un call center.</div></div>
  <div class="conf"><i style="background:rgba(250,204,21,.15);color:#facc15"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4M5 4h13l-2 4 2 4H5"/></svg></i><div><b>Hecho para Bolivia</b>Las 4 dimensiones del modelo educativo:<div class="chips"><span>Ser</span><span>Saber</span><span>Hacer</span><span>Autoevaluación</span></div><div style="margin-top:6px;font-size:.8rem">Y el Bachillerato Técnico Humanístico.</div></div></div>
  <div class="conf"><i style="background:rgba(96,165,250,.15);color:#93c5fd"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg></i><div><b>Seguro y auditado</b>Cada colegio ve solo sus datos, con pruebas de seguridad por rol.</div></div>
  <div class="conf"><i style="background:rgba(248,113,113,.15);color:#fca5a5"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18M5 21V10l7-5 7 5v11M10 21v-5h4v5"/></svg></i><div><b>Ya en uso</b>En colegios fiscales y privados de Santa Cruz, con más de 3.000 estudiantes.</div></div>
</div></section>

<section class="sec" id="como"><div class="cont colores" style="--cc:#3a9d23;" id="zona-color">
  <div class="rev">
    <span class="etq">Identidad propia</span>
    <h2>Tu colegio, con tu logo y <em>tus colores</em></h2>
    <p class="lead">Cada unidad educativa entra con su nombre, su escudo y sus colores: en los paneles, en las libretas y en la credencial de cada estudiante.</p>
    <div class="muestras" id="muestras">
      <button class="muestra act" style="background:#3a9d23" data-c="#3a9d23" aria-label="Verde"></button>
      <button class="muestra" style="background:#1d4ed8" data-c="#1d4ed8" aria-label="Azul"></button>
      <button class="muestra" style="background:#9f1239" data-c="#9f1239" aria-label="Guindo"></button>
      <button class="muestra" style="background:#0891b2" data-c="#0891b2" aria-label="Celeste"></button>
      <button class="muestra" style="background:#6d28d9" data-c="#6d28d9" aria-label="Morado"></button>
      <button class="muestra" style="background:#c2410c" data-c="#c2410c" aria-label="Naranja"></button>
    </div>
    <div class="pista">Toca un color y mira cómo cambia.</div>
  </div>
  <div class="escena rev">
    <div class="cel"><i class="bt v1"></i><i class="bt v2"></i><i class="bt pw"></i><div class="cel-pant">
      <div class="cel-est"><span>07:26</span><span><svg width="14" height="11" viewBox="0 0 14 11" fill="#fff"><rect x="0" y="8" width="2.5" height="3" rx=".5"/><rect x="3.8" y="5.5" width="2.5" height="5.5" rx=".5"/><rect x="7.6" y="3" width="2.5" height="8" rx=".5"/><rect x="11.4" y="0" width="2.5" height="11" rx=".5" opacity=".45"/></svg><svg width="20" height="10" viewBox="0 0 20 10"><rect x=".5" y=".5" width="16" height="9" rx="2" fill="none" stroke="#fff"/><rect x="2" y="2" width="11" height="6" rx="1" fill="#fff"/><rect x="17.5" y="3" width="1.8" height="4" rx=".8" fill="#fff"/></svg></span></div>
      <div class="cel-cab"><img src="/landing/escudo.png" alt=""><div><small>Panel del padre de familia</small><b>U.E. Juana Azurduy de Padilla</b></div></div>
      <div class="cel-scroll"><div class="cel-cuerpo">
        <div class="cc ingreso"><i><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></i><div><div class="gr">Camila ingresó 07:25</div>A tiempo · hoy, lunes</div></div>
        <div class="cc"><h5>Notas · 3.er trimestre <span class="pill p-az">En curso</span></h5>
          <div class="nota-fila"><b>Matemática</b><span class="num">78</span></div>
          <div class="dims"><span>Ser<b>9</b></span><span>Saber<b>27</b></span><span>Hacer<b>33</b></span><span>Autoev.<b>9</b></span></div>
          <div class="nota-fila" style="margin-top:6px"><b>Lenguaje</b><span class="num">84</span></div>
          <div class="dims"><span>Ser<b>9</b></span><span>Saber<b>31</b></span><span>Hacer<b>35</b></span><span>Autoev.<b>9</b></span></div>
        </div>
        <div class="cc"><h5>Asistencia del mes</h5><div class="tres"><div><b>18</b>Presente</div><div><b>1</b>Licencia</div><div><b>0</b>Faltas</div></div></div>
        <div class="cc"><h5>Licencias <span class="pill p-ok">Aprobada</span></h5><div class="gr" style="font-size:.7rem">Cita médica · jueves 12</div>Certificado adjunto · aprobó Dirección</div>
        <div class="cc"><h5>Comunicados <span class="check2">✓✓</span></h5><div class="gr" style="font-size:.7rem">Reunión de padres</div>Viernes 18:00 · leído</div>
        <div class="cc"><h5>Mensualidades 2026 <span class="pill p-ok">Al día</span></h5>9 de 10 meses pagados<div class="barra"><i style="width:90%"></i></div></div>
      </div></div>
      <div class="cel-tabs"><span class="on"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>Inicio</span><span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 9h8M8 13h6"/></svg>Notas</span><span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>Avisos</span><span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/></svg>Pagos</span></div>
      <div class="cel-and"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M17 4 L6 12 L17 20 Z"/></svg><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="8"/></svg><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="5" y="5" width="14" height="14" rx="2"/></svg></div>
    </div></div>

    <div class="colgante">
      <svg class="cinta" width="160" height="120" viewBox="0 0 160 120" aria-hidden="true">
        <path d="M22 0 L66 96" stroke="var(--cc)" stroke-width="18" stroke-linecap="round" style="transition:stroke .4s"/>
        <path d="M138 0 L94 96" stroke="var(--cc)" stroke-width="18" stroke-linecap="round" style="transition:stroke .4s"/>
        <path d="M22 0 L66 96 M138 0 L94 96" stroke="rgba(255,255,255,.28)" stroke-width="3" stroke-dasharray="2 7"/>
        <rect x="61" y="88" width="38" height="16" rx="5" fill="#94a3b8"/>
        <rect x="65" y="91" width="30" height="10" rx="3" fill="#cbd5e1"/>
        <path d="M80 104 v10" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/>
        <circle cx="80" cy="116" r="4" fill="none" stroke="#94a3b8" stroke-width="3"/>
      </svg>
      <div class="porta">${CRED}</div>
    </div>
  </div>
</div></section>

<section class="sec blanco"><div class="cont centro">
  <div class="rev">
    <span class="etq">El sistema por dentro</span>
    <h2>Cada rol ve <em>lo que necesita</em></h2>
    <p class="lead">Pantallas del sistema con datos de ejemplo.</p>
  </div>
  <div class="tabs" id="tabs">
    <button class="tab act" data-i="0">Director</button>
    <button class="tab" data-i="1">Padre de familia</button>
    <button class="tab" data-i="2">Estudiante</button>
    <button class="tab" data-i="3">Portería</button>
  </div>
  <div class="nave rev">
    <div class="nave-bar"><i style="background:#f87171"></i><i style="background:#fbbf24"></i><i style="background:#34d399"></i><span class="nave-url" id="nave-url">gestion-educativa / director / configuración</span></div>
    <div class="nave-vista" id="nave-vista">

      <!-- DIRECTOR -->
      <div class="app on">
        <aside class="lado">
          <div class="cole"><img src="/landing/escudo.png" alt=""><div><b>U.E. JUANA AZURDUY DE PADILLA</b><small>Panel Director</small></div></div>
          <h6>PRINCIPAL</h6><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg></i>Inicio</a>
          <h6>ACADÉMICO</h6><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M22 20c0-3-2-5-5-5.7"/></svg></i>Estudiantes</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/></svg></i>Profesores</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 9h8M8 13h6"/></svg></i>Cursos y materias</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/></svg></i>Carreras técnicas</a>
          <h6>REPORTES</h6><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg></i>Junta trimestral</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></i>Asistencias</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg></i>Comunicados</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg></i>Licencias<span class="bdg">3</span></a>
          <h6>FINANZAS</h6><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/></svg></i>Pagos</a>
          <h6>SISTEMA</h6><a class="on"><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></i>Configuración</a>
        </aside>
        <div class="main">
          <div class="main-top"><h4>Configuración</h4><span class="gest">Gestión 2026</span><div class="usr">Directora<i>DV</i></div></div>
          <div class="main-in">
            <div class="subtabs"><span>Datos del colegio</span><span class="on">Gestión académica</span><span>Dimensiones</span><span>Ficha SER</span><span>Horarios</span><span>Notificaciones</span><span>Eval. docente</span><span>Portería QR</span></div>
            <div class="dos">
              <div class="card"><h5>Gestión académica activa</h5>
                <div class="dos" style="gap:10px"><div class="campo">Períodos<div>3 trimestres</div></div><div class="campo">Nota mínima de aprobación<div>51</div></div></div>
                <h5 style="margin-top:12px">Trimestres <small>Cerrado = nadie puede modificar notas</small></h5>
                <div class="cuatro" style="grid-template-columns:repeat(3,1fr)">
                  <div class="tri cer"><b>1.er trimestre</b><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg> Cerrado</div>
                  <div class="tri cer"><b>2.° trimestre</b><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg> Cerrado</div>
                  <div class="tri act"><b>3.er trimestre</b><span class="pill p-ok">Activo</span></div>
                </div>
              </div>
              <div class="card"><h5>Horarios de asistencia</h5>
                <table class="tabla"><tr><th>Turno</th><th class="c">Entrada</th><th class="c">Tolerancia</th><th class="c">Salida</th></tr>
                  <tr><td>Mañana</td><td class="c">07:30</td><td class="c">10 min</td><td class="c">12:30</td></tr>
                  <tr><td>Tarde</td><td class="c">13:30</td><td class="c">10 min</td><td class="c">18:00</td></tr></table>
                <h5 style="margin-top:12px">Ficha SER <small>Criterios propios del colegio</small></h5>
                <div class="tags"><span>Puntualidad</span><span>Respeto</span><span>Uniforme</span><span>Responsabilidad</span><span>Trabajo en equipo</span><span>+ Agregar</span></div>
              </div>
            </div>
            <div class="dos">
              <div class="card"><h5>Opciones del colegio</h5>
                <div class="sw"><span class="tog"></span><div><b>Entrega digital de tareas</b><small>Los estudiantes adjuntan PDF o fotos desde la plataforma</small></div></div>
                <div class="sw"><span class="tog"></span><div><b>Asistencia QR en portería</b><small>Entrada y salida con la credencial, aviso a la familia</small></div></div>
                <div class="sw"><span class="tog"></span><div><b>Notificar faltas a la familia</b><small>Aviso automático al padre de familia</small></div></div>
              </div>
              <div class="card"><h5>Carreras técnicas <small>4.°, 5.° y 6.° de secundaria</small></h5>
                <div class="sw"><span class="tog"></span><div><b>Carreras técnicas activas</b><small>Título de Técnico Medio del Ministerio de Educación</small></div></div>
                <div class="tags" style="margin-top:8px"><span>Sistemas Informáticos</span><span>Gastronomía</span><span>Contabilidad</span><span>Mecánica Automotriz</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- PADRE -->
      <div class="app">
        <aside class="lado">
          <div class="cole"><img src="/landing/escudo.png" alt=""><div><b>U.E. JUANA AZURDUY DE PADILLA</b><small>Padre de familia</small></div></div>
          <a class="on"><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg></i>Resumen</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 9h8M8 13h6"/></svg></i>Notas</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></i>Asistencia</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg></i>Licencias</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg></i>Comunicados</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/></svg></i>Pagos</a>
        </aside>
        <div class="main">
          <div class="main-top"><h4>Resumen de mi hijo</h4><span class="gest">Gestión 2026</span><div class="usr">Padre de familia<i>RV</i></div></div>
          <div class="main-in">
            <div class="card" style="display:flex;justify-content:space-between;align-items:center">
              <div class="estu"><div class="av">CR</div><div><b>Rojas Vaca Camila</b><small>5.° Secundaria A · Turno mañana</small></div></div>
              <div class="cc ingreso" style="box-shadow:none;background:#f0fdf4;font-size:.74rem"><i><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></i><div><div class="gr">Ingresó hoy 07:25</div>A tiempo · Portería QR</div></div>
            </div>
            <div class="dos">
              <div class="card"><h5>Notas · 3.er trimestre <small>En curso</small></h5>
                <table class="tabla"><tr><th>Materia</th><th class="c">Ser</th><th class="c">Saber</th><th class="c">Hacer</th><th class="c">Autoev.</th><th class="c">Nota</th></tr>
                <tr><td>Matemática</td><td class="c">9</td><td class="c">27</td><td class="c">33</td><td class="c">9</td><td class="c"><b>78</b></td></tr>
                <tr><td>Lenguaje</td><td class="c">9</td><td class="c">31</td><td class="c">35</td><td class="c">9</td><td class="c"><b>84</b></td></tr>
                <tr><td>Física</td><td class="c">8</td><td class="c">24</td><td class="c">30</td><td class="c">8</td><td class="c"><b>70</b></td></tr></table>
              </div>
              <div class="card"><h5>Asistencia del mes</h5>
                <div class="resumen" style="grid-template-columns:repeat(3,1fr)"><div style="background:#f0fdf4">Presente<b>18</b></div><div style="background:#eff6ff">Licencia<b>1</b></div><div style="background:#fef2f2">Faltas<b>0</b></div></div>
                <h5 style="margin-top:12px">Licencias</h5>
                <div class="sw"><span class="pill p-ok">Aprobada</span><div><b>Cita médica · jueves 12</b><small>Certificado adjunto · aprobada por Dirección</small></div></div>
              </div>
            </div>
            <div class="dos">
              <div class="card"><h5>Comunicados</h5>
                <div class="sw"><span class="check2">✓✓</span><div><b>Reunión de padres · viernes 18:00</b><small>De Dirección · leído</small></div></div>
                <div class="sw"><span class="check2">✓✓</span><div><b>Feria de ciencias</b><small>Del profesor de Física · leído</small></div></div>
              </div>
              <div class="card"><h5>Mensualidades 2026 <small>9 de 10 pagados</small></h5>
                <div class="barra" style="height:9px"><i style="width:90%;background:#2e7d1e"></i></div>
                <div class="sw" style="margin-top:6px"><span class="pill p-am">En revisión</span><div><b>Noviembre</b><small>Comprobante subido · espera aprobación</small></div></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ESTUDIANTE -->
      <div class="app">
        <aside class="lado">
          <div class="cole"><img src="/landing/escudo.png" alt=""><div><b>U.E. JUANA AZURDUY DE PADILLA</b><small>Estudiante</small></div></div>
          <a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg></i>Inicio</a><a class="on"><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg></i>Mis tareas<span class="bdg">2</span></a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 9h8M8 13h6"/></svg></i>Mis notas</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></i>Asistencia</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg></i>Comunicados</a>
        </aside>
        <div class="main">
          <div class="main-top"><h4>Mis tareas</h4><span class="gest">3.er trimestre</span><div class="usr">Rojas Vaca Camila<i>CR</i></div></div>
          <div class="main-in">
            <div class="resumen"><div>Pendientes<b style="color:#d97706">2</b></div><div>Entregadas<b style="color:#1d4ed8">1</b></div><div>Calificadas<b style="color:#16a34a">4</b></div></div>
            <div class="ftabs"><span class="on">Todas</span><span>Pendientes</span><span>Calificadas</span></div>
            <div class="tarea"><i class="mt" style="background:#d97706"></i><div class="dt"><b>Física · Informe de laboratorio: caída libre</b><small>Vence mañana 23:59 · adjuntar PDF</small></div><span class="pill p-am">Pendiente</span></div>
            <div class="tarea"><i class="mt" style="background:#d97706"></i><div class="dt"><b>Química · Cuestionario de enlaces</b><small>Vence viernes · rúbrica disponible</small></div><span class="pill p-am">Pendiente</span></div>
            <div class="tarea"><i class="mt" style="background:#2563eb"></i><div class="dt"><b>Biología · Maqueta de la célula</b><small>Entregado ayer · en revisión</small></div><span class="pill p-az">Entregada</span></div>
            <div class="tarea"><i class="mt" style="background:#16a34a"></i><div class="dt"><b>Matemática · Práctica 3: ecuaciones cuadráticas</b><small>Hacer · calificada por el profesor</small></div><span class="nt" style="color:#16a34a">38/40</span></div>
            <div class="tarea"><i class="mt" style="background:#16a34a"></i><div class="dt"><b>Lenguaje · Ensayo argumentativo</b><small>Saber · calificada</small></div><span class="nt" style="color:#16a34a">33/35</span></div>
            <div class="tarea"><i class="mt" style="background:#16a34a"></i><div class="dt"><b>Sistemas Informáticos · Página web personal</b><small>Hacer · carrera técnica</small></div><span class="nt" style="color:#16a34a">40/40</span></div>
          </div>
        </div>
      </div>

      <!-- PORTERÍA -->
      <div class="app">
        <aside class="lado">
          <div class="cole"><img src="/landing/escudo.png" alt=""><div><b>U.E. JUANA AZURDUY DE PADILLA</b><small>Regente · Portería</small></div></div>
          <a class="on"><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3M21 14v7h-4"/></svg></i>Portería QR</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></i>Asistencias</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg></i>Licencias</a><a><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M22 20c0-3-2-5-5-5.7"/></svg></i>Estudiantes</a>
        </aside>
        <div class="main">
          <div class="main-top"><h4>Portería QR</h4><span class="gest">ENTRADA · turno mañana</span><div class="usr">Regente<i>RG</i></div></div>
          <div class="main-in porteria">
            <div class="camara">
              <div class="cam-top"><span><i class="rec"></i>Cámara activa</span><span>Lista del día cargada · 612 estudiantes</span></div>
              <div class="cam-cred"><i class="dedo d1"></i><i class="dedo d2"></i>${CRED}</div>
              <div class="marco"><i></i><i></i><i></i><i></i><div class="linea"></div></div>
              <div class="cam-ok"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg><b>QR leído</b> · Rojas Vaca Camila</div>
            </div>
            <div style="display:grid;gap:12px;align-content:start">
              <div class="card okgrande"><h5 style="color:#15803d"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg> Entrada registrada</h5>
                <div class="estu"><div class="av">CR</div><div><b>Rojas Vaca Camila</b><small>5.° Secundaria A</small></div></div>
                <div style="display:flex;align-items:end;justify-content:space-between;margin-top:10px"><div class="hora">07:25</div><span class="pill p-ok" style="font-size:.74rem">A tiempo</span></div>
                <small style="color:#64748b;font-size:.7rem">Se avisó a la familia</small>
              </div>
              <div class="sinred"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l20 20"/><path d="M8.5 5.5A7 7 0 0 1 19 11a4 4 0 0 1 2.3 6.3M17 19H7a5 5 0 0 1-2.6-9.3"/></svg><span><b>Funciona sin internet.</b> 14 registros se sincronizan al volver la señal.</span></div>
              <div class="card"><h5>Últimos ingresos</h5>
                <table class="tabla">
                  <tr><td>Suárez Rivero Andrés</td><td class="c">07:24</td><td class="c"><span class="pill p-ok">A tiempo</span></td></tr>
                  <tr><td>Méndez Toro Lucía</td><td class="c">07:23</td><td class="c"><span class="pill p-ok">A tiempo</span></td></tr>
                  <tr><td>Arias Gil Mateo</td><td class="c">07:42</td><td class="c"><span class="pill p-rj">Atraso</span></td></tr>
                  <tr><td>Rivas Soto Valeria</td><td class="c">07:21</td><td class="c"><span class="pill p-ok">A tiempo</span></td></tr>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  </div>
  <p class="lead" id="pie-vista" style="margin:18px auto 0;font-size:.98rem"></p>
</div></section>

<section class="sec"><div class="cont excel">
  <div class="rev">
    <span class="etq">Sin internet, sin problema</span>
    <h2>Trabaja con tu <em>Excel de siempre</em></h2>
    <p class="lead">Para el profesor acostumbrado al Excel, o donde la señal es débil o no existe: califica sin conexión y el sistema se llena solo.</p>
    <div class="xpasos">
      <div class="xp"><em>1</em><div><b>Crea tus actividades y exporta el Excel</b><small>Las de la semana, del mes o del trimestre completo.</small></div><span class="red si">Con internet</span></div>
      <div class="xp"><em>2</em><div><b>Califica en Excel, donde estés</b><small>En el aula, en casa o en el campo, sin conexión.</small></div><span class="red no">Sin internet</span></div>
      <div class="xp"><em>3</em><div><b>Importa y listo</b><small>Las notas se cargan en el sistema en segundos.</small></div><span class="red si">Con internet</span></div>
    </div>
  </div>
  <div class="rev">
    <div class="hoja">
      <div class="hoja-top"><svg width="20" height="20" viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="18" rx="2" fill="#fff"/><path d="M7 8l4 8M11 8l-4 8" stroke="#107c41" stroke-width="2.2" stroke-linecap="round"/><path d="M14 8h5M14 12h5M14 16h5" stroke="#107c41" stroke-width="1.6"/></svg>Calificaciones_5A_Matematica_T3.xlsx<span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l20 20"/><path d="M8.5 5.5A7 7 0 0 1 19 11a4 4 0 0 1 2.3 6.3M17 19H7a5 5 0 0 1-2.6-9.3"/></svg>Sin conexión</span></div>
      <table>
        <tr><th>Estudiante</th><th>Práctica 1</th><th>Práctica 2</th><th>Práctica 3</th><th>Examen</th></tr>
        <tr><td>Arias Gil Mateo</td><td class="v">32</td><td class="v">30</td><td class="v">35</td><td class="v">28</td></tr>
        <tr><td>Méndez Toro Lucía</td><td class="v">38</td><td class="v">36</td><td class="v">39</td><td class="v">33</td></tr>
        <tr><td>Rojas Vaca Camila</td><td class="v">36</td><td class="v">35</td><td class="sel">38</td><td></td></tr>
        <tr><td>Suárez Rivero Andrés</td><td class="v">34</td><td class="v">33</td><td></td><td></td></tr>
        <tr><td>Rivas Soto Valeria</td><td class="v">37</td><td class="v">38</td><td></td><td></td></tr>
      </table>
      <div class="hoja-pie"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>Importado: 30 estudiantes, 120 notas en 4 segundos</div>
    </div>
    <div class="offline"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1d4ed8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l20 20"/><path d="M8.5 5.5A7 7 0 0 1 19 11a4 4 0 0 1 2.3 6.3M17 19H7a5 5 0 0 1-2.6-9.3"/></svg><div><b>Paneles que se ven sin conexión.</b> El profesor y el estudiante siguen viendo sus contenidos sin señal, siempre que antes los hayan abierto con internet.</div></div>
  </div>
</div></section>

<section class="sec blanco"><div class="cont">
  <div class="centro rev">
    <span class="etq">Junta trimestral</span>
    <h2>La reunión llega con el <em>análisis hecho</em></h2>
    <p class="lead">Antes del cierre del trimestre, el panorama completo del curso: qué va bien, qué falta reforzar y quién necesita apoyo.</p>
  </div>
  <div class="junta">
    <div class="panel rev">
      <h3>Hacer vs Saber · promedio por materia</h3>
      <div class="ley"><span><i style="background:#f59e0b"></i>Hacer</span><span><i style="background:#3b82f6"></i>Saber</span></div>
      <svg class="graf" viewBox="0 0 420 200" role="img" aria-label="Gráfico de barras de ejemplo">
        <g stroke="#e2e8f0"><line x1="30" y1="20" x2="410" y2="20"/><line x1="30" y1="70" x2="410" y2="70"/><line x1="30" y1="120" x2="410" y2="120"/><line x1="30" y1="170" x2="410" y2="170"/></g>
        <g font-size="10" fill="#94a3b8" font-family="Arial"><text x="4" y="24">100</text><text x="10" y="74">70</text><text x="10" y="124">40</text><text x="16" y="174">0</text></g>
        <rect class="bar" x="60" y="53" width="22" height="117" rx="4" fill="#f59e0b" style="transition-delay:0.0s"/><text x="71" y="49" font-size="9.5" text-anchor="middle" fill="#334155" font-family="Arial">78</text><rect class="bar" x="84" y="78" width="22" height="92" rx="4" fill="#3b82f6" style="transition-delay:0.0s"/><text x="95" y="74" font-size="9.5" text-anchor="middle" fill="#334155" font-family="Arial">61</text><rect class="bar" x="155" y="47" width="22" height="123" rx="4" fill="#f59e0b" style="transition-delay:0.12s"/><text x="166" y="43" font-size="9.5" text-anchor="middle" fill="#334155" font-family="Arial">82</text><rect class="bar" x="179" y="65" width="22" height="105" rx="4" fill="#3b82f6" style="transition-delay:0.12s"/><text x="190" y="61" font-size="9.5" text-anchor="middle" fill="#334155" font-family="Arial">70</text><rect class="bar" x="250" y="59" width="22" height="111" rx="4" fill="#f59e0b" style="transition-delay:0.24s"/><text x="261" y="55" font-size="9.5" text-anchor="middle" fill="#334155" font-family="Arial">74</text><rect class="bar" x="274" y="88" width="22" height="82" rx="4" fill="#3b82f6" style="transition-delay:0.24s"/><text x="285" y="84" font-size="9.5" text-anchor="middle" fill="#334155" font-family="Arial">55</text><rect class="bar" x="345" y="42" width="22" height="128" rx="4" fill="#f59e0b" style="transition-delay:0.36s"/><text x="356" y="38" font-size="9.5" text-anchor="middle" fill="#334155" font-family="Arial">85</text><rect class="bar" x="369" y="62" width="22" height="108" rx="4" fill="#3b82f6" style="transition-delay:0.36s"/><text x="380" y="58" font-size="9.5" text-anchor="middle" fill="#334155" font-family="Arial">72</text>
        <g font-size="10.5" fill="#475569" font-family="Arial" text-anchor="middle"><text x="83" y="190">Matemática</text><text x="178" y="190">Lenguaje</text><text x="273" y="190">Física</text><text x="368" y="190">Sociales</text></g>
      </svg>
      <h3 style="margin-top:14px">% de aprobación por materia</h3>
      <svg class="graf" viewBox="0 0 420 150" role="img" aria-label="Porcentaje de aprobación de ejemplo">
        <g stroke="#e2e8f0"><line x1="30" y1="15" x2="410" y2="15"/><line x1="30" y1="125" x2="410" y2="125"/></g>
        <rect class="bar" x="60" y="50" width="46" height="75" rx="5" fill="#f59e0b" style="transition-delay:0.0s"/><text x="83" y="46" font-size="10" font-weight="700" text-anchor="middle" fill="#f59e0b" font-family="Arial">68%</text><rect class="bar" x="155" y="25" width="46" height="100" rx="5" fill="#16a34a" style="transition-delay:0.12s"/><text x="178" y="21" font-size="10" font-weight="700" text-anchor="middle" fill="#16a34a" font-family="Arial">91%</text><rect class="bar" x="250" y="64" width="46" height="60" rx="5" fill="#dc2626" style="transition-delay:0.24s"/><text x="273" y="60" font-size="10" font-weight="700" text-anchor="middle" fill="#dc2626" font-family="Arial">55%</text><rect class="bar" x="345" y="28" width="46" height="97" rx="5" fill="#16a34a" style="transition-delay:0.36s"/><text x="368" y="24" font-size="10" font-weight="700" text-anchor="middle" fill="#16a34a" font-family="Arial">88%</text>
        <g font-size="10.5" fill="#475569" font-family="Arial" text-anchor="middle"><text x="83" y="142">Matemática</text><text x="178" y="142">Lenguaje</text><text x="273" y="142">Física</text><text x="368" y="142">Sociales</text></g>
      </svg>
      <div class="lectura">
        <h4>Lectura del curso</h4>
        <div class="lec"><i style="background:#dcfce7;color:#15803d"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></i><span><b>Fortaleza en el Hacer:</b> los estudiantes trabajan bien en la práctica, en las cuatro materias.</span></div>
        <div class="lec"><i style="background:#dbeafe;color:#1d4ed8"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg></i><span><b>A reforzar el Saber:</b> está por debajo del Hacer en todas las materias. Conviene tomar acciones en la parte teórica.</span></div>
        <div class="lec"><i style="background:#fee2e2;color:#b91c1c"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3L2 20h20z"/><path d="M12 10v4M12 17h.01"/></svg></i><span><b>Física requiere atención:</b> solo el 55% aprueba. Es la prioridad de esta junta.</span></div>
      </div>
    </div>
    <div class="rev">
      <div class="cert">
        <div class="oro"></div>
        <div class="cert-cab"><i class="orn o1"></i><i class="orn o2"></i><i class="orn o3"></i><i class="orn o4"></i>
          <svg width="46" height="62" viewBox="0 0 64 86" aria-hidden="true" style="display:block;margin:0 auto"><rect x="27" y="0" width="10" height="6" rx="2" fill="#9a7a1a"/><rect x="28" y="6" width="8" height="24" fill="#C9A84C"/><rect x="30" y="6" width="3" height="24" fill="#F0D080" opacity=".7"/><circle cx="32" cy="58" r="26" fill="#9a7a1a" opacity=".4"/><circle cx="32" cy="58" r="24" fill="#C9A84C"/><circle cx="32" cy="58" r="21" fill="#dba830"/><circle cx="32" cy="58" r="18" fill="#F5E08A"/><path d="M32 46l3.2 6.6 7.2 1-5.2 5.1 1.2 7.2L32 62.5l-6.4 3.4 1.2-7.2-5.2-5.1 7.2-1z" fill="#1a2a4a"/></svg>
          <div class="ue">UNIDAD EDUCATIVA</div>
          <div class="nm">"JUANA AZURDUY DE PADILLA"</div>
          <div class="lg">WARNES – SANTA CRUZ – BOLIVIA · GESTIÓN 2026</div>
        </div>
        <div class="oro" style="height:4px"></div>
        <div class="cert-body">
          <div class="t1">CERTIFICADO</div>
          <div class="t2">DE EXCELENCIA ACADÉMICA</div>
          <div class="divl">✦</div>
          <p>La Unidad Educativa otorga el presente certificado a:</p>
          <div class="nom">Rojas Vaca Camila</div>
          <p>por sus calificaciones de excelencia en el 2.° trimestre, 5.° Secundaria A:</p>
          <table class="cert-tab"><tr><th>ASIGNATURA</th><th class="c" style="color:#F0D080">NOTA</th></tr>
            <tr><td>Matemática</td><td class="c">97</td></tr><tr><td>Lenguaje</td><td class="c">96</td></tr><tr><td>Física</td><td class="c">95</td></tr></table>
          <span class="men">MENCIÓN DE HONOR</span>
        </div>
        <div class="oro"></div>
      </div>
      <div class="panel riesgo">
        <h3><span class="late"></span>Requieren apoyo · trimestre abierto</h3>
        <div class="r-fila"><div class="r1">Morales Paz Jaime<span>3 materias</span></div><div class="r2">Matemática, Física y Química</div></div>
        <div class="r-fila"><div class="r1">Peña Cuéllar Santiago<span>2 materias</span></div><div class="r2">Física y Lenguaje</div></div>
        <div class="r-fila media"><div class="r1">Flores Ribera Diego<span>1 materia</span></div><div class="r2">Matemática</div></div>
      </div>
    </div>
  </div>
  <div class="datos3 rev">
    <div class="dato"><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg></i>Por curso y materia</div>
    <div class="dato"><i><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3L2 20h20z"/><path d="M12 10v4M12 17h.01"/></svg></i>Riesgo y excelencia, automático</div>
    <div class="dato"><i><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M12 18v-6M9 15l3 3 3-3"/></svg></i>Informe en PDF en un clic</div>
  </div>
</div></section>

<section class="sec" id="modulos"><div class="cont">
  <div class="centro rev">
    <span class="etq">Todo en un solo lugar</span>
    <h2>Para el director, el profesor, <em>el estudiante y la familia</em></h2>
  </div>
  <div class="grilla rev"><div class="modulo"><div class="mh"><b style="background:#7c3aed"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 9h8M8 13h6"/></svg></b><div><h3>Notas y libretas</h3></div></div><p>Con las 4 dimensiones: Ser, Saber, Hacer y Autoevaluación. Libretas en PDF para el control interno.</p></div><div class="modulo"><div class="mh"><b style="background:#0891b2"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3M21 14v7h-4"/></svg></b><div><h3>Asistencia QR</h3></div></div><p>En portería, entrada y salida con la credencial y aviso a la familia. En el aula, cada profesor toma asistencia en su materia, con QR o sin QR.</p></div><div class="modulo"><div class="mh"><b style="background:#ea580c"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg></b><div><h3>Tareas en línea</h3></div></div><p>Hoy las clases son presenciales, pero si el colegio o el Ministerio pasa a la virtualidad, la plataforma ya maneja tareas, entregas y calificación en línea.</p></div><div class="modulo"><div class="mh"><b style="background:#0d9488"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg></b><div><h3>Rúbricas</h3></div></div><p>La plataforma entrega plantillas con criterios. Cada profesor las adapta a su área y a cada actividad.</p></div><div class="modulo"><div class="mh"><b style="background:#2563eb"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l15-6v14L3 13z"/><path d="M7 13v5h3"/></svg></b><div><h3>Comunicados</h3></div></div><p>El director envía a todo el colegio o a una persona; el profesor, a su curso o a un estudiante. Con confirmación de lectura de doble check.</p></div><div class="modulo"><div class="mh"><b style="background:#16a34a"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/></svg></b><div><h3>Pagos</h3></div></div><p>El padre sube el comprobante, el colegio lo aprueba y el sistema calcula los reportes de cobro y deuda.</p></div><div class="modulo"><div class="mh"><b style="background:#c9a84c"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/></svg></b><div><h3>Certificados de excelencia</h3></div></div><p>Sin llenar nada a mano: la plataforma los genera a partir de las notas.</p></div><div class="modulo"><div class="mh"><b style="background:#d97706"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3L2 20h20z"/><path d="M12 10v4M12 17h.01"/></svg></b><div><h3>Alerta temprana</h3></div></div><p>Identifica a los estudiantes con bajo rendimiento con el trimestre abierto, para que el colegio y el profesor actúen a tiempo.</p></div><div class="modulo"><div class="mh"><b style="background:#db2777"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg></b><div><h3>Licencias</h3></div></div><p>El padre la solicita y adjunta el respaldo; el colegio la aprueba y queda en la asistencia.</p></div><div class="modulo"><div class="mh"><b style="background:#475569"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></b><div><h3>Bitácora</h3></div></div><p>La planificación diaria del profesor y la ejecución de las actividades planificadas en cada curso.</p></div><div class="modulo dest"><div class="mh"><b style="background:#4f46e5"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg></b><div><h3>Junta trimestral</h3><span class=tagd>LO MÁS PODEROSO</span></div></div><p>El panorama completo y consolidado del curso antes del cierre del trimestre, para tomar decisiones.</p></div><div class="modulo"><div class="mh"><b style="background:#0f766e"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/></svg></b><div><h3>Carreras técnicas</h3></div></div><p>Maneja las carreras técnicas de cada colegio, base para el título de Técnico Medio del Ministerio de Educación al aprobar el proyecto de grado.</p></div></div>
</div></section>

<section class="sec blanco"><div class="cont">
  <div class="centro rev">
    <span class="etq">Para cada unidad educativa</span>
    <h2>Se adapta a <em>tu tipo de colegio</em></h2>
    <p class="lead">Primaria y secundaria, con el modelo educativo boliviano.</p>
  </div>
  <div class="tipos rev">
    <div class="tipo"><b style="background:#2563eb"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18M5 21V10l7-5 7 5v11M10 21v-5h4v5"/></svg></b><h3>Fiscales</h3><p>Libretas con Ser, Saber, Hacer y Autoevaluación, asistencia QR y comunicados, sin costo para la familia.</p></div>
    <div class="tipo"><b style="background:#16a34a"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/></svg></b><h3>Privadas</h3><p>Todo lo anterior, más pagos de mensualidades con comprobante y control de deudas.</p></div>
    <div class="tipo"><b style="background:#0f766e"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/></svg></b><h3>Técnico humanísticas</h3><p>Bachillerato Técnico Humanístico: carreras técnicas y especialidades, con sus materias y calificaciones.</p></div>
  </div>
</div></section>

<section class="sec"><div class="cont">
  <div class="centro rev">
    <span class="etq">Por qué elegirnos</span>
    <h2>Más que un sistema, <em>un acompañamiento</em></h2>
  </div>
  <div class="benef rev">
    <div class="bf"><b style="color:#2563eb;background:#eff6ff"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg></b><div><h3>Seguro y auditado</h3><p>Cada colegio ve solo sus datos, con pruebas de seguridad por rol.</p></div></div>
    <div class="bf"><b style="color:#0891b2;background:#ecfeff"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/></svg></b><div><h3>Funciona con o sin internet</h3><p>La portería lee los QR sin señal y sincroniza al volver la conexión. Profesor y estudiante siguen viendo lo que ya abrieron con internet.</p></div></div>
    <div class="bf"><b style="color:#16a34a;background:#f0fdf4"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/></svg></b><div><h3>Soporte directo</h3><p>Con el desarrollador y su equipo, personalizado para cada colegio.</p></div></div>
    <div class="bf"><b style="color:#ea580c;background:#fff7ed"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 15c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2 0-2.8a2 2 0 0 0-3-.2z"/><path d="M12 15l-3-3a22 22 0 0 1 2-4A13 13 0 0 1 22 2c0 2.7-.8 7.5-6 11a22 22 0 0 1-4 2z"/></svg></b><div><h3>Listo desde el primer día</h3><p>Cargamos a director, profesores y estudiantes. Si prefieres, importas cursos completos en minutos.</p></div></div>
    <div class="bf"><b style="color:#7c3aed;background:#f5f3ff"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M7 9h6M7 12h4"/></svg></b><div><h3>Capacitación constante</h3><p>Para director, profesores, estudiantes, secretaría y regente, desde la demo hasta que todos dominen la plataforma.</p></div></div>
    <div class="bf"><b style="color:#c9a84c;background:#fefce8"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 1-15 6.7L3 16M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M3 21v-5h5"/></svg></b><div><h3>Mantenimiento incluido</h3><p>Actualizaciones y mejoras sin costo extra.</p></div></div>
  </div>
</div></section>

<section class="sec blanco"><div class="cont aula">
  <div class="aula-foto rev"><img src="/landing/aula.jpg" alt="Profesor frente a la pizarra en su clase"></div>
  <div class="rev">
    <span class="etq">Quién está detrás</span>
    <h2>Ingeniería de software, <em>desde el aula</em></h2>
    <p class="lead">Desarrollado por un profesional en sistemas que también enseña. Conoce la tecnología por dentro y el día a día del colegio desde el pizarrón. Por eso el sistema funciona como el colegio lo necesita.</p>
    <div class="hechos">
      <div class="hecho"><i><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></i>Cada colegio ve solo sus datos, verificado con pruebas de seguridad</div>
      <div class="hecho"><i><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></i>Funciona con mala señal y con Excel sin internet</div>
      <div class="hecho"><i><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></i>Capacitación constante para todo el colegio</div>
    </div>
  </div>
</div></section>

<section class="sec planes-sec" id="planes"><div class="cont">
  <div class="centro rev">
    <span class="etq">Planes</span>
    <h2>Elige el plan para <em>tu colegio</em></h2>
    <p class="lead">Todo incluido: alojamiento, mantenimiento y actualizaciones.</p>
  </div>
  <div class="planes rev">
    <article class="plan p-ac">
      <header><h3>Plan Esencial</h3><p>Todo el trabajo del colegio, en un solo lugar</p></header>
      <p class="pinc">Incluye</p>
      <ul><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4"/></svg></i><div>Gestión y configuración del colegio</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 9h8M8 13h6"/></svg></i><div>Notas por dimensiones y rúbricas</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 3v18"/></svg></i><div>Notas en Excel, incluso sin internet<small>Trabaja donde quiera y sube cuando tenga conexión</small></div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M9 14h6M9 17h4"/></svg></i><div>Libretas PDF con promedios</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg></i><div>Reportes y alerta temprana</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3M21 14v7h-4"/></svg></i><div>Asistencia e ingreso con QR</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a6 6 0 0 0-4-5.7"/></svg></i><div>Panel del padre, inscripciones y licencias</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg></i><div>6 roles con datos protegidos</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class="psep">Solo en Premium</li><li class="off"><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6l1 2h3v16H5V5h3z"/><path d="M9 13l2 2 4-4"/></svg></i><div>Junta trimestral y certificados</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg></i></li><li class="off"><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg></i><div>Tareas en línea</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg></i></li><li class="off"><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9 12l2 2 4-4"/></svg></i><div>Comunicados a los padres</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg></i></li><li class="off"><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 7l3-3 3 3-3 3M17 7L6 18l-2 2-1-1 2-2L16 6"/></svg></i><div>Carreras técnicas (BTH)</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg></i></li><li class="off"><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg></i><div>Finanzas y pagos</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg></i></li></ul>
      <p class="pnec">Para colegios que quieren ordenar notas, asistencia y libretas desde el primer día.</p>
      <a class="btn sec2" href="${wa}" target="_blank" rel="noopener"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg> Consultar por WhatsApp</a>
    </article>
    <article class="plan p-in">
      <header><span class="pcinta">Recomendado</span><svg class="pcorona" width="34" height="26" viewBox="0 0 34 26" aria-hidden="true"><path d="M3 21 L1 6 L10 13 L17 2 L24 13 L33 6 L31 21 Z" fill="currentColor"/><rect x="3" y="22" width="28" height="3" rx="1.5" fill="currentColor"/><circle cx="1.5" cy="5.5" r="1.6" fill="currentColor"/><circle cx="17" cy="1.8" r="1.8" fill="currentColor"/><circle cx="32.5" cy="5.5" r="1.6" fill="currentColor"/></svg><h3>Plan Premium</h3><p>Todo el Esencial, más familias, tareas y finanzas</p></header>
      <p class="pinc">Incluye</p>
      <ul><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4"/></svg></i><div>Gestión y configuración del colegio</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 9h8M8 13h6"/></svg></i><div>Notas por dimensiones y rúbricas</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 3v18"/></svg></i><div>Notas en Excel, incluso sin internet<small>Trabaja donde quiera y sube cuando tenga conexión</small></div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M9 14h6M9 17h4"/></svg></i><div>Libretas PDF con promedios</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg></i><div>Reportes y alerta temprana</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3M21 14v7h-4"/></svg></i><div>Asistencia e ingreso con QR</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a6 6 0 0 0-4-5.7"/></svg></i><div>Panel del padre, inscripciones y licencias</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg></i><div>6 roles con datos protegidos</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class="psep">Exclusivo del Premium</li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6l1 2h3v16H5V5h3z"/><path d="M9 13l2 2 4-4"/></svg></i><div>Junta trimestral y certificados<small>El consolidado del trimestre listo para los informes</small></div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg></i><div>Tareas en línea<small>El estudiante sube sus tareas desde su casa</small></div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9 12l2 2 4-4"/></svg></i><div>Comunicados a los padres<small>Cada padre ve solo los de su hijo</small></div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 7l3-3 3 3-3 3M17 7L6 18l-2 2-1-1 2-2L16 6"/></svg></i><div>Carreras técnicas (BTH)</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li><li class=""><i class="pi"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg></i><div>Finanzas y pagos</div><i class="pk"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg></i></li></ul>
      <p class="pnec">Para colegios que, además, quieren conectar a las familias y llevar su administración en la misma plataforma.</p>
      <a class="btn" href="${wa}" target="_blank" rel="noopener"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg> Consultar por WhatsApp</a>
    </article>
  </div>
  <div class="pvent rev"><div class="pv"><i><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M14 7l3-3 3 3-3 3M11 10l-7 7 3 3 7-7"/></svg></i><div><b>Sin costo de implementación</b><span>No cobramos por instalar ni configurar el sistema en tu colegio.</span></div></div><div class="pv"><i><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/></svg></i><div><b>Capacitación y talleres sin costo</b><span>Para directores, profesores y personal.</span></div></div><div class="pv"><i><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/></svg></i><div><b>Pagas solo los meses de clases</b><span>De febrero a noviembre; diciembre y enero no se cobran.</span></div></div></div>
</div></section>

<section class="sec" id="prueba"><div class="cont centro">
  <div class="rev">
    <span class="etq">Prueba gratis</span>
    <h2>Pruébalo con <em>tu colegio</em></h2>
    <p class="lead">Tu propia cuenta de prueba, con datos de ejemplo y todos los roles.</p>
  </div>
  <div class="pasos rev" style="text-align:left;">
    <div class="paso"><em>1</em><h3>Escríbenos</h3><p>Por WhatsApp, con tu nombre, el nombre de tu unidad educativa y tu número de celular.</p></div>
    <div class="paso"><em>2</em><h3>Recibe tu enlace</h3><p>Generamos tu colegio al instante y te enviamos un enlace propio.</p></div>
    <div class="paso"><em>3</em><h3>Pruébalo 14 días gratis</h3><p>Con todos los roles, entrando con un clic:</p><div class="roles"><span>Director</span><span>Profesor</span><span>Estudiante</span><span>Padre</span><span>Regente</span><span>Secretaría</span></div></div>
  </div>
</div></section>

<section class="cierre">
  <blockquote>La tecnología es el medio. El fin es una comunidad educativa que se entera a tiempo y actúa junta.</blockquote>
  <p>Un padre tranquilo, un profesor con tiempo y un director que decide con información.</p>
  <a class="btn grande" href="${wa}" target="_blank" rel="noopener"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg>Pide tu demo gratis</a>
  <div class="resp">Te respondemos por WhatsApp</div>
</section>

</main>

<footer class="pie"><div class="pie-in">
  <span class="marca"><i><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 2 9 2 12 0v-5M22 10v6"/></svg></i>Gestión Educativa</span>
  <span>Santa Cruz, Bolivia</span>
</div></footer>

<a class="wa-flot" href="${wa}" target="_blank" rel="noopener" aria-label="Escríbenos por WhatsApp"><svg width="30" height="30" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg></a>

`
  document.body.appendChild(raiz)
  activar(raiz)
  // Llega desde "Ver todo lo que incluye" (/#modulos): la sección se crea con JS, así que se ubica a mano
  if (location.hash) requestAnimationFrame(() => raiz.querySelector(location.hash)?.scrollIntoView())
}

function activar(raiz) {

  const obs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); obs.unobserve(e.target) } }), { threshold: .12 })
  raiz.querySelectorAll('.rev').forEach(el => obs.observe(el))

  const zona = raiz.querySelector('#zona-color')
  raiz.querySelector('#muestras').addEventListener('click', e => {
    const b = e.target.closest('.muestra'); if (!b) return
    raiz.querySelectorAll('.muestra').forEach(m => m.classList.toggle('act', m === b))
    zona.style.setProperty('--cc', b.dataset.c)
  })

  const URLS = ['director / configuración', 'familia / resumen', 'estudiante / mis-tareas', 'regente / porteria']
  const PIES = [
    '<b>Director:</b> configura todo el colegio. Trimestres, horarios de entrada y salida, criterios del Ser, carreras técnicas y entrega digital. Un trimestre cerrado ya no se puede modificar.',
    '<b>Padre de familia:</b> la hora de ingreso, notas por dimensión, asistencia, licencias, comunicados y mensualidades, en un solo lugar.',
    '<b>Estudiante:</b> sus tareas de todas las materias, las pendientes y las ya calificadas.',
    '<b>Portería:</b> el regente escanea la credencial con el celular. Funciona aun sin internet y avisa a la familia.'
  ]
  const apps = raiz.querySelectorAll('.app'), url = raiz.querySelector('#nave-url'), pie = raiz.querySelector('#pie-vista')
  function mostrar(i) {
    apps.forEach((a, k) => a.classList.toggle('on', k === i))
    raiz.querySelectorAll('.tab').forEach(t => t.classList.toggle('act', +t.dataset.i === i))
    url.textContent = 'gestion-educativa / ' + URLS[i]; pie.innerHTML = PIES[i]
  }
  raiz.querySelector('#tabs').addEventListener('click', e => { const t = e.target.closest('.tab'); if (t) mostrar(+t.dataset.i) })
  pie.innerHTML = PIES[0]

  // Escala las pantallas en anchos chicos para que se vean completas
  const vista = raiz.querySelector('#nave-vista')
  function escalar() { const w = vista.clientWidth; vista.style.setProperty('--z', w < 1060 ? (w / 1060).toFixed(3) : 1) }
  escalar(); window.addEventListener('resize', escalar)
}
