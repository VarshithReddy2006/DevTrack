import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bot,
  Check,
  Code2,
  Compass,
  Copy,
  FileText,
  Lightbulb,
  MessageSquarePlus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  readinessService,
  type CopilotMessage,
  type CopilotMode,
  type CopilotThreadSummary,
} from '../../services/readinessService';
import { MarkdownMessage } from '../../features/readiness/components/MarkdownMessage';

const MAX_PROMPT_LENGTH = 2400;
const DEFAULT_THREAD_ID = 'career-copilot';

const suggestions = [
  'Explain binary tree level-order traversal',
  'Give me a hint for binary search',
  'Show me revision notes on TCP congestion control',
  'What should I practice based on my DSA progress?',
];

const STARTER_CARDS = [
  {
    category: 'DSA Walkthrough',
    question: suggestions[0],
    icon: Code2,
  },
  {
    category: 'No-Spoiler Hint',
    question: suggestions[1],
    icon: Lightbulb,
  },
  {
    category: 'Revision Notes',
    question: suggestions[2],
    icon: FileText,
  },
  {
    category: 'Career & Resume',
    question: suggestions[3],
    icon: Compass,
  },
];

const FOLLOW_UP_CHIPS = [
  'Give me another hint without full code',
  'What is the time and space complexity?',
  'What edge cases should I watch out for?',
];

