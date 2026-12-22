# Quincy — decisiones del proyecto

Presupuesto quincenal (gastos, deudas, ahorro, préstamos). Web estática (HTML + CSS + JS sin framework) con datos en Supabase y APK de Android con Capacitor.

## Ecosistema con ProDo

Quincy y ProDo (`C:\JPROJECTS\ProDo`) se ven y se manejan como una sola familia. Al tocar el diseño, mantenerlas iguales:

- **Tokens**: mismos nombres y valores que `ProDo/apps/web/src/app/globals.css` (`--bg`, `--surface`, `--surface-2/3`, `--line`, `--line-2`, `--text`, `--text-2`, `--muted`, `--accent`, `--accent-ink`, `--accent-text`, `--accent-soft`, `--accent-line`, `--danger`, `--scrim`, `--sheet`, `--nav`, radios 8/14/20). Nada de colores sueltos en los componentes.
- **Temas**: los mismos 9 (claro, papel, sepia, contraste-claro, oscuro, grafito, bosque, amoled, contraste-oscuro) con `data-tema` en `<html>` y `.dark` en los oscuros; mismos acentos (`data-acento`), texto (`data-texto`), densidad, movimiento y fuente (Inter / Atkinson / Literata). Cada app tiene su acento propio: ProDo lima, Quincy **verde botella** (`botella`, el de `:root`).
- La lógica vive en `apariencia.js` (espejo de `ProDo/lib/apariencia.ts`, claves `quincy-*`) y en el script en línea de `index.html` (sin parpadeo). Si se agrega un tema o acento, hacerlo en las dos apps.
- **Iconos**: solo Lucide, trazo 2, tamaños 16/20/24, desde `iconos.js` (`ic("nombre", tam)` en JS, `data-ic="nombre:tam"` en HTML). Para agregar uno, copiar su contenido de lucide.dev. **Nunca emojis en la interfaz** (tampoco dentro de `<option>`).
- Componentes con los mismos nombres de ProDo cuando aplica: botón (`.btn`, `.btn.primary`, `.btn.danger`), botón de icono 44 × 44 (`.icon-btn`), etiqueta de sección (`.label`), segmentado (`.seg`), hoja inferior (`dialog.sheet`).
- APK: mismo esquema que ProDo (`com.<app>.app`, plugin nativo `<App>Sistema.colores({ fondo, claro })` para las barras del sistema, JDK 21).

## Reglas

- Textos visibles en español. No cambiar la lógica de cálculo, el esquema ni las políticas cuando la tarea es visual.
- La base es la de `schema.sql` (login propio con token en `x-session-token`, RLS por usuario). Cambios a la base: en `schema.sql`, que se puede volver a ejecutar.
- Sin CDN: Supabase (`vendor/supabase.js`) y las fuentes (`fonts/`) van en el proyecto para que funcione sin conexión.
- Al publicar: subir `CACHE` en `sw.js` y los `?v=` de `index.html`/`sw.js`. APK: `pnpm apk` → `entregables/Quincy.apk`.
- Probar en 390 × 844 sin scroll horizontal. Para ver la app sin tocar la base de producción: bloquear `*.supabase.co` y precargar `pb_session` + `pb_cache:<id>` en localStorage (se abre con los datos guardados).
