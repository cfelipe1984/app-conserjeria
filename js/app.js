import { CONFIG } from './config.js';
import {
  EMPRESAS, empresaPorId, contactosDesdeCSV, formatearTelefono, armarMensaje, linkWhatsApp,
  formatearRut, rutValido, fechaHora, soloHora, haceCuanto, diasDesde, nombreTurno, claveMes,
  nombreMes, mesDesplazado, resumenMensual, formatearDuracion, generarCSV, CABECERA_PAQUETES,
  filasPaquetes, CABECERA_TURNOS, filasTurnos,
} from './util.js';
import { guardarPaquete, listarPaquetes, guardarTurno, listarTurnos, borrarTodo, nuevoId } from './db.js';
import { crearFirma } from './signature.js';
import { cargarEjemplos } from './demo.js';

/* ============ Estado ============ */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sinTildes = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

let contactos = [];
let conserjes = [];
let paquetes = [];
let sesion = null; // { conserje, turnoId, inicio }
let vistaActual = 'ingreso';
let detalleId = null;
let mesReporte = claveMes(new Date().toISOString());
let busqueda = { pendientes: '', entregados: '' };
let firma = null;
const form = nuevoForm();

function nuevoForm() {
  return { empresa: null, detalleEmpresa: '', cantidad: 1, foto: null, contacto: null };
}
const limpiarForm = () => { Object.assign(form, nuevoForm()); localStorage.removeItem('borrador'); };

/* El navegador del teléfono puede recargar la página mientras está abierta la cámara (poca memoria).
   Por eso lo que el conserje va eligiendo se guarda aquí y se recupera al volver. */
function guardarBorrador() {
  const dato = { ...form, ts: Date.now() };
  try { localStorage.setItem('borrador', JSON.stringify(dato)); }
  catch { // si la foto no cabe, se guarda el resto
    try { localStorage.setItem('borrador', JSON.stringify({ ...dato, foto: null })); } catch { /* sin espacio */ }
  }
}
function recuperarBorrador() {
  try {
    const d = JSON.parse(localStorage.getItem('borrador'));
    if (!d || Date.now() - d.ts > CONFIG.horasMaxSesion * 3600e3) return false;
    Object.assign(form, nuevoForm(), { empresa: d.empresa, detalleEmpresa: d.detalleEmpresa || '', cantidad: d.cantidad || 1, foto: d.foto || null, contacto: d.contacto || null });
    return !!(d.empresa || d.foto || d.contacto);
  } catch { return false; }
}

/* ============ Utilidades de interfaz ============ */
let toastTimer;
function aviso(texto, ms = 3200) {
  const t = $('toast');
  t.textContent = texto; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

const logo = (e) => `<span class="logo-letra" style="background:${e.color}" aria-hidden="true">${esc(e.letra)}</span>`;

function fotoMini(p) {
  return p.foto
    ? `<img class="foto-mini" src="${p.foto}" alt="Foto del paquete">`
    : `<span class="foto-mini foto-vacia" aria-hidden="true">📦</span>`;
}

const pendientes = () => paquetes.filter((p) => p.estado === 'pendiente');

function actualizarBadge() {
  const n = pendientes().length;
  const b = $('badge-pend');
  b.textContent = n; b.hidden = n === 0;
  b.setAttribute('aria-label', `${n} pendientes`);
}

async function recargar() {
  paquetes = await listarPaquetes();
  actualizarBadge();
}

/* ============ Navegación ============ */
const TITULOS = {
  ingreso: 'Recepción', pendientes: 'Pendientes', entregados: 'Entregados',
  detalle: 'Paquete', reportes: 'Reportes', turno: 'Mi turno',
};

function ir(vista, { id = null, empujar = true } = {}) {
  vistaActual = vista;
  detalleId = id;
  if (empujar) history.pushState({ vista, id }, '');
  document.querySelectorAll('.vista').forEach((v) => { v.hidden = v.id !== `vista-${vista}`; });
  $('titulo-pantalla').textContent = TITULOS[vista];
  let tab = vista;
  if (vista === 'detalle') tab = paquetes.find((p) => p.id === id)?.estado === 'entregado' ? 'entregados' : 'pendientes';
  document.querySelectorAll('.tab').forEach((t) => {
    if (t.dataset.vista === tab) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
  });
  window.scrollTo(0, 0);
  ({
    ingreso: renderIngreso, pendientes: renderPendientes, entregados: renderEntregados,
    detalle: renderDetalle, reportes: renderReportes, turno: renderTurno,
  })[vista]();
}

window.addEventListener('popstate', (e) => {
  if (!sesion) return;
  const s = e.state || { vista: 'ingreso' };
  ir(s.vista, { id: s.id, empujar: false });
});

/* ============ Inicio de turno ============ */
let pinTemp = '';
let quienLogin = null;

function renderLogin() {
  $('app').hidden = true; $('login').hidden = false;
  $('login-titulo').hidden = false;
  $('login-nombres').hidden = false; $('login-pin').hidden = true;
  $('login-nombres').innerHTML = conserjes
    .map((c, i) => `<button class="btn" type="button" data-i="${i}">👤 ${esc(c.nombre)}</button>`).join('');
}

function pintarPin() {
  $('pin-puntos').innerHTML = Array.from({ length: 4 }, (_, i) =>
    `<span class="pin-punto ${i < pinTemp.length ? 'lleno' : ''}"></span>`).join('');
}

function montarTeclado() {
  const teclas = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'];
  $('pin-teclado').innerHTML = teclas.map((t) =>
    `<button class="btn ${/\d/.test(t) ? '' : 'accion'}" type="button" data-t="${t}" aria-label="${t === 'C' ? 'Borrar todo' : t === '⌫' ? 'Borrar último' : t}">${t}</button>`).join('');
}

$('login-nombres').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-i]');
  if (!b) return;
  quienLogin = conserjes[Number(b.dataset.i)];
  pinTemp = '';
  $('login-quien').textContent = quienLogin.nombre;
  $('login-titulo').hidden = true; $('login-nombres').hidden = true; $('login-pin').hidden = false;
  $('pin-error').hidden = true;
  pintarPin();
});

