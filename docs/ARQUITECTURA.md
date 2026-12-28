# Arquitectura

## Visión general

```
Celular (PWA)                                   Etapa 2
┌──────────────────────────────┐        ┌──────────────────────────┐
│ index.html + js/ + css/      │        │ Google Apps Script (API) │
│  ├─ app.js     interfaz      │  HTTPS │  ├─ Hoja "Deptos"        │
│  ├─ util.js    lógica pura   │◄──────►│  ├─ Hoja "Registro"      │
│  ├─ db.js      IndexedDB     │        │  ├─ Hoja "Turnos"        │
│  └─ sw.js      sin internet  │        │  └─ Carpeta Drive: fotos │
└──────────────────────────────┘        └──────────────────────────┘
```

Sin framework ni paso de compilación: HTML, CSS y JavaScript con módulos ES. Se despliega copiando los archivos a cualquier hosting estático. Se eligió así porque no hay nada que instalar ni actualizar, y un error de herramientas no puede dejar la app sin funcionar.

## Flujo de un paquete

1. **Ingreso:** el conserje elige empresa, cantidad, foto y depto. Se arma el mensaje y se activa **ENVIAR**.
2. **ENVIAR:** se guarda el registro (`estado: "pendiente"`, fecha y hora, conserje y turno). Aparece una confirmación con el botón **Abrir WhatsApp**.
3. **WhatsApp:** el botón abre `https://wa.me/<teléfono>?text=<mensaje>`. El conserje solo toca "enviar" dentro de WhatsApp. No hay envío automático (ver "Decisiones").
4. **Entrega:** desde _Pendientes_ se abre el paquete, se anota nombre y RUT de quien retira y se firma. El registro pasa a `estado: "entregado"`.

## Modelo de datos

**Paquete** (`paquetes` en IndexedDB; en etapa 2, hoja `Registro`)

| Campo                                  | Ejemplo                               | Nota                                        |
| -------------------------------------- | ------------------------------------- | ------------------------------------------- |
| `id`                                   | `b7e1…`                               | UUID                                        |
| `empresa`, `detalleEmpresa`            | `fedex`, ``                           | `detalleEmpresa` solo si es "Otro"          |
| `cantidad`                             | `2`                                   |                                             |
| `depto`, `nombre`, `telefono`          | `305`, `Joaquín Rojas`, `56900005678` | Copia del contacto al momento de recibir    |
| `foto`                                 | `data:image/jpeg…`                    | 960 px máx., JPEG 70 %                      |
| `recibidoEn`, `recibidoPor`, `turnoId` | ISO 8601, `Juan`                      |                                             |
| `estado`                               | `pendiente` / `entregado`             |                                             |
| `entregadoEn`, `entregadoPor`          |                                       |                                             |
| `retiraNombre`, `retiraRut`, `firma`   |                                       | `firma` es un PNG pequeño (360 px de ancho) |

**Turno** (`turnos`): `id`, `conserje`, `inicio`, `fin`, `finAuto`. Si alguien olvida cerrar su turno, a las 12 horas la sesión se cierra sola y el fin se registra como `inicio + 8 h` con `cierre = automático`.

Las fechas se guardan en ISO 8601 (UTC) y se muestran en la hora local del teléfono.

## Borrador y cámara

Al abrir la cámara del teléfono, algunos celulares (con poca memoria) **recargan la página** del navegador al volver. Todo lo que estaba solo en memoria se pierde. Por eso:

1. Cada elección del ingreso (empresa, cantidad, depto, foto) se guarda en `localStorage` bajo la clave `borrador`. Al reabrir la app se recupera, y se borra al enviar el paquete. Un borrador de más de 12 horas se descarta.
2. En **Android** se usa desde el primer intento una **cámara dentro de la propia app** (`getUserMedia`), que no abandona la página y por eso no puede ser recargada. En otros sistemas se usa la cámara del teléfono, y antes de abrirla se guarda la marca `fotoPendiente`: si al cargar la app esa marca sigue ahí, la cámara recargó la página; la app avisa y desde ese momento usa también la cámara interna. La cámara interna exige HTTPS, así que solo funciona en la versión publicada (no en `http://192.168…`).
3. Si la página no se recargó, la marca se borra a los pocos segundos de volver, y se sigue usando la cámara del teléfono, que es la más simple y no pide permisos.
4. Si la cámara interna falla o se deniega el permiso, se usa la del teléfono. Un botón dentro de la cámara permite volver a ella.

En iPhone, la cámara interna puede volver a pedir permiso cada vez que se abre la app.

## Reportes

`resumenMensual()` en `js/util.js` calcula, para un mes: paquetes recibidos, entregados, pendientes actuales, tiempo promedio hasta el retiro, y desgloses por empresa, conserje y depto. Cuenta **paquetes** (suma `cantidad`), no registros. Un registro de 2 paquetes cuenta 2.

El CSV mensual incluye los paquetes recibidos **o** entregados en ese mes, para que una entrega de inicio de mes de un paquete llegado el mes anterior aparezca. Usa `;` como separador y BOM UTF-8, para que Excel en español abra bien las tildes y columnas. Los campos que empiezan con `=`, `+`, `@` o `-` se escapan para evitar fórmulas inyectadas.

## Decisiones

| Decisión                            | Alternativa                      | Por qué                                                                                                                                                       |
| ----------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Enlace `wa.me`                      | API oficial de WhatsApp Business | La API cuesta, exige aprobar plantillas y un número dedicado. El enlace es gratis y el conserje ve lo que envía. Se puede cambiar después sin tocar el resto. |
| IndexedDB                           | `localStorage`                   | Las fotos pesan 80-150 KB; `localStorage` se llena con ~5 MB.                                                                                                 |
| PIN de 4 dígitos                    | Cuentas con correo               | Es un **registro** de quién estuvo de turno, no un control de seguridad.                                                                                      |
| Sin framework                       | React, Vue                       | Menos piezas que mantener para una app de 6 pantallas.                                                                                                        |
| Botón "Abrir WhatsApp" tras guardar | Abrirlo automático               | Abrir otra app desde código puede ser bloqueado por el navegador. Con el botón siempre funciona.                                                              |

## Límites conocidos (etapa 1)

- **Los datos viven en un solo teléfono.** Si se borra el navegador o se pierde el aparato, se pierde el historial. Con dos conserjes en equipos distintos no se comparten. Esto lo resuelve la etapa 2.
- **El PIN no es seguridad.** Los PIN de ejemplo están en `data/conserjes.sample.json`, que es público. En producción, la validación debe hacerse en el servidor (Apps Script).
- **La firma es una imagen de constancia**, no una firma electrónica con validez legal.
- **Un solo destinatario por aviso.** Si un depto tiene dos contactos, se elige a quién avisar.
- La lista de entregados muestra los 100 más recientes.
- Si un teléfono del Excel es inválido, el paquete se registra pero la app avisa que hay que notificar de otra forma.

## Cambios en la app

Al cambiar cualquier archivo que use el service worker, **sube `VERSION` en `sw.js`** (`v6` → `v7`); si no, los teléfonos seguirán usando la copia anterior.
