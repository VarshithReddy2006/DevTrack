import React from 'react';
import { motion } from 'framer-motion';
import { Link, useInRouterContext, useNavigate } from 'react-router-dom';
import { ArrowUpRight, AlertTriangle } from 'lucide-react';

export interface DomainQuickLink {
  label: string;
  to: string;
}

interface Props {
  id: string;
  title: string;
  description: string;
  route: string;
  icon: React.ReactNode;
  accentColor: string;
  gradientFrom: string;
  gradientTo: string;
  badgeText?: string;
  progressPercent?: number;
  quickLinks?: DomainQuickLink[];
  readinessDelta?: number | null;
  criticalBlocker?: string | null;
  nextAction?: string | null;
  summary?: string;
  index?: number;
}

export const DomainCard: React.FC<Props> = ({
  title,
  description,
  route,
  icon,
  accentColor,
  gradientFrom,
  gradientTo,
  badgeText,
  progressPercent,
  quickLinks,
  readinessDelta,
  criticalBlocker,
  nextAction,
  summary,
  index = 0,
}) => {
  const navigate = useNavigate();
  const inRouter = useInRouterContext();

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.08, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      onClick={() => navigate(route)}
      className="group relative rounded-2xl overflow-hidden cursor-pointer transition-all duration-300 hover:-translate-y-1 flex flex-col"
      style={{
        background: `linear-gradient(135deg, ${gradientFrom}, ${gradientTo})`,
        boxShadow: `0 4px 24px ${accentColor}15, 0 1px 3px rgba(0,0,0,0.06)`,
      }}
    >
      {/* Hover glow overlay */}
      <div
        className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        style={{ background: `radial-gradient(circle at 80% 20%, ${accentColor}15, transparent 70%)` }}
      />

      <div className="relative z-10 p-6 flex-1 flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: `${accentColor}20`, border: `1px solid ${accentColor}25` }}
            >
              <span style={{ color: accentColor }}>{icon}</span>
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-800 group-hover:text-slate-900 transition-colors">
                {title}
              </h3>
              <p className="text-[11px] font-medium text-slate-500 mt-0.5">{description}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {badgeText && (
              <span
                className="inline-flex items-center rounded-lg bg-white/85 border border-white px-2.5 py-1 text-[10px] font-bold text-slate-700 shadow-2xs whitespace-nowrap"
              >
                {badgeText}
              </span>
            )}
            <div className="w-7 h-7 rounded-full bg-white/80 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 shadow-sm">
              <ArrowUpRight size={14} style={{ color: accentColor }} />
            </div>
          </div>
        </div>

        {/* Workspace Summary */}
        {summary && (
          <p className="text-xs text-slate-700 font-medium leading-relaxed mb-3">{summary}</p>
        )}

        {/* Mini Progress Bar */}
        {typeof progressPercent === 'number' && Number.isFinite(progressPercent) && (
          <div className="mb-3 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 tabular-nums">
              <span>Progress</span>
              <span>{Math.min(100, Math.max(0, Math.round(progressPercent)))}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/75 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.max(0, Math.round(progressPercent)))}%`,
                  backgroundColor: accentColor,
                }}
              />
            </div>
          </div>
        )}

        {/* Quick Links (Stop Propagation so clicking sub-pills routes directly) */}
        {quickLinks && quickLinks.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-1.5 mt-auto pt-2"
            onClick={(e) => e.stopPropagation()}
          >
            {quickLinks.map((ql) => {
              const pillClasses =
                'inline-flex items-center gap-1 rounded-lg bg-white/85 hover:bg-white border border-slate-200/80 hover:border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:text-slate-900 transition-colors shadow-2xs';
              return inRouter ? (
                <Link
                  key={`${ql.label}-${ql.to}`}
                  to={ql.to}
                  onClick={(e) => e.stopPropagation()}
                  className={pillClasses}
                >
                  {ql.label}
                </Link>
              ) : (
                <a
                  key={`${ql.label}-${ql.to}`}
                  href={ql.to}
                  onClick={(e) => e.stopPropagation()}
                  className={pillClasses}
                >
                  {ql.label}
                </a>
              );
            })}
          </div>
        )}

        {/* Optional Status Metadata (Delta / Blocker) */}
        {((readinessDelta !== null && readinessDelta !== undefined) || criticalBlocker) && (
          <div className="flex flex-wrap items-center gap-2 mt-3">
            {readinessDelta !== null && readinessDelta !== undefined && (
              <div
                className={`flex items-center gap-1 px-2 py-1 rounded-lg backdrop-blur-sm ${
                  readinessDelta >= 0 ? 'bg-emerald-50/80' : 'bg-rose-50/80'
                }`}
              >
                <span
                  className={`text-[10px] font-black ${
                    readinessDelta >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {readinessDelta >= 0 ? '+' : ''}
                  {readinessDelta}
                </span>
              </div>
            )}

            {criticalBlocker && (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-amber-50/80 backdrop-blur-sm">
                <AlertTriangle size={10} className="text-amber-500" />
                <span className="text-[10px] font-bold text-amber-700 truncate max-w-[140px]">
                  {criticalBlocker}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Next Action */}
        {nextAction && (
          <div className="mt-3 pt-2.5 border-t border-white/40">
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: accentColor }} />
              <span className="text-[11px] font-semibold text-slate-600 truncate">
                Next: {nextAction}
              </span>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};
