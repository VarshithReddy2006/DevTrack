import React, { useEffect, useId, useState } from 'react';
import { motion } from 'framer-motion';
import { Icon } from '../../../components/shared/Icon';
import { useDialogFocus } from '../../../components/ui/useDialogFocus';
import type {
  ApiProject,
  ApiProjectCreatePayload,
  ApiProjectUpdatePayload,
} from '../../../types/api.types';

export interface ProjectFormValues {
  name: string;
  description: string;
  repoUrl: string;
  liveUrl: string;
  techStack: string[];
  status: ApiProject['status'];
  visibility: ApiProject['visibility'];
}

export interface ProjectFormModalProps {
  open: boolean;
  mode?: 'create' | 'edit';
  initialValues?: Partial<ProjectFormValues>;
  onClose: () => void;
  onSubmit: (
    payload: ApiProjectCreatePayload | ApiProjectUpdatePayload
  ) => Promise<void>;
}

const DEFAULT_VALUES: ProjectFormValues = {
  name: '',
  description: '',
  repoUrl: '',
  liveUrl: '',
  techStack: [],
  status: 'planning',
  visibility: 'private',
};

function mergeUniqueTags(existing: string[], rawInput: string): string[] {
  const candidates = rawInput
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (candidates.length === 0) return existing;

  const seen = new Set(existing.map((tag) => tag.toLowerCase()));
  const next = [...existing];
  for (const tag of candidates) {
    const key = tag.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      next.push(tag);
    }
  }
  return next;
}

