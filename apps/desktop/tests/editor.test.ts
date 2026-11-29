import { visualSchema } from '../src/components/editor/extensions/visual-extensions';
import { describe, expect, it } from 'vitest';
import { parseSafeLinkInput, readVisualMarkdown, writeVisualMarkdown } from '@kanso/editor/visual-markdown';

describe('Markdown editor', () => {
  it('preserves untouched Markdown including Windows newlines and custom blocks', () => {
    const source = '---\r\ntags: [release]\r\n---\r\n\r\n# Notes\r\n\r\n[[Reference|Read more]] and $x^2$.\r\n\r\n```mermaid\r\nflowchart LR\r\nA --> B\r\n```\r\n';
    const parsed = readVisualMarkdown(source, visualSchema);
    expect(writeVisualMarkdown(parsed, parsed.document).content).toBe(source);
  });

  it('validates editor link protocols while preserving local and HTTPS destinations', () => {
    expect(parseSafeLinkInput('https://example.com/a b')).toEqual({ href: 'https://example.com/a%20b', invalid: false });
    expect(parseSafeLinkInput('./other.md')).toEqual({ href: './other.md', invalid: false });
    expect(parseSafeLinkInput('file:///document.md').invalid).toBe(true);
  });
});