$('pin-volver').addEventListener('click', renderLogin);

$('pin-teclado').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-t]');
  if (!b) return;
  const t = b.dataset.t;
  $('pin-error').hidden = true;
  if (t === 'C') pinTemp = '';
  else if (t === '⌫') pinTemp = pinTemp.slice(0, -1);
  else if (pinTemp.length < 4) pinTemp += t;
  pintarPin();
  if (pinTemp.length === 4) {
    if (pinTemp === quienLogin.pin) await iniciarTurno(quienLogin.nombre);
    else { pinTemp = ''; setTimeout(pintarPin, 250); $('pin-error').hidden = false; }
  }
});

async function iniciarTurno(nombre) {
  const turno = { id: nuevoId(), conserje: nombre, inicio: new Date().toISOString(), fin: null };
  await guardarTurno(turno);
  sesion = { conserje: nombre, turnoId: turno.id, inicio: turno.inicio };
  localStorage.setItem('sesion', JSON.stringify(sesion));
  $('login').hidden = true;
  entrarApp();
}

async function cerrarTurno(auto = false) {
  const turnos = await listarTurnos();
  const t = turnos.find((x) => x.id === sesion.turnoId);
  if (t && !t.fin) {
    t.fin = auto ? new Date(new Date(t.inicio).getTime() + 8 * 3600e3).toISOString() : new Date().toISOString();
    t.finAuto = auto;
    await guardarTurno(t);
  }
  sesion = null;
  localStorage.removeItem('sesion');
}

function entrarApp(restaurar = false) {
  $('app').hidden = false;
  $('usuario-nombre').textContent = sesion.conserje;
  const recuperado = restaurar && recuperarBorrador();
  if (!recuperado) limpiarForm();
  history.replaceState({ vista: 'ingreso' }, '');
  ir('ingreso', { empujar: false });
  if (recuperado) revisarRecargaPorCamara();
}

/* ============ Ingreso ============ */
function faltantes() {
  const f = [];
  if (!form.empresa) f.push('la empresa');
  if (!form.foto) f.push('la foto');
  if (!form.contacto) f.push('el depto');
  return f;
}

function mensajeActual() {
  if (!form.contacto || !form.empresa) return '';
  return armarMensaje({
    nombre: form.contacto.nombre, empresa: empresaPorId(form.empresa),
    cantidad: form.cantidad, detalleEmpresa: form.detalleEmpresa,
  });
}

function htmlPreview() {
  const c = form.contacto;
  if (!c) return `<div class="preview"><small>Mensaje para el vecino</small>Aquí verás el mensaje cuando elijas empresa y depto.</div>`;
  if (!c.telefono) return `<div class="preview alerta">⚠ ${esc(c.nombre)} no tiene un teléfono válido. Se registra el paquete, pero hay que avisar de otra forma.</div>`;
  const msg = form.empresa ? esc(mensajeActual()) : 'Elige la empresa para ver el mensaje.';
  return `<div class="preview"><small>Para ${esc(c.nombre)} · ${esc(formatearTelefono(c.telefono))}</small>${msg}</div>`;
}

