import { useImperativeHandle, useMemo, useRef, type CSSProperties, type Ref } from 'react';
import { Add01Icon, FileTextIcon } from '@hugeicons/core-free-icons';
import { AppIcon } from '@/components/ui/app-icon';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '@/components/ui/button';
import { getNoteFormat, isSourceOnlyNote } from '@/lib/workspace-tree';
import { updateSettings, useSettingsStore } from '@/stores/settings-store';
import { useUiStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { EditorLayout } from './editor-layout';
import type { WikiEditorActions } from './wiki-visual';
import { MarkdownEditor, type MarkdownEditorHandle } from './markdown-editor';

export type EditorWorkspaceHandle = {
  navigateToOffset: (offset: number, end?: number) => void;
  rememberSelection: () => void;
  focus: () => void;
};

type EditorWorkspaceProps = {
  ref?: Ref<EditorWorkspaceHandle>;
  onCursorOffset?: (offset: number) => void;
};

function changeEditorLayout(editorLayout: EditorLayout) {
  updateSettings({ editorLayout });
}

export function EditorWorkspace({ ref, onCursorOffset }: EditorWorkspaceProps) {
  const { editorView, editorLayout, editorFont, editorFontSize, editorLineHeight } = useSettingsStore(
    useShallow((state) => ({
      editorView: state.settings.editorView,
      editorLayout: state.settings.editorLayout,
      editorFont: state.settings.editorFont,
      editorFontSize: state.settings.editorFontSize,
      editorLineHeight: state.settings.editorLineHeight,
    })),
  );
  const {
    note,
    wikiSuggestions,
    followWikiLink,
    createWikiNote,
    describeCreateWikiNote,
    previewWikiLink,
    changeContent,
    flushWorkspace,
  } = useWorkspaceStore(
    useShallow((state) => ({
      note: state.activeNode,
      wikiSuggestions: state.wikiSuggestions,
      followWikiLink: state.followWikiLink,
      createWikiNote: state.createWikiNote,
      describeCreateWikiNote: state.describeCreateWikiNote,
      previewWikiLink: state.previewWikiLink,
      changeContent: state.changeContent,
      flushWorkspace: state.flushWorkspace,
    })),
  );
  const { revealExplorer, beginDraft } = useUiStore(
    useShallow((state) => ({
      revealExplorer: state.revealExplorer,
      beginDraft: state.beginDraft,
    })),
  );

  const wiki = useMemo<WikiEditorActions>(() => ({
    suggestions: wikiSuggestions,
    follow: followWikiLink,
    create: createWikiNote,
    describeCreate: describeCreateWikiNote,
    preview: previewWikiLink,
  }), [wikiSuggestions, followWikiLink, createWikiNote, describeCreateWikiNote, previewWikiLink]);

  const typography = {
    '--editor-font-size': `${editorFontSize / 16}rem`,
    '--editor-line-height': editorLineHeight ?? undefined,
  } as CSSProperties;
  const editorRef = useRef<MarkdownEditorHandle>(null);
  useImperativeHandle(ref, () => ({
    navigateToOffset: (offset, end) => editorRef.current?.navigateToOffset(offset, end),
    rememberSelection: () => editorRef.current?.rememberSelection(),
    focus: () => editorRef.current?.focus(),
  }), []);

  if (!note) {
    return (
      <div className="m-auto px-4 text-center text-muted-foreground">
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-xl border bg-card">
          <AppIcon icon={FileTextIcon} size="large" />
        </div>
        <h2 className="heading">A little room to think.</h2>
        <p className="body-text mt-1 mb-4">Choose a note from your workspace, or create one to begin.</p>
        <Button variant="outline" size="default" onClick={() => {
          revealExplorer();
          beginDraft(null, 'file');
        }}><AppIcon icon={Add01Icon} /> Create a note</Button>
      </div>
    );
  }

  const format = getNoteFormat(note.name);
  const view = isSourceOnlyNote(note.name) ? 'source' : editorView;

  return (
    <section id="editor-workspace" aria-label="Editor" data-editor-font={editorFont} style={typography} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden px-4 pb-5 md:px-6">
      <MarkdownEditor
        key={`${note.id}:${format}`}
        ref={editorRef}
        noteId={note.id}
        onPrepareAttachment={flushWorkspace}
        value={note.content ?? ''}
        view={view}
        layout={editorLayout}
        onChangeLayout={changeEditorLayout}
        wiki={wiki}
        sourceLabel={format === 'text' ? 'Plain text' : format === 'yaml' ? 'YAML source' : undefined}
        onChange={changeContent}
        onCursorOffset={onCursorOffset}
      />
    </section>
  );
}
