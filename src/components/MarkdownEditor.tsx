"use client";

import { useRef, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import { Button, cx } from "./ui";

const previewComponents: Components = {
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  strong: ({ children }) => (
    <strong className="font-semibold text-gray-900">{children}</strong>
  ),
  em: ({ children }) => <em className="italic">{children}</em>,
  h1: ({ children }) => (
    <h1 className="mb-2 mt-3 text-lg font-bold text-gray-900 first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-2 mt-3 text-base font-semibold text-gray-900 first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-1.5 mt-2 text-sm font-semibold text-gray-900 first:mt-0">
      {children}
    </h3>
  ),
  ul: ({ children }) => (
    <ul className="mb-2 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-2 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>
  ),
  li: ({ children }) => <li>{children}</li>,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="font-medium text-blue-600 underline hover:text-blue-700"
    >
      {children}
    </a>
  ),
  blockquote: ({ children }) => (
    <blockquote className="mb-2 border-l-4 border-gray-300 pl-3 text-gray-600 last:mb-0">
      {children}
    </blockquote>
  ),
  code: ({ children }) => (
    <code className="rounded bg-gray-100 px-1 py-0.5 font-mono text-xs text-gray-800">
      {children}
    </code>
  ),
  hr: () => <hr className="my-3 border-gray-200" />,
};

export function MarkdownPreview({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "text-sm leading-relaxed text-gray-800",
        className,
      )}
    >
      {value.trim() ? (
        <ReactMarkdown components={previewComponents}>
          {value}
        </ReactMarkdown>
      ) : (
        <p className="text-sm text-gray-400">Nada para visualizar.</p>
      )}
    </div>
  );
}

export function MarkdownEditor({
  id,
  value,
  onChange,
  rows = 10,
  placeholder,
  disabled,
  className,
  initialMode,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  initialMode?: "edit" | "preview";
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [showPreview, setShowPreview] = useState(() =>
    initialMode === "preview"
      ? true
      : initialMode === "edit"
        ? false
        : Boolean(value.trim()),
  );

  function applyFormat(prefix: string, suffix: string, placeholder: string) {
    const textarea = textareaRef.current;
    if (!textarea || disabled) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = value.slice(start, end) || placeholder;
    const nextValue =
      value.slice(0, start) + prefix + selected + suffix + value.slice(end);

    onChange(nextValue);

    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + prefix.length,
        start + prefix.length + selected.length,
      );
    });
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (!(event.ctrlKey || event.metaKey)) return;

    if (event.key.toLowerCase() === "b") {
      event.preventDefault();
      applyFormat("**", "**", "texto em negrito");
    }

    if (event.key.toLowerCase() === "i") {
      event.preventDefault();
      applyFormat("_", "_", "texto em itálico");
    }
  }

  return (
    <div
      className={cx(
        "overflow-hidden rounded-lg border border-gray-300 bg-white shadow-sm transition-colors focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20",
        disabled && "bg-gray-50",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-gray-50 px-2 py-1.5">
        {showPreview ? (
          <span className="px-1 text-xs font-medium text-gray-500">
            Pré-visualização
          </span>
        ) : (
          <div className="flex items-center gap-1" role="toolbar">
            <Button
              variant="ghost"
              size="sm"
              className="px-2 py-1"
              onClick={() => applyFormat("**", "**", "texto em negrito")}
              disabled={disabled}
              title="Negrito (Ctrl+B)"
              aria-label="Negrito"
            >
              <span className="font-bold">B</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="px-2 py-1"
              onClick={() => applyFormat("_", "_", "texto em itálico")}
              disabled={disabled}
              title="Itálico (Ctrl+I)"
              aria-label="Itálico"
            >
              <span className="italic">I</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="px-2 py-1"
              onClick={() => applyFormat("## ", "", "Título")}
              disabled={disabled}
              title="Título"
              aria-label="Título"
            >
              H
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="px-2 py-1"
              onClick={() => applyFormat("- ", "", "Item da lista")}
              disabled={disabled}
              title="Lista"
              aria-label="Lista"
            >
              •
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="px-2 py-1"
              onClick={() =>
                applyFormat("[", "](https://)", "texto do link")
              }
              disabled={disabled}
              title="Link"
              aria-label="Link"
            >
              Link
            </Button>
          </div>
        )}

        <div className="flex items-center gap-1 rounded-md bg-gray-200/70 p-0.5">
          <button
            type="button"
            onClick={() => setShowPreview(false)}
            className={cx(
              "rounded px-2.5 py-1 text-xs font-semibold transition-colors",
              !showPreview
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-600 hover:text-gray-900",
            )}
          >
            Editar
          </button>
          <button
            type="button"
            onClick={() => setShowPreview(true)}
            className={cx(
              "rounded px-2.5 py-1 text-xs font-semibold transition-colors",
              showPreview
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-600 hover:text-gray-900",
            )}
          >
            Visualizar
          </button>
        </div>
      </div>

      {showPreview ? (
        <MarkdownPreview
          value={value}
          className="min-h-[180px] px-4 py-3"
        />
      ) : (
        <textarea
          ref={textareaRef}
          id={id}
          rows={rows}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full resize-y border-0 bg-transparent px-3 py-2 text-sm leading-relaxed text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-0 disabled:cursor-not-allowed"
        />
      )}

      <div className="border-t border-gray-100 bg-gray-50/60 px-3 py-1.5 text-[11px] text-gray-500">
        Markdown: <strong>**negrito**</strong>, <em>_itálico_</em> e listas.
        A IA converterá para o padrão do WhatsApp na resposta.
      </div>
    </div>
  );
}
