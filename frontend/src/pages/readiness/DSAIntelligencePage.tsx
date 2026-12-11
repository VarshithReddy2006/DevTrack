import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Clock, Download, RefreshCw } from 'lucide-react';
import { useDSAIntelligence, useSyncDSAIntelligence } from '../../features/readiness/hooks/useDSAIntelligence';
import { DsaPatternFlowSection } from '../../features/readiness/components/DsaPatternFlowSection';
import { RevisionNoteViewerModal } from '../../features/readiness/components/RevisionNoteViewerModal';
import { DSA_FALLBACK_REVISION_ENTRY } from '../../features/readiness/dsaPatternCatalog';
import { formatTopicLabel } from '../../features/readiness/dsaTopicCatalog';
import { useDsaPractice } from '../../features/readiness/useDsaPractice';
import { triggerBlobDownload } from '../../features/readiness/utils/conceptHelpers';
import { readinessService } from '../../services/readinessService';
import { useUserStore } from '../../store/userStore';
import type { DsaIntelligenceResponse } from '../../features/readiness/services/dsaIntelligenceService';

const panel = 'rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900 sm:p-7';
const muted = 'text-sm text-slate-600 dark:text-slate-300';
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-600 disabled:opacity-50 dark:border-slate-600 dark:hover:bg-slate-800';
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600';
const number = new Intl.NumberFormat();
const views = { overview: 'Overview', topics: 'Topics', practice: 'Practice', patterns: 'DSA Pattern Flow' };
type View = keyof typeof views;

