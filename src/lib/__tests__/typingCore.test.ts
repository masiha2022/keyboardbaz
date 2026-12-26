import assert from 'node:assert/strict';
import {
  areTypingCharsEquivalent,
  findTargetKeyForChar,
  getAsciiDigit,
} from '../../data/keyboardLayouts';
import {
  computeMovingAverage,
  computeSelfComparison30d,
  estimateBackspaceCost,
  estimateDaysToGoal,
  getLocalDateKey,
  getLocalDaysDiff,
  isCharMatch,
  isEquivalentText,
  isPersianLetter,
  splitTokenIntoBidiRuns,
  countEquivalentPrefix,
} from '../typingCore';
import type { KeyboardLayoutId, SessionRecord } from '../../types';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

test('getAsciiDigit normalizes ASCII, Persian, and Arabic-Indic digits', () => {
  assert.equal(getAsciiDigit('0'), '0');
  assert.equal(getAsciiDigit('9'), '9');
  assert.equal(getAsciiDigit('۰'), '0');
  assert.equal(getAsciiDigit('۹'), '9');
  assert.equal(getAsciiDigit('٠'), '0');
  assert.equal(getAsciiDigit('٩'), '9');
  assert.equal(getAsciiDigit('a'), null);
  assert.equal(getAsciiDigit('ا'), null);
});

test('areTypingCharsEquivalent treats digits and %/٪ as equivalent in fa but strict in en', () => {
  assert.equal(areTypingCharsEquivalent('5', '۵', 'fa'), true);
  assert.equal(areTypingCharsEquivalent('۵', '5', 'fa'), true);
  assert.equal(areTypingCharsEquivalent('٥', '۵', 'fa'), true);
  assert.equal(areTypingCharsEquivalent('%', '٪', 'fa'), true);
  assert.equal(areTypingCharsEquivalent('٪', '%', 'fa'), true);
  assert.equal(areTypingCharsEquivalent('5', '۵', 'en'), false);
  assert.equal(areTypingCharsEquivalent('%', '٪', 'en'), false);
  assert.equal(areTypingCharsEquivalent('4', '5', 'fa'), false);
});

test('isCharMatch handles optional Persian numeric separators', () => {
  assert.equal(isCharMatch(',', '٬', 'fa', { allowNumericSeparators: true }), true);
  assert.equal(isCharMatch('.', '٫', 'fa', { allowNumericSeparators: true }), true);
  assert.equal(isCharMatch(',', '٬', 'fa'), false);
  assert.equal(isEquivalentText('1405/01/25', '۱۴۰۵/۰۱/۲۵', 'fa'), true);
  assert.equal(countEquivalentPrefix('۹۸٪', '98%', 'fa'), 3);
});

test('findTargetKeyForChar resolves digits across all layouts', () => {
  const layouts: KeyboardLayoutId[] = [
    'fa-isiri',
    'fa-legacy',
    'fa-mac',
    'en-qwerty',
    'en-dvorak',
    'en-colemak',
    'en-azerty',
  ];
  for (const layoutId of layouts) {
    const isFa = layoutId.startsWith('fa-');
    for (let d = 0; d <= 9; d++) {
      const ch = isFa ? String.fromCharCode(0x06f0 + d) : String(d);
      const target = findTargetKeyForChar(ch, layoutId);
      assert.ok(target, `Expected target for ${ch} on ${layoutId}`);
      assert.equal(target.code, `Digit${d}`, `Expected Digit${d} for ${ch} on ${layoutId}`);
    }
  }
});

test('findTargetKeyForChar resolves %/٪ and guillemets «» on Persian layouts', () => {
  for (const layoutId of ['fa-isiri', 'fa-legacy', 'fa-mac'] as KeyboardLayoutId[]) {
    const pct = findTargetKeyForChar('٪', layoutId);
    assert.ok(pct, `Expected target for ٪ on ${layoutId}`);
    const openG = findTargetKeyForChar('«', layoutId);
    const closeG = findTargetKeyForChar('»', layoutId);
    assert.ok(openG, `Expected target for « on ${layoutId}`);
    assert.ok(closeG, `Expected target for » on ${layoutId}`);
    assert.notEqual(openG.code, closeG.code, `« and » must map to different keys on ${layoutId}`);
  }
});

test('isPersianLetter excludes Persian digits and punctuation', () => {
  assert.equal(isPersianLetter('س'), true);
  assert.equal(isPersianLetter('پ'), true);
  assert.equal(isPersianLetter('گ'), true);
  assert.equal(isPersianLetter('۰'), false);
  assert.equal(isPersianLetter('۹'), false);
  assert.equal(isPersianLetter('،'), false);
  assert.equal(isPersianLetter('«'), false);
  assert.equal(isPersianLetter('»'), false);
  assert.equal(isPersianLetter('٪'), false);
  assert.equal(isPersianLetter(' '), false);
});

