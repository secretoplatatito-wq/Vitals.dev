import type { Category } from '../../shared/types';

interface KineticMarqueeProps {
  categories: Category[];
  onSelectCategory: (slug: string) => void;
}

/**
 * Seamless infinite horizontal ticker band highlighting dynamic studio categories.
 * Pure GPU-composited CSS keyframes; pauses smoothly on pointer hover.
 */
export function KineticMarquee({ categories, onSelectCategory }: KineticMarqueeProps) {
  if (categories.length === 0) return null;

  const track = [...categories, ...categories];

  return (
    <section
      aria-label="Curated category index ticker"
      className="vital-marquee-shell relative overflow-hidden border-y border-white/[0.08] bg-[#06040e]/55 py-4"
    >
      {/* Edge fades */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#040308] to-transparent sm:w-28"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#040308] to-transparent sm:w-28"
      />

      <div className="vital-marquee-track flex w-max items-center gap-9 pr-9 sm:gap-12 sm:pr-12">
        {track.map((cat, idx) => (
          <button
            key={`${cat.id}-${idx}`}
            type="button"
            onClick={() => onSelectCategory(cat.slug)}
            className="group inline-flex shrink-0 items-center gap-3 text-left transition-opacity hover:opacity-100 cursor-pointer"
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full opacity-75 transition-transform duration-300 group-hover:scale-150 group-hover:opacity-100"
              style={{ backgroundColor: cat.theme.primaryColor }}
            />
            <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#b4abce] transition-colors group-hover:text-white">
              {cat.name}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
