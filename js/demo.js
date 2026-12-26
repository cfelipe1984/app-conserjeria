// Datos de prueba para ver pendientes, entregados y reportes sin tener que ingresar todo a mano.
import { EMPRESAS, empresaPorId } from './util.js';
import { guardarPaquete, guardarTurno, nuevoId } from './db.js';

// Foto de ejemplo dibujada en un canvas (no hay fotos reales en el repositorio).
export function fotoEjemplo(empresaId) {
  const e = empresaPorId(empresaId);
  const c = document.createElement('canvas');
  c.width = 320; c.height = 240;
  const x = c.getContext('2d');
  x.fillStyle = '#e8dcc8'; x.fillRect(0, 0, 320, 240);
  x.fillStyle = e.color; x.fillRect(0, 0, 320, 52);
  x.fillStyle = '#fff'; x.font = 'bold 30px sans-serif'; x.textBaseline = 'middle';
  x.fillText(e.nombre, 14, 27);
  x.font = '110px sans-serif'; x.textAlign = 'center'; x.fillText('📦', 160, 150);
  return c.toDataURL('image/jpeg', 0.6);
}

const RETIRAN = [['Rosa Muñoz', '12.345.678-5'], ['Andrés Silva', '9.876.543-3'], ['Camila Soto', '16.432.109-7']];

// Crea ~40 paquetes repartidos en los últimos 45 días. Algunos quedan pendientes.
export async function cargarEjemplos(contactos, conserjes) {
  const ahora = Date.now();
  const ids = EMPRESAS.map((e) => e.id);
  const nombres = conserjes.map((c) => c.nombre);
  await guardarTurno({ id: nuevoId(), conserje: nombres[0], inicio: new Date(ahora - 3600e3).toISOString(), fin: null, demo: true });

  for (let i = 0; i < 40; i++) {
    const contacto = contactos[(i * 7 + 3) % contactos.length];
    const empresa = ids[(i * 3) % ids.length];
    const diasAtras = Math.floor((i / 40) * 45);
    const recibido = new Date(ahora - diasAtras * 86400e3 - ((i * 37) % 600) * 60e3);
    const entregado = i % 4 !== 0 && diasAtras > 0;
    const [rn, rr] = RETIRAN[i % RETIRAN.length];
    await guardarPaquete({
      id: nuevoId(),
      empresa, detalleEmpresa: '', cantidad: (i % 6 === 0) ? 2 : 1,
      depto: contacto.depto, nombre: contacto.nombre, telefono: contacto.telefono,
      foto: fotoEjemplo(empresa),
      recibidoEn: recibido.toISOString(), recibidoPor: nombres[i % nombres.length],
      estado: entregado ? 'entregado' : 'pendiente',
      entregadoEn: entregado ? new Date(recibido.getTime() + (2 + (i % 40)) * 3600e3).toISOString() : null,
      entregadoPor: entregado ? nombres[(i + 1) % nombres.length] : null,
      retiraNombre: entregado ? rn : null, retiraRut: entregado ? rr : null, firma: null,
      demo: true,
    });
  }
}
