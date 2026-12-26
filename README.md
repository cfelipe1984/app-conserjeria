# Conserjería · Paquetes

App web instalable (PWA) para que la conserjería de un condominio registre la **recepción** y **entrega** de paquetes, avise al residente por WhatsApp y deje un registro con fecha, hora y responsable para sacar reportes mensuales.

> **Estado: etapa 1 (maqueta funcional).** Todo funciona, pero los datos se guardan solo en el teléfono donde se usa. La etapa 2 los conecta a Google Sheets. Ver [`docs/ETAPA-2-GOOGLE-SHEETS.md`](docs/ETAPA-2-GOOGLE-SHEETS.md).

## Qué hace

| Pantalla | Para qué sirve |
|---|---|
| **Inicio de turno** | El conserje elige su nombre y escribe un PIN de 4 dígitos. Queda registrado el inicio y el fin de cada turno. |
| **Ingreso** | Empresa → cantidad → foto del paquete → depto. Muestra el mensaje de WhatsApp y, al enviar, registra el paquete. |
| **Pendientes** | Paquetes sin retirar, los más antiguos primero. Naranja desde 3 días y rojo desde 7 (configurable). Búsqueda por depto o nombre. |
| **Entrega** | Nombre y RUT de quien retira (el RUT se valida) y firma con el dedo. |
| **Entregados** | Historial con quién retiró, quién entregó y la firma. |
| **Reportes** | Resumen por mes, por empresa, por conserje y por depto. Descarga CSV para Excel. |

Pensada para personas mayores: letras y botones grandes, alto contraste, un solo paso por pantalla, botón **Aa** para agrandar la letra y botones que se desactivan indicando qué falta.

## Atajos (scripts)

```bash
bash scripts/setup-mac.sh          # instala git, gh y node si faltan
bash scripts/probar-en-celular.sh  # la sirve en tu WiFi para abrirla en el teléfono
bash scripts/publicar.sh           # la sube a GitHub y activa GitHub Pages
```

Publicada en: https://cfelipe1984.github.io/app-conserjeria/

## Probarla en tu computador

Requisitos: Node 18+ (solo para las pruebas) y Python 3 (para el servidor local). No hay dependencias que instalar.

```bash
npm start        # sirve la app en http://localhost:8080
npm test         # pruebas de la lógica (RUT, teléfonos, mensajes, reportes, CSV)
```

Para probarla en tu celular con el computador en la misma red WiFi, abre `http://<IP-de-tu-Mac>:8080` (se obtiene con `ipconfig getifaddr en0`). Instalarla como app requiere HTTPS: ver [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md).

**PIN de prueba:** `1234` para todos los conserjes de ejemplo. En *Reportes → Herramientas de prueba* hay un botón para cargar paquetes de ejemplo.

## Estructura

```
index.html            Pantallas base
css/styles.css        Diseño (todo en rem, escala con el botón Aa)
js/app.js             Interfaz y flujo de la app
js/util.js            Lógica pura: RUT, teléfonos, mensaje, CSV, reportes (probada en tests/)
js/db.js              Almacenamiento local (IndexedDB)
js/signature.js       Cuadro de firma táctil
js/demo.js            Datos de ejemplo
js/config.js          Parámetros ajustables
sw.js                 Service worker (funciona sin internet)
manifest.webmanifest  Datos para instalarla como app
data/                 Deptos y conserjes de EJEMPLO (inventados)
scripts/              Generadores de datos de ejemplo e íconos
docs/                 Documentación
tests/                Pruebas
```

## Documentación

- **[`docs/GUIA-DESDE-CERO.md`](docs/GUIA-DESDE-CERO.md): empieza aquí.** Instalación en un Mac, prueba en el celular, publicación gratis y qué hay detrás de cada pieza.
- [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md): cómo está armada, modelo de datos, decisiones y límites conocidos.
- [`docs/DATOS.md`](docs/DATOS.md): formato del Excel/CSV de deptos y cómo manejar datos reales sin exponerlos.
- [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md): subir a GitHub, publicar gratis e instalar en el celular.
- [`docs/ETAPA-2-GOOGLE-SHEETS.md`](docs/ETAPA-2-GOOGLE-SHEETS.md): plan para guardar en Google Sheets y Drive.

## Privacidad

El repositorio contiene **solo datos inventados**. Los nombres y teléfonos reales de los residentes no deben subirse a GitHub (el `.gitignore` bloquea `data/real/`, `*.local.*` y archivos Excel). Ver [`docs/DATOS.md`](docs/DATOS.md).
