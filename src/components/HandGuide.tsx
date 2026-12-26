import React from 'react';
import { FINGER_INFO, type TargetKeyInstruction } from '../data/keyboardLayouts';
import type { FingerId } from '../types';
import { COLORBLIND_FINGER_COLORS } from '../lib/intelligenceEngine';

interface HandGuideProps {
  target: TargetKeyInstruction | null;
  lookaheadTarget?: TargetKeyInstruction | null;
  theme: 'light' | 'dark';
  practiceLang?: 'fa' | 'en';
  colorblindSafe?: boolean;
  splitHands?: boolean;
}

interface FingerShape {
  id: FingerId;
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  rotate?: number;
}

const LEFT_FINGERS: FingerShape[] = [
  { id: 'l-pinky', x: 18, y: 42, w: 18, h: 52, r: 9, rotate: -10 },
  { id: 'l-ring', x: 42, y: 20, w: 20, h: 70, r: 10, rotate: -4 },
  { id: 'l-middle', x: 67, y: 12, w: 21, h: 78, r: 10.5, rotate: 0 },
  { id: 'l-index', x: 93, y: 22, w: 20, h: 68, r: 10, rotate: 4 },
  { id: 'l-thumb', x: 120, y: 66, w: 22, h: 48, r: 11, rotate: 34 },
];

const RIGHT_FINGERS: FingerShape[] = [
  { id: 'r-thumb', x: 24, y: 66, w: 22, h: 48, r: 11, rotate: -34 },
  { id: 'r-index', x: 53, y: 22, w: 20, h: 68, r: 10, rotate: -4 },
  { id: 'r-middle', x: 78, y: 12, w: 21, h: 78, r: 10.5, rotate: 0 },
  { id: 'r-ring', x: 104, y: 20, w: 20, h: 70, r: 10, rotate: 4 },
  { id: 'r-pinky', x: 130, y: 42, w: 18, h: 52, r: 9, rotate: 10 },
];

export const HandGuide: React.FC<HandGuideProps> = ({
  target,
  lookaheadTarget,
  theme,
  practiceLang = 'fa',
  colorblindSafe = false,
  splitHands = false,
}) => {
  const getFingerColor = (id: FingerId) => {
    if (colorblindSafe) {
      const cb = COLORBLIND_FINGER_COLORS[id];
      return {
        color: theme === 'dark' ? cb.dark : cb.light,
        tint: theme === 'dark' ? cb.tintDark : cb.tintLight,
      };
    }
    const info = FINGER_INFO[id];
    return {
      color: theme === 'dark' ? info.colorDark : info.colorLight,
      tint: theme === 'dark' ? info.tintDark : info.tintLight,
    };
  };
  const activeSet = new Set<FingerId>();
  if (target) {
    activeSet.add(target.finger);
    if (target.needsShift && target.shiftFinger) {
      activeSet.add(target.shiftFinger);
    }
  }
  const lookaheadFinger =
    lookaheadTarget && !activeSet.has(lookaheadTarget.finger)
      ? lookaheadTarget.finger
      : null;

  const baseFill = theme === 'dark' ? '#1c273b' : '#e7edf5';
  const baseStroke = theme === 'dark' ? '#32415c' : '#cbd5e1';

  const renderHand = (fingers: FingerShape[], palmX: number, label: string) => (
    <div className="flex flex-col items-center gap-1.5">
      <svg
        viewBox="0 0 166 136"
        className="h-32 w-40 sm:h-36 sm:w-44 md:h-40 md:w-48"
        aria-label={label}
      >
        {/* Palm silhouette */}
        <rect
          x={palmX}
          y="72"
          width="96"
          height="54"
          rx="24"
          fill={baseFill}
          stroke={baseStroke}
          strokeWidth="1.5"
        />
        {fingers.map((f) => {
          const isActive = activeSet.has(f.id);
          const isLookahead = lookaheadFinger === f.id;
          const palette = getFingerColor(f.id);
          const fill = isActive ? palette.color : palette.tint;
          const stroke = palette.color;
          const cx = f.x + f.w / 2;
          const cy = f.y + f.h;
          return (
            <g
              key={f.id}
              transform={f.rotate ? `rotate(${f.rotate} ${cx} ${cy})` : undefined}
              style={{
                transition: 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <rect
                x={f.x}
                y={isActive ? f.y - 3 : f.y}
                width={f.w}
                height={f.h}
                rx={f.r}
                fill={fill}
                stroke={stroke}
                strokeWidth={isActive ? 2.2 : isLookahead ? 1.8 : 1.1}
                strokeDasharray={isLookahead ? '3 2' : undefined}
                strokeOpacity={isActive ? 1 : isLookahead ? 0.9 : 0.45}
              />
              {/* Subtle fingertip highlight */}
              <rect
                x={f.x + 4}
                y={(isActive ? f.y - 3 : f.y) + 5}
                width={f.w - 8}
                height={8}
                rx={4}
                fill={isActive ? '#ffffff' : stroke}
                opacity={isActive ? 0.48 : 0.22}
              />
            </g>
          );
        })}
      </svg>
      <span className="text-xs font-medium text-ink-muted">{label}</span>
    </div>
  );

  const primaryInfo = target ? FINGER_INFO[target.finger] : null;
  const shiftInfo = target?.shiftFinger ? FINGER_INFO[target.shiftFinger] : null;

  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 py-4 text-center sm:px-6">
      <div
        dir="ltr"
        className={`flex items-center justify-center transition-all duration-200 ${
          splitHands ? 'gap-24 sm:gap-36' : 'gap-6 sm:gap-12'
        }`}
      >
        {renderHand(LEFT_FINGERS, 18, 'دست چپ')}
        {renderHand(RIGHT_FINGERS, 52, 'دست راست')}
      </div>

      <div className="mt-1 flex flex-col items-center gap-1">
        {target && primaryInfo ? (
          <>
            <p className="text-sm font-semibold text-ink sm:text-base">
              <span style={{ color: getFingerColor(primaryInfo.id).color }}>
                {primaryInfo.labelFa}
              </span>
              <span className="mx-2 text-ink-muted" aria-hidden="true">·</span>
              <span>کلید </span>
              <span
                dir={target.code === 'Enter' ? 'ltr' : practiceLang === 'fa' ? 'rtl' : 'ltr'}
                style={{ unicodeBidi: 'isolate' }}
                className="font-mono-num font-bold"
              >
                {target.displayLabel}
              </span>
            </p>
            {target.needsShift && shiftInfo && (
              <p className="text-xs text-ink-secondary">
                همزمان با{' '}
                <span
                  className="font-semibold"
                  style={{ color: getFingerColor(shiftInfo.id).color }}
                >
                  {shiftInfo.labelFa}
                </span>{' '}
                کلید Shift را نگه دارید.
              </p>
            )}
          </>
        ) : (
          <p className="text-xs text-ink-secondary sm:text-sm">
            انگشت‌های اشاره را روی کلیدهای برجسته <strong className="font-mono-num">F (ب)</strong> و{' '}
            <strong className="font-mono-num">J (ت)</strong> بگذارید.
          </p>
        )}
      </div>
    </div>
  );
};
