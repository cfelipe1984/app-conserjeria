# Guía desde cero: de una carpeta a una app en tu celular

Esta guía parte con un Mac sin nada instalado y explica **qué hace cada cosa y por qué**. Los comandos se escriben en la app **Terminal** (Cmd + Espacio, escribir "Terminal", Enter).

## 0. El mapa completo

```
 Tu Mac                        GitHub                      Tu celular
┌──────────────┐  git push   ┌────────────────┐  https   ┌─────────────────┐
│ carpeta con  │────────────►│ repositorio    │─────────►│ app instalada   │
│ los archivos │             │ + GitHub Pages │          │ (PWA)           │
└──────────────┘             └────────────────┘          └─────────────────┘
```

| Concepto                              | Qué es, en simple                                                                                       |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Repositorio (repo)**                | Una carpeta de proyecto con la historia de todos sus cambios.                                           |
| **git**                               | El programa que guarda esa historia. Cada "commit" es una foto del proyecto en un momento.              |
| **GitHub**                            | Un sitio web donde se guarda una copia del repositorio en internet.                                     |
| **GitHub Pages**                      | Un servicio gratis de GitHub que convierte tu repositorio en un sitio web.                              |
| **PWA**                               | Una página web que se puede instalar en el celular y abrir como una app, incluso sin internet.          |
| **HTTPS**                             | Conexión cifrada. Los celulares la exigen para instalar una PWA. GitHub Pages ya la trae.               |
| **Service worker** (`sw.js`)          | Un archivo que guarda la app en el teléfono para que funcione sin internet.                             |
| **manifest** (`manifest.webmanifest`) | Un archivo que le dice al teléfono el nombre, el ícono y los colores de la app.                         |
| **IndexedDB**                         | La mini base de datos que viene dentro de todos los navegadores. En la etapa 1 guarda ahí los paquetes. |
| **CSV**                               | Una planilla en texto simple. Excel lo abre y lo guarda.                                                |

## 1. Preparar el Mac

```bash
cd ~/Documents/app-conserjeria        # entra a la carpeta del proyecto
bash scripts/setup-mac.sh
```

El script revisa tu Mac e instala, solo si faltan:

- **git.** Si no está, macOS abre una ventana para instalar las "Herramientas de línea de comandos" de Apple. Acepta, espera y vuelve a ejecutar el script.
- **gh (GitHub CLI).** Lo descarga directo desde GitHub a `~/.local/bin`, con la versión correcta para tu procesador. **No usa Homebrew**, porque Homebrew ya no funciona en Macs con procesador Intel (los anteriores a 2020). Tampoco pide contraseña de administrador.
- **node.** Opcional. Solo sirve para correr las pruebas (`npm test`). Si no lo tienes, se omiten.

Para saber qué procesador tiene tu Mac: menú Apple → _Acerca de este Mac_. Dice "Chip Apple M1…" o "Procesador Intel…".

Comprueba (en una Terminal nueva):

```bash
git --version && gh --version
```

**Macs con macOS 10.15 o anterior (Catalina y más antiguos).** `gh` no funciona ahí. No hace falta hacer nada distinto: `setup-mac.sh` lo detecta y `publicar.sh` usa en su lugar un **token**.

