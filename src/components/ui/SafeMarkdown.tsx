import React from 'react';
import { ExternalLink } from 'lucide-react';
import { parseSafeMarkdown, type SafeInlineNode } from '../../core/safeMarkdown';

export interface SafeMarkdownProps {
  markdown: string;
  opensInBrowserLabel?: string;
  onOpenExternal?: (url: string) => void;
  className?: string;
  onTruncatedDetected?: (truncated: boolean) => void;
}

const renderInlines = (
  nodes: SafeInlineNode[],
  onOpenExternal: (url: string) => void,
  opensInBrowserLabel: string,
  keyPrefix: string
): React.ReactNode =>
  nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (node.type) {
      case 'text':
        return <React.Fragment key={key}>{node.value}</React.Fragment>;
      case 'bold':
        return (
          <strong key={key} className="font-semibold text-[var(--sh-text-primary)]">
            {renderInlines(node.children, onOpenExternal, opensInBrowserLabel, key)}
          </strong>
        );
      case 'italic':
        return (
          <em key={key} className="italic text-[var(--sh-text-primary)]">
            {renderInlines(node.children, onOpenExternal, opensInBrowserLabel, key)}
          </em>
        );
      case 'code':
        return (
          <code
            key={key}
            className="rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] px-1 py-0.5 font-mono text-[10.5px] text-[var(--sh-text-primary)]"
          >
            {node.value}
          </code>
        );
      case 'link':
        return (
          <button
            key={key}
            type="button"
            onClick={() => onOpenExternal(node.url)}
            aria-label={`${node.label} (${opensInBrowserLabel})`}
            title={node.url}
            className="inline-flex items-baseline gap-0.5 break-all text-left text-[var(--sh-accent-text)] underline underline-offset-2 transition hover:opacity-85 focus-visible:outline-2"
          >
            <span>{node.label}</span>
            <ExternalLink className="inline h-2.5 w-2.5 shrink-0 translate-y-[1px]" aria-hidden="true" />
          </button>
        );
    }
  });

export const SafeMarkdown: React.FC<SafeMarkdownProps> = React.memo(
  ({
    markdown,
    opensInBrowserLabel = 'opens in browser',
    onOpenExternal,
    className = '',
    onTruncatedDetected,
  }) => {
    const { blocks, truncated } = React.useMemo(() => parseSafeMarkdown(markdown), [markdown]);

    React.useEffect(() => {
      onTruncatedDetected?.(truncated);
    }, [truncated, onTruncatedDetected]);

    const handleOpen = React.useCallback(
      (url: string) => {
        if (onOpenExternal) {
          onOpenExternal(url);
          return;
        }
        if (window.shamata?.openExternalHttps) {
          void window.shamata.openExternalHttps(url);
        }
      },
      [onOpenExternal]
    );

    return (
      <div className={`min-w-0 space-y-2.5 break-words text-[11.5px] leading-relaxed text-[var(--sh-text-secondary)] ${className}`}>
        {blocks.map((block, bIdx) => {
          const key = `md-${bIdx}`;
          switch (block.type) {
            case 'heading': {
              // Map Markdown headings to h3/h4 so modal title stays h2 (proper ARIA hierarchy)
              if (block.level === 1 || block.level === 2) {
                return (
                  <h3
                    key={key}
                    className="border-b border-[var(--sh-border-subtle)] pb-1 text-[13px] font-semibold text-[var(--sh-text-primary)]"
                  >
                    {renderInlines(block.children, handleOpen, opensInBrowserLabel, key)}
                  </h3>
                );
              }
              return (
                <h4 key={key} className="text-[12px] font-semibold text-[var(--sh-text-primary)]">
                  {renderInlines(block.children, handleOpen, opensInBrowserLabel, key)}
                </h4>
              );
            }
            case 'paragraph':
              return (
                <p key={key} className="min-w-0">
                  {renderInlines(block.children, handleOpen, opensInBrowserLabel, key)}
                </p>
              );
            case 'list': {
              const ListTag = block.ordered ? 'ol' : 'ul';
              return (
                <ListTag
                  key={key}
                  className={`space-y-1 pl-4 ${block.ordered ? 'list-decimal' : 'list-disc'}`}
                >
                  {block.items.map((item, iIdx) => (
                    <li key={`${key}-${iIdx}`} className="min-w-0">
                      {renderInlines(item, handleOpen, opensInBrowserLabel, `${key}-${iIdx}`)}
                    </li>
                  ))}
                </ListTag>
              );
            }
            case 'blockquote':
              return (
                <blockquote
                  key={key}
                  className="rounded-r-[var(--sh-radius-btn,3px)] border-l-2 border-[var(--sh-accent-text)] bg-[var(--sh-bg-panel)] px-3 py-1.5 text-[11px] text-[var(--sh-text-secondary)]"
                >
                  {renderInlines(block.children, handleOpen, opensInBrowserLabel, key)}
                </blockquote>
              );
            case 'codeblock':
              return (
                <pre
                  key={key}
                  className="overflow-x-auto rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-border-subtle)] bg-[var(--sh-bg-elevated)] p-2.5 font-mono text-[10.5px] leading-snug text-[var(--sh-text-primary)]"
                >
                  <code>{block.code}</code>
                </pre>
              );
            case 'table':
              return (
                <div
                  key={key}
                  className="overflow-x-auto rounded-[var(--sh-radius-btn,3px)] border border-[var(--sh-border-subtle)]"
                >
                  <table className="w-full border-collapse text-left font-mono text-[11px] tabular-nums">
                    <thead className="bg-[var(--sh-bg-elevated)] text-[var(--sh-text-primary)]">
                      <tr>
                        {block.headers.map((h, hIdx) => (
                          <th
                            key={`${key}-h-${hIdx}`}
                            className="border-b border-[var(--sh-border-subtle)] px-2.5 py-1.5 font-semibold"
                          >
                            {renderInlines(h, handleOpen, opensInBrowserLabel, `${key}-h-${hIdx}`)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {block.rows.map((row, rIdx) => (
                        <tr
                          key={`${key}-r-${rIdx}`}
                          className="border-b border-[var(--sh-border-subtle)] last:border-b-0"
                        >
                          {row.map((cell, cIdx) => (
                            <td key={`${key}-r-${rIdx}-c-${cIdx}`} className="px-2.5 py-1.5 align-top">
                              {renderInlines(cell, handleOpen, opensInBrowserLabel, `${key}-r-${rIdx}-c-${cIdx}`)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            case 'hr':
              return <hr key={key} className="border-[var(--sh-border-subtle)]" />;
          }
        })}
      </div>
    );
  }
);
