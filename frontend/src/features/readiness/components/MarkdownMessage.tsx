import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx} className="font-semibold">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[12px] text-slate-900 dark:bg-slate-800 dark:text-emerald-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // Ignore clipboard denial
    }
  };

  return (
    <div className="my-2 overflow-hidden rounded-xl border border-slate-200 bg-[#0D3532] text-emerald-50 dark:border-slate-700">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
        <span>{lang || 'code'}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] hover:bg-white/10 cursor-pointer"
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownMessage({ content }: { content: string }) {
  const blocks = content.split(/(```[\w+-]*\n[\s\S]*?```)/g);

  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {blocks.map((block, bIdx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const firstNl = block.indexOf('\n');
          const lang = firstNl > 3 ? block.slice(3, firstNl).trim() : '';
          const code = firstNl > 0 ? block.slice(firstNl + 1, -3).trimEnd() : block.slice(3, -3);
          return <CodeBlock key={bIdx} code={code} lang={lang} />;
        }

        const lines = block.split('\n');
        return (
          <div key={bIdx} className="space-y-1.5">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return null;
              if (trimmed.startsWith('### ')) {
                return (
                  <h4 key={lIdx} className="pt-1 text-sm font-bold text-slate-950 dark:text-white">
                    {renderInline(trimmed.slice(4))}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h3 key={lIdx} className="pt-1 text-base font-bold text-slate-950 dark:text-white">
                    {renderInline(trimmed.slice(3))}
                  </h3>
                );
              }
              if (/^[-*]\s+/.test(trimmed)) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-1">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-teal-600 dark:bg-teal-400" />
                    <span className="min-w-0 flex-1">{renderInline(trimmed.replace(/^[-*]\s+/, ''))}</span>
                  </div>
                );
              }
              if (/^\d+\.\s+/.test(trimmed)) {
                const match = trimmed.match(/^(\d+\.)\s+(.*)$/);
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-1">
                    <span className="shrink-0 font-semibold text-teal-700 dark:text-teal-300">
                      {match?.[1]}
                    </span>
                    <span className="min-w-0 flex-1">{renderInline(match?.[2] ?? trimmed)}</span>
                  </div>
                );
              }
              return (
                <p key={lIdx} className="whitespace-pre-wrap">
                  {renderInline(line)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
