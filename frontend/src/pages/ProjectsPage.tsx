import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PageShell } from '../components/layout/PageShell';
import { Icon, type IconName } from '../components/shared/Icon';
import { NetworkErrorPanel } from '../components/shared/NetworkErrorPanel';
import { EmptyState } from '../components/shared/EmptyState';
import { ConfirmationModal } from '../components/ui/ConfirmationModal';
import { useProjectsData } from '../hooks/useProjectsData';
import { ProjectDetailDrawer } from '../features/projects/components/ProjectDetailDrawer';
import { ProjectListView } from '../features/projects/components/ProjectListView';
import { useFeatureFlags } from '../features/flags/hooks/useFeatureFlags';
import { ATS_LIVE_EDITOR_FLAG } from '../services/resumeEditorService';
import {
  ProjectFormModal,
  type ProjectFormValues,
} from '../features/projects/components/ProjectFormModal';
import {
  computeProjectProgress,
  getProjectStatusMeta,
  isActiveProjectStatus,
} from '../features/projects/utils/projectProgress';
import { formatNumber } from '../utils/formatters';
import githubLogo from '../assets/logos/github.png';
import { motion } from 'framer-motion';
import type { ProjectCardVM } from '../types/vm.types';
import type {
  ApiProject,
  ApiProjectCreatePayload,
  ApiProjectUpdatePayload,
} from '../types/api.types';

const ProjectBoardView = React.lazy(() =>
  import('../features/projects/components/ProjectBoardView').then((m) => ({
    default: m.ProjectBoardView,
  }))
);

/* ─── Types ─── */
type ProjectFilter = 'All' | 'Active' | 'Completed' | 'On Hold';
type ProjectSort = 'updatedAt' | 'stars' | 'progress' | 'name';
type ViewMode = 'grid' | 'list' | 'board';

const FILTERS: ProjectFilter[] = ['All', 'Active', 'Completed', 'On Hold'];

export { ProjectFormModal };

