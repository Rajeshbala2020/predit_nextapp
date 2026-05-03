"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { fetchNotifications, markNotificationRead } from "@/lib/api";

type Props = {
  /** Use `left` when the bell sits in a narrow panel (popover only). */
  menuAlign?: "left" | "right";
  /** `popover` = bell + dropdown. `inline` = scrollable list in document flow (e.g. hamburger drawer). */
  variant?: "popover" | "inline";
  /** Called after navigating from a notification (e.g. close parent drawer). */
  onAfterItemNavigate?: () => void;
};

export default function NotificationBell({
  menuAlign = "right",
  variant = "popover",
  onAfterItemNavigate,
}: Props) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();

  const { data = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: fetchNotifications,
    refetchInterval: 10_000,
  });

  const unreadCount = useMemo(() => data.filter((item) => !item.is_read).length, [data]);

  const markReadMutation = useMutation({
    mutationFn: (id: number) => markNotificationRead(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["notifications"] });
      const previous = queryClient.getQueryData<typeof data>(["notifications"]);
      queryClient.setQueryData(["notifications"], (old: typeof data = []) =>
        old.map((item) => (item.id === id ? { ...item, is_read: true } : item)),
      );
      return { previous };
    },
    onError: (_error, _id, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(["notifications"], ctx.previous);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  function onItemClick(item: (typeof data)[number]) {
    const sym = item.symbol?.trim();
    void markReadMutation.mutateAsync(item.id).catch(() => undefined);
    setOpen(false);
    if (sym) router.push(`/stock/${encodeURIComponent(sym)}`);
    onAfterItemNavigate?.();
  }

  const list = (
    <>
      {data.length === 0 && (
        <p className="p-2 text-sm text-zinc-500 dark:text-zinc-400">No notifications yet.</p>
      )}
      {data.map((item) => (
        <button
          type="button"
          key={item.id}
          onClick={() => onItemClick(item)}
          className={`mb-1 w-full rounded-xl px-3 py-2.5 text-left text-sm transition last:mb-0 ${
            item.is_read
              ? "bg-zinc-50 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
              : "bg-blue-50 text-zinc-800 dark:bg-blue-950/40 dark:text-zinc-100"
          }`}
        >
          <p>{item.message}</p>
          <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            {item.symbol ? `Open ${item.symbol}` : "Open details"} · {new Date(item.created_at).toLocaleString()}
          </p>
        </button>
      ))}
    </>
  );

  if (variant === "inline") {
    return (
      <div className="rounded-xl border border-zinc-200/90 bg-zinc-50/50 p-2 dark:border-zinc-700 dark:bg-zinc-900/40">
        <p className="px-2 py-1.5 text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          Notifications
        </p>
        <div className="max-h-64 overflow-y-auto overscroll-contain rounded-lg border border-zinc-200/60 bg-white/90 p-1 dark:border-zinc-700 dark:bg-zinc-950/60">
          {list}
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white/85 text-sm shadow-sm transition hover:border-amber-200 hover:bg-amber-50 dark:border-zinc-700 dark:bg-zinc-900/85 dark:hover:bg-zinc-800 sm:h-10 sm:w-10"
        aria-label="Notifications"
        aria-expanded={open}
      >
        🔔
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white shadow-sm">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-[250] cursor-default bg-zinc-900/20 dark:bg-black/30"
            aria-label="Close notifications"
            onClick={() => setOpen(false)}
          />
          <div
            className={`absolute z-[260] mt-2 max-h-[min(22rem,70vh)] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-zinc-200 bg-white p-2 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900 ${
              menuAlign === "left" ? "left-0" : "right-0"
            }`}
          >
            <p className="px-2 py-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400">Notifications</p>
            {list}
          </div>
        </>
      )}
    </div>
  );
}
