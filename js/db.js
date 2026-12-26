// Almacenamiento local (IndexedDB). En la etapa 2 se reemplaza/complementa con Google Sheets.
// Mantener esta interfaz pequeña facilita cambiar el backend sin tocar la interfaz.

const NOMBRE = 'conserjeria';
const VERSION = 1;
let _db;

function abrir() {
  if (_db) return Promise.resolve(_db);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(NOMBRE, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('paquetes', { keyPath: 'id' });
      db.createObjectStore('turnos', { keyPath: 'id' });
    };
    req.onsuccess = () => { _db = req.result; resolve(_db); };
    req.onerror = () => reject(req.error);
  });
}

async function tx(store, modo, fn) {
  const db = await abrir();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, modo);
    const s = t.objectStore(store);
    const r = fn(s);
    t.oncomplete = () => resolve(r && 'result' in r ? r.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const guardarPaquete = (p) => tx('paquetes', 'readwrite', (s) => s.put(p));
export const listarPaquetes = () => tx('paquetes', 'readonly', (s) => s.getAll());
export const guardarTurno = (t) => tx('turnos', 'readwrite', (s) => s.put(t));
export const listarTurnos = () => tx('turnos', 'readonly', (s) => s.getAll());

export async function borrarTodo() {
  await tx('paquetes', 'readwrite', (s) => s.clear());
  await tx('turnos', 'readwrite', (s) => s.clear());
}

export const nuevoId = () =>
  (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
