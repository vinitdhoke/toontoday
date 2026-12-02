import Link from 'next/link';
import { Star } from 'lucide-react';
import type { TitleSummary } from '@toontoday/shared';

interface TitleCardProps {
  item: TitleSummary;
  priority?: boolean;
}

const FORMAT_BADGE: Record<string, string> = {
  manhwa: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
  manga: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30',
  manhua: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
  unknown: 'bg-gray-500/20 text-gray-300 border-gray-400/30',
};

export function TitleCard({ item, priority = false }: TitleCardProps) {
  return (
    <Link
      href={`/title/${item.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.06] bg-[#111520] transition duration-300 hover:-translate-y-1.5 hover:border-indigo-500/40 hover:bg-[#151a28] hover:shadow-xl hover:shadow-indigo-500/10"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#181d2c]">
        {item.coverUrl ? (
          <img
            src={item.coverUrl}
            alt={item.title}
            loading={priority ? undefined : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-gray-500">
            No Cover
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#090b10] via-[#090b10]/40 to-transparent" />

        <span
          className={`absolute left-2.5 top-2.5 rounded-lg border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md ${
            FORMAT_BADGE[item.format] ?? FORMAT_BADGE.unknown
          }`}
        >
          {item.format}
        </span>

        {item.score ? (
          <span className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-lg bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-amber-300 backdrop-blur-md ring-1 ring-white/10">
            <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
            {(item.score / 10).toFixed(1)}
          </span>
        ) : null}

        {item.latestChapter ? (
          <span className="absolute bottom-2.5 left-2.5 rounded-lg bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-gray-100 backdrop-blur-md ring-1 ring-white/10">
            Ch. {item.latestChapter}
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col justify-between p-3.5">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-gray-100 transition group-hover:text-indigo-300">
          {item.title}
        </h3>
        {item.genres.length > 0 && (
          <p className="mt-2 truncate text-[11px] font-medium text-gray-400">
            {item.genres.slice(0, 2).join(' · ')}
          </p>
        )}
      </div>
    </Link>
  );
}
