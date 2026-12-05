// ============================================================================
// ProjectBoardView.tsx — Full-page kanban board for projects by status
// ============================================================================
// Shows projects grouped by status columns (Planning, In Progress, On Hold, Completed).
// Each project appears as a compact card in its status column.
// ============================================================================

import React from 'react';
import { motion } from 'framer-motion';
import { Icon, type IconName } from '../../../components/shared/Icon';
import type { ProjectCardVM } from '../../../types/vm.types';
import { computeProjectProgress } from '../utils/projectProgress';

interface ProjectBoardViewProps {
  projects: ProjectCardVM[];
  onOpen: (id: string) => void;
  onEdit?: (project: ProjectCardVM) => void;
  onFocus?: (id: string) => void;
  onDelete: (id: string) => void;
  deletingId: string | null;
}

const BOARD_COLUMNS: {
  key: string;
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: IconName;
}[] = [
  {
    key: 'planning',
    label: 'Planning',
    color: 'text-indigo-600 dark:text-indigo-400',
    bgColor: 'bg-indigo-50 dark:bg-indigo-500/15',
    borderColor: 'border-indigo-200 dark:border-indigo-500/30',
    icon: 'edit',
  },
  {
    key: 'in_progress',
    label: 'In Progress',
    color: 'text-blue-600 dark:text-blue-400',
    bgColor: 'bg-blue-50 dark:bg-blue-500/15',
    borderColor: 'border-blue-200 dark:border-blue-500/30',
    icon: 'clock',
  },
  {
    key: 'on_hold',
    label: 'On Hold',
    color: 'text-amber-600 dark:text-amber-400',
    bgColor: 'bg-amber-50 dark:bg-amber-500/15',
    borderColor: 'border-amber-200 dark:border-amber-500/30',
    icon: 'minus-circle',
  },
  {
    key: 'completed',
    label: 'Completed',
    color: 'text-emerald-600 dark:text-emerald-400',
    bgColor: 'bg-emerald-50 dark:bg-emerald-500/15',
    borderColor: 'border-emerald-200 dark:border-emerald-500/30',
    icon: 'check-circle',
  },
];