export const CreateProjectModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onCreate: (payload: ApiProjectCreatePayload) => Promise<void>;
  initialDraft?: { name?: string; description?: string; techStack?: string };
}> = ({ open, onClose, onCreate, initialDraft }) => {
  const initialValues: Partial<ProjectFormValues> | undefined = initialDraft
    ? {
        name: initialDraft.name ?? '',
        description: initialDraft.description ?? '',
        techStack: (initialDraft.techStack ?? '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      }
    : undefined;

  return (
    <ProjectFormModal
      open={open}
      mode="create"
      initialValues={initialValues}
      onClose={onClose}
      onSubmit={(payload) => onCreate(payload as ApiProjectCreatePayload)}
    />
  );
};

/* ─── Project Card ─── */
const ProjectCard: React.FC<{
  project: ProjectCardVM;
  index: number;
  onDelete: (id: string) => void;
  onOpen: (id: string) => void;
  onEdit: (project: ProjectCardVM) => void;
  onFocus: (id: string) => void;
  isDeleting: boolean;
}> = React.memo(({ project: p, index, onDelete, onOpen, onEdit, onFocus, isDeleting }) => {
  const progress = computeProjectProgress(p);
  const status = getProjectStatusMeta(p.status);
  const isActive = isActiveProjectStatus(p.status);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, delay: Math.min(index, 6) * 0.06, ease: [0.16, 1, 0.3, 1] }}
      onClick={(event) => {
        event.currentTarget.querySelector<HTMLButtonElement>('[data-project-open]')?.focus();
        onOpen(p.id);
      }}
      className={[
        'group/card bg-white dark:bg-[#16161D] border border-[rgba(17,19,21,0.08)] dark:border-white/10 rounded-2xl overflow-hidden cursor-pointer flex flex-col justify-between',
        'hover:-translate-y-1 hover:border-[#0F766E]/35 dark:hover:border-emerald-400/35 hover:shadow-[0_16px_40px_-20px_rgba(15,118,110,0.22)]',
        'transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
        isDeleting ? 'opacity-40 scale-[0.98] pointer-events-none' : '',
      ].join(' ')}
    >
      {/* Progress bar accent at top */}
      <div className="h-1 w-full bg-gray-100 dark:bg-white/10 relative">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.8, ease: 'circOut' }}
          className={`h-full bg-gradient-to-r ${status.gradientClass}`}
        />
      </div>

      <div className="p-6 flex flex-col flex-1">
        {/* Header: Icon + Name + Quick Actions */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gray-50 dark:bg-white/[0.06] border border-gray-200 dark:border-white/10 flex items-center justify-center shrink-0 relative overflow-hidden group-hover/card:border-dt-primary/20 transition-colors">
              <img
                src={githubLogo}
                alt=""
                className="w-5.5 h-5.5 object-contain opacity-70 dark:invert dark:opacity-85 group-hover/card:opacity-100 transition-opacity"
              />
              {isActive && (
                <div className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-[1.5px] border-white dark:border-[#121216]" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-[17px] font-bold text-dt-text dark:text-slate-100 tracking-tight leading-snug truncate group-hover/card:text-dt-primary dark:group-hover/card:text-emerald-300 transition-colors duration-200">
                <button
                  type="button"
                  data-project-open
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpen(p.id);
                  }}
                  className="text-left focus-visible:outline-2 focus-visible:outline-dt-primary"
                >
                  {p.name}
                </button>
              </h3>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${status.badgeClasses}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${status.dotClass}`} />
                  {status.label}
                </span>
                <span className="text-[11px] text-dt-textMuted dark:text-slate-400 font-medium">
                  {p.updatedAgo}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(p.id);
            }}
            className="w-8 h-8 rounded-lg hover:bg-red-50 dark:hover:bg-rose-500/15 flex items-center justify-center transition-all duration-200 opacity-75 sm:opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 text-gray-400 hover:text-red-500 dark:hover:text-rose-400 shrink-0 cursor-pointer"
            aria-label={`Delete ${p.name}`}
            title="Delete project"
          >
            <Icon name="trash" size={15} />
          </button>
        </div>

        {/* Description */}
        <p className="text-[13.5px] text-dt-textSecondary dark:text-slate-300 leading-relaxed line-clamp-2 mb-5">
          {p.description || 'No description provided.'}
        </p>

        {/* Metrics Strip: Always Progress, plus GitHub Stars/Issues when linked or non-zero */}
        <div
          className={`grid ${
            p.repoUrl || p.starsCount > 0 || p.openIssues !== '0' ? 'grid-cols-3' : 'grid-cols-2'
          } gap-2.5 mb-4`}
        >
          {[
            {
              label: 'Progress',
              value: `${progress}%`,
              icon: 'activity' as IconName,
              color: 'text-dt-primary dark:text-emerald-400',
            },
            ...(p.repoUrl || p.starsCount > 0 || p.openIssues !== '0'
              ? [
                  {
                    label: 'Stars',
                    value: p.stars || '0',
                    icon: 'star' as IconName,
                    color: 'text-amber-500',
                  },
                  {
                    label: 'Issues',
                    value: p.openIssues || '0',
                    icon: 'exclamation-circle' as IconName,
                    color: 'text-rose-500',
                  },
                ]
              : [
                  {
                    label: 'Updated',
                    value: p.updatedAgo,
                    icon: 'clock' as IconName,
                    color: 'text-emerald-500',
                  },
                ]),
          ].map((metric) => (
            <div
              key={metric.label}
              className="flex flex-col gap-1 p-2.5 rounded-xl bg-gray-50/80 dark:bg-white/[0.04] border border-gray-100 dark:border-white/[0.06]"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider">
                  {metric.label}
                </span>
                <Icon name={metric.icon} size={12} className={metric.color} />
              </div>
              <span className="text-[14px] font-bold text-dt-text dark:text-slate-100 tracking-tight tabular-nums truncate">
                {metric.value}
              </span>
            </div>
          ))}
        </div>

        {/* Task Progress Bar */}
        {p.tasksProgress && (
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold text-dt-textSecondary dark:text-slate-300">
                Tasks
              </span>
              <span className="text-[11px] font-bold text-dt-textSecondary dark:text-slate-300 tabular-nums">
                {p.tasksProgress.completed}/{p.tasksProgress.total}
              </span>
            </div>
            <div className="h-1.5 w-full bg-gray-100 dark:bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${status.gradientClass} transition-all duration-500`}
                style={{ width: `${p.tasksProgress.percent}%` }}
              />
            </div>
          </div>
        )}

        {/* Milestone Progress Bar */}
        {p.milestonesProgress && (
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold text-dt-textSecondary dark:text-slate-300">
                Milestones
              </span>
              <span className="text-[11px] font-bold text-dt-textSecondary dark:text-slate-300 tabular-nums">
                {p.milestonesProgress.completed}/{p.milestonesProgress.total}
              </span>
            </div>
            <div className="h-1.5 w-full bg-gray-100 dark:bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${status.gradientClass} transition-all duration-500`}
                style={{ width: `${p.milestonesProgress.percent}%` }}
              />
            </div>
          </div>
        )}

        {/* Tech stack tags */}
        {p.techStack.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {p.techStack.slice(0, 5).map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-0.5 rounded-md bg-gray-50 dark:bg-white/[0.06] border border-gray-200/70 dark:border-white/10 text-[11px] font-semibold text-dt-textSecondary dark:text-slate-300 tracking-wide"
              >
                {tag}
              </span>
            ))}
            {p.techStack.length > 5 && (
              <span className="px-2.5 py-0.5 rounded-md bg-gray-50 dark:bg-white/[0.06] border border-gray-200/70 dark:border-white/10 text-[11px] font-semibold text-dt-textMuted dark:text-slate-400">
                +{p.techStack.length - 5}
              </span>
            )}
          </div>
        )}

        {/* Footer: Card Quick Actions & External Links */}
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3.5 border-t border-gray-100 dark:border-white/10">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(p.id);
            }}
            aria-label={`Open ${p.name}`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-50 dark:bg-white/[0.06] hover:bg-gray-100 dark:hover:bg-white/10 border border-gray-200 dark:border-white/10 text-[11px] font-semibold text-dt-textSecondary dark:text-slate-200 transition-colors cursor-pointer"
          >
            Open
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(p);
            }}
            aria-label={`Edit ${p.name}`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-50 dark:bg-white/[0.06] hover:bg-gray-100 dark:hover:bg-white/10 border border-gray-200 dark:border-white/10 text-[11px] font-semibold text-dt-textSecondary dark:text-slate-200 transition-colors cursor-pointer"
          >
            <Icon name="edit" size={12} />
            Edit
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFocus(p.id);
            }}
            aria-label={`Ask Pluto about ${p.name}`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[rgba(15,118,110,0.08)] dark:bg-emerald-500/15 hover:bg-[rgba(15,118,110,0.16)] dark:hover:bg-emerald-500/25 border border-[rgba(15,118,110,0.2)] dark:border-emerald-500/25 text-[11px] font-semibold text-[#0F766E] dark:text-emerald-300 transition-colors cursor-pointer"
          >
            Ask Pluto →
          </button>

          <div className="flex-1" />

          {p.repoUrl && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                window.open(p.repoUrl!, '_blank', 'noopener,noreferrer');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-50 dark:bg-white/[0.06] hover:bg-gray-100 dark:hover:bg-white/10 border border-gray-200 dark:border-white/10 text-[11px] font-semibold text-dt-textSecondary dark:text-slate-300 transition-colors cursor-pointer"
              title="Open repository"
            >
              <Icon name="github" size={12} />
              Source
            </button>
          )}
          {p.liveUrl && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                window.open(p.liveUrl!, '_blank', 'noopener,noreferrer');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
              title="Open live deployment"
            >
              <Icon name="external-link" size={12} />
              Live
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
});

