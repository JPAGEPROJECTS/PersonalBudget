// Genera el APK de Android con Capacitor: npm run apk
// Igual que ProDo (apps/web/scripts/build-apk.mjs):
// 1. Copia la web a www/.
// 2. Crea/sincroniza el proyecto Android (carpeta android/) y le pone el plugin de colores de las barras.
// 3. Compila con Gradle y deja el APK en entregables/Quincy.apk.
// Necesita el Android SDK y el JDK 21.
import { execSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import sharp from "sharp";

const raiz = resolve(import.meta.dirname, "..");
const esWindows = process.platform === "win32";
const correr = (cmd, o = {}) => { console.log(`\n> ${cmd}`); execSync(cmd, { cwd: raiz, stdio: "inherit", ...o }); };

// ---------- 1. Web ----------
correr("node scripts/build-web.mjs");

// ---------- 2. Proyecto Android ----------
if (!existsSync(join(raiz, "android"))) correr("npx cap add android");
correr("npx cap sync android");

// Código nativo: barras del sistema con el color del tema (mismo plugin que ProDo, con otro nombre)
const java = join(raiz, "android/app/src/main/java/com/quincy/app");
mkdirSync(join(java, "sistema"), { recursive: true });
writeFileSync(join(java, "MainActivity.java"), `package com.quincy.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.quincy.app.sistema.SistemaPlugin;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Colores de las barras del sistema según el tema (apariencia.js → QuincySistema.colores)
        registerPlugin(SistemaPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
            getWindow().setNavigationBarContrastEnforced(false);
        }
    }
}
`);
writeFileSync(join(java, "sistema/SistemaPlugin.java"), `package com.quincy.app.sistema;

import android.graphics.Color;
import android.os.Build;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Pinta las barras del sistema (estado y navegación) con el fondo del tema elegido en Apariencia. */
@CapacitorPlugin(name = "QuincySistema")
public class SistemaPlugin extends Plugin {

    @PluginMethod
    public void colores(PluginCall call) {
        final String fondo = call.getString("fondo", "#F6F6F1");
        final boolean claro = Boolean.TRUE.equals(call.getBoolean("claro", true));
        getActivity().runOnUiThread(() -> {
            try {
                int color = Color.parseColor(fondo);
                Window w = getActivity().getWindow();
                w.getDecorView().setBackgroundColor(color);
                w.setNavigationBarColor(color);
                w.setStatusBarColor(Color.TRANSPARENT);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    w.setNavigationBarContrastEnforced(false);
                    w.setStatusBarContrastEnforced(false);
                }
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().setBackgroundColor(color);
                }
                WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
                c.setAppearanceLightStatusBars(claro);
                c.setAppearanceLightNavigationBars(claro);
                call.resolve(new JSObject());
            } catch (IllegalArgumentException e) {
                call.reject("Color inválido: " + fondo);
            }
        });
    }
}
`);

// Íconos del lanzador (recursos/icono.png, 1024 px: marco + Q sobre verde botella)
const icono = join(raiz, "recursos/icono.png");
const VERDE = "#136F52";
for (const [d, px] of Object.entries({ mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 })) {
  const carpeta = join(raiz, `android/app/src/main/res/mipmap-${d}`);
  mkdirSync(carpeta, { recursive: true });
  await sharp(icono).resize(px, px).png().toFile(join(carpeta, "ic_launcher.png"));
  const r = Math.round(px / 2);
  const circulo = Buffer.from(`<svg width="${px}" height="${px}"><circle cx="${r}" cy="${r}" r="${r}"/></svg>`);
  await sharp(icono).resize(px, px).composite([{ input: circulo, blend: "dest-in" }]).png().toFile(join(carpeta, "ic_launcher_round.png"));
  // Primer plano del ícono adaptable (108 dp): el ícono ya trae margen, se usa entero
  const fg = Math.round(px * 2.25);
  await sharp(icono).resize(fg, fg).png().toFile(join(carpeta, "ic_launcher_foreground.png"));
}
const fondo = join(raiz, "android/app/src/main/res/values/ic_launcher_background.xml");
if (existsSync(fondo)) writeFileSync(fondo, readFileSync(fondo, "utf8").replace(/#[0-9A-Fa-f]{6}/, VERDE));

// ---------- 3. Gradle ----------
const javaHome = process.env.JAVA_HOME_APK ?? buscarJdk();
const androidHome = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? join(process.env.LOCALAPPDATA ?? homedir(), "Android", "Sdk");
writeFileSync(join(raiz, "android/local.properties"), `sdk.dir=${androidHome.replace(/\\/g, "/")}\n`);
correr(`${esWindows ? ".\\gradlew.bat" : "./gradlew"} assembleDebug --no-daemon`, {
  cwd: join(raiz, "android"),
  env: { ...process.env, ...(javaHome ? { JAVA_HOME: javaHome } : {}), ANDROID_HOME: androidHome },
});

const apk = join(raiz, "android/app/build/outputs/apk/debug/app-debug.apk");
mkdirSync(join(raiz, "entregables"), { recursive: true });
copyFileSync(apk, join(raiz, "entregables/Quincy.apk"));
console.log(`\nAPK listo: ${join(raiz, "entregables/Quincy.apk")}`);

function buscarJdk() {
  const c = esWindows
    ? ["C:/Program Files/Java/jdk-21.0.10", "C:/Program Files/Java/jdk-21", "C:/Program Files/Android/Android Studio/jbr"]
    : ["/usr/lib/jvm/java-21-openjdk", "/usr/lib/jvm/java-21-openjdk-amd64"];
  return c.find((x) => existsSync(x));
}