function renderIngreso() {
  const v = $('vista-ingreso');
  const emp = form.empresa;
  const falta = faltantes();
  v.innerHTML = `
    <div class="${emp ? 'paso-ok' : ''}">
      <h2 class="paso-titulo"><span class="paso-check" aria-hidden="true">✓</span> ¿De qué empresa?</h2>
      <div class="grid-empresas" role="group" aria-label="Empresa">
        ${EMPRESAS.map((e) => `
          <button class="empresa" type="button" data-emp="${e.id}" aria-pressed="${emp === e.id}">
            ${logo(e)}<span>${esc(e.nombre)}</span><span class="tilde" aria-hidden="true">✔</span>
          </button>`).join('')}
      </div>
      ${emp === 'otro' ? `
        <div style="margin-top:.6rem">
          <label class="etiqueta" for="otro-nombre">¿Cuál empresa? (opcional)</label>
          <input id="otro-nombre" class="campo" type="text" maxlength="40" value="${esc(form.detalleEmpresa)}" placeholder="Ej: Falabella">
        </div>` : ''}
    </div>

    <div>
      <h2 class="paso-titulo"><span class="paso-check" aria-hidden="true" style="background:var(--verde);border-color:var(--verde);color:#fff">✓</span> ¿Cuántos paquetes?</h2>
      <div class="caja cantidad" style="margin-top:.6rem">
        <button class="btn" type="button" id="cant-menos" aria-label="Uno menos" ${form.cantidad <= 1 ? 'disabled' : ''}>−</button>
        <strong aria-live="polite">${form.cantidad}</strong>
        <button class="btn" type="button" id="cant-mas" aria-label="Uno más" ${form.cantidad >= 20 ? 'disabled' : ''}>+</button>
      </div>
    </div>

    <div class="${form.foto ? 'paso-ok' : ''}">
      <h2 class="paso-titulo"><span class="paso-check" aria-hidden="true">✓</span> Foto del paquete</h2>
      ${form.foto ? `
        <div class="caja ok">
          <img class="foto-mini" src="${form.foto}" alt="Foto tomada del paquete">
          <span class="caja-texto">Foto tomada</span>
          <button class="btn btn-mini" id="foto-repetir" type="button">📷 Repetir</button>
        </div>` : `
        <button class="caja" id="foto-tomar" type="button" style="width:100%;cursor:pointer;margin-top:.6rem">
          <span class="foto-mini foto-vacia" aria-hidden="true">📷</span>
          <span class="caja-texto" style="color:var(--azul-osc)">Tomar foto</span>
        </button>`}
      <input id="foto-input" type="file" accept="image/*" capture="environment" hidden>
    </div>

    <div class="${form.contacto ? 'paso-ok' : ''}">
      <h2 class="paso-titulo"><span class="paso-check" aria-hidden="true">✓</span> ¿Para qué depto?</h2>
      <button class="caja ${form.contacto ? 'ok' : ''}" id="elegir-depto" type="button" style="width:100%;cursor:pointer;margin-top:.6rem">
        <span aria-hidden="true" style="font-size:1.8rem">🏠</span>
        ${form.contacto
          ? `<span class="caja-texto">Depto ${esc(form.contacto.depto)} · ${esc(form.contacto.nombre)}</span><span class="btn btn-mini" style="pointer-events:none">Cambiar</span>`
          : `<span class="caja-texto" style="color:var(--azul-osc)">Elegir depto</span>`}
      </button>
    </div>

    <div id="preview-zona">${htmlPreview()}</div>

    <button class="btn btn-enviar" id="enviar" type="button" ${falta.length ? 'disabled' : ''}>ENVIAR</button>
    <p class="ayuda" id="falta-texto" ${falta.length ? '' : 'hidden'} style="text-align:center">${falta.length ? 'Falta: ' + falta.join(', ') : ''}</p>
  `;
}

const vIngreso = $('vista-ingreso');

function refrescarEnvio() {
  const falta = faltantes();
  $('enviar').disabled = falta.length > 0;
  const t = $('falta-texto');
  t.hidden = falta.length === 0;
  t.textContent = falta.length ? 'Falta: ' + falta.join(', ') : '';
  $('preview-zona').innerHTML = htmlPreview();
}

vIngreso.addEventListener('click', async (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.emp) { form.empresa = t.dataset.emp; guardarBorrador(); renderIngreso(); }
  else if (t.id === 'cant-menos') { form.cantidad = Math.max(1, form.cantidad - 1); guardarBorrador(); renderIngreso(); }
  else if (t.id === 'cant-mas') { form.cantidad = Math.min(20, form.cantidad + 1); guardarBorrador(); renderIngreso(); }
  else if (t.id === 'foto-tomar' || t.id === 'foto-repetir') await tomarFoto();
  else if (t.id === 'elegir-depto') abrirPicker();
  else if (t.id === 'enviar') await enviarPaquete(t);
});

vIngreso.addEventListener('input', (e) => {
  if (e.target.id === 'otro-nombre') { form.detalleEmpresa = e.target.value; guardarBorrador(); $('preview-zona').innerHTML = htmlPreview(); }
});

vIngreso.addEventListener('change', async (e) => {
  if (e.target.id !== 'foto-input' || !e.target.files[0]) return;
  try {
    form.foto = await reducirFoto(e.target.files[0]);
    localStorage.removeItem('fotoPendiente');
    guardarBorrador();
    renderIngreso();
  } catch {
    aviso('No se pudo leer la foto. Intenta de nuevo.');
  }
});

