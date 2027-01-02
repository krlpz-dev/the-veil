package io.github.krlpzdev.theveil;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/** The game, whole, on the phone: one page that fills the glass. Every file it asks for is taken from the application, under an address that nobody else can have. */
public class Veil extends Activity {
    // Kept by Google for this very use: it never leads anywhere on the network. What he has done is kept under it, so it can never change.
    private static final String HOST = "appassets.androidplatform.net", ROOT = "/game/", HOME = "https://" + HOST + ROOT + "index.html", SITE = "https://krlpz-dev.github.io/the-veil-site/", JOIN = "theveilrpg.com";
    private static final Map<String, String> KINDS = new HashMap<>();
    static {
        String[] k = { "html", "text/html", "js", "text/javascript", "css", "text/css", "json", "application/json", "webmanifest", "application/manifest+json", "txt", "text/plain", "svg", "image/svg+xml", "png", "image/png", "webp", "image/webp", "mp3", "audio/mpeg", "mp4", "video/mp4", "woff2", "font/woff2", "glb", "model/gltf-binary", "bin", "application/octet-stream", "wasm", "application/wasm" };
        for (int i = 0; i < k.length; i += 2) KINDS.put(k[i], k[i + 1]);
    }

    private WebView web;
    private int lost;
    private Shop shop;
    private Account account;

    @Override protected void onCreate(Bundle was) {
        super.onCreate(was);
        WindowManager.LayoutParams p = getWindow().getAttributes();
        if (Build.VERSION.SDK_INT >= 28) p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        getWindow().setAttributes(p);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        shop = new Shop(this, o -> says("VEIL_SHOP", o));
        account = new Account(this, o -> says("VEIL_ACCOUNT", o));
        opens(was == null ? called(getIntent()) : null);
    }

    /** Somebody has invited him, and he has touched the link: the code of their door, or null. Whoever comes back by the list of what was open has not touched it again. */
    private static String called(Intent i) {
        Uri u = i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0 ? null : i.getData();
        if (u == null || !u.isHierarchical() || !JOIN.equals(u.getHost())) return null;
        String said = u.getFragment() != null ? u.getFragment() : u.getQuery();
        return said != null && said.matches("j=[a-z0-9]{6,20}") ? said : null;
    }

    /** The game was open already: the page sees its address change, and does the rest (src/main.js, company). */
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); String to = called(i); if (to != null && web != null) web.evaluateJavascript("location.hash = '" + to + "'", null); }

    private void opens(String to) {
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(v -> true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Shell(), "Shell");
        web.setWebViewClient(new Files());
        setContentView(web, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        fills();
        web.loadUrl(to == null ? HOME : HOME + '#' + to);
    }

    /** What the shop or his account has to say, once the page is there to hear it (src/game/shop.js, src/game/cloud.js). */
    private void says(String to, String json) { if (web != null) web.evaluateJavascript("window." + to + " && " + to + "(" + json + ")", null); }

    /** What the page can ask of the phone (src/app.js, src/game/shop.js, src/game/cloud.js). */
    private final class Shell {
        @JavascriptInterface public void closes() { runOnUiThread(Veil.this::finishAndRemoveTask); }
        @JavascriptInterface public void shares(String text) { runOnUiThread(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null))); }
        /** A page of the site, and nothing else, in the browser of the phone. */
        @JavascriptInterface public void opens(String page) { if (page == null || !page.matches("[a-z]+/(\\?lang=[a-z]{2})?")) return; runOnUiThread(() -> { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(SITE + page))); } catch (ActivityNotFoundException e) { /* there is no browser on this phone */ } }); }
        @JavascriptInterface public boolean owns() { return shop.owns(); }
        @JavascriptInterface public void shops() { runOnUiThread(shop::shops); }
        @JavascriptInterface public void buys() { runOnUiThread(shop::buys); }
        @JavascriptInterface public void restores() { runOnUiThread(shop::restores); }
        @JavascriptInterface public void enters() { runOnUiThread(account::enters); }
        @JavascriptInterface public void leaves() { runOnUiThread(account::leaves); }
    }

    private final class Files extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest ask) {
            Uri u = ask.getUrl(); String path = u.getPath();
            if (Shop.ONLINE && !HOST.equals(u.getHost())) return null;
            if (!HOST.equals(u.getHost()) || path == null || !path.startsWith(ROOT)) return none();
            int dot = path.lastIndexOf('.'); String kind = KINDS.get(path.substring(dot + 1));
            if (kind == null) kind = "application/octet-stream";
            try {
                Map<String, String> says = new HashMap<>(); says.put("Cache-Control", "no-store");
                return new WebResourceResponse(kind, kind.startsWith("text/") || kind.endsWith("json") ? "utf-8" : null, 200, "OK", says, getAssets().open(path.substring(1), AssetManager.ACCESS_STREAMING));
            } catch (IOException e) { return none(); }
        }

        private WebResourceResponse none() { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0])); }

        /** Nothing in the game leads anywhere else. */
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest ask) { return !HOST.equals(ask.getUrl().getHost()); }

        /** The phone took its memory back while he was elsewhere: the game opens again. Not for ever, if it cannot stand up. */
        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail how) {
            if (view == web) { ((ViewGroup) view.getParent()).removeView(view); view.destroy(); web = null; if (++lost > 3) finishAndRemoveTask(); else opens(null); }
            return true;
        }
    }

    private void fills() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) { c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); }
        } else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean on) { super.onWindowFocusChanged(on); if (on) fills(); }

    /** The way back: the page leaves what is open (src/app.js). When there is nothing behind, the game steps aside and stays as it is. */
    @Override public void onBackPressed() { if (web != null) web.evaluateJavascript("window.VEIL_BACK ? VEIL_BACK() : false", r -> { if ("false".equals(r)) moveTaskToBack(true); }); }

    @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); fills(); shop.looks(); }
    @Override protected void onDestroy() { if (web != null) web.destroy(); shop.ends(); super.onDestroy(); }
}
