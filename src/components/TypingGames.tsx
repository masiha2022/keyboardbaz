import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarCheck2, Play, RotateCcw, Heart, Shield, Sparkles } from 'lucide-react';
import type {
  AppSettings,
  KeyStats,
  PracticeLanguage,
  SessionRecord,
} from '../types';
import {
  ENGLISH_WORDS,
  PERSIAN_POETRY,
  PERSIAN_WORDS,
  type PoetryItem,
} from '../data/wordBanks';
import { getWeakKeys } from '../lib/adaptiveEngine';
import { getDailyChallengePassage, getSampleCodeSnippet } from '../lib/intelligenceEngine';
import { playKeySound } from '../lib/soundEngine';
import {
  countEquivalentPrefix,
  getLocalDateKey,
  isCharMatch,
  isEquivalentText,
} from '../lib/typingCore';
import { BidiText } from './BidiText';

interface TypingGamesProps {
  settings: AppSettings;
  keyStats: Record<string, KeyStats>;
  sessions: SessionRecord[];
  gameBestScore: Record<PracticeLanguage, number>;
  shadowWins: number;
  bossWins: number;
  dailyChallengeDoneDate?: string | null;
  onSaveBestScore: (lang: PracticeLanguage, score: number) => void;
  onShadowWin: () => void;
  onBossWin: () => void;
  onCompleteDailyChallenge?: () => void;
}

type GameTab = 'daily' | 'rain' | 'race' | 'boss' | 'poetry';

interface FallingWord {
  id: number;
  text: string;
  xPct: number;
  yPct: number;
  speed: number;
}

