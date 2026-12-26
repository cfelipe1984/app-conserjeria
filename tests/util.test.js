import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseCSV,
  generarCSV,
  csvCampo,
  contactosDesdeCSV,
  normalizarTelefono,
  formatearTelefono,
  armarMensaje,
  linkWhatsApp,
  rutValido,
  formatearRut,
  dvRut,
  resumenMensual,
  claveMes,
  mesDesplazado,
  empresaPorId,
  haceCuanto,
  filasPaquetes,
  CABECERA_PAQUETES,
} from "../js/util.js";
import { readFileSync } from "node:fs";

test("RUT: dígito verificador y formato", () => {
  assert.equal(dvRut("12345678"), "5");
  assert.equal(dvRut("11111111"), "1");
  assert.ok(rutValido("12.345.678-5"));
  assert.ok(rutValido("123456785"));
  assert.ok(!rutValido("12.345.678-9"));
  assert.ok(!rutValido("1234"));
  assert.equal(formatearRut("123456785"), "12.345.678-5");
  assert.equal(formatearRut("1"), "1");
  assert.ok(rutValido("7.775.555-K") === (dvRut("7775555") === "K"));
});

test("Teléfonos chilenos", () => {
  assert.equal(normalizarTelefono("+56 9 1234 5678"), "56912345678");
  assert.equal(normalizarTelefono("9 1234 5678"), "56912345678");
  assert.equal(normalizarTelefono("912345678"), "56912345678");
  assert.equal(normalizarTelefono("12345"), "");
  assert.equal(normalizarTelefono("+1 555 123 4567"), "");
  assert.equal(formatearTelefono("56912345678"), "+56 9 1234 5678");
});

test("Mensaje de WhatsApp", () => {
  const fedex = empresaPorId("fedex");
  assert.equal(
    armarMensaje({ nombre: "Joaquín Rojas", empresa: fedex }),
    "Hola Joaquín, ha llegado un paquete de Fedex. Puedes retirarlo en conserjería.",
  );
  assert.equal(
    armarMensaje({ nombre: "Ana Pérez", empresa: fedex, cantidad: 3 }),
    "Hola Ana, han llegado 3 paquetes de Fedex. Puedes retirarlos en conserjería.",
  );
  assert.equal(
    armarMensaje({
      nombre: "Ana",
      empresa: empresaPorId("otro"),
      detalleEmpresa: "Falabella",
    }),
    "Hola Ana, ha llegado un paquete de Falabella. Puedes retirarlo en conserjería.",
  );
  assert.equal(
    armarMensaje({ nombre: "Ana", empresa: empresaPorId("otro") }),
    "Hola Ana, ha llegado un paquete. Puedes retirarlo en conserjería.",
  );
  const url = linkWhatsApp("56912345678", "Hola ñandú & más");
  assert.equal(
    url,
    "https://wa.me/56912345678?text=Hola%20%C3%B1and%C3%BA%20%26%20m%C3%A1s",
  );
});

test("CSV: comillas, separador ; y BOM", () => {
  assert.deepEqual(parseCSV('a,b\n"x,1","y ""z"""\n'), [
    ["a", "b"],
    ["x,1", 'y "z"'],
  ]);
  assert.deepEqual(parseCSV("\uFEFFa;b\r\n1;2\r\n"), [
    ["a", "b"],
    ["1", "2"],
  ]);
});

test("CSV de salida protege contra fórmulas de Excel", () => {
  assert.equal(csvCampo("=1+1"), "'=1+1");
  assert.equal(csvCampo("+56 9 1234 5678"), "'+56 9 1234 5678");
  assert.equal(csvCampo("-5"), "-5");
  assert.equal(csvCampo("hola;mundo"), '"hola;mundo"');
  assert.ok(generarCSV(["a", "b"], [["1", "x"]]).startsWith("\uFEFFa;b\r\n"));
});

