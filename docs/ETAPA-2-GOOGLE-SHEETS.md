# Etapa 2: Google Sheets como base de datos

Objetivo: que todos los conserjes vean los mismos datos, que el historial no dependa de un teléfono y que la administración pueda abrir el "Excel" y sacar reportes. Todo gratis. **Esto aún no está implementado.**

## Piezas

| Pieza | Qué es |
|---|---|
| Google Sheet `Conserjería` | Hojas `Deptos`, `Registro`, `Turnos`, `Reporte` |
| Apps Script (Web App) | Pequeña API: recibe y entrega datos de la hoja. Se despliega como "aplicación web". |
| Carpeta de Drive `Fotos conserjería` | Fotos y firmas |
| `js/db.js` | Pasa a hablar con la API, con cola local para cuando no hay internet |

## Cómo guardar la firma (opciones)

La firma es un PNG de 360 px de ancho; su peso es de pocos KB (se medirá con firmas reales).

| Opción | Cómo | Pros | Contras |
|---|---|---|---|
| **A. Archivo en Drive (recomendada)** | La API guarda el PNG en la carpeta de Drive y escribe el enlace en la fila del registro. | Sin límites prácticos, la hoja se mantiene liviana, se abre con un clic. | Depende de Drive. |
| B. Texto en la celda | Se guarda el PNG en base64 dentro de la celda. | Todo en un solo archivo. | Una celda admite 50.000 caracteres. Entra una firma, **no** una foto. La hoja se pone pesada. |
| C. Imagen en la celda con `=IMAGE()` | Se escribe el enlace de Drive con una fórmula. | Se ve la firma en la hoja. | Requiere que el archivo sea visible para quien abra la hoja. |

Se propone **A**, y usar **C** como columna extra en la hoja para verla. Las fotos de paquetes siguen el mismo camino.

## Seguridad

- La web app de Apps Script se publica con acceso "cualquiera con el enlace". Por eso la API debe exigir una **clave** (token) en cada petición, guardada en las *Propiedades del script* y no en el repositorio.
- El **PIN se valida en el servidor**, no en el navegador. La hoja `Conserjes` guarda el PIN con hash.
- El listado real de residentes vive solo en la hoja `Deptos` (privada). La app lo pide autenticada y lo guarda en el teléfono para funcionar sin internet.
- Los datos de residentes son datos personales: compartir la hoja solo con la administración.

## Sin internet

Cada registro se guarda primero en el teléfono con `sincronizado: false` y se sube cuando hay conexión. Se evita duplicar con el `id` (UUID) que ya genera la app.

## Reporte mensual en la hoja

La hoja `Reporte` usa tablas dinámicas sobre `Registro`: paquetes por mes, por empresa, por conserje, por depto y tiempo promedio de retiro. Son los mismos números que muestra la pantalla de Reportes.

## Pasos

1. Crear el Sheet con las hojas y columnas de `CABECERA_PAQUETES` y `CABECERA_TURNOS` (en `js/util.js`).
2. Escribir el Apps Script (`doGet`/`doPost`) con las acciones: `deptos`, `login`, `guardarPaquete`, `entregarPaquete`, `iniciarTurno`, `cerrarTurno`.
3. Subir fotos y firmas a Drive desde la API.
4. Reemplazar `js/db.js` y `cargarDatos()` en `js/app.js` por llamadas a la API, con la cola sin conexión.
5. Probar con 2 teléfonos a la vez.

## Alternativas si Sheets queda corto

Supabase o Firebase tienen planes gratis con base de datos real y almacenamiento de archivos. Conviene pasar a ellos si hay muchos conserjes simultáneos o cientos de registros por día. Para 120 deptos, Sheets alcanza.