Un token es una contraseña temporal que tú creas en GitHub y que solo sirve para publicar esta app. El script te explica cómo crearlo (https://github.com/settings/tokens/new, vencimiento 7 días, solo la casilla `repo`) y te pide pegarlo. Con él, el script hace lo mismo que `gh`: crea el repositorio, sube el código y activa Pages usando la API de GitHub. El token no se guarda en ningún archivo ni en la configuración de git. Al terminar, bórralo en https://github.com/settings/tokens.

En cada publicación posterior el script te vuelve a pedir un token. Si prefieres no crear uno cada vez, ponle 30 días de vencimiento y guárdalo en tu gestor de contraseñas.

### Sin gh y sin el script (camino 100 % manual)

Si prefieres hacerlo a mano, el resultado es el mismo con más pasos:

1. En el navegador, entra a https://github.com/new con tu cuenta `cfelipe1984`. Nombre: `app-conserjeria`. Marca **Public**. **No** marques README, .gitignore ni licencia. Pulsa _Create repository_.
2. En la Terminal, dentro de la carpeta del proyecto:
   ```bash
   git config user.name  "cfelipe1984"
   git config user.email "100006115+cfelipe1984@users.noreply.github.com"
   git remote add origin https://github.com/cfelipe1984/app-conserjeria.git
   git push -u origin main
   ```
3. Git pedirá usuario y contraseña. **La contraseña de GitHub ya no sirve para esto**: hay que usar un _token_. Créalo en GitHub: tu foto → _Settings_ → _Developer settings_ → _Personal access tokens_ → _Tokens (classic)_ → _Generate new token (classic)_. Marca el permiso `repo`, ponle 30 días de vencimiento y cópialo. Pégalo como contraseña (no se ve al pegar).
4. En el repositorio: _Settings_ → _Pages_ → _Source: Deploy from a branch_ → rama `main`, carpeta `/ (root)` → _Save_.

## 2. Verla en tu celular (sin internet público)

```bash
bash scripts/probar-en-celular.sh
```

Muestra una dirección tipo `http://192.168.0.7:8080`. Escríbela en el navegador del celular, **conectado a la misma WiFi**. Detén el servidor con `Ctrl + C`.

**Qué pasa por dentro:** el script abre un servidor web en tu Mac (`python3 -m http.server`) que reparte los archivos de la carpeta. El celular pide `index.html` y el navegador carga los demás archivos que ese HTML menciona. Tu Mac y tu celular se hablan directo, sin pasar por internet.

**Qué probar:** entrar con PIN `1234`, registrar un paquete, tomar la foto, entregar con firma, abrir _Reportes_. El botón "Abrir WhatsApp" abrirá WhatsApp con el mensaje escrito para el teléfono de ejemplo (que no existe, así que no se envía a nadie).

**Qué no se puede:** instalarla como app, porque eso exige HTTPS.

## 3. Publicarla gratis

```bash
bash scripts/publicar.sh
```

Paso a paso lo que hace:

1. **Identidad de git:** escribe tu nombre `cfelipe1984` y un correo "noreply" de GitHub. Se guarda **solo en este repositorio**, no en todo el Mac. Así tu correo real no queda visible en un repositorio público.
2. **Revisión de seguridad:** se niega a continuar si hay planillas Excel o carpetas de datos reales.
3. **Pruebas:** corre `npm test`.
4. **Commit:** guarda una foto del proyecto.
5. **Sesión en GitHub:** abre el navegador. Aparece un código de 8 caracteres: lo copias, entras con tu cuenta `cfelipe1984` y autorizas. GitHub le entrega a tu Mac un permiso; **tu contraseña nunca pasa por el script**.
6. **Crea el repo público** `cfelipe1984/app-conserjeria` y sube los archivos.
7. **Activa GitHub Pages.**

Al terminar muestra la dirección: `https://cfelipe1984.github.io/app-conserjeria/`. La primera vez tarda 1 o 2 minutos en estar disponible.

> **Por qué público:** GitHub Pages gratis funciona solo con repositorios públicos. Por eso el repositorio contiene únicamente datos inventados.

## 4. Instalarla en el celular

Con la dirección de Pages en el celular:

- **iPhone:** abre en **Safari** → botón Compartir → _Agregar a pantalla de inicio_.
- **Android:** abre en Chrome → menú ⋮ → _Instalar aplicación_.

Aparece el ícono del paquete y se abre en pantalla completa. Después de la primera vez funciona sin internet.

## 5. Hacer cambios y publicarlos

1. Cambia lo que quieras (por ejemplo, el mensaje de WhatsApp en `js/util.js`).
2. Abre `sw.js` y sube el número de `VERSION` (`v5` → `v6`). **Si no lo haces, los teléfonos seguirán mostrando la versión anterior**, porque el service worker guarda la app.
3. `MENSAJE="Cambio el texto del aviso" bash scripts/publicar.sh`

En 1 o 2 minutos todos los teléfonos reciben la versión nueva la próxima vez que abran la app con internet.

## 6. Cargar los deptos reales

Ver [`DATOS.md`](DATOS.md). Resumen:

1. En Excel, columnas `depto`, `nombre`, `telefono` (una fila por contacto).
2. _Guardar como → CSV UTF-8_.
3. Guárdalo en `data/real/deptos.csv`. Esa carpeta está ignorada por git: **no se sube a GitHub**.
4. En `js/config.js` cambia `archivoDeptos` a `'data/real/deptos.csv'` **solo en tu copia local**.

**Ojo:** GitHub Pages solo publica lo que está en el repositorio, así que con esta estructura la versión publicada seguirá usando los datos de ejemplo. Para que el teléfono use los datos reales sin exponerlos hace falta la etapa 2, donde el listado vive en una hoja privada. Mientras tanto, para probar con datos reales usa `probar-en-celular.sh` en tu Mac.

## 7. Qué pasa con los datos y qué sigue

En la etapa 1 los paquetes se guardan **solo en el teléfono donde se registran**. Si se borran los datos del navegador, se pierden. Descargar el CSV desde _Reportes_ es el respaldo.

La etapa 2 guarda todo en Google Sheets y Drive, para que varios teléfonos compartan los datos. Está planificada en [`ETAPA-2-GOOGLE-SHEETS.md`](ETAPA-2-GOOGLE-SHEETS.md).

## Si algo falla

| Síntoma                                             | Causa probable                                     | Qué hacer                                                                                       |
| --------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| El celular no abre la dirección                     | Distinta WiFi, o el Mac está bloqueando conexiones | Confirma la misma red. Si el firewall del Mac está activo, permite a Python recibir conexiones. |
| `Homebrew ... only supported on Apple Silicon`      | Tu Mac tiene procesador Intel                      | No uses Homebrew. `setup-mac.sh` ya no lo necesita.                                             |
| `gh: command not found` justo después de instalarlo | La Terminal aún no conoce la nueva ruta            | Cierra y abre la Terminal. `publicar.sh` igualmente lo busca.                                   |
| Al sacar la foto se borra lo elegido                | El teléfono recargó la página para liberar memoria | Ya está resuelto: la app guarda un borrador. Ver `ARQUITECTURA.md`.                             |
| La app publicada muestra cosas viejas               | El service worker guardó la versión anterior       | Sube `VERSION` en `sw.js`. En el celular, cierra la app por completo y ábrela dos veces.        |
| `publicar.sh` dice "la sesión es de otro usuario"   | `gh` tiene otra cuenta iniciada                    | `gh auth logout` y repite.                                                                      |
| La cámara no abre                                   | Permisos del navegador                             | Ajustes del teléfono → navegador → Cámara → Permitir.                                           |
