import type { ProjectCardVM } from '../../../types/vm.types';

export interface ProjectStatusMeta {
  label: string;
  badgeClasses: string;
  dotClass: string;
  gradientClass: string;
}

export const PROJECT_STATUS_META: Record<string, ProjectStatusMeta> = {
  completed: {
    label: 'Completed',
    badgeClasses:
      'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-500/15 dark:border-emerald-500/30',
    dotClass: 'bg-emerald-500',
    gradientClass: 'from-emerald-500 to-emerald-400',
  },
  in_progress: {
    label: 'In Progress',
    badgeClasses:
      'text-dt-primary bg-dt-mutedPurple border-dt-primary/20 dark:text-violet-300 dark:bg-violet-500/15 dark:border-violet-500/30',
    dotClass: 'bg-dt-primary',
    gradientClass: 'from-dt-primary to-dt-secondary',
  },
  planning: {
    label: 'Planning',
    badgeClasses:
      'text-indigo-700 bg-indigo-50 border-indigo-200 dark:text-indigo-300 dark:bg-indigo-500/15 dark:border-indigo-500/30',
    dotClass: 'bg-indigo-500',
    gradientClass: 'from-indigo-500 to-indigo-400',
  },
  on_hold: {
    label: 'On Hold',
    badgeClasses:
      'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-500/15 dark:border-amber-500/30',
    dotClass: 'bg-amber-500',
    gradientClass: 'from-amber-500 to-amber-400',
  },
  archived: {
    label: 'Archived',
    badgeClasses:
      'text-gray-600 bg-gray-50 border-gray-200 dark:text-slate-300 dark:bg-white/5 dark:border-white/15',
    dotClass: 'bg-gray-400',
    gradientClass: 'from-gray-400 to-gray-300',
  },
};

export function getProjectStatusMeta(status: string): ProjectStatusMeta {
  return (
    PROJECT_STATUS_META[status] ?? {
      label: status.replace(/_/g, ' '),
      badgeClasses:
        'text-dt-textSecondary bg-gray-50 border-gray-200 dark:text-slate-300 dark:bg-white/5 dark:border-white/15',
      dotClass: 'bg-gray-400',
      gradientClass: 'from-gray-400 to-gray-300',
    }
  );
}

/**
 * Computes progress with task-level accuracy first, then milestone completion,
 * and status defaults only when no tasks or milestones exist.
 */
export function computeProjectProgress(
  card: Pick<ProjectCardVM, 'status' | 'tasksProgress' | 'milestonesProgress'>
): number {
  if (card.tasksProgress && card.tasksProgress.total > 0) {
    return card.tasksProgress.percent;
  }
  if (card.milestonesProgress && card.milestonesProgress.total > 0) {
    return card.milestonesProgress.percent;
  }
  if (card.status === 'completed') return 100;
  if (card.status === 'in_progress') return 50;
  if (card.status === 'planning') return 10;
  return 0;
}

export function isActiveProjectStatus(status: string): boolean {
  return status === 'in_progress' || status === 'planning';
}
