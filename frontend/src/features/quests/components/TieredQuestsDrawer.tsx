import { useEffect, useMemo, useRef, useState } from 'react';
import { Drawer } from '../../../components/ui/Drawer';
import { useClaimQuest } from '../hooks/useClaimQuest';
import { useQuests } from '../hooks/useQuests';
import { QuestItemCard } from './QuestItemCard';

type Cadence = 'daily' | 'weekly';

// The last confetti particle starts at 180ms and runs for 700ms, so celebration must outlive 880ms.
const CELEBRATION_MS = 900;

// axiosClient rejects with a normalised ApiError object, not an Error instance.
function claimFailureMessage(error: unknown) {
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === 'string' && message.trim() ? message : 'Could not claim that quest. Please try again.';
}

function formatRemaining(expiresAt: string, serverOffset: number, now: number) {
  const seconds = Math.max(0, Math.floor((Date.parse(expiresAt) - (now + serverOffset)) / 1000));
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  const remainingSeconds = seconds % 60;
  return days > 0 ? `${days}d ${hours}h ${minutes}m` : `${hours}h ${minutes}m ${remainingSeconds}s`;
}

export function TieredQuestsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, isLoading, isError } = useQuests();
  const claimQuest = useClaimQuest();
  const [cadence, setCadence] = useState<Cadence>('daily');
  const [now, setNow] = useState(() => Date.now());
  const [celebratingId, setCelebratingId] = useState<string | null>(null);
  const [claimedIds, setClaimedIds] = useState<Set<string>>(() => new Set());
  const celebrationTimer = useRef<number | null>(null);
  const resetClaim = claimQuest.reset;
  const resetClaimRef = useRef(resetClaim);
  resetClaimRef.current = resetClaim;
  const serverTime = data?.serverTime;
  const serverOffset = useMemo(() => serverTime ? Date.parse(serverTime) - Date.now() : 0, [serverTime]);
  const quests = useMemo(() => data?.quests.filter((quest) => quest.cadence === cadence) ?? [], [data?.quests, cadence]);
  const resetAt = quests[0]?.expiresAt;
  const failedClaim = claimQuest.isError && claimQuest.variables
    ? { title: data?.quests.find((quest) => quest.questId === claimQuest.variables)?.title, message: claimFailureMessage(claimQuest.error) }
    : null;

  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [open]);

  useEffect(() => () => {
    if (celebrationTimer.current !== null) window.clearTimeout(celebrationTimer.current);
  }, []);

  // The drawer body unmounts on close while this component stays mounted, so a finished claim
  // error or an in-flight celebration has to be dropped when `open` flips rather than on unmount.
  useEffect(() => {
    if (open) return;
    if (celebrationTimer.current !== null) {
      window.clearTimeout(celebrationTimer.current);
      celebrationTimer.current = null;
    }
    setCelebratingId(null);
    resetClaimRef.current();
  }, [open]);

  // Clear optimistic claim markers whenever a fresh server snapshot arrives.
  useEffect(() => {
    setClaimedIds(new Set());
  }, [data]);

  const handleClaim = (questId: string) => {
    claimQuest.mutate(questId, {
      onSuccess: () => {
        if (celebrationTimer.current !== null) window.clearTimeout(celebrationTimer.current);
        setClaimedIds((current) => new Set(current).add(questId));
        setCelebratingId(questId);
        celebrationTimer.current = window.setTimeout(() => {
          celebrationTimer.current = null;
          setCelebratingId(null);
        }, CELEBRATION_MS);
      },
    });
  };

  return (
    <Drawer open={open} onClose={onClose} title="Tiered Quests" className="bg-slate-50 dark:bg-[#0D0D11] text-slate-900 dark:text-slate-100">
      <div className="p-5">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-dt-primary">League rewards</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{data?.leagueTrophies ?? 0} league trophies</p>
          </div>
          {resetAt && <p className="text-right text-xs font-semibold text-slate-500 dark:text-slate-400">Resets in<br /><span className="text-slate-800 dark:text-slate-100">{formatRemaining(resetAt, serverOffset, now)}</span></p>}
        </div>
        <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-200/70 dark:bg-white/[0.06] border border-transparent dark:border-white/10 p-1" role="tablist" aria-label="Quest cadence">
          {(['daily', 'weekly'] as const).map((item) => (
            <button key={item} type="button" role="tab" aria-selected={cadence === item} onClick={() => setCadence(item)} className={`rounded-lg px-3 py-2 text-xs font-bold transition ${cadence === item ? 'bg-white dark:bg-[#1C1C24] text-dt-primary dark:text-violet-300 shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}>
              {item === 'daily' ? 'Daily Quests' : 'Weekly Quests'}
            </button>
          ))}
        </div>
        {failedClaim && (
          <div role="alert" className="mb-5 rounded-xl border border-red-200 dark:border-rose-500/30 bg-red-50 dark:bg-rose-500/15 p-3">
            <p className="text-xs font-semibold text-red-800 dark:text-rose-200">{failedClaim.title ? `${failedClaim.title}: ` : ''}{failedClaim.message}</p>
            <button type="button" onClick={() => claimQuest.reset()} className="mt-1 text-xs font-bold text-red-700 dark:text-rose-300 underline">Dismiss</button>
          </div>
        )}
        {isLoading && <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">Loading quests…</p>}
        {isError && <p className="py-8 text-center text-sm text-red-500 dark:text-rose-400">Unable to load quests. Please try again.</p>}
        {!isLoading && !isError && quests.length === 0 && <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">No quests available.</p>}
        <div className="space-y-3">
          {quests.map((quest) => {
            const displayQuest = claimedIds.has(quest.questId) ? { ...quest, claimed: true } : quest;
            return <QuestItemCard key={quest.questId} quest={displayQuest} onClaim={handleClaim} isClaiming={claimQuest.isPending && claimQuest.variables === quest.questId} celebrating={celebratingId === quest.questId} />;
          })}
        </div>
      </div>
      <style>{'@keyframes quest-confetti { 0% { transform: translateY(0) rotate(0); opacity: 1; } 100% { transform: translateY(150px) rotate(180deg); opacity: 0; } }'}</style>
    </Drawer>
  );
}
