package com.sraatolye.odak;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

/**
 * Uygulamanın Android kabuğu.
 * Uygulamanın kendisi app/src/main/assets/index.html sayfasıdır; bu sınıf onu tam ekran açar,
 * geri tuşunu sayfaya iletir ve sayfanın istediği telefon işlerini yapar:
 * titreşim, odak oturumunda ekranı açık tutup kısma ve karartma, yazıyı paylaşma.
 */
public class MainActivity extends Activity {
    private static final String SAYFA = "file:///android_asset/index.html";
    /** Sayfanın zemin rengiyle aynı. */
    private static final int ZEMIN = 0xFFF6F5F1;
    private static final int SIYAH = 0xFF000000;

    private FrameLayout kok;
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        kok = new FrameLayout(this);
        kok.setBackgroundColor(ZEMIN);
        web = new WebView(this);
        web.setBackgroundColor(ZEMIN);
        kok.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(kok);
        getWindow().getDecorView().setBackgroundColor(ZEMIN);

        cubuklariAyarla(kok);
        cubukRenkleri(false);
        sayfayiAyarla();
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::geri);
        }
        web.loadUrl(SAYFA);
    }

    /** Ekran kenardan kenara çizilir; içerik durum çubuğu, gezinme çubuğu ve klavye kadar içeride durur. */
    @SuppressWarnings("deprecation")
    private void cubuklariAyarla(View kokGorunum) {
        Window w = getWindow();
        w.setStatusBarColor(Color.TRANSPARENT);
        w.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 29) {
            w.setStatusBarContrastEnforced(false);
            w.setNavigationBarContrastEnforced(false);
        }
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
        }
        kokGorunum.setOnApplyWindowInsetsListener((v, insets) -> {
            int sol, ust, sag, alt;
            if (Build.VERSION.SDK_INT >= 30) {
                Insets s = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                Insets k = insets.getInsets(WindowInsets.Type.ime());
                sol = s.left;
                ust = s.top;
                sag = s.right;
                alt = Math.max(s.bottom, k.bottom);
            } else {
                sol = insets.getSystemWindowInsetLeft();
                ust = insets.getSystemWindowInsetTop();
                sag = insets.getSystemWindowInsetRight();
                alt = insets.getSystemWindowInsetBottom();
            }
            v.setPadding(sol, ust, sag, alt);
            return insets;
        });
    }

    /** Açık zeminde sistem çubuklarındaki simgeler koyu, karanlık odak ekranında açık renk olur. */
    @SuppressWarnings("deprecation")
    private void cubukRenkleri(boolean karanlik) {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                int acik = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(karanlik ? 0 : acik, acik);
            }
        } else {
            int f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
            if (!karanlik) f |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            w.getDecorView().setSystemUiVisibility(f);
        }
    }

    private void sayfayiAyarla() {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // kayıtlar bu depoda (localStorage) tutulur
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(false); // süre başlayınca ve bitince çalan zil için
        s.setTextZoom(Math.min(s.getTextZoom(), 125));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.addJavascriptInterface(new Kopru(), "Kabuk");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest istek) {
                Uri u = istek.getUrl();
                if ("file".equals(u.getScheme())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u)); // dış bağlantılar tarayıcıda açılır
                } catch (Exception e) {
                    // açacak uygulama yoksa bir şey yapma
                }
                return true;
            }
        });
    }

    /** Geri tuşu: açık pencereyi ya da egzersiz ekranını kapatır; ana sayfadaysan uygulamayı arka plana alır. */
    private void geri() {
        if (web == null) {
            moveTaskToBack(true);
            return;
        }
        web.evaluateJavascript("(window.kabukGeri && window.kabukGeri()) ? 1 : 0", sonuc -> {
            if (!"1".equals(sonuc)) moveTaskToBack(true);
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        geri(); // Android 12 ve öncesi
    }

    @Override
    protected void onPause() {
        // Odak oturumu sürerken uygulamadan çıkılırsa deneme yarıda kalır; sayfa bunu buradan öğrenir.
        if (web != null) {
            web.evaluateJavascript("window.kabukArkaPlan && window.kabukArkaPlan()", null);
            web.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) {
            web.onResume();
            web.evaluateJavascript("window.kabukOnPlan && window.kabukOnPlan()", null);
        }
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.removeJavascriptInterface("Kabuk");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    // ───────────── Titreşim, karanlık ekran, paylaşma, sürüm ─────────────

    /** desen: "bekle,titre,bekle,titre…" milisaniye; örnek "0,45". */
    @SuppressWarnings("deprecation")
    private void titresimYap(String desen) {
        try {
            String[] parcalar = desen.split(",");
            long[] sureler = new long[parcalar.length];
            boolean titresimVar = false;
            for (int i = 0; i < parcalar.length; i++) {
                sureler[i] = Math.max(0L, Math.min(2000L, Long.parseLong(parcalar[i].trim())));
                if (i % 2 == 1 && sureler[i] > 0) titresimVar = true;
            }
            if (!titresimVar) return;
            Vibrator v;
            if (Build.VERSION.SDK_INT >= 31) {
                VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                v = vm == null ? null : vm.getDefaultVibrator();
            } else {
                v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (v == null || !v.hasVibrator()) return;
            v.vibrate(VibrationEffect.createWaveform(sureler, -1));
        } catch (Exception e) {
            // titreşim yoksa geç
        }
    }

    /** Odak oturumunda kenarlar da siyah olur, sistem çubuklarındaki simgeler açık renge döner. */
    private void karanlikUygula(boolean karanlik) {
        int zemin = karanlik ? SIYAH : ZEMIN;
        if (kok != null) kok.setBackgroundColor(zemin);
        if (web != null) web.setBackgroundColor(zemin);
        getWindow().getDecorView().setBackgroundColor(zemin);
        cubukRenkleri(karanlik);
    }

    /** 0–1 arası ekran parlaklığı; -1 telefonun kendi ayarına döner. Yalnızca bu uygulama açıkken geçerli. */
    private void parlaklikUygula(float deger) {
        Window w = getWindow();
        WindowManager.LayoutParams lp = w.getAttributes();
        lp.screenBrightness = deger < 0 ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE : Math.min(1f, deger);
        w.setAttributes(lp);
    }

    private void paylasimAc(String metin) {
        try {
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_TEXT, metin);
            startActivity(Intent.createChooser(i, "Paylaş"));
        } catch (Exception e) {
            // paylaşacak uygulama yok
        }
    }

    @SuppressWarnings("deprecation")
    private String surumAdi() {
        try {
            PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0);
            return p.versionName == null ? "" : p.versionName;
        } catch (Exception e) {
            return "";
        }
    }

    /** Sayfanın çağırdığı köprü (sayfada window.Kabuk). Bu metotlar ayrı bir iş parçacığında çalışır. */
    private class Kopru {
        @JavascriptInterface
        public void ekranAcik(boolean acik) {
            runOnUiThread(() -> {
                if (acik) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        @JavascriptInterface
        public void karanlik(boolean karanlik) {
            runOnUiThread(() -> karanlikUygula(karanlik));
        }

        @JavascriptInterface
        public void parlaklik(String deger) {
            float d;
            try {
                d = Float.parseFloat(deger);
            } catch (Exception e) {
                d = -1f;
            }
            final float son = d;
            runOnUiThread(() -> parlaklikUygula(son));
        }

        @JavascriptInterface
        public void titret(String desen) {
            titresimYap(desen);
        }

        @JavascriptInterface
        public void paylas(String metin) {
            runOnUiThread(() -> paylasimAc(metin));
        }

        @JavascriptInterface
        public String surum() {
            return surumAdi();
        }
    }
}