test('splitTokenIntoBidiRuns isolates LTR numbers/dates/percentages inside RTL text', () => {
  assert.deepEqual(splitTokenIntoBidiRuns('سلام', 'rtl'), [
    { text: 'سلام', startIdx: 0, dir: 'rtl' },
  ]);
  assert.deepEqual(splitTokenIntoBidiRuns('می‌شود', 'rtl'), [
    { text: 'می‌شود', startIdx: 0, dir: 'rtl' },
  ]);
  assert.deepEqual(splitTokenIntoBidiRuns('۱۴۰۵', 'rtl'), [
    { text: '۱۴۰۵', startIdx: 0, dir: 'ltr' },
  ]);
  assert.deepEqual(splitTokenIntoBidiRuns('۱۲:۳۰', 'rtl'), [
    { text: '۱۲:۳۰', startIdx: 0, dir: 'ltr' },
  ]);
  assert.deepEqual(splitTokenIntoBidiRuns('۱۴۰۵/۰۱/۲۵', 'rtl'), [
    { text: '۱۴۰۵/۰۱/۲۵', startIdx: 0, dir: 'ltr' },
  ]);
  assert.deepEqual(splitTokenIntoBidiRuns('۹۸٪', 'rtl'), [
    { text: '۹۸٪', startIdx: 0, dir: 'ltr' },
  ]);
  assert.deepEqual(splitTokenIntoBidiRuns('2026', 'rtl'), [
    { text: '2026', startIdx: 0, dir: 'ltr' },
  ]);
  assert.deepEqual(splitTokenIntoBidiRuns('«۱۴۰۵»', 'rtl'), [
    { text: '«', startIdx: 0, dir: 'rtl' },
    { text: '۱۴۰۵', startIdx: 1, dir: 'ltr' },
    { text: '»', startIdx: 5, dir: 'rtl' },
  ]);
  assert.deepEqual(splitTokenIntoBidiRuns('۱۴۰۵،', 'rtl'), [
    { text: '۱۴۰۵', startIdx: 0, dir: 'ltr' },
    { text: '،', startIdx: 4, dir: 'rtl' },
  ]);
});

test('getLocalDateKey and getLocalDaysDiff use local calendar dates', () => {
  const d1 = new Date(2026, 0, 5, 23, 55, 0);
  const d2 = new Date(2026, 0, 8, 0, 5, 0);
  assert.equal(getLocalDateKey(d1), '2026-01-05');
  assert.equal(getLocalDateKey(d2), '2026-01-08');
  assert.equal(getLocalDaysDiff(d1, d2), 3);
});

test('computeMovingAverage smooths sequences accurately', () => {
  assert.deepEqual(computeMovingAverage([], 3), []);
  assert.deepEqual(computeMovingAverage([10, 20, 30, 40], 2), [10, 15, 25, 35]);
});

function makeSession(idx: number, daysAgo: number, wpm: number, accuracy: number, bs = 0): SessionRecord {
  return {
    id: `s-${idx}`,
    timestamp: Date.now() - daysAgo * 86_400_000,
    lang: 'fa',
    mode: 'adaptive',
    layoutId: 'fa-isiri',
    wpm,
    rawWpm: wpm + 2,
    cpm: wpm * 5,
    accuracy,
    consistency: 82,
    durationSec: 60,
    totalChars: wpm * 5,
    correctChars: Math.round((wpm * 5 * accuracy) / 100),
    errorChars: Math.round((wpm * 5 * (100 - accuracy)) / 100),
    backspaceCount: bs,
    weakKeys: [],
    samples: [],
  };
}

test('estimateDaysToGoal, computeSelfComparison30d, and estimateBackspaceCost return sane results', () => {
  const sessions = [
    makeSession(1, 21, 28, 92),
    makeSession(2, 18, 30, 93),
    makeSession(3, 14, 33, 94),
    makeSession(4, 5, 36, 95),
    makeSession(5, 2, 38, 96),
    makeSession(6, 0, 40, 96),
  ];

  const eta = estimateDaysToGoal(sessions, 'fa');
  assert.ok(eta, 'Expected ETA estimate');
  assert.ok(eta.targetWpm > eta.currentAvgWpm);
  assert.ok(eta.estimatedDays !== null && eta.estimatedDays >= 2);

  const cmp = computeSelfComparison30d(sessions, 'fa');
  assert.ok(cmp, 'Expected 30-day self comparison');
  assert.ok(cmp.wpmDelta > 0);
  assert.ok(cmp.accDelta > 0);

  const bsZero = estimateBackspaceCost(makeSession(7, 0, 40, 98, 0));
  assert.equal(bsZero.secondsLost, 0);
  const bsTen = estimateBackspaceCost(makeSession(8, 0, 40, 92, 10));
  assert.ok(bsTen.secondsLost > 0);
  assert.ok(bsTen.wpmLost >= 0);
});

console.log(`\nAll ${passed} tests passed!`);
