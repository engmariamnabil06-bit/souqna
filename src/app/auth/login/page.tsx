"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn } from "lucide-react";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "تعذر تسجيل الدخول. تأكدي من تشغيل قاعدة البيانات ثم حاولي مرة أخرى.");
        return;
      }

      const destination = data.user?.role === "ADMIN"
        ? "/admin"
        : data.user?.role === "SELLER"
          ? "/seller"
          : data.user?.role === "COURIER"
            ? "/courier"
            : "/account";

      router.replace(destination);
      router.refresh();
    } catch {
      setError("تعذر الاتصال بالخادم. تأكدي أن الموقع يعمل ثم أعيدي المحاولة.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <span className="auth-icon"><LogIn /></span>
        <span className="eyebrow">أهلًا بعودتك</span>
        <h1>سجّل دخولك</h1>
        <p>كمّل رحلتك مع سوقنا.</p>
        <label>
          البريد الإلكتروني
          <input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" />
        </label>
        <label>
          كلمة المرور
          <input type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="كلمة المرور" />
        </label>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="btn btn-primary full" disabled={busy}>
          {busy ? "جارٍ التحقق..." : "دخول"}
        </button>
        <div className="auth-switch">لسه معندكش حساب؟ <Link href="/auth/register">أنشئ حسابًا</Link></div>
      </form>
    </main>
  );
}
