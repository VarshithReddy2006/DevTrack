import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Award, CheckCircle2, ExternalLink, Sparkles } from 'lucide-react';
import { Link, useInRouterContext } from 'react-router-dom';
import { cp31Api } from '../cp31Api';
import { CP31_PARTNER, CP31_RANK_BANDS, getPublicCp31AffiliateUrl } from '../cp31Partner';

export interface Cp31PartnerCardProps {
  onOpenCp31?: () => void;
  variant?: 'featured' | 'compact';
}

export function Cp31PartnerCard({ onOpenCp31, variant = 'featured' }: Cp31PartnerCardProps) {
  const inRouter = useInRouterContext();
  const cp31Query = useQuery({
    queryKey: ['cp31Sheet'],
    queryFn: () => cp31Api.getSheet(),
    staleTime: 30_000,
    retry: false,
  });

  const sheet =
    cp31Query.data &&
    Array.isArray(cp31Query.data.groups) &&
    cp31Query.data.syncState
      ? cp31Query.data
      : null;

  const affiliateUrl = sheet?.tlePrimeAffiliate?.url ?? getPublicCp31AffiliateUrl();
  const affiliateLabel =
    sheet?.tlePrimeAffiliate?.label ?? 'Explore TLE Eliminators & TLE Prime';
  const affiliateDisclosure =
    sheet?.tlePrimeAffiliate?.disclosure ?? CP31_PARTNER.defaultDisclosure;
  const affiliationStatement =
    sheet?.attribution.affiliationStatement ?? CP31_PARTNER.affiliationStatement;

  const progressText = sheet
    ? sheet.syncState.progressAvailable && sheet.totalSolved !== null
      ? `${sheet.totalSolved} / ${sheet.totalProblems} solved`
      : sheet.syncState.status === 'unlinked'
        ? 'Link Codeforces handle to track'
        : 'Sync Codeforces to track'
    : '12 Rating Tiers (800–1900)';

  const openButtonClass =
    'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0D625B] cursor-pointer';

  return (
    <section
      aria-label="CP-31 Affiliate Partner Experience"
      className="relative overflow-hidden rounded-3xl border border-[#0F766E]/25 bg-gradient-to-br from-[#ECFDF5]/90 via-white to-[#FAF9F6] p-5 shadow-[0_14px_36px_-24px_rgba(15,118,110,0.35)] dark:border-emerald-500/25 dark:from-[#0D2926]/80 dark:via-[#14191F] dark:to-[#11161C] sm:p-6"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F766E]/30 bg-white/90 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#0F766E] dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Award size={12} aria-hidden="true" />
              {CP31_PARTNER.affiliationBadge}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-300/80 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
              <Sparkles size={11} aria-hidden="true" />
              {progressText}
            </span>
          </div>

          <h3 className="text-lg font-bold tracking-tight text-[#111315] dark:text-white sm:text-xl">
            CP-31 Practice Sheet × {CP31_PARTNER.organization}
          </h3>

          <p className="text-xs leading-relaxed text-[#4B515B] dark:text-[#B4BECB] sm:text-[13px]">
            {affiliationStatement} Practice 372 Codeforces problems from 800 to 1900 without topic
            spoilers, synced automatically every 24 hours with full history backfill.
          </p>

          {variant === 'featured' && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {CP31_RANK_BANDS.map((band) => {
                const bandGroups = sheet
                  ? sheet.groups.filter((g) => (band.ratings as readonly number[]).includes(g.rating))
                  : [];
                const bandSolved =
                  sheet?.syncState.progressAvailable && bandGroups.length
                    ? bandGroups.reduce((sum, g) => sum + (g.solvedCount ?? 0), 0)
                    : null;
                const bandTotal = band.ratings.length * 31;

                return (
                  <span
                    key={band.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(17,19,21,0.08)] bg-white/85 px-2.5 py-1 text-[11px] font-medium text-[#111315] tabular-nums dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                  >
                    <CheckCircle2
                      size={12}
                      aria-hidden="true"
                      className={
                        bandSolved && bandSolved > 0
                          ? 'text-[#0F766E] dark:text-emerald-400'
                          : 'text-[#9BA1AA] dark:text-slate-500'
                      }
                    />
                    <span className="font-semibold">{band.label}</span>
                    <span className="text-[#5A5E66] dark:text-slate-400">
                      {band.ratings[0]}–{band.ratings[band.ratings.length - 1]}
                    </span>
                    {bandSolved !== null && (
                      <span className="font-bold text-[#0F766E] dark:text-emerald-400">
                        {bandSolved}/{bandTotal}
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-start gap-2.5 lg:items-end">
          <div className="flex flex-wrap items-center gap-2.5">
            {onOpenCp31 ? (
              <button type="button" onClick={onOpenCp31} className={openButtonClass}>
                Open CP-31 Experience <ArrowRight size={14} />
              </button>
            ) : inRouter ? (
              <Link to="/readiness/dsa?tab=cp31" className={openButtonClass}>
                Open CP-31 Experience <ArrowRight size={14} />
              </Link>
            ) : (
              <a href="/readiness/dsa?tab=cp31" className={openButtonClass}>
                Open CP-31 Experience <ArrowRight size={14} />
              </a>
            )}

            <a
              href={affiliateUrl ?? CP31_PARTNER.officialSheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[#0F766E]/25 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-[#ECFDF5] dark:border-emerald-500/30 dark:bg-[#1B222A] dark:text-emerald-300 dark:hover:bg-teal-950/40"
            >
              {affiliateUrl ? affiliateLabel : 'Official CP-31 Sheet'}
              <ExternalLink size={12} />
            </a>
          </div>

          {affiliateUrl && (
            <p className="max-w-sm text-[11px] text-[#5A5E66] lg:text-right dark:text-[#A6B0BD]">
              {affiliateDisclosure}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
