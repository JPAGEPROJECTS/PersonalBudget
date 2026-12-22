// Copia los archivos de la web a www/ (la carpeta que Capacitor mete en el APK).
// La web en sí no necesita compilarse: es HTML, CSS y JS tal cual.
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const raiz = resolve(import.meta.dirname, "..");
const www = join(raiz, "www");
const ARCHIVOS = ["index.html", "styles.css", "app.js", "config.js", "iconos.js", "apariencia.js", "manifest.webmanifest", "sw.js"];
const CARPETAS = ["vendor", "fonts", "icons"];

rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
for (const a of ARCHIVOS) cpSync(join(raiz, a), join(www, a));
for (const c of CARPETAS) cpSync(join(raiz, c), join(www, c), { recursive: true });
console.log("www/ lista");
