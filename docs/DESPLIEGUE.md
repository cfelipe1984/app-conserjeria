# Despliegue gratuito e instalación en el celular

## 1. Subir a GitHub

```bash
cd ~/Documents/app-conserjeria

# Identidad SOLO para este repositorio (no cambia la configuración global de git)
git config user.name  "cfelipe1984"
git config user.email "100006115+cfelipe1984@users.noreply.github.com"

git add .
git status          # revisa que no aparezca nada de data/real ni .xlsx
git commit -m "Maqueta funcional de la app de conserjería"
```

Crea el repositorio vacío en https://github.com/new (sin README), con nombre `app-conserjeria`, y luego:

```bash
git remote add origin https://github.com/<tu-usuario>/app-conserjeria.git
git push -u origin main
```

Si usas HTTPS, GitHub pide un *Personal Access Token* en lugar de la contraseña (Settings → Developer settings → Tokens). Alternativa: `bash scripts/setup-mac.sh` instala GitHub CLI, y `bash scripts/publicar.sh` hace el resto.

## 2. Publicar gratis con GitHub Pages

| Repositorio | Pages gratis |
|---|---|
| Público | Sí |
| Privado | No (requiere plan de pago) |

Como el repositorio contiene solo datos inventados, puede ser público sin riesgo. En GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `/ (root)` → Save**. En 1-2 minutos queda en:

`https://<tu-usuario>.github.io/app-conserjeria/`

Todas las rutas de la app son relativas, por lo que funciona en esa subcarpeta sin cambios.

**Si el repositorio debe ser privado:** Cloudflare Pages y Netlify publican repositorios privados en su plan gratis. El procedimiento es conectar el repositorio y dejar vacío el comando de compilación y la carpeta de salida en `/`.

## 3. Instalar en el celular

Abre la dirección de Pages en el teléfono de la conserjería.

- **iPhone (Safari):** botón Compartir → *Agregar a pantalla de inicio*. Debe hacerse desde Safari.
- **Android (Chrome):** menú ⋮ → *Instalar aplicación* (o *Agregar a pantalla principal*).

Queda con ícono propio y pantalla completa. Tras la primera carga funciona sin internet.

## 4. Probar en el celular antes de publicar

Con `npm start` corriendo y el celular en la misma WiFi, abre `http://<IP-del-Mac>:8080`. Funciona para probar pantallas, cámara, firma y WhatsApp. **No se puede instalar como app** por no ser HTTPS, y el modo sin internet no se activa. Una alternativa con HTTPS temporal es `npx cloudflared tunnel --url http://localhost:8080` (no requiere cuenta).

## 5. Publicar una nueva versión

1. Cambia los archivos.
2. Sube `VERSION` en `sw.js`.
3. `npm test`
4. `git add . && git commit -m "..." && git push`

Pages se actualiza solo en 1-2 minutos. Los teléfonos toman la versión nueva la siguiente vez que abren la app con internet (a veces hay que cerrarla y abrirla dos veces).

## Pruebas manuales recomendadas en el teléfono real

- [ ] La cámara se abre al tocar "Tomar foto".
- [ ] La firma se dibuja con el dedo sin que la pantalla se desplace.
- [ ] El botón "Abrir WhatsApp" abre WhatsApp con el mensaje escrito.
- [ ] Aa agranda la letra y nada se corta.
- [ ] En modo avión, la app abre y registra un paquete.
- [ ] La descarga del CSV permite guardarlo o compartirlo.
