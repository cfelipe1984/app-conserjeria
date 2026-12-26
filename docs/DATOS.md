# Datos de deptos y conserjes

## Formato del archivo de deptos

Archivo CSV (se exporta desde Excel con *Archivo → Guardar como → CSV UTF-8*) con tres columnas. Un depto con dos contactos ocupa dos filas.

```csv
depto,nombre,telefono
305,Joaquín Rojas,+56 9 0000 5678
305,Marcela Silva,+56 9 0000 8459
306,Pedro Fuentes,+56 9 0000 0791
```

| Columna | Regla |
|---|---|
| `depto` | Texto: `305`, `A-12`, `Casa 4`. |
| `nombre` | Nombre completo. El saludo usa la primera palabra (`Joaquín Rojas` → "Hola Joaquín"). |
| `telefono` | Celular chileno. Se aceptan `+56 9 1234 5678`, `9 1234 5678`, `912345678`, `56912345678`. |

La app acepta `,` o `;` como separador y archivos con o sin BOM. Al cargar, avisa por consola (F12) de filas sin depto/nombre o con teléfono inválido. Una fila con teléfono inválido igual se carga, pero esa persona no recibe el botón de WhatsApp.

El archivo de ejemplo (`data/deptos.sample.csv`) tiene 120 deptos y 184 contactos inventados, con teléfonos `+56 9 0000 xxxx`. Se regenera con `python3 scripts/generate-sample-data.py`. Para probar WhatsApp de verdad, cambia el teléfono del depto 305 por el tuyo **en una copia local**, sin subirlo al repositorio.

## Conserjes

`data/conserjes.sample.json`:

```json
[{ "nombre": "Juan", "pin": "1234" }]
```

## Datos reales: cómo manejarlos

El repositorio puede ser público, así que **no** debe contener nombres ni teléfonos de residentes (son datos personales).

- Etapa 1: guarda el CSV real en `data/real/` (está en `.gitignore`) y apunta `archivoDeptos` en `js/config.js` a ese archivo **solo en tu copia local**. No lo publiques en GitHub Pages.
- Etapa 2: el listado real vive en una hoja privada de Google Sheets y la app lo pide a Apps Script con una clave. El repositorio nunca lo ve.
- Antes de cada `git push`, revisa con `git status` que no haya archivos de `data/real/` ni `.xlsx`.
- Cualquier planilla con residentes, correos o RUT **no** se copia dentro del proyecto salvo en `data/real/`.