export default function AIGuidancePage() {
  const [params] = useSearchParams();
  const prefill = (params.get('q') ?? params.get('prompt') ?? '').trim().slice(0, MAX_PROMPT_LENGTH);
  const [threadId, setThreadId] = useState(DEFAULT_THREAD_ID);
  const [threads, setThreads] = useState<CopilotThreadSummary[]>([]);
  const [hintOnly, setHintOnly] = useState(() =>
    /without giving away full code|no spoiler/i.test(prefill)
  );
  const mode: CopilotMode = hintOnly ? 'dsa' : 'auto';
  const [input, setInput] = useState(prefill);
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [failedPrompt, setFailedPrompt] = useState('');
  const [error, setError] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const busy = useRef(false);
  const nextId = useRef(0);
  const skipHistoryFetchRef = useRef<string | null>(null);
  const transcriptEnd = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (prefill) {
      setInput(current => current || prefill);
      if (/without giving away full code|no spoiler/i.test(prefill)) {
        setHintOnly(true);
      }
    }
  }, [prefill]);

  const refreshThreads = async () => {
    if (typeof readinessService.listCopilotThreads !== 'function') return;
    const list = await readinessService.listCopilotThreads();
    setThreads(list);
  };

  useEffect(() => {
    if (skipHistoryFetchRef.current === threadId) {
      skipHistoryFetchRef.current = null;
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    void Promise.all([
      readinessService.getCopilotHistory(threadId),
      typeof readinessService.listCopilotThreads === 'function'
        ? readinessService.listCopilotThreads()
        : Promise.resolve([]),
    ])
      .then(([history, threadList]) => {
        if (!active) return;
        setMessages(history);
        setThreads(threadList);
      })
      .catch(() => {
        if (active) setError('Could not load the conversation.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [threadId]);

  useEffect(() => {
    if (messages.length > 0) transcriptEnd.current?.scrollIntoView?.({ block: 'nearest' });
  }, [messages, pending]);

  async function send(question: string, retry = false) {
    const prompt = question.trim();
    if (loading || busy.current || !prompt || prompt.length > MAX_PROMPT_LENGTH) return;

    const effectivePrompt =
      hintOnly && !/\bhint\b|\bwithout giving away\b|\bno spoiler\b/i.test(prompt)
        ? `${prompt} (give a hint without giving away full code)`
        : prompt;

    busy.current = true;
    setPending(true);
    setError('');
    setFailedPrompt('');
    if (!retry) {
      setInput('');
      const id = 'local-' + nextId.current++;
      setMessages(current => [...(failedPrompt ? current.slice(0, -1) : current), { id, role: 'user', content: prompt }]);
    }

    const assistantId = 'local-' + nextId.current++;
    try {
      let result: { answer: string; sources?: CopilotMessage['sources'] };
      if (typeof readinessService.sendCopilotChatStream === 'function') {
        setMessages(current => [...current, { id: assistantId, role: 'assistant', content: '' }]);
        result = await readinessService.sendCopilotChatStream(effectivePrompt, threadId, mode, (partial) => {
          setMessages(current =>
            current.map(m => (m.id === assistantId ? { ...m, content: partial } : m))
          );
        });
        setMessages(current =>
          current.map(m =>
            m.id === assistantId ? { ...m, content: result.answer, sources: result.sources } : m
          )
        );
      } else {
        result =
          threadId === DEFAULT_THREAD_ID && mode === 'auto'
            ? await readinessService.sendCopilotChatRequest(effectivePrompt)
            : await readinessService.sendCopilotChatRequest(effectivePrompt, threadId, mode);
        setMessages(current => [...current, { id: assistantId, role: 'assistant', content: result.answer, sources: result.sources }]);
      }
      void refreshThreads();
    } catch (cause) {
      setMessages(current => current.filter(m => !(m.id === assistantId && !m.content)));
      setFailedPrompt(prompt);
      setError(cause && typeof cause === 'object' && 'statusCode' in cause && cause.statusCode === 503
        ? 'Career guidance is temporarily unavailable. You can retry or ask a study question.'
        : 'Could not get a response. Please try again.');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  async function clearHistory(targetThread = threadId) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError('');
    try {
      const result = await readinessService.clearCopilotHistory(targetThread);
      if (!result.success) throw new Error('Could not clear conversation');
      if (targetThread === threadId) {
        setMessages([]);
        setFailedPrompt('');
        composer.current?.focus();
      }
      void refreshThreads();
    } catch {
      setError('Could not clear the conversation. Please try again.');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  function startNewThread() {
    if (pending || loading) return;
    const newId = `copilot-${Date.now().toString(36)}`;
    skipHistoryFetchRef.current = newId;
    setThreadId(newId);
    setMessages([]);
    setFailedPrompt('');
    setError('');
    composer.current?.focus();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(input);
  }

  async function copyMessage(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(id);
      setTimeout(() => setCopiedMsgId(null), 1400);
    } catch {
      // Ignore clipboard denial
    }
  }

  const lastMessage = messages.at(-1);
  const showStudyFollowUps = !pending && lastMessage?.role === 'assistant' && Boolean(lastMessage.sources?.length);

  return (
    <main className="mx-auto flex h-[calc(100dvh-5.25rem)] min-h-[520px] w-full max-w-6xl flex-col overflow-hidden px-3 py-3 sm:px-6">
      {/* Unified Workspace Container */}
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs lg:grid-cols-[240px_1fr] dark:border-slate-800 dark:bg-slate-950">
        {/* Left Thread Rail */}
        <aside
          aria-label="Conversation threads"
          className="hidden min-h-0 flex-col border-r border-slate-200/80 bg-slate-50/60 p-3 lg:flex dark:border-slate-800 dark:bg-slate-900/40"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <Link
              to="/readiness"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-white hover:text-teal-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ArrowLeft size={14} /> Readiness
            </Link>
            <button
              type="button"
              disabled={pending || loading}
              onClick={startNewThread}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
            >
              <MessageSquarePlus size={14} /> New Chat
            </button>
          </div>

          <p className="mb-1.5 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Conversations
          </p>

          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
            <button
              type="button"
              onClick={() => setThreadId(DEFAULT_THREAD_ID)}
              className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                threadId === DEFAULT_THREAD_ID
                  ? 'bg-white text-teal-900 shadow-2xs ring-1 ring-teal-200 dark:bg-slate-900 dark:text-teal-200 dark:ring-teal-800'
                  : 'text-slate-600 hover:bg-white/80 dark:text-slate-300 dark:hover:bg-slate-900'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  threadId === DEFAULT_THREAD_ID ? 'bg-teal-600' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              />
              <span className="truncate">Main Copilot</span>
            </button>

            {threads
              .filter(t => t.threadId !== DEFAULT_THREAD_ID)
              .map(t => (
                <div
                  key={t.threadId}
                  className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs transition-colors ${
                    threadId === t.threadId
                      ? 'bg-white text-teal-900 font-semibold shadow-2xs ring-1 ring-teal-200 dark:bg-slate-900 dark:text-teal-200 dark:ring-teal-800'
                      : 'text-slate-600 hover:bg-white/80 dark:text-slate-300 dark:hover:bg-slate-900'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setThreadId(t.threadId)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        threadId === t.threadId ? 'bg-teal-600' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                    <span className="truncate">{t.title || t.threadId}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete thread ${t.title || t.threadId}`}
                    onClick={() => void clearHistory(t.threadId)}
                    className="shrink-0 rounded p-1 text-slate-400 opacity-0 transition-opacity hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 cursor-pointer dark:hover:bg-rose-950/40"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
          </div>
        </aside>

        {/* Main All-in-One Conversation Pane */}
        <section aria-label="Copilot conversation" className="flex min-h-0 flex-col bg-white dark:bg-slate-950">
          {/* Minimal Studio Header */}
          <header className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-2.5 sm:px-6 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <Link
                to="/readiness"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 lg:hidden dark:border-slate-800 dark:text-slate-300"
              >
                <ArrowLeft size={13} />
              </Link>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-700 text-white">
                <Sparkles size={14} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-sm font-bold tracking-tight text-slate-950 sm:text-base dark:text-white">
                    DevTrack Copilot
                  </h1>
                  <span className="hidden rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800 sm:inline dark:bg-teal-950/60 dark:text-teal-300">
                    All-in-One
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Start fresh thread"
                disabled={pending || loading}
                onClick={startNewThread}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-400 lg:hidden disabled:opacity-50 cursor-pointer dark:border-slate-800 dark:text-slate-200"
              >
                <MessageSquarePlus size={13} /> New Chat
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  disabled={pending || loading}
                  onClick={() => void clearHistory()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-rose-300 hover:text-rose-700 disabled:opacity-50 cursor-pointer dark:border-slate-800 dark:text-slate-300"
                >
                  <RotateCcw size={13} /> Clear conversation
                </button>
              )}
            </div>
          </header>

          {/* Scrollable Message Stream */}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-8">
            <div className="mx-auto max-w-3xl">
              {loading && (
                <div role="status" className="flex items-center gap-2 py-8 text-sm text-slate-500 dark:text-slate-400">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-teal-600" />
                  Loading conversation…
                </div>
              )}

              {!loading && messages.length === 0 && (
                <div className="py-6 sm:py-10">
                  <div className="mb-6 text-center">
                    <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                      <Bot size={22} />
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      Ask anything across DSA, CS Notes, Resume &amp; Career
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                      One unified assistant grounded in DevTrack&apos;s 24-topic DSA V2 curriculum, revision handbooks, and your progress.
                    </p>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {STARTER_CARDS.map(card => {
                      const Icon = card.icon;
                      return (
                        <button
                          type="button"
                          key={card.question}
                          aria-label={card.question}
                          disabled={pending}
                          onClick={() => void send(card.question)}
                          className="group flex flex-col items-start gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/40 p-3.5 text-left transition-all hover:border-teal-400 hover:bg-teal-50/30 cursor-pointer dark:border-slate-800 dark:bg-slate-900/40 dark:hover:border-teal-600"
                        >
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                            <Icon size={12} />
                            {card.category}
                          </span>
                          <span className="text-sm font-medium text-slate-800 group-hover:text-teal-950 dark:text-slate-200 dark:group-hover:text-white">
                            {card.question}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <ol aria-label="Messages" className="space-y-6">
                {messages.map(message => (
                  <li
                    key={message.id}
                    className={`flex items-start gap-3 ${message.role === 'user' ? 'justify-end' : ''}`}
                  >
                    {message.role === 'assistant' && (
                      <div
                        aria-hidden="true"
                        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                      >
                        <Bot size={15} />
                      </div>
                    )}
                    <div
                      className={`min-w-0 break-words text-sm leading-relaxed ${
                        message.role === 'user'
                          ? 'max-w-[82%] rounded-2xl bg-teal-700 px-4 py-2.5 text-white shadow-2xs dark:bg-teal-800'
                          : 'flex-1 text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      <span className="sr-only">{message.role === 'user' ? 'You' : 'Copilot'}</span>
                      {message.role === 'assistant' ? (
                        <MarkdownMessage content={message.content} />
                      ) : (
                        <p className="whitespace-pre-wrap">{message.content}</p>
                      )}

                      {message.role === 'assistant' && (message.content || message.sources?.length) && (
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                          {message.content && (
                            <button
                              type="button"
                              onClick={() => void copyMessage(message.id, message.content)}
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium hover:bg-slate-100 hover:text-teal-700 cursor-pointer dark:hover:bg-slate-800"
                            >
                              {copiedMsgId === message.id ? <Check size={12} /> : <Copy size={12} />}
                              {copiedMsgId === message.id ? 'Copied' : 'Copy'}
                            </button>
                          )}
                          {!!message.sources?.length && (
                            <details className="inline-block">
                              <summary className="cursor-pointer text-[11px] font-semibold text-slate-600 hover:text-teal-700 dark:text-slate-300">
                                Sources ({message.sources.length})
                              </summary>
                              <ul className="mt-1.5 space-y-1 text-xs">
                                {message.sources.map(source => {
                                  const label = `${source.handbook} · ${source.title}`;
                                  const className =
                                    'text-teal-700 underline decoration-teal-300 underline-offset-2 hover:text-teal-900 dark:text-teal-300';
                                  return (
                                    <li key={source.id}>
                                      {source.href.startsWith('https://') ? (
                                        <a href={source.href} target="_blank" rel="noopener noreferrer" className={className}>
                                          {label}
                                        </a>
                                      ) : (
                                        <Link to={source.href} className={className}>
                                          {label}
                                        </Link>
                                      )}
                                    </li>
                                  );
                                })}
                              </ul>
                            </details>
                          )}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ol>

              {showStudyFollowUps && (
                <div className="mt-4 flex flex-wrap gap-2 pl-10">
                  {FOLLOW_UP_CHIPS.map(chip => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => void send(chip)}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-teal-500 hover:bg-teal-50/40 hover:text-teal-800 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              )}

              {pending && (
                <div role="status" className="mt-4 flex items-center gap-2 pl-10 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span className="inline-flex gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-600 [animation-delay:-0.3s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-600 [animation-delay:-0.15s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-600" />
                  </span>
                  Working…
                </div>
              )}

              {error && (
                <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                  <span>{error}</span>
                  {failedPrompt && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => void send(failedPrompt, true)}
                      className="font-semibold underline cursor-pointer"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}
              <div ref={transcriptEnd} />
            </div>
          </div>

          {/* Bottom Composer Dock */}
          <div className="border-t border-slate-200/80 bg-slate-50/40 px-4 py-3 sm:px-8 dark:border-slate-800 dark:bg-slate-900/30">
            <form
              onSubmit={submit}
              className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-500/15 dark:border-slate-700 dark:bg-slate-950"
            >
              <textarea
                ref={composer}
                aria-label="Message DevTrack Copilot"
                placeholder="Ask about any DSA pattern, CS note, resume bullet, or next career step…"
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
                className="min-w-0 flex-1 resize-none bg-transparent px-2.5 py-1.5 text-sm text-slate-950 placeholder:text-slate-400 focus:outline-none dark:text-white"
              />
              <button
                aria-label="Send message"
                type="submit"
                disabled={loading || pending || !input.trim()}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white transition-colors hover:bg-teal-800 disabled:opacity-40 cursor-pointer"
              >
                <Send size={16} />
              </button>
            </form>
            <div className="mx-auto mt-1.5 flex max-w-3xl items-center justify-between px-1 text-[11px] text-slate-400">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={hintOnly}
                  onClick={() => setHintOnly(v => !v)}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    hintOnly
                      ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                      : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  <Lightbulb size={11} /> No-Spoiler Hint
                </button>
                <span className="hidden sm:inline">· Enter to send · Shift+Enter for new line</span>
              </div>
              {input.length > MAX_PROMPT_LENGTH - 300 && (
                <span>
                  {input.length}/{MAX_PROMPT_LENGTH}
                </span>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
