"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, Link2, Loader2 } from "lucide-react";

function GoogleMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3a7.2 7.2 0 0 1-10.7-3.8h-4v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.5-3.4A11.7 11.7 0 0 0 12 0 12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8Z" />
    </svg>
  );
}

/**
 * Settings → Google Account. The same card used to be buried at the bottom of
 * the Change Password tab, so most owners never found it. It is now its own
 * tab and can also be reached from the profile card.
 */
export default function GoogleAccountCard() {
  const { toast } = useToast();
  const { data: session, update: updateSession } = useSession();
  const [googleEmail, setGoogleEmail] = useState<string | null>(session?.user?.email ?? null);
  const [linkingGoogle, setLinkingGoogle] = useState(false);

  useEffect(() => {
    setGoogleEmail(session?.user?.email ?? null);
  }, [session?.user?.email]);

  const handleLinkGoogle = async () => {
    setLinkingGoogle(true);
    try {
      let idToken = "";
      let isNative = false;
      try {
        const { Capacitor } = await import("@capacitor/core");
        isNative = Capacitor.isNativePlatform();
      } catch {
        // browser
      }

      if (isNative) {
        const { FirebaseAuthentication } = await import("@capacitor-firebase/authentication");
        // Clear stale native state so the plugin shows the picker instead of
        // failing with "[16] Account reauth failed".
        try {
          await FirebaseAuthentication.signOut();
        } catch {
          // no cached session
        }
        await FirebaseAuthentication.signInWithGoogle();
        const result = await FirebaseAuthentication.getIdToken();
        idToken = result.token || "";
      } else {
        const { auth, signInWithPopup, GoogleAuthProvider } = await import("@/lib/firebase");
        if (!auth) throw new Error("Firebase লোড হয়নি। ইন্টারনেট সংযোগ চেক করুন।");
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        const result = await signInWithPopup(auth, provider);
        idToken = await result.user.getIdToken();
      }

      if (!idToken) throw new Error("Google থেকে ID টোকেন পাওয়া যায়নি।");

      const res = await fetch("/api/account/link-google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Google অ্যাকাউন্ট যুক্ত করা যায়নি।");

      setGoogleEmail(data.email || null);
      await updateSession({ email: data.email });
      toast({
        title: "Google অ্যাকাউন্ট যুক্ত হয়েছে",
        description: `${data.email} — এখন Google দিয়েও লগইন করতে পারবেন।`,
      });
    } catch (err: unknown) {
      toast({
        variant: "destructive",
        title: "Google যুক্ত করা যায়নি",
        description: err instanceof Error ? err.message : "আবার চেষ্টা করুন।",
      });
    } finally {
      setLinkingGoogle(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <GoogleMark className="h-5 w-5" />
          Google অ্যাকাউন্ট
        </CardTitle>
        <CardDescription>
          Google দিয়ে লগইন করতে চাইলে আপনার অ্যাকাউন্টের সাথে একটি Google ইমেইল যুক্ত করুন।
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border bg-muted/20 p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background">
            <GoogleMark className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">সংযুক্ত Google ইমেইল</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm">
              {googleEmail ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span className="font-medium break-all">{googleEmail}</span>
                </>
              ) : (
                <span className="text-muted-foreground">এখনো কোনো Google অ্যাকাউন্ট যুক্ত নেই</span>
              )}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              যুক্ত করার পর এই ইমেইল দিয়েই Google লগইন কাজ করবে। একই ইমেইল অন্য কোনো ব্যবহারকারীর
              অ্যাকাউন্টে থাকলে যুক্ত করা যাবে না।
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={handleLinkGoogle}
          disabled={linkingGoogle}
          className="w-full gap-2 sm:w-auto"
        >
          {linkingGoogle ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
          {googleEmail ? "অন্য Google অ্যাকাউন্ট যুক্ত করুন" : "Google দিয়ে যুক্ত করুন"}
        </Button>
      </CardContent>
    </Card>
  );
}
