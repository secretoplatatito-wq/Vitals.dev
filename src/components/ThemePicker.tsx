import { useEffect, useRef, useState } from 'react';
import { Check, Moon, Palette, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { THEME_PRESETS, type ThemeId } from '../shared/themes';

export function ThemePicker({ variant = 'popover' }: { variant?: 'popover' | 'grid' }) {
  const { themeId, themePreset, setThemeId } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (variant !== 'popover') return;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [variant]);

  const choose = (id: ThemeId) => {
    setThemeId(id);
    if (variant === 'popover') setOpen(false);
  };

  if (variant === 'grid') {
    return (
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {THEME_PRESETS.map((preset) => {
          const active = preset.id === themeId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => choose(preset.id)}
              aria-pressed={active}
              className={`group flex items-center gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                active
                  ? 'border-[#a78bfa]/70 bg-[#7c3aed]/12'
                  : 'border-white/[0.11] bg-white/[0.02] hover:border-white/[0.25]'
              }`}
            >
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black/15 shadow-inner"
                style={{ background: preset.swatch }}
              >
                {active && (
                  <Check
                    className={`h-3.5 w-3.5 ${
                      preset.mode === 'light' ? 'text-[#111018]' : 'text-white'
                    }`}
                  />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-white">
                  {preset.name}
                </span>
                <span className="block truncate text-[11px] text-[#9e96b8]">
                  {preset.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Change color theme (current: ${themePreset.name})`}
        aria-expanded={open}
        title={`Theme: ${themePreset.name}`}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.11] text-[#d5cdf0] transition-colors hover:border-white/25 hover:bg-white/[0.05] hover:text-white cursor-pointer"
      >
        {themePreset.mode === 'light' ? (
          <Sun className="h-4 w-4" />
        ) : (
          <Moon className="h-4 w-4" />
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Choose theme"
          className="vital-theme-popover absolute right-0 top-full z-50 mt-3 w-64 overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0a0715]/97 p-2.5 shadow-2xl animate-fade-up"
        >
          <div className="flex items-center gap-2 px-2.5 pb-2 pt-1 text-[11px] font-mono uppercase tracking-[0.16em] text-[#958cb0]">
            <Palette className="h-3.5 w-3.5" />
            Appearance
          </div>
          <div className="space-y-1">
            {THEME_PRESETS.map((preset) => {
              const active = preset.id === themeId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => choose(preset.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    active ? 'bg-white/[0.09]' : 'hover:bg-white/[0.05]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-6 w-6 shrink-0 rounded-full border border-black/15"
                    style={{ background: preset.swatch }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-white">
                      {preset.name}
                    </span>
                    <span className="block truncate text-[11px] text-[#9e96b8]">
                      {preset.description}
                    </span>
                  </span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#a78bfa]" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
