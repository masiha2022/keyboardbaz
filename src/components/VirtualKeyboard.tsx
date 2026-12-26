import React from 'react';
import {
  FINGER_INFO,
  getMergedKeyMap,
  getPhysicalRows,
  type TargetKeyInstruction,
} from '../data/keyboardLayouts';
import type {
  KeyOverrideMap,
  KeyStats,
  KeyboardLayoutId,
  PhysicalFormFactor,
  PracticeLanguage,
} from '../types';
import { makeKeyStatId } from '../lib/adaptiveEngine';
import { COLORBLIND_FINGER_COLORS } from '../lib/intelligenceEngine';

interface VirtualKeyboardProps {
  layoutId: KeyboardLayoutId;
  practiceLang: PracticeLanguage;
  formFactor: PhysicalFormFactor;
  theme: 'light' | 'dark';
  overrides?: KeyOverrideMap;
  target?: TargetKeyInstruction | null;
  lookaheadTarget?: TargetKeyInstruction | null;
  pressedCodes: Set<string>;
  errorCode: string | null;
  shiftActive: boolean;
  showDualLegends: boolean;
  showHeatmap: boolean;
  blindFadeMode?: boolean;
  keyStats: Record<string, KeyStats>;
  onKeySelect?: (code: string, normalChar: string) => void;
  heatmapMetric?: 'accuracy' | 'speed';
  compact?: boolean;
  colorblindSafe?: boolean;
}

function getHeatmapColors(
  stat: KeyStats | undefined,
  metric: 'accuracy' | 'speed',
  theme: 'light' | 'dark'
): { bg: string; border: string; title: string } | null {
  if (!stat || stat.attempts < 2) return null;
  const accuracy = ((stat.attempts - stat.errors) / stat.attempts) * 100;
  const avgMs = Math.round(stat.totalLatencyMs / stat.attempts);

  let tier: 'good' | 'mid' | 'weak' = 'good';
  if (metric === 'accuracy') {
    if (accuracy < 86) tier = 'weak';
    else if (accuracy < 94) tier = 'mid';
  } else {
    if (avgMs > 340) tier = 'weak';
    else if (avgMs > 220) tier = 'mid';
  }

  const title = `دقت: ${Math.round(accuracy)}٪ · میانگین: ${avgMs}ms (${stat.attempts} بار)`;

  if (tier === 'weak') {
    return {
      bg: theme === 'dark' ? 'rgba(244, 63, 94, 0.28)' : 'rgba(225, 29, 72, 0.16)',
      border: theme === 'dark' ? '#fb7185' : '#e11d48',
      title,
    };
  }
  if (tier === 'mid') {
    return {
      bg: theme === 'dark' ? 'rgba(245, 158, 11, 0.24)' : 'rgba(217, 119, 6, 0.16)',
      border: theme === 'dark' ? '#fbbf24' : '#d97706',
      title,
    };
  }
  return {
    bg: theme === 'dark' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(5, 150, 105, 0.14)',
    border: theme === 'dark' ? '#34d399' : '#059669',
    title,
  };
}

