import React, { useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import { useQuery } from "@tanstack/react-query";
import { Link, useInRouterContext } from "react-router-dom";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  HelpCircle,
  Printer,
  RefreshCw,
} from "lucide-react";
import axiosClient from "../../../utils/axiosClient";
import { shouldRetryQuery } from "../../../lib/queryClient";
import { useFeatureFlags } from "../../flags/hooks/useFeatureFlags";
import { INTERVIEW_STUDIO_FLAG, INTERVIEW_STUDIO_PATH } from "../../interview/interview";
import { ReadinessSpiderChart } from "./ReadinessSpiderChart";
import {
  PRACTICE_GOAL_LABELS,
  PRACTICE_GOALS,
  radarReportText,
  type AxisKey,
  type PlacementRadarReport,
} from "../placementRadar";

function formatPlatformName(platform: string): string {
  const lower = platform.trim().toLowerCase();
  if (lower === "leetcode") return "LeetCode";
  if (lower === "codeforces") return "Codeforces";
  if (lower === "codechef") return "CodeChef";
  if (lower === "atcoder") return "AtCoder";
  return platform.charAt(0).toUpperCase() + platform.slice(1);
}

function parseDsaEvidenceChip(raw: string): { slug: string; score: number } | null {
  const match = /^([^:]+):\s*(\d+)\s*\/\s*100$/i.exec(raw.trim());
  if (!match) return null;
  const slug = match[1]!
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return {
    slug,
    score: Number(match[2]),
  };
}

