package com.lifeassistant.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognizerIntent;
import android.view.View;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import androidx.browser.customtabs.CustomTabsIntent;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;

/**
 * The site, full screen, plus the few things a page cannot do for itself:
 * feed the home screen widgets, hear a sentence, hand a file to the calendar.
 */
public class MainActivity extends Activity {
    static final String EXTRA_PATH = "path";
    private static final int LISTEN = 1;
    private static final String ERROR_PAGE = "https://appassets.invalid/offline";

    private FrameLayout root;
    private WebView web;
    private JavaScriptReplyProxy listener;
    private String lastUrl;

    /** opens the app on one of its own pages; used by every widget */
    static Intent open(Context context, String path) {
        return new Intent(context, MainActivity.class)
                .setAction(Intent.ACTION_VIEW)
                // makes each target a distinct PendingIntent
                .setData(Uri.parse("life:" + path))
                .putExtra(EXTRA_PATH, path)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }

    /** only an address inside the app; anything else opens the front page */
    static String safePath(String path) {
        return path != null && path.startsWith("/") && !path.startsWith("//") ? path : "/";
    }

    /** the page an intent asks for; null when it only brings the app forward */
    static String pathOf(Intent intent) {
        Uri link = intent.getData();
        if (link != null && BuildConfig.APPLICATION_ID.equals(link.getScheme())) {
            // Anyone can open this address, so it leads to the sign-in page and
            // nowhere else. The code in it is useless without the secret the
            // page kept when it started.
            String answer = link.getEncodedQuery() != null
                    ? link.getEncodedQuery() : link.getEncodedFragment();
            return answer == null ? "/auth" : "/auth?" + answer;
        }
        return intent.getStringExtra(EXTRA_PATH);
    }

    static boolean isOwn(Uri url) {
        Uri app = Uri.parse(BuildConfig.APP_URL);
        String base = app.getPath() == null ? "" : app.getPath();
        String path = url.getPath() == null ? "" : url.getPath();
        return "https".equals(url.getScheme())
                && app.getAuthority().equals(url.getAuthority())
                && (path.equals(base) || path.startsWith(base + "/"));
    }

    @Override
    @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        root.addView(web);
        setContentView(root);