/* ---------- Cámara ----------
   Por defecto se usa la cámara del teléfono (la más simple y la que menos permisos pide).
   Si al volver de ella la página se había recargado, la próxima vez se usa una cámara dentro de la
   propia app, que no abandona la página. Eso exige HTTPS (GitHub Pages lo tiene). */
const camaraInternaPosible = () => window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
// En Android (donde el navegador suele recargar la página al abrir la cámara) se usa desde el primer intento.
// En el resto se activa solo si se detecta una recarga. El botón "Usar la cámara del teléfono" lo desactiva.
const esAndroid = () => /Android/i.test(navigator.userAgent);
const usarCamaraInterna = () => {
  const pref = localStorage.getItem('camaraInterna');
  return camaraInternaPosible() && (pref === '1' || (pref === null && esAndroid()));
};

async function tomarFoto() {
  if (usarCamaraInterna() && await abrirCamara()) return;
  localStorage.setItem('fotoPendiente', String(Date.now()));
  $('foto-input').click();
}

// Si la página vuelve a cargar con una foto "pendiente", la cámara del teléfono la había recargado.
function revisarRecargaPorCamara() {
  const t = Number(localStorage.getItem('fotoPendiente'));
  if (!t) return;
  localStorage.removeItem('fotoPendiente');
  if (Date.now() - t > 10 * 60e3) return;
  if (camaraInternaPosible()) {
    localStorage.setItem('camaraInterna', '1');
    aviso('Guardé lo que habías elegido. Toca "Tomar foto" otra vez: ahora se abrirá la cámara dentro de la app.', 9000);
  } else {
    aviso('Guardé lo que habías elegido. Falta tomar la foto.', 9000);
  }
}

// Si el teléfono NO recargó la página, se cancela la bandera poco después de volver.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') setTimeout(() => localStorage.removeItem('fotoPendiente'), 4000);
});

let camStream = null;
async function abrirCamara() {
  try {
    camStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false,
    });
  } catch { return false; }
  const v = $('cam-video');
  v.srcObject = camStream;
  $('camara').hidden = false;
  try { await v.play(); } catch { /* algunos navegadores arrancan solos */ }
  $('cam-sacar').focus();
  return true;
}
function cerrarCamara() {
  camStream?.getTracks().forEach((t) => t.stop());
  camStream = null; $('cam-video').srcObject = null; $('camara').hidden = true;
}
$('cam-cancelar').addEventListener('click', cerrarCamara);
$('cam-usar-telefono').addEventListener('click', () => {
  localStorage.setItem('camaraInterna', '0'); cerrarCamara(); tomarFoto();
});
$('cam-sacar').addEventListener('click', () => {
  const v = $('cam-video');
  if (!v.videoWidth) { aviso('La cámara aún no está lista. Espera un segundo.'); return; }
  const k = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  form.foto = c.toDataURL('image/jpeg', 0.7);
  guardarBorrador();
  cerrarCamara();
  renderIngreso();
});

// Reduce la foto a 960 px y JPEG 70 %: ~80-150 KB en vez de 3-6 MB.
async function reducirFoto(archivo, max = 960) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.7);
  } finally { URL.revokeObjectURL(url); }
}

async function enviarPaquete(boton) {
  if (faltantes().length) return;
  boton.disabled = true; // evita doble toque
  const c = form.contacto;
  const p = {
    id: nuevoId(),
    empresa: form.empresa, detalleEmpresa: form.empresa === 'otro' ? form.detalleEmpresa.trim() : '',
    cantidad: form.cantidad,
    depto: c.depto, nombre: c.nombre, telefono: c.telefono,
    foto: form.foto,
    recibidoEn: new Date().toISOString(), recibidoPor: sesion.conserje, turnoId: sesion.turnoId,
    estado: 'pendiente',
    entregadoEn: null, entregadoPor: null, retiraNombre: null, retiraRut: null, firma: null,
  };
  try {
    await guardarPaquete(p);
  } catch {
    boton.disabled = false;
    aviso('No se pudo guardar. Revisa el espacio del teléfono.');
    return;
  }
  await recargar();
  const msg = armarMensaje({ nombre: p.nombre, empresa: empresaPorId(p.empresa), cantidad: p.cantidad, detalleEmpresa: p.detalleEmpresa });
  mostrarExito(p, msg);
  limpiarForm();
  renderIngreso();
}

function mostrarExito(p, msg) {
  $('exito-texto').textContent = `Depto ${p.depto} · ${p.nombre}`;
  const a = $('exito-wsp');
  if (p.telefono) { a.hidden = false; a.href = linkWhatsApp(p.telefono, msg); }
  else { a.hidden = true; $('exito-texto').textContent += ' · sin teléfono válido: avisar de otra forma'; }
  $('exito').hidden = false;
  (p.telefono ? a : $('exito-listo')).focus();
}
$('exito-listo').addEventListener('click', () => { $('exito').hidden = true; window.scrollTo(0, 0); });

