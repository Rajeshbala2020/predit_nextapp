"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";

import NotificationBell from "@/components/NotificationBell";
import ThemeToggle from "@/components/ThemeToggle";
import { getUserAvatarUrl, getUserInitials } from "@/lib/user-avatar";
import { createClient } from "@/utils/supabase/client";

type Props = {
  user: User | null;
  sessionLoading: boolean;
};

function menuLinkClass() {
  return "flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-bold text-zinc-800 transition hover:bg-indigo-50 hover:text-indigo-700 dark:text-zinc-200 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-200";
}

export default function SiteTopNav({ user, sessionLoading }: Props) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setOpen(false);
    router.refresh();
    router.push("/");
  }

  function close() {
    setOpen(false);
  }

  function toggle() {
    setOpen((o) => !o);
  }

  const avatarUrl = user ? getUserAvatarUrl(user) : null;
  const initials = user ? getUserInitials(user) : "";

  const accountMenu =
    open ? (
      <>
        <button
          type="button"
          className="fixed inset-0 z-[10000] cursor-default bg-transparent"
          aria-label="Close menu"
          onClick={close}
        />
        <div
          className="menu-popover fixed right-3 top-[4.1rem] z-[10001] flex max-h-[min(76vh,30rem)] w-[min(21rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-white/80 bg-white/95 text-left shadow-2xl shadow-zinc-900/14 backdrop-blur-xl dark:border-zinc-700/80 dark:bg-zinc-900/95 dark:shadow-black/35 sm:right-6 sm:top-[4.75rem] sm:w-80"
          role="dialog"
          aria-modal="true"
          aria-label="Account menu"
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-100 p-3 dark:border-zinc-800">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-500 to-teal-500 text-sm font-black text-white shadow-md">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <span aria-hidden>{initials || "U"}</span>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-black text-zinc-950 dark:text-zinc-50">
                  {user ? user.email?.split("@")[0] ?? "Account" : "Account"}
                </p>
                <p className="truncate text-xs font-medium text-zinc-500 dark:text-zinc-400" title={user?.email ?? undefined}>
                  {user?.email ?? "Manage session"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={close}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              aria-label="Close menu"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
            <ul className="space-y-1">
              <li>
                <Link href="/" onClick={close} className={menuLinkClass()}>
                  <span>Dashboard</span>
                  <span className="text-zinc-400">›</span>
                </Link>
              </li>
              {user ? (
                <li>
                  <Link href="/watchlist" onClick={close} className={menuLinkClass()}>
                    <span>Watchlist</span>
                    <span className="text-zinc-400">›</span>
                  </Link>
                </li>
              ) : null}
            </ul>

            <div className="my-2 border-t border-zinc-100 dark:border-zinc-800" />

            <div className="rounded-2xl bg-zinc-50/80 p-2.5 dark:bg-zinc-950/45">
              <p className="mb-2 text-[11px] font-black uppercase text-zinc-500 dark:text-zinc-400">Appearance</p>
              <ThemeToggle />
            </div>

            {!user && !sessionLoading ? (
              <>
                <div className="my-2 border-t border-zinc-100 dark:border-zinc-800" />
                <Link href="/login" onClick={close} className="block rounded-xl bg-indigo-600 px-3 py-2.5 text-center text-sm font-black text-white shadow-lg shadow-indigo-500/20 transition hover:bg-indigo-500">
                  Log in
                </Link>
              </>
            ) : null}

            {sessionLoading ? (
              <p className="px-3 py-2 text-xs font-semibold text-zinc-500">Loading…</p>
            ) : null}

            {user ? (
              <>
                <div className="my-2 border-t border-zinc-100 dark:border-zinc-800" />
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="w-full rounded-xl px-3 py-2.5 text-left text-sm font-bold text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  Sign out
                </button>
              </>
            ) : null}
          </nav>
        </div>
      </>
    ) : null;

  return (
    <>
      {accountMenu && typeof document !== "undefined" ? createPortal(accountMenu, document.body) : null}

      <div className="relative z-[220] flex shrink-0 items-center gap-2">
        {user ? (
          <>
            <NotificationBell />
            <button
              type="button"
              onClick={toggle}
              className={`relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-gradient-to-br from-indigo-500 to-teal-500 text-xs font-black text-white shadow-md transition sm:h-10 sm:w-10 sm:text-sm ${
                open
                  ? "border-indigo-500 ring-2 ring-indigo-300 ring-offset-2 ring-offset-white dark:border-indigo-300 dark:ring-offset-zinc-950"
                  : "border-white/90 hover:scale-[1.03] hover:border-indigo-300 dark:border-zinc-700 dark:hover:border-indigo-500"
              }`}
              aria-label={open ? "Close account menu" : "Open account menu"}
              aria-expanded={open}
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <span aria-hidden>{initials}</span>
              )}
            </button>
          </>
        ) : null}

        {!user && sessionLoading ? (
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 text-xs text-zinc-400 dark:border-zinc-600 dark:bg-zinc-800">
            …
          </span>
        ) : null}

        {!user && !sessionLoading ? (
          <Link
            href="/login"
            className="inline-flex h-10 items-center rounded-full border border-indigo-200 bg-indigo-50 px-4 text-xs font-bold text-indigo-800 shadow-sm transition hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-100 sm:text-sm"
          >
            Log in
          </Link>
        ) : null}
      </div>
    </>
  );
}