test("Archivo de deptos de ejemplo: 120 deptos, 1 o 2 contactos, sin avisos", () => {
  const texto = readFileSync(
    new URL("../data/deptos.sample.csv", import.meta.url),
    "utf8",
  );
  const { contactos, avisos } = contactosDesdeCSV(texto);
  assert.deepEqual(avisos, []);
  const porDepto = new Map();
  contactos.forEach((c) =>
    porDepto.set(c.depto, (porDepto.get(c.depto) || 0) + 1),
  );
  assert.equal(porDepto.size, 120);
  assert.ok([...porDepto.values()].every((n) => n === 1 || n === 2));
  assert.ok(
    contactos.some((c) => c.depto === "305" && c.nombre === "Joaquín Rojas"),
  );
});

test("Deptos: avisa de teléfonos y columnas inválidas", () => {
  const r = contactosDesdeCSV(
    "depto,nombre,telefono\n101,Ana,123\n,Sin depto,+56 9 1111 2222\n",
  );
  assert.equal(r.contactos.length, 1);
  assert.equal(r.contactos[0].telefono, "");
  assert.equal(r.avisos.length, 2);
  assert.equal(contactosDesdeCSV("a,b\n1,2").contactos.length, 0);
});

test("Reporte mensual", () => {
  const base = {
    empresa: "fedex",
    cantidad: 1,
    estado: "pendiente",
    entregadoEn: null,
    recibidoPor: "Juan",
  };
  const d = (s) => new Date(s).toISOString();
  const lista = [
    {
      ...base,
      id: 1,
      depto: "101",
      recibidoEn: d("2026-03-05T10:00:00"),
      estado: "entregado",
      entregadoEn: d("2026-03-05T14:00:00"),
      entregadoPor: "Pedro",
    },
    {
      ...base,
      id: 2,
      depto: "101",
      empresa: "amazon",
      cantidad: 2,
      recibidoEn: d("2026-03-10T10:00:00"),
      estado: "entregado",
      entregadoEn: d("2026-03-11T10:00:00"),
      entregadoPor: "Juan",
    },
    { ...base, id: 3, depto: "202", recibidoEn: d("2026-03-20T09:00:00") },
    {
      ...base,
      id: 4,
      depto: "303",
      recibidoEn: d("2026-02-27T09:00:00"),
      estado: "entregado",
      entregadoEn: d("2026-03-01T09:00:00"),
      entregadoPor: "Pedro",
    },
  ];
  const r = resumenMensual(lista, "2026-03");
  assert.equal(r.totalRecibidos, 4); // 1 + 2 + 1
  assert.equal(r.totalEntregados, 4); // ids 1, 2 (x2) y 4
  assert.equal(r.pendientesHoy, 1);
  assert.deepEqual(
    Object.fromEntries(r.porEmpresa.map((x) => [x.clave, x.n])),
    { Fedex: 2, Amazon: 2 },
  );
  assert.equal(r.porDepto[0].clave, "101");
  const pedro = r.porConserje.find((c) => c.conserje === "Pedro");
  assert.equal(pedro.entregados, 2);
  assert.ok(r.promedioHoras > 0);
  assert.equal(resumenMensual([], "2026-03").promedioHoras, null);
});

test("Meses", () => {
  assert.equal(mesDesplazado("2026-01", -1), "2025-12");
  assert.equal(mesDesplazado("2026-12", 1), "2027-01");
  assert.equal(claveMes("2026-03-05T10:00:00"), "2026-03");
});

test("Hace cuánto", () => {
  const ahora = new Date("2026-03-10T12:00:00").getTime();
  assert.equal(haceCuanto("2026-03-10T11:30:00", ahora), "hace 30 min");
  assert.equal(haceCuanto("2026-03-10T10:00:00", ahora), "hace 2 horas");
  assert.equal(haceCuanto("2026-03-08T12:00:00", ahora), "hace 2 días");
});

test("Filas de exportación tienen el mismo largo que la cabecera", () => {
  const p = {
    id: "x",
    empresa: "otro",
    detalleEmpresa: "Falabella",
    cantidad: 1,
    depto: "101",
    nombre: "Ana",
    telefono: "56900001111",
    recibidoEn: new Date().toISOString(),
    recibidoPor: "Juan",
    estado: "pendiente",
  };
  assert.equal(filasPaquetes([p])[0].length, CABECERA_PAQUETES.length);
  assert.equal(filasPaquetes([p])[0][5], "Otro: Falabella");
});
