// Funciones puras: sin DOM, sin red. Se prueban con `npm test`.

export const EMPRESAS = [
  { id: "fedex", nombre: "Fedex", letra: "F", color: "#4d148c" },
  { id: "mercadolibre", nombre: "Mercado Libre", letra: "M", color: "#b58900" },
  { id: "amazon", nombre: "Amazon", letra: "a", color: "#d9650b" },
  { id: "correos", nombre: "Correos de Chile", letra: "C", color: "#1d4fc4" },
  { id: "chilexpress", nombre: "Chilexpress", letra: "X", color: "#c8102e" },
  { id: "starken", nombre: "Starken", letra: "S", color: "#1a7f37" },
  { id: "dhl", nombre: "DHL", letra: "D", color: "#b3120f" },
  { id: "otro", nombre: "Otro", letra: "?", color: "#57606a" },
];

export const empresaPorId = (id) =>
  EMPRESAS.find((e) => e.id === id) || EMPRESAS[EMPRESAS.length - 1];

/* ---------- CSV ---------- */

// Parser CSV mínimo con comillas. Acepta separador "," o ";" (Excel en español usa ";").
export function parseCSV(texto) {
  const limpio = texto.replace(/^\uFEFF/, "");
  const primera = limpio.split(/\r?\n/, 1)[0] || "";
  const sep =
    (primera.match(/;/g) || []).length > (primera.match(/,/g) || []).length
      ? ";"
      : ",";
  const filas = [];
  let fila = [],
    campo = "",
    entreComillas = false;
  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i];
    if (entreComillas) {
      if (c === '"' && limpio[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') entreComillas = false;
      else campo += c;
    } else if (c === '"') entreComillas = true;
    else if (c === sep) {
      fila.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && limpio[i + 1] === "\n") i++;
      fila.push(campo);
      campo = "";
      if (fila.some((x) => x !== "")) filas.push(fila);
      fila = [];
    } else campo += c;
  }
  fila.push(campo);
  if (fila.some((x) => x !== "")) filas.push(fila);
  return filas;
}

// Escapa un valor para CSV (protege además contra inyección de fórmulas en Excel).
export function csvCampo(valor) {
  let s = valor == null ? "" : String(valor);
  if (/^[=+@\t\r]/.test(s) || /^-(?!\d)/.test(s)) s = "'" + s;
  return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

// Genera CSV para Excel en español: separador ";" y BOM UTF-8 para las tildes.
export function generarCSV(cabeceras, filas) {
  const lineas = [cabeceras, ...filas].map((f) => f.map(csvCampo).join(";"));
  return "\uFEFF" + lineas.join("\r\n") + "\r\n";
}

/* ---------- Contactos / deptos ---------- */

// Convierte filas {depto,nombre,telefono} en lista de contactos válidos y lista de avisos.
export function contactosDesdeCSV(texto) {
  const filas = parseCSV(texto);
  if (!filas.length)
    return { contactos: [], avisos: ["El archivo de deptos está vacío"] };
  const cab = filas[0].map((h) => h.trim().toLowerCase());
  const iD = cab.indexOf("depto"),
    iN = cab.indexOf("nombre"),
    iT = cab.indexOf("telefono");
  if (iD < 0 || iN < 0 || iT < 0) {
    return {
      contactos: [],
      avisos: ["Faltan columnas: se necesitan depto, nombre, telefono"],
    };
  }
  const contactos = [],
    avisos = [];
  filas.slice(1).forEach((f, i) => {
    const depto = (f[iD] || "").trim();
    const nombre = (f[iN] || "").trim();
    const tel = normalizarTelefono(f[iT] || "");
    if (!depto || !nombre) {
      avisos.push(`Fila ${i + 2}: falta depto o nombre`);
      return;
    }
    if (!tel)
      avisos.push(
        `Fila ${i + 2} (depto ${depto}): teléfono inválido, no se podrá avisar por WhatsApp`,
      );
    contactos.push({ depto, nombre, telefono: tel });
  });
  return { contactos, avisos };
}

// Devuelve solo dígitos con código de país (ej. "56900005678") o '' si no es válido.
// Acepta: "+56 9 1234 5678", "9 1234 5678", "912345678", "56912345678".
export function normalizarTelefono(valor) {
  const d = String(valor).replace(/\D/g, "");
  if (/^569\d{8}$/.test(d)) return d;
  if (/^9\d{8}$/.test(d)) return "56" + d;
  return "";
}

export function formatearTelefono(digitos) {
  const m = /^56(9)(\d{4})(\d{4})$/.exec(digitos || "");
  return m ? `+56 ${m[1]} ${m[2]} ${m[3]}` : digitos || "";
}

export const primerNombre = (nombre) =>
  (nombre || "").trim().split(/\s+/)[0] || "";

/* ---------- Mensaje de WhatsApp ---------- */

export function armarMensaje({
  nombre,
  empresa,
  cantidad = 1,
  detalleEmpresa = "",
}) {
  const quien = primerNombre(nombre);
  const origen =
    empresa.id === "otro"
      ? detalleEmpresa.trim()
        ? ` de ${detalleEmpresa.trim()}`
        : ""
      : ` de ${empresa.nombre}`;
  const que =
    cantidad > 1 ? `han llegado ${cantidad} paquetes` : "ha llegado un paquete";
  const retiro = cantidad > 1 ? "Puedes retirarlos" : "Puedes retirarlo";
  return `Hola ${quien}, ${que}${origen}. ${retiro} en conserjería.`;
}

export function linkWhatsApp(telefono, mensaje) {
  return `https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`;
}

/* ---------- RUT chileno ---------- */

export function limpiarRut(v) {
  return String(v)
    .replace(/[^0-9kK]/g, "")
    .toUpperCase();
}

export function dvRut(cuerpo) {
  let suma = 0,
    mult = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * mult;
    mult = mult === 7 ? 2 : mult + 1;
  }
  const r = 11 - (suma % 11);
  return r === 11 ? "0" : r === 10 ? "K" : String(r);
}

