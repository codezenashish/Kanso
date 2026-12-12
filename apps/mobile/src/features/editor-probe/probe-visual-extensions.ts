import { Extension, Node, getSchema } from '@tiptap/core';
import CodeBlock from '@tiptap/extension-code-block';
import Document from '@tiptap/extension-document';
import { ListItem } from '@tiptap/extension-list';
import StarterKit from '@tiptap/starter-kit';
import { safeHref } from '@kanso/editor/safe-href';

const Frontmatter = Node.create({
  name: 'yaml_frontmatter',
  atom: true,
  selectable: false,
  addAttributes: () => ({ source: { default: '', rendered: false } }),
  renderHTML: () => ['div', { hidden: '', contenteditable: 'false' }],
});

const PreservedMarkdown = Node.create({
  name: 'preserved_markdown',
  group: 'block',
  content: 'text*',
  atom: true,
  code: true,
  marks: '',
  renderHTML: () => ['pre', { contenteditable: 'false', 'aria-label': 'Preserved Markdown' }, 0],
});

const MarkdownAttributes = Extension.create({
  name: 'probeMarkdownAttributes',
  addGlobalAttributes: () => [
    {
      types: ['paragraph', 'heading', 'blockquote', 'horizontalRule', 'codeBlock',
        'bulletList', 'orderedList', 'yaml_frontmatter', 'preserved_markdown'],
      attributes: { sourceIndex: { default: null, rendered: false } },
    },
    {
      types: ['orderedList', 'bulletList'],
      attributes: { tight: { default: false, rendered: false } },
    },
  ],
});

export const probeVisualExtensions = [
  Document.extend({ content: 'yaml_frontmatter? block+' }),
  StarterKit.configure({
    document: false,
    codeBlock: false,
    listItem: false,
    trailingNode: false,
    link: { openOnClick: false, autolink: false, linkOnPaste: false, isAllowedUri: safeHref },
  }),
  CodeBlock.extend({ addAttributes: () => ({ params: { default: '', rendered: false } }) }),
  ListItem.extend({
    content: 'block+',
    addAttributes: () => ({ checked: { default: null, rendered: false } }),
  }),
  Frontmatter,
  PreservedMarkdown,
  MarkdownAttributes,
];

export const probeVisualSchema = getSchema(probeVisualExtensions);
