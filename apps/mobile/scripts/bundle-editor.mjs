import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const editorDirectory = new URL('../src/features/editor-probe/', import.meta.url);
const result = await build({
  configFile: false,
  publicDir: false,
  build: {
    target: 'es2020',
    write: false,
    lib: {
      entry: fileURLToPath(new URL('editor-web.ts', editorDirectory)),
      formats: ['iife'],
      name: 'KansoEditorProbe',
    },
  },
});
const [bundle, ...extraOutputs] = (Array.isArray(result) ? result : [result]).flatMap((output) => output.output);
if (extraOutputs.length > 0 || !bundle || bundle.type !== 'chunk') {
  throw new Error('The editor probe must bundle into a single script.');
}

const script = bundle.code.replace(/<\/script/gi, '<\\/script');
const scriptHash = createHash('sha256').update(script).digest('base64');
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${scriptHash}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>
:root { color-scheme: light dark; font: 16px system-ui, sans-serif; background: #f2eee5; color: #262522; }
@media (prefers-color-scheme: dark) { :root { background: #1b1b1a; color: #f1ece3; } }
body { box-sizing: border-box; margin: 0; height: 100vh; height: 100dvh; display: flex; flex-direction: column; }
nav { padding: 4px 8px; display: flex; flex-wrap: wrap; gap: 4px; }
button { min-height: 48px; padding: 0 12px; font: inherit; }
#editor { flex: 1; min-height: 0; overflow: auto; }
.tiptap { padding: 0 12px 24px; min-height: 85%; overflow-wrap: anywhere; }
.tiptap pre { white-space: pre-wrap; }
.cm-editor { height: 100%; }
.cm-scroller { overflow: auto; }
</style></head><body>
<nav aria-label="Editor controls">
<button id="mode" type="button">Visual</button>
<button id="bold" type="button" disabled>Bold</button>
</nav>
<div id="editor"></div>
<script>${script}</script></body></html>`;
const generatedDirectory = new URL('generated/', editorDirectory);
await mkdir(generatedDirectory, { recursive: true });
await writeFile(new URL('editor-html.ts', generatedDirectory), `export const editorHtml = ${JSON.stringify(html)};\n`);
