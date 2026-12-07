// ============================================================================
// TaskDetailDrawer.tsx — Non-stacked in-drawer / centered task editor
// ============================================================================

import React, { useEffect, useId, useState } from 'react';
import { Icon, type IconName } from '../../../components/shared/Icon';
import { useDialogFocus } from '../../../components/ui/useDialogFocus';
import { deleteProjectTask, updateProjectTask } from '../../../services/projectsService';
import type { ProjectTaskVM } from '../../../types/vm.types';
import type { ApiProjectTask } from '../../../types/api.types';

interface TaskDetailDrawerProps {
  task: ProjectTaskVM | null;
  projectId: string;
  onClose: () => void;
  onUpdated: () => void;
  variant?: 'inline' | 'dialog';
}

const STATUS_OPTIONS: {
  value: ApiProjectTask['status'];
  label: string;
  color: string;
  icon: IconName;
}[] = [
  { value: 'todo', label: 'To Do', color: 'text-gray-500 dark:text-slate-400', icon: 'circle' },
  { value: 'in_progress', label: 'In Progress', color: 'text-blue-600 dark:text-blue-400', icon: 'clock' },
  { value: 'review', label: 'Review', color: 'text-amber-600 dark:text-amber-400', icon: 'eye' },
  { value: 'done', label: 'Done', color: 'text-emerald-600 dark:text-emerald-400', icon: 'check-circle' },
];

const PRIORITY_OPTIONS: {
  value: ApiProjectTask['priority'];
  label: string;
  dotClass: string;
}[] = [
  { value: 'low', label: 'Low', dotClass: 'bg-gray-400' },
  { value: 'medium', label: 'Medium', dotClass: 'bg-amber-500' },
  { value: 'high', label: 'High', dotClass: 'bg-orange-500' },
  { value: 'critical', label: 'Critical', dotClass: 'bg-red-500' },
];

function normalizeStatusValue(statusLabel: string): ApiProjectTask['status'] {
  const key = statusLabel.toLowerCase().replace(/\s+/g, '_');
  if (key === 'todo' || key === 'in_progress' || key === 'review' || key === 'done') {
    return key;
  }
  return 'todo';
}

function normalizePriorityValue(priorityLabel: string): ApiProjectTask['priority'] {
  const key = priorityLabel.toLowerCase();
  if (key === 'low' || key === 'medium' || key === 'high' || key === 'critical') {
    return key;
  }
  return 'medium';
}

