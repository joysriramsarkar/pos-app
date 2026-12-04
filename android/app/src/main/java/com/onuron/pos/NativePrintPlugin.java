package com.onuron.pos;

import android.content.Context;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintManager;
import android.webkit.WebView;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Opens the real Android system print dialog for a generated invoice PDF.
 *
 * Capacitor's WebView does not implement window.print(), so the web layer
 * generates the PDF, writes it to the app cache and calls this bridge.
 */
@CapacitorPlugin(name = "NativePrint")
public class NativePrintPlugin extends Plugin {

    @PluginMethod
    public void printPdf(PluginCall call) {
        String path = call.getString("path");
        if (path == null || path.isEmpty()) {
            call.reject("path is required");
            return;
        }

        String rawPath = path.startsWith("file://") ? Uri.parse(path).getPath() : path;
        if (rawPath == null) {
            call.reject("Invalid file path");
            return;
        }

        final File file = new File(rawPath);
        if (!file.exists()) {
            call.reject("PDF file not found: " + rawPath);
            return;
        }

        final String jobName = call.getString("jobName", "Invoice");
        final Context context = getContext();

        getActivity().runOnUiThread(() -> {
            try {
                PrintManager printManager =
                    (PrintManager) context.getSystemService(Context.PRINT_SERVICE);
                if (printManager == null) {
                    call.reject("Android print service is unavailable");
                    return;
                }
                printManager.print(jobName, new PdfFilePrintAdapter(file), null);
                JSObject result = new JSObject();
                result.put("success", true);
                call.resolve(result);
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "Could not open print dialog", e);
            }
        });
    }

    /**
     * Fallback used by older/deployed web builds that call window.print().
     * Printing the WebView itself honours the app's @media print styles, which
     * hide everything except the invoice/receipt surface.
     */
    @PluginMethod
    public void printWebView(PluginCall call) {
        final String jobName = call.getString("jobName", "Invoice");

        getActivity().runOnUiThread(() -> {
            try {
                WebView webView = getBridge().getWebView();
                PrintManager printManager =
                    (PrintManager) getContext().getSystemService(Context.PRINT_SERVICE);
                if (printManager == null) {
                    call.reject("Android print service is unavailable");
                    return;
                }

                PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(jobName);
                printManager.print(jobName, adapter, null);

                JSObject result = new JSObject();
                result.put("success", true);
                call.resolve(result);
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "Could not open print dialog", e);
            }
        });
    }

    private static class PdfFilePrintAdapter extends PrintDocumentAdapter {
        private final File file;

        PdfFilePrintAdapter(File file) {
            this.file = file;
        }

        @Override
        public void onLayout(
            PrintAttributes oldAttributes,
            PrintAttributes newAttributes,
            CancellationSignal cancellationSignal,
            LayoutResultCallback callback,
            Bundle extras
        ) {
            if (cancellationSignal.isCanceled()) {
                callback.onLayoutCancelled();
                return;
            }

            PrintDocumentInfo info = new PrintDocumentInfo.Builder(file.getName())
                .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                .setPageCount(PrintDocumentInfo.PAGE_COUNT_UNKNOWN)
                .build();

            callback.onLayoutFinished(info, true);
        }

        @Override
        public void onWrite(
            PageRange[] pages,
            ParcelFileDescriptor destination,
            CancellationSignal cancellationSignal,
            WriteResultCallback callback
        ) {
            try (
                InputStream input = new FileInputStream(file);
                OutputStream output = new FileOutputStream(destination.getFileDescriptor())
            ) {
                byte[] buffer = new byte[8192];
                int length;
                while ((length = input.read(buffer)) > 0) {
                    if (cancellationSignal.isCanceled()) {
                        callback.onWriteCancelled();
                        return;
                    }
                    output.write(buffer, 0, length);
                }
                output.flush();
                callback.onWriteFinished(new PageRange[] { PageRange.ALL_PAGES });
            } catch (Exception e) {
                callback.onWriteFailed(e.getMessage() != null ? e.getMessage() : "Write failed");
            }
        }
    }
}
