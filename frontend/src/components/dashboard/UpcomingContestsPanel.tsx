import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Bell,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Clock,
  RefreshCw,
} from 'lucide-react';
import leetcodeLogo from '../../assets/logos/LeetCode.png';
import codeforcesLogo from '../../assets/logos/Codeforces.png';
import codechefLogo from '../../assets/logos/CodeChef.png';
import {
  getUpcomingContests,
  updateContestRegistration,
} from '../../services/contestsService';
import {
  getCountdownParts,
  type ContestPlatform,
  type UpcomingContest,
} from '../../features/contests/contestsUtils';
import { scheduleContestMorningAndLeadAlerts } from '../../features/contests/alerts/contestAlertScheduler';

const LEAD_PREF_KEY = 'devtrack:contest-reminder-lead-mins';

const PLATFORM_LABELS: Record<ContestPlatform, string> = {
  leetcode: 'LeetCode',
  codeforces: 'Codeforces',
  codechef: 'CodeChef',
  atcoder: 'AtCoder',
};

const PLATFORM_LOGOS: Partial<Record<ContestPlatform, string>> = {
  leetcode: leetcodeLogo,
  codeforces: codeforcesLogo,
  codechef: codechefLogo,
};

const PlatformLogoBadge: React.FC<{ platform: ContestPlatform }> = ({ platform }) => {
  const logoSrc = PLATFORM_LOGOS[platform];
  return (
    <div
      className="w-9 h-9 rounded-xl border border-[rgba(17,19,21,0.09)] dark:border-white/12 bg-white dark:bg-[#1B222A] flex items-center justify-center shrink-0 shadow-2xs p-1.5"
      title={PLATFORM_LABELS[platform] || platform}
    >
      {logoSrc ? (
        <img
          src={logoSrc}
          alt={`${PLATFORM_LABELS[platform] || platform} logo`}
          className="w-full h-full object-contain"
        />
      ) : (
        /* Crisp AtCoder geometric emblem */
        <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#111315] dark:text-[#F3F5F7]" fill="none" aria-label="AtCoder logo">
          <path d="M12 3.5L3.5 19.5h4.2l4.3-8.4 4.3 8.4h4.2L12 3.5z" fill="currentColor" />
          <path d="M9.4 16.2h5.2l-2.6-4.8-2.6 4.8z" className="fill-[#0F766E] dark:fill-[#34D399]" />
        </svg>
      )}
    </div>
  );
};

function nextOccurrence(targetDayUtc: number, hourUtc: number, minuteUtc: number): Date {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hourUtc, minuteUtc, 0, 0));
  const diffDays = (targetDayUtc - d.getUTCDay() + 7) % 7;
  d.setUTCDate(d.getUTCDate() + diffDays);
  if (d.getTime() <= now.getTime()) {
    d.setUTCDate(d.getUTCDate() + 7);
  }
  return d;
}

/**
 * Deterministic recurring weekly contest schedule shown whenever live external
 * platform feeds are unreachable/offline, so users always see upcoming dates & direct links.
 */
function buildRecurringWeeklyContests(): UpcomingContest[] {
  const cfRoundStart = nextOccurrence(2, 14, 35); // Tuesday 20:05 IST (14:35 UTC)
  const lcWeeklyStart = nextOccurrence(0, 2, 30); // Sunday 08:00 IST (02:30 UTC)
  const ccStartersStart = nextOccurrence(3, 14, 30); // Wednesday 20:00 IST (14:30 UTC)
  const acAbcStart = nextOccurrence(6, 12, 0); // Saturday 17:30 IST (12:00 UTC)

  const items: Array<{
    platform: ContestPlatform;
    externalId: string;
    contestName: string;
    start: Date;
    durationSeconds: number;
    url: string;
  }> = [
    {
      platform: 'codeforces',
      externalId: 'codeforces-round-recurring',
      contestName: 'Codeforces Round (Div. 2 / Div. 3)',
      start: cfRoundStart,
      durationSeconds: 7200,
      url: 'https://codeforces.com/contests',
    },
    {
      platform: 'leetcode',
      externalId: 'weekly-contest-recurring',
      contestName: 'LeetCode Weekly Contest',
      start: lcWeeklyStart,
      durationSeconds: 5400,
      url: 'https://leetcode.com/contest/',
    },
    {
      platform: 'codechef',
      externalId: 'codechef-starters-recurring',
      contestName: 'CodeChef Starters (Weekly)',
      start: ccStartersStart,
      durationSeconds: 7200,
      url: 'https://www.codechef.com/contests',
    },
    {
      platform: 'atcoder',
      externalId: 'atcoder-abc-recurring',
      contestName: 'AtCoder Beginner Contest',
      start: acAbcStart,
      durationSeconds: 6000,
      url: 'https://atcoder.jp/contests/',
    },
  ];

  return items
    .map((item) => ({
      platform: item.platform,
      externalId: item.externalId,
      contestName: item.contestName,
      startTime: item.start.toISOString(),
      endTime: new Date(item.start.getTime() + item.durationSeconds * 1000).toISOString(),
      durationSeconds: item.durationSeconds,
      url: item.url,
      phase: 'BEFORE',
      kind: 'scheduled' as const,
      registered: false,
    }))
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
}

function formatContestDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Schedule TBD';
  return date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatCountdownLabel(contest: UpcomingContest): string {
  const parts = getCountdownParts(contest.startTime, contest.endTime);
  if (parts.state === 'live') return 'Live Now';
  if (parts.state === 'ended') return 'Ended';
  if (parts.days > 0) return `In ${parts.days}d ${parts.hours}h`;
  if (parts.hours > 0) return `In ${parts.hours}h ${parts.minutes}m`;
  return `In ${Math.max(1, parts.minutes)}m`;
}

export const UpcomingContestsPanel: React.FC = () => {
  const queryClient = useQueryClient();
  const [leadMinutes, setLeadMinutes] = useState<120 | 60>(() => {
    try {
      const saved = localStorage.getItem(LEAD_PREF_KEY);
      return saved === '60' ? 60 : 120;
    } catch {
      return 120;
    }
  });
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') return 'unsupported';
    return Notification.permission;
  });

  const {
    data: contests = [],
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: ['contests', 'upcoming'],
    queryFn: ({ signal }) => getUpcomingContests(undefined, { signal }),
    staleTime: 6 * 60 * 60 * 1000,
    retry: false,
  });

  const { upcomingList, usingWeeklyFallback } = useMemo(() => {
    const now = Date.now();
    const live = contests
      .filter((c) => new Date(c.endTime).getTime() > now)
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
      .slice(0, 4);

    if (live.length > 0) {
      return { upcomingList: live, usingWeeklyFallback: false };
    }
    return { upcomingList: buildRecurringWeeklyContests(), usingWeeklyFallback: true };
  }, [contests]);

  useEffect(() => {
    if (notifPermission !== 'granted' || upcomingList.length === 0) return;
    for (const contest of upcomingList) {
      scheduleContestMorningAndLeadAlerts(
        {
          id: `${contest.platform}:${contest.externalId}`,
          name: contest.contestName,
          platform: contest.platform,
          startTime: contest.startTime,
          url: contest.url,
        },
        leadMinutes
      );
    }
  }, [notifPermission, upcomingList, leadMinutes]);

  const refreshMutation = useMutation({
    mutationFn: () => getUpcomingContests(undefined, { refresh: true }),
    onSuccess: (fresh) => {
      queryClient.setQueryData(['contests', 'upcoming'], fresh);
    },
  });

  const registrationMutation = useMutation({
    mutationFn: ({
      platform,
      externalId,
      registered,
    }: {
      platform: ContestPlatform;
      externalId: string;
      registered: boolean;
    }) => updateContestRegistration(platform, externalId, registered),
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey: ['contests', 'upcoming'] });
      const prev = queryClient.getQueryData<UpcomingContest[]>(['contests', 'upcoming']);
      queryClient.setQueryData<UpcomingContest[]>(['contests', 'upcoming'], (old = []) =>
        old.map((item) =>
          item.platform === vars.platform && item.externalId === vars.externalId
            ? { ...item, registered: vars.registered }
            : item
        )
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['contests', 'upcoming'], ctx.prev);
      }
    },
  });

  const handleLeadChange = (next: 120 | 60) => {
    setLeadMinutes(next);
    try {
      localStorage.setItem(LEAD_PREF_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleEnableNotifications = async () => {
    if (typeof Notification === 'undefined' || typeof Notification.requestPermission !== 'function') {
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
  };

  return (
    <section
      aria-labelledby="dashboard-contests-heading"
      className="rounded-[24px] bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.08)] dark:border-white/10 p-6 flex flex-col justify-between shadow-[0_18px_42px_-28px_rgba(17,19,21,0.22)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_18px_42px_-24px_rgba(0,0,0,0.6)]"
    >
      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[rgba(17,19,21,0.07)] dark:border-white/10">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-[#0F766E] dark:text-[#34D399] whitespace-nowrap">
            <CalendarDays className="w-3.5 h-3.5 shrink-0" />
            <span>
              DSA Contests · {usingWeeklyFallback ? 'Weekly Schedule' : 'Sunday Sync'}
            </span>
          </span>
          <h2
            id="dashboard-contests-heading"
            className="mt-1 text-[16.5px] font-semibold tracking-tight text-[#111315] dark:text-[#F3F5F7] whitespace-nowrap"
          >
            Contest Schedule
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-nowrap">
          <div
            role="group"
            aria-label="Pre-contest reminder timing"
            className="inline-flex items-center rounded-full border border-[rgba(17,19,21,0.1)] dark:border-white/12 bg-[#F6F5F1] dark:bg-[#1B222A] p-0.5 text-[11px] font-semibold"
          >
            <button
              type="button"
              onClick={() => handleLeadChange(120)}
              aria-pressed={leadMinutes === 120}
              className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                leadMinutes === 120
                  ? 'bg-white dark:bg-[#10B981] text-[#0F766E] dark:text-[#052E16] shadow-2xs'
                  : 'text-[#5A5E66] dark:text-[#A6B0BD] hover:text-[#111315] dark:hover:text-[#F3F5F7]'
              }`}
            >
              2h before
            </button>
            <button
              type="button"
              onClick={() => handleLeadChange(60)}
              aria-pressed={leadMinutes === 60}
              className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                leadMinutes === 60
                  ? 'bg-white dark:bg-[#10B981] text-[#0F766E] dark:text-[#052E16] shadow-2xs'
                  : 'text-[#5A5E66] dark:text-[#A6B0BD] hover:text-[#111315] dark:hover:text-[#F3F5F7]'
              }`}
            >
              1h before
            </button>
          </div>

          {notifPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={handleEnableNotifications}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                notifPermission === 'granted'
                  ? 'border-[#0F766E]/25 bg-[#ECFDF5] text-[#0F766E] dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'border-[rgba(17,19,21,0.12)] dark:border-white/12 bg-white dark:bg-[#1B222A] text-[#111315] dark:text-[#F3F5F7] hover:border-[#0F766E]/40 dark:hover:border-[#34D399]/40'
              }`}
            >
              {notifPermission === 'granted' ? (
                <BellRing className="w-3 h-3" />
              ) : (
                <Bell className="w-3 h-3" />
              )}
              <span>{notifPermission === 'granted' ? 'Alerts On' : 'Alerts'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => refreshMutation.mutate()}
            disabled={refreshMutation.isPending || isFetching}
            aria-label="Refresh upcoming contests"
            className="inline-flex items-center justify-center rounded-full border border-[rgba(17,19,21,0.12)] dark:border-white/12 bg-white dark:bg-[#1B222A] w-7 h-7 text-[#5A5E66] dark:text-[#D5DCE4] hover:text-[#0F766E] dark:hover:text-[#34D399] hover:border-[#0F766E]/40 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshMutation.isPending || isFetching ? 'animate-spin' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Crisp Hairline Contest Rows */}
      <div className="divide-y divide-[rgba(17,19,21,0.06)] dark:divide-white/10">
        {isLoading ? (
          <div className="py-4 space-y-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-14 rounded-xl bg-[#F6F5F1] dark:bg-[#1B222A] animate-pulse"
              />
            ))}
          </div>
        ) : (
          upcomingList.map((contest) => {
            const isRegistered = Boolean(contest.registered);
            const countdown = formatCountdownLabel(contest);
            return (
              <div
                key={`${contest.platform}-${contest.externalId}`}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <PlatformLogoBadge platform={contest.platform} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[13.5px] font-semibold text-[#111315] dark:text-[#F3F5F7] truncate">
                        {contest.contestName}
                      </h3>
                      <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-semibold text-[#0F766E] dark:text-[#34D399]">
                        <Clock className="w-3 h-3" />
                        <span>{countdown}</span>
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#5A5E66] dark:text-[#A6B0BD] mt-0.5 truncate">
                      {PLATFORM_LABELS[contest.platform] || contest.platform} ·{' '}
                      {formatContestDateTime(contest.startTime)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() =>
                      registrationMutation.mutate({
                        platform: contest.platform,
                        externalId: contest.externalId,
                        registered: !isRegistered,
                      })
                    }
                    aria-label={`Registration status for ${contest.contestName}: ${
                      isRegistered ? 'Yes' : 'Not registered'
                    }. Click to toggle.`}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      isRegistered
                        ? 'border-[#0F766E]/30 bg-[#ECFDF5] text-[#0F766E] dark:border-emerald-400/40 dark:bg-emerald-500/16 dark:text-emerald-300'
                        : 'border-[rgba(17,19,21,0.1)] bg-[#F6F5F1] text-[#5A5E66] hover:border-[#0F766E]/35 dark:border-white/12 dark:bg-[#1B222A] dark:text-[#D5DCE4] dark:hover:border-[#34D399]/40'
                    }`}
                  >
                    {isRegistered && <CheckCircle2 className="w-3 h-3" />}
                    <span>{isRegistered ? 'Registered: Yes' : 'Not registered'}</span>
                  </button>

                  <a
                    href={contest.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-[#111315] dark:bg-[#10B981] text-white dark:text-[#052E16] px-3 py-1 text-[11px] font-semibold hover:opacity-90 transition-opacity"
                  >
                    <span>Open Contest</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Metadata Strip */}
      <div className="pt-3.5 mt-1 border-t border-[rgba(17,19,21,0.07)] dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A5E66] dark:text-[#A6B0BD]">
        <span>
          Reminders: <strong className="text-[#111315] dark:text-[#F3F5F7]">Morning (8:00 AM)</strong> +{' '}
          <strong className="text-[#111315] dark:text-[#F3F5F7]">
            {leadMinutes === 120 ? '2 hours' : '1 hour'} before start
          </strong>
        </span>
        <Link
          to="/contests"
          className="inline-flex items-center gap-1 font-semibold text-[#0F766E] dark:text-[#34D399] hover:opacity-80"
        >
          <span>Full Calendar</span>
          <ArrowUpRight className="w-3 h-3" />
        </Link>
      </div>
    </section>
  );
};
