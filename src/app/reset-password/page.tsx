"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, KeyRound } from "lucide-react";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Passkey must be at least 8 characters long.");
      return;
    }
    if (password !== confirm) {
      setError("Passkeys do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Unable to update passkey.");
        setLoading(false);
        return;
      }
      setDone(true);
      setTimeout(() => {
        router.push("/");
        router.refresh();
      }, 1500);
    } catch {
      setError("Network error while saving passkey.");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-4 py-12">
      <div className="journal-card w-full max-w-md rounded-3xl p-7 sm:p-9">
        <h1 className="font-serif-editorial text-3xl font-semibold text-forest">
          Choose a New Passkey
        </h1>
        <p className="mt-1.5 text-sm text-charcoal/70">
          Set a strong private passkey for your partner account.
        </p>

        {done ? (
          <div className="mt-6 flex items-center gap-2 rounded-2xl border border-sage bg-sage/20 p-4 text-sm text-forest">
            <CheckCircle2 className="h-5 w-5" />
            <span>Passkey updated! Taking you back inside...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
                New Passkey
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
                Confirm New Passkey
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
              />
            </div>

            {error && (
              <div className="rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-forest px-5 py-3 text-sm font-medium text-cream hover:bg-forest/90 disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              <span>{loading ? "Updating..." : "Save New Passkey"}</span>
            </button>

            <div className="text-center">
              <Link
                href="/login"
                className="text-xs font-medium text-forest hover:underline"
              >
                Cancel
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
