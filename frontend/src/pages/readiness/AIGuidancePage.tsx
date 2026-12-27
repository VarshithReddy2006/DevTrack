import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUp,
  Bot,
  Check,
  Code2,
  Compass,
  Copy,
  FileText,
  History,
  Lightbulb,
  MessageSquarePlus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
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
    accent: 'text-teal-700 bg-teal-50 dark:text-teal-300 dark:bg-teal-950/60',
  },
  {
    category: 'No-Spoiler Hint',
    question: suggestions[1],
    icon: Lightbulb,
    accent: 'text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/50',
  },
  {
    category: 'Revision Notes',
    question: suggestions[2],
    icon: FileText,
    accent: 'text-sky-700 bg-sky-50 dark:text-sky-300 dark:bg-sky-950/50',
  },
  {
    category: 'Career & Resume',
    question: suggestions[3],
    icon: Compass,
    accent: 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/50',
  },
];

const FOLLOW_UP_CHIPS = [
  'Trace this on a small example',
  'What edge cases should I watch out for?',
  'Give me another hint without full code',
  'I tried it — walk through the approach',
  'What is the time and space complexity?',
];

export default function AIGuidancePage() {
  const [params] = useSearchParams();
  const prefill = (params.get('q') ?? params.get('prompt') ?? '').trim().slice(0, MAX_PROMPT_LENGTH);
  const [threadId, setThreadId] = useState(DEFAULT_THREAD_ID);
  const [threads, setThreads] = useState<CopilotThreadSummary[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [hintOnly, setHintOnly] = useState(() =>
    /without giving away full code|no spoiler/i.test(prefill)
  );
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

    const requestsWalkthrough =
      !/\bno\s*spoiler\b|\bwithout\s+giving\s+away\b|\bwithout\s+full\s+code\b/i.test(prompt) &&
      /\b(?:walk\s*through|walkthrough|full\s+(?:approach|solution|code|walkthrough|answer)|step[- ]by[- ]step\s+(?:approach|solution|walkthrough)|show\s+(?:me\s+)?(?:the\s+)?(?:full\s+)?(?:solution|code|approach)|i\s+tried\s+it|reveal\s+(?:the\s+)?solution)\b/i.test(
        prompt
      );
    const requestsTraceOrEdgeCases =
      (!/\bstack\s+trace\b/i.test(prompt) &&
        /\b(?:trac(?:e|ing)|dry[- ]?run(?:ning)?|(?:edge|corner|boundary)\s*cases?|debug(?:ging)?|failing\s+test(?:s|\s+case)?)\b/i.test(
          prompt
        )) ||
      /\b(?:dry[- ]?run(?:ning)?|(?:edge|corner|boundary)\s*cases?)\b/i.test(prompt) ||
      /\b(?:fix|check|trace)\s+(?:my|this)\s+(?:code|logic|approach|solution)\b/i.test(prompt) ||
      /\bwhy\s+(?:is|does)\s+(?:my|this)\s+(?:code|logic|approach|solution)\s+(?:fail(?:ing)?|wrong|not\s+work(?:ing)?|give\s+tle|time\s*out)\b/i.test(
        prompt
      );
    const isCareerOrNotesPrompt =
      /\b(?:revision notes|study notes|notes on|notes (?:for|about)|revise|resume|ats|cv|bullet\s*points?|portfolio|career|job\s*target|target\s*role|placement ready|am i ready|roadmap|devtrack|my\s+(?:dsa|readiness|skills|projects?|progress|score))\b/i.test(
        prompt
      );
    const effectiveMode: CopilotMode =
      hintOnly && !isCareerOrNotesPrompt && !requestsWalkthrough ? 'dsa' : 'auto';
    const effectivePrompt =
      effectiveMode === 'dsa' &&
      !requestsTraceOrEdgeCases &&
      !/\bhint\b|\bwithout giving away\b|\bno spoiler\b/i.test(prompt)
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
        result = await readinessService.sendCopilotChatStream(effectivePrompt, threadId, effectiveMode, (partial) => {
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
          threadId === DEFAULT_THREAD_ID && effectiveMode === 'auto'
            ? await readinessService.sendCopilotChatRequest(effectivePrompt)
            : await readinessService.sendCopilotChatRequest(effectivePrompt, threadId, effectiveMode);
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
    setHistoryOpen(false);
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
  const isScopeRefusal =
    lastMessage?.role === 'assistant' &&
    lastMessage.content.includes("DevTrack's engineering and career readiness assistant, so I can only help with");
  const isCareerReply =
    lastMessage?.role === 'assistant' &&
    /###\s*(?:direct answer|based on your devtrack progress|next steps)\b/i.test(lastMessage.content);
  const isWalkthroughReply =
    lastMessage?.role === 'assistant' &&
    /###\s*(?:simple intuition|how it works|quick example|walkthrough)\b|\b(?:approach & complexity|dry run & complexity)\b/i.test(
      lastMessage.content
    ) &&
    !/###\s*(?:method to use|guiding hints|hint|step-by-step trace|key edge cases to test)\b/i.test(
      lastMessage.content
    );
  const showStudyFollowUps =
    !pending &&
    lastMessage?.role === 'assistant' &&
    Boolean(lastMessage.content.trim()) &&
    !isScopeRefusal &&
    !isCareerReply &&
    (Boolean(lastMessage.sources?.length) ||
      hintOnly ||
      /method to use|guiding hints|thinking hint|### hint\b|step-by-step trace|key edge cases to test|quick check/i.test(
        lastMessage.content
      ));
  const visibleFollowUpChips = isWalkthroughReply
    ? FOLLOW_UP_CHIPS.filter(
        chip => chip !== 'I tried it — walk through the approach' && chip !== 'Give me another hint without full code'
      )
    : FOLLOW_UP_CHIPS;
  const savedThreads = threads.filter(t => t.threadId !== DEFAULT_THREAD_ID);

  return (
    <main className="mx-auto flex h-[calc(100dvh-7.25rem)] min-h-[460px] w-full max-w-4xl flex-col overflow-hidden px-3 sm:px-6">
      {/* Minimal Studio Header */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-black/[0.06] pb-3 dark:border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#0D3532] to-teal-600 text-white shadow-xs">
            <Sparkles size={15} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-slate-950 dark:text-white">
                Pluto
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Engineering AI
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setHistoryOpen(v => !v)}
            aria-expanded={historyOpen}
            className="inline-flex items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-teal-400 hover:text-teal-800 cursor-pointer dark:border-white/10 dark:bg-slate-900 dark:text-slate-200"
          >
            <History size={13} />
            <span>History</span>
            {savedThreads.length > 0 && (
              <span className="rounded-full bg-slate-100 px-1.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {1 + savedThreads.length}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={pending || loading}
            onClick={startNewThread}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D3532] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 cursor-pointer dark:bg-teal-700 dark:hover:bg-teal-600"
          >
            <MessageSquarePlus size={13} /> New Chat
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              disabled={pending || loading}
              onClick={() => void clearHistory()}
              className="inline-flex items-center gap-1 rounded-xl border border-black/[0.08] bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-rose-300 hover:text-rose-700 disabled:opacity-50 cursor-pointer dark:border-white/10 dark:bg-slate-900 dark:text-slate-300"
            >
              <RotateCcw size={13} />
              <span className="hidden sm:inline">Clear conversation</span>
            </button>
          )}
        </div>
      </header>

      {/* Slide-down Thread History Panel */}
      {historyOpen && (
        <aside
          aria-label="Conversation threads"
          className="mt-3 shrink-0 rounded-2xl border border-black/[0.08] bg-white p-3 shadow-sm dark:border-white/10 dark:bg-slate-900"
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Conversations
            </span>
            <button
              type="button"
              aria-label="Close history"
              onClick={() => setHistoryOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800"
            >
              <X size={13} />
            </button>
          </div>
          <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                setThreadId(DEFAULT_THREAD_ID);
                setHistoryOpen(false);
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                threadId === DEFAULT_THREAD_ID
                  ? 'bg-teal-50 text-teal-900 ring-1 ring-teal-300 dark:bg-teal-950/60 dark:text-teal-200 dark:ring-teal-700'
                  : 'border border-slate-200 bg-slate-50/70 text-slate-700 hover:border-teal-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${threadId === DEFAULT_THREAD_ID ? 'bg-teal-600' : 'bg-slate-400'}`} />
              Main Pluto Chat
            </button>

            {savedThreads.map(t => (
              <div
                key={t.threadId}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs ${
                  threadId === t.threadId
                    ? 'bg-teal-50 text-teal-900 font-semibold ring-1 ring-teal-300 dark:bg-teal-950/60 dark:text-teal-200 dark:ring-teal-700'
                    : 'border border-slate-200 bg-slate-50/70 text-slate-700 hover:border-teal-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setThreadId(t.threadId);
                    setHistoryOpen(false);
                  }}
                  className="max-w-[180px] truncate cursor-pointer"
                >
                  {t.title || t.threadId}
                </button>
                <button
                  type="button"
                  aria-label={`Delete thread ${t.title || t.threadId}`}
                  onClick={() => void clearHistory(t.threadId)}
                  className="rounded p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
          </div>
        </aside>
      )}

      {/* Main Conversation Stream */}
      <section aria-label="Copilot conversation" className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto py-4 pr-1">
          {loading && (
            <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500 dark:text-slate-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-teal-600" />
              Loading conversation…
            </div>
          )}

          {!loading && messages.length === 0 && (
            <div className="flex h-full flex-col justify-center py-2">
              <div className="mb-5 text-center">
                <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0D3532] to-teal-600 text-white shadow-sm">
                  <Bot size={20} />
                </div>
                <h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl dark:text-white">
                  What are we mastering today?
                </h2>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                  DSA methods &amp; no-spoiler hints, core CS concepts, and DevTrack career readiness in one place.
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
                      className="group flex items-start gap-3 rounded-2xl border border-black/[0.06] bg-white p-3.5 text-left shadow-2xs transition-all hover:-translate-y-0.5 hover:border-teal-400/70 hover:shadow-sm cursor-pointer dark:border-white/10 dark:bg-slate-900 dark:hover:border-teal-600"
                    >
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${card.accent}`}>
                        <Icon size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          {card.category}
                        </span>
                        <span className="mt-0.5 block text-[13px] font-semibold leading-snug text-slate-800 group-hover:text-teal-900 dark:text-slate-100 dark:group-hover:text-white">
                          {card.question}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <ol aria-label="Messages" className="space-y-5">
            {messages.map(message => (
              <li
                key={message.id}
                className={`flex items-start gap-3 ${message.role === 'user' ? 'justify-end' : ''}`}
              >
                {message.role === 'assistant' && (
                  <div
                    aria-hidden="true"
                    className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0D3532] to-teal-600 text-white shadow-2xs"
                  >
                    <Bot size={16} />
                  </div>
                )}

                <div
                  className={`min-w-0 break-words text-sm leading-relaxed ${
                    message.role === 'user'
                      ? 'max-w-[80%] rounded-2xl rounded-br-sm bg-[#0D3532] px-4 py-2.5 text-white shadow-xs dark:bg-teal-700'
                      : 'flex-1 rounded-2xl border border-black/[0.06] bg-white px-5 py-4 text-slate-900 shadow-2xs dark:border-white/10 dark:bg-slate-900 dark:text-slate-100'
                  }`}
                >
                  <span className="sr-only">{message.role === 'user' ? 'You' : 'Pluto'}</span>
                  {message.role === 'assistant' ? (
                    <MarkdownMessage content={message.content} />
                  ) : (
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  )}

                  {message.role === 'assistant' && (message.content || message.sources?.length) && (
                    <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-2.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      {message.content && (
                        <button
                          type="button"
                          onClick={() => void copyMessage(message.id, message.content)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors hover:bg-slate-100 hover:text-teal-700 cursor-pointer dark:hover:bg-slate-800"
                        >
                          {copiedMsgId === message.id ? <Check size={12} /> : <Copy size={12} />}
                          {copiedMsgId === message.id ? 'Copied' : 'Copy'}
                        </button>
                      )}
                      {!!message.sources?.length && (
                        <details className="inline-block">
                          <summary className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/50">
                            Sources ({message.sources.length})
                          </summary>
                          <ul className="mt-2 space-y-1.5 pl-2 text-xs">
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
            <div className="mt-4 flex flex-wrap gap-2 pl-11">
              {visibleFollowUpChips.map(chip => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => void send(chip)}
                  className="rounded-full border border-black/[0.08] bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition-all hover:border-teal-500 hover:bg-teal-50/50 hover:text-teal-800 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          {pending && (
            <div role="status" className="mt-4 flex items-center gap-2.5 pl-11 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="inline-flex gap-1">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-600 [animation-delay:-0.3s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-600 [animation-delay:-0.15s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-600" />
              </span>
              Thinking…
            </div>
          )}

          {error && (
            <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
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

        {/* Docked Composer */}
        <div className="shrink-0 pt-2">
          <form
            onSubmit={submit}
            className="rounded-2xl border border-black/[0.08] bg-white p-2.5 shadow-sm focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-500/15 dark:border-white/10 dark:bg-slate-900"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={composer}
                aria-label="Message Pluto"
                placeholder="Ask Pluto about DSA (method & hints first), CS concepts, or your career readiness…"
                value={input}
                maxLength={MAX_PROMPT_LENGTH}
                rows={1}
                onChange={event => setInput(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void send(input);
                  }
                }}
                className="min-h-[38px] max-h-32 min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-slate-950 placeholder:text-slate-400 focus:outline-none dark:text-white"
              />
              <button
                aria-label="Send message"
                type="submit"
                disabled={loading || pending || !input.trim()}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0D3532] text-white transition-colors hover:bg-teal-800 disabled:opacity-35 cursor-pointer dark:bg-teal-700 dark:hover:bg-teal-600"
              >
                <ArrowUp size={17} />
              </button>
            </div>

            <div className="mt-1.5 flex items-center justify-between border-t border-slate-100 px-1.5 pt-1.5 text-[11px] text-slate-400 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={hintOnly}
                  onClick={() => setHintOnly(v => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    hintOnly
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  <Lightbulb size={11} /> No-Spoiler Hint
                </button>
                <span className="hidden sm:inline">Enter to send · Shift+Enter for new line</span>
              </div>
              {input.length > MAX_PROMPT_LENGTH - 300 && (
                <span>
                  {input.length}/{MAX_PROMPT_LENGTH}
                </span>
              )}
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}