function Overview({ data, onPractice }: { data: DsaIntelligenceResponse; onPractice: () => void }) {
  const { easy, medium, hard, unknown, total } = data.difficultyDistribution;
  const remaining = unknown ?? Math.max(0, total - easy - medium - hard);
  const counts = [
    { label: 'Easy', value: easy, color: 'bg-emerald-400' },
    { label: 'Medium', value: medium, color: 'bg-amber-400' },
    { label: 'Hard', value: hard, color: 'bg-rose-400' },
    { label: 'Other scale or unknown', value: remaining, color: 'bg-slate-400' },
  ];
  const identified = data.identifiedSolved;

  return (
    <div className="space-y-5">
      <section className="grid gap-7 rounded-2xl bg-[#102b2b] p-6 text-white sm:p-8 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 className="text-sm font-semibold text-teal-100">Problems solved</h2>
          <p className="mt-2 text-6xl font-semibold tracking-tight tabular-nums">{number.format(total)}</p>
          <p className="mt-3 text-sm text-teal-100">Combined across your practice history</p>
        </div>
        <div className="self-center">
          <h3 className="font-semibold">Difficulty breakdown</h3>
          {total > 0 && (
            <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
              {counts.map(({ label, value, color }) => <span key={label} className={color} style={{ width: `${value / total * 100}%` }} />)}
            </div>
          )}
          <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {counts.map(({ label, value, color }) => (
              <div key={label} className="flex flex-col-reverse gap-1">
                <dt className="flex items-baseline gap-1.5 text-xs text-teal-50"><span className={`inline-block size-2 shrink-0 rounded-full ${color}`} aria-hidden="true" />{label}</dt>
                <dd className="text-xl font-semibold tabular-nums">{number.format(value)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <div className="grid gap-5 md:grid-cols-2">
        <section className={panel}>
          <h2 className="text-lg font-semibold">Solve history coverage</h2>
          {typeof identified === 'number' && total > 0 ? (
            <p className={`mt-2 ${muted}`}>{number.format(identified)} of {number.format(total)} solves have individual records. Topic details and solved-question checks depend on the records available to DevTrack.</p>
          ) : (
            <p className={`mt-2 ${muted}`}>{data.lastUpdated ? 'This snapshot has no recorded solves.' : 'Refresh to import your latest solves.'} <Link to="/profile" className="underline">Manage connections in Profile</Link></p>
          )}
        </section>
        <section className={panel}>
          <h2 className="text-lg font-semibold">Your next practice session</h2>
          <p className={`mt-2 ${muted}`}>Work on a suggested topic or choose a topic from your practice queue.</p>
          <button type="button" className={`mt-4 ${primary}`} onClick={onPractice}>Continue practice <ArrowRight size={16} /></button>
        </section>
      </div>
      <details className={panel}>
        <summary className="cursor-pointer font-semibold">How readiness is calculated</summary>
        <p className={`mt-3 ${muted}`}>The readiness score uses solve volume, recorded difficulty, topic depth, and recent consistency. Difficulty labels follow the source data. Solves on other scales and solves with missing difficulty appear together in the final bucket.</p>
        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div><dt>Readiness score</dt><dd className="font-semibold">{data.readinessScore} / 100</dd></div>
          <div><dt>Consistency score</dt><dd className="font-semibold">{data.consistencyScore} / 100</dd></div>
        </dl>
      </details>
    </div>
  );
}

function Topics({ data, review }: { data: DsaIntelligenceResponse; review: (topic: string) => void }) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('priority');
  const rows = [...data.weakTopics, ...data.strongTopics]
    .filter(row => formatTopicLabel(row.topic).toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => sort === 'count' ? b.solved - a.solved :
      sort === 'name' ? formatTopicLabel(a.topic).localeCompare(formatTopicLabel(b.topic)) : a.solved - b.solved || a.mastery - b.mastery);

  return (
    <section className={panel}>
      <h2 className="text-xl font-semibold">Topic coverage</h2>
      <p className={`mt-1 ${muted}`}>Counts reflect available tags. A solve can count toward more than one topic.</p>
      <div className="my-5 flex flex-wrap gap-3">
        <input aria-label="Search topics" className={`${button} min-w-48 flex-1 text-left`} type="search" placeholder="Search topics" value={search} onChange={event => setSearch(event.target.value)} />
        <select aria-label="Sort topics" className={button} value={sort} onChange={event => setSort(event.target.value)}>
          <option value="priority">Least coverage first</option><option value="count">Most solved first</option><option value="name">Topic name</option>
        </select>
      </div>
      {rows.length === 0 && <p className={muted}>No topics match your search.</p>}
      <ul className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-700 dark:border-slate-700">
        {rows.map(row => {
          const difficulty = row.isEstimatedDifficulty ? undefined : row.difficulty;
          const known = (difficulty?.easy ?? 0) + (difficulty?.medium ?? 0) + (difficulty?.hard ?? 0);
          const examples = data.topicExamples?.[row.topic] ?? [];
          return (
            <li key={row.topic}>
              <details className="py-3">
                <summary className="cursor-pointer rounded px-1 py-2 focus-visible:outline-2 focus-visible:outline-teal-600">
                  <span className="ml-2 font-semibold">{formatTopicLabel(row.topic)}</span>
                  <span className={`ml-3 ${muted}`}>{row.solved > 0 ? `${number.format(row.solved)} recorded` : 'Limited history'}</span>
                </summary>
                <div className="space-y-3 px-5 py-3">
                  <p className={muted}>{difficulty && known > 0
                    ? `Recorded difficulties � Easy ${difficulty.easy} � Medium ${difficulty.medium} � Hard ${difficulty.hard}`
                    : 'Individual difficulty details are unavailable.'}</p>
                  {known > 0 && known < row.solved && <p className={muted}>Difficulty details cover {known} of {row.solved} recorded solves.</p>}
                  {examples.length > 0 && (
                    <ul className="space-y-1 text-sm">
                      {examples.map(example => <li key={example.url}><a className="underline" href={example.url} target="_blank" rel="noreferrer">{example.title}</a></li>)}
                    </ul>
                  )}
                  <button type="button" className={button} onClick={() => review(row.topic)}>Review pattern</button>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Practice({ data, practice, review }: {
  data: DsaIntelligenceResponse;
  practice: ReturnType<typeof useDsaPractice>;
  review: (topic: string) => void;
}) {
  const question = practice.assigned;
  if (!question) return <section className={panel}><h2 className="text-xl font-semibold">You've reached the end of this question pool</h2><p className={`mt-2 ${muted}`}>Review a pattern while you wait for more practice questions.</p><button className={`mt-4 ${button}`} onClick={() => review('')}>Open Pattern Flow</button></section>;

  const topic = [...data.weakTopics, ...data.strongTopics].find(row => row.topic === question.topic);
  const limited = topic == null || topic.solved === 0 || (data.identifiedSolved ?? 0) < data.difficultyDistribution.total;
  const suggested = data.nextTopics.includes(question.topic);
  const focus = `/focus?mission=${encodeURIComponent(question.title)}&duration=25&mode=dsa`;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className={panel} aria-labelledby="assigned-question">
        <p className="mb-2 text-sm font-semibold text-teal-700 dark:text-teal-300">{formatTopicLabel(question.topic)} � {question.difficulty}</p>
        <h2 id="assigned-question" className="text-2xl font-semibold sm:text-3xl" aria-live="polite">{question.title}</h2>
        <p className={`mt-3 max-w-xl ${muted}`}>{limited
          ? 'This is an exploratory suggestion based on limited solve history.'
          : suggested ? `This topic is a practice priority based on ${topic.solved} recorded solves and the readiness benchmark.`
            : `Your history has ${topic.solved} recorded solves for this topic.`}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <a className={primary} href={question.url} target="_blank" rel="noreferrer">Solve question <ArrowUpRight size={16} /></a>
          <Link className={button} to={focus}><Clock size={16} /> Start 25m focus session</Link>
          <button type="button" className={button} disabled={!practice.canSwap} onClick={() => practice.dismiss('skipped')}>Swap question</button>
        </div>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm underline underline-offset-4">
          <button type="button" onClick={() => practice.dismiss('solved')}>Already solved</button>
          <button type="button" onClick={() => review(question.topic)}>Review pattern</button>
        </div>
      </section>
      <section className={panel}>
        <h2 className="font-semibold">Practice queue</h2>
        <ul className="mt-3 divide-y divide-slate-200 dark:divide-slate-700">
          {practice.priority.filter(topic => topic !== question.topic).slice(0, 5).map(topic => (
            <li key={topic}><button type="button" className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-sm hover:underline" onClick={() => practice.select(topic)}>{formatTopicLabel(topic)}<ArrowRight size={15} className="shrink-0" aria-hidden="true" /></button></li>
          ))}
        </ul>
        {practice.priority.length === 1 && <p className={`mt-2 ${muted}`}>The remaining questions cover this topic.</p>}
      </section>
    </div>
  );
}

function ReadinessViews({ userId, data, view, navigate }: {
  userId?: string;
  data: DsaIntelligenceResponse;
  view: View;
  navigate: (view: View, topic?: string) => void;
}) {
  const practice = useDsaPractice(userId, data);
  const review = (topic: string) => navigate('patterns', topic);
  if (view === 'topics') return <Topics data={data} review={review} />;
  if (view === 'practice') return <Practice data={data} practice={practice} review={review} />;
  if (view === 'overview') return <Overview data={data} onPractice={() => navigate('practice')} />;
  return null;
}

export default function DSAIntelligencePage() {
  const [params, setParams] = useSearchParams();
  const topic = params.get('topic')?.trim();
  const tab = params.get('tab');
  const view = topic || tab === 'patterns' ? 'patterns' : tab === 'topics' || tab === 'practice' ? tab : 'overview';
  const navigate = (next: View, selectedTopic?: string) => {
    const nextParams = new URLSearchParams(params);
    if (next === 'overview') nextParams.delete('tab');
    else nextParams.set('tab', next);
    if (selectedTopic) nextParams.set('topic', selectedTopic);
    else nextParams.delete('topic');
    setParams(nextParams);
  };
  const { user } = useUserStore();
  const query = useDSAIntelligence();
  const sync = useSyncDSAIntelligence();
  const [pdfOpen, setPdfOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [pdfError, setPdfError] = useState(false);
  const catalog = useQuery({
    queryKey: ['revisionNotesCatalog'],
    queryFn: ({ signal }) => readinessService.getRevisionNotesCatalog({ signal }),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const subject = catalog.data?.find(entry => entry.slug === 'dsa') ?? DSA_FALLBACK_REVISION_ENTRY;
  async function downloadPdf() {
    setDownloading(true);
    setPdfError(false);
    try {
      const { blob, filename } = await readinessService.fetchRevisionNotePdf('dsa', 'attachment');
      triggerBlobDownload(blob, filename);
    } catch {
      setPdfError(true);
    } finally {
      setDownloading(false);
    }
  }
  const data = query.data;
  const refreshing = sync.isPending || query.isFetching;
  const refreshError = !refreshing && (sync.isError || query.isError || Boolean(data?.failedSources));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 pb-16 pt-7 text-slate-900 dark:text-slate-100 sm:px-7">
      <Link to="/readiness" className={`inline-flex items-center gap-2 ${muted} hover:underline`}><ArrowLeft size={16} /> Readiness</Link>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">DSA Readiness</h1>
          {data?.lastUpdated && <p className={`mt-2 ${muted}`}>Latest successful sync <time dateTime={data.lastUpdated}>{new Date(data.lastUpdated).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time></p>}
        </div>
        <button type="button" className={button} disabled={refreshing} onClick={() => sync.mutate()}><RefreshCw size={16} className={refreshing ? 'animate-spin' : undefined} />{refreshing ? 'Refreshing.' : 'Refresh data'}</button>
      </header>

      <nav aria-label="DSA Readiness views" className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-700">
        {(Object.entries(views) as Array<[View, string]>).map(([value, label]) => (
          <button key={value} type="button" aria-current={view === value ? 'page' : undefined} className={`min-h-11 border-b-2 px-3 py-2 text-sm font-semibold ${view === value ? 'border-teal-600 text-teal-800 dark:text-teal-300' : 'border-transparent hover:border-slate-400 ' + muted}`} onClick={() => navigate(value)}>{label}</button>
        ))}
      </nav>

      {refreshError && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">{data ? 'Some DSA data could not be refreshed. Showing the latest available records.' : 'Could not load DSA data. Use Refresh data to try again.'}</p>}
      {!refreshError && Boolean(data?.pendingSources) && <p role="status" className={muted}>Some connected accounts are awaiting their first sync.</p>}
      {!refreshError && Boolean(data?.staleSources) && <p role="status" className={muted}>Some solve data is at least a week old. Refresh to get the latest counts.</p>}

      {view === 'patterns' && (
        <DsaPatternFlowSection selectedTopicSlug={topic} onViewPdf={() => setPdfOpen(true)} onDownloadPdf={() => void downloadPdf()} isDownloadingPdf={downloading} />
      )}
      {view !== 'patterns' && !data && query.isLoading && <p className={panel} role="status">Loading DSA readiness.</p>}
      {data && <ReadinessViews key={user?.id} userId={user?.id} data={data} view={view} navigate={navigate} />}

      {view !== 'patterns' && <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => setPdfOpen(true)}><BookOpen size={16} /> View DSA PDF</button>
        <button type="button" className={button} onClick={() => void downloadPdf()} disabled={downloading}><Download size={16} /> {downloading ? 'Downloading.' : 'Download PDF'}</button>
      </div>}
      {pdfError && <p role="alert" className={muted}>Could not download the DSA PDF. Try again.</p>}
      <RevisionNoteViewerModal subject={pdfOpen ? subject : null} initialTab="pdf" onClose={() => setPdfOpen(false)} />
    </div>
  );
}
