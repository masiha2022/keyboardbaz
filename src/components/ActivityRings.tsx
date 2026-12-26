import React from 'react';

export type RingTone = 'accent' | 'ok' | 'warn' | 'err';

export interface ActivityRingItem {
  /** Short 1-word label displayed minimally inside the ring center */
  label: string;
  /** Primary value (drawn as crisp solid arc on top) */
  value: number;
  /**
   * Optional same-unit reference/ceiling value (e.g. potential WPM, speed percentile,
   * or tested coverage %) drawn as a soft translucent arc underneath the primary arc
   * on the exact same ring so paired factors merge cleanly.
   */
  secondaryValue?: number;
  /** Maximum scale for this ring (default 100) */
  max?: number;
  /** Compact value shown inside the center (e.g. "32/48" or "96%") */
  displayValue: string;
  tone: RingTone;
  /** Marks the ring corresponding to the center hero value (drawn thicker and not repeated below) */
  isPrimary?: boolean;
}

interface ActivityRingsProps {
  rings: ActivityRingItem[];
  centerValue?: string;
  centerLabel?: string;
  size?: number;
  strokeWidth?: number;
  /** Optional className for wrapper spacing */
  className?: string;
}

const TONE_COLOR: Record<RingTone, string> = {
  accent: 'var(--accent-main)',
  ok: 'var(--state-ok)',
  warn: 'var(--state-warn)',
  err: 'var(--state-err)',
};

export const ActivityRings: React.FC<ActivityRingsProps> = ({
  rings,
  centerValue,
  centerLabel,
  size = 192,
  strokeWidth = 9,
  className = '',
}) => {
  const cx = size / 2;
  const cy = size / 2;
  const gap = rings.length <= 2 ? 5 : 4;

  // Determine which ring represents the primary center value
  const explicitPrimary = rings.findIndex((r) => r.isPrimary);
  const primaryIdx = explicitPrimary >= 0 ? explicitPrimary : 0;

  // Primary ring curve is noticeably thicker for clear visual hierarchy
  const getRingStroke = (idx: number) => (idx === primaryIdx ? strokeWidth + 4.5 : strokeWidth);

  // Precompute exact non-overlapping radii from outermost inward
  const radii: number[] = [];
  let cursorEdge = cx - 2;
  for (let i = 0; i < rings.length; i++) {
    const sw = getRingStroke(i);
    const r = Math.max(24, cursorEdge - sw / 2);
    radii.push(r);
    cursorEdge = r - sw / 2 - gap;
  }

  // Never repeat the primary center value inside the sub-rows underneath
  const subRows = centerValue ? rings.filter((_, idx) => idx !== primaryIdx) : rings;
  const innerRadius = Math.max(24, cursorEdge + gap);

  return (
    <div className={`flex items-center justify-center ${className}`}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="block -rotate-90"
          role="img"
          aria-label={rings.map((r) => `${r.label}: ${r.displayValue}`).join('، ')}
        >
          {rings.map((ring, idx) => {
            const sw = getRingStroke(idx);
            const r = radii[idx];
            const circumference = 2 * Math.PI * r;
            const max = Math.max(1, ring.max ?? 100);
            const pct = Math.max(0, Math.min(1, Number.isFinite(ring.value) ? ring.value / max : 0));
            const hasSecondary =
              typeof ring.secondaryValue === 'number' && Number.isFinite(ring.secondaryValue);
            const secPct = hasSecondary
              ? Math.max(0, Math.min(1, (ring.secondaryValue as number) / max))
              : 0;
            const dashOffset = circumference * (1 - Math.max(pct, 0.015));
            const secDashOffset = circumference * (1 - Math.max(secPct, 0.015));
            const color = TONE_COLOR[ring.tone];

            return (
              <g key={ring.label}>
                <title>{`${ring.label}: ${ring.displayValue}`}</title>
                {/* Base full track */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke="var(--border-line)"
                  strokeWidth={sw}
                  opacity={idx === primaryIdx ? 0.36 : 0.28}
                />
                {/* Optional same-unit reference/ceiling band behind the primary arc */}
                {hasSecondary && secPct > 0 && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill="none"
                    stroke={color}
                    strokeWidth={sw}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={secDashOffset}
                    opacity={0.28}
                    style={{ transition: 'stroke-dashoffset 280ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                  />
                )}
                {/* Primary current arc */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={color}
                  strokeWidth={sw}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  style={{ transition: 'stroke-dashoffset 280ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                />
              </g>
            );
          })}
        </svg>

        {/* Minimalist center readout: hero value once, only non-primary rings listed below */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          {(centerValue || centerLabel) && (
            <div className="flex flex-col items-center">
              {centerValue && (
                <span
                  dir="ltr"
                  className={`font-mono-num font-extrabold leading-none tracking-tight text-ink ${
                    size >= 208 ? 'text-[26px]' : 'text-2xl'
                  }`}
                >
                  {centerValue}
                </span>
              )}
              {centerLabel && (
                <span className="mt-1 text-[10px] font-medium text-ink-muted">
                  {centerLabel}
                </span>
              )}
            </div>
          )}

          {subRows.length > 0 && (
            <div
              className="mt-1.5 flex flex-col gap-0.5 border-t border-line/70 pt-1.5"
              style={{
                width: Math.max(76, Math.round(innerRadius * 1.48)),
              }}
            >
              {subRows.map((ring) => (
                <div
                  key={ring.label}
                  className="flex items-center justify-between gap-1 text-[10px] leading-tight"
                >
                  <span className="flex min-w-0 items-center gap-1 text-ink-muted">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: TONE_COLOR[ring.tone] }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{ring.label}</span>
                  </span>
                  <span dir="ltr" className="font-mono-num shrink-0 font-bold text-ink">
                    {ring.displayValue}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
