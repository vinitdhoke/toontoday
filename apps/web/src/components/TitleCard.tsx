import Link from 'next/link';
import { Star } from 'lucide-react';
import type { TitleSummary } from '@toontoday/shared';

interface TitleCardProps {
  item: TitleSummary;
  priority?: boolean;
}

const FORMAT_BADGE: Record<string, string> = {
  manhwa: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  manga: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
  manhua: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  unknown: 'bg-gray-500/20 text-gray-300 border-gray-500/30',
};

export function TitleCard({ item, priority = false }: TitleCardProps) {
  return (
    <Link
      href={`/title/${item.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-white/5 bg-[#131722] transition hover:-translate-y-1 hover:border-indigo-500/40 hover:shadow-lg hover:shadow-indigo-500/10"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#1b2130]">
        {item.coverUrl ? (
          <img
            src={item.coverUrl}
            alt={item.title}
            loading={priority ? undefined : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-gray-500">
            No Cover
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

        <span
          className={`absolute left-2 top-2 rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm ${
            FORMAT_BADGE[item.format] ?? FORMAT_BADGE.unknown
          }`}
        >
          {item.format}
        </span>

        {item.score ? (
          <span className="absolute right-2 top-2 flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold text-amber-300 backdrop-blur-sm">
            <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
            {(item.score / 10).toFixed(1)}
          </span>
        ) : null}

        {item.latestChapter ? (
          <span className="absolute bottom-2 left-2 rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-medium text-gray-200 backdrop-blur-sm">
            Ch. {item.latestChapter}
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col justify-between p-3">
        <h3 className="line-clamp-2 text-sm font-semibold text-gray-100 group-hover:text-indigo-300">
          {item.title}
        </h3>
        {item.genres.length > 0 && (
          <p className="mt-1.5 truncate text-xs text-gray-400">
            {item.genres.slice(0, 3).join(' • ')}
          </p>
        )}
      </div>
    </Link>
  );
}
