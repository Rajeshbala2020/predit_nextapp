"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";

import { createClient } from "@/utils/supabase/client";

type Props = {
  user: User | null;
  loading: boolean;
};

export default function UserMenu({ user, loading }: Props) {
  const router = useRouter();

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.refresh();
    router.push("/");
  }

  if (loading) {
    return (
      <span className="hidden h-9 items-center rounded-full border border-zinc-200 bg-white/80 px-3 text-xs text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/80 sm:inline-flex">
        …
      </span>
    );
  }

  if (!user) {
    return (
      <Link
        href="/login"
        className="inline-flex h-9 items-center rounded-full border border-indigo-200 bg-indigo-50 px-3 text-xs font-bold text-indigo-800 shadow-sm transition hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-100 dark:hover:bg-indigo-900/60 sm:h-10 sm:px-4 sm:text-sm"
      >
        Log in
      </Link>
    );
  }

  const label = user.email?.split("@")[0] ?? "Account";

  return (
    <div className="flex items-center gap-2">
      <Link
        href="/watchlist"
        className="hidden rounded-full border border-zinc-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 dark:border-zinc-700 dark:bg-zinc-900/80 dark:text-zinc-200 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/40 sm:inline-flex sm:text-sm"
      >
        Watchlist
      </Link>
      <span className="max-w-[8rem] truncate text-xs font-medium text-zinc-600 dark:text-zinc-300 sm:max-w-[12rem] sm:text-sm" title={user.email ?? undefined}>
        {label}
      </span>
      <button
        type="button"
        onClick={() => void signOut()}
        className="rounded-full border border-zinc-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-zinc-700 shadow-sm transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900/80 dark:text-zinc-200 dark:hover:bg-zinc-800 sm:text-sm"
      >
        Sign out
      </button>
    </div>
  );
}