export const VirtualKeyboard: React.FC<VirtualKeyboardProps> = ({
  layoutId,
  practiceLang,
  formFactor,
  theme,
  overrides,
  target,
  lookaheadTarget,
  pressedCodes,
  errorCode,
  shiftActive,
  showDualLegends,
  showHeatmap,
  blindFadeMode = false,
  keyStats,
  onKeySelect,
  heatmapMetric = 'accuracy',
  compact = false,
  colorblindSafe = false,
}) => {
  const rows = getPhysicalRows(formFactor);
  const keyMap = getMergedKeyMap(layoutId, overrides);
  const showShiftedLayer = shiftActive || Boolean(target?.needsShift && !target?.isZwnj);

  return (
    <div
      dir="ltr"
      className={`w-full select-none rounded-2xl border border-line bg-surface-muted/70 ${
        compact ? 'p-2.5 sm:p-3' : 'p-3 sm:p-4'
      }`}
      aria-label="صفحه‌کلید مجازی هوشمند"
    >
      <div className="flex flex-col gap-1.5 sm:gap-2">
        {rows.map((row, rowIdx) => (
          <div key={rowIdx} className="flex w-full items-stretch gap-1.5 sm:gap-2">
            {row.map((phys, keyIdx) => {
              const mapping = keyMap[phys.code];
              const isIsoSplitEnter = formFactor === 'iso' && phys.code === 'Enter';
              const numpadAlias = phys.code.startsWith('Digit')
                ? `Numpad${phys.code.slice(5)}`
                : phys.code === 'Enter'
                  ? 'NumpadEnter'
                  : null;
              const isPressed =
                pressedCodes.has(phys.code) ||
                Boolean(numpadAlias && pressedCodes.has(numpadAlias));
              const isError = errorCode === phys.code;
              const isTargetPrimary = target?.code === phys.code;
              const isTargetShift =
                target?.needsShift && target.shiftCode === phys.code;
              const isActiveTarget = isTargetPrimary || isTargetShift;
              const isLookahead =
                !isActiveTarget &&
                Boolean(lookaheadTarget) &&
                lookaheadTarget?.code === phys.code;

              const finger = FINGER_INFO[phys.finger];
              const primaryChar = mapping
                ? showShiftedLayer && !phys.isModifier
                  ? mapping.shift
                  : mapping.normal
                : phys.label;

              const secondaryChar =
                phys.isModifier || phys.code === 'Space'
                  ? ''
                  : practiceLang === 'fa'
                    ? phys.label
                    : mapping
                      ? showShiftedLayer
                        ? mapping.normal
                        : mapping.shift
                      : '';

              const displayPrimary =
                primaryChar === '\u200c'
                  ? 'نیم'
                  : primaryChar === '\u200d'
                    ? 'چسب'
                    : primaryChar;

              const statKey = mapping ? mapping.normal : '';
              const stat =
                statKey && !phys.isModifier
                  ? keyStats[makeKeyStatId(practiceLang, statKey)]
                  : undefined;

              const isMasteredFade =
                blindFadeMode &&
                !isActiveTarget &&
                !isLookahead &&
                !isError &&
                !phys.isModifier &&
                phys.code !== 'Space' &&
                Boolean(stat) &&
                stat!.attempts >= 6 &&
                stat!.ewmaAccuracy >= 0.93;

              const heat = showHeatmap
                ? getHeatmapColors(stat, heatmapMetric, theme)
                : null;

              let bgStyle: string | undefined;
              let borderStyle: string | undefined;
              let textClass = 'text-ink';

              const cbPalette = COLORBLIND_FINGER_COLORS[phys.finger];
              const fColor = colorblindSafe
                ? theme === 'dark' ? cbPalette.dark : cbPalette.light
                : theme === 'dark' ? finger.colorDark : finger.colorLight;
              const fTint = colorblindSafe
                ? theme === 'dark' ? cbPalette.tintDark : cbPalette.tintLight
                : theme === 'dark' ? finger.tintDark : finger.tintLight;

              if (isError) {
                bgStyle = theme === 'dark' ? 'rgba(244, 63, 94, 0.34)' : 'rgba(225, 29, 72, 0.18)';
                borderStyle = theme === 'dark' ? '#fb7185' : '#e11d48';
                textClass = 'text-err';
              } else if (isActiveTarget) {
                bgStyle = fColor;
                borderStyle = bgStyle;
                textClass = theme === 'dark' ? 'text-slate-950' : 'text-white';
              } else if (isLookahead) {
                bgStyle = fTint;
                borderStyle = fColor;
              } else if (heat) {
                bgStyle = heat.bg;
                borderStyle = heat.border;
              } else if (isPressed) {
                bgStyle = theme === 'dark' ? '#25324a' : '#e2e8f0';
              } else if (!phys.isModifier && phys.code !== 'Space') {
                bgStyle = fTint;
              }

              const isCustomOverridden =
                Boolean(overrides?.[phys.code]?.normal) ||
                Boolean(overrides?.[phys.code]?.shift);

              return (
                <button
                  key={`${phys.code}-${rowIdx}-${keyIdx}`}
                  type="button"
                  onClick={() => onKeySelect?.(phys.code, mapping?.normal ?? phys.label)}
                  title={
                    heat?.title ??
                    `${phys.code}${
                      mapping
                        ? ` → ${
                            practiceLang === 'fa'
                              ? `\u2067${mapping.normal}\u2069`
                              : mapping.normal
                          }`
                        : ''
                    } · ${finger.labelFa}`
                  }
                  style={{
                    flexGrow: phys.width,
                    flexBasis: 0,
                    backgroundColor: bgStyle,
                    borderColor: borderStyle,
                    opacity: isMasteredFade ? 0.24 : 1,
                    borderStyle: isLookahead ? 'dashed' : 'solid',
                  }}
                  className={`keycap-surface relative flex flex-col items-center justify-center rounded-lg px-1 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                    compact ? 'h-10 xl:h-11' : 'h-11 md:h-13'
                  } ${isPressed ? 'keycap-pressed' : ''} ${textClass} ${
                    onKeySelect ? 'cursor-pointer hover:brightness-95' : 'cursor-default'
                  }`}
                >
                  {/* Subtle top-left secondary Latin legend */}
                  {showDualLegends && secondaryChar && !isIsoSplitEnter && (
                    <span
                      dir="ltr"
                      style={{ unicodeBidi: 'isolate' }}
                      className={`absolute top-0.5 left-1.5 font-mono-num text-[9px] leading-none sm:text-[10px] ${
                        isActiveTarget
                          ? theme === 'dark'
                            ? 'text-slate-900/75'
                            : 'text-white/75'
                          : 'text-ink-muted'
                      }`}
                    >
                      {secondaryChar}
                    </span>
                  )}

                  {/* Subtle custom override indicator */}
                  {isCustomOverridden && !isActiveTarget && (
                    <span
                      className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-accent"
                      title="کالیبره‌شده با کیبورد واقعی شما"
                    />
                  )}

                  {/* Primary Legend (isolated BiDi so paired Persian glyphs match RTL typing canvas) */}
                  <span
                    dir={
                      phys.code === 'Space'
                        ? target?.isZwnj
                          ? 'rtl'
                          : 'ltr'
                        : phys.isModifier
                          ? 'ltr'
                          : practiceLang === 'fa'
                            ? 'rtl'
                            : 'ltr'
                    }
                    style={{ unicodeBidi: 'isolate' }}
                    className={`truncate font-semibold leading-none ${
                      phys.code === 'Space'
                        ? 'text-[11px] sm:text-xs font-persian tracking-normal'
                        : phys.isModifier
                          ? 'text-[10px] sm:text-[11px] font-latin'
                          : practiceLang === 'fa'
                            ? 'text-sm sm:text-base md:text-lg font-persian'
                            : 'text-xs sm:text-sm md:text-base font-latin'
                    }`}
                  >
                    {phys.code === 'Space' && target?.isZwnj
                      ? 'Shift + Space (نیم‌فاصله)'
                      : displayPrimary}
                  </span>

                  {/* Subtle shift layer preview bottom-right when not already shifted */}
                  {!phys.isModifier &&
                    phys.code !== 'Space' &&
                    mapping?.shift &&
                    mapping.shift !== primaryChar &&
                    !showShiftedLayer &&
                    !compact && (
                      <span
                        dir={practiceLang === 'fa' ? 'rtl' : 'ltr'}
                        style={{ unicodeBidi: 'isolate' }}
                        className={`absolute bottom-0.5 right-1.5 hidden text-[9px] leading-none sm:inline ${
                          isActiveTarget
                            ? theme === 'dark'
                              ? 'text-slate-900/70'
                              : 'text-white/70'
                            : 'text-ink-muted/80'
                        } ${practiceLang === 'fa' ? 'font-persian' : 'font-latin'}`}
                      >
                        {mapping.shift === '\u200c' ? 'نیم' : mapping.shift}
                      </span>
                    )}

                  {/* Tactile home-row bump on F (ب) and J (ت) */}
                  {phys.isHomeBump && (
                    <span
                      className={`absolute bottom-1 h-0.5 w-3 rounded-full ${
                        isActiveTarget
                          ? theme === 'dark'
                            ? 'bg-slate-950/70'
                            : 'bg-white/80'
                          : 'bg-ink-muted/60'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