/* ─── Main Page Component ─── */
const ProjectsPage: React.FC = () => {
  const { isEnabled } = useFeatureFlags();
  const navigate = useNavigate();
  const {
    data,
    status,
    error,
    refresh,
    createProject,
    updateProject,
    deleteProject,
  } = useProjectsData();

  const [searchParams, setSearchParams] = useSearchParams();
  const [filter, setFilter] = React.useState<ProjectFilter>('All');
  const [sortBy, setSortBy] = React.useState<ProjectSort>('updatedAt');
  const [mounted, setMounted] = React.useState(false);
  const [showCreate, setShowCreate] = React.useState(false);
  const [editingProject, setEditingProject] = React.useState<ProjectCardVM | null>(null);
  const createRequested = searchParams.get('create') === '1';
  const createOpen = showCreate || createRequested;
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = React.useState<string | null>(null);
  const [viewMode, setViewMode] = React.useState<ViewMode>('grid');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [techFilter, setTechFilter] = React.useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = React.useState(false);
  const [projectToDelete, setProjectToDelete] = React.useState<string | null>(null);

  React.useEffect(() => {
    setMounted(true);
    const p = searchParams.get('project');
    setSelectedProjectId(p || null);
  }, [searchParams]);

  // Keyboard shortcuts: N → new project, G → grid, L → list, B → board
  React.useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (createOpen || editingProject || selectedProjectId) return;

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setShowCreate(true);
      }
      if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        setViewMode('grid');
      }
      if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        setViewMode('list');
      }
      if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        setViewMode('board');
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [createOpen, editingProject, selectedProjectId]);

  const projects = React.useMemo(() => data?.projects ?? [], [data]);

  const metricsSummary = React.useMemo(() => {
    let activeCount = 0;
    let openTasksCount = 0;
    let totalStarsCount = 0;
    for (const p of projects) {
      if (isActiveProjectStatus(p.status)) activeCount++;
      openTasksCount += p.tasksProgress?.open ?? 0;
      totalStarsCount += p.starsCount ?? 0;
    }
    return {
      total: projects.length,
      active: activeCount,
      openTasks: openTasksCount,
      totalStars: formatNumber(totalStarsCount),
    };
  }, [projects]);

  const filteredProjects = React.useMemo(() => {
    let result = projects;

    if (filter === 'Completed') result = result.filter((p) => p.status === 'completed');
    else if (filter === 'Active') result = result.filter((p) => isActiveProjectStatus(p.status));
    else if (filter === 'On Hold') result = result.filter((p) => p.status === 'on_hold');

    if (techFilter) {
      result = result.filter((p) =>
        p.techStack.some((t) => t.toLowerCase() === techFilter.toLowerCase())
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          p.techStack.some((t) => t.toLowerCase().includes(q))
      );
    }

    const sorted = [...result];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'stars':
          return (b.starsCount ?? 0) - (a.starsCount ?? 0);
        case 'progress':
          return computeProjectProgress(b) - computeProjectProgress(a);
        case 'updatedAt':
        default:
          return (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0);
      }
    });
    return sorted;
  }, [filter, projects, searchQuery, sortBy, techFilter]);

  const allTechTags = React.useMemo(() => {
    const tags = new Set<string>();
    for (const p of projects) {
      for (const t of p.techStack) tags.add(t);
    }
    return Array.from(tags).sort();
  }, [projects]);

  const handleDelete = React.useCallback((id: string) => {
    setProjectToDelete(id);
    setDeleteConfirmOpen(true);
  }, []);

  const handleOpenProject = React.useCallback(
    (id: string) => {
      setSelectedProjectId(id);
      const next = new URLSearchParams(searchParams);
      next.set('project', id);
      next.delete('task');
      next.delete('milestone');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const handleCloseWorkspace = React.useCallback(() => {
    setSelectedProjectId(null);
    const next = new URLSearchParams(searchParams);
    next.delete('project');
    next.delete('task');
    next.delete('milestone');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const handleFocus = React.useCallback(
    (id: string) => {
      const proj = projects.find((item) => item.id === id);
      const q = proj ? `Help me plan the next milestone for my project "${proj.name}"` : 'Help me plan my next project milestone';
      navigate(`/pluto?q=${encodeURIComponent(q)}`);
    },
    [navigate, projects]
  );

  const handleConfirmDelete = async () => {
    if (!projectToDelete) return;
    const id = projectToDelete;
    setDeleteConfirmOpen(false);
    setProjectToDelete(null);
    setDeletingId(id);
    try {
      await deleteProject(id);
    } catch {
      // Handled by hook
    } finally {
      setDeletingId(null);
    }
  };

  const handleCloseModal = () => {
    setShowCreate(false);
    setEditingProject(null);
    if (createRequested) {
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      next.delete('title');
      next.delete('description');
      next.delete('tech');
      setSearchParams(next, { replace: true });
    }
  };

  const modalInitialValues: Partial<ProjectFormValues> | undefined = React.useMemo(() => {
    if (editingProject) {
      return {
        name: editingProject.name,
        description: editingProject.description,
        repoUrl: editingProject.repoUrl ?? '',
        liveUrl: editingProject.liveUrl ?? '',
        techStack: [...editingProject.techStack],
        status: (editingProject.status as ApiProject['status']) || 'planning',
        visibility: (editingProject.visibility as ApiProject['visibility']) || 'private',
      };
    }
    if (createRequested) {
      const rawTech = searchParams.get('tech') ?? '';
      return {
        name: searchParams.get('title') ?? '',
        description: searchParams.get('description') ?? '',
        techStack: rawTech
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      };
    }
    return undefined;
  }, [editingProject, createRequested, searchParams]);

  /* ─── Filter Tabs ─── */
  const filterTabs = (
    <div className="flex items-center gap-1 bg-gray-100/80 dark:bg-white/[0.06] dark:border dark:border-white/10 rounded-xl p-1">
      {FILTERS.map((key) => {
        const isSelected = filter === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={[
              'relative px-4 py-2 text-[12px] font-semibold rounded-lg cursor-pointer transition-all duration-200 whitespace-nowrap',
              isSelected
                ? 'bg-white dark:bg-[#1E1E28] text-dt-text dark:text-white shadow-sm dark:shadow-none dark:border dark:border-white/10'
                : 'text-dt-textSecondary dark:text-slate-300 hover:text-dt-text dark:hover:text-white',
            ].join(' ')}
          >
            {key}
          </button>
        );
      })}
    </div>
  );

  /* ─── Header Actions ─── */
  const headerActions = (
    <div className="flex flex-wrap items-center gap-3">
      {filterTabs}

      {/* View Toggle */}
      <div className="flex items-center gap-0.5 bg-gray-100/80 dark:bg-white/[0.06] dark:border dark:border-white/10 rounded-lg p-0.5">
        <button
          type="button"
          onClick={() => setViewMode('grid')}
          className={[
            'p-1.5 rounded-md transition-all duration-200 cursor-pointer',
            viewMode === 'grid'
              ? 'bg-white dark:bg-[#1E1E28] shadow-sm dark:shadow-none text-dt-text dark:text-white'
              : 'text-dt-textMuted dark:text-slate-300 hover:text-dt-text dark:hover:text-white',
          ].join(' ')}
          title="Grid view (G)"
          aria-label="Grid view"
        >
          <Icon name="squares-2x2" size={15} />
        </button>
        <button
          type="button"
          onClick={() => setViewMode('board')}
          className={[
            'p-1.5 rounded-md transition-all duration-200 cursor-pointer',
            viewMode === 'board'
              ? 'bg-white dark:bg-[#1E1E28] shadow-sm dark:shadow-none text-dt-text dark:text-white'
              : 'text-dt-textMuted dark:text-slate-300 hover:text-dt-text dark:hover:text-white',
          ].join(' ')}
          title="Board view (B)"
          aria-label="Board view"
        >
          <Icon name="view-columns" size={15} />
        </button>
        <button
          type="button"
          onClick={() => setViewMode('list')}
          className={[
            'p-1.5 rounded-md transition-all duration-200 cursor-pointer',
            viewMode === 'list'
              ? 'bg-white dark:bg-[#1E1E28] shadow-sm dark:shadow-none text-dt-text dark:text-white'
              : 'text-dt-textMuted dark:text-slate-300 hover:text-dt-text dark:hover:text-white',
          ].join(' ')}
          title="List view (L)"
          aria-label="List view"
        >
          <Icon name="bars-3" size={15} />
        </button>
      </div>

      <button
        type="button"
        onClick={() => setShowCreate(true)}
        className="dt-btn dt-btn-primary dt-btn-md px-5 gap-2 whitespace-nowrap shrink-0 dark:bg-none dark:bg-[#10B981] dark:text-[#052E16] dark:hover:bg-[#059669] dark:border dark:border-emerald-400/30"
      >
        <Icon name="plus" size={14} className="text-white" />
        New Project
      </button>
    </div>
  );

  const handleRetry = React.useCallback(() => {
    refresh();
  }, [refresh]);

  if (status === 'error' && error && !data) {
    return <NetworkErrorPanel error={error} onRetry={handleRetry} variant="centered" />;
  }

  if (status === 'loading' && !data) {
    return (
      <PageShell
        title="Projects"
        subtitle="Manage your development workspaces"
        status="loading"
        error={null}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="bg-white dark:bg-[#16161D] border border-gray-200 dark:border-white/10 rounded-2xl p-6 animate-pulse"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-11 h-11 rounded-xl bg-gray-100 dark:bg-white/10" />
                <div className="flex-1">
                  <div className="h-4 bg-gray-100 dark:bg-white/10 rounded w-2/3 mb-2" />
                  <div className="h-3 bg-gray-100 dark:bg-white/10 rounded w-1/3" />
                </div>
              </div>
              <div className="h-3 bg-gray-50 dark:bg-white/5 rounded w-full mb-2" />
              <div className="h-3 bg-gray-50 dark:bg-white/5 rounded w-4/5 mb-5" />
              <div className="grid grid-cols-3 gap-3 mb-5">
                {[1, 2, 3].map((j) => (
                  <div key={j} className="h-16 bg-gray-50 dark:bg-white/5 rounded-xl" />
                ))}
              </div>
              <div className="h-1 bg-gray-50 dark:bg-white/5 rounded-full" />
            </div>
          ))}
        </div>
      </PageShell>
    );
  }

  return (
    <div
      className={[
        'transition-all duration-700',
        mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3',
      ].join(' ')}
    >
      <PageShell
        title="Projects"
        subtitle={<span className="sm:whitespace-nowrap">Manage your development workspaces</span>}
        status={status === 'loading' ? 'success' : status}
        error={error}
        actions={selectedProjectId ? undefined : headerActions}
        onRetry={refresh}
      >
        <div className="relative z-10 mx-auto w-full max-w-[1400px] pb-16">
          {selectedProjectId ? (
            <ProjectDetailDrawer
              variant="workspace"
              projectId={selectedProjectId}
              resumeEditorEnabled={isEnabled(ATS_LIVE_EDITOR_FLAG)}
              sourceTaskId={searchParams.get('task') ?? undefined}
              sourceMilestoneId={searchParams.get('milestone') ?? undefined}
              onFocusProject={handleFocus}
              onClose={handleCloseWorkspace}
            />
          ) : (
            <>
              {/* Compact Metrics Strip + Search & Sort Toolbar */}
              {projects.length > 0 && (
                <div className="space-y-4 mb-6">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: 'Projects', value: String(metricsSummary.total), icon: 'folder' as IconName, iconBg: 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200', accent: 'text-dt-text dark:text-slate-100' },
                      { label: 'Active', value: String(metricsSummary.active), icon: 'play' as IconName, iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', accent: 'text-emerald-600 dark:text-emerald-400' },
                      { label: 'Open Tasks', value: String(metricsSummary.openTasks), icon: 'check-circle' as IconName, iconBg: 'bg-[rgba(15,118,110,0.1)] dark:bg-emerald-500/15 text-[#0F766E] dark:text-emerald-400', accent: 'text-[#0F766E] dark:text-emerald-400' },
                      { label: 'Total Stars', value: metricsSummary.totalStars, icon: 'star' as IconName, iconBg: 'bg-amber-500/10 text-amber-500', accent: 'text-amber-600 dark:text-amber-400' },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-2xl bg-white dark:bg-[#16161D] border border-gray-200/80 dark:border-white/10 px-4 py-3.5 flex items-center justify-between gap-3 shadow-xs"
                      >
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-dt-textMuted dark:text-slate-400 block">
                            {stat.label}
                          </span>
                          <span className={`text-xl font-bold tabular-nums mt-0.5 block ${stat.accent}`}>
                            {stat.value}
                          </span>
                        </div>
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${stat.iconBg}`}>
                          <Icon name={stat.icon} size={16} />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4 text-[13px]">
                      <span
                        data-testid="projects-count-label"
                        className="text-dt-textSecondary dark:text-slate-300 font-medium"
                      >
                        <span className="font-bold text-dt-text dark:text-white tabular-nums">
                          {filteredProjects.length}
                        </span>
                        {filteredProjects.length !== projects.length ? ` of ${projects.length}` : ''}{' '}
                        {filteredProjects.length === 1 ? 'project' : 'projects'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Sort Selector */}
                      <div className="flex items-center gap-1.5">
                        <label
                          htmlFor="projects-sort-select"
                          className="text-[11px] font-semibold uppercase tracking-wider text-dt-textMuted dark:text-slate-400"
                        >
                          Sort
                        </label>
                        <select
                          id="projects-sort-select"
                          aria-label="Sort projects"
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as ProjectSort)}
                          className="px-3 py-2 text-[12px] font-semibold text-dt-text dark:text-slate-100 bg-gray-50 dark:bg-[#16161D] border border-gray-200 dark:border-white/10 rounded-xl outline-none focus:border-dt-primary/40 cursor-pointer"
                        >
                          <option value="updatedAt">Updated</option>
                          <option value="stars">Stars</option>
                          <option value="progress">Progress</option>
                          <option value="name">Name</option>
                        </select>
                      </div>

                      {/* Search */}
                      <div className="relative">
                        <Icon
                          name="magnifying-glass"
                          size={14}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-dt-textMuted dark:text-slate-400"
                        />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search projects..."
                          className="w-[220px] pl-8 pr-7 py-2 text-[12px] font-medium text-dt-text dark:text-slate-100 bg-gray-50 dark:bg-[#16161D] border border-gray-200 dark:border-white/10 rounded-xl outline-none focus:border-dt-primary/40 focus:bg-white dark:focus:bg-[#1B1B24] transition-all placeholder:text-dt-textMuted dark:placeholder:text-slate-500"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            aria-label="Clear search"
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-dt-textMuted hover:text-dt-text dark:hover:text-white cursor-pointer"
                          >
                            <Icon name="x-mark" size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Tech stack filter pills */}
              {allTechTags.length > 0 && projects.length > 0 && (
                <div className="flex items-center gap-1.5 mb-6 flex-wrap">
                  <span className="text-[10px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider mr-1">
                    Stack:
                  </span>
                  {techFilter && (
                    <button
                      type="button"
                      onClick={() => setTechFilter(null)}
                      className="px-2 py-0.5 rounded-md text-[10px] font-semibold text-dt-primary dark:text-emerald-300 bg-dt-primary/5 dark:bg-emerald-500/15 border border-dt-primary/10 dark:border-emerald-500/30 hover:bg-dt-primary/10 transition-colors cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                  {allTechTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setTechFilter(techFilter === tag ? null : tag)}
                      className={[
                        'px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-all cursor-pointer',
                        techFilter === tag
                          ? 'text-dt-primary dark:text-emerald-300 bg-dt-primary/10 dark:bg-emerald-500/20 border-dt-primary/20 dark:border-emerald-500/40'
                          : 'text-dt-textSecondary dark:text-slate-300 bg-gray-50 dark:bg-white/[0.05] border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20',
                      ].join(' ')}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              )}

              {/* Empty State */}
              {filteredProjects.length === 0 ? (
                <EmptyState
                  title={projects.length === 0 ? 'No projects yet' : 'No matching projects'}
                  description={
                    projects.length === 0
                      ? 'Create your first project to start tracking your development work.'
                      : "Try adjusting your filters to find what you're looking for."
                  }
                  icon="folder"
                  action={
                    projects.length === 0 && (
                      <button
                        type="button"
                        onClick={() => setShowCreate(true)}
                        className="dt-btn dt-btn-primary dt-btn-md px-6 gap-2 mt-4 dark:bg-none dark:bg-[#10B981] dark:text-[#052E16] dark:hover:bg-[#059669] dark:border dark:border-emerald-400/30"
                      >
                        <Icon name="plus" size={16} className="text-white" />
                        Create Project
                      </button>
                    )
                  }
                />
              ) : viewMode === 'grid' ? (
                /* ─── Project Grid ─── */
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
                  {filteredProjects.map((p, index) => (
                    <ProjectCard
                      key={p.id}
                      project={p}
                      index={index}
                      onDelete={handleDelete}
                      onOpen={handleOpenProject}
                      onEdit={setEditingProject}
                      onFocus={handleFocus}
                      isDeleting={deletingId === p.id}
                    />
                  ))}
                </div>
              ) : viewMode === 'board' ? (
                /* ─── Project Board (Kanban) ─── */
                <React.Suspense
                  fallback={
                    <div className="h-[400px] flex items-center justify-center bg-white dark:bg-[#16161D] border border-gray-200/80 dark:border-white/10 rounded-2xl animate-pulse">
                      <span className="text-xs font-semibold text-dt-textMuted dark:text-slate-400 tracking-wider uppercase">
                        Loading Board View…
                      </span>
                    </div>
                  }
                >
                  <ProjectBoardView
                    projects={filteredProjects}
                    onOpen={handleOpenProject}
                    onEdit={setEditingProject}
                    onFocus={handleFocus}
                    onDelete={handleDelete}
                    deletingId={deletingId}
                  />
                </React.Suspense>
              ) : (
                /* ─── Project List ─── */
                <ProjectListView
                  projects={filteredProjects}
                  onOpen={handleOpenProject}
                  onEdit={setEditingProject}
                  onFocus={handleFocus}
                  onDelete={handleDelete}
                  deletingId={deletingId}
                />
              )}
            </>
          )}
        </div>
      </PageShell>

      {/* ─── Create / Edit Modal ─── */}
      <ProjectFormModal
        open={createOpen || Boolean(editingProject)}
        mode={editingProject ? 'edit' : 'create'}
        initialValues={modalInitialValues}
        onClose={handleCloseModal}
        onSubmit={async (payload) => {
          if (editingProject) {
            await updateProject(editingProject.id, payload as ApiProjectUpdatePayload);
          } else {
            await createProject(payload as ApiProjectCreatePayload);
          }
        }}
      />

      {/* ─── Delete Confirmation Modal ─── */}
      <ConfirmationModal
        isOpen={deleteConfirmOpen}
        title="Delete Project"
        message="Are you sure you want to permanently delete this project? All associated tasks, activity logs, and settings will be permanently lost."
        confirmLabel="Delete Project"
        cancelLabel="Keep Project"
        type="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          setDeleteConfirmOpen(false);
          setProjectToDelete(null);
        }}
      />
    </div>
  );
};

export default ProjectsPage;