export const ProjectBoardView: React.FC<ProjectBoardViewProps> = ({
  projects,
  onOpen,
  onEdit,
  onFocus,
  onDelete,
  deletingId,
}) => {
  const grouped = React.useMemo(() => {
    const groups: Record<string, ProjectCardVM[]> = {};
    for (const col of BOARD_COLUMNS) groups[col.key] = [];
    for (const p of projects) {
      const key = p.status || 'planning';
      if (groups[key]) {
        groups[key].push(p);
      } else {
        groups.planning.push(p);
      }
    }
    return groups;
  }, [projects]);

  return (
    <div
      data-testid="project-board-view"
      className="flex overflow-x-auto md:grid md:grid-cols-2 xl:grid-cols-4 gap-5 pb-16 scrollbar-none snap-x snap-mandatory [-webkit-overflow-scrolling:touch] -mx-4 px-4 md:mx-0 md:px-0"
    >
      {BOARD_COLUMNS.map((col) => (
        <div
          key={col.key}
          data-testid={`board-col-${col.key}`}
          className="flex flex-col min-w-[290px] sm:min-w-[320px] md:min-w-0 snap-align-start shrink-0"
        >
          {/* Column header */}
          <div className="flex items-center gap-2 mb-3 bg-white/60 dark:bg-[#16161D] backdrop-blur-md md:bg-transparent md:dark:bg-transparent py-2 px-3.5 md:p-0 rounded-2xl border border-gray-150/40 dark:border-white/10 md:border-none">
            <div className={`w-6 h-6 rounded-lg ${col.bgColor} flex items-center justify-center`}>
              <Icon name={col.icon} size={13} className={col.color} />
            </div>
            <span className="text-[12px] font-bold text-dt-text dark:text-slate-200 uppercase tracking-wider">
              {col.label}
            </span>
            <span className="text-[12px] font-medium text-dt-textMuted dark:text-slate-400 ml-auto tabular-nums">
              {grouped[col.key].length}
            </span>
          </div>

          {/* Project cards */}
          <div
            className={`flex flex-col gap-2.5 min-h-[120px] p-2 rounded-xl bg-gray-50/70 dark:bg-white/[0.03] border border-dashed ${col.borderColor}/50`}
          >
            {grouped[col.key].length === 0 && (
              <div className="flex items-center justify-center py-8 text-[11px] text-dt-textMuted/60 dark:text-slate-500 font-medium">
                No projects
              </div>
            )}
            {grouped[col.key].map((p, i) => {
              const progress = computeProjectProgress(p);
              const isDeleting = deletingId === p.id;

              return (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: isDeleting ? 0.3 : 1, y: 0 }}
                  transition={{ duration: 0.25, delay: i * 0.04 }}
                  onClick={() => onOpen(p.id)}
                  className={[
                    'group/board-card bg-white dark:bg-[#16161D] border border-gray-200 dark:border-white/10 rounded-xl p-3.5 cursor-pointer text-left w-full',
                    'hover:border-dt-primary/30 dark:hover:border-violet-400/30 hover:shadow-sm transition-all duration-200',
                    isDeleting ? 'pointer-events-none' : '',
                  ].join(' ')}
                >
                  {/* Name */}
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <h4 className="text-[13.5px] font-semibold text-dt-text dark:text-slate-100 truncate">
                      <button
                        type="button"
                        data-project-open
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpen(p.id);
                        }}
                        className="text-left hover:text-dt-primary dark:hover:text-violet-300 focus-visible:outline-2 focus-visible:outline-dt-primary"
                      >
                        {p.name}
                      </button>
                    </h4>
                    <span className="text-[11px] font-bold text-dt-textSecondary dark:text-slate-300 tabular-nums shrink-0">
                      {progress}%
                    </span>
                  </div>

                  {/* Description */}
                  {p.description && (
                    <p className="text-[11px] text-dt-textMuted dark:text-slate-400 line-clamp-2 leading-relaxed mb-2.5">
                      {p.description}
                    </p>
                  )}

                  {/* Progress bar */}
                  <div className="h-1.5 w-full bg-gray-100 dark:bg-white/10 rounded-full overflow-hidden mb-2.5">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        progress === 100 ? 'bg-emerald-500' : 'bg-dt-primary'
                      }`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  {/* Quick stats + tech */}
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1 min-w-0 flex-wrap">
                      {p.techStack.slice(0, 2).map((t) => (
                        <span
                          key={t}
                          className="text-[9px] font-medium text-dt-textMuted dark:text-slate-300 bg-gray-50 dark:bg-white/[0.06] px-1.5 py-0.5 rounded"
                        >
                          {t}
                        </span>
                      ))}
                      {p.techStack.length > 2 && (
                        <span className="text-[9px] text-dt-textMuted dark:text-slate-400">
                          +{p.techStack.length - 2}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-dt-textMuted/70 dark:text-slate-400 font-medium shrink-0">
                      {p.tasksProgress ? `${p.tasksProgress.completed}/${p.tasksProgress.total} tasks` : p.updatedAgo}
                    </span>
                  </div>

                  {/* Quick card actions */}
                  <div className="flex items-center justify-between gap-1 pt-2 border-t border-gray-100 dark:border-white/10">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpen(p.id);
                        }}
                        aria-label={`Open ${p.name}`}
                        className="px-2 py-0.5 rounded-md text-[10px] font-semibold text-dt-textSecondary dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-white/10 hover:text-dt-text transition-colors cursor-pointer"
                      >
                        Open
                      </button>
                      {onEdit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEdit(p);
                          }}
                          aria-label={`Edit ${p.name}`}
                          className="px-2 py-0.5 rounded-md text-[10px] font-semibold text-dt-textSecondary dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-white/10 hover:text-dt-text transition-colors cursor-pointer"
                        >
                          Edit
                        </button>
                      )}
                      {onFocus && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onFocus(p.id);
                          }}
                          aria-label={`Focus on ${p.name}`}
                          className="px-2 py-0.5 rounded-md text-[10px] font-semibold text-dt-primary dark:text-violet-300 hover:bg-dt-primary/10 dark:hover:bg-violet-500/20 transition-colors cursor-pointer"
                        >
                          Focus →
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(p.id);
                      }}
                      aria-label={`Delete ${p.name}`}
                      className="p-1 rounded-md text-gray-400 hover:text-red-500 dark:hover:text-rose-400 hover:bg-red-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                      title="Delete"
                    >
                      <Icon name="trash" size={12} />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};

export default ProjectBoardView;
