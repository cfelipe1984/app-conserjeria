// Cuadro de firma táctil. Usa Pointer Events (dedo, lápiz o mouse) en un <canvas>.
// La firma se exporta como PNG pequeño (fondo blanco) para guardarla junto al registro.

export function crearFirma(canvas, onCambio = () => {}) {
  const ctx = canvas.getContext('2d');
  let dibujando = false, hayTrazo = false, ultimo = null;

  function ajustar() {
    // Mantiene resolución nítida en pantallas retina sin perder el trazo existente.
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (!w || !h || (canvas.width === w && canvas.height === h)) return;
    const copia = hayTrazo ? ctx.getImageData(0, 0, canvas.width, canvas.height) : null;
    canvas.width = w; canvas.height = h;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    if (copia) ctx.putImageData(copia, 0, 0);
    ctx.lineWidth = 3 * dpr; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#111';
  }

  const punto = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  };

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    dibujando = true; ultimo = punto(e);
    // Un toque simple deja un punto visible
    ctx.beginPath(); ctx.arc(ultimo.x, ultimo.y, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fillStyle = '#111'; ctx.fill();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dibujando) return;
    e.preventDefault();
    const p = punto(e);
    ctx.beginPath(); ctx.moveTo(ultimo.x, ultimo.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    ultimo = p;
    if (!hayTrazo) { hayTrazo = true; onCambio(true); }
  });
  const fin = () => { dibujando = false; };
  canvas.addEventListener('pointerup', fin);
  canvas.addEventListener('pointercancel', fin);

  ajustar();
  window.addEventListener('resize', ajustar);

  return {
    ajustar,
    vacia: () => !hayTrazo,
    borrar() {
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      hayTrazo = false; onCambio(false);
    },
    // PNG reducido a 360 px de ancho: ~3-8 KB, suficiente para constancia visual.
    exportar() {
      const ancho = 360, alto = Math.round(ancho * canvas.height / canvas.width);
      const c = document.createElement('canvas');
      c.width = ancho; c.height = alto;
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, ancho, alto);
      x.drawImage(canvas, 0, 0, ancho, alto);
      return c.toDataURL('image/png');
    },
  };
}
