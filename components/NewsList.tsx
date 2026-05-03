import type { NewsItem } from "@/lib/types";

type Props = {
  items: NewsItem[];
  isLoading: boolean;
};

export default function NewsList({ items, isLoading }: Props) {
  if (isLoading) {
    return <div className="skeleton h-48 rounded-2xl" />;
  }

  return (
    <div className="surface-card rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">Latest News</h3>
        <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-300">
          {items.length} stories
        </span>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {items.length === 0 && <p className="text-sm text-zinc-500 dark:text-zinc-400">No news available.</p>}
        {items.map((item) => (
          <a
            key={item.url}
            href={item.url}
            target="_blank"
            rel="noreferrer"
            className="block rounded-xl border border-zinc-100 bg-white/70 p-3 transition hover:-translate-y-0.5 hover:border-indigo-200 hover:bg-indigo-50/70 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700 dark:hover:bg-zinc-800"
          >
            <p className="line-clamp-2 text-sm font-semibold leading-5 text-zinc-800 hover:underline dark:text-zinc-100">{item.title}</p>
            <p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-600 dark:text-zinc-300">{item.summary}</p>
            {item.publishedAt && (
              <p className="mt-2 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                {new Date(item.publishedAt).toLocaleString()}
              </p>
            )}
          </a>
        ))}
      </div>
    </div>
  );
}