/* ---------- Selector de depto ---------- */
function abrirPicker() {
  $('picker').hidden = false;
  $('picker-buscar').value = '';
  pintarPicker('');
  $('picker-buscar').focus();
}
function cerrarPicker() { $('picker').hidden = true; }

function pintarPicker(q) {
  const n = sinTildes(q.trim());
  const lista = n
    ? contactos.filter((c) => c.depto.startsWith(n) || sinTildes(c.nombre).includes(n) || c.depto.includes(n))
    : contactos;
  $('picker-lista').innerHTML = lista.length
    ? lista.map((c) => `
        <button class="tarjeta" type="button" data-i="${contactos.indexOf(c)}">
          <span class="tarjeta-depto">🏠 Depto ${esc(c.depto)}</span>
          <span class="tarjeta-sub">${esc(c.nombre)}${c.telefono ? '' : ' · ⚠ sin teléfono'}</span>
        </button>`).join('')
    : `<p class="picker-aviso">No encontré ese depto. Prueba con otro número o nombre.</p>`;
}

$('picker-buscar').addEventListener('input', (e) => pintarPicker(e.target.value));
$('picker-cerrar').addEventListener('click', cerrarPicker);
$('picker-lista').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-i]');
  if (!b) return;
  form.contacto = contactos[Number(b.dataset.i)];
  guardarBorrador();
  cerrarPicker();
  renderIngreso();
});

/* ============ Listas ============ */
function estadoEspera(p) {
  const d = diasDesde(p.recibidoEn);
  const clase = d >= CONFIG.diasMuyAtrasado ? 'muy-atrasado' : d >= CONFIG.diasAtrasado ? 'atrasado' : '';
  const icono = clase === 'muy-atrasado' ? '🔴' : clase === 'atrasado' ? '🟠' : '🕒';
  return { clase, texto: `${icono} Llegó ${haceCuanto(p.recibidoEn)}` };
}

function tarjeta(p, entregado) {
  const emp = empresaPorId(p.empresa);
  const nombreEmp = p.empresa === 'otro' && p.detalleEmpresa ? p.detalleEmpresa : emp.nombre;
  const cant = p.cantidad > 1 ? ` · ${p.cantidad} paquetes` : '';
  const est = entregado
    ? { clase: 'entregado', texto: `✅ Retiró ${p.retiraNombre.split(' ')[0]} · ${fechaHora(p.entregadoEn)}` }
    : estadoEspera(p);
  return `
    <button class="tarjeta ${entregado ? '' : est.clase}" type="button" data-id="${p.id}">
      <span class="tarjeta-fila">
        ${fotoMini(p)}
        <span class="tarjeta-info">
          <span class="tarjeta-depto">Depto ${esc(p.depto)} · ${esc(p.nombre)}</span><br>
          <span class="tarjeta-sub">${esc(nombreEmp)}${cant}</span><br>
          <span class="etiqueta-estado ${est.clase}">${esc(est.texto)}</span>
        </span>
      </span>
    </button>`;
}

function coincide(p, q) {
  const n = sinTildes(q.trim());
  return !n || p.depto.startsWith(n) || sinTildes(p.nombre).includes(n);
}

function armarLista(clave) {
  const entregado = clave === 'entregados';
  const v = $(`vista-${clave}`);
  v.innerHTML = `
    <label class="sr-only" for="buscar-${clave}">Buscar por depto o nombre</label>
    <input id="buscar-${clave}" class="campo" type="search" placeholder="🔍 Buscar depto o nombre" value="${esc(busqueda[clave])}" autocomplete="off">
    <div id="lista-${clave}" class="vista-lista"></div>`;
  const pintar = () => {
    let items = paquetes.filter((p) => (p.estado === 'entregado') === entregado && coincide(p, busqueda[clave]));
    items = entregado
      ? items.sort((a, b) => b.entregadoEn.localeCompare(a.entregadoEn)).slice(0, 100)
      : items.sort((a, b) => a.recibidoEn.localeCompare(b.recibidoEn)); // los más antiguos primero
    $(`lista-${clave}`).innerHTML = items.length
      ? items.map((p) => tarjeta(p, entregado)).join('<div style="height:.6rem"></div>')
      : `<div class="vacio"><span class="ico" aria-hidden="true">${entregado ? '📭' : '🎉'}</span>${busqueda[clave] ? 'No hay resultados' : entregado ? 'Aún no hay entregas' : 'No hay paquetes pendientes'}</div>`;
  };
  pintar();
  $(`buscar-${clave}`).addEventListener('input', (e) => { busqueda[clave] = e.target.value; pintar(); });
  $(`lista-${clave}`).addEventListener('click', (e) => {
    const b = e.target.closest('button[data-id]');
    if (b) ir('detalle', { id: b.dataset.id });
  });
}
const renderPendientes = () => armarLista('pendientes');
const renderEntregados = () => armarLista('entregados');

