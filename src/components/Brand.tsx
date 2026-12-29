import { Moon, Sun } from 'lucide-react';
import { BRAND_SHORT } from '../lib/brand';
import { useTheme } from '../lib/theme';
import { cx } from './ui';

/** Three towers on a ground line; the same glyph as the app icon. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="10 12 44 44" className={className} aria-hidden>
      <path fill="var(--color-marigold)" d="M14 32h10.2v18H14zM26.9 16.6h10.2V50H26.9zM39.7 25.6h10.2V50H39.7z" />
      <path fill="currentColor" d="M10.2 51.8h43.6v3.4H10.2z" />
    </svg>
  );
}

export function BrandLockup({ className }: { className?: string }) {
  return (
    <span className={cx('flex items-center gap-3', className)}>
      <BrandMark className="size-9 shrink-0" />
      <span className="leading-none">
        <span className="block text-xl font-bold [font-stretch:115%]">{BRAND_SHORT}</span>
        <span className="mt-1 block text-xs opacity-75">Constructions</span>
      </span>
    </span>
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const Icon = theme === 'dark' ? Sun : Moon;
  const label = theme === 'dark' ? 'Use light theme' : 'Use dark theme';
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className={cx('flex size-11 items-center justify-center rounded-lg', className)}>
      <Icon className="size-5" aria-hidden />
    </button>
  );
}

/** Front elevation of a small apartment block with dimension lines, drawn like a blueprint. */
export function Elevation({ className }: { className?: string }) {
  const floors = [0, 1, 2, 3];
  const bays = [0, 1, 2, 3];
  return (
    <svg viewBox="0 0 420 330" fill="none" stroke="currentColor" strokeWidth="1.25" className={cx('draw-in', className)} aria-hidden>
      <path pathLength={1} d="M10 290H410" strokeWidth="2" />
      <path pathLength={1} d="M90 290V70H330V290" strokeWidth="2" />
      <path pathLength={1} d="M80 70H340M96 70V58H324V70M180 58V34H240V58M188 34V22H232V34" />
      {floors.map((f) => (
        <path key={f} pathLength={1} d={`M90 ${125 + f * 55}H330`} opacity=".7" />
      ))}
      {floors.flatMap((f) =>
        bays.map((b) => {
          const x = 106 + b * 56;
          const y = 82 + f * 55;
          return f === 3 && b === 1 ? (
            <path key={`${f}${b}`} pathLength={1} d={`M${x + 6} 290V246H${x + 82}V290M${x + 44} 246V290`} stroke="var(--color-marigold)" strokeWidth="2" />
          ) : f === 3 && b === 2 ? null : (
            <path key={`${f}${b}`} pathLength={1} d={`M${x} ${y}h40v30h-40zM${x + 20} ${y}v30M${x - 4} ${y + 34}h48`} opacity=".8" />
          );
        }),
      )}
      <g stroke="var(--color-marigold)" strokeWidth="1">
        <path pathLength={1} d="M365 70V290M359 70h12M359 125h12M359 180h12M359 235h12M359 290h12" />
        <path pathLength={1} d="M90 312H330M90 306v12M330 306v12" />
      </g>
      <g fill="currentColor" stroke="none" fontSize="11" opacity=".85">
        <text x="376" y="184">12.8 m</text>
        <text x="194" y="327">14.0 m</text>
      </g>
    </svg>
  );
}