export function PlacementRadarPanel() {
  const { userId, isSignedIn, isLoaded } = useAuth();
  const inRouter = useInRouterContext();
  const { isEnabled } = useFeatureFlags();
  const [tier, setTier] = useState<keyof typeof PRACTICE_GOALS>("intermediate");
  const [selectedAxisKey, setSelectedAxisKey] = useState<string | null>(null);
  const [expandedAxes, setExpandedAxes] = useState<Record<string, boolean>>({});
  const [caveatOpen, setCaveatOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["placementRadar", userId],
    enabled: isLoaded && isSignedIn,
    queryFn: async ({ signal }) => {
      const response = await axiosClient.get<{
        success: boolean;
        data: PlacementRadarReport;
      }>("/readiness/placement-radar", { signal });
      if (!response.data.success) throw new Error("Radar unavailable");
      return response.data.data;
    },
    staleTime: 60000,
    refetchOnWindowFocus: false,
    retry: (failureCount, error) => shouldRetryQuery(failureCount, error, 1),
  });

  const [exportError, setExportError] = useState("");

  function download() {
    if (!data) return;
    let url: string | undefined;
    try {
      url = URL.createObjectURL(
        new Blob([radarReportText(data, PRACTICE_GOALS[tier])], {
          type: "text/plain;charset=utf-8",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "placement-practice-report.txt";
      link.click();
      setExportError("");
    } catch {
      setExportError("Report could not be downloaded. Try printing instead.");
    } finally {
      if (url) window.setTimeout(() => URL.revokeObjectURL(url!), 1000);
    }
  }

  const handleSelectAxis = (nextKey: string | null) => {
    setSelectedAxisKey(nextKey);
    if (nextKey) {
      setExpandedAxes((prev) => ({ ...prev, [nextKey]: true }));
    }
  };

  const renderNavLink = (
    to: string,
    className: string,
    children: React.ReactNode,
    title?: string,
  ) =>
    inRouter ? (
      <Link to={to} className={className} title={title}>
        {children}
      </Link>
    ) : (
      <a href={to} className={className} title={title}>
        {children}
      </a>
    );

  const renderAxisAction = (axisKey: AxisKey) => {
    if (axisKey === "architecture") {
      return renderNavLink(
        "/readiness/concepts/system-design",
        "inline-flex items-center gap-1 text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:underline mt-2",
        <>
          Start System Design <ArrowRight size={12} aria-hidden="true" />
        </>,
      );
    }
    if (axisKey === "coreCs") {
      return renderNavLink(
        "/readiness/concepts",
        "inline-flex items-center gap-1 text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:underline mt-2",
        <>
          Start Core CS <ArrowRight size={12} aria-hidden="true" />
        </>,
      );
    }
    if (axisKey === "behavioral" && isEnabled(INTERVIEW_STUDIO_FLAG)) {
      return renderNavLink(
        INTERVIEW_STUDIO_PATH,
        "inline-flex items-center gap-1 text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:underline mt-2",
        <>
          Practice Interview <ArrowRight size={12} aria-hidden="true" />
        </>,
      );
    }
    return null;
  };

  const goalTarget = PRACTICE_GOALS[tier];
  const contestLabel = data?.signals.contestPlatforms?.length
    ? data.signals.contestPlatforms
        .map((c) => `${formatPlatformName(c.platform)}: ${c.rating}`)
        .join(", ")
    : data?.signals.contestRatings.join(", ") || "Unknown";

  return (
    <section
      aria-labelledby="placement-title"
      className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#121216] p-6 text-slate-800 dark:text-slate-100 shadow-xs overflow-hidden"
    >
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 pb-4 border-b border-slate-100 dark:border-white/10">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-100 dark:border-indigo-500/25 flex items-center justify-center shrink-0">
            <Compass size={17} className="text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
          </div>
          <div className="min-w-0 relative">
            <div className="flex items-center gap-1.5">
              <h2 id="placement-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Placement practice radar
              </h2>
              {data && (
                <button
                  type="button"
                  onClick={() => setCaveatOpen((prev) => !prev)}
                  aria-expanded={caveatOpen}
                  aria-label="About practice radar methodology"
                  className="inline-flex items-center justify-center rounded-full p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <HelpCircle size={15} aria-hidden="true" />
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Five evidence axes, practice diagnostics, and direct study actions.
            </p>

            {data && caveatOpen && (
              <div
                role="note"
                data-testid="radar-caveat-popover"
                className="mt-2 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/90 dark:bg-[#191924] px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-200 shadow-sm max-w-xl"
              >
                <p className="font-medium text-slate-800 dark:text-slate-100">{data.caveat}</p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                  Illustrative goals only. No company tier or hiring percentile is inferred.
                </p>
              </div>
            )}
          </div>
        </div>

        {data && (
          <div className="flex flex-wrap items-center gap-2.5 max-w-full">
            {/* Segmented Pill Goal Switcher */}
            <div
              role="group"
              aria-label="Practice goal tier"
              className="inline-flex flex-wrap items-center rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.06] p-1 gap-0.5"
            >
              {(Object.keys(PRACTICE_GOALS) as Array<keyof typeof PRACTICE_GOALS>).map((key) => {
                const active = tier === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTier(key)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      active
                        ? "bg-white dark:bg-[#1E1E28] text-indigo-700 dark:text-indigo-300 shadow-2xs border border-indigo-200/80 dark:border-indigo-500/30"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-transparent"
                    }`}
                  >
                    {PRACTICE_GOAL_LABELS[key]} · {PRACTICE_GOALS[key]}
                  </button>
                );
              })}
            </div>

            <span className="inline-flex items-center rounded-lg border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/15 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-200 tabular-nums whitespace-nowrap">
              {data.coverage}/5 axes
            </span>
          </div>
        )}
      </div>

      {isLoading && (
        <p role="status" className="py-8 text-sm text-slate-500 dark:text-slate-400 font-medium">
          Loading practice evidence…
        </p>
      )}
      {isError && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 px-4 py-3 text-sm text-rose-800 dark:text-rose-200"
        >
          <span>Practice evidence could not be loaded.</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-500/30 bg-white dark:bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-500/25 cursor-pointer"
          >
            <RefreshCw size={13} aria-hidden="true" />
            Retry radar
          </button>
        </div>
      )}

      {data && (
        <div className="mt-5 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 min-w-0 rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/40 dark:bg-[#0D0D12] p-4">
              <ReadinessSpiderChart
                targetLabel={`${PRACTICE_GOAL_LABELS[tier]} goal (${goalTarget})`}
                selectedAxisKey={selectedAxisKey}
                onSelectAxis={handleSelectAxis}
                dimensions={data.axes.map((a) => ({
                  key: a.key,
                  label: a.label,
                  score: a.score ?? 0,
                  unavailable: a.score === null,
                  target: goalTarget,
                  gap: a.gap,
                }))}
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center mt-2">
                Click any vertex or axis label to focus its diagnosis.
              </p>
            </div>

            <div className="lg:col-span-7 min-w-0 overflow-x-auto rounded-xl border border-slate-200/80 dark:border-white/10">
              <table className="w-full text-sm text-left border-collapse">
                <caption className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300 bg-slate-50/80 dark:bg-white/[0.04] border-b border-slate-200/80 dark:border-white/10">
                  Evidence and diagnosis (last seven days)
                </caption>
                <thead className="bg-slate-50/50 dark:bg-white/[0.03] text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-300 border-b border-slate-200/80 dark:border-white/10">
                  <tr>
                    <th scope="col" className="px-3 py-2.5">Axis</th>
                    <th scope="col" className="px-3 py-2.5 whitespace-nowrap">Score &amp; Delta</th>
                    <th scope="col" className="px-3 py-2.5">Diagnosis &amp; Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                  {data.axes.map((a) => {
                    const isSelected = selectedAxisKey === a.key;
                    const isExpanded = Boolean(expandedAxes[a.key]) || isSelected;
                    const visibleEvidence = isExpanded ? a.evidence : a.evidence.slice(0, 4);
                    const hasMore = a.evidence.length > 4;
                    const delta = a.score !== null ? a.score - goalTarget : null;
                    const isDsaAxis = a.key === "structures" || a.key === "algorithms";

                    return (
                      <tr
                        key={a.key}
                        data-testid={`radar-axis-row-${a.key}`}
                        onClick={() => handleSelectAxis(isSelected ? null : a.key)}
                        className={`transition-colors align-top cursor-pointer ${
                          isSelected ? "bg-indigo-50/75 dark:bg-indigo-500/15" : "hover:bg-slate-50/60 dark:hover:bg-white/[0.03]"
                        }`}
                      >
                        <th scope="row" className="px-3 py-3 font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                          {a.label}
                        </th>
                        <td className="px-3 py-3 whitespace-nowrap">
                          {a.score === null ? (
                            <span className="inline-flex items-center rounded-md border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/[0.06] px-2 py-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                              Unknown
                            </span>
                          ) : (
                            <div className="flex flex-col items-start gap-1">
                              <span
                                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-bold tabular-nums ${
                                  a.score >= goalTarget
                                    ? "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                    : a.score >= 45
                                      ? "border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                                      : "border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                }`}
                              >
                                {a.score}/100
                              </span>
                              {delta !== null && (
                                <span
                                  data-testid={`radar-delta-${a.key}`}
                                  className={`text-[11px] font-bold tabular-nums ${
                                    delta >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"
                                  }`}
                                >
                                  {delta >= 0 ? `+${delta} vs goal` : `${delta} to goal`}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 text-slate-700 dark:text-slate-300">
                          <p className="text-xs font-medium text-slate-700 dark:text-slate-300 leading-relaxed">{a.gap}</p>

                          {a.evidence.length > 0 && (
                            <div
                              className="mt-2 flex flex-wrap items-center gap-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {visibleEvidence.map((eText) => {
                                const parsed = isDsaAxis ? parseDsaEvidenceChip(eText) : null;
                                if (parsed) {
                                  const chipClass =
                                    parsed.score < 40
                                      ? "border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:border-amber-300 dark:hover:border-amber-400/50"
                                      : parsed.score >= 70
                                        ? "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 hover:border-emerald-300 dark:hover:border-emerald-400/50"
                                        : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-white/20";
                                  return (
                                    <React.Fragment key={eText}>
                                      {renderNavLink(
                                        `/readiness/dsa?topic=${encodeURIComponent(parsed.slug)}`,
                                        `inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tabular-nums transition-colors ${chipClass}`,
                                        eText,
                                      )}
                                    </React.Fragment>
                                  );
                                }
                                return (
                                  <span
                                    key={eText}
                                    className="inline-flex items-center rounded-md border border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 tabular-nums"
                                  >
                                    {eText}
                                  </span>
                                );
                              })}

                              {hasMore && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedAxes((prev) => ({
                                      ...prev,
                                      [a.key]: !prev[a.key],
                                    }))
                                  }
                                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition-colors cursor-pointer"
                                >
                                  {isExpanded ? (
                                    <>
                                      Show less <ChevronUp size={12} aria-hidden="true" />
                                    </>
                                  ) : (
                                    <>
                                      View all {a.evidence.length} topics <ChevronDown size={12} aria-hidden="true" />
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          )}

                          <div onClick={(e) => e.stopPropagation()}>{renderAxisAction(a.key)}</div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Signals Summary Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.04] px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Contest ratings (platform scales differ)
              </p>
              <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100 tabular-nums">{contestLabel}</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.04] px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Review retention
              </p>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                  {data.signals.retentionPercent === null
                    ? "Unknown"
                    : `${data.signals.retentionPercent}%`}{" "}
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    ({data.signals.reviews7d} reviews)
                  </span>
                </p>
                {(data.signals.retentionPercent === null || data.signals.reviews7d === 0) &&
                  renderNavLink(
                    "/dsa/revision",
                    "text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:underline whitespace-nowrap",
                    "Start reviews →",
                    "Review due cards to compute retention",
                  )}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.04] px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                7-day solve consistency
              </p>
              <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                {data.signals.consistencyPercent === null
                  ? "Unknown"
                  : `${data.signals.consistencyPercent}%`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-white/10">
            <p className="text-xs text-slate-400 tabular-nums">
              Generated {new Date(data.generatedAt).toLocaleString()} · {data.version}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={download}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.06] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs hover:bg-slate-50 dark:hover:bg-white/10 hover:border-slate-300 dark:hover:border-white/20 transition-colors cursor-pointer"
              >
                <Download size={14} aria-hidden="true" />
                Export text report
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.06] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs hover:bg-slate-50 dark:hover:bg-white/10 hover:border-slate-300 dark:hover:border-white/20 transition-colors cursor-pointer"
              >
                <Printer size={14} aria-hidden="true" />
                Print / Save PDF
              </button>
            </div>
          </div>
          {exportError && (
            <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {exportError}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
