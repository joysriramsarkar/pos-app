// Next.js instrumentation hook — runs once on server startup (not during build or tests)
// https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      await import("@/lib/env");
    } catch (e) {
      console.error("[instrumentation] Failed to load env:", e);
      // MP-34: Next.js swallows instrumentation errors and keeps serving, which
      // turned the production fail-fast in lib/env.ts into a mere log line.
      // Exit so a misconfigured deployment fails loudly at boot instead of
      // failing mysteriously on individual requests.
      if (
        process.env.NODE_ENV === "production" &&
        process.env.NEXT_PHASE !== "phase-production-build"
      ) {
        process.exit(1);
      }
    }

    // C6: ALLOWED_ORIGINS check
    if (process.env.NODE_ENV === "production" && !process.env.ALLOWED_ORIGINS) {
      console.warn(
        "[STARTUP] ALLOWED_ORIGINS environment variable is not explicitly set. Default origins will apply."
      );
    }
  }
}