/* ============ Detalle y entrega ============ */
function renderDetalle() {
  const p = paquetes.find((x) => x.id === detalleId);
  const v = $('vista-detalle');
  if (!p) { ir('pendientes', { empujar: false }); return; }
  const emp = empresaPorId(p.empresa);
  const nombreEmp = p.empresa === 'otro' && p.detalleEmpresa ? `Otro: ${p.detalleEmpresa}` : emp.nombre;
  const entregado = p.estado === 'entregado';
  const msg = armarMensaje({ nombre: p.nombre, empresa: emp, cantidad: p.cantidad || 1, detalleEmpresa: p.detalleEmpresa });

  v.innerHTML = `
    <button class="btn btn-sec btn-chico" id="volver" type="button" style="width:auto">← Volver</button>
    ${p.foto ? `<img class="foto-grande" src="${p.foto}" alt="Foto del paquete">` : ''}
    <div class="detalle-datos"><dl>
      <dt>Depto</dt><dd>${esc(p.depto)}</dd>
      <dt>Para</dt><dd>${esc(p.nombre)}</dd>
      <dt>Teléfono</dt><dd>${esc(formatearTelefono(p.telefono)) || '—'}</dd>
      <dt>Empresa</dt><dd>${esc(nombreEmp)}</dd>
      <dt>Cantidad</dt><dd>${p.cantidad || 1}</dd>
      <dt>Llegó</dt><dd>${fechaHora(p.recibidoEn)}</dd>
      <dt>Recibió</dt><dd>${esc(p.recibidoPor)}</dd>
      ${entregado ? `
        <dt>Entregado</dt><dd>${fechaHora(p.entregadoEn)}</dd>
        <dt>Entregó</dt><dd>${esc(p.entregadoPor)}</dd>
        <dt>Retiró</dt><dd>${esc(p.retiraNombre)}</dd>
        <dt>RUT</dt><dd>${esc(p.retiraRut)}</dd>` : ''}
    </dl></div>
    ${entregado ? `
      <div class="bloque"><h3>Firma</h3>
        ${p.firma ? `<img class="firma-img" src="${p.firma}" alt="Firma de quien retiró">` : '<p class="ayuda">Sin firma (dato de ejemplo).</p>'}
      </div>` : `
      ${p.telefono ? `<a class="btn btn-wsp" target="_blank" rel="noopener" href="${esc(linkWhatsApp(p.telefono, msg))}">💬 Avisar otra vez por WhatsApp</a>` : ''}
      <h2 class="paso-titulo">Entregar paquete</h2>
      <div>
        <label class="etiqueta" for="ret-nombre">Nombre de quien retira</label>
        <input id="ret-nombre" class="campo" type="text" autocomplete="off" maxlength="60" placeholder="Nombre y apellido">
        <button class="btn btn-mini" id="es-destinatario" type="button" style="margin-top:.5rem">Es ${esc(p.nombre.split(' ')[0])} (el destinatario)</button>
      </div>
      <div>
        <label class="etiqueta" for="ret-rut">RUT de quien retira</label>
        <input id="ret-rut" class="campo" type="text" inputmode="text" autocapitalize="characters" autocomplete="off" maxlength="12" placeholder="12.345.678-5">
        <p class="error" id="rut-error" hidden>El RUT no es válido. Revisa el número y el dígito final.</p>
      </div>
      <div>
        <span class="etiqueta" id="firma-etq">Firma (con el dedo)</span>
        <div class="firma-caja"><canvas id="firma" class="firma-canvas" role="img" aria-labelledby="firma-etq"></canvas></div>
        <div class="firma-pie"><span class="ayuda">Firma dentro del recuadro</span><button class="btn btn-mini" id="firma-borrar" type="button">🧽 Borrar firma</button></div>
      </div>
      <button class="btn btn-enviar" id="confirmar" type="button" disabled>CONFIRMAR ENTREGA</button>
      <p class="ayuda" id="falta-entrega" style="text-align:center"></p>`}
  `;
  if (!entregado) montarEntrega(p);
}

$('vista-detalle').addEventListener('click', (e) => {
  if (e.target.closest('#volver')) history.back();
});

