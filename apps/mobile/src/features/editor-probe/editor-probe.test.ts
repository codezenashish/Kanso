import { EditorState } from '@codemirror/state';
import { normalizeNewlines, restoreSourceChanges } from '@kanso/editor/source-newlines';
import { readVisualMarkdown, writeVisualMarkdown } from '@kanso/editor/visual-markdown';
import { describe, expect, it } from 'vitest';
import { desktopFixture, inputFixture } from './editor-fixtures';
import { decodeEditorCommand, decodeEditorEvent, encodeEditorMessage } from './editor-protocol';
import { probeVisualSchema } from './probe-visual-extensions';

describe('V01 editor compatibility', () => {
  it.each([desktopFixture, inputFixture, '', '\r\n  \r\n'])('preserves unchanged source and visual text (%#)', (content) => {
    const parsed = readVisualMarkdown(content, probeVisualSchema);
    expect(writeVisualMarkdown(parsed, parsed.document).content).toBe(content);
  });

  it('formats one visual heading without rewriting unsupported desktop blocks', () => {
    const parsed = readVisualMarkdown(desktopFixture, probeVisualSchema);
    const heading = parsed.document.child(1);
    const bold = probeVisualSchema.marks.bold.create();
    const formatted = heading.type.create(heading.attrs, probeVisualSchema.text('Notes', [bold]));
    const document = parsed.document.copy(parsed.document.content.replaceChild(1, formatted));
    const output = writeVisualMarkdown(parsed, document).content;

    expect(output).toBe(desktopFixture.replace('# Notes', '# **Notes**'));
  });

  it('preserves mixed line endings outside a Unicode source edit', () => {
    const source = '# Notes\r\n\r日本語\nLast line\r\n';
    const state = EditorState.create({ doc: normalizeNewlines(source) });
    const position = state.doc.line(3).to;
    const { changes } = state.update({ changes: { from: position, insert: ' 👩🏽‍💻\n追記' } });

    expect(restoreSourceChanges(source, changes)).toBe('# Notes\r\n\r日本語 👩🏽‍💻\r\n追記\nLast line\r\n');
  });
});

describe('V01 editor messages', () => {
  it('round-trips source as data, including script text and line endings', () => {
    const content = '</script>\r\n日本語';
    const load = { type: 'load', sessionId: 1, content } as const;
    const snapshot = { type: 'snapshot', sessionId: 1, requestId: 2, content } as const;
    expect(decodeEditorCommand(encodeEditorMessage(load))).toEqual(load);
    expect(decodeEditorEvent(encodeEditorMessage(snapshot))).toEqual(snapshot);
  });

  it('rejects malformed, mismatched, or oversized messages', () => {
    const load = encodeEditorMessage({ type: 'load', sessionId: 1, content: 'Text' });
    expect(decodeEditorCommand('{')).toBeNull();
    expect(decodeEditorCommand(load.replace('"version":1', '"version":2'))).toBeNull();
    expect(decodeEditorCommand(load.replace('desktop-markdown-fixture', 'another-document'))).toBeNull();
    expect(decodeEditorCommand(load.replace('"sessionId":1', '"sessionId":0'))).toBeNull();
    expect(decodeEditorCommand(encodeEditorMessage({
      type: 'load', sessionId: 1, content: 'x'.repeat(256 * 1024 + 1),
    }))).toBeNull();
  });
});