export const ProjectFormModal: React.FC<ProjectFormModalProps> = ({
  open,
  mode = 'create',
  initialValues,
  onClose,
  onSubmit,
}) => {
  const dialogRef = useDialogFocus<HTMLDivElement>(onClose);
  const titleId = useId();
  const descriptionId = useId();
  const [form, setForm] = useState<ProjectFormValues>(DEFAULT_VALUES);
  const [techInput, setTechInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm({
      name: initialValues?.name ?? '',
      description: initialValues?.description ?? '',
      repoUrl: initialValues?.repoUrl ?? '',
      liveUrl: initialValues?.liveUrl ?? '',
      techStack: initialValues?.techStack ? [...initialValues.techStack] : [],
      status: initialValues?.status ?? 'planning',
      visibility: initialValues?.visibility ?? 'private',
    });
    setTechInput('');
    setSubmitError(null);
  }, [open, initialValues]);

  if (!open) return null;

  const isEdit = mode === 'edit';

  const commitTechInput = (raw: string = techInput) => {
    const merged = mergeUniqueTags(form.techStack, raw);
    if (merged.length !== form.techStack.length) {
      setForm((prev) => ({ ...prev, techStack: merged }));
    }
    setTechInput('');
  };

  const handleTechKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commitTechInput();
      return;
    }
    if (e.key === 'Backspace' && !techInput && form.techStack.length > 0) {
      e.preventDefault();
      setForm((prev) => ({
        ...prev,
        techStack: prev.techStack.slice(0, -1),
      }));
    }
  };

  const handleRemoveTag = (tag: string) => {
    setForm((prev) => ({
      ...prev,
      techStack: prev.techStack.filter((t) => t !== tag),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = form.name.trim();
    if (!trimmedName || saving) return;

    const finalTechStack = mergeUniqueTags(form.techStack, techInput);
    const repoTrimmed = form.repoUrl.trim();
    const liveTrimmed = form.liveUrl.trim();

    setSaving(true);
    setSubmitError(null);
    try {
      const payload: ApiProjectCreatePayload | ApiProjectUpdatePayload = isEdit
        ? {
            name: trimmedName,
            description: form.description.trim(),
            repoUrl: repoTrimmed || null,
            liveUrl: liveTrimmed || null,
            techStack: finalTechStack,
            status: form.status,
            visibility: form.visibility,
          }
        : {
            name: trimmedName,
            description: form.description.trim(),
            repoUrl: repoTrimmed || undefined,
            liveUrl: liveTrimmed || undefined,
            techStack: finalTechStack,
            status: form.status,
            visibility: form.visibility,
          };

      await onSubmit(payload);
      onClose();
      if (!isEdit) {
        setForm(DEFAULT_VALUES);
        setTechInput('');
      }
    } catch (err) {
      const message =
        err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
          ? err.message
          : `Failed to ${isEdit ? 'save' : 'create'} project.`;
      setSubmitError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        ref={dialogRef}
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="bg-white dark:bg-[#121216] border border-gray-200 dark:border-white/10 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
      >
        {/* Sticky Header */}
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-white/10">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-bold text-dt-text dark:text-slate-100 tracking-tight">
              {isEdit ? 'Edit Project' : 'New Project'}
            </h2>
            <p id={descriptionId} className="text-xs text-dt-textSecondary dark:text-slate-400 mt-0.5">
              {isEdit
                ? 'Update workspace details, repository, live deployment & tech stack'
                : 'Set up a new project workspace'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEdit ? 'Close edit project dialog' : 'Close new project dialog'}
            className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-white/[0.06] hover:bg-gray-200 dark:hover:bg-white/10 cursor-pointer transition-colors flex items-center justify-center shrink-0"
          >
            <Icon name="x-mark" size={16} className="text-dt-textSecondary dark:text-slate-300" />
          </button>
        </div>

        {/* Form Body + Sticky Footer */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 min-h-0">
            {submitError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 dark:border-rose-500/30 bg-red-50 dark:bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-rose-300"
              >
                {submitError}
              </div>
            )}

            <div>
              <label htmlFor="project-form-name" className="text-xs font-semibold text-dt-text dark:text-slate-200 mb-1.5 block">
                Project Name
              </label>
              <input
                id="project-form-name"
                type="text"
                data-dialog-initial-focus
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                className="dt-input w-full dark:bg-[#191922] dark:border-white/10 dark:text-slate-100 dark:placeholder:text-slate-500"
                placeholder="My awesome project..."
                required
              />
            </div>

            <div>
              <label htmlFor="project-form-description" className="text-xs font-semibold text-dt-text dark:text-slate-200 mb-1.5 block">
                Description
              </label>
              <textarea
                id="project-form-description"
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                className="dt-input w-full resize-none dark:bg-[#191922] dark:border-white/10 dark:text-slate-100 dark:placeholder:text-slate-500"
                rows={3}
                placeholder="What is this project about?"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="project-form-status" className="text-xs font-semibold text-dt-text dark:text-slate-200 mb-1.5 block">
                  Status
                </label>
                <select
                  id="project-form-status"
                  value={form.status}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      status: e.target.value as ProjectFormValues['status'],
                    }))
                  }
                  className="dt-input dt-select appearance-none w-full cursor-pointer dark:bg-[#191922] dark:border-white/10 dark:text-slate-100"
                >
                  <option value="planning">Planning</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="on_hold">On Hold</option>
                  {isEdit && <option value="archived">Archived</option>}
                </select>
              </div>
              <div>
                <label htmlFor="project-form-visibility" className="text-xs font-semibold text-dt-text dark:text-slate-200 mb-1.5 block">
                  Visibility
                </label>
                <select
                  id="project-form-visibility"
                  value={form.visibility}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      visibility: e.target.value as ProjectFormValues['visibility'],
                    }))
                  }
                  className="dt-input dt-select appearance-none w-full cursor-pointer dark:bg-[#191922] dark:border-white/10 dark:text-slate-100"
                >
                  <option value="private">Private</option>
                  <option value="public">Public</option>
                </select>
              </div>
            </div>

            {/* Interactive Tech Stack Chips */}
            <div>
              <label htmlFor="project-form-tech" className="text-xs font-semibold text-dt-text dark:text-slate-200 mb-1.5 block">
                Tech Stack
              </label>
              <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-[#191922] p-2.5 focus-within:border-dt-primary/50 transition-colors">
                {form.techStack.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {form.techStack.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-md bg-white dark:bg-white/[0.08] border border-gray-200 dark:border-white/10 px-2 py-0.5 text-[11px] font-semibold text-dt-textSecondary dark:text-slate-200"
                      >
                        {tag}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          aria-label={`Remove ${tag}`}
                          className="text-dt-textMuted hover:text-red-500 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Icon name="x-mark" size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <input
                    id="project-form-tech"
                    type="text"
                    value={techInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.includes(',')) {
                        commitTechInput(val);
                      } else {
                        setTechInput(val);
                      }
                    }}
                    onKeyDown={handleTechKeyDown}
                    onBlur={() => {
                      if (techInput.trim()) commitTechInput();
                    }}
                    placeholder="Add tag (React, TypeScript) & press Enter..."
                    className="flex-1 bg-transparent text-xs font-medium text-dt-text dark:text-slate-100 placeholder:text-dt-textMuted dark:placeholder:text-slate-500 outline-none"
                  />
                  {techInput.trim() && (
                    <button
                      type="button"
                      onClick={() => commitTechInput()}
                      className="px-2 py-1 rounded-md text-[11px] font-semibold bg-dt-primary/10 text-dt-primary dark:bg-emerald-500/20 dark:text-emerald-300 hover:bg-dt-primary/20 cursor-pointer"
                    >
                      Add
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="project-form-repo-url" className="text-xs font-semibold text-dt-text dark:text-slate-200 mb-1.5 block">
                Repository URL
              </label>
              <input
                id="project-form-repo-url"
                type="url"
                value={form.repoUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, repoUrl: e.target.value }))}
                className="dt-input w-full dark:bg-[#191922] dark:border-white/10 dark:text-slate-100 dark:placeholder:text-slate-500"
                placeholder="https://github.com/owner/repo"
              />
              <p className="text-[11px] text-dt-textMuted dark:text-slate-400 mt-1">
                Public GitHub URLs auto-sync stars, commits, language &amp; issues.
              </p>
            </div>

            <div>
              <label htmlFor="project-form-live-url" className="text-xs font-semibold text-dt-text dark:text-slate-200 mb-1.5 block">
                Live URL
              </label>
              <input
                id="project-form-live-url"
                type="url"
                value={form.liveUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, liveUrl: e.target.value }))}
                className="dt-input w-full dark:bg-[#191922] dark:border-white/10 dark:text-slate-100 dark:placeholder:text-slate-500"
                placeholder="https://your-app.com"
              />
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="shrink-0 flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02]">
            <button
              type="button"
              onClick={onClose}
              className="dt-btn dt-btn-ghost dt-btn-md px-5 dark:text-slate-300 dark:hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !form.name.trim()}
              className="dt-btn dt-btn-primary dt-btn-md px-7 dark:bg-none dark:bg-[#10B981] dark:text-[#052E16] dark:hover:bg-[#059669]"
            >
              {saving
                ? isEdit
                  ? 'Saving…'
                  : 'Creating…'
                : isEdit
                ? 'Save Project'
                : 'Create Project'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

export default ProjectFormModal;