export const TypingGames: React.FC<TypingGamesProps> = ({
  settings,
  keyStats,
  sessions,
  gameBestScore,
  shadowWins,
  bossWins,
  dailyChallengeDoneDate,
  onSaveBestScore,
  onShadowWin,
  onBossWin,
  onCompleteDailyChallenge,
}) => {
  const [gameMode, setGameMode] = useState<GameTab>('rain');
  const [lang, setLang] = useState<PracticeLanguage>(settings.practiceLang);

  // ---------------- Daily Challenge (local date key so Iran midnight resets cleanly) ----------------
  const todayKey = getLocalDateKey();
  const dailyDoneToday = dailyChallengeDoneDate === todayKey;
  const dailyPassage = useMemo(
    () => getDailyChallengePassage(lang, todayKey),
    [lang, todayKey]
  );
  const [dailyInput, setDailyInput] = useState('');
  const [dailyStart, setDailyStart] = useState<number | null>(null);
  const [dailyResult, setDailyResult] = useState<{ wpm: number; acc: number } | null>(null);
  const dailyStatsRef = useRef<{ attempts: number; errors: number }>({ attempts: 0, errors: 0 });

  // ---------------- Word Rain ----------------
  const [rainActive, setRainActive] = useState(false);
  const [rainOver, setRainOver] = useState(false);
  const [words, setWords] = useState<FallingWord[]>([]);
  const [inputVal, setInputVal] = useState('');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
  const idCounterRef = useRef(1);
  const spawnTimerRef = useRef(0);
  const rainInputRef = useRef<HTMLInputElement>(null);

  // ---------------- Shadow Replay / Ghost Race ----------------
  const [raceModeType, setRaceModeType] = useState<'shadow' | 'fixed' | 'code'>('shadow');
  const [targetWpm, setTargetWpm] = useState<number>(40);
  const [raceActive, setRaceActive] = useState(false);
  const [raceDone, setRaceDone] = useState<'win' | 'lose' | null>(null);
  const [raceText, setRaceText] = useState('');
  const [raceInput, setRaceInput] = useState('');
  const [ghostPct, setGhostPct] = useState(0);
  const [raceElapsed, setRaceElapsed] = useState(0);
  const raceStartRef = useRef<number | null>(null);
  const raceInputRef = useRef<HTMLInputElement>(null);

  const bestSession = useMemo(() => {
    const langSessions = sessions.filter((s) => s.lang === lang && s.wpm > 0);
    if (langSessions.length === 0) return null;
    return langSessions.reduce((best, s) => (s.wpm > best.wpm ? s : best), langSessions[0]);
  }, [sessions, lang]);

  // ---------------- Boss Drill (Targeted Weaknesses) ----------------
  const [bossActive, setBossActive] = useState(false);
  const [bossResult, setBossResult] = useState<'win' | 'lose' | null>(null);
  const [bossHp, setBossHp] = useState(100);
  const [playerHp, setPlayerHp] = useState(100);
  const [bossTarget, setBossTarget] = useState('');
  const [bossInput, setBossInput] = useState('');
  const [bossHits, setBossHits] = useState(0);
  const bossInputRef = useRef<HTMLInputElement>(null);

  const weakKeys = useMemo(() => getWeakKeys(keyStats, lang, 5).map((w) => w.key), [keyStats, lang]);
  const pool = useMemo(
    () =>
      lang === 'fa'
        ? PERSIAN_WORDS.filter((w) => w.length <= 7)
        : ENGLISH_WORDS.filter((w) => w.length <= 8),
    [lang]
  );

  const bossPool = useMemo(() => {
    if (weakKeys.length === 0) return pool;
    const targeted = (lang === 'fa' ? PERSIAN_WORDS : ENGLISH_WORDS).filter((w) =>
      weakKeys.some((k) => w.includes(k))
    );
    return targeted.length >= 6 ? targeted : pool;
  }, [weakKeys, lang, pool]);

  // ---------------- Poetry Studio ----------------
  const [poetFilter, setPoetFilter] = useState<'همه' | PoetryItem['poet']>('همه');
  const [selectedPoemId, setSelectedPoemId] = useState<string>(PERSIAN_POETRY[0].id);
  const [poemInput, setPoemInput] = useState('');
  const [poemStart, setPoemStart] = useState<number | null>(null);
  const [poemDoneWpm, setPoemDoneWpm] = useState<number | null>(null);

  const filteredPoems = useMemo(
    () => PERSIAN_POETRY.filter((p) => poetFilter === 'همه' || p.poet === poetFilter),
    [poetFilter]
  );
  const activePoem = useMemo(
    () => PERSIAN_POETRY.find((p) => p.id === selectedPoemId) ?? PERSIAN_POETRY[0],
    [selectedPoemId]
  );

  // ==================== Word Rain Loop ====================
  const startRain = () => {
    setWords([]);
    setInputVal('');
    setScore(0);
    setCombo(0);
    setLives(3);
    setWave(1);
    setRainOver(false);
    setRainActive(true);
    spawnTimerRef.current = 0;
    window.setTimeout(() => rainInputRef.current?.focus(), 40);
  };

  useEffect(() => {
    if (!rainActive || rainOver) return;
    let last = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      spawnTimerRef.current += dt;

      const spawnInterval = Math.max(1.05, 2.5 - wave * 0.16);
      if (spawnTimerRef.current >= spawnInterval) {
        spawnTimerRef.current = 0;
        const useWeak = bossPool.length >= 6 && Math.random() < 0.45;
        const srcPool = useWeak ? bossPool : pool;
        const text = srcPool[Math.floor(Math.random() * srcPool.length)];
        const newWord: FallingWord = {
          id: idCounterRef.current++,
          text,
          xPct: 10 + Math.random() * 72,
          yPct: 0,
          speed: 7.5 + wave * 1.15 + Math.random() * 2.2,
        };
        setWords((prev) => (prev.length < 10 ? [...prev, newWord] : prev));
      }

      setWords((prev) => {
        const next: FallingWord[] = [];
        let lost = 0;
        for (const w of prev) {
          const y = w.yPct + w.speed * dt;
          if (y >= 92) lost += 1;
          else next.push({ ...w, yPct: y });
        }
        if (lost > 0) {
          playKeySound(settings.soundProfile, 'error', settings.soundVolume);
          setCombo(0);
          setLives((l) => {
            const rem = Math.max(0, l - lost);
            if (rem === 0) {
              setRainActive(false);
              setRainOver(true);
            }
            return rem;
          });
        }
        return next;
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [rainActive, rainOver, wave, pool, bossPool, settings.soundProfile, settings.soundVolume]);

  useEffect(() => {
    if (rainOver && score > gameBestScore[lang]) {
      onSaveBestScore(lang, score);
    }
  }, [rainOver, score, lang, gameBestScore, onSaveBestScore]);

  const handleRainInput = (val: string) => {
    setInputVal(val);
    const trimmed = val.trim();
    if (!trimmed) return;
    const matchIdx = words.findIndex((w) => isEquivalentText(trimmed, w.text, lang));
    if (matchIdx !== -1) {
      const matched = words[matchIdx];
      playKeySound(settings.soundProfile, 'zwnj', settings.soundVolume);
      setWords((prev) => prev.filter((w) => w.id !== matched.id));
      setInputVal('');
      setCombo((c) => c + 1);
      setScore((s) => {
        const nextScore = s + matched.text.length * 10 + Math.min(combo, 8) * 10;
        setWave(1 + Math.floor(nextScore / 350));
        return nextScore;
      });
    }
  };

  // ==================== Shadow Replay Race Loop ====================
  const startRace = () => {
    if (raceModeType === 'code') {
      setRaceText(getSampleCodeSnippet());
    } else {
      const selected: string[] = [];
      for (let i = 0; i < 18; i++) {
        selected.push(pool[Math.floor(Math.random() * pool.length)]);
      }
      setRaceText(selected.join(' '));
    }
    setRaceInput('');
    setGhostPct(0);
    setRaceElapsed(0);
    setRaceDone(null);
    setRaceActive(true);
    raceStartRef.current = Date.now();
    window.setTimeout(() => raceInputRef.current?.focus(), 40);
  };

  useEffect(() => {
    if (!raceActive || raceDone) return;
    const totalChars = Math.max(1, raceText.length);
    const useShadow = raceModeType === 'shadow' && bestSession;

    const id = window.setInterval(() => {
      if (!raceStartRef.current) return;
      const elapsed = (Date.now() - raceStartRef.current) / 1000;
      setRaceElapsed(elapsed);

      let activeGhostWpm = targetWpm;
      if (useShadow && bestSession) {
        if (bestSession.samples.length > 0) {
          const sample =
            bestSession.samples.find((s) => s.second >= Math.floor(elapsed)) ??
            bestSession.samples[bestSession.samples.length - 1];
          activeGhostWpm = Math.max(12, sample.wpm || bestSession.wpm);
        } else {
          activeGhostWpm = bestSession.wpm;
        }
      }

      const pct = Math.min(100, (((activeGhostWpm * 5) / 60) * elapsed / totalChars) * 100);
      setGhostPct(pct);
      if (pct >= 100) {
        setRaceDone('lose');
        setRaceActive(false);
        playKeySound(settings.soundProfile, 'error', settings.soundVolume);
      }
    }, 80);
    return () => window.clearInterval(id);
  }, [raceActive, raceDone, raceText, targetWpm, raceModeType, bestSession, settings.soundProfile, settings.soundVolume]);

  const handleRaceChange = (val: string) => {
    setRaceInput(val);
    if (!raceActive || !raceText) return;
    if (val.length > raceInput.length) {
      const idx = val.length - 1;
      playKeySound(
        settings.soundProfile,
        isCharMatch(val[idx], raceText[idx] ?? '', lang) ? 'ok' : 'error',
        settings.soundVolume
      );
    }
    if (isEquivalentText(val, raceText, lang)) {
      setRaceDone('win');
      setRaceActive(false);
      playKeySound(settings.soundProfile, 'complete', settings.soundVolume);
      if (raceModeType === 'shadow' && bestSession) {
        onShadowWin();
      }
    }
  };

  // ==================== Boss Drill Loop ====================
  const pickNextBossWord = () => {
    return bossPool[Math.floor(Math.random() * bossPool.length)];
  };

  const startBoss = () => {
    setBossHp(100);
    setPlayerHp(100);
    setBossHits(0);
    setBossInput('');
    setBossResult(null);
    setBossTarget(pickNextBossWord());
    setBossActive(true);
    window.setTimeout(() => bossInputRef.current?.focus(), 40);
  };

  const handleBossInput = (val: string) => {
    if (!bossActive) return;
    setBossInput(val);
    if (val.length > bossInput.length) {
      const idx = val.length - 1;
      if (!isCharMatch(val[idx], bossTarget[idx] ?? '', lang)) {
        playKeySound(settings.soundProfile, 'error', settings.soundVolume);
        setPlayerHp((hp) => {
          const next = Math.max(0, hp - 12);
          if (next === 0) {
            setBossActive(false);
            setBossResult('lose');
          }
          return next;
        });
      } else {
        playKeySound(settings.soundProfile, 'ok', settings.soundVolume);
      }
    }
    if (isEquivalentText(val.trim(), bossTarget, lang)) {
      playKeySound(settings.soundProfile, 'zwnj', settings.soundVolume);
      setBossInput('');
      setBossHits((h) => h + 1);
      setBossHp((hp) => {
        const dmg = 14;
        const next = Math.max(0, hp - dmg);
        if (next === 0) {
          setBossActive(false);
          setBossResult('win');
          playKeySound(settings.soundProfile, 'complete', settings.soundVolume);
          onBossWin();
        } else {
          setBossTarget(pickNextBossWord());
        }
        return next;
      });
    }
  };

  // ==================== Poetry Studio ====================
  const handlePoemInput = (val: string) => {
    if (!poemStart && val.length > 0) setPoemStart(Date.now());
    setPoemInput(val);
    if (val.length > poemInput.length) {
      const idx = val.length - 1;
      playKeySound(
        settings.soundProfile,
        isCharMatch(val[idx], activePoem.text[idx] ?? '', 'fa') ? 'ok' : 'error',
        settings.soundVolume
      );
    }
    if (isEquivalentText(val, activePoem.text, 'fa')) {
      const mins = Math.max(0.05, (Date.now() - (poemStart ?? Date.now())) / 60000);
      setPoemDoneWpm(Math.round(activePoem.text.length / 5 / mins));
      playKeySound(settings.soundProfile, 'complete', settings.soundVolume);
    }
  };

  // ==================== Daily Challenge ====================
  const handleDailyInput = (val: string) => {
    if (!dailyStart && val.length > 0) setDailyStart(Date.now());
    setDailyInput(val);
    if (val.length > dailyInput.length) {
      const idx = val.length - 1;
      const ok = isCharMatch(val[idx], dailyPassage[idx] ?? '', lang);
      dailyStatsRef.current.attempts += 1;
      if (!ok) dailyStatsRef.current.errors += 1;
      playKeySound(settings.soundProfile, ok ? 'ok' : 'error', settings.soundVolume);
    }
    if (isEquivalentText(val, dailyPassage, lang)) {
      const mins = Math.max(0.05, (Date.now() - (dailyStart ?? Date.now())) / 60000);
      const wpm = Math.round(dailyPassage.length / 5 / mins);
      const { attempts, errors } = dailyStatsRef.current;
      const acc =
        attempts > 0
          ? Math.max(0, Math.min(100, Math.round(((attempts - errors) / attempts) * 100)))
          : 100;
      setDailyResult({ wpm, acc });
      playKeySound(settings.soundProfile, 'complete', settings.soundVolume);
      onCompleteDailyChallenge?.();
    }
  };

  const userRacePct = raceText.length
    ? Math.min(100, (countEquivalentPrefix(raceText, raceInput, lang) / raceText.length) * 100)
    : 0;
  const userRaceWpm =
    raceElapsed > 0.5
      ? Math.round(countEquivalentPrefix(raceText, raceInput, lang) / 5 / (raceElapsed / 60))
      : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          بازی‌ها
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center rounded-xl bg-surface-muted p-1">
            {(
              [
                { id: 'daily', label: dailyDoneToday ? 'چالش روزانه ✓' : 'چالش روزانه' },
                { id: 'rain', label: 'باران کلمات' },
                { id: 'race', label: 'مسابقه با سایه' },
                { id: 'boss', label: 'نبرد با ضعف‌ها' },
                { id: 'poetry', label: 'شعر فارسی' },
              ] as { id: GameTab; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setGameMode(item.id)}
                className={`cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  gameMode === item.id ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {gameMode !== 'poetry' && (
            <div className="flex items-center rounded-xl bg-surface-muted p-1">
              <button
                type="button"
                onClick={() => {
                  setLang('fa');
                  setRainActive(false);
                  setRaceActive(false);
                  setBossActive(false);
                  setDailyInput('');
                  setDailyStart(null);
                  setDailyResult(null);
                }}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  lang === 'fa' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                }`}
              >
                فارسی
              </button>
              <button
                type="button"
                onClick={() => {
                  setLang('en');
                  setRainActive(false);
                  setRaceActive(false);
                  setBossActive(false);
                  setDailyInput('');
                  setDailyStart(null);
                  setDailyResult(null);
                }}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold font-latin ${
                  lang === 'en' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                }`}
              >
                English
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 0. Daily Challenge */}
      {gameMode === 'daily' && (
        <div className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-ink">
                <CalendarCheck2 className="h-4 w-4 text-accent" />
                چالش یکسان امروز ({todayKey})
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">
                هر روز یک متن تازه و ثابت تولید می‌شود — رکورد سرعت امروز خود را ثبت و با روزهای بعد مقایسه کنید.
              </p>
            </div>
            {(dailyDoneToday || dailyResult) && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-ok/35 bg-ok-soft px-3 py-1.5 text-xs font-semibold text-ok">
                تکمیل شد {dailyResult ? `· ${dailyResult.wpm} WPM · دقت ${dailyResult.acc}٪` : ''}
              </span>
            )}
          </div>

          <div
            dir={lang === 'fa' ? 'rtl' : 'ltr'}
            className={`rounded-xl border border-line bg-surface-muted/40 p-5 text-xl leading-[2.25] text-ink-muted sm:text-2xl ${
              lang === 'en' ? 'font-latin' : 'font-persian'
            }`}
          >
            <span className="font-medium text-ink">
              <BidiText
                text={dailyPassage.slice(0, countEquivalentPrefix(dailyPassage, dailyInput, lang))}
                lang={lang}
              />
            </span>
            <span>
              <BidiText
                text={dailyPassage.slice(countEquivalentPrefix(dailyPassage, dailyInput, lang))}
                lang={lang}
              />
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <input
              dir={lang === 'fa' ? 'rtl' : 'ltr'}
              type="text"
              value={dailyInput}
              onKeyDown={(e) => handleZwnjInputKeyDown(e, lang === 'fa', dailyInput, handleDailyInput)}
              onChange={(e) => handleDailyInput(e.target.value)}
              placeholder="متن چالش امروز را دقیق تایپ کنید..."
              className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-base text-ink focus:border-accent focus:outline-none"
            />
            {dailyResult && (
              <button
                type="button"
                onClick={() => {
                  setDailyInput('');
                  setDailyStart(null);
                  setDailyResult(null);
                  dailyStatsRef.current = { attempts: 0, errors: 0 };
                }}
                className="self-start cursor-pointer text-xs font-semibold text-accent hover:underline"
              >
                تلاش دوباره برای رکورد بهتر
              </button>
            )}
          </div>
        </div>
      )}

      {/* 1. Word Rain */}
      {gameMode === 'rain' && (
        <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-3">
            <div className="flex items-center gap-6 text-sm">
              <div>
                <span className="text-xs text-ink-muted">امتیاز: </span>
                <span className="font-mono-num font-bold text-accent">{score}</span>
              </div>
              <div>
                <span className="text-xs text-ink-muted">موج: </span>
                <span className="font-mono-num font-semibold text-ink">{wave}</span>
              </div>
              <div>
                <span className="text-xs text-ink-muted">زنجیره: </span>
                <span className="font-mono-num font-semibold text-ok">{combo}x</span>
              </div>
              <div>
                <span className="text-xs text-ink-muted">رکورد: </span>
                <span className="font-mono-num font-semibold text-ink-secondary">
                  {gameBestScore[lang]}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1" aria-label={`جان باقی‌مانده: ${lives}`}>
              {[0, 1, 2].map((idx) => (
                <Heart
                  key={idx}
                  className={`h-4 w-4 ${idx < lives ? 'fill-err text-err' : 'text-line-strong'}`}
                />
              ))}
            </div>
          </div>

          <div
            onClick={() => rainInputRef.current?.focus()}
            className="relative h-80 w-full overflow-hidden rounded-xl border border-line bg-surface-muted/50 sm:h-96"
          >
            {words.map((w) => {
              const isPrefixMatch =
                inputVal.trim().length > 0 && w.text.startsWith(inputVal.trim());
              return (
                <div
                  key={w.id}
                  dir={lang === 'fa' ? 'rtl' : 'ltr'}
                  style={{ left: `${w.xPct}%`, top: `${w.yPct}%`, transform: 'translateX(-50%)' }}
                  className={`pointer-events-none absolute whitespace-nowrap rounded-lg border px-3 py-1.5 text-sm font-bold shadow-xs transition-colors sm:text-base ${
                    isPrefixMatch
                      ? 'border-accent bg-accent text-white'
                      : 'border-line bg-surface text-ink'
                  } ${lang === 'en' ? 'font-latin' : 'font-persian'}`}
                >
                  {w.text}
                </div>
              );
            })}
            <div className="absolute inset-x-0 bottom-[8%] h-0.5 bg-err/40" />

            {!rainActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-surface/85 backdrop-blur-xs">
                {rainOver ? (
                  <div className="text-center">
                    <p className="text-xs text-ink-muted">پایان بازی</p>
                    <p className="mt-1 font-mono-num text-4xl font-bold text-accent">{score}</p>
                    <p className="mt-1 text-xs text-ink-secondary">
                      بهترین رکورد: <strong className="font-mono-num">{Math.max(score, gameBestScore[lang])}</strong>
                    </p>
                  </div>
                ) : (
                  <p className="max-w-sm px-4 text-center text-sm text-ink-secondary">
                    کلمات را پیش از رسیدن به خط پایین تایپ کنید. با زنجیره درست، امتیاز چندبرابر می‌شود.
                  </p>
                )}
                <button
                  type="button"
                  onClick={startRain}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover"
                >
                  {rainOver ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {rainOver ? 'شروع مجدد' : 'شروع بازی'}
                </button>
              </div>
            )}
          </div>

          <input
            ref={rainInputRef}
            dir={lang === 'fa' ? 'rtl' : 'ltr'}
            type="text"
            value={inputVal}
            disabled={!rainActive}
            onKeyDown={(e) => handleZwnjInputKeyDown(e, lang === 'fa', inputVal, handleRainInput)}
            onChange={(e) => handleRainInput(e.target.value)}
            placeholder={rainActive ? 'کلمه در حال سقوط را تایپ کنید...' : 'ابتدا روی شروع بازی کلیک کنید'}
            className="w-full rounded-xl border border-line bg-surface-muted/40 px-4 py-3 text-base font-semibold text-ink focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </div>
      )}

      {/* 2. Shadow Replay & Ghost Race */}
      {gameMode === 'race' && (
        <div className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center rounded-xl bg-surface-muted p-1">
                <button
                  type="button"
                  onClick={() => setRaceModeType('shadow')}
                  className={`cursor-pointer rounded-lg px-3 py-1 font-semibold ${
                    raceModeType === 'shadow' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                  }`}
                >
                  سایه رکورد خودم {bestSession ? `(${bestSession.wpm} WPM)` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => setRaceModeType('fixed')}
                  className={`cursor-pointer rounded-lg px-3 py-1 font-semibold ${
                    raceModeType === 'fixed' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                  }`}
                >
                  سرعت ثابت
                </button>
                <button
                  type="button"
                  onClick={() => setRaceModeType('code')}
                  className={`cursor-pointer rounded-lg px-3 py-1 font-semibold ${
                    raceModeType === 'code' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                  }`}
                >
                  کدنویسی
                </button>
              </div>

              {(raceModeType !== 'shadow' || !bestSession) &&
                [25, 40, 55, 75].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setTargetWpm(w)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono-num text-xs font-semibold ${
                      targetWpm === w
                        ? 'bg-accent-soft text-accent'
                        : 'bg-surface-muted text-ink-muted hover:text-ink'
                    }`}
                  >
                    {w}
                  </button>
                ))}
            </div>

            <div className="flex items-center gap-3">
              <span className="font-mono-num text-xs text-ink-muted">
                پیروزی بر سایه: <strong className="text-ink">{shadowWins}</strong>
              </span>
              <button
                type="button"
                onClick={startRace}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
              >
                {raceActive ? <RotateCcw className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {raceActive ? 'مسابقه جدید' : 'شروع مسابقه'}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-4 rounded-xl border border-line bg-surface-muted/40 p-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-accent">شما</span>
                <span className="font-mono-num font-bold text-ink">{userRaceWpm} WPM</span>
              </div>
              <div className="relative h-3 w-full overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-accent transition-transform duration-100"
                  style={{
                    transform: `scaleX(${userRacePct / 100})`,
                    transformOrigin: lang === 'fa' ? 'right' : 'left',
                  }}
                />
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-ink-muted">
                  {raceModeType === 'shadow' && bestSession
                    ? 'سایه بهترین رکورد شما'
                    : 'حریف ریتم‌ساز'}
                </span>
                <span className="font-mono-num text-ink-muted">
                  {raceModeType === 'shadow' && bestSession ? bestSession.wpm : targetWpm} WPM
                </span>
              </div>
              <div className="relative h-3 w-full overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-ink-muted/60 transition-transform duration-100"
                  style={{
                    transform: `scaleX(${ghostPct / 100})`,
                    transformOrigin: lang === 'fa' ? 'right' : 'left',
                  }}
                />
              </div>
            </div>
          </div>

          {raceDone && (
            <div
              className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
                raceDone === 'win'
                  ? 'border-ok/40 bg-ok-soft text-ok'
                  : 'border-warn/40 bg-warn-soft text-warn'
              }`}
            >
              {raceDone === 'win'
                ? `عالی! با سرعت ${userRaceWpm} WPM سایه را شکست دادید.`
                : `سایه زودتر رسید. سرعت شما: ${userRaceWpm} WPM — دوباره تلاش کنید!`}
            </div>
          )}

          {raceText && (
            <>
              <div
                dir={lang === 'fa' ? 'rtl' : 'ltr'}
                className={`rounded-xl border border-line bg-surface-muted/30 p-4 text-lg leading-9 text-ink-muted sm:text-xl ${
                  lang === 'en' ? 'font-latin' : 'font-persian'
                }`}
              >
                <span className="font-medium text-ink">
                  <BidiText
                    text={raceText.slice(0, countEquivalentPrefix(raceText, raceInput, lang))}
                    lang={lang}
                  />
                </span>
                <span>
                  <BidiText
                    text={raceText.slice(countEquivalentPrefix(raceText, raceInput, lang))}
                    lang={lang}
                  />
                </span>
              </div>
              <input
                ref={raceInputRef}
                dir={lang === 'fa' ? 'rtl' : 'ltr'}
                type="text"
                value={raceInput}
                disabled={!raceActive}
                onKeyDown={(e) => handleZwnjInputKeyDown(e, lang === 'fa', raceInput, handleRaceChange)}
                onChange={(e) => handleRaceChange(e.target.value)}
                placeholder="متن بالا را دقیق تایپ کنید تا پیشروی کنید..."
                className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-base text-ink focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </>
          )}
        </div>
      )}

      {/* 3. Boss Drill (Weak Keys Encounter) */}
      {gameMode === 'boss' && (
        <div className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div>
              <h2 className="text-base font-bold text-ink">نبرد با اشتباهات (Boss Drill)</h2>
              <p className="mt-0.5 text-xs text-ink-secondary">
                {weakKeys.length > 0
                  ? `کلمات این نبرد دقیقاً بر اساس کلیدهای ضعیف شما ساخته شده‌اند: ${weakKeys
                      .map((k) => (k === '\u200c' ? 'نیم‌فاصله' : k))
                      .join(' · ')}`
                  : 'بر اساس دایره کلمات پرکاربرد ساخته شده است — با افزایش تمرین، با ضعف‌های شخصی شما پر می‌شود.'}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1 font-mono-num">
                <Shield className="h-3.5 w-3.5 text-accent" />
                پیروزی: <strong className="text-ink">{bossWins}</strong>
              </span>
              <button
                type="button"
                onClick={startBoss}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
              >
                {bossActive ? <RotateCcw className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {bossActive ? 'شروع مجدد' : 'شروع نبرد'}
              </button>
            </div>
          </div>

          {/* Health Bars */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-surface-muted/40 p-3.5">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-ok">توان تمرکز شما</span>
                <span className="font-mono-num font-bold text-ink">{playerHp}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-ok transition-transform duration-200 origin-right"
                  style={{ transform: `scaleX(${playerHp / 100})` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-line bg-surface-muted/40 p-3.5">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-err">مقاومت خطاهای تکراری</span>
                <span className="font-mono-num font-bold text-ink">{bossHp}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-err transition-transform duration-200 origin-right"
                  style={{ transform: `scaleX(${bossHp / 100})` }}
                />
              </div>
            </div>
          </div>

          <div className="flex min-h-[150px] flex-col items-center justify-center gap-4 rounded-xl border border-line bg-surface-muted/30 p-6">
            {bossActive ? (
              <>
                <span className="text-xs text-ink-muted">ضربه {bossHits + 1} · بدون خطا تایپ کنید</span>
                <div
                  dir={lang === 'fa' ? 'rtl' : 'ltr'}
                  className={`text-4xl font-bold tracking-wide sm:text-5xl ${
                    lang === 'en' ? 'font-latin' : 'font-persian'
                  }`}
                >
                  <span className="text-ok">
                    <BidiText
                      text={bossTarget.slice(0, countEquivalentPrefix(bossTarget, bossInput, lang))}
                      lang={lang}
                    />
                  </span>
                  <span className="text-ink">
                    <BidiText
                      text={bossTarget.slice(countEquivalentPrefix(bossTarget, bossInput, lang))}
                      lang={lang}
                    />
                  </span>
                </div>
              </>
            ) : bossResult === 'win' ? (
              <div className="flex flex-col items-center gap-2 text-center">
                <Sparkles className="h-7 w-7 text-ok" />
                <p className="text-lg font-bold text-ok">پیروزی! بر کلیدهای ضعیف غلبه کردید.</p>
                <p className="text-xs text-ink-secondary">{bossHits} واژه هدف بدون تسلیم تکمیل شد.</p>
              </div>
            ) : bossResult === 'lose' ? (
              <div className="text-center">
                <p className="text-lg font-bold text-err">تمرکز تمام شد — دوباره امتحان کنید!</p>
                <p className="mt-1 text-xs text-ink-secondary">سرعت را کمی کمتر کنید تا دقت حفظ شود.</p>
              </div>
            ) : (
              <p className="max-w-md text-center text-sm text-ink-secondary">
                هر کلمه درست آسیب بزرگی به خطاهای تکراری وارد می‌کند و هر ضربه اشتباه از توان تمرکز شما کم می‌کند.
              </p>
            )}
          </div>

          <input
            ref={bossInputRef}
            dir={lang === 'fa' ? 'rtl' : 'ltr'}
            type="text"
            value={bossInput}
            disabled={!bossActive}
            onKeyDown={(e) => handleZwnjInputKeyDown(e, lang === 'fa', bossInput, handleBossInput)}
            onChange={(e) => handleBossInput(e.target.value)}
            placeholder={bossActive ? 'کلمه بالا را با دقت بزنید...' : 'ابتدا نبرد را شروع کنید'}
            className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-base font-semibold text-ink focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </div>
      )}

      {/* 4. Persian Poetry & Quotes Studio */}
      {gameMode === 'poetry' && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            {(['همه', 'حافظ', 'سعدی', 'مولانا', 'فردوسی'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPoetFilter(p)}
                className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  poetFilter === p
                    ? 'bg-accent-soft text-accent'
                    : 'bg-surface border border-line text-ink-muted hover:text-ink'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="flex flex-col gap-2 lg:col-span-4">
              {filteredPoems.map((poem) => (
                <button
                  key={poem.id}
                  type="button"
                  onClick={() => {
                    setSelectedPoemId(poem.id);
                    setPoemInput('');
                    setPoemStart(null);
                    setPoemDoneWpm(null);
                  }}
                  className={`cursor-pointer rounded-xl border p-3.5 text-start transition-colors ${
                    activePoem.id === poem.id
                      ? 'border-accent bg-accent-soft'
                      : 'border-line bg-surface hover:border-line-strong'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span className="font-semibold text-ink">{poem.poet}</span>
                    <span>{poem.moodFa}</span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-ink">{poem.titleFa}</p>
                </button>
              ))}
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-surface p-6 lg:col-span-8">
              <div>
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>{activePoem.poet} · {activePoem.titleFa}</span>
                  {poemDoneWpm !== null && (
                    <span className="font-mono-num font-bold text-ok">
                      تکمیل شد · {poemDoneWpm} WPM
                    </span>
                  )}
                </div>

                <div
                  dir="rtl"
                  className="mt-5 rounded-xl bg-surface-muted/40 p-5 text-xl leading-[2.3] text-ink-muted sm:text-2xl"
                >
                  <span className="text-ink font-medium">
                    <BidiText
                      text={activePoem.text.slice(0, countEquivalentPrefix(activePoem.text, poemInput, 'fa'))}
                      lang="fa"
                    />
                  </span>
                  <span>
                    <BidiText
                      text={activePoem.text.slice(countEquivalentPrefix(activePoem.text, poemInput, 'fa'))}
                      lang="fa"
                    />
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <input
                  dir="rtl"
                  type="text"
                  value={poemInput}
                  onKeyDown={(e) => handleZwnjInputKeyDown(e, true, poemInput, handlePoemInput)}
                  onChange={(e) => handlePoemInput(e.target.value)}
                  placeholder="شعر بالا را با آرامش و دقت تایپ کنید..."
                  className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-base text-ink focus:border-accent focus:outline-none"
                />
                {poemDoneWpm !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      setPoemInput('');
                      setPoemStart(null);
                      setPoemDoneWpm(null);
                    }}
                    className="self-start cursor-pointer text-xs font-semibold text-accent hover:underline"
                  >
                    تکرار دوباره این شعر
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Ensures Shift+Space and Ctrl+Shift+2 reliably insert Persian ZWNJ (\u200c) inside <input> fields
function handleZwnjInputKeyDown(
  e: React.KeyboardEvent<HTMLInputElement>,
  allowZwnj: boolean,
  currentValue: string,
  applyValue: (next: string) => void
) {
  if (!allowZwnj) return;
  const isShiftSpace =
    (e.code === 'Space' || e.key === ' ' || e.key === '\u00a0') &&
    (e.shiftKey || e.getModifierState?.('Shift'));
  const isCtrlShift2 = e.ctrlKey && e.shiftKey && e.code === 'Digit2';
  if (!isShiftSpace && !isCtrlShift2) return;

  e.preventDefault();
  const el = e.currentTarget;
  const start = el.selectionStart ?? currentValue.length;
  const end = el.selectionEnd ?? currentValue.length;
  const next = currentValue.slice(0, start) + '\u200c' + currentValue.slice(end);
  applyValue(next);
  window.requestAnimationFrame(() => {
    try {
      el.setSelectionRange(start + 1, start + 1);
    } catch {
      // ignore if input unmounted
    }
  });
}
