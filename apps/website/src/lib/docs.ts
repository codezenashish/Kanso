import type { ComponentType } from "react";
import { docHref, type DocSection, type SearchDocument } from "./docs-links";

type DocModule = { default: ComponentType; docsIndex: string };
type Doc = {
  title: string;
  path: string;
  description: string;
  load: () => Promise<DocModule>;
};

const groups: { title: string; pages: Doc[] }[] = [
  {
    title: "Getting Started",
    pages: [
      { title: "Introduction", path: "", description: "Get to know the Kanso desktop Markdown workspace.", load: () => import("../content/docs/getting-started/introduction.mdx") },
      { title: "Download and Installation", path: "getting-started/download", description: "Choose a published installer for your computer.", load: () => import("../content/docs/getting-started/download.mdx") },
      { title: "Windows, Linux, and macOS", path: "getting-started/platforms", description: "Install Kanso on your desktop operating system.", load: () => import("../content/docs/getting-started/platforms.mdx") },
      { title: "First Workspace", path: "getting-started/first-workspace", description: "Create, organize, and save your first notes.", load: () => import("../content/docs/getting-started/first-workspace.mdx") },
    ],
  },
  {
    title: "User Guide",
    pages: [
      { title: "Markdown Editor", path: "user-guide/markdown-editor", description: "Write in Source or Visual mode and link related notes.", load: () => import("../content/docs/user-guide/markdown-editor.mdx") },
      { title: "Notes and Folders", path: "user-guide/notes-and-folders", description: "Organize the workspace and find your notes.", load: () => import("../content/docs/user-guide/notes-and-folders.mdx") },
      { title: "Editor Tabs", path: "user-guide/editor-tabs", description: "Keep several files open and cycle through them.", load: () => import("../content/docs/user-guide/editor-tabs.mdx") },
      { title: "Keyboard Shortcuts", path: "user-guide/keyboard-shortcuts", description: "Use the command palette and the shortcuts implemented in Kanso.", load: () => import("../content/docs/user-guide/keyboard-shortcuts.mdx") },
      { title: "Focus Mode", path: "user-guide/focus-mode", description: "Hide workspace panels while you write.", load: () => import("../content/docs/user-guide/focus-mode.mdx") },
      { title: "Import and Export", path: "user-guide/import-and-export", description: "Move Markdown notes in and out of Kanso.", load: () => import("../content/docs/user-guide/import-and-export.mdx") },
      { title: "Local Storage and Privacy", path: "user-guide/local-storage-and-privacy", description: "Understand where workspace data lives and how to back it up.", load: () => import("../content/docs/user-guide/local-storage-and-privacy.mdx") },
    ],
  },
  {
    title: "Developer Guide",
    pages: [
      { title: "Project Setup", path: "developer-guide/project-setup", description: "Set up the toolchain and run native Kanso from a checkout.", load: () => import("../content/docs/developer-guide/project-setup.mdx") },
      { title: "Architecture", path: "developer-guide/architecture", description: "Understand the desktop app, Rust backend, and shared packages.", load: () => import("../content/docs/developer-guide/architecture.mdx") },
      { title: "Building from Source", path: "developer-guide/building-from-source", description: "Build the desktop binary and native installers.", load: () => import("../content/docs/developer-guide/building-from-source.mdx") },
      { title: "Contributing", path: "developer-guide/contributing", description: "Propose a change, run checks, and open a pull request.", load: () => import("../content/docs/developer-guide/contributing.mdx") },
    ],
  },
  {
    title: "Reference",
    pages: [
      { title: "Troubleshooting", path: "troubleshooting", description: "Resolve common installation, search, and workspace issues.", load: () => import("../content/docs/troubleshooting.mdx") },
      { title: "Changelog", path: "changelog", description: "Review the changes recorded for Kanso desktop releases.", load: () => import("../content/docs/changelog.mdx") },
    ],
  },
];

export const docPages = groups.flatMap(({ title, pages }) =>
  pages.map((page) => ({ ...page, category: title, href: docHref(page.path) })),
);

export const docNavigation = groups.map(({ title, pages }) => ({
  title,
  pages: pages.map(({ title, path }) => ({ title, href: docHref(path) })),
}));

export function getDocSections(module: DocModule): DocSection[] {
  return JSON.parse(module.docsIndex);
}

export async function getSearchDocuments(): Promise<SearchDocument[]> {
  "use cache";
  return Promise.all(docPages.map(async ({ title, path, category, load }) => ({
    title, path, category, sections: getDocSections(await load()),
  })));
}