export function rutValido(v) {
  const l = limpiarRut(v);
  if (l.length < 8 || l.length > 9) return false;
  return dvRut(l.slice(0, -1)) === l.slice(-1);
}

// Formatea mientras se escribe: 12345678K -> 12.345.678-K
export function formatearRut(v) {
  const l = limpiarRut(v).slice(0, 9);
  if (l.length < 2) return l;
  const cuerpo = l.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${cuerpo}-${l.slice(-1)}`;
}

/* ---------- Fechas ---------- */

const p2 = (n) => String(n).padStart(2, "0");

export function fechaHora(iso) {
  const d = new Date(iso);
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}
export function soloHora(iso) {
  const d = new Date(iso);
  return `${p2(d.getHours())}:${p2(d.getMinutes())}`;
}
export function fechaLarga(iso) {
  return new Date(iso).toLocaleDateString("es-CL", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function haceCuanto(iso, ahora = Date.now()) {
  const min = Math.max(
    0,
    Math.round((ahora - new Date(iso).getTime()) / 60000),
  );
  if (min < 1) return "ahora mismo";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} ${h === 1 ? "hora" : "horas"}`;
  const d = Math.round(h / 24);
  return `hace ${d} ${d === 1 ? "día" : "días"}`;
}

export function diasDesde(iso, ahora = Date.now()) {
  return Math.floor((ahora - new Date(iso).getTime()) / 86400000);
}

export function nombreTurno(iso) {
  const h = new Date(iso).getHours();
  if (h >= 7 && h < 15) return "Mañana";
  if (h >= 15 && h < 23) return "Tarde";
  return "Noche";
}

