// ============================================================================
// ProjectListView.tsx — Dense table view for projects
// ============================================================================
// Compact tabular layout for scanning many projects quickly.
// ============================================================================

import React from 'react';
import { motion } from 'framer-motion';
import { Icon } from '../../../components/shared/Icon';
import type { ProjectCardVM } from '../../../types/vm.types';
import { computeProjectProgress, getProjectStatusMeta } from '../utils/projectProgress';

interface ProjectListViewProps {
  projects: ProjectCardVM[];
  onOpen: (id: string) => void;
  onEdit?: (project: ProjectCardVM) => void;
  onFocus?: (id: string) => void;
  onDelete: (id: string) => void;
  deletingId: string | null;
}

export const ProjectListView: React.FC<ProjectListViewProps> = ({
  projects,
  onOpen,
  onEdit,
  onFocus,
  onDelete,
  deletingId,
}) => {
  return (
    <div className="bg-white dark:bg-[#16161D] border border-gray-200 dark:border-white/10 rounded-2xl overflow-x-auto scrollbar-none">
      <div className="min-w-[820px]">
        {/* Header row */}
        <div className="grid grid-cols-[1fr_115px_125px_70px_95px_185px] gap-4 px-5 py-3 border-b border-gray-100 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.03]">
          <span className="text-[10px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider">Project</span>
          <span className="text-[10px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider">Status</span>
          <span className="text-[10px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider text-right">Progress</span>
          <span className="text-[10px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider text-right">Stars</span>
          <span className="text-[10px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider text-right">Updated</span>
          <span className="text-[10px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider text-right">Actions</span>
        </div>

        {/* Rows */}
        {projects.map((p, i) => {
          const status = getProjectStatusMeta(p.status);
          const progress = computeProjectProgress(p);
          const isDeleting = deletingId === p.id;

          return (
            <motion.div
              key={p.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: isDeleting ? 0.3 : 1 }}
              transition={{ duration: 0.2, delay: i * 0.02 }}
              onClick={(event) => {
                event.currentTarget.querySelector<HTMLButtonElement>('[data-project-open]')?.focus();
                onOpen(p.id);
              }}
              className={[
                'group grid grid-cols-[1fr_115px_125px_70px_95px_185px] gap-4 px-5 py-3.5 items-center cursor-pointer',
                'border-b border-gray-50 dark:border-white/[0.06] last:border-b-0',
                'hover:bg-gray-50/70 dark:hover:bg-white/[0.04] transition-colors duration-150',
                isDeleting ? 'pointer-events-none' : '',
              ].join(' ')}
            >
              {/* Name + stack */}
              <div className="min-w-0">
                <h4 className="text-[13.5px] font-semibold text-dt-text dark:text-slate-100 truncate leading-snug">
                  <button
                    type="button"
                    data-project-open
                    onClick={(event) => {
                      event.stopPropagation();
                      onOpen(p.id);
                    }}
                    className="text-left hover:text-dt-primary dark:hover:text-emerald-300 focus-visible:outline-2 focus-visible:outline-dt-primary"
                  >
                    {p.name}
                  </button>
                </h4>
                {p.techStack.length > 0 && (
                  <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                    {p.techStack.slice(0, 3).map((t) => (
                      <span key={t} className="text-[10px] text-dt-textMuted dark:text-slate-400 font-medium">
                        {t}
                      </span>
                    ))}
                    {p.techStack.length > 3 && (
                      <span className="text-[10px] text-dt-textMuted dark:text-slate-500">
                        +{p.techStack.length - 3}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Status */}
              <span
                className={`inline-flex items-center justify-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${status.badgeClasses} w-fit`}
              >
                {status.label}
              </span>

              {/* Progress */}
              <div className="text-right">
                <div className="text-[13px] font-bold text-dt-text dark:text-slate-100 tabular-nums">
                  {progress}%
                </div>
                {p.tasksProgress && (
                  <div className="text-[10px] text-dt-textMuted dark:text-slate-400 tabular-nums">
                    {p.tasksProgress.completed}/{p.tasksProgress.total} tasks
                  </div>
                )}
              </div>

              {/* Stars */}
              <div className="text-right">
                <span className="text-[13px] font-medium text-dt-textSecondary dark:text-slate-300 tabular-nums">
                  {p.stars}
                </span>
              </div>

              {/* Updated */}
              <div className="text-right">
                <span className="text-[11px] text-dt-textMuted dark:text-slate-400 font-medium">
                  {p.updatedAgo}
                </span>
              </div>

              {/* Quick Actions */}
              <div className="flex items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpen(p.id);
                  }}
                  aria-label={`Open ${p.name}`}
                  className="px-2 py-1 rounded-md text-[11px] font-semibold text-dt-textSecondary dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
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
                    className="px-2 py-1 rounded-md text-[11px] font-semibold text-dt-textSecondary dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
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
                    className="px-2 py-1 rounded-md text-[11px] font-semibold text-dt-primary dark:text-emerald-300 hover:bg-dt-primary/10 dark:hover:bg-emerald-500/20 transition-colors cursor-pointer"
                  >
                    Focus →
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(p.id);
                  }}
                  className="w-7 h-7 rounded-lg hover:bg-red-50 dark:hover:bg-rose-500/15 flex items-center justify-center text-gray-400 hover:text-red-500 dark:hover:text-rose-400 transition-colors cursor-pointer"
                  title="Delete"
                  aria-label={`Delete ${p.name}`}
                >
                  <Icon name="trash" size={14} />
                </button>
              </div>
            </motion.div>
          );
        })}

        {projects.length === 0 && (
          <div className="py-12 text-center">
            <p className="text-[13px] text-dt-textMuted dark:text-slate-400">No projects to display</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProjectListView;