function montarEntrega(p) {
  const nombre = $('ret-nombre'), rut = $('ret-rut'), btn = $('confirmar');
  firma = crearFirma($('firma'), validar);
  function validar() {
    const falta = [];
    if (nombre.value.trim().length < 3) falta.push('el nombre');
    const rutOk = rutValido(rut.value);
    if (!rutOk) falta.push('un RUT válido');
    if (firma.vacia()) falta.push('la firma');
    btn.disabled = falta.length > 0;
    $('falta-entrega').textContent = falta.length ? 'Falta: ' + falta.join(', ') : '';
    return rutOk;
  }
  nombre.addEventListener('input', validar);
  rut.addEventListener('input', () => {
    rut.value = formatearRut(rut.value);
    $('rut-error').hidden = true; rut.classList.remove('mal');
    validar();
  });
  rut.addEventListener('blur', () => {
    const malo = rut.value.length > 0 && !rutValido(rut.value);
    $('rut-error').hidden = !malo; rut.classList.toggle('mal', malo);
  });
  $('es-destinatario').addEventListener('click', () => { nombre.value = p.nombre; validar(); rut.focus(); });
  $('firma-borrar').addEventListener('click', () => firma.borrar());
  btn.addEventListener('click', async () => {
    if (btn.disabled) return;
    btn.disabled = true;
    Object.assign(p, {
      estado: 'entregado', entregadoEn: new Date().toISOString(), entregadoPor: sesion.conserje,
      retiraNombre: nombre.value.trim(), retiraRut: rut.value, firma: firma.exportar(),
    });
    try { await guardarPaquete(p); } catch { btn.disabled = false; aviso('No se pudo guardar la entrega.'); return; }
    await recargar();
    aviso('✅ Entrega registrada');
    history.replaceState({ vista: 'pendientes' }, '');
    ir('pendientes', { empujar: false });
  });
  validar();
}

/* ============ Reportes ============ */
function renderReportes() {
  const r = resumenMensual(paquetes, mesReporte);
  const maxE = Math.max(1, ...r.porEmpresa.map((x) => x.n));
  const filas = (arr, vacio = 'Sin datos este mes') => arr.length ? arr : [{ vacio }];
  $('vista-reportes').innerHTML = `
    <div class="selector-mes">
      <button class="btn" id="mes-ant" type="button" aria-label="Mes anterior">◀</button>
      <strong>${esc(nombreMes(mesReporte))}</strong>
      <button class="btn" id="mes-sig" type="button" aria-label="Mes siguiente">▶</button>
    </div>
    <div class="cifras">
      <div class="cifra"><b>${r.totalRecibidos}</b><span>Paquetes recibidos</span></div>
      <div class="cifra"><b>${r.totalEntregados}</b><span>Paquetes entregados</span></div>
      <div class="cifra"><b>${r.pendientesHoy}</b><span>Pendientes ahora</span></div>
      <div class="cifra"><b>${formatearDuracion(r.promedioHoras)}</b><span>Tiempo promedio hasta el retiro</span></div>
    </div>
    <div class="bloque"><h3>Por empresa</h3>
      <table class="tabla">${filas(r.porEmpresa).map((x) => x.vacio ? `<tr><td>${x.vacio}</td></tr>` :
        `<tr><td>${esc(x.clave)}<div class="barra"><i style="width:${Math.round(x.n / maxE * 100)}%"></i></div></td><td>${x.n}</td></tr>`).join('')}</table></div>
    <div class="bloque"><h3>Por conserje</h3>
      <table class="tabla"><tr><th>Nombre</th><th>Recibió / Entregó</th></tr>${filas(r.porConserje).map((x) => x.vacio ? `<tr><td colspan="2">${x.vacio}</td></tr>` :
        `<tr><td>${esc(x.conserje)}</td><td>${x.recibidos} / ${x.entregados}</td></tr>`).join('')}</table></div>
    <div class="bloque"><h3>Deptos con más paquetes</h3>
      <table class="tabla">${filas(r.porDepto).map((x) => x.vacio ? `<tr><td>${x.vacio}</td></tr>` :
        `<tr><td>Depto ${esc(x.clave)}</td><td>${x.n}</td></tr>`).join('')}</table></div>
    <button class="btn" id="csv-paquetes" type="button">⬇ Descargar paquetes del mes</button>
    <button class="btn btn-sec" id="csv-turnos" type="button">⬇ Descargar turnos del mes</button>
    <p class="ayuda">Los archivos se abren en Excel o Google Sheets.</p>
    <div class="zona-prueba">
      <h3>🧪 Herramientas de prueba</h3>
      <button class="btn btn-sec btn-chico" id="demo-cargar" type="button">Cargar paquetes de ejemplo</button>
      <button class="btn btn-peligro btn-chico" id="demo-borrar" type="button">Borrar todos los datos de este teléfono</button>
    </div>`;
}

