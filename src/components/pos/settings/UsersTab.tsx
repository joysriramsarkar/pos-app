import { useState } from "react";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useLogout } from "@/hooks/use-logout";
import { Users, Loader2, LogOut, Eye, EyeOff, Link2, CheckCircle2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { Session } from "next-auth";

interface UsersTabProps {
  session: Session | null;
}

function getPasswordStrength(password: string, t: (key: string) => string): { score: number; label: string; color: string } {
  if (!password) return { score: 0, label: "", color: "" };
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  const levels = [
    { score: 1, label: t("pw_weak"), color: "bg-red-500" },
    { score: 2, label: t("pw_fair"), color: "bg-orange-400" },
    { score: 3, label: t("pw_good"), color: "bg-yellow-400" },
    { score: 4, label: t("pw_strong"), color: "bg-green-500" },
  ];
  return levels[Math.min(score, 4) - 1] ?? { score: 0, label: "", color: "" };
}

export default function UsersTab({ session }: UsersTabProps) {
  const t = useTranslations("Settings");
  const { toast } = useToast();
  const handleLogout = useLogout();
  const [passwords, setPasswords] = useState({ current: "", new: "", confirm: "" });
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [showPasswords, setShowPasswords] = useState({ current: false, new: false, confirm: false });
  const { update: updateSession } = useSession();
  const [googleEmail, setGoogleEmail] = useState<string | null>(session?.user?.email ?? null);
  const [linkingGoogle, setLinkingGoogle] = useState(false);

  const strength = getPasswordStrength(passwords.new, t);
  const passwordsMatch = passwords.confirm && passwords.new === passwords.confirm;

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwords.new !== passwords.confirm) {
      toast({ variant: "destructive", title: t("pw_error"), description: t("password_mismatch") + "." });
      return;
    }
    setIsChangingPassword(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: passwords.current, newPassword: passwords.new }),
      });
      const data = await response.json();
      if (data.success) {
        toast({ title: t("pw_success"), description: t("pw_updated") });
        setPasswords({ current: "", new: "", confirm: "" });
      } else {
        throw new Error(data.error || "Failed to update password");
      }
    } catch (error: unknown) {
      toast({ variant: "destructive", title: t("pw_error"), description: error instanceof Error ? error.message : "Unknown error" });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const toggleShow = (field: keyof typeof showPasswords) =>
    setShowPasswords((prev) => ({ ...prev, [field]: !prev[field] }));

  const username =
    session?.user?.name ||
    (session?.user as { username?: string })?.username ||
    "Admin";

  const fieldLabels: Record<"current" | "new" | "confirm", string> = {
    current: t("current_password"),
    new: t("new_password"),
    confirm: t("confirm_password"),
  };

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
        <CardTitle>{t("users_title")}</CardTitle>
        <CardDescription>{t("users_desc")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between gap-4 p-4 rounded-lg border bg-muted/20 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{t("logged_in_user")}</p>
              <h3 className="font-semibold truncate">{username}</h3>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={handleLogout} className="gap-2 shrink-0">
            <LogOut className="w-4 h-4" />
            {t("logout")}
          </Button>
        </div>

        <form onSubmit={handlePasswordChange} className="space-y-4 border rounded-lg p-4">
          <h4 className="font-medium text-sm">{t("change_password_title")}</h4>

          {(["current", "new", "confirm"] as const).map((field) => (
            <div key={field} className="space-y-1.5">
              <Label className="text-xs">{fieldLabels[field]}</Label>
              <div className="relative">
                <Input
                  type={showPasswords[field] ? "text" : "password"}
                  required
                  value={passwords[field]}
                  onChange={(e) => setPasswords({ ...passwords, [field]: e.target.value })}
                  className={`pr-9 [&::-ms-reveal]:hidden [&::-ms-clear]:hidden [&::-webkit-credentials-auto-fill-button]:hidden ${field === "confirm" && passwords.confirm ? (passwordsMatch ? "border-green-500" : "border-red-400") : ""}`}
                />
                <button
                  type="button"
                  onClick={() => toggleShow(field)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPasswords[field] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {field === "new" && passwords.new && (
                <div className="space-y-1">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className={`h-1 flex-1 rounded-full transition-all ${i <= strength.score ? strength.color : "bg-muted"}`} />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">{strength.label}</p>
                </div>
              )}
              {field === "confirm" && passwords.confirm && !passwordsMatch && (
                <p className="text-xs text-red-500">{t("password_mismatch")}</p>
              )}
            </div>
          ))}

          <Button
            type="submit"
            disabled={isChangingPassword || !passwords.current || !passwords.new || !passwords.confirm || !passwordsMatch}
            className="bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {isChangingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t("change_password_btn")}
          </Button>
        </form>

        <div className="space-y-3 border rounded-lg p-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9Z"/>
                <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3a7.2 7.2 0 0 1-10.7-3.8h-4v3.1A12 12 0 0 0 12 24Z"/>
                <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z"/>
                <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.5-3.4A11.7 11.7 0 0 0 12 0 12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8Z"/>
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="font-medium text-sm">Google অ্যাকাউন্ট</h4>
              <p className="text-xs text-muted-foreground mt-0.5">
                Google দিয়ে লগইন করতে চাইলে আপনার অ্যাকাউন্টের সাথে একটি Google ইমেইল যুক্ত করুন।
              </p>
              <p className="mt-2 text-xs flex items-center gap-1.5">
                {googleEmail ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="font-medium break-all">{googleEmail}</span>
                  </>
                ) : (
                  <span className="text-muted-foreground">এখনো কোনো Google অ্যাকাউন্ট যুক্ত নেই</span>
                )}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleLinkGoogle}
            disabled={linkingGoogle}
            className="w-full sm:w-auto gap-2"
          >
            {linkingGoogle ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
            {googleEmail ? "অন্য Google অ্যাকাউন্ট যুক্ত করুন" : "Google দিয়ে যুক্ত করুন"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
