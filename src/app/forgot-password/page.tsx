"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(data.error || "Could not send reset link.");
      } else {
        setStatus(data.message || "Reset instructions sent.");
      }
    } catch {
      setError("Network error while requesting password reset.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-4 py-12">
      <div className="journal-card w-full max-w-md rounded-3xl p-7 sm:p-9">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-forest hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to sign in</span>
        </Link>

        <h1 className="mt-4 font-serif-editorial text-3xl font-semibold text-forest">
          Reset Your Passkey
        </h1>
        <p className="mt-1.5 text-sm text-charcoal/70">
          Enter your partner email address to receive a secure reset link.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="partner@example.com"
            className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
          />

          {error && (
            <div className="rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
              {error}
            </div>
          )}

          {status && (
            <div className="rounded-2xl border border-sage bg-sage/20 px-3.5 py-2.5 text-xs text-forest">
              {status}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-forest px-5 py-3 text-sm font-medium text-cream hover:bg-forest/90 disabled:opacity-60"
          >
            <Mail className="h-4 w-4" />
            <span>{loading ? "Sending..." : "Send Reset Link"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
