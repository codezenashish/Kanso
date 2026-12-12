import type { ReactNode } from "react";
import { BacklinkPreview } from "./backlink-preview";
import { PreviewIcon, type PreviewIconName } from "./kanso-preview-icons";

const editorLines = [
  "# Field notes",
  "",
  "A quiet place to collect ideas.",
  "",
  "## Next steps",
  "- Read [[Reference]]",
  "- Outline the first draft",
];

function Card({
  number,
  title,
  description,
  className,
  children,
  interactive = false,
}: {
  number: string;
  title: string;
  description: string;
  className: string;
  children: ReactNode;
  interactive?: boolean;
}) {
  return (
    <article className={`flex min-w-0 flex-col gap-4 border-r border-b border-border bg-surface p-6 lg:p-8 ${className}`}>
      <span className="site-label text-accent-text">F / {number}</span>
      <div>
        <h3 className="text-xl leading-tight font-semibold tracking-[-0.035em] lg:text-2xl">{title}</h3>
        <p className="site-copy mt-2">{description}</p>
      </div>
      <div aria-hidden={interactive ? undefined : true} className={`mt-auto pt-2 ${interactive ? "" : "[&_svg]:size-4"}`}>
        {children}
      </div>
    </article>
  );
}

function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden border border-border bg-surface-muted text-xs ${className}`}>
      {children}
    </div>
  );
}

function PreviewRow({ icon, children }: { icon: PreviewIconName; children: ReactNode }) {
  return (
    <div className="flex min-h-7 items-center gap-2 px-2 py-1 [&_svg]:shrink-0">
      <span className="text-accent-text"><PreviewIcon name={icon} /></span>
      {children}
    </div>
  );
}

function Key({ children }: { children: ReactNode }) {
  return <kbd className="rounded-control border border-border bg-surface px-1.5 py-0.5 font-mono text-[0.625rem] whitespace-nowrap">{children}</kbd>;
}

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="site-container site-section">
      <div className="site-grid items-end gap-y-3 border-t border-border-strong pt-4">
        <p className="site-label col-span-4 text-muted-foreground md:col-span-6 lg:col-span-12">Features</p>
        <h2 id="features-title" className="site-heading col-span-4 md:col-span-6 lg:col-span-8">Tools for connected notes.</h2>
      </div>

      <div className="mt-8 grid grid-cols-1 border-t border-l border-border md:grid-cols-2 lg:grid-cols-6">
        <Card
          number="01"
          className="md:col-span-2 lg:col-span-4"
          title="Markdown, your way"
          description="Switch between Markdown source and the visual editor. Add code blocks, tables, math, diagrams, and links between notes."
        >
          <Panel>
            <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
              <span className="flex items-center gap-1.5 font-medium">
                <PreviewIcon name="FileText" /> Field notes.md
              </span>
              <span className="text-muted-foreground">Source</span>
            </div>
            <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <ol className="space-y-1 px-3 py-4 font-mono leading-5">
                {editorLines.map((line, index) => (
                  <li key={index} className="grid grid-cols-[1rem_minmax(0,1fr)] gap-3">
                    <span className="text-right text-muted-foreground">{index + 1}</span>
                    <code className={line.startsWith("#") ? "font-semibold text-accent-text" : undefined}>{line || "\u00a0"}</code>
                  </li>
                ))}
              </ol>
              <div className="bg-surface px-4 py-4">
                <p className="site-label text-muted-foreground">Visual</p>
                <p className="mt-2 text-base font-semibold">Field notes</p>
                <p className="mt-2 text-muted-foreground">A quiet place to collect ideas.</p>
                <p className="mt-3 font-semibold">Next steps</p>
                <ul className="mt-1 list-disc pl-4">
                  <li>Read <span className="text-accent-text underline">Reference</span></li>
                  <li>Outline the first draft</li>
                </ul>
              </div>
            </div>
          </Panel>
        </Card>

        <Card number="02" className="lg:col-span-2" title="Local-first and offline" description="Write and search offline. Your workspace lives on your device and works without an account.">
          <Panel className="p-2">
            <PreviewRow icon="Monitor">Local workspace</PreviewRow>
          </Panel>
        </Card>

        <Card number="03" className="lg:col-span-2" title="Organize your workspace" description="Group notes in folders, star them, and import or export Markdown files.">
          <Panel className="p-2">
            <PreviewRow icon="FolderOpen">Projects</PreviewRow>
            <div className="ml-3 border-l border-border">
              <PreviewRow icon="FileText">Field notes.md</PreviewRow>
              <PreviewRow icon="FileText">Reference.md</PreviewRow>
            </div>
          </Panel>
        </Card>

        <Card number="04" className="lg:col-span-2" title="Command palette" description="Open the palette to run workspace actions from the keyboard.">
          <Panel className="p-2">
            <div className="flex items-center justify-between gap-2 border-b border-border px-2 pb-2">
              <span>Command palette</span><Key>Ctrl P</Key>
            </div>
            <div className="flex items-center justify-between gap-2 px-2 pt-2">
              <span>New note</span><Key>Ctrl N</Key>
            </div>
            <div className="flex items-center justify-between gap-2 px-2 pt-2">
              <span>Search workspace</span><Key>Ctrl K</Key>
            </div>
          </Panel>
        </Card>

        <Card number="05" className="lg:col-span-2" title="Auto-save" description="Save changes after a delay or when the app loses focus.">
          <Panel className="flex items-center justify-between gap-2 px-3 py-2.5">
            <span>Auto Save</span>
            <span className="rounded-control bg-surface px-1.5 py-1 font-medium text-accent-text">After Delay</span>
          </Panel>
        </Card>

        <Card interactive number="06" className="lg:col-span-3" title="Search and navigate" description="Search across your notes, jump through document outlines, and follow backlinks.">
          <Panel className="p-2">
            <div aria-hidden="true" className="rounded-control border border-border bg-surface">
              <PreviewRow icon="Search">field notes</PreviewRow>
            </div>
            <BacklinkPreview />
          </Panel>
        </Card>

        <Card number="07" className="lg:col-span-3" title="Tabs and focus mode" description="Keep related notes open and pin favorites. Hide the sidebars with Focus mode and press Escape to bring them back.">
          <Panel>
            <div className="flex flex-wrap items-center gap-2 border-b border-border p-2">
              <span className="border border-border bg-surface px-2 py-1 text-accent-text">Field notes.md</span>
              <span className="px-2 py-1 text-muted-foreground">Reference.md</span>
            </div>
            <div className="flex justify-between gap-2 px-3 py-2"><span>Focus mode</span><Key>Esc</Key></div>
          </Panel>
        </Card>
      </div>
    </section>
  );
}
