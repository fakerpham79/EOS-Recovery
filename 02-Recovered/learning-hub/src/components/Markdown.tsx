import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { ImageOff } from 'lucide-react';

type Segment =
  | { kind: 'md'; content: string }
  | { kind: 'details'; summary: string; content: string };

/**
 * Cleanly parses <details><summary>...</summary>...</details> blocks
 * while keeping literal code blocks and math intact.
 */
function parseDetailsSegments(input: string): Segment[] {
  const segments: Segment[] = [];
  const regex = /<details(?:\s[^>]*)?>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'md', content: input.slice(lastIndex, match.index) });
    }
    segments.push({
      kind: 'details',
      summary: match[1].replace(/<[^>]+>/g, '').trim() || 'Xem đáp án',
      content: match[2].trim(),
    });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ kind: 'md', content: input.slice(lastIndex) });
  }
  return segments;
}

/**
 * Normalizes simple inline HTML line breaks (<br>, <br/>) inside markdown tables/text
 * and <b>...</b> outside fenced code blocks so source tables render cleanly without rehype-raw.
 */
function preprocessMarkdown(raw: string): string {
  const parts = raw.split(/(```[\s\S]*?```)/g);
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part; // preserve fenced code blocks verbatim
      return part
        .replace(/<br\s*\/?>/gi, '  \n')
        .replace(/<b>([\s\S]*?)<\/b>/gi, '**$1**')
        .replace(/<strong>([\s\S]*?)<\/strong>/gi, '**$1**');
    })
    .join('');
}

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60);
}

export function extractHeadings(markdown: string): { id: string; text: string; level: number }[] {
  const result: { id: string; text: string; level: number }[] = [];
  const seen = new Map<string, number>();
  let inCode = false;
  for (const line of (markdown || '').split('\n')) {
    if (line.trim().startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const m = line.match(/^(#{1,3})\s+(.+)$/);
    if (m) {
      const level = m[1].length;
      const text = m[2].replace(/[*_`]/g, '').replace(/\$([^$]+)\$/g, '$1').trim();
      const base = slugifyHeading(text) || 'section';
      const count = seen.get(base) || 0;
      seen.set(base, count + 1);
      const id = count === 0 ? base : `${base}-${count}`;
      result.push({ id, text, level });
    }
  }
  return result;
}

function headingText(children: React.ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(headingText).join('');
  if (React.isValidElement(children)) {
    const props = children.props as { children?: React.ReactNode };
    return headingText(props?.children);
  }
  return '';
}

function SafeImage({ src, alt }: { src?: string; alt?: string }) {
  const [failed, setFailed] = React.useState(false);
  const isMissingRelative = !src || (!src.startsWith('http') && !src.startsWith('data:') && !src.startsWith('/'));

  if (failed || isMissingRelative) {
    return (
      <span className="my-3 flex items-center gap-3 rounded-xl border border-slate-600/35 bg-slate-900/70 px-4 py-3 text-xs text-slate-300">
        <ImageOff size={18} className="shrink-0 text-sky-400/80" />
        <span>
          <strong className="block text-slate-100">{alt || 'Hình minh họa gốc chưa đi kèm'}</strong>
          <span className="text-[11px] text-slate-400">
            Tài nguyên tham chiếu: <code>{src || 'không rõ đường dẫn'}</code> (không có trong gói dữ liệu khôi phục).
          </span>
        </span>
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt || ''}
      loading="lazy"
      onError={() => setFailed(true)}
      className="my-3 max-w-full rounded-xl border border-slate-700/50"
    />
  );
}

function MarkdownChunk({ content, enableAnchors, inline = false }: { content: string; enableAnchors?: boolean; inline?: boolean }) {
  const processed = React.useMemo(() => preprocessMarkdown(content), [content]);

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeKatex]}
      components={{
        ...(inline ? { p: ({ children }) => <>{children}</> } : {}),
        img: ({ src, alt }) => <SafeImage src={src} alt={alt} />,
        a: ({ href, children }) => {
          const isExternal = href?.startsWith('http');
          return (
            <a
              href={href}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
            >
              {children}
            </a>
          );
        },
        h1: ({ children }) => {
          const id = enableAnchors ? slugifyHeading(headingText(children)) : undefined;
          return <h1 id={id}>{children}</h1>;
        },
        h2: ({ children }) => {
          const id = enableAnchors ? slugifyHeading(headingText(children)) : undefined;
          return <h2 id={id}>{children}</h2>;
        },
        h3: ({ children }) => {
          const id = enableAnchors ? slugifyHeading(headingText(children)) : undefined;
          return <h3 id={id}>{children}</h3>;
        },
      }}
    >
      {processed}
    </ReactMarkdown>
  );
}

export function Markdown({
  children,
  enableAnchors = false,
}: {
  children: string;
  enableAnchors?: boolean;
}) {
  const raw = children || '*Chưa có nội dung.*';
  const segments = React.useMemo(() => parseDetailsSegments(raw), [raw]);

  return (
    <div className="markdown">
      {segments.map((seg, i) =>
        seg.kind === 'details' ? (
          <details className="md-details" key={i}>
            <summary><MarkdownChunk content={seg.summary} inline /></summary>
            <div className="md-details-body">
              <MarkdownChunk content={seg.content} />
            </div>
          </details>
        ) : (
          <MarkdownChunk key={i} content={seg.content} enableAnchors={enableAnchors} />
        ),
      )}
    </div>
  );
}
