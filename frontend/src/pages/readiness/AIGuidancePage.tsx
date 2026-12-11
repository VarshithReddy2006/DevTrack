import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Bot, RotateCcw, Send } from 'lucide-react';
import { readinessService, type CopilotMessage } from '../../services/readinessService';

const MAX_PROMPT_LENGTH = 2400;
const suggestions = [
  'Explain binary tree level-order traversal',
  'Give me a hint for binary search',
  'Show me revision notes on TCP congestion control',
  'What should I practice based on my DSA progress?',
];

export default function AIGuidancePage() {
  const [params] = useSearchParams();
  const prefill = (params.get('q') ?? params.get('prompt') ?? '').trim().slice(0, MAX_PROMPT_LENGTH);
  const [input, setInput] = useState(prefill);
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [failedPrompt, setFailedPrompt] = useState('');
  const [error, setError] = useState('');
  const busy = useRef(false);
  const nextId = useRef(0);
  const transcriptEnd = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (prefill) setInput(current => current || prefill);
  }, [prefill]);

  useEffect(() => {
    let active = true;
    void readinessService.getCopilotHistory().then(history => {
      if (active) setMessages(history);
    }).catch(() => {
      if (active) setError('Could not load the conversation.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (messages.length > 0) transcriptEnd.current?.scrollIntoView?.({ block: 'nearest' });
  }, [messages, pending]);

  async function send(question: string, retry = false) {
    const prompt = question.trim();
    if (loading || busy.current || !prompt || prompt.length > MAX_PROMPT_LENGTH) return;

    busy.current = true;
    setPending(true);
    setError('');
    setFailedPrompt('');
    if (!retry) {
      setInput('');
      const id = 'local-' + nextId.current++;
      setMessages(current => [...(failedPrompt ? current.slice(0, -1) : current), { id, role: 'user', content: prompt }]);
    }

    try {
      const { answer, sources } = await readinessService.sendCopilotChatRequest(prompt);
      const id = 'local-' + nextId.current++;
      setMessages(current => [...current, { id, role: 'assistant', content: answer, sources }]);
    } catch (cause) {
      setFailedPrompt(prompt);
      setError(cause && typeof cause === 'object' && 'statusCode' in cause && cause.statusCode === 503
        ? 'Career guidance is temporarily unavailable. You can retry or ask a study question.'
        : 'Could not get a response. Please try again.');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  async function clearHistory() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError('');
    try {
      const result = await readinessService.clearCopilotHistory();
      if (!result.success) throw new Error('Could not clear conversation');
      setMessages([]);
      setFailedPrompt('');
      composer.current?.focus();
    } catch {
      setError('Could not clear the conversation. Please try again.');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(input);
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-8 pt-6 sm:px-8">
      <Link to="/readiness" className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-teal-700 dark:text-slate-300">
        <ArrowLeft size={16} /> Readiness
      </Link>
      <header className="mb-6 mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">DevTrack Copilot</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Ask a study question or get guidance based on your progress.</p>
        </div>
        {messages.length > 0 && (
          <button type="button" disabled={pending || loading} onClick={() => void clearHistory()} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:border-teal-400 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300">
            <RotateCcw size={16} /> Clear conversation
          </button>
        )}
      </header>
      <section aria-label="Copilot conversation" className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="min-h-64 max-h-[62vh] overflow-y-auto px-4 py-6 sm:px-6">
          {loading && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">Loading conversation…</p>}
          {!loading && messages.length === 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {suggestions.map(question => (
                <button type="button" key={question} disabled={pending} onClick={() => void send(question)} className="rounded-xl border border-slate-200 p-3 text-left text-sm font-medium text-slate-700 hover:border-teal-500 hover:text-teal-700 dark:border-slate-800 dark:text-slate-200">
                  {question}
                </button>
              ))}
            </div>
          )}
          <ol aria-label="Messages" className="space-y-5">
            {messages.map(message => (
              <li key={message.id} className={'flex items-start gap-3 ' + (message.role === 'user' ? 'justify-end' : '')}>
                {message.role === 'assistant' && <Bot aria-hidden="true" size={22} className="mt-2 shrink-0 text-teal-700 dark:text-teal-300" />}
                <div className={'min-w-0 max-w-[90%] break-words rounded-2xl px-4 py-3 text-sm leading-relaxed ' + (message.role === 'user' ? 'bg-teal-50 text-teal-950 dark:bg-teal-950 dark:text-teal-100' : 'bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100')}>
                  <span className="sr-only">{message.role === 'user' ? 'You' : 'Copilot'}</span>
                  <p className="whitespace-pre-wrap">{message.content}</p>
                  {!!message.sources?.length && (
                    <details className="mt-3 border-t border-slate-200 pt-2 dark:border-slate-700">
                      <summary className="cursor-pointer font-medium">Sources ({message.sources.length})</summary>
                      <ul className="mt-2 space-y-1">
                        {message.sources.map(source => <li key={source.id}><Link to={source.href} className="text-teal-700 underline dark:text-teal-300">{source.handbook} · {source.title}</Link></li>)}
                      </ul>
                    </details>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {pending && <p role="status" className="mt-3 text-sm text-slate-600 dark:text-slate-300">Working…</p>}
          {error && (
            <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-rose-700 dark:text-rose-300">
              {error}
              {failedPrompt && <button type="button" disabled={pending} onClick={() => void send(failedPrompt, true)} className="font-semibold underline">Retry</button>}
            </div>
          )}
          <div ref={transcriptEnd} />
        </div>
        <form onSubmit={submit} className="flex items-end gap-3 border-t border-slate-200 p-4 dark:border-slate-800">
          <textarea
            ref={composer}
            aria-label="Message DevTrack Copilot"
            placeholder="Message DevTrack Copilot"
            value={input}
            maxLength={MAX_PROMPT_LENGTH}
            rows={2}
            onChange={event => setInput(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void send(input);
              }
            }}
            className="min-w-0 flex-1 resize-y rounded-xl border border-slate-200 bg-transparent px-3 py-2 text-sm text-slate-950 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:text-white"
          />
          <button aria-label="Send message" type="submit" disabled={loading || pending || !input.trim()} className="inline-flex items-center justify-center rounded-xl bg-teal-700 p-3 text-white hover:bg-teal-800 disabled:opacity-40">
            <Send size={20} />
          </button>
        </form>
      </section>
    </main>
  );
}
