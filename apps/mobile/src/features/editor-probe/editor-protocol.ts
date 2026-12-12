const protocolVersion = 1;
export const probeDocumentId = 'desktop-markdown-fixture';
const maxContentLength = 256 * 1024;

type EditorSession = { sessionId: number };
type Request = EditorSession & { requestId: number };

export type EditorCommand =
  | (EditorSession & { type: 'load'; content: string })
  | (Request & { type: 'read' });

export type EditorEvent =
  | { type: 'ready' }
  | (EditorSession & { type: 'loaded' })
  | (Request & { type: 'snapshot'; content: string })
  | (Request & { type: 'unavailable' });

export function encodeEditorMessage(message: EditorCommand | EditorEvent) {
  return JSON.stringify({ version: protocolVersion, documentId: probeDocumentId, ...message });
}

function parseMessage(raw: string) {
  if (raw.length > maxContentLength * 6 + 512) return null;
  try {
    const value = JSON.parse(raw);
    if (value?.version === protocolVersion && value.documentId === probeDocumentId) return value;
  } catch {
    return null;
  }
  return null;
}

const isId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
const isContent = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= maxContentLength;

export function decodeEditorCommand(raw: string): EditorCommand | null {
  const message = parseMessage(raw);
  if (!isId(message?.sessionId)) return null;
  const { type, sessionId, requestId, content } = message;
  if (type === 'load' && isContent(content)) return { type, sessionId, content };
  if (type === 'read' && isId(requestId)) return { type, sessionId, requestId };
  return null;
}

export function decodeEditorEvent(raw: string): EditorEvent | null {
  const message = parseMessage(raw);
  if (message?.type === 'ready') return { type: 'ready' };
  if (!isId(message?.sessionId)) return null;
  const { type, sessionId, requestId, content } = message;
  if (type === 'loaded') return { type, sessionId };
  if (!isId(requestId)) return null;
  if (type === 'unavailable') return { type, sessionId, requestId };
  if (type === 'snapshot' && isContent(content)) return { type, sessionId, requestId, content };
  return null;
}
