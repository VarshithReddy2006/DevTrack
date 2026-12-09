// ============================================================================
// ProjectDetailDrawer.tsx — Slide-out drawer for project details, tasks & milestones
// ============================================================================

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragStartEvent,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Icon, type IconName } from '../../../components/shared/Icon';
import { useProjectDetail } from '../../../hooks/useProjectsData';
import { useDialogFocus } from '../../../components/ui/useDialogFocus';
import { createProjectTask, updateProjectTask } from '../../../services/projectsService';
import { TaskDetailDrawer } from './TaskDetailDrawer';
import { ProjectFormModal } from './ProjectFormModal';
import { ActivityFeed } from './ActivityFeed';
import { useUIStore } from '../../../store/uiStore';
import { getProjectStatusMeta } from '../utils/projectProgress';
import type { ProjectTaskVM, ProjectDetailVM, ProjectMilestoneVM } from '../../../types/vm.types';
import type {
  ApiProject,
  ApiProjectMilestoneCreatePayload,
  ApiProjectMilestoneUpdatePayload,
  ApiProjectTask,
  ApiProjectUpdatePayload,
} from '../../../types/api.types';

/* ─── Types ─── */
type TaskColumn = 'todo' | 'in_progress' | 'review' | 'done';
type DrawerTab = 'overview' | 'tasks' | 'milestones' | 'activity';

interface ProjectDetailDrawerProps {
  projectId: string | null;
  onClose: () => void;
  variant?: 'drawer' | 'workspace';
  onFocusProject?: (projectId: string) => void;
  resumeEditorEnabled?: boolean;
  sourceTaskId?: string;
  sourceMilestoneId?: string;
}

const QUICK_STATUSES: { value: ApiProject['status']; label: string }[] = [
  { value: 'planning', label: 'Planning' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'on_hold', label: 'On Hold' },
];

/* ─── Column Config ─── */
const COLUMNS: { key: TaskColumn; label: string; color: string; bgColor: string; icon: IconName }[] = [
  { key: 'todo', label: 'To Do', color: 'text-gray-500 dark:text-slate-400', bgColor: 'bg-gray-100 dark:bg-white/10', icon: 'circle' },
  { key: 'in_progress', label: 'In Progress', color: 'text-blue-600 dark:text-blue-400', bgColor: 'bg-blue-50 dark:bg-blue-500/15', icon: 'clock' },
  { key: 'review', label: 'Review', color: 'text-amber-600 dark:text-amber-400', bgColor: 'bg-amber-50 dark:bg-amber-500/15', icon: 'eye' },
  { key: 'done', label: 'Done', color: 'text-emerald-600 dark:text-emerald-400', bgColor: 'bg-emerald-50 dark:bg-emerald-500/15', icon: 'check-circle' },
];

