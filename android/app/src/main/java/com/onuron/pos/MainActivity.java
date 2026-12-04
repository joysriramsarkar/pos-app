package com.onuron.pos;

import android.os.Bundle;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    /**
     * Web builds that still call window.print() cannot print inside a WebView.
     * Redirect that call to the native Android print dialog, which prints the
     * current WebView using the app's @media print rules.
     */
    private static final String PRINT_SHIM_JS =
        "(function(){" +
        "if(window.__onuronPrintShimInstalled)return;" +
        "window.__onuronPrintShimInstalled=true;" +
        "window.print=function(){" +
        "try{window.Capacitor.Plugins.NativePrint.printWebView({jobName:'Invoice'});}catch(e){}" +
        "};" +
        "})();";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativePrintPlugin.class);
        super.onCreate(savedInstanceState);

        final WebView webView = getBridge().getWebView();
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView view) {
                injectPrintShim(view);
            }
        });

        // Catch the first page if its onPageLoaded event fired during super.
        webView.post(() -> injectPrintShim(webView));
    }

    private void injectPrintShim(WebView webView) {
        if (webView == null) return;
        webView.evaluateJavascript(PRINT_SHIM_JS, null);
    }
}
