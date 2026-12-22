package com.quincy.app.sistema;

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
