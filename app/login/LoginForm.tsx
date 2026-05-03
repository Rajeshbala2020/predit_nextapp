"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { createClient } from "@/utils/supabase/client";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/";

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setPending(true);
    const supabase = createClient();
    try {
      if (mode === "signup") {
        const name = displayName.trim();
        if (name.length < 2) {
          setMessage("Please enter your name (at least 2 characters).");
          return;
        }
        if (password !== confirmPassword) {
          setMessage("Passwords do not match.");
          return;
        }
        if (password.length < 6) {
          setMessage("Password must be at least 6 characters.");
          return;
        }
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: name,
              display_name: name,
            },
          },
        });
        if (error) {
          setMessage(error.message);
          return;
        }
        setMessage("Check your email to confirm, or sign in if confirmations are disabled.");
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        setMessage(error.message);
        return;
      }
      router.refresh();
      router.push(next.startsWith("/") ? next : "/");
    } finally {
      setPending(false);
    }
  }

  function switchMode(nextMode: "signin" | "signup") {
    setMode(nextMode);
    setMessage(null);
    if (nextMode === "signin") {
      setDisplayName("");
      setConfirmPassword("");
    }
  }

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-3xl border border-zinc-200 bg-white/90 p-8 shadow-xl dark:border-zinc-700 dark:bg-zinc-900/90">
        <h1 className="text-2xl font-black text-zinc-900 dark:text-zinc-50">{mode === "signin" ? "Sign in" : "Create account"}</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          {mode === "signin"
            ? "Use your email and password. Then manage your watchlist and alerts from the dashboard."
            : "Add your name and a secure password. You can use the same email to sign in after confirming (if your project requires email confirmation)."}
        </p>

        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          {mode === "signup" ? (
            <div>
              <label htmlFor="displayName" className="mb-1 block text-xs font-bold uppercase tracking-wide text-zinc-500">
                Full name
              </label>
              <input
                id="displayName"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                placeholder="Jane Doe"
              />
            </div>
          ) : null}

          <div>
            <label htmlFor="email" className="mb-1 block text-xs font-bold uppercase tracking-wide text-zinc-500">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-xs font-bold uppercase tracking-wide text-zinc-500">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            />
          </div>

          {mode === "signup" ? (
            <div>
              <label htmlFor="confirmPassword" className="mb-1 block text-xs font-bold uppercase tracking-wide text-zinc-500">
                Confirm password
              </label>
              <input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-600 dark:bg-zinc-950"
              />
            </div>
          ) : null}

          {message && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="flex h-11 w-full items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-md transition hover:bg-indigo-500 disabled:opacity-60"
          >
            {pending ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>

        <button
          type="button"
          className="mt-4 w-full text-center text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
          onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}
        >
          {mode === "signin" ? "Need an account? Sign up" : "Have an account? Sign in"}
        </button>

        <p className="mt-6 text-center text-sm">
          <Link href="/" className="font-semibold text-zinc-600 hover:underline dark:text-zinc-400">
            Back to dashboard
          </Link>
        </p>
      </div>
    </main>
  );
}