const PRIORITY_CONFIG: Record<string, { color: string; bg: string }> = {
  critical: { color: 'text-red-600 dark:text-red-300', bg: 'bg-red-50 dark:bg-red-500/15 border-red-200 dark:border-red-500/30' },
  high: { color: 'text-orange-600 dark:text-orange-300', bg: 'bg-orange-50 dark:bg-orange-500/15 border-orange-200 dark:border-orange-500/30' },
  medium: { color: 'text-amber-600 dark:text-amber-300', bg: 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30' },
  low: { color: 'text-gray-500 dark:text-slate-300', bg: 'bg-gray-50 dark:bg-white/[0.06] border-gray-200 dark:border-white/10' },
};

/* ─── Helper: normalize status label → column key ─── */
function toColumnKey(statusLabel: string): TaskColumn {
  const normalized = statusLabel.toLowerCase().replace(/\s+/g, '_');
  if (['todo', 'in_progress', 'review', 'done'].includes(normalized)) {
    return normalized as TaskColumn;
  }
  return 'todo';
}

/* ─── Inline Task Creator ─── */
const InlineTaskCreator: React.FC<{
  projectId: string;
  status: TaskColumn;
  onCreated: () => void;
}> = ({ projectId, status, onCreated }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  const handleSubmit = async () => {
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await createProjectTask(projectId, {
        title: title.trim(),
        description: '',
        status,
        priority,
        labels: [],
        dueDate: null,
        assigneeId: null,
        milestoneId: null,
      });
      setTitle('');
      setPriority('medium');
      setIsOpen(false);
      onCreated();
    } catch {
      // handled
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') void handleSubmit();
    if (e.key === 'Escape') {
      e.stopPropagation();
      setIsOpen(false);
      setTitle('');
      setPriority('medium');
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="w-full py-2 text-[12px] font-medium text-dt-textMuted dark:text-slate-400 hover:text-dt-primary dark:hover:text-emerald-300 border border-dashed border-gray-200 dark:border-white/10 hover:border-dt-primary/30 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5"
      >
        <Icon name="plus" size={12} />
        Add task
      </button>
    );
  }

  return (
    <div className="border border-dt-primary/25 dark:border-emerald-500/30 rounded-lg p-2.5 bg-white dark:bg-[#1B1B24] shadow-sm space-y-2">
      <input
        ref={inputRef}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Task title..."
        className="w-full text-[13px] font-medium text-dt-text dark:text-slate-100 bg-transparent outline-none placeholder:text-dt-textMuted dark:placeholder:text-slate-500"
        disabled={saving}
      />
      <div className="flex items-center justify-between gap-2">
        <select
          aria-label="New task priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
          disabled={saving}
          className="text-[11px] font-semibold text-dt-textSecondary dark:text-slate-200 bg-gray-50 dark:bg-white/[0.06] border border-gray-200 dark:border-white/10 rounded-md px-2 py-1 outline-none cursor-pointer"
        >
          <option value="low">Low</option>
          <option value="medium">Med</option>
          <option value="high">High</option>
        </select>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              setTitle('');
              setPriority('medium');
            }}
            className="px-2 py-1 text-[11px] font-medium text-dt-textSecondary dark:text-slate-300 hover:text-dt-text rounded-md hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={!title.trim() || saving}
            className="px-2.5 py-1 text-[11px] font-semibold text-white bg-dt-primary dark:bg-[#10B981] dark:text-[#052E16] rounded-md hover:bg-dt-primary/90 dark:hover:bg-[#059669] disabled:opacity-40 transition-colors cursor-pointer"
          >
            {saving ? '...' : 'Add'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ─── Sortable Task Card (DnD-enabled) ─── */
const SortableTaskCard: React.FC<{
  task: ProjectTaskVM;
  onEdit: (task: ProjectTaskVM) => void;
}> = React.memo(({ task, onEdit }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, data: { task } });

  const priority = PRIORITY_CONFIG[task.priorityLabel.toLowerCase()] || PRIORITY_CONFIG.medium;

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onEdit(task)}
      className={[
        'bg-white dark:bg-[#16161D] border border-gray-200 dark:border-white/10 rounded-xl p-3 cursor-grab active:cursor-grabbing',
        'hover:border-dt-primary/25 dark:hover:border-emerald-400/30 hover:shadow-sm transition-all duration-150 group/task',
        isDragging ? 'shadow-lg ring-2 ring-dt-primary/20' : '',
      ].join(' ')}
    >
      <p className="text-[13px] font-medium text-dt-text dark:text-slate-100 leading-snug line-clamp-2 mb-2">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onEdit(task);
          }}
          onKeyDown={(event) => {
            if (event.key === ' ' || event.key === 'Enter') event.stopPropagation();
          }}
          className="text-left focus-visible:outline-2 focus-visible:outline-dt-primary"
        >
          {task.title}
        </button>
      </p>

      <div className="flex items-center gap-2 flex-wrap">
        <span
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${priority.bg} ${priority.color}`}
        >
          <Icon name={task.priorityIcon as IconName} size={9} />
          {task.priorityLabel}
        </span>
        {task.dueDate && (
          <span
            className={`text-[10px] font-medium ${
              task.isOverdue ? 'text-red-500 dark:text-rose-400' : 'text-dt-textMuted dark:text-slate-400'
            }`}
          >
            {task.dueDate}
          </span>
        )}
        {task.labels.slice(0, 2).map((label) => (
          <span
            key={label}
            className="px-1.5 py-0.5 rounded text-[9px] font-medium text-dt-textSecondary dark:text-slate-300 bg-gray-100 dark:bg-white/[0.08]"
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
});

/* ─── Static Task Card (for DragOverlay) ─── */
const TaskCardOverlay: React.FC<{ task: ProjectTaskVM }> = ({ task }) => {
  const priority = PRIORITY_CONFIG[task.priorityLabel.toLowerCase()] || PRIORITY_CONFIG.medium;
  return (
    <div className="bg-white dark:bg-[#1B1B24] border border-dt-primary/30 rounded-xl p-3 shadow-xl ring-2 ring-dt-primary/10 rotate-[2deg] scale-105 w-[160px]">
      <p className="text-[13px] font-medium text-dt-text dark:text-slate-100 leading-snug line-clamp-2 mb-2">
        {task.title}
      </p>
      <span
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${priority.bg} ${priority.color}`}
      >
        {task.priorityLabel}
      </span>
    </div>
  );
};

