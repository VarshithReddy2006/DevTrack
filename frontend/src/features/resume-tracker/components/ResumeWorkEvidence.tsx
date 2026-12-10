import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { BulletEdit, BulletSource } from '@devtrack/ats-core';
import { fetchProject, fetchProjects, fetchProjectTasks } from '../../../services/projectsService';
import { loadGitHubContributions } from '../../../services/resumeEditorService';

const cleanTitle = (title: string) => title.replace(/\s+/g, ' ').trim().slice(0, 300);
const actionVerbs: Record<string, string> = {
  add: 'Added', build: 'Built', create: 'Created', implement: 'Implemented', fix: 'Fixed',
  migrate: 'Migrated', optimize: 'Optimized', refactor: 'Refactored', improve: 'Improved',
  remove: 'Removed', update: 'Updated', write: 'Wrote', test: 'Tested', document: 'Documented',
};

function draftText(title: string) {
  const text = title.replace(/^\w+(?:\([^)]*\))?!?:\s*/, '').trim() || title;
  const verb = text.match(/^[a-z]+(?=\s)/i)?.[0];
  const past = verb && Object.hasOwn(actionVerbs, verb.toLowerCase()) ? actionVerbs[verb.toLowerCase()] : undefined;
  return past ? `${past}${text.slice(verb!.length)}` : text;
}

function SourceDetails({ source }: { source: BulletSource }) {
  const github = source.kind === 'pull_request';
  const link = github ? `https://github.com/${source.repository}/pull/${source.number}`
    : `/projects?${new URLSearchParams({ project: source.projectId, [source.kind]: source.itemId })}`;
  return <div className="mt-2 space-y-2 text-sm text-slate-700 dark:text-slate-200">
    <p>{github ? `GitHub · ${source.repository} #${source.number}` : source.kind === 'task' ? 'DevTrack project task' : 'DevTrack project milestone'}</p>
    {github ? <a href={link} target="_blank" rel="noreferrer" className="font-medium text-emerald-700 underline dark:text-emerald-300">Open pull request</a>
      : <Link to={link} target="_blank" rel="noreferrer" className="font-medium text-emerald-700 underline dark:text-emerald-300">Open project work</Link>}
    <h4 className="font-semibold">Interview questions</h4>
    <ul className="list-disc space-y-1 pl-5">
      <li>What problem were you solving with “{source.title},” and what trade-off shaped your approach?</li>
      <li>{github ? 'How did you verify the change before it was merged?' : 'How did you verify this work was complete?'}</li>
    </ul>
  </div>;
}

