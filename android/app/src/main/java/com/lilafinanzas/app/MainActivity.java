package com.lilafinanzas.app;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final int LIGHT_BG = Color.parseColor("#FAF8FF");
    private static final int DARK_BG = Color.parseColor("#130E1E");

    // null = follow Android system uiMode; true/false = explicit user override
    private Boolean overrideDarkMode = null;
    private boolean bridgeRegistered = false;

    private final class ThemeBridge {
        @JavascriptInterface
        public boolean isSystemDark() {
            return isSystemDarkMode();
        }

        @JavascriptInterface
        public void setTheme(String mode, boolean isDark) {
            runOnUiThread(() -> {
                if ("system".equals(mode)) {
                    overrideDarkMode = null;
                    applySystemBars(isSystemDarkMode());
                } else {
                    overrideDarkMode = isDark;
                    applySystemBars(isDark);
                }
            });
        }

        @JavascriptInterface
        public void setDark(boolean isDark) {
            runOnUiThread(() -> {
                overrideDarkMode = isDark;
                applySystemBars(isDark);
            });
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applySystemBars(resolveEffectiveDarkMode());
        registerThemeBridgeIfReady();

        View content = findViewById(android.R.id.content);
        if (content != null) {
            ViewCompat.setOnApplyWindowInsetsListener(content, (v, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars()
                        | WindowInsetsCompat.Type.displayCutout()
                        | WindowInsetsCompat.Type.ime()
                );
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(content);
        }
    }

    @Override
    public void onStart() {
        super.onStart();
        registerThemeBridgeIfReady();
    }

    @Override
    public void onResume() {
        super.onResume();
        registerThemeBridgeIfReady();
        boolean isDark = resolveEffectiveDarkMode();
        applySystemBars(isDark);
        notifyWebViewSystemTheme(isSystemDarkMode());
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        boolean sysDark =
            (newConfig.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        if (overrideDarkMode == null) {
            applySystemBars(sysDark);
        }
        notifyWebViewSystemTheme(sysDark);
    }

    private void registerThemeBridgeIfReady() {
        if (bridgeRegistered || getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        if (webView != null) {
            webView.addJavascriptInterface(new ThemeBridge(), "LilaNativeTheme");
            bridgeRegistered = true;
        }
    }

    private boolean isSystemDarkMode() {
        int nightFlags =
            getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return nightFlags == Configuration.UI_MODE_NIGHT_YES;
    }

    private boolean resolveEffectiveDarkMode() {
        return overrideDarkMode != null ? overrideDarkMode : isSystemDarkMode();
    }

    private void applySystemBars(boolean isDark) {
        int bgColor = isDark ? DARK_BG : LIGHT_BG;
        getWindow().getDecorView().setBackgroundColor(bgColor);
        getWindow().setStatusBarColor(bgColor);
        getWindow().setNavigationBarColor(bgColor);
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setBackgroundColor(bgColor);
        }
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            // Light bars = dark icons (for light mode); false = light icons (for dark mode)
            controller.setAppearanceLightStatusBars(!isDark);
            controller.setAppearanceLightNavigationBars(!isDark);
        }
    }

    private void notifyWebViewSystemTheme(boolean isSystemDark) {
        if (getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        if (webView == null) return;
        String js =
            "window.dispatchEvent(new CustomEvent('lila-native-system-theme',{detail:{isDark:"
                + isSystemDark
                + "}}));";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }
}