/* ─── Droppable Column ─── */
const DroppableColumn: React.FC<{
  column: typeof COLUMNS[number];
  tasks: ProjectTaskVM[];
  projectId: string;
  onRefresh: () => void;
  onEditTask: (task: ProjectTaskVM) => void;
}> = ({ column, tasks, projectId, onRefresh, onEditTask }) => {
  const { setNodeRef } = useSortable({
    id: `column-${column.key}`,
    data: { type: 'column', column: column.key },
  });

  return (
    <div
      ref={setNodeRef}
      className="flex flex-col gap-2.5 rounded-2xl border border-gray-200/75 dark:border-white/[0.08] bg-gray-50/70 dark:bg-white/[0.025] p-3"
    >
      <div className="flex items-center gap-2 px-1">
        <div className={`w-6 h-6 rounded-lg ${column.bgColor} flex items-center justify-center`}>
          <Icon name={column.icon} size={12} className={column.color} />
        </div>
        <span className="text-[11px] font-bold text-dt-text dark:text-slate-200 uppercase tracking-wider">
          {column.label}
        </span>
        <span className="ml-auto rounded-full bg-white dark:bg-white/[0.08] border border-gray-200/70 dark:border-white/10 px-2 py-0.5 text-[10px] font-bold text-dt-textMuted dark:text-slate-300 tabular-nums">
          {tasks.length}
        </span>
      </div>

      <SortableContext
        items={tasks.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
        id={column.key}
      >
        <div className="flex flex-col gap-2 min-h-[44px] transition-colors">
          {tasks.length === 0 ? (
            <p className="text-[11px] text-dt-textMuted/70 dark:text-slate-500 text-center py-3 px-2">
              No tasks
            </p>
          ) : (
            tasks.map((task) => (
              <SortableTaskCard key={task.id} task={task} onEdit={onEditTask} />
            ))
          )}
        </div>
      </SortableContext>

      <InlineTaskCreator projectId={projectId} status={column.key} onCreated={onRefresh} />
    </div>
  );
};

/* ─── Task Board (DnD Kanban) + Non-Stacked In-Drawer Task Editor ─── */
const TaskBoard: React.FC<{
  tasks: ProjectTaskVM[];
  projectId: string;
  editingTask: ProjectTaskVM | null;
  onSelectTask: (task: ProjectTaskVM | null) => void;
  onRefresh: () => void;
  variant?: 'drawer' | 'workspace';
}> = ({ tasks, projectId, editingTask, onSelectTask, onRefresh, variant = 'drawer' }) => {
  const [activeTask, setActiveTask] = useState<ProjectTaskVM | null>(null);
  const [localTasks, setLocalTasks] = useState<ProjectTaskVM[]>(tasks);
  const addToast = useUIStore((s) => s.addToast);

  useEffect(() => {
    setLocalTasks(tasks);
  }, [tasks]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  const groupedTasks = useMemo(() => {
    const groups: Record<TaskColumn, ProjectTaskVM[]> = {
      todo: [],
      in_progress: [],
      review: [],
      done: [],
    };
    for (const task of localTasks) {
      const col = toColumnKey(task.statusLabel);
      groups[col].push(task);
    }
    return groups;
  }, [localTasks]);

  const handleDragStart = (event: DragStartEvent) => {
    const task = event.active.data.current?.task as ProjectTaskVM | undefined;
    if (task) setActiveTask(task);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveTask(null);
    const { active, over } = event;
    if (!over) return;

    const draggedTask = active.data.current?.task as ProjectTaskVM | undefined;
    if (!draggedTask) return;

    let targetColumn: TaskColumn | null = null;
    if (over.data.current?.type === 'column') {
      targetColumn = over.data.current.column as TaskColumn;
    } else if (over.data.current?.task) {
      const overTask = over.data.current.task as ProjectTaskVM;
      targetColumn = toColumnKey(overTask.statusLabel);
    } else if (typeof over.id === 'string' && over.id.startsWith('column-')) {
      targetColumn = over.id.replace('column-', '') as TaskColumn;
    }

    if (!targetColumn) return;

    const currentColumn = toColumnKey(draggedTask.statusLabel);
    if (currentColumn === targetColumn) return;

    const previousTasks = [...localTasks];
    const labelMapping: Record<TaskColumn, string> = {
      todo: 'Todo',
      in_progress: 'In progress',
      review: 'Review',
      done: 'Done',
    };
    const colorMapping: Record<TaskColumn, string> = {
      todo: '#6B7280',
      in_progress: '#3B82F6',
      review: '#0F766E',
      done: '#10B981',
    };
    const iconMapping: Record<TaskColumn, string> = {
      todo: 'circle',
      in_progress: 'clock',
      review: 'eye',
      done: 'check-circle',
    };

    setLocalTasks(
      localTasks.map((t) =>
        t.id === draggedTask.id
          ? {
              ...t,
              statusLabel: labelMapping[targetColumn!],
              statusColor: colorMapping[targetColumn!],
              statusIcon: iconMapping[targetColumn!],
            }
          : t
      )
    );

    try {
      await updateProjectTask(projectId, draggedTask.id, {
        status: targetColumn as ApiProjectTask['status'],
      });
      onRefresh();
    } catch {
      setLocalTasks(previousTasks);
      addToast({
        type: 'error',
        title: 'Failed to update task status',
        message: 'Could not sync status change with server.',
        duration: 4000,
      });
    }
  };

  if (editingTask) {
    return (
      <TaskDetailDrawer
        variant="inline"
        task={editingTask}
        projectId={projectId}
        onClose={() => onSelectTask(null)}
        onUpdated={onRefresh}
      />
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div
        className={
          variant === 'workspace'
            ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start'
            : 'grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start'
        }
      >
        {COLUMNS.map((col) => (
          <div key={col.key} className="min-w-0">
            <DroppableColumn
              column={col}
              tasks={groupedTasks[col.key]}
              projectId={projectId}
              onRefresh={onRefresh}
              onEditTask={(t) => onSelectTask(t)}
            />
          </div>
        ))}
      </div>

      <DragOverlay dropAnimation={null}>
        {activeTask && <TaskCardOverlay task={activeTask} />}
      </DragOverlay>
    </DndContext>
  );
};

/* ─── Interactive Milestone Timeline & CRUD ─── */
const MilestoneTimeline: React.FC<{
  detail: ProjectDetailVM;
  sourceMilestoneId?: string;
  onCreateMilestone: (payload: ApiProjectMilestoneCreatePayload) => Promise<void>;
  onUpdateMilestone: (milestoneId: string, payload: ApiProjectMilestoneUpdatePayload) => Promise<void>;
  onDeleteMilestone: (milestoneId: string) => Promise<void>;
}> = ({ detail, sourceMilestoneId, onCreateMilestone, onUpdateMilestone, onDeleteMilestone }) => {
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [milestoneError, setMilestoneError] = useState<string | null>(null);
  const sourceMilestone = useRef<HTMLDivElement>(null);
  useEffect(() => { sourceMilestone.current?.scrollIntoView?.({ block: 'nearest' }); }, [sourceMilestoneId]);

  const completedCount = detail.milestones.filter((m) => m.status === 'completed').length;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    setMilestoneError(null);
    try {
      await onCreateMilestone({
        title: title.trim(),
        description: description.trim(),
        dueDate: dueDate ? `${dueDate}T00:00:00.000Z` : null,
      });
      setTitle('');
      setDueDate('');
      setDescription('');
      setFormOpen(false);
    } catch (err) {
      const msg =
        err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
          ? err.message
          : 'Failed to create milestone.';
      setMilestoneError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (milestone: ProjectMilestoneVM) => {
    if (busyId) return;
    setBusyId(milestone.id);
    setMilestoneError(null);
    try {
      await onUpdateMilestone(milestone.id, {
        status: milestone.status === 'completed' ? 'pending' : 'completed',
      });
    } catch {
      setMilestoneError('Failed to update milestone status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (milestoneId: string) => {
    if (busyId) return;
    setBusyId(milestoneId);
    setMilestoneError(null);
    try {
      await onDeleteMilestone(milestoneId);
    } catch {
      setMilestoneError('Failed to delete milestone.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-dt-textMuted dark:text-slate-400">
            Milestones
          </h3>
          <span className="rounded-md bg-gray-100 dark:bg-white/[0.08] px-2 py-0.5 text-[11px] font-semibold text-dt-textSecondary dark:text-slate-300 tabular-nums">
            {completedCount}/{detail.milestones.length} completed
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormOpen((v) => !v);
            setMilestoneError(null);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-dt-primary dark:bg-[#10B981] dark:text-[#052E16] px-3 py-1.5 text-xs font-semibold text-white hover:bg-dt-primary/90 dark:hover:bg-[#059669] transition-colors cursor-pointer"
        >
          <Icon name={formOpen ? 'x-mark' : 'plus'} size={13} />
          {formOpen ? 'Close Form' : 'Add Milestone'}
        </button>
      </div>

      {milestoneError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-rose-500/30 bg-red-50 dark:bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-red-700 dark:text-rose-300"
        >
          {milestoneError}
        </div>
      )}

      {/* Inline Milestone Creation Form */}
      {formOpen && (
        <form
          onSubmit={handleCreate}
          data-testid="milestone-create-form"
          className="rounded-xl border border-dt-primary/25 dark:border-emerald-500/30 bg-gray-50/70 dark:bg-white/[0.04] p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="milestone-title-input"
                className="text-[11px] font-semibold text-dt-text dark:text-slate-200 mb-1 block"
              >
                Title
              </label>
              <input
                id="milestone-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. v1.0 Public Launch"
                required
                className="dt-input w-full dark:bg-[#191922] dark:border-white/10 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="milestone-due-input"
                className="text-[11px] font-semibold text-dt-text dark:text-slate-200 mb-1 block"
              >
                Due Date
              </label>
              <input
                id="milestone-due-input"
                type="date"
                aria-label="Milestone due date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="dt-input w-full dark:bg-[#191922] dark:border-white/10 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="milestone-desc-input"
              className="text-[11px] font-semibold text-dt-text dark:text-slate-200 mb-1 block"
            >
              Description
            </label>
            <textarea
              id="milestone-desc-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Deliverables, scope, or acceptance criteria..."
              className="dt-input w-full resize-none dark:bg-[#191922] dark:border-white/10 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-dt-textSecondary dark:text-slate-300 hover:bg-gray-200/70 dark:hover:bg-white/10 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim() || submitting}
              className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-dt-primary dark:bg-[#10B981] dark:text-[#052E16] hover:bg-dt-primary/90 dark:hover:bg-[#059669] disabled:opacity-40 cursor-pointer"
            >
              {submitting ? 'Creating…' : 'Create Milestone'}
            </button>
          </div>
        </form>
      )}

      {/* Milestones List or Empty State */}
      {detail.milestones.length === 0 ? (
        <div className="text-center py-10 rounded-xl border border-dashed border-gray-200 dark:border-white/10">
          <Icon name="flag" size={28} className="text-dt-textMuted/40 mx-auto mb-2.5" />
          <p className="text-sm font-medium text-dt-textMuted dark:text-slate-300">
            No milestones yet
          </p>
          <p className="text-xs text-dt-textMuted/70 dark:text-slate-400 mt-1">
            Add milestones to organize releases and track project delivery.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {detail.milestones.map((milestone) => {
            const isCompleted = milestone.status === 'completed';
            const isBusy = busyId === milestone.id;

            return (
              <div
                key={milestone.id}
                ref={milestone.id === sourceMilestoneId ? sourceMilestone : undefined}
                className={[
                  'rounded-xl border p-4 transition-colors',
                  milestone.id === sourceMilestoneId ? 'ring-2 ring-emerald-500' : '',
                  isCompleted
                    ? 'border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/30 dark:bg-emerald-500/[0.06]'
                    : 'border-gray-200 dark:border-white/10 bg-white dark:bg-[#16161D]',
                ].join(' ')}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={isCompleted}
                    disabled={isBusy}
                    onChange={() => void handleToggle(milestone)}
                    aria-label={`Mark ${milestone.title} completed`}
                    className="mt-1 h-4 w-4 rounded border-gray-300 dark:border-white/20 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap min-w-0">
                        <h4
                          className={`text-[14px] font-semibold ${
                            isCompleted
                              ? 'line-through text-dt-textMuted dark:text-slate-400'
                              : 'text-dt-text dark:text-slate-100'
                          }`}
                        >
                          {milestone.title}
                        </h4>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                            isCompleted
                              ? 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-500/15 dark:border-emerald-500/30'
                              : 'text-teal-700 bg-teal-50 border-teal-200 dark:text-teal-300 dark:bg-teal-500/15 dark:border-teal-500/30'
                          }`}
                        >
                          {milestone.statusLabel}
                        </span>
                        {milestone.isOverdue && (
                          <span className="text-[10px] font-bold text-red-600 dark:text-rose-400 uppercase tracking-wider">
                            Overdue
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(milestone.id)}
                        aria-label={`Delete milestone ${milestone.title}`}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 dark:hover:text-rose-400 hover:bg-red-50 dark:hover:bg-rose-500/15 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                      >
                        <Icon name="trash" size={14} />
                      </button>
                    </div>

                    {milestone.description && (
                      <p className="text-xs text-dt-textSecondary dark:text-slate-300 mt-1 leading-relaxed">
                        {milestone.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 mt-2.5">
                      <span className="text-[11px] font-medium text-dt-textMuted dark:text-slate-400">
                        {milestone.progressLabel}
                      </span>
                      {milestone.dueDate && (
                        <span
                          className={`text-[11px] font-medium ${
                            milestone.isOverdue
                              ? 'text-red-600 dark:text-rose-400'
                              : 'text-dt-textMuted dark:text-slate-400'
                          }`}
                        >
                          Due {milestone.dueDate}
                        </span>
                      )}
                    </div>

                    <div className="h-1.5 w-full max-w-[240px] bg-gray-100 dark:bg-white/10 rounded-full overflow-hidden mt-2">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isCompleted ? 'bg-emerald-500' : 'bg-dt-primary'
                        }`}
                        style={{ width: `${milestone.progress}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ─── Overview Tab ─── */
const OverviewTab: React.FC<{
  detail: ProjectDetailVM;
  variant?: 'drawer' | 'workspace';
  onNavigateTab?: (tab: DrawerTab) => void;
}> = ({ detail, variant = 'drawer', onNavigateTab }) => {
  const statusMeta = getProjectStatusMeta(detail.status);
  const completedMilestones = detail.milestones.filter((m) => m.status === 'completed').length;
  const milestonePct =
    detail.milestones.length > 0
      ? Math.round((completedMilestones / detail.milestones.length) * 100)
      : 0;
  const isWorkspace = variant === 'workspace';
  const hasGitHub = isGitHubRepository(detail.repoUrl);
  const needsInitialSync =
    hasGitHub &&
    !detail.lastCommit &&
    detail.stars === '0' &&
    detail.forks === '0' &&
    detail.totalCommits === '0';

  const summaryColumn = (
    <div className="space-y-5">
      {/* Description Card (full untruncated text) */}
      <div className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-gray-50/40 dark:bg-white/[0.025] p-5">
        <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
          <h4 className="text-[11px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider">
            Project Overview
          </h4>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border ${statusMeta.badgeClasses}`}
          >
            {statusMeta.label}
          </span>
        </div>
        <p className="text-[14px] text-dt-textSecondary dark:text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
          {detail.description?.trim() || 'No project description provided yet. Click Edit Project to add goals, architecture notes, or scope.'}
        </p>
      </div>

      {/* Execution & Delivery Progress */}
      <div className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white dark:bg-[#16161D] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-[11px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider">
            Delivery Progress
          </h4>
          {onNavigateTab && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('tasks')}
                className="text-[11px] font-semibold text-dt-primary dark:text-emerald-300 hover:underline cursor-pointer"
              >
                Open Board →
              </button>
              <span className="text-gray-300 dark:text-white/15">·</span>
              <button
                type="button"
                onClick={() => onNavigateTab('milestones')}
                className="text-[11px] font-semibold text-dt-primary dark:text-emerald-300 hover:underline cursor-pointer"
              >
                Roadmap →
              </button>
            </div>
          )}
        </div>

        {detail.tasksProgress ? (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-dt-text dark:text-slate-200">
                Task Completion
              </span>
              <span className="text-xs font-bold text-dt-primary dark:text-emerald-300 tabular-nums">
                {detail.tasksProgress.completed}/{detail.tasksProgress.total} done ({detail.tasksProgress.percent}%)
              </span>
            </div>
            <div className="h-2 w-full bg-gray-100 dark:bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-dt-primary transition-all duration-500"
                style={{ width: `${detail.tasksProgress.percent}%` }}
              />
            </div>
          </div>
        ) : (
          <p className="text-xs text-dt-textMuted dark:text-slate-400">
            No tasks tracked yet — break down implementation steps in the Tasks tab.
          </p>
        )}

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold text-dt-text dark:text-slate-200">
              Milestones
            </span>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-300 tabular-nums">
              {completedMilestones}/{detail.milestones.length} completed ({milestonePct}%)
            </span>
          </div>
          <div className="h-2 w-full bg-gray-100 dark:bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${milestonePct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Tech Stack */}
      {detail.techStack.length > 0 && (
        <div className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white dark:bg-[#16161D] p-5">
          <h4 className="text-[11px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider mb-3">
            Tech Stack
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {detail.techStack.map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-white/[0.06] border border-gray-200/70 dark:border-white/10 text-[11px] font-semibold text-dt-textSecondary dark:text-slate-200"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const telemetryColumn = (
    <div className="space-y-5">
      {/* Repository Telemetry */}
      <div className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white dark:bg-[#16161D] p-5 space-y-3.5">
        <h4 className="text-[11px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider">
          Repository Telemetry
        </h4>

        <div className="grid grid-cols-2 gap-2.5">
          {[
            { label: 'Stars', value: detail.stars, icon: 'star' as IconName, color: 'text-amber-500' },
            { label: 'Forks', value: detail.forks, icon: 'git-branch' as IconName, color: 'text-dt-primary dark:text-emerald-400' },
            { label: 'Commits', value: detail.totalCommits, icon: 'git-commit' as IconName, color: 'text-emerald-500' },
            { label: 'Issues', value: detail.openIssues, icon: 'exclamation-circle' as IconName, color: 'text-rose-500' },
          ].map((m) => (
            <div
              key={m.label}
              className="flex flex-col gap-1 p-3 rounded-xl bg-gray-50/80 dark:bg-white/[0.04] border border-gray-100 dark:border-white/[0.06]"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider">
                  {m.label}
                </span>
                <Icon name={m.icon} size={12} className={m.color} />
              </div>
              <span className="text-[16px] font-bold text-dt-text dark:text-slate-100 tabular-nums">
                {m.value}
              </span>
            </div>
          ))}
        </div>

        {needsInitialSync && (
          <p className="text-[11px] text-dt-textMuted dark:text-slate-400 leading-snug">
            Not synced yet — use <span className="font-semibold">Sync from GitHub</span> above to fetch live commit &amp; star metrics.
          </p>
        )}

        {detail.lastCommitMsg && (
          <div className="rounded-xl bg-gray-50/80 dark:bg-white/[0.04] border border-gray-100 dark:border-white/[0.06] px-3 py-2 text-[11px] text-dt-textSecondary dark:text-slate-300">
            <span className="font-semibold text-dt-textMuted dark:text-slate-400 block text-[10px] uppercase tracking-wider mb-0.5">
              Latest Commit
            </span>
            <span className="line-clamp-2">{detail.lastCommitMsg}</span>
          </div>
        )}
      </div>

      {/* Links & Timeline */}
      <div className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white dark:bg-[#16161D] p-5 space-y-3.5">
        <h4 className="text-[11px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider">
          Links &amp; Details
        </h4>

        <div className="flex items-center gap-2 flex-wrap">
          {detail.repoUrl && (
            <a
              href={detail.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gray-50 dark:bg-white/[0.06] hover:bg-gray-100 dark:hover:bg-white/10 border border-gray-200 dark:border-white/10 text-[12px] font-semibold text-dt-textSecondary dark:text-slate-200 hover:text-dt-text transition-all"
            >
              <Icon name="github" size={14} />
              Repository
            </a>
          )}
          {detail.liveUrl && (
            <a
              href={detail.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-dt-primary/5 dark:bg-emerald-500/15 hover:bg-dt-primary/10 dark:hover:bg-emerald-500/25 border border-dt-primary/15 dark:border-emerald-500/30 text-[12px] font-semibold text-dt-primary dark:text-emerald-300 transition-all"
            >
              <Icon name="external-link" size={14} />
              Live Site
            </a>
          )}
          {!detail.repoUrl && !detail.liveUrl && (
            <p className="text-xs text-dt-textMuted dark:text-slate-400">
              No repository or live URL attached yet.
            </p>
          )}
        </div>

        <div className="pt-2 border-t border-gray-100 dark:border-white/10 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-dt-textMuted dark:text-slate-400">
          <span>Created {detail.createdFormatted}</span>
          <span>Updated {detail.updatedFormatted}</span>
          <span className="capitalize">{detail.visibility}</span>
        </div>
      </div>
    </div>
  );

  if (isWorkspace) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 min-w-0">{summaryColumn}</div>
        <div className="lg:col-span-4 min-w-0">{telemetryColumn}</div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {summaryColumn}
      {telemetryColumn}
    </div>
  );
};

function isGitHubRepository(repoUrl: string | null | undefined): boolean {
  if (!repoUrl) return false;
  try {
    const url = new URL(repoUrl);
    const [owner, repo, ...rest] = url.pathname.split('/').filter(Boolean);
    const name = repo?.replace(/\.git$/i, '');
    return (
      url.origin === 'https://github.com' &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      rest.length === 0 &&
      Boolean(
        owner &&
          /^[A-Za-z0-9-]{1,39}$/.test(owner) &&
          name &&
          /^[A-Za-z0-9._-]+$/.test(name) &&
          name !== '.' &&
          name !== '..'
      )
    );
  } catch {
    return false;
  }
}

/* ─── Main Drawer / Inline Workspace Component ─── */
export const ProjectDetailDrawer: React.FC<ProjectDetailDrawerProps> = ({
  projectId,
  onClose,
  variant = 'drawer',
  onFocusProject,
  resumeEditorEnabled,
  sourceTaskId,
  sourceMilestoneId,
}) => {
  const {
    data: detail,
    status,
    error,
    refresh,
    syncRepository,
    updateProjectDetails,
    deleteCurrentProject,
    createMilestone,
    updateMilestone,
    deleteMilestone,
  } = useProjectDetail(projectId);

  const [activeTab, setActiveTab] = useState<DrawerTab>('overview');
  const [editingTask, setEditingTask] = useState<ProjectTaskVM | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingProject, setDeletingProject] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);

  const [syncingRepo, setSyncingRepo] = useState(false);
  const [repoSynced, setRepoSynced] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const syncInFlightRef = useRef(false);
  const openedTask = useRef<string | undefined>(undefined);

  const handleEscapeOrClose = useCallback(() => {
    if (editModalOpen) {
      setEditModalOpen(false);
      return;
    }
    onClose();
  }, [editModalOpen, onClose]);

  const drawerRef = useDialogFocus<HTMLDivElement>(handleEscapeOrClose);

  useEffect(() => {
    setActiveTab(sourceTaskId ? 'tasks' : sourceMilestoneId ? 'milestones' : 'overview');
    setEditingTask(null);
    openedTask.current = undefined;
    setConfirmDeleteOpen(false);
    setSyncingRepo(false);
    setRepoSynced(false);
    setSyncError(null);
  }, [projectId, sourceTaskId, sourceMilestoneId]);

  useEffect(() => {
    if (!sourceTaskId || detail?.id !== projectId || openedTask.current === sourceTaskId) return;
    const task = detail?.tasks.find(item => item.id === sourceTaskId);
    if (task) {
      setEditingTask(task);
      openedTask.current = sourceTaskId;
    }
  }, [detail, projectId, sourceTaskId, sourceMilestoneId]);

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) onClose();
    },
    [onClose]
  );

  const handleSync = async () => {
    if (syncInFlightRef.current || status === 'loading') return;
    syncInFlightRef.current = true;
    setSyncingRepo(true);
    setRepoSynced(false);
    setSyncError(null);
    try {
      await syncRepository();
      setRepoSynced(true);
    } catch (cause) {
      const message =
        cause && typeof cause === 'object' && 'message' in cause && typeof cause.message === 'string'
          ? cause.message
          : 'GitHub repository sync failed.';
      setSyncError(message);
    } finally {
      syncInFlightRef.current = false;
      setSyncingRepo(false);
    }
  };

  const handleQuickStatusChange = async (nextStatus: ApiProject['status']) => {
    if (!detail || detail.status === nextStatus || statusUpdating) return;
    setStatusUpdating(true);
    try {
      await updateProjectDetails({ status: nextStatus });
    } catch {
      // handled
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleDeleteProject = async () => {
    if (deletingProject) return;
    setDeletingProject(true);
    try {
      await deleteCurrentProject();
      setConfirmDeleteOpen(false);
      onClose();
    } catch {
      setDeletingProject(false);
    }
  };

  const tabs: { key: DrawerTab; label: string; icon: IconName }[] = [
    { key: 'overview', label: 'Overview', icon: 'chart-bar' },
    { key: 'tasks', label: 'Tasks', icon: 'clipboard-document-list' },
    { key: 'milestones', label: 'Milestones', icon: 'flag' },
    { key: 'activity', label: 'Activity', icon: 'clock' },
  ];

  const isRefreshing = status === 'loading';
  const refreshError = status === 'error' ? error : null;
  const isWorkspace = variant === 'workspace';

  if (!projectId) return null;

  const subtitleText = detail
    ? detail.lastCommit
      ? `${detail.language ? `${detail.language} · ` : ''}Last commit ${detail.lastCommit}`
      : isGitHubRepository(detail.repoUrl)
      ? `${detail.language ? `${detail.language} · ` : ''}GitHub repo linked`
      : `${detail.language ? `${detail.language} · ` : ''}Updated ${detail.updatedFormatted}`
    : '';

  const workspaceBody = (
    <>
      {status === 'loading' && !detail && (
        <div className="flex-1 flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-dt-primary/30 border-t-dt-primary rounded-full animate-spin" />
        </div>
      )}

      {detail && (
        <>
          {/* Workspace / Drawer Header */}
          <div className="px-6 py-4 border-b border-gray-100 dark:border-white/10 space-y-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="min-w-0 flex-1">
                {isWorkspace && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-dt-textMuted dark:text-slate-400 hover:text-dt-text dark:hover:text-white mb-2 cursor-pointer transition-colors"
                  >
                    <Icon name="arrow-left" size={13} />
                    All Projects
                  </button>
                )}
                <h2 className="text-[20px] sm:text-[22px] font-bold text-dt-text dark:text-slate-100 tracking-tight truncate">
                  {detail.name}
                </h2>
                <p className="text-[12px] text-dt-textMuted dark:text-slate-400 mt-0.5">
                  {subtitleText}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                {onFocusProject && (
                  <button
                    type="button"
                    onClick={() => onFocusProject(detail.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-dt-primary/25 dark:border-emerald-500/30 bg-dt-primary/8 dark:bg-emerald-500/15 hover:bg-dt-primary/15 dark:hover:bg-emerald-500/25 px-3 py-1.5 text-xs font-semibold text-dt-primary dark:text-emerald-300 transition-colors cursor-pointer"
                  >
                    <Icon name="play" size={12} />
                    Focus Sprint
                  </button>
                )}

                {isGitHubRepository(detail.repoUrl) && (
                  <button
                    type="button"
                    disabled={syncingRepo || isRefreshing}
                    onClick={() => void handleSync()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.06] hover:bg-gray-100 dark:hover:bg-white/10 px-3 py-1.5 text-xs font-semibold text-dt-text dark:text-slate-200 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Icon name="github" size={13} />
                    {syncingRepo
                      ? 'Syncing from GitHub…'
                      : isRefreshing
                      ? 'Refreshing project…'
                      : 'Sync from GitHub'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setEditModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.06] hover:bg-gray-50 dark:hover:bg-white/10 px-3 py-1.5 text-xs font-semibold text-dt-text dark:text-slate-200 transition-colors cursor-pointer"
                >
                  <Icon name="edit" size={13} />
                  Edit Project
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen((v) => !v)}
                  aria-label="Delete current project"
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-rose-500/30 bg-red-50/70 dark:bg-rose-500/10 hover:bg-red-100 dark:hover:bg-rose-500/20 px-2.5 py-1.5 text-xs font-semibold text-red-600 dark:text-rose-300 transition-colors cursor-pointer"
                >
                  <Icon name="trash" size={13} />
                  Delete
                </button>

                {resumeEditorEnabled && (detail.tasks.some(task => toColumnKey(task.statusLabel) === 'done') || detail.milestones.some(milestone => milestone.status === 'completed')) && (
                  <Link to={`/resume/editor?${new URLSearchParams({ project: detail.id })}`} className="rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    Use in resume
                  </Link>
                )}
                {!isWorkspace && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-8 h-8 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                    aria-label="Close drawer"
                  >
                    <Icon name="x-mark" size={18} className="text-dt-textSecondary dark:text-slate-300" />
                  </button>
                )}
              </div>
            </div>

            {/* Inline Status Quick-Switcher */}
            <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Quick status switcher">
              <span className="text-[10px] font-bold uppercase tracking-wider text-dt-textMuted dark:text-slate-400 mr-1">
                Status:
              </span>
              {QUICK_STATUSES.map((opt) => {
                const active = detail.status === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={statusUpdating}
                    aria-pressed={active}
                    onClick={() => void handleQuickStatusChange(opt.value)}
                    className={[
                      'px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer disabled:opacity-60',
                      active
                        ? 'bg-dt-primary dark:bg-[#10B981] dark:text-[#052E16] text-white border-dt-primary dark:border-[#10B981]'
                        : 'bg-gray-50 dark:bg-white/[0.04] text-dt-textSecondary dark:text-slate-300 border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20',
                    ].join(' ')}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Sync / Delete Feedback Strip */}
            {syncError && (
              <p role="alert" className="text-xs text-red-700 dark:text-rose-400">
                {syncError} Check the repository link and try again.
              </p>
            )}
            {repoSynced &&
              !isRefreshing &&
              (refreshError ? (
                <p role="alert" className="text-xs text-red-700 dark:text-rose-400">
                  GitHub sync completed, but the project details could not reload. Reopen the project to try again.
                </p>
              ) : (
                <p role="status" className="text-xs text-dt-textSecondary dark:text-slate-300">
                  GitHub metrics refreshed.
                </p>
              ))}

            {confirmDeleteOpen && (
              <div className="rounded-xl border border-red-200 dark:border-rose-500/30 bg-red-50 dark:bg-rose-500/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-red-700 dark:text-rose-300">
                  Permanently delete "{detail.name}" and all tasks?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={deletingProject}
                    onClick={() => setConfirmDeleteOpen(false)}
                    className="px-2.5 py-1 rounded-lg text-xs font-semibold text-dt-textSecondary dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 cursor-pointer"
                  >
                    Keep Project
                  </button>
                  <button
                    type="button"
                    disabled={deletingProject}
                    onClick={() => void handleDeleteProject()}
                    className="px-3 py-1 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                  >
                    {deletingProject ? 'Deleting…' : 'Confirm Delete'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1 px-6 py-2 border-b border-gray-100 dark:border-white/10 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveTab(tab.key);
                  setEditingTask(null);
                }}
                className={[
                  'relative flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12px] font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap',
                  activeTab === tab.key
                    ? 'text-dt-primary dark:text-emerald-300 bg-dt-primary/8 dark:bg-emerald-500/15'
                    : 'text-dt-textSecondary dark:text-slate-300 hover:text-dt-text dark:hover:text-white hover:bg-gray-50 dark:hover:bg-white/[0.04]',
                ].join(' ')}
              >
                <Icon name={tab.icon} size={14} />
                {tab.label}
                {tab.key === 'tasks' && detail.tasks.length > 0 && (
                  <span className="ml-1 text-[10px] font-bold text-dt-textMuted dark:text-slate-400 tabular-nums">
                    {detail.tasks.length}
                  </span>
                )}
                {tab.key === 'milestones' && detail.milestones.length > 0 && (
                  <span className="ml-1 text-[10px] font-bold text-dt-textMuted dark:text-slate-400 tabular-nums">
                    {detail.milestones.length}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Tab Body */}
          <div className={isWorkspace ? 'px-6 py-6' : 'flex-1 overflow-y-auto px-6 py-5'}>
            {activeTab === 'overview' && (
              <OverviewTab
                detail={detail}
                variant={variant}
                onNavigateTab={(tab) => {
                  setActiveTab(tab);
                  setEditingTask(null);
                }}
              />
            )}
            {activeTab === 'tasks' && (
              <TaskBoard
                tasks={detail.tasks}
                projectId={detail.id}
                editingTask={editingTask}
                onSelectTask={setEditingTask}
                onRefresh={refresh}
                variant={variant}
              />
            )}
            {activeTab === 'milestones' && (
              <MilestoneTimeline
                detail={detail}
                sourceMilestoneId={sourceMilestoneId}
                onCreateMilestone={createMilestone}
                onUpdateMilestone={updateMilestone}
                onDeleteMilestone={deleteMilestone}
              />
            )}
            {activeTab === 'activity' && <ActivityFeed detail={detail} />}
          </div>
        </>
      )}

      {/* Edit Project Modal launched directly from Header */}
      {detail && (
        <ProjectFormModal
          open={editModalOpen}
          mode="edit"
          initialValues={{
            name: detail.name,
            description: detail.description,
            repoUrl: detail.repoUrl ?? '',
            liveUrl: detail.liveUrl ?? '',
            techStack: [...detail.techStack],
            status: detail.status as ApiProject['status'],
            visibility: detail.visibility as ApiProject['visibility'],
          }}
          onClose={() => setEditModalOpen(false)}
          onSubmit={async (payload) => {
            await updateProjectDetails(payload as ApiProjectUpdatePayload);
          }}
        />
      )}
    </>
  );

  if (isWorkspace) {
    return (
      <section
        data-testid="project-workspace-view"
        aria-label={detail ? `Project: ${detail.name}` : 'Project workspace'}
        className="w-full rounded-3xl bg-white dark:bg-[#121216] border border-gray-200/85 dark:border-white/10 shadow-sm overflow-hidden flex flex-col"
      >
        {workspaceBody}
      </section>
    );
  }

  return (
    <AnimatePresence>
      <>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[2px]"
          onClick={handleBackdropClick}
        />

        <motion.div
          ref={drawerRef}
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={{ left: 0.05, right: 0.8 }}
          onDragEnd={(_, info) => {
            if (info.offset.x > 150) {
              onClose();
            }
          }}
          className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-[740px] bg-white dark:bg-[#121216] border-l border-gray-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label={detail ? `Project: ${detail.name}` : 'Project details'}
        >
          {workspaceBody}
        </motion.div>
      </>
    </AnimatePresence>
  );
};

export default ProjectDetailDrawer;
