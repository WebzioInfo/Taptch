import React, { useMemo, useRef, useState } from 'react';
import { Search, Wand2, ChevronUp, ChevronDown, X } from 'lucide-react';

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language: 'html' | 'css';
  placeholder?: string;
  rows?: number;
  ariaLabel?: string;
}

function formatCode(code: string, language: 'html' | 'css'): string {
  if (!code.trim()) return code;
  if (language === 'css') {
    return code
      .replace(/\s*{\s*/g, ' {\n  ')
      .replace(/;\s*/g, ';\n  ')
      .replace(/\s*}\s*/g, '\n}\n')
      .replace(/\n\s*\n+/g, '\n')
      .trim();
  }
  // Simple HTML indentation formatter
  const tokens = code.replace(/>\s*</g, '>\n<').split('\n');
  let indent = 0;
  const formatted: string[] = [];
  for (const raw of tokens) {
    const line = raw.trim();
    if (!line) continue;
    if (/^<\//.test(line) || /^\{\{\/(?:if|each)\}\}/.test(line)) {
      indent = Math.max(0, indent - 1);
    }
    formatted.push(`${'  '.repeat(indent)}${line}`);
    if (
      /^<[a-zA-Z][^>]*[^/]>$/.test(line) &&
      !/^<(?:img|br|hr|input|meta|link)\b/i.test(line) &&
      !/<\/[a-zA-Z]+>$/.test(line)
    ) {
      indent += 1;
    } else if (/^\{\{#(?:if|each)\b/.test(line) && !/\{\{\/(?:if|each)\}\}/.test(line)) {
      indent += 1;
    }
  }
  return formatted.join('\n');
}

export function CodeEditor({
  value,
  onChange,
  language,
  placeholder,
  rows = 12,
  ariaLabel,
}: CodeEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [matchIndex, setMatchIndex] = useState(0);

  const lineCount = useMemo(() => Math.max(1, value.split('\n').length), [value]);

  const matches = useMemo(() => {
    if (!searchQuery.trim()) return [] as number[];
    const q = searchQuery.toLowerCase();
    const lower = value.toLowerCase();
    const indices: number[] = [];
    let pos = 0;
    while ((pos = lower.indexOf(q, pos)) !== -1) {
      indices.push(pos);
      pos += q.length;
    }
    return indices;
  }, [value, searchQuery]);

  const jumpToMatch = (idx: number) => {
    if (matches.length === 0 || !textareaRef.current) return;
    const safeIdx = ((idx % matches.length) + matches.length) % matches.length;
    setMatchIndex(safeIdx);
    const start = matches[safeIdx];
    const end = start + searchQuery.length;
    textareaRef.current.focus();
    textareaRef.current.setSelectionRange(start, end);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      setShowSearch(true);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = `${value.slice(0, start)}  ${value.slice(end)}`;
      onChange(next);
      requestAnimationFrame(() => {
        el.setSelectionRange(start + 2, start + 2);
      });
    }
  };

  const handleScroll = () => {
    if (gutterRef.current && textareaRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  return (
    <div className="rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-raised)] overflow-hidden">
      {/* Toolbar */}
      <div className="px-2.5 py-1.5 border-b border-[var(--border)] bg-[var(--bg-surface)] flex items-center justify-between gap-2 text-[11px]">
        <span className="font-mono uppercase tracking-wider text-[var(--ink-muted)]">
          {language.toUpperCase()} · {lineCount} line{lineCount === 1 ? '' : 's'}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowSearch((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
            title="Search in code (Ctrl+F)"
          >
            <Search className="w-3 h-3" />
            <span>Find</span>
          </button>
          <button
            type="button"
            onClick={() => onChange(formatCode(value, language))}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
            title="Format code"
          >
            <Wand2 className="w-3 h-3" />
            <span>Format</span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      {showSearch && (
        <div className="px-2.5 py-1.5 border-b border-[var(--border)] bg-[var(--bg-raised)] flex items-center gap-2 text-[11px]">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setMatchIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                jumpToMatch(matchIndex + (e.shiftKey ? -1 : 1));
              }
            }}
            placeholder={`Search ${language.toUpperCase()}...`}
            className="flex-1 min-h-[26px] px-2 rounded bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--ink)]"
          />
          <span className="text-[var(--ink-muted)] tabular-nums">
            {matches.length > 0 ? `${(matchIndex % matches.length) + 1}/${matches.length}` : '0/0'}
          </span>
          <button
            type="button"
            onClick={() => jumpToMatch(matchIndex - 1)}
            disabled={matches.length === 0}
            className="p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink)] disabled:opacity-40"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => jumpToMatch(matchIndex + 1)}
            disabled={matches.length === 0}
            className="p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink)] disabled:opacity-40"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowSearch(false)}
            className="p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Editor Body with Line Numbers */}
      <div className="flex relative">
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-10 py-2.5 px-1.5 text-right font-mono text-[11px] leading-[1.55] text-[var(--ink-subtle)] bg-[var(--bg-surface)]/50 border-r border-[var(--border)] select-none overflow-hidden shrink-0"
          style={{ maxHeight: `${rows * 1.55 * 11 + 20}px` }}
        >
          {Array.from({ length: lineCount }, (_, i) => (
            <div key={i + 1}>{i + 1}</div>
          ))}
        </div>
        <textarea
          ref={textareaRef}
          aria-label={ariaLabel || `${language.toUpperCase()} code editor`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onScroll={handleScroll}
          rows={rows}
          spellCheck={false}
          placeholder={placeholder}
          className="flex-1 p-2.5 bg-transparent font-mono text-[11px] leading-[1.55] text-[var(--ink)] focus:outline-none resize-y"
        />
      </div>
    </div>
  );
}