export const TaskDetailDrawer: React.FC<TaskDetailDrawerProps> = ({
  task,
  projectId,
  onClose,
  onUpdated,
  variant = 'dialog',
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ApiProjectTask['status']>('todo');
  const [priority, setPriority] = useState<ApiProjectTask['priority']>('medium');
  const [dueDate, setDueDate] = useState('');
  const [labels, setLabels] = useState<string[]>([]);
  const [newLabel, setNewLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const titleId = useId();
  const dialogRef = useDialogFocus<HTMLDivElement>(onClose);

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description || '');
      setStatus(normalizeStatusValue(task.statusLabel));
      setPriority(normalizePriorityValue(task.priorityLabel));
      setDueDate(task.dueDateIso ?? '');
      setLabels([...task.labels]);
      setNewLabel('');
      setDirty(false);
      setSaveError(null);
      setConfirmDelete(false);
      setDeleteError(null);
    }
  }, [task]);

  if (!task) return null;

  const markDirty = () => {
    setDirty(true);
    setSaveError(null);
  };

  const handleAddLabel = () => {
    const tag = newLabel.trim();
    if (tag && !labels.includes(tag)) {
      setLabels([...labels, tag]);
      setNewLabel('');
      markDirty();
    }
  };

  const handleRemoveLabel = (label: string) => {
    setLabels(labels.filter((l) => l !== label));
    markDirty();
  };

  const handleSave = async () => {
    if (!title.trim() || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await updateProjectTask(projectId, task.id, {
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        dueDate: dueDate ? `${dueDate}T00:00:00.000Z` : null,
        labels,
      });
      setDirty(false);
      onUpdated();
      onClose();
    } catch (err) {
      const msg =
        err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
          ? err.message
          : 'Failed to update task.';
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteProjectTask(projectId, task.id);
      onUpdated();
      onClose();
    } catch {
      setDeleteError('Unable to delete this task. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const editorBody = (
    <div
      data-testid="task-editor-panel"
      className="bg-white dark:bg-[#16161D] border border-gray-200 dark:border-white/10 rounded-2xl overflow-hidden flex flex-col"
    >
      {/* Top Sub-View Bar */}
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-gray-100 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.03]">
        <div className="flex items-center gap-3 min-w-0">
          {variant === 'inline' && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.06] px-2.5 py-1 text-xs font-semibold text-dt-textSecondary dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Icon name="chevron-left" size={14} />
              Back to Tasks
            </button>
          )}
          <h3 id={titleId} className="text-sm font-bold text-dt-text dark:text-slate-100 truncate">
            Edit Task
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {dirty && (
            <span className="rounded-md bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
              Unsaved changes
            </span>
          )}
          {variant === 'dialog' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-7 h-7 rounded-lg hover:bg-gray-200/70 dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Icon name="x-mark" size={15} className="text-dt-textSecondary dark:text-slate-300" />
            </button>
          )}
        </div>
      </div>

      {/* Form Fields */}
      <div className="p-5 space-y-5">
        {saveError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 dark:border-rose-500/30 bg-red-50 dark:bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-red-700 dark:text-rose-300"
          >
            {saveError}
          </div>
        )}

        <div>
          <label
            htmlFor="task-edit-title"
            className="text-[10px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider mb-1.5 block"
          >
            Title
          </label>
          <input
            id="task-edit-title"
            data-dialog-initial-focus
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              markDirty();
            }}
            className="w-full text-sm font-semibold text-dt-text dark:text-slate-100 bg-transparent dark:bg-[#1B1B24] border border-gray-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 outline-none focus:border-dt-primary/50 transition-colors"
            placeholder="Task title..."
          />
        </div>

        {/* Status Chips */}
        <div>
          <span className="text-[10px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider mb-1.5 block">
            Status
          </span>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_OPTIONS.map((opt) => {
              const selected = status === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setStatus(opt.value);
                    markDirty();
                  }}
                  className={[
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer',
                    selected
                      ? 'bg-dt-primary/10 dark:bg-emerald-500/20 border-dt-primary/30 dark:border-emerald-400/40 text-dt-text dark:text-white'
                      : 'bg-gray-50 dark:bg-white/[0.04] border-gray-200 dark:border-white/10 text-dt-textSecondary dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-white/10',
                  ].join(' ')}
                >
                  <Icon name={opt.icon} size={13} className={opt.color} />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Priority Chips + Due Date Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <span className="text-[10px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider mb-1.5 block">
              Priority
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PRIORITY_OPTIONS.map((opt) => {
                const selected = priority === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setPriority(opt.value);
                      markDirty();
                    }}
                    className={[
                      'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer',
                      selected
                        ? 'bg-dt-primary/10 dark:bg-emerald-500/20 border-dt-primary/30 dark:border-emerald-400/40 text-dt-text dark:text-white'
                        : 'bg-gray-50 dark:bg-white/[0.04] border-gray-200 dark:border-white/10 text-dt-textSecondary dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-white/10',
                    ].join(' ')}
                  >
                    <span className={`w-2 h-2 rounded-full ${opt.dotClass}`} />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="task-edit-due-date"
                className="text-[10px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider block"
              >
                Due Date
              </label>
              {dueDate && (
                <button
                  type="button"
                  onClick={() => {
                    setDueDate('');
                    markDirty();
                  }}
                  className="text-[10px] font-semibold text-dt-primary dark:text-emerald-300 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <input
              id="task-edit-due-date"
              type="date"
              aria-label="Due Date"
              value={dueDate}
              onChange={(e) => {
                setDueDate(e.target.value);
                markDirty();
              }}
              className="w-full text-xs font-medium text-dt-text dark:text-slate-100 bg-transparent dark:bg-[#1B1B24] border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2 outline-none focus:border-dt-primary/50 transition-colors"
            />
          </div>
        </div>

        {/* Labels */}
        <div>
          <label
            htmlFor="task-edit-new-label"
            className="text-[10px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider mb-1.5 block"
          >
            Labels
          </label>
          {labels.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {labels.map((label) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gray-100 dark:bg-white/[0.08] text-[11px] font-medium text-dt-textSecondary dark:text-slate-200"
                >
                  {label}
                  <button
                    type="button"
                    onClick={() => handleRemoveLabel(label)}
                    aria-label={`Remove ${label} label`}
                    className="text-dt-textMuted hover:text-red-500 dark:hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    <Icon name="x-mark" size={10} />
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2">
            <input
              id="task-edit-new-label"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddLabel();
                }
              }}
              className="flex-1 text-xs text-dt-text dark:text-slate-100 bg-transparent dark:bg-[#1B1B24] border border-gray-200 dark:border-white/10 rounded-lg px-3 py-1.5 outline-none focus:border-dt-primary/50 transition-colors"
              placeholder="Add label..."
            />
            <button
              type="button"
              onClick={handleAddLabel}
              disabled={!newLabel.trim()}
              className="px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-white/[0.08] hover:bg-gray-200 dark:hover:bg-white/15 text-[11px] font-semibold text-dt-textSecondary dark:text-slate-200 disabled:opacity-40 transition-colors cursor-pointer"
            >
              Add
            </button>
          </div>
        </div>

        {/* Description */}
        <div>
          <label
            htmlFor="task-edit-description"
            className="text-[10px] font-bold text-dt-textMuted dark:text-slate-400 uppercase tracking-wider mb-1.5 block"
          >
            Description
          </label>
          <textarea
            id="task-edit-description"
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              markDirty();
            }}
            className="w-full text-xs text-dt-textSecondary dark:text-slate-200 bg-transparent dark:bg-[#1B1B24] border border-gray-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 outline-none focus:border-dt-primary/50 transition-colors resize-none"
            rows={3}
            placeholder="Add a description..."
          />
        </div>
      </div>

      {/* Footer */}
      <div className="px-5 py-3.5 border-t border-gray-100 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02] space-y-3">
        {deleteError && (
          <p role="alert" className="text-xs text-red-600 dark:text-rose-400">
            {deleteError}
          </p>
        )}

        {confirmDelete && (
          <div className="rounded-lg border border-red-200 dark:border-rose-500/30 bg-red-50 dark:bg-rose-500/10 p-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-red-700 dark:text-rose-300">
              Delete this task permanently?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
                className="px-3 py-1 rounded-lg text-xs font-semibold text-dt-textSecondary dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 cursor-pointer"
              >
                Keep Task
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={deleting}
                className="px-3 py-1 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {deleting ? 'Deleting…' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              disabled={saving || deleting}
              className="px-3 py-2 rounded-lg text-xs font-semibold text-red-600 dark:text-rose-400 hover:bg-red-50 dark:hover:bg-rose-500/15 disabled:opacity-40 cursor-pointer"
            >
              Delete Task
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-dt-textSecondary dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || !dirty || !title.trim()}
              className="px-5 py-2 rounded-lg text-xs font-semibold text-white bg-dt-primary hover:bg-dt-primary/90 dark:bg-[#10B981] dark:text-[#052E16] dark:hover:bg-[#059669] disabled:opacity-40 transition-colors cursor-pointer"
            >
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (variant === 'dialog') {
    return (
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      >
        <div
          ref={dialogRef}
          className="w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl rounded-2xl"
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
        >
          {editorBody}
        </div>
      </div>
    );
  }

  return editorBody;
};

export default TaskDetailDrawer;
