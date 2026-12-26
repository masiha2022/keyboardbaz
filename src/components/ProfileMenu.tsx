import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  ChevronDown,
  Check,
  Plus,
  Pencil,
  Trash2,
  X,
  Download,
  Trophy,
  UserRound,
} from 'lucide-react';
import type { PersistedData, UserProfileMeta } from '../types';
import { exportProgressJson, loadPersistedData } from '../lib/storage';
import { getProfileAvatarColor } from '../lib/advancedMetrics';

interface ProfileMenuProps {
  profiles: UserProfileMeta[];
  activeProfileId: string;
  activeData: PersistedData;
  onSwitchProfile: (id: string) => void;
  onCreateProfile: (name: string) => void;
  onRenameProfile: (id: string, name: string) => void;
  onDeleteProfile: (id: string) => void;
  onStartGuestMode?: () => void;
}

export const ProfileMenu: React.FC<ProfileMenuProps> = ({
  profiles,
  activeProfileId,
  activeData,
  onSwitchProfile,
  onCreateProfile,
  onRenameProfile,
  onDeleteProfile,
  onStartGuestMode,
}) => {
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];
  const activeColor = getProfileAvatarColor(activeProfile?.id ?? 'default', activeProfile?.color);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEditingId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setEditingId(null);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const profileStats = useMemo(() => {
    const map: Record<string, { sessionsCount: number; bestWpm: number; avgAcc: number }> = {};
    if (!open) return map;
    for (const p of profiles) {
      const pData = p.id === activeProfileId ? activeData : loadPersistedData(p.id);
      const bestWpm = pData.sessions.reduce((m, s) => Math.max(m, s.wpm), 0);
      const avgAcc =
        pData.sessions.length > 0
          ? Math.round(
              pData.sessions.slice(0, 10).reduce((s, r) => s + r.accuracy, 0) /
                Math.min(10, pData.sessions.length)
            )
          : 0;
      map[p.id] = {
        sessionsCount: pData.sessions.length,
        bestWpm,
        avgAcc,
      };
    }
    return map;
  }, [open, profiles, activeProfileId, activeData]);

  const rankedProfiles = useMemo(() => {
    return [...profiles]
      .map((p) => ({
        profile: p,
        stats: profileStats[p.id] ?? { sessionsCount: 0, bestWpm: 0, avgAcc: 0 },
      }))
      .sort((a, b) => b.stats.bestWpm - a.stats.bestWpm || b.stats.avgAcc - a.stats.avgAcc);
  }, [profiles, profileStats]);

  const handleCreate = () => {
    const clean = newName.trim();
    if (!clean) return;
    onCreateProfile(clean);
    setNewName('');
    setOpen(false);
  };

  const commitRename = () => {
    const clean = editingName.trim();
    if (editingId && clean) {
      onRenameProfile(editingId, clean);
    }
    setEditingId(null);
    setEditingName('');
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setEditingId(null);
        }}
        className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-line-strong hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        title="انتخاب یا ساخت پروفایل کاربر (کارنامه مستقل)"
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: activeColor }}
          aria-hidden="true"
        />
        <User className="h-3.5 w-3.5 text-ink-muted" />
        <span className="max-w-[100px] truncate">{activeProfile?.name ?? 'کاربر'}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="پروفایل‌های کاربری"
          className="absolute left-0 z-40 mt-2 w-80 rounded-2xl border border-line bg-surface p-3 shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-bold text-ink">
              {showLeaderboard ? 'رتبه‌بندی محلی کاربران' : 'پروفایل کاربر'}
            </span>
            {profiles.length >= 2 && (
              <button
                type="button"
                onClick={() => setShowLeaderboard((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-accent hover:underline"
              >
                <Trophy className="h-3 w-3" />
                <span>{showLeaderboard ? 'فهرست' : 'رقابت'}</span>
              </button>
            )}
          </div>

          {showLeaderboard ? (
            <div className="flex max-h-60 flex-col gap-1.5 overflow-y-auto">
              {rankedProfiles.map((row, i) => (
                <div
                  key={row.profile.id}
                  className="flex items-center justify-between rounded-xl border border-line/60 bg-surface-muted/35 px-3 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="font-mono-num w-4 font-bold text-ink-muted">{i + 1}</span>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: getProfileAvatarColor(row.profile.id, row.profile.color),
                      }}
                    />
                    <span className="truncate font-semibold text-ink">{row.profile.name}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 font-mono-num">
                    <span className="font-bold text-accent">{row.stats.bestWpm}</span>
                    <span className="text-[10px] text-ink-muted">WPM</span>
                    {row.stats.avgAcc > 0 && (
                      <span className="text-[10px] text-ok">{row.stats.avgAcc}%</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex max-h-60 flex-col gap-1 overflow-y-auto">
              {profiles.map((p) => {
                const isActive = p.id === activeProfileId;
                const stats = profileStats[p.id];
                const isEditing = editingId === p.id;
                const dotColor = getProfileAvatarColor(p.id, p.color);

                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors ${
                      isActive
                        ? 'border-accent/50 bg-accent-soft'
                        : 'border-transparent hover:bg-surface-muted/70'
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex flex-1 items-center gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename();
                            if (e.key === 'Escape') {
                              e.stopPropagation();
                              setEditingId(null);
                            }
                          }}
                          className="min-w-0 flex-1 rounded-lg border border-accent bg-surface px-2 py-1 text-xs text-ink focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={commitRename}
                          className="cursor-pointer rounded p-1 text-ok hover:bg-surface"
                          aria-label="ذخیره نام"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="cursor-pointer rounded p-1 text-ink-muted hover:text-ink"
                          aria-label="لغو"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (!isActive) onSwitchProfile(p.id);
                            setOpen(false);
                          }}
                          className="flex min-w-0 flex-1 cursor-pointer flex-col items-start text-start"
                        >
                          <span className="flex w-full items-center gap-1.5 text-xs font-semibold text-ink">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: dotColor }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{p.name}</span>
                            {isActive && <Check className="h-3.5 w-3.5 shrink-0 text-accent" />}
                          </span>
                          {stats && (
                            <span className="font-mono-num mr-3.5 text-[11px] text-ink-muted">
                              {stats.sessionsCount} دور · بهترین {stats.bestWpm} WPM
                            </span>
                          )}
                        </button>

                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const pData = p.id === activeProfileId ? activeData : loadPersistedData(p.id);
                              exportProgressJson(pData);
                            }}
                            className="cursor-pointer rounded p-1 text-ink-muted hover:bg-surface hover:text-accent"
                            title="خروجی مستقل کارنامه این کاربر"
                            aria-label="خروجی کارنامه"
                          >
                            <Download className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingId(p.id);
                              setEditingName(p.name);
                            }}
                            className="cursor-pointer rounded p-1 text-ink-muted hover:bg-surface hover:text-ink"
                            title="ویرایش نام"
                            aria-label="ویرایش نام پروفایل"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          {p.id !== 'default' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteProfile(p.id);
                              }}
                              className="cursor-pointer rounded p-1 text-ink-muted hover:bg-surface hover:text-err"
                              title="حذف پروفایل"
                              aria-label="حذف پروفایل"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCreate();
            }}
            className="mt-2.5 flex items-center gap-1.5 border-t border-line pt-2.5"
          >
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="نام کاربر جدید…"
              className="min-w-0 flex-1 rounded-lg border border-line bg-surface-muted/40 px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={!newName.trim()}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>افزودن</span>
            </button>
          </form>

          {onStartGuestMode && (
            <button
              type="button"
              onClick={() => {
                onStartGuestMode();
                setOpen(false);
              }}
              className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-line/70 py-1.5 text-[11px] font-medium text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink"
            >
              <UserRound className="h-3.5 w-3.5" />
              <span>تست سریع مهمان (بدون ثبت در کارنامه اصلی)</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