        // the page keeps its full height; the system bars get plain background
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars()
                    | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        paint((getResources().getConfiguration().uiMode
                & android.content.res.Configuration.UI_MODE_NIGHT_MASK)
                == android.content.res.Configuration.UI_MODE_NIGHT_YES);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        // tells the page this shell can bring a sign-in back (social.ts)
        settings.setUserAgentString(settings.getUserAgentString()
                + " LifeAssistantApp/" + BuildConfig.VERSION_CODE);
        web.setWebViewClient(new Client());

        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            Uri app = Uri.parse(BuildConfig.APP_URL);
            WebViewCompat.addWebMessageListener(web, "LifeApp",
                    Collections.singleton(app.getScheme() + "://" + app.getAuthority()),
                    (view, message, origin, isMainFrame, reply) -> {
                        if (isMainFrame) receive(message.getData(), reply);
                    });
        }

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
        if (state == null || web.restoreState(state) == null) {
            load(pathOf(getIntent()));
        }
    }

    private void load(String path) {
        lastUrl = BuildConfig.APP_URL + safePath(path);
        web.loadUrl(lastUrl);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String path = pathOf(intent);
        if (path == null) return;
        // the running page moves itself; if it is not there yet, load
        web.evaluateJavascript("!!(window.lifeOpen && window.lifeOpen("
                + JSONObject.quote(safePath(path)) + "))", result -> {
            if (!"true".equals(result)) load(path);
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    @Override
    protected void onDestroy() {
        root.removeView(web);
        web.destroy();
        super.onDestroy();
    }

    private void goBack() {
        if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        goBack();
    }

    private void paint(boolean dark) {
        root.setBackgroundColor(Color.parseColor(dark ? "#081410" : "#f1f4f3"));
        androidx.core.view.WindowInsetsControllerCompat bars =
                WindowCompat.getInsetsController(getWindow(), root);
        bars.setAppearanceLightStatusBars(!dark);
        bars.setAppearanceLightNavigationBars(!dark);
    }

    private void receive(String text, JavaScriptReplyProxy reply) {
        try {
            JSONObject message = new JSONObject(text);
            switch (message.optString("type")) {
                case "snapshot":
                    Snapshot.save(this, message.getJSONObject("data").toString());
                    BaseWidget.refreshAll(this);
                    break;
                case "clear":
                    Snapshot.save(this, null);
                    BaseWidget.refreshAll(this);
                    break;
                case "theme":
                    paint(message.getBoolean("dark"));
                    break;
                case "listen":
                    listen(reply);
                    break;
                case "calendar":
                    openCalendarFile(message.getString("text"));
                    break;
                case "signIn":
                    openSignIn(Uri.parse(message.getString("url")));
                    break;
                default:
                    break;
            }
        } catch (JSONException | IOException error) {
            Toast.makeText(this, R.string.failed, Toast.LENGTH_SHORT).show();
        }
    }

    /** Google does not sign anyone in inside a WebView; a browser tab may */
    private void openSignIn(Uri url) {
        if (!"https".equals(url.getScheme())) return;
        try {
            new CustomTabsIntent.Builder().build().launchUrl(this, url);
        } catch (ActivityNotFoundException error) {
            Toast.makeText(this, R.string.failed, Toast.LENGTH_SHORT).show();
        }
    }

    private void listen(JavaScriptReplyProxy reply) {
        listener = reply;
        try {
            startActivityForResult(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                            RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "tr-TR")
                    .putExtra(RecognizerIntent.EXTRA_PROMPT, getString(R.string.listen_prompt)),
                    LISTEN);
        } catch (ActivityNotFoundException error) {
            heard(null, getString(R.string.no_speech));
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != LISTEN) return;
        ArrayList<String> texts = data == null ? null
                : data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        heard(texts == null || texts.isEmpty() ? null : texts.get(0), null);
    }

    private void heard(String text, String error) {
        if (listener == null) return;
        try {
            listener.postMessage(new JSONObject()
                    .put("type", "heard").put("text", text).put("error", error).toString());
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
        listener = null;
    }

    private void openCalendarFile(String text) throws IOException {
        File folder = new File(getCacheDir(), "share");
        if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("share");
        File file = new File(folder, "life-assistant.ics");
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(text.getBytes(StandardCharsets.UTF_8));
        }
        Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".files", file);
        try {
            startActivity(new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "text/calendar")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        } catch (ActivityNotFoundException error) {
            Toast.makeText(this, R.string.no_calendar, Toast.LENGTH_LONG).show();
        }
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (ERROR_PAGE.equals(url.toString())) {
                web.loadUrl(lastUrl);
                return true;
            }
            if (isOwn(url)) return false;
            String scheme = url.getScheme();
            // a page may open the browser, the dialler or mail; nothing else
            if ("https".equals(scheme) || "http".equals(scheme)
                    || "tel".equals(scheme) || "mailto".equals(scheme)) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (ActivityNotFoundException ignored) {
                    Toast.makeText(MainActivity.this, R.string.failed, Toast.LENGTH_SHORT).show();
                }
            }
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap icon) {
            if (isOwn(Uri.parse(url))) lastUrl = url;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request,
                WebResourceError error) {
            if (!request.isForMainFrame()) return;
            view.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'>"
                    + "<body style='font:17px sans-serif;padding:32vh 32px;text-align:center;"
                    + "background:#f1f4f3;color:#10221c'><p>" + getString(R.string.offline)
                    + "<p><a style='color:#0a6a4d;font-weight:bold' href='" + ERROR_PAGE + "'>"
                    + getString(R.string.retry) + "</a>", "text/html", "utf-8", null);
        }
    }
}
