import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bot, ExternalLink, MessageSquare, Send, X } from 'lucide-react';
import { readinessService, type CopilotMessage } from '../../../services/readinessService';
import { MarkdownMessage } from './MarkdownMessage';

export function GlobalCopilotDrawer() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [pending, setPending] = useState(false);

  // Hide the floating button on the full Pluto page itself
  if (location.pathname.startsWith('/pluto') || location.pathname.startsWith('/readiness/copilot')) {
    return null;
  }

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const prompt = input.trim();
    if (!prompt || pending) return;

    setInput('');
    const userId = `drawer-u-${Date.now()}`;
    setMessages((prev) => [...prev, { id: userId, role: 'user', content: prompt }]);
    setPending(true);
    try {
      const res = await readinessService.sendCopilotChatRequest(prompt, 'quick-copilot', 'auto');
      setMessages((prev) => [
        ...prev,
        { id: `drawer-a-${Date.now()}`, role: 'assistant', content: res.answer, sources: res.sources },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `drawer-e-${Date.now()}`, role: 'assistant', content: 'Could not reach DevTrack Copilot. Try again or open the full Copilot.' },
      ]);
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Pluto"
          className="fixed bottom-20 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#0F766E] px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-transform hover:scale-[1.02] hover:bg-[#0D625B] md:bottom-6 cursor-pointer"
        >
          <MessageSquare size={15} />
          Ask Pluto
        </button>
      )}

      {open && (
        <aside
          aria-label="Quick Copilot Drawer"
          className="fixed bottom-20 right-4 z-50 flex h-[460px] w-[min(92vw,390px)] flex-col overflow-hidden rounded-2xl border border-[#E5E3DC] bg-white shadow-2xl md:bottom-6 dark:border-white/15 dark:bg-[#14191F]"
        >
          <div className="flex items-center justify-between border-b border-[#E5E3DC] bg-[#FAF9F6] px-4 py-3 dark:border-white/10 dark:bg-[#1B222A]">
            <div className="flex items-center gap-2">
              <Bot size={18} className="text-[#0F766E] dark:text-emerald-400" />
              <span className="text-sm font-bold text-[#111315] dark:text-white">Pluto</span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/pluto"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-[#ECFDF5] dark:text-emerald-400"
              >
                Full View <ExternalLink size={11} />
              </Link>
              <button
                type="button"
                aria-label="Close Copilot"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-[#5A5E66] hover:bg-slate-200/60 cursor-pointer dark:text-[#A6B0BD]"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
            {messages.length === 0 && (
              <p className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-3 text-xs text-[#5A5E66] dark:border-white/10 dark:bg-white/5 dark:text-[#A6B0BD]">
                Ask Pluto about DSA problems (method &amp; hints first), core CS &amp; engineering concepts, or your DevTrack career readiness.
              </p>
            )}
            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-xl px-3 py-2 text-xs ${
                  m.role === 'user'
                    ? 'ml-8 bg-[#ECFDF5] text-[#0F766E] font-medium dark:bg-teal-950/50 dark:text-teal-200'
                    : 'mr-4 bg-[#FAF9F6] text-[#111315] dark:bg-[#1B222A] dark:text-[#F3F5F7]'
                }`}
              >
                {m.role === 'assistant' ? <MarkdownMessage content={m.content} /> : m.content}
              </div>
            ))}
            {pending && <p className="text-xs text-[#5A5E66] dark:text-[#A6B0BD]">Thinking…</p>}
          </div>

          <form onSubmit={(e) => void handleSend(e)} className="flex items-center gap-2 border-t border-[#E5E3DC] p-3 dark:border-white/10">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about DSA, CS concepts, or career readiness..."
              aria-label="Quick Copilot message"
              className="min-w-0 flex-1 rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] px-3 py-2 text-xs text-[#111315] focus:border-[#0F766E] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#1B222A] dark:text-white"
            />
            <button
              type="submit"
              disabled={pending || !input.trim()}
              aria-label="Send quick message"
              className="rounded-xl bg-[#0F766E] p-2 text-white hover:bg-[#0D625B] disabled:opacity-40 cursor-pointer"
            >
              <Send size={14} />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
