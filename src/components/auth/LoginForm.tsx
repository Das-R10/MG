"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { KeyRound, Lock } from "lucide-react";
import { BotanicalSprig } from "@/components/ui/BotanicalAccent";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Unable to open the journal.");
        setLoading(false);
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const nextParam = params.get("next") || "/";
      const safeNext =
        nextParam.startsWith("/") && !nextParam.startsWith("//")
          ? nextParam
          : "/";
      window.location.assign(safeNext);
    } catch {
      setError("Network error while signing in. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ivory px-4 py-12">
      <div className="pointer-events-none absolute -left-8 top-12 w-36 opacity-40">
        <BotanicalSprig variant="sage" />
      </div>
      <div className="pointer-events-none absolute -right-8 bottom-12 w-36 rotate-180 opacity-40">
        <BotanicalSprig variant="olive" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="journal-card relative w-full max-w-md rounded-3xl p-7 sm:p-9"
      >
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-sage/60 bg-ivory text-forest">
            <Lock className="h-4 w-4" />
          </div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-olive">
            Private Sanctuary
          </p>
          <h1 className="mt-1.5 font-serif-editorial text-3xl font-semibold text-forest sm:text-4xl">
            Our Little World
          </h1>
          <p className="mt-2 text-sm text-charcoal/70">
            Reserved exclusively for the two of us.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-charcoal/70"
            >
              Partner Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm text-charcoal outline-none transition focus:border-forest focus:bg-cream"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-charcoal/70"
            >
              Passkey
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your private passkey"
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm text-charcoal outline-none transition focus:border-forest focus:bg-cream"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-300/70 bg-rose-50/70 px-3.5 py-2.5 text-xs text-rose-900"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-forest px-5 py-3 text-sm font-medium text-cream shadow-sm transition hover:bg-forest/90 disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" />
            <span>{loading ? "Opening our space..." : "Step Inside"}</span>
          </button>

          <div className="text-center">
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-olive hover:text-forest hover:underline"
            >
              Forgot passkey?
            </Link>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