export const claveMes = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
};
export function nombreMes(clave) {
  const [y, m] = clave.split("-").map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString("es-CL", {
    month: "long",
    year: "numeric",
  });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function mesDesplazado(clave, delta) {
  const [y, m] = clave.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
}

/* ---------- Reportes ---------- */

const contar = (items, clave) => {
  const m = new Map();
  items.forEach((x) =>
    m.set(clave(x), (m.get(clave(x)) || 0) + (x.cantidad || 1)),
  );
  return [...m.entries()]
    .map(([k, n]) => ({ clave: k, n }))
    .sort((a, b) => b.n - a.n);
};

// Resumen de un mes (clave "AAAA-MM"). `paquetes` es la lista completa de registros.
export function resumenMensual(paquetes, mes) {
  const recibidos = paquetes.filter((p) => claveMes(p.recibidoEn) === mes);
  const entregados = paquetes.filter(
    (p) => p.entregadoEn && claveMes(p.entregadoEn) === mes,
  );
  const horas = entregados.map(
    (p) => (new Date(p.entregadoEn) - new Date(p.recibidoEn)) / 3600000,
  );
  const promedioHoras = horas.length
    ? horas.reduce((a, b) => a + b, 0) / horas.length
    : null;
  const sum = (arr) => arr.reduce((a, p) => a + (p.cantidad || 1), 0);

  const porConserje = new Map();
  const toma = (n) => {
    if (!porConserje.has(n))
      porConserje.set(n, { conserje: n, recibidos: 0, entregados: 0 });
    return porConserje.get(n);
  };
  recibidos.forEach((p) => {
    toma(p.recibidoPor).recibidos += p.cantidad || 1;
  });
  entregados.forEach((p) => {
    toma(p.entregadoPor).entregados += p.cantidad || 1;
  });

  return {
    mes,
    totalRecibidos: sum(recibidos),
    totalEntregados: sum(entregados),
    pendientesHoy: sum(paquetes.filter((p) => p.estado === "pendiente")),
    promedioHoras,
    porEmpresa: contar(recibidos, (p) => empresaPorId(p.empresa).nombre),
    porDepto: contar(recibidos, (p) => p.depto).slice(0, 5),
    porConserje: [...porConserje.values()].sort(
      (a, b) => b.recibidos - a.recibidos,
    ),
  };
}

export function formatearDuracion(horas) {
  if (horas == null) return "—";
  if (horas < 1) return `${Math.round(horas * 60)} min`;
  if (horas < 48) return `${horas.toFixed(1).replace(".", ",")} h`;
  return `${(horas / 24).toFixed(1).replace(".", ",")} días`;
}

export const CABECERA_TURNOS = [
  "id",
  "conserje",
  "turno",
  "fecha_inicio",
  "hora_inicio",
  "fecha_fin",
  "hora_fin",
  "horas",
  "cierre",
];

export function filasTurnos(turnos) {
  const f = (iso) => (iso ? fechaHora(iso).split(" ") : ["", ""]);
  return [...turnos]
    .sort((a, b) => a.inicio.localeCompare(b.inicio))
    .map((t) => {
      const [fi, hi] = f(t.inicio);
      const [ff, hf] = f(t.fin);
      const horas = t.fin
        ? ((new Date(t.fin) - new Date(t.inicio)) / 3600000)
            .toFixed(1)
            .replace(".", ",")
        : "";
      return [
        t.id,
        t.conserje,
        nombreTurno(t.inicio),
        fi,
        hi,
        ff,
        hf,
        horas,
        t.fin ? (t.finAuto ? "automático" : "manual") : "abierto",
      ];
    });
}

export const CABECERA_PAQUETES = [
  "id",
  "fecha_recepcion",
  "hora_recepcion",
  "depto",
  "cantidad",
  "empresa",
  "destinatario",
  "telefono",
  "recibido_por",
  "estado",
  "fecha_entrega",
  "hora_entrega",
  "retira_nombre",
  "retira_rut",
  "entregado_por",
  "horas_hasta_retiro",
];

export function filasPaquetes(paquetes) {
  const f = (iso) => (iso ? fechaHora(iso).split(" ") : ["", ""]);
  return [...paquetes]
    .sort((a, b) => a.recibidoEn.localeCompare(b.recibidoEn))
    .map((p) => {
      const [fr, hr] = f(p.recibidoEn);
      const [fe, he] = f(p.entregadoEn);
      const horas = p.entregadoEn
        ? ((new Date(p.entregadoEn) - new Date(p.recibidoEn)) / 3600000)
            .toFixed(1)
            .replace(".", ",")
        : "";
      return [
        p.id,
        fr,
        hr,
        p.depto,
        p.cantidad || 1,
        p.empresa === "otro" && p.detalleEmpresa
          ? `Otro: ${p.detalleEmpresa}`
          : empresaPorId(p.empresa).nombre,
        p.nombre,
        formatearTelefono(p.telefono),
        p.recibidoPor,
        p.estado,
        fe,
        he,
        p.retiraNombre || "",
        p.retiraRut || "",
        p.entregadoPor || "",
        horas,
      ];
    });
}
