import React from 'react';

function renderInlineFormatting(text: string): React.ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((token, i) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={i} className="font-semibold text-slate-900 dark:text-slate-100">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs text-slate-800 dark:text-slate-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{token}</React.Fragment>;
  });
}

export function MarkdownRenderer({ content }: { content: string }) {
  const blocks = content.split(/```([\s\S]*?)```/g);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
      {blocks.map((block, bIdx) => {
        if (bIdx % 2 === 1) {
          const lines = block.split('\n');
          const firstLine = lines[0]?.trim();
          const codeBody =
            firstLine && /^[a-zA-Z0-9_-]+$/.test(firstLine)
              ? lines.slice(1).join('\n')
              : block;
          return (
            <pre
              key={bIdx}
              className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-900 text-slate-100 p-3 font-mono text-xs"
            >
              <code>{codeBody.trim()}</code>
            </pre>
          );
        }

        const lines = block.split('\n');
        return (
          <div key={bIdx} className="space-y-1.5">
            {lines.map((rawLine, lIdx) => {
              const line = rawLine.trim();
              if (!line) return <div key={lIdx} className="h-1" />;

              if (line.startsWith('### ')) {
                return (
                  <h4
                    key={lIdx}
                    className="text-sm font-semibold text-slate-900 dark:text-slate-100 pt-1"
                  >
                    {renderInlineFormatting(line.slice(4))}
                  </h4>
                );
              }
              if (line.startsWith('## ')) {
                return (
                  <h3
                    key={lIdx}
                    className="text-base font-semibold text-slate-900 dark:text-slate-100 pt-1.5"
                  >
                    {renderInlineFormatting(line.slice(3))}
                  </h3>
                );
              }
              if (line.startsWith('# ')) {
                return (
                  <h2
                    key={lIdx}
                    className="text-lg font-semibold text-slate-900 dark:text-slate-100 pt-1.5"
                  >
                    {renderInlineFormatting(line.slice(2))}
                  </h2>
                );
              }
              if (/^[-*]\s+/.test(line)) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-2">
                    <span className="text-slate-400 select-none">•</span>
                    <span>{renderInlineFormatting(line.replace(/^[-*]\s+/, ''))}</span>
                  </div>
                );
              }
              if (/^\d+\.\s+/.test(line)) {
                const match = line.match(/^(\d+\.)\s+(.*)$/);
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-2">
                    <span className="font-mono text-xs font-medium text-slate-500 pt-0.5 select-none">
                      {match?.[1]}
                    </span>
                    <span>{renderInlineFormatting(match?.[2] || line)}</span>
                  </div>
                );
              }

              return <p key={lIdx}>{renderInlineFormatting(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}
