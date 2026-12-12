import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { Editor } from '@tiptap/core';
import { normalizeNewlines, restoreSourceChanges } from '@kanso/editor/source-newlines';
import { readVisualMarkdown, writeVisualMarkdown } from '@kanso/editor/visual-markdown';
import { decodeEditorCommand, encodeEditorMessage, type EditorEvent } from './editor-protocol';
import { probeVisualExtensions } from './probe-visual-extensions';

const host = window as Window & { ReactNativeWebView?: { postMessage: (data: string) => void } };
const parent = document.querySelector<HTMLElement>('#editor')!;
const mode = document.querySelector<HTMLButtonElement>('#mode')!;
const bold = document.querySelector<HTMLButtonElement>('#bold')!;
mode.disabled = true;

let sessionId = 0;
let source: EditorView | undefined;
let visual: Editor | undefined;
let readContent = () => '';
let composing = false;

function send(message: EditorEvent) {
  host.ReactNativeWebView?.postMessage(encodeEditorMessage(message));
}

function openSource(content: string) {
  visual?.destroy();
  visual = undefined;
  parent.replaceChildren();
  let raw = content;
  source = new EditorView({
    parent,
    state: EditorState.create({
      doc: normalizeNewlines(content),
      extensions: [
        markdown(),
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ 'aria-label': 'Markdown source', dir: 'auto' }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) raw = restoreSourceChanges(raw, update.changes);
        }),
      ],
    }),
  });
  readContent = () => raw;
  mode.textContent = 'Visual';
  bold.disabled = true;
  bold.setAttribute('aria-pressed', 'false');
}

function openVisual(content: string) {
  const element = document.createElement('div');
  const nextEditor = new Editor({
    element,
    extensions: probeVisualExtensions,
    injectCSS: false,
    editorProps: { attributes: { 'aria-label': 'Visual Markdown', dir: 'auto' } },
    onTransaction: ({ editor }) => bold.setAttribute('aria-pressed', String(editor.isActive('bold'))),
  });
  try {
    const original = readVisualMarkdown(content, nextEditor.schema);
    nextEditor.commands.setContent(original.document);
    source?.destroy();
    source = undefined;
    parent.replaceChildren(element);
    visual = nextEditor;
    readContent = () => writeVisualMarkdown(original, nextEditor.state.doc).content;
    mode.textContent = 'Source';
    bold.disabled = false;
  } catch (error) {
    nextEditor.destroy();
    throw error;
  }
}

parent.addEventListener('compositionstart', () => { composing = true; });
parent.addEventListener('compositionend', () => { composing = false; });
parent.addEventListener('click', (event) => {
  if (event.target instanceof Element && event.target.closest('a')) event.preventDefault();
});
bold.addEventListener('mousedown', (event) => event.preventDefault());
bold.addEventListener('click', () => {
  if (!composing) visual?.chain().focus().toggleBold().run();
});
mode.addEventListener('click', () => {
  if (composing || source?.composing || visual?.view.composing) return;
  const content = readContent();
  if (visual) {
    openSource(content);
  } else {
    try {
      openVisual(content);
    } catch {
      mode.textContent = 'Visual unavailable';
    }
  }
});

function receive(event: MessageEvent<string>) {
  if (typeof event.data !== 'string') return;
  const message = decodeEditorCommand(event.data);
  if (message?.type === 'load' && message.sessionId > sessionId) {
    source?.destroy();
    composing = false;
    openSource(message.content);
    sessionId = message.sessionId;
    mode.disabled = false;
    send({ type: 'loaded', sessionId });
  }
  if (message?.type === 'read' && message.sessionId === sessionId) {
    const { requestId } = message;
    const content = composing || source?.composing || visual?.view.composing ? null : readContent();
    if (content === null) send({ type: 'unavailable', sessionId, requestId });
    else send({ type: 'snapshot', sessionId, requestId, content });
  }
}

// Android and iOS deliver native postMessage on different DOM targets.
window.addEventListener('message', receive);
document.addEventListener('message', receive as EventListener);
send({ type: 'ready' });
