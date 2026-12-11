import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import axiosClient from '../../../utils/axiosClient';
import { readinessService } from '../../../services/readinessService';

type Mode = 'learn' | 'solve' | 'notes';
type Detail = 'hint' | 'walkthrough';
type Answer = {
  status: 'evidence' | 'insufficient_evidence' | 'verified_calculation';
  message: string;
  sources: Array<{
    id: string;
    title: string;
    handbook: string;
    href: string;
    passages: Array<{ label: string; text: string }>;
  }>;
};
type Turn = { question: string; answer?: Answer; id: number };

const modes: Record<Mode, string> = { learn: 'Learn', solve: 'Solve', notes: 'Revision Notes' };
const labels = 'block text-sm font-medium text-slate-700 dark:text-slate-200';
const control = 'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100';

export default function EducationCopilot({ active }: { active: boolean }) {
  const [mode, setMode] = useState<Mode>('learn');
  const [detail, setDetail] = useState<Detail>('hint');
  const [subject, setSubject] = useState('');
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<Record<Mode, Turn[]>>({ learn: [], solve: [], notes: [] });
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const nextId = useRef(0);
  const catalog = useQuery({
    queryKey: ['revisionNotesCatalog'],
    queryFn: ({ signal }) => readinessService.getRevisionNotesCatalog({ signal }),
    enabled: active && mode === 'notes',
    staleTime: 5 * 60_000,
  });
  const turns = history[mode];

  async function ask(text: string) {
    const prompt = text.trim();
    if (!prompt || pending.current || (mode === 'notes' && !subject)) return;
    const id = ++nextId.current;
    const previousQuestion = [...turns].reverse().find(turn => turn.answer?.status === 'evidence')?.question;
    pending.current = true;
    setBusy(true);
    setQuestion('');
    setHistory(current => ({ ...current, [mode]: [...current[mode], { question: prompt, id }] }));
    let answer: Answer | undefined;
    try {
      const response = await axiosClient.post<{ data: Answer }>('/readiness/guidance/education', {
        mode, question: prompt, previousQuestion, detail, subject: mode === 'notes' ? subject : undefined,
      }, { timeout: 105_000 });
      answer = response.data.data;
    } catch {
      // The failed turn remains visible and can be retried.
    } finally {
      setHistory(current => ({
        ...current,
        [mode]: current[mode].map(turn => turn.id === id ? { ...turn, answer } : turn),
      }));
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <section hidden={!active} className="mx-auto max-w-5xl px-4 pb-16 sm:px-8">
      <header className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">Education Copilot</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Study DSA and core CS with excerpts from DevTrack’s revision handbooks.</p>
      </header>
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-700" aria-label="Study mode">
        {(Object.keys(modes) as Mode[]).map(key => (
          <button
            key={key}
            type="button"
            disabled={busy}
            aria-pressed={mode === key}
            onClick={() => { setMode(key); setQuestion(''); }}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${mode === key ? 'bg-teal-700 text-white' : 'text-slate-700 hover:bg-slate-200 dark:text-slate-100 dark:hover:bg-slate-800'}`}
          >
            {modes[key]}
          </button>
        ))}
      </div>

      <div className="my-5 space-y-5" aria-live="polite" aria-busy={busy}>
        {turns.map((turn, index) => (
          <article key={turn.id} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900 sm:p-6">
            <h2 className="whitespace-pre-wrap break-words text-base font-semibold text-slate-900 dark:text-white">{turn.question}</h2>
            {turn.answer ? (
              <>
                <p className="whitespace-pre-wrap break-words text-sm text-slate-700 dark:text-slate-200">{turn.answer.message}</p>
                {turn.answer.sources.map(source => (
                  <section key={source.id} className="rounded-lg border-l-4 border-teal-600 bg-slate-50 p-4 dark:bg-slate-800">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{source.title}</h3>
                    <dl className="my-3 space-y-2 text-sm text-slate-700 dark:text-slate-200">
                      {source.passages.map(passage => (
                        <div key={passage.label}>
                          <dt className="font-semibold">{passage.label}</dt>
                          <dd>{passage.text}</dd>
                        </div>
                      ))}
                    </dl>
                    <Link className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 underline dark:text-teal-300" to={source.href}>
                      {source.handbook} <ArrowUpRight aria-hidden="true" size={14} />
                    </Link>
                  </section>
                ))}
              </>
            ) : busy && index === turns.length - 1 ? (
              <p role="status" className="text-sm text-slate-600 dark:text-slate-300">Finding relevant handbook sections…</p>
            ) : (
              <div className="flex flex-wrap items-center gap-3 text-sm text-slate-700 dark:text-slate-200">
                <p>Study guidance is temporarily unavailable.</p>
                <button type="button" className="font-semibold underline" disabled={busy} onClick={() => {
                  setHistory(current => ({ ...current, [mode]: current[mode].filter(item => item.id !== turn.id) }));
                  void ask(turn.question);
                }}>Retry</button>
              </div>
            )}
          </article>
        ))}
      </div>

      <form className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900 sm:p-6" onSubmit={event => {
        event.preventDefault();
        void ask(question);
      }}>
        {mode === 'notes' && (
          <label className={labels}>Revision handbook
            <select aria-label="Revision handbook" className={`mt-1 ${control}`} value={subject} disabled={busy || catalog.isLoading} onChange={event => {
              setSubject(event.target.value);
              setHistory(current => ({ ...current, notes: [] }));
            }}>
              <option value="">{catalog.isLoading ? 'Loading handbooks…' : 'Select a handbook'}</option>
              {catalog.data?.map(item => <option key={item.slug} value={item.slug}>{item.title}</option>)}
            </select>
            {catalog.isError && <button className="mt-2 block underline" type="button" onClick={() => void catalog.refetch()}>Reload handbooks</button>}
          </label>
        )}
        {mode === 'solve' && (
          <label className={labels}>Guidance level
            <select aria-label="Guidance level" value={detail} disabled={busy} onChange={event => setDetail(event.target.value === 'walkthrough' ? 'walkthrough' : 'hint')} className={`mt-1 ${control}`}>
              <option value="hint">Hint</option>
              <option value="walkthrough">Concept and pattern</option>
            </select>
          </label>
        )}
        <label className={labels}>Your question
          <textarea className={`mt-1 resize-y ${control}`} value={question} onChange={event => setQuestion(event.target.value)} rows={3} maxLength={2400} placeholder={mode === 'solve' ? 'Paste the problem or describe where you are stuck' : 'Ask about binary search, heaps, TCP, or another concept'} />
        </label>
        <button disabled={busy || !question.trim() || (mode === 'notes' && !subject)} type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          <Send size={16} aria-hidden="true" /> Ask
        </button>
      </form>
    </section>
  );
}
