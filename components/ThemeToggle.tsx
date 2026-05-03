"use client";

import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const [isDark, setIsDark] = useState(() => {
    if (typeof window === "undefined") return false;
    const stored = window.localStorage.getItem("theme");
    return stored ? stored === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    window.localStorage.setItem("theme", isDark ? "dark" : "light");
  }, [isDark]);

  const toggle = () => {
    const next = !isDark;
    setIsDark(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className="inline-flex h-9 items-center rounded-full border border-zinc-200 bg-white/85 px-2.5 text-[11px] font-bold text-zinc-700 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 dark:border-zinc-700 dark:bg-zinc-900/85 dark:text-zinc-100 dark:hover:bg-zinc-800 sm:h-10 sm:px-3 sm:text-xs"
      aria-label="Toggle theme"
    >
      {isDark ? "Light" : "Dark"} mode
    </button>
  );
}