$('vista-reportes').addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'mes-ant') { mesReporte = mesDesplazado(mesReporte, -1); renderReportes(); }
  else if (b.id === 'mes-sig') { mesReporte = mesDesplazado(mesReporte, 1); renderReportes(); }
  else if (b.id === 'csv-paquetes') {
    const delMes = paquetes.filter((p) => claveMes(p.recibidoEn) === mesReporte || (p.entregadoEn && claveMes(p.entregadoEn) === mesReporte));
    await descargar(`paquetes-${mesReporte}.csv`, generarCSV(CABECERA_PAQUETES, filasPaquetes(delMes)));
  } else if (b.id === 'csv-turnos') {
    const ts = (await listarTurnos()).filter((t) => claveMes(t.inicio) === mesReporte);
    await descargar(`turnos-${mesReporte}.csv`, generarCSV(CABECERA_TURNOS, filasTurnos(ts)));
  } else if (b.id === 'demo-cargar') {
    b.disabled = true;
    await cargarEjemplos(contactos, conserjes);
    await recargar(); renderReportes(); aviso('Paquetes de ejemplo cargados');
  } else if (b.id === 'demo-borrar') {
    if (!confirm('¿Borrar TODOS los paquetes y turnos guardados en este teléfono? Esto no se puede deshacer.')) return;
    await borrarTodo();
    sesion = null; localStorage.removeItem('sesion');
    await recargar(); renderLogin();
  }
});

async function descargar(nombre, texto) {
  const archivo = new File([texto], nombre, { type: 'text/csv' });
  const tactil = matchMedia('(pointer: coarse)').matches;
  if (tactil && navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo], title: nombre }); return; } catch (err) { if (err.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(archivo);
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* ============ Mi turno ============ */
function renderTurno() {
  const desde = new Date(sesion.inicio);
  const horas = (Date.now() - desde.getTime()) / 3600e3;
  const mios = paquetes.filter((p) => p.turnoId === sesion.turnoId);
  const entreg = paquetes.filter((p) => p.entregadoPor === sesion.conserje && p.entregadoEn && new Date(p.entregadoEn) >= desde);
  $('vista-turno').innerHTML = `
    <div class="detalle-datos"><dl>
      <dt>Conserje</dt><dd>${esc(sesion.conserje)}</dd>
      <dt>Turno</dt><dd>${nombreTurno(sesion.inicio)}</dd>
      <dt>Inició</dt><dd>${fechaHora(sesion.inicio)}</dd>
      <dt>Lleva</dt><dd>${formatearDuracion(horas)}</dd>
      <dt>Recibió</dt><dd>${mios.reduce((a, p) => a + (p.cantidad || 1), 0)} paquetes</dd>
      <dt>Entregó</dt><dd>${entreg.reduce((a, p) => a + (p.cantidad || 1), 0)} paquetes</dd>
    </dl></div>
    <button class="btn btn-peligro" id="terminar" type="button">🚪 Terminar turno</button>
    <button class="btn btn-sec" id="turno-volver" type="button">← Volver</button>`;
}
$('vista-turno').addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'turno-volver') history.back();
  if (b.id === 'terminar') {
    if (!confirm('¿Terminar tu turno? Tendrás que ingresar tu PIN para volver a entrar.')) return;
    await cerrarTurno();
    renderLogin();
  }
});

/* ============ Cabecera y tamaño de letra ============ */
$('btn-usuario').addEventListener('click', () => ir('turno'));
$('btn-reportes').addEventListener('click', () => ir('reportes'));
document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => ir(t.dataset.vista)));

function aplicarTamano(n) {
  document.documentElement.classList.remove('sz-1', 'sz-2', 'sz-3');
  document.documentElement.classList.add(`sz-${n}`);
}
let tam = Number(localStorage.getItem('sz')) || 1;
aplicarTamano(tam);
$('btn-texto').addEventListener('click', () => {
  tam = tam % 3 + 1;
  localStorage.setItem('sz', tam);
  aplicarTamano(tam);
  aviso(['Letra normal', 'Letra grande', 'Letra muy grande'][tam - 1]);
});

/* ============ Arranque ============ */
async function cargarDatos() {
  const [csv, cons] = await Promise.all([
    fetch(CONFIG.archivoDeptos).then((r) => { if (!r.ok) throw new Error('deptos'); return r.text(); }),
    fetch(CONFIG.archivoConserjes).then((r) => { if (!r.ok) throw new Error('conserjes'); return r.json(); }),
  ]);
  const { contactos: c, avisos } = contactosDesdeCSV(csv);
  if (avisos.length) console.warn('Avisos del archivo de deptos:\n' + avisos.join('\n'));
  contactos = c.sort((a, b) => a.depto.localeCompare(b.depto, 'es', { numeric: true }));
  conserjes = cons;
}

async function iniciar() {
  try {
    await cargarDatos();
    await recargar();
  } catch (err) {
    document.body.innerHTML = '<p style="padding:1.5rem;font:700 1.2rem sans-serif">No se pudieron cargar los datos. Revisa la conexión y abre la app otra vez.</p>';
    console.error(err);
    return;
  }
  montarTeclado();
  try { sesion = JSON.parse(localStorage.getItem('sesion')); } catch { sesion = null; }
  if (sesion && (Date.now() - new Date(sesion.inicio).getTime()) / 3600e3 > CONFIG.horasMaxSesion) await cerrarTurno(true);
  if (sesion) entrarApp(true); else renderLogin();
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW', e)));
}
iniciar();