export function ResumeWorkEvidence({ userId, projectId: initialProjectId, disabled, bullets, onInsert }: {
  userId: string;
  projectId?: string;
  disabled: boolean;
  bullets: BulletEdit[];
  onInsert: (draft: string, source: BulletSource) => void;
}) {
  const [showGitHub, setShowGitHub] = useState(false);
  const [showProjects, setShowProjects] = useState(false);
  const [projectId, setProjectId] = useState(initialProjectId);
  const [projectPage, setProjectPage] = useState(1);
  const [selection, setSelection] = useState<{ source: BulletSource; text: string }>();
  const projects = useQuery({
    queryKey: ['resume-evidence-project-list', userId, projectPage], enabled: showProjects, retry: false,
    queryFn: async ({ signal }) => {
      const response = await fetchProjects({ page: projectPage, pageSize: 10 }, { signal });
      if (!response.success || !response.data) throw new Error('Projects are unavailable.');
      return response.data;
    },
  });
  const project = useQuery({
    queryKey: ['resume-project-evidence', userId, projectId],
    enabled: Boolean(projectId), retry: false,
    queryFn: async ({ signal }) => {
      if (!projectId) throw new Error('Choose a project first.');
      const [details, tasks] = await Promise.all([fetchProject(projectId, { signal }), fetchProjectTasks(projectId, { signal })]);
      if (!details.success || !details.data || !tasks.success || !tasks.data) throw new Error('Project work is unavailable.');
      const sources: BulletSource[] = [
        ...tasks.data.filter(task => task.status === 'done').map(task => ({ kind: 'task' as const, projectId, itemId: task.id, title: cleanTitle(task.title) })),
        ...details.data.milestones.filter(milestone => milestone.status === 'completed').map(milestone => ({ kind: 'milestone' as const, projectId, itemId: milestone.id, title: cleanTitle(milestone.title) })),
      ];
      return { name: details.data.name, sources: sources.filter(source => source.title) };
    },
  });
  const github = useQuery({ queryKey: ['resume-github-contributions', userId], enabled: showGitHub, retry: false,
    staleTime: 300_000, queryFn: ({ signal }) => loadGitHubContributions(signal) });

  return <section aria-labelledby="resume-work-heading" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
    <h2 id="resume-work-heading" className="font-semibold">Use completed work</h2>
    <div className="flex flex-wrap items-center gap-4 text-sm">
      <button type="button" aria-expanded={showProjects} onClick={() => setShowProjects(current => !current)} className="rounded-lg border border-slate-300 px-3 py-2 font-medium">{showProjects ? 'Hide projects' : 'Choose a project'}</button>
      <button type="button" aria-expanded={showGitHub} onClick={() => setShowGitHub(current => !current)} className="rounded-lg border border-slate-300 px-3 py-2 font-medium">{showGitHub ? 'Hide GitHub contributions' : 'Show GitHub contributions'}</button>
    </div>
    {showProjects && <div className="space-y-2 text-sm">
      {projects.isPending && <p role="status">Loading projects.</p>}
      {projects.isError && <p role="alert">Couldn't load projects. <button type="button" onClick={() => void projects.refetch()} className="underline">Retry projects</button></p>}
      {projects.data?.projects.length === 0 && <p>You don't have any projects on this page. <Link to="/projects" target="_blank" rel="noreferrer" className="underline">Open Projects</Link></p>}
      {projects.data && <>
        <ul className="flex flex-wrap gap-2" aria-label="Your projects">
          {projects.data.projects.map(item => <li key={item.id}>
            <button type="button" aria-pressed={item.id === projectId} onClick={() => {
              setProjectId(item.id);
              setShowProjects(false);
              setSelection(current => current?.source.kind === 'pull_request' ? current : undefined);
            }} className="rounded-lg border border-slate-300 px-3 py-2 aria-pressed:border-emerald-600">{item.name}</button>
          </li>)}
        </ul>
        {(projects.data.pagination.hasPrevPage || projects.data.pagination.hasNextPage) && <div className="flex gap-3">
          <button type="button" disabled={!projects.data.pagination.hasPrevPage} onClick={() => setProjectPage(page => page - 1)} className="underline disabled:opacity-50">Previous projects</button>
          <button type="button" disabled={!projects.data.pagination.hasNextPage} onClick={() => setProjectPage(page => page + 1)} className="underline disabled:opacity-50">Next projects</button>
        </div>}
      </>}
    </div>}
    {projectId && project.isPending && <p role="status">Loading completed project work…</p>}
    {project.isError && <p role="alert">Couldn’t load that project. <button type="button" onClick={() => void project.refetch()} className="underline">Retry project</button></p>}
    {project.data && <h3 className="text-sm font-semibold">{project.data.name}</h3>}
    {project.data?.sources.length === 0 && <p className="text-sm">This project has no completed tasks or milestones yet.</p>}
    {showGitHub && github.isPending && <p role="status">Loading merged pull requests…</p>}
    {showGitHub && github.isError && <p role="alert">Couldn’t load GitHub contributions. <button type="button" onClick={() => void github.refetch()} className="underline">Retry GitHub</button></p>}
    {showGitHub && github.data && !github.data.handle && <p className="text-sm"><Link to="/profile?tab=identity" className="underline">Connect a GitHub handle</Link> in your profile to find public contributions.</p>}
    {showGitHub && github.data?.handle && <p className="text-sm">Public merged PRs authored as @{github.data.handle}. {github.data.partial ? 'Showing a partial set of recent results.' : ''}{github.data.sources.length === 0 ? ' No results in the last year.' : ''}</p>}
    <ul className="max-h-60 space-y-1 overflow-auto">
      {[...(project.data?.sources ?? []), ...(showGitHub ? github.data?.sources ?? [] : [])].map(source => <li key={source.kind === 'pull_request' ? `${source.repository}#${source.number}` : `${source.kind}:${source.itemId}`}>
        <button type="button" disabled={disabled} onClick={() => setSelection({ source, text: draftText(source.title) })} className="w-full rounded-lg border border-slate-200 p-2 text-left text-sm hover:border-emerald-600 disabled:opacity-50 dark:border-slate-700">
          {source.title} <span className="text-xs text-slate-500 dark:text-slate-400">{source.kind === 'pull_request' ? `${source.repository} #${source.number}` : source.kind === 'task' ? 'Task' : 'Milestone'}</span>
        </button>
      </li>)}
    </ul>
    {selection && <div className="space-y-2 rounded-lg border border-emerald-200 p-3 dark:border-emerald-800">
      <label className="block text-sm font-medium">Bullet draft
        <input value={selection.text} maxLength={1000} disabled={disabled} onChange={event => setSelection({ ...selection, text: event.target.value })} className="mt-1 block w-full rounded-lg border border-slate-300 bg-transparent p-2" />
      </label>
      <button type="button" disabled={disabled || !selection.text.trim()} onClick={() => { onInsert(selection.text.trim(), selection.source); setSelection(undefined); }} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-50">Insert bullet</button>
      <SourceDetails source={selection.source} />
    </div>}
    {bullets.filter(bullet => bullet.source).map(bullet => <details key={`${bullet.section}:${bullet.bulletIndex}`} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
      <summary className="cursor-pointer text-sm font-medium">Source for “{bullet.editedText}”</summary>
      <SourceDetails source={bullet.source!} />
    </details>)}
  </section>;
}
