import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Markdown } from '../src/components/Markdown';

describe('Markdown collapsible summaries', () => {
  it('renders inline math in a details summary with KaTeX', () => {
    const html = renderToStaticMarkup(
      <Markdown>{'<details><summary>Đáp án $x^2 + 1$</summary>Phần thân $y=2$.</details>'}</Markdown>,
    );

    const summary = html.match(/<summary>([\\s\\S]*?)<\\/summary>/)?.[1] ?? '';
    expect(summary).toContain('katex');
    expect(summary).not.toContain('$x^2 + 1$');
    expect(html).toContain('katex');
    expect(html).toContain('y=2');
  });
});
