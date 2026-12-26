import React from 'react';
import { splitTokenIntoBidiRuns } from '../lib/typingCore';
import type { PracticeLanguage } from '../types';

interface BidiGlyphProps {
  char: string;
  lang: PracticeLanguage;
  className?: string;
}

/**
 * Renders a single character (including paired mirrored delimiters like «» () [] {} <>)
 * with explicit BiDi isolation so it always matches its true visual form in the given language.
 */
export const BidiGlyph: React.FC<BidiGlyphProps> = ({ char, lang, className = '' }) => {
  const display = char === '\u200c' ? 'نیم' : char === ' ' ? '␣' : char;
  const isSpecialLabel = char === '\u200c' || char === ' ' || char === '\n';
  const dir = char === '\n' ? 'ltr' : isSpecialLabel ? 'rtl' : lang === 'fa' ? 'rtl' : 'ltr';
  return (
    <span dir={dir} style={{ unicodeBidi: 'isolate' }} className={className}>
      {display}
    </span>
  );
};

interface BidiTextProps {
  text: string;
  lang: PracticeLanguage;
  className?: string;
}

/**
 * Renders arbitrary text safely with isolated LTR runs for numbers, dates,
 * percentages, and Latin identifiers inside RTL Persian paragraphs.
 */
export const BidiText: React.FC<BidiTextProps> = ({ text, lang, className = '' }) => {
  const baseDir = lang === 'fa' ? 'rtl' : 'ltr';
  const parts = text.split(' ');
  return (
    <span dir={baseDir} className={className}>
      {parts.map((word, wIdx) => {
        const runs = splitTokenIntoBidiRuns(word, baseDir);
        return (
          <React.Fragment key={wIdx}>
            <span className="inline-block whitespace-nowrap">
              {runs.map((run, rIdx) => (
                <span
                  key={rIdx}
                  dir={run.dir}
                  style={{ unicodeBidi: 'isolate' }}
                  className={run.dir === 'ltr' && baseDir === 'rtl' ? 'inline-block' : 'inline'}
                >
                  {run.text}
                </span>
              ))}
            </span>
            {wIdx < parts.length - 1 ? ' ' : null}
          </React.Fragment>
        );
      })}
    </span>
  );
};
